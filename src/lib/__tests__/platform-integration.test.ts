import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import * as OTPAuth from "otpauth";
import { NextRequest, NextResponse } from "next/server";
import { GET as accountGet, POST as accountPost } from "@/app/api/account/control/route";
import { currentActor } from "@/lib/platform/core";
import { verifyFactor } from "@/lib/platform/factors";
import { durableWebhook } from "@/lib/platform/webhooks";
import { createHash } from "node:crypto";
import { createProposal, decideApproval } from "@/lib/platform/approvals";
import { appendAudit, digest, encrypt, decrypt } from "@/lib/platform/core";
import { verifyAuditChain } from "@/lib/platform/admin-data";
import { requireAuth } from "@/lib/auth";
import { cookies } from "next/headers";

let mockDatabase: PGlite;
const mockSql = async (strings: TemplateStringsArray, ...values: unknown[]) => {
  let statement = strings[0];
  for (let index = 1; index < strings.length; index++) statement += "$" + index + strings[index];
  return (await mockDatabase.query(statement, values)).rows;
};
const mockTransaction = async (callback: (query: (sql: string, values?: unknown[]) => Promise<unknown[]>) => Promise<unknown>) => {
  await mockDatabase.exec("BEGIN");
  try { const result = await callback(async (statement, values = []) => (await mockDatabase.query(statement, values)).rows); await mockDatabase.exec("COMMIT"); return result; }
  catch (error) { await mockDatabase.exec("ROLLBACK"); throw error; }
};
jest.mock("@/lib/db", () => ({ sql: (...args: [TemplateStringsArray, ...unknown[]]) => mockSql(...args), sqlUnsafe: async (statement: string, values: unknown[]) => (await mockDatabase.query(statement, values)).rows, withTransaction: (callback: Parameters<typeof mockTransaction>[0]) => mockTransaction(callback) }));
jest.mock("@/lib/auth", () => ({ requireAuth: jest.fn() }));
jest.mock("next/headers", () => ({ cookies: jest.fn() }));

const first = "00000000-0000-4000-8000-000000000001", second = "00000000-0000-4000-8000-000000000002", customer = "00000000-0000-4000-8000-000000000003";
function actor(id: string) {
  const email = id === first ? "owner-one@example.invalid" : "owner-two@example.invalid";
  jest.mocked(requireAuth).mockResolvedValue({ id, email, role: "ADMIN", first_name: "Owner", last_name: "Test", phone: "0241234567", wallet_balance: 100, is_verified: true });
  jest.mocked(cookies).mockResolvedValue({ get: () => ({ value: "session-" + id }) } as unknown as Awaited<ReturnType<typeof cookies>>);
}
jest.setTimeout(60000);
beforeAll(async () => {
  mockDatabase = new PGlite();
  await mockDatabase.exec(`CREATE TABLE users(id UUID PRIMARY KEY,email TEXT,first_name TEXT,last_name TEXT,phone TEXT,password_hash TEXT,role TEXT,wallet_balance NUMERIC,updated_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE auth_sessions(id UUID DEFAULT gen_random_uuid(),user_id UUID,token TEXT,created_at TIMESTAMPTZ DEFAULT NOW(),expires_at TIMESTAMPTZ);
    CREATE TABLE transactions(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID,type TEXT,amount NUMERIC,status TEXT,reference TEXT,description TEXT,source TEXT,payment_method TEXT,currency TEXT,metadata JSONB DEFAULT '{}',created_at TIMESTAMPTZ DEFAULT NOW(),updated_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE favorites(id UUID DEFAULT gen_random_uuid(),user_id UUID,phone_number TEXT,name TEXT,type TEXT,network TEXT,created_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE data_bundles(id UUID PRIMARY KEY,name TEXT,price NUMERIC,updated_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE tickets(id TEXT PRIMARY KEY,"userId" UUID,subject TEXT,"createdAt" TIMESTAMPTZ,"updatedAt" TIMESTAMPTZ,status TEXT);
    CREATE TABLE ticket_messages(id TEXT,"ticketId" TEXT,body TEXT);
  `);
  await mockDatabase.exec(readFileSync("migrations/1000_trust_and_operations.sql", "utf8"));
});
beforeEach(async () => {
  process.env.PLATFORM_OWNER_EMAILS = "owner-one@example.invalid,owner-two@example.invalid";
  process.env.PLATFORM_ENCRYPTION_KEY = "a".repeat(64);
  await mockDatabase.exec("TRUNCATE users,auth_sessions,transactions,favorites,data_bundles,tickets,ticket_messages,platform_preferences,platform_factors,platform_passkeys,platform_sessions,platform_requests,platform_approvals,platform_events CASCADE");
  for (const [id,email] of [[first,"owner-one@example.invalid"],[second,"owner-two@example.invalid"],[customer,"customer@example.invalid"]]) {
    await mockDatabase.query("INSERT INTO users(id,email,role,wallet_balance) VALUES($1,$2,$3,100)", [id,email,id === customer ? "USER" : "ADMIN"]);
    if (id !== customer) {
      await mockDatabase.query("INSERT INTO platform_factors(user_id,enabled) VALUES($1,true)",[id]);
      await mockDatabase.query("INSERT INTO platform_sessions(token_hash,user_id,ip_hash,mfa_verified_at,elevated_until) VALUES($1,$2,'test',NOW(),NOW()+INTERVAL '15 minutes')", [digest("session-" + id),id]);
    }
  }
  actor(first);
});
afterAll(async () => { await mockDatabase.close(); delete process.env.PLATFORM_OWNER_EMAILS; delete process.env.PLATFORM_ENCRYPTION_KEY; });

test("the proposer cannot approve their own money adjustment", async () => {
  const id = await createProposal("wallet.adjust", { userId: customer, amount: 20 }, "Correct a verified payment discrepancy");
  await expect(decideApproval(id,true,"Evidence checked independently")).rejects.toThrow("different administrator");
  expect((await mockDatabase.query<{ wallet_balance: string }>("SELECT wallet_balance FROM users WHERE id = $1", [customer])).rows[0].wallet_balance).toBe("100");
});
test("independent approval credits once and cannot be replayed", async () => {
  const id = await createProposal("wallet.adjust", { userId: customer, amount: 20 }, "Correct a verified payment discrepancy");
  actor(second); await decideApproval(id,true,"Checked the gateway record");
  await expect(decideApproval(id,true,"Try replaying the same approval")).rejects.toThrow("no longer pending");
  expect(Number((await mockDatabase.query<{ wallet_balance: string }>("SELECT wallet_balance FROM users WHERE id = $1", [customer])).rows[0].wallet_balance)).toBe(120);
});
test("tampering with proposal data prevents execution", async () => {
  const id = await createProposal("wallet.adjust", { userId: customer, amount: 20 }, "Correct a verified payment discrepancy");
  await mockDatabase.query("UPDATE platform_approvals SET payload = payload || '{\"amount\":2000}'::jsonb WHERE id = $1",[id]);
  actor(second);
  await expect(decideApproval(id,true,"Independent evidence review")).rejects.toThrow("proposal changed");
});
test("daily spending limits roll back both a rejected purchase and its debit", async () => {
  await mockDatabase.query("INSERT INTO platform_preferences(user_id,daily_limit) VALUES($1,15)",[customer]);
  const purchase = () => mockTransaction(async query => { await query("UPDATE users SET wallet_balance = wallet_balance - 10 WHERE id = $1",[customer]); await query("INSERT INTO transactions(user_id,type,amount,status,reference,source) VALUES($1,'data',10,'pending',$2,'WALLET')", [customer,Math.random().toString()]); });
  await purchase();
  await expect(purchase()).rejects.toThrow("daily spending limit");
  expect(Number((await mockDatabase.query<{ wallet_balance: string }>("SELECT wallet_balance FROM users WHERE id = $1",[customer])).rows[0].wallet_balance)).toBe(90);
});
test("large purchases require recent identity verification inside the database", async () => {
  await expect(mockDatabase.query("INSERT INTO transactions(user_id,type,amount,status) VALUES($1,'data',500,'pending')",[customer])).rejects.toThrow("Confirm your identity");
  await mockDatabase.query("INSERT INTO platform_sessions(token_hash,user_id,ip_hash,elevated_until) VALUES('verified-customer',$1,'test',NOW()+INTERVAL '15 minutes')",[customer]);
  await mockTransaction(async query => { await query("SELECT set_config('topchart.session_hash','verified-customer',true)"); await query("INSERT INTO transactions(user_id,type,amount,status) VALUES($1,'data',500,'pending')",[customer]); });
});
test("paused services are blocked before money is spent", async () => {
  await mockDatabase.query("INSERT INTO platform_incidents(service,title,message,pause_purchases,actor_id) VALUES('data','Service issue','Delivery is unavailable',true,$1)",[first]);
  await expect(mockDatabase.query("INSERT INTO transactions(user_id,type,amount,status) VALUES($1,'data',10,'pending')",[customer])).rejects.toThrow("temporarily paused");
  await mockDatabase.exec("UPDATE platform_incidents SET status = 'resolved'");
});
test("audit entries cannot be edited or deleted and the full hash chain verifies", async () => {
  await mockTransaction(query => appendAudit(query,first,"test.audit","integration",{ check: true }));
  await expect(mockDatabase.exec("UPDATE platform_audit SET action = 'changed'")).rejects.toThrow("append-only");
  await expect(mockDatabase.exec("DELETE FROM platform_audit")).rejects.toThrow("append-only");
  expect((await verifyAuditChain()).verified).toBe(true);
});
test("approved refunds use evidence and never credit an order twice", async () => {
  await mockDatabase.query("INSERT INTO transactions(user_id,type,amount,status,reference,source) VALUES($1,'data',10,'failed','REFUND-TEST','WALLET')",[customer]);
  const requests = await mockDatabase.query<{ id: string }>("INSERT INTO platform_requests(user_id,kind,reference,reason) VALUES($1,'refund','REFUND-TEST','Paid but not delivered') RETURNING id",[customer]);
  const id = await createProposal("refund.issue",{ requestId: requests.rows[0].id },"Verified wallet debit and failed delivery");
  actor(second); await decideApproval(id,true,"Independent delivery and wallet check");
  actor(first);
  const repeat = await createProposal("refund.issue",{ requestId: requests.rows[0].id },"Attempt a duplicate refund request");
  actor(second); await expect(decideApproval(repeat,true,"Review the repeated refund")).rejects.toThrow("no longer open");
  expect(Number((await mockDatabase.query<{ wallet_balance: string }>("SELECT wallet_balance FROM users WHERE id = $1",[customer])).rows[0].wallet_balance)).toBe(110);
});
test("encrypted secrets cannot be read or modified without the key", () => {
  const encoded = encrypt("private-factor-data");
  expect(encoded).not.toContain("private-factor-data"); expect(decrypt(encoded)).toBe("private-factor-data");
  const segments = encoded.split(":"); segments[3] = Buffer.from("tampered").toString("base64url");
  expect(() => decrypt(segments.join(":"))).toThrow();
  expect(createHash("sha256").update(encoded).digest("hex")).toHaveLength(64);
});
test("expired session elevation blocks approval creation", async () => {
  await mockDatabase.exec("UPDATE platform_sessions SET elevated_until = NOW()-INTERVAL '1 minute'");
  await expect(createProposal("wallet.adjust",{ userId: customer, amount: 10 },"Review an adjustment with expired verification")).rejects.toThrow("Confirm your identity");
});
test("a support administrator cannot create wallet adjustments", async () => {
  delete process.env.PLATFORM_OWNER_EMAILS;
  await mockDatabase.query("INSERT INTO platform_admins(user_id,role,granted_by) VALUES($1,'support',$2)",[first,second]);
  await expect(createProposal("wallet.adjust",{ userId: customer, amount: 10 },"Attempt a change outside this role")).rejects.toThrow();
});
test("price publication refuses to overwrite an intervening catalog update", async () => {
  const bundle = "00000000-0000-4000-8000-000000000010";
  await mockDatabase.query("INSERT INTO data_bundles(id,name,price) VALUES($1,'Current plan',10)",[bundle]);
  const id = await createProposal("price.publish",{ bundleId: bundle, price: 12 },"Publish the reviewed catalog base price");
  await mockDatabase.query("UPDATE data_bundles SET price = 11 WHERE id = $1",[bundle]);
  actor(second); await expect(decideApproval(id,true,"Independent price review")).rejects.toThrow("price changed");
});
test("bulk proposals cannot bypass the protected-table preview", async () => {
  await expect(createProposal("bulk.update", { changes: [{ table: "users", id: customer, field: "wallet_balance", value: 10000 }] },"Attempt to bypass financial controls")).rejects.toThrow("protected");
});
test("budget notices appear when a purchase crosses eighty percent", async () => {
  await mockDatabase.query("INSERT INTO platform_preferences(user_id,daily_limit) VALUES($1,100)",[customer]);
  await mockDatabase.query("INSERT INTO transactions(user_id,type,amount,status) VALUES($1,'data',80,'pending')",[customer]);
  const notices = await mockDatabase.query("SELECT id FROM platform_events WHERE user_id=$1 AND kind='budget_warning'",[customer]);
  expect(notices.rows).toHaveLength(1);
});
test("account deletion cannot discard an outstanding wallet balance", async () => {
  const requests = await mockDatabase.query<{id:string}>("INSERT INTO platform_requests(user_id,kind,reason) VALUES($1,'deletion','Remove my personal information') RETURNING id",[customer]);
  const id = await createProposal("privacy.erase",{ requestId: requests.rows[0].id },"Review the account holder deletion request");
  actor(second); await expect(decideApproval(id,true,"Independent deletion review")).rejects.toThrow("wallet balance");
});

test("authenticator codes can be consumed only once", async () => {
  const secret = new OTPAuth.Secret({ size: 20 });
  const factor = new OTPAuth.TOTP({ secret, algorithm: "SHA1", digits: 6, period: 30 });
  await mockDatabase.query("UPDATE platform_factors SET totp_secret=$1,last_totp_step=-1 WHERE user_id=$2",[encrypt(secret.base32),first]);
  const actor = await currentActor(), code = factor.generate();
  await verifyFactor(actor, code);
  await expect(verifyFactor(actor, code)).rejects.toThrow("Verification failed");
});
test("recovery codes are atomic and single use", async () => {
  const code = "test-recovery-code";
  await mockDatabase.query("UPDATE platform_factors SET recovery_hashes=$1::jsonb WHERE user_id=$2",[JSON.stringify([digest(first + ":" + code)]),first]);
  const actor = await currentActor();
  await verifyFactor(actor, code);
  await expect(verifyFactor(actor, code)).rejects.toThrow("Verification failed");
});
test("account order details do not expose another customer's reference", async () => {
  await mockDatabase.query("INSERT INTO transactions(user_id,type,amount,status,reference) VALUES($1,'data',10,'pending','PRIVATE-ORDER')",[customer]);
  const response = await accountGet(new NextRequest("https://example.test/api/account/control?section=order&reference=PRIVATE-ORDER"));
  expect(response.status).toBe(404);
});
test("removing a recipient cannot target another customer", async () => {
  const rows = await mockDatabase.query<{id:string}>("INSERT INTO favorites(user_id,phone_number,name) VALUES($1,'0241234567','Family') RETURNING id",[customer]);
  const response = await accountPost(new NextRequest("https://example.test/api/account/control",{ method: "POST",body:JSON.stringify({ action: "recipient.remove",id:rows.rows[0].id }) }));
  expect(response.status).toBe(200);
  expect((await mockDatabase.query("SELECT id FROM favorites WHERE user_id=$1",[customer])).rows).toHaveLength(1);
});
test("invalid webhook signatures never reach the handler or durable queue", async () => {
  process.env.PAYSTACK_SECRET_KEY = "test-webhook-key";
  const handler = jest.fn(async () => NextResponse.json({ received: true }));
  try {
    const response = await durableWebhook("paystack",handler)(new NextRequest("https://example.test/api/payments/webhook",{ method: "POST",headers:{ "x-paystack-signature":"forged" },body:"{}" }));
    expect(response.status).toBe(401); expect(handler).not.toHaveBeenCalled();
  } finally { delete process.env.PAYSTACK_SECRET_KEY; }
});
