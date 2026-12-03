import "server-only";
import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "@/lib/db";
import { appendAudit, digest, PlatformError, platformAdmin, text, type Query } from "./core";
import { canonicalJson, canEditTable, hasPermission, type PlatformRole } from "./policy";
const actionPermissions: Record<string, string> = { "wallet.adjust": "payments.approve", "refund.issue": "payments.approve", "access.grant": "access.manage", "price.publish": "pricing.approve", "bulk.update": "bulk.approve", "privacy.erase": "privacy.manage" };
export function validateProposal(action: string, payload: Record<string, unknown>) {
  if (!actionPermissions[action]) throw new PlatformError(400, "Unsupported approval action");
  if (action === "wallet.adjust") {
    text(payload.userId, "customer", 100);
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100000 || Math.abs(Math.round(amount * 100) - amount * 100) > 0.00001) throw new PlatformError(400, "Adjustment must be a nonzero amount with at most two decimal places, up to 100,000 GHS.");
  }
  if (action === "access.grant") {
    text(payload.userId, "administrator", 100);
    if (!["owner","finance","support","operations","content","revoke"].includes(String(payload.role))) throw new PlatformError(400, "Choose a valid role");
  }
  if (action === "price.publish") {
    text(payload.bundleId, "bundle", 100);
    if (!Number.isFinite(Number(payload.price)) || Number(payload.price) <= 0 || Number(payload.price) > 100000) throw new PlatformError(400, "Choose a positive price up to 100,000 GHS");
  }
  if (action === "refund.issue") text(payload.requestId, "refund request", 40);
  if (action === "privacy.erase") text(payload.requestId, "privacy request", 40);
  if (action === "bulk.update" && (!Array.isArray(payload.changes) || !payload.changes.length || payload.changes.length > 100)) throw new PlatformError(400, "Choose 1–100 validated changes");
}
export async function createProposal(action: string, payload: Record<string, unknown>, reasonValue: unknown, executeAt?: unknown) {
  validateProposal(action, payload);
  const permission = actionPermissions[action];
  const requester = await platformAdmin(action === "refund.issue" ? "refunds.propose" : action === "wallet.adjust" ? "payments.propose" : action === "price.publish" ? "pricing.propose" : action === "bulk.update" ? "bulk.propose" : permission, true);
  if (action === "bulk.update") payload = { changes: await previewBulk(payload.changes) };
  const reason = text(reasonValue, "reason", 1000, 10);
  const scheduled = executeAt ? new Date(String(executeAt)) : new Date();
  if (!Number.isFinite(scheduled.getTime()) || scheduled.getTime() > Date.now() + 6 * 86400000) throw new PlatformError(400, "Schedule this change within six days");
  return withTransaction(async query => {
    if (action === "price.publish") {
      const rows = await query('SELECT price FROM data_bundles WHERE id::text = $1', [payload.bundleId]) as { price: number }[];
      if (!rows.length) throw new PlatformError(404, "Bundle not found");
      payload = { ...payload, expectedPrice: Number(rows[0].price) };
    }
    const id = randomUUID();
    await query("INSERT INTO platform_approvals(id,actor_id,action,payload,payload_hash,reason,required_permission,execute_at) VALUES($1,$2,$3,$4::jsonb,$5,$6,$7,$8)", [id, requester.id, action, JSON.stringify(payload), digest(canonicalJson(payload)), reason, permission, scheduled.toISOString()]);
    await appendAudit(query, requester.id, "approval.request", id, { action, payloadHash: digest(canonicalJson(payload)), reason });
    return id;
  });
}
export async function previewBulk(changes: unknown) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 100) throw new PlatformError(400, "Upload 1–100 changes");
  const validated = [];
  for (const raw of changes) {
    if (!raw || typeof raw !== "object") throw new PlatformError(400, "Each change needs table, id, field, and value");
    const change = raw as Record<string, unknown>;
    const table = text(change.table, "table", 80), field = text(change.field, "field", 80), id = text(String(change.id || ""), "record", 100);
    if (!canEditTable(table) || !/^[a-z][a-z0-9_]*$/i.test(field) || /^(?:id|user_id|userId|created_at|createdAt)$/i.test(field) || /secret|password|token|credential/i.test(field)) throw new PlatformError(400, "This field is protected from bulk changes");
    const columns = await sql`SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ${table} AND column_name = ${field}`;
    if (!columns.length) throw new PlatformError(400, `Unknown field ${field}`);
    let value = change.value;
    const type = columns[0].data_type;
    if (/numeric|integer|bigint|real|double/.test(type)) { value = Number(value); if (!Number.isFinite(value as number)) throw new PlatformError(400, `Invalid number for ${field}`); }
    if (type === "boolean") { if (![true,false,"true","false"].includes(value as boolean)) throw new PlatformError(400, `Invalid boolean for ${field}`); value = value === true || value === "true"; }
    const rows = await import("@/lib/db").then(({ sqlUnsafe }) => sqlUnsafe(`SELECT "${field}" AS value FROM "${table}" WHERE id::text = $1`, [id])) as { value: unknown }[];
    if (!rows.length) throw new PlatformError(404, `Record ${id} was not found`);
    validated.push({ table, id, field, value, previous: rows[0].value });
  }
  return validated;
}
async function execute(query: Query, approval: Record<string, any>, approver: string) {
  await query("SELECT set_config('topchart.approval_id',$1,true)", [approval.id]);
  const payload = approval.payload;
  if (digest(canonicalJson(payload)) !== approval.payload_hash) throw new PlatformError(409, "The proposal changed after submission");
  switch (approval.action) {
    case "wallet.adjust": {
      const rows = await query("UPDATE users SET wallet_balance = COALESCE(wallet_balance,0) + $1 WHERE id::text = $2 AND COALESCE(wallet_balance,0) + $1 >= 0 RETURNING id", [Number(payload.amount), payload.userId]);
      if (!rows.length) throw new PlatformError(409, "Customer not found or balance would become negative");
      await query("INSERT INTO transactions(id,user_id,type,amount,status,reference,description,metadata,created_at,updated_at) VALUES($1,$2,$3,$4,'success',$5,$6,$7::jsonb,NOW(),NOW())", [randomUUID(), payload.userId, Number(payload.amount) > 0 ? "deposit" : "withdrawal", Math.abs(Number(payload.amount)), "ADJ-" + approval.id, "Approved wallet adjustment", JSON.stringify({ approval_id: approval.id, actor: approval.actor_id, approved_by: approver })]);
      return { adjusted: true };
    }
    case "access.grant": {
      const users = await query("SELECT id FROM users WHERE id::text = $1", [payload.userId]);
      if (!users.length) throw new PlatformError(404, "Customer not found");
      if (payload.role === "revoke") {
        if (payload.userId === approver || payload.userId === approval.actor_id) throw new PlatformError(400, "Use another owner to revoke access for a participant in this approval");
        await query("DELETE FROM platform_admins WHERE user_id = $1", [payload.userId]);
        await query("UPDATE users SET role = 'USER' WHERE id::text = $1", [payload.userId]);
        await query("DELETE FROM auth_sessions WHERE user_id::text = $1", [payload.userId]);
      } else {
        await query("INSERT INTO platform_admins(user_id,role,granted_by) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET role = EXCLUDED.role,granted_by = EXCLUDED.granted_by,updated_at = NOW()", [payload.userId, payload.role, approval.actor_id]);
        await query("UPDATE users SET role = 'ADMIN' WHERE id::text = $1", [payload.userId]);
      }
      return { accessUpdated: true };
    }
    case "price.publish": {
      const rows = await query("UPDATE data_bundles SET price = $1, updated_at = NOW() WHERE id::text = $2 AND price = $3 RETURNING id", [Number(payload.price), payload.bundleId, payload.expectedPrice]);
      if (!rows.length) throw new PlatformError(409, "The price changed since this proposal was created. Create a new proposal.");
      await query("INSERT INTO platform_prices(approval_id,bundle_id,previous_price,new_price,actor_id,reason) VALUES($1,$2,$3,$4,$5,$6)", [approval.id, payload.bundleId, payload.expectedPrice, payload.price, approval.actor_id, approval.reason]);
      return { published: true };
    }
    case "refund.issue": {
      const requests = await query("SELECT * FROM platform_requests WHERE id::text = $1 AND kind = 'refund' AND status IN ('pending','reviewing','approved') FOR UPDATE", [payload.requestId]) as Record<string, any>[];
      if (!requests.length) throw new PlatformError(409, "Refund request is no longer open");
      const request = requests[0];
      const credited = await query("WITH claimed AS (UPDATE transactions SET status = 'refunded',metadata = COALESCE(metadata,'{}'::jsonb) || jsonb_build_object('refunded_to_wallet',true,'refund_approval',$1::text),updated_at = NOW() WHERE reference = $2 AND user_id::text = $3 AND COALESCE(metadata->>'refunded_to_wallet','false') <> 'true' AND LOWER(status) NOT IN ('completed','success','refunded') AND (LOWER(COALESCE(to_jsonb(transactions)->>'source',to_jsonb(transactions)->>'payment_method','')) = 'wallet' OR metadata->>'state' = 'debited' OR metadata->>'payment_verified' = 'true' OR metadata->>'paystack_confirmed' = 'true') RETURNING user_id,amount) UPDATE users SET wallet_balance = COALESCE(wallet_balance,0) + claimed.amount FROM claimed WHERE users.id::text = claimed.user_id::text RETURNING users.id", [approval.id, request.reference, request.user_id]);
      if (!credited.length) throw new PlatformError(409, "Order was already refunded, delivered, or is not eligible. Verify payment evidence before a separate adjustment.");
      await query("UPDATE platform_requests SET status = 'completed',reviewed_by = $1,review_note = $2,completed_at = NOW(),updated_at = NOW() WHERE id = $3", [approver, approval.reason, request.id]);
      return { refunded: true };
    }
    case "bulk.update": {
      const results: { id: string; success: boolean; message?: string }[] = [];
      for (const change of payload.changes) {
        if (!canEditTable(change.table) || !/^[a-z][a-z0-9_]*$/i.test(change.field)) throw new PlatformError(400, "Invalid bulk change");
        await query("SAVEPOINT platform_bulk_row");
        try {
          const rows = await query(`UPDATE "${change.table}" SET "${change.field}" = $1 WHERE id::text = $2 AND to_jsonb("${change.field}") IS NOT DISTINCT FROM $3::jsonb RETURNING id`, [change.value, change.id, JSON.stringify(change.previous)]);
          results.push({ id: change.id, success: Boolean(rows.length), message: rows.length ? undefined : "Record changed after preview" });
          await query("RELEASE SAVEPOINT platform_bulk_row");
        } catch {
          await query("ROLLBACK TO SAVEPOINT platform_bulk_row");
          results.push({ id: change.id, success: false, message: "Database validation rejected this row" });
        }
      }
      return { results };
    }
    case "privacy.erase": {
      const requests = await query("SELECT * FROM platform_requests WHERE id::text = $1 AND kind = 'deletion' AND status IN ('pending','reviewing','approved') FOR UPDATE", [payload.requestId]) as Record<string, any>[];
      if (!requests.length) throw new PlatformError(409, "Deletion request is no longer open");
      const userId = requests[0].user_id;
      const balances = await query("SELECT wallet_balance FROM users WHERE id::text = $1 FOR UPDATE", [userId]) as { wallet_balance: number }[];
      if (Number(balances[0]?.wallet_balance) !== 0) throw new PlatformError(409, "Resolve the customer's remaining wallet balance before deletion");
      const pending = await query("SELECT id FROM transactions WHERE user_id::text = $1 AND LOWER(status) IN ('pending','processing') LIMIT 1", [userId]);
      if (pending.length) throw new PlatformError(409, "Resolve outstanding orders before deletion");
      const privileged = await query("SELECT id FROM users WHERE id::text = $1 AND UPPER(role) = 'ADMIN'", [userId]);
      if (privileged.length) throw new PlatformError(409, "Revoke administrator access through a separate approval first");
      await query("UPDATE users SET email = $1,first_name = 'Deleted',last_name = 'Account',phone = $2,password_hash = $3,updated_at = NOW() WHERE id::text = $4", [`deleted-${randomUUID()}@deleted.invalid`, `deleted_${randomUUID()}`, "!account-deleted-" + randomUUID(), userId]);
      await query("DELETE FROM auth_sessions WHERE user_id::text = $1", [userId]);
      await query("DELETE FROM favorites WHERE user_id::text = $1", [userId]);
      await query("DELETE FROM platform_passkeys WHERE user_id = $1", [userId]);
      await query("DELETE FROM platform_factors WHERE user_id = $1", [userId]);
      await query("DELETE FROM platform_sessions WHERE user_id = $1", [userId]);
      await query("DELETE FROM platform_preferences WHERE user_id = $1", [userId]);
      await query("UPDATE platform_kyc_files SET expires_at = NOW() WHERE user_id = $1", [userId]);
      await query('UPDATE ticket_messages SET body = \'Personal information removed at account holder request\' WHERE "ticketId" IN (SELECT id FROM tickets WHERE "userId"::text = $1)', [userId]);
      await query('UPDATE tickets SET subject = \'Deleted account support record\' WHERE "userId"::text = $1', [userId]);
      await query("UPDATE platform_requests SET status = 'completed',reviewed_by = $1,review_note = $2,completed_at = NOW(),updated_at = NOW(),payload = payload || $3::jsonb WHERE id = $4", [approver, approval.reason, JSON.stringify({ retention: "Financial records retained under the configured retention policy", retained_until: new Date(Date.now() + Number(process.env.FINANCIAL_RETENTION_DAYS || 2555) * 86400000).toISOString() }), requests[0].id]);
      return { anonymized: true, financialRecordsRetained: true };
    }
    default: throw new PlatformError(400, "Unsupported operation");
  }
}
export async function decideApproval(id: string, approve: boolean, note: string) {
  const records = await sql`SELECT required_permission FROM platform_approvals WHERE id::text = ${id}`;
  if (!records.length) throw new PlatformError(404, "Approval not found");
  const admin = await platformAdmin(records[0].required_permission, true);
  return withTransaction(async query => {
    const rows = await query("SELECT * FROM platform_approvals WHERE id::text = $1 FOR UPDATE", [id]) as Record<string, any>[];
    const approval = rows[0];
    if (!approval || approval.status !== "pending" || new Date(approval.expires_at).getTime() <= Date.now()) throw new PlatformError(409, "This approval is no longer pending");
    if (approval.actor_id === admin.id) throw new PlatformError(403, "A different administrator must review this request");
    if (!approve) {
      await query("UPDATE platform_approvals SET status = 'rejected',approved_by = $1,result = $2::jsonb,updated_at = NOW() WHERE id = $3", [admin.id, JSON.stringify({ note }), id]);
      await appendAudit(query, admin.id, "approval.reject", id, { note });
      return { status: "rejected" };
    }
    const scheduled = new Date(approval.execute_at).getTime() > Date.now();
    await query("UPDATE platform_approvals SET status = 'approved',approved_by = $1 WHERE id = $2", [admin.id, id]);
    const result = scheduled ? { scheduled: true } : await execute(query, approval, admin.id);
    await query("UPDATE platform_approvals SET status = $1,approved_by = $2,result = $3::jsonb,updated_at = NOW() WHERE id = $4", [scheduled ? "approved" : "executed", admin.id, JSON.stringify(result), id]);
    await appendAudit(query, admin.id, "approval.approve", id, { action: approval.action, result });
    return result;
  });
}
export async function executeScheduledApprovals() {
  const ids = await sql`SELECT id FROM platform_approvals WHERE status = 'approved' AND execute_at <= NOW() AND expires_at > NOW() LIMIT 25`;
  const results = [];
  for (const record of ids) {
    try {
      await withTransaction(async query => {
        const rows = await query("SELECT * FROM platform_approvals WHERE id = $1 AND status = 'approved' FOR UPDATE", [record.id]) as Record<string, any>[];
        if (!rows.length) return;
        const approval = rows[0];
        const admins = await query("SELECT user_id,role FROM platform_admins WHERE user_id = ANY($1::text[])", [[approval.actor_id, approval.approved_by]]) as { user_id: string; role: string }[];
        const owners = await query("SELECT id::text AS user_id,email FROM users WHERE id::text = ANY($1::text[]) AND UPPER(role) = 'ADMIN'", [[approval.actor_id, approval.approved_by]]) as { user_id: string; email: string }[];
        const configured = (process.env.PLATFORM_OWNER_EMAILS || "").toLowerCase().split(",").map(value => value.trim());
        for (const id of [approval.actor_id, approval.approved_by]) {
          const role = owners.some(user => user.user_id === id && configured.includes(user.email.toLowerCase())) ? "owner" : admins.find(user => user.user_id === id)?.role;
          if (!hasPermission(role as PlatformRole, id === approval.actor_id ? approval.action === "refund.issue" ? "refunds.propose" : approval.action === "wallet.adjust" ? "payments.propose" : approval.action === "price.publish" ? "pricing.propose" : approval.action === "bulk.update" ? "bulk.propose" : approval.required_permission : approval.required_permission)) throw new PlatformError(403, "An approver no longer has permission");
        }
        const result = await execute(query, approval, approval.approved_by);
        await query("UPDATE platform_approvals SET status = 'executed',result = $1::jsonb,updated_at = NOW() WHERE id = $2", [JSON.stringify(result), approval.id]);
        await appendAudit(query, "scheduler", "approval.execute", approval.id, result);
      });
      results.push({ id: record.id, success: true });
    } catch (error) {
      await sql`UPDATE platform_approvals SET status = 'failed',result = ${JSON.stringify({ message: error instanceof PlatformError ? error.message : "Execution failed" })}::jsonb WHERE id = ${record.id} AND status = 'approved'`;
      results.push({ id: record.id, success: false });
    }
  }
  return results;
}
