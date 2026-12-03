import { NextResponse } from "next/server";
import { sql, withTransaction } from "@/lib/db";
import { appendAudit, audit, currentActor, platformRoute, readBody, requireStepUp, securityEvent, text, PlatformError } from "@/lib/platform/core";
import { normalizeRecipient } from "@/lib/platform/policy";
import { z } from "zod";

const preferenceSchema = z.object({
  notifications: z.object({ orders: z.boolean(), security: z.boolean(), marketing: z.boolean(), email: z.boolean() }),
  accessibility: z.object({ fontScale: z.enum(["normal","large","larger"]), contrast: z.enum(["normal","high"]), reduceMotion: z.boolean() }),
});
const budgets = z.object({ daily: z.number().positive().max(100000).nullable(), monthly: z.number().positive().max(1000000).nullable(), threshold: z.number().min(10).max(5000) });
export const GET = platformRoute(async request => {
  const actor = await currentActor(), section = request.nextUrl.searchParams.get("section") || "orders";
  if (section === "preferences" || section === "budgets") {
    const rows = await sql`SELECT notifications,accessibility,daily_limit,monthly_limit,step_up_threshold FROM platform_preferences WHERE user_id = ${actor.id}`;
    const spending = await sql`SELECT COALESCE(SUM(amount) FILTER (WHERE created_at >= date_trunc('day',NOW())),0) AS daily, COALESCE(SUM(amount),0) AS monthly FROM transactions WHERE user_id::text = ${actor.id} AND created_at >= date_trunc('month',NOW()) AND LOWER(type) NOT IN ('deposit','refund','referral','bonus','wallet_deposit') AND LOWER(status) NOT IN ('failed','refunded','cancelled')`;
    return NextResponse.json({ success: true, preferences: rows[0] || { notifications: { orders: true, security: true, marketing: false, email: false }, accessibility: { fontScale: "normal", contrast: "normal", reduceMotion: false }, daily_limit: null, monthly_limit: null, step_up_threshold: 500 }, spending: spending[0] });
  }
  if (section === "recipients") return NextResponse.json({ success: true, rows: await sql`SELECT id,phone_number,name,network,type,created_at FROM favorites WHERE user_id::text = ${actor.id} ORDER BY created_at DESC LIMIT 100` });
  if (section === "refunds" || section === "privacy" || section === "kyc") return NextResponse.json({ success: true, rows: await sql`SELECT id,kind,reference,reason,status,due_at,review_note,created_at,completed_at FROM platform_requests WHERE user_id = ${actor.id} AND kind = ANY(${section === "refunds" ? ["refund"] : section === "kyc" ? ["kyc"] : ["deletion","data_access"]}::text[]) ORDER BY created_at DESC LIMIT 100` });
  if (section === "export") {
    await requireStepUp(actor.id);
    const [profile, transactions, recipients, tickets, preferences, requests] = await Promise.all([
      sql`SELECT id,email,first_name,last_name,phone,created_at FROM users WHERE id::text = ${actor.id}`,
      sql`SELECT reference,type,amount,status,created_at FROM transactions WHERE user_id::text = ${actor.id} ORDER BY created_at DESC LIMIT 10001`,
      sql`SELECT name,phone_number,network FROM favorites WHERE user_id::text = ${actor.id} LIMIT 10001`,
      sql`SELECT id,subject,status,"createdAt" FROM tickets WHERE "userId"::text = ${actor.id} LIMIT 10001`,
      sql`SELECT notifications,accessibility,daily_limit,monthly_limit FROM platform_preferences WHERE user_id = ${actor.id}`,
      sql`SELECT kind,status,reason,review_note,created_at FROM platform_requests WHERE user_id = ${actor.id} LIMIT 10001`,
    ]);
    if ([transactions, recipients, tickets, requests].some(rows => rows.length > 10000)) throw new PlatformError(409, "This export needs staff assistance. Submit a data-access request below.");
    await audit(actor.id, "privacy.export", actor.id);
    return new NextResponse(JSON.stringify({ exported_at: new Date().toISOString(), profile: profile[0], transactions, recipients, tickets, preferences, requests }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="topchart-personal-data.json"', "Cache-Control": "no-store" } });
  }
  if (section === "order") {
    const reference = text(request.nextUrl.searchParams.get("reference"), "reference", 150);
    const rows = await sql`SELECT id,reference,type,amount,status,created_at,updated_at,metadata FROM transactions WHERE user_id::text = ${actor.id} AND reference = ${reference} LIMIT 1`;
    if (!rows.length) throw new PlatformError(404, "Order not found");
    const row = rows[0], metadata = row.metadata || {};
    return NextResponse.json({ success: true, order: { id: row.id, reference: row.reference, type: row.type, amount: Number(row.amount), status: row.status, created_at: row.created_at, updated_at: row.updated_at, recipient: metadata.phoneNumber || metadata.phone_number || metadata.phone || null, network: metadata.network || null, planId: metadata.plan || metadata.plan_id || null, providerStatus: metadata.provider_status || null, refunded: metadata.refunded_to_wallet === true, refundEligible: ["failed","pending","processing"].includes(String(row.status).toLowerCase()) && new Date(row.created_at).getTime() > Date.now() - 30 * 86400000 } });
  }
  const search = (request.nextUrl.searchParams.get("q") || "").slice(0, 100);
  const rows = await sql`SELECT id,reference,type,amount,status,created_at,updated_at FROM transactions WHERE user_id::text = ${actor.id} AND (reference ILIKE ${"%" + search + "%"} OR type ILIKE ${"%" + search + "%"}) ORDER BY created_at DESC LIMIT 100`;
  return NextResponse.json({ success: true, rows });
});
export const POST = platformRoute(async request => {
  const actor = await currentActor(), body = await readBody(request);
  switch (body.action) {
    case "preferences.save": {
      const result = preferenceSchema.safeParse(body);
      if (!result.success) throw new PlatformError(400, "Choose valid notification and accessibility preferences");
      await sql`INSERT INTO platform_preferences(user_id,notifications,accessibility) VALUES(${actor.id},${JSON.stringify(result.data.notifications)}::jsonb,${JSON.stringify(result.data.accessibility)}::jsonb) ON CONFLICT(user_id) DO UPDATE SET notifications = EXCLUDED.notifications,accessibility = EXCLUDED.accessibility,updated_at = NOW()`;
      await audit(actor.id, "preferences.update", actor.id, result.data);
      break;
    }
    case "budgets.save": {
      await requireStepUp(actor.id);
      const result = budgets.safeParse(body);
      if (!result.success || (result.data.daily && result.data.monthly && result.data.daily > result.data.monthly)) throw new PlatformError(400, "Choose valid limits. Daily limits cannot exceed monthly limits.");
      const data = result.data;
      await sql`INSERT INTO platform_preferences(user_id,daily_limit,monthly_limit,step_up_threshold) VALUES(${actor.id},${data.daily},${data.monthly},${data.threshold}) ON CONFLICT(user_id) DO UPDATE SET daily_limit = EXCLUDED.daily_limit,monthly_limit = EXCLUDED.monthly_limit,step_up_threshold = EXCLUDED.step_up_threshold,updated_at = NOW()`;
      await securityEvent(actor.id, "spending_limits_changed", "Your spending controls changed");
      await audit(actor.id, "budgets.update", actor.id, data);
      break;
    }
    case "recipient.validate": return NextResponse.json({ success: true, ...normalizeRecipient(text(body.phone, "phone number", 30)) });
    case "recipient.save": {
      const recipient = normalizeRecipient(text(body.phone, "phone number", 30)), name = text(body.name, "recipient name", 80), network = text(body.network, "network", 20);
      if (!["MTN","Telecel","AirtelTigo"].includes(network)) throw new PlatformError(400, "Choose a supported network");
      await withTransaction(async query => {
        await query("SELECT pg_advisory_xact_lock(hashtext($1))", ["recipient:" + actor.id]);
        const count = await query("SELECT COUNT(*)::int AS count FROM favorites WHERE user_id::text = $1", [actor.id]) as { count: number }[];
        if (count[0].count >= 100) throw new PlatformError(400, "You can save up to 100 recipients");
        const duplicate = await query("SELECT id FROM favorites WHERE user_id::text = $1 AND phone_number = $2", [actor.id, recipient.phone]);
        if (duplicate.length) throw new PlatformError(409, "This recipient is already saved");
        await query("INSERT INTO favorites(user_id,phone_number,name,type,network) VALUES($1,$2,$3,'general',$4)", [actor.id, recipient.phone, name, network]);
        await appendAudit(query, actor.id, "recipient.create", actor.id, { network });
      });
      break;
    }
    case "recipient.remove": await sql`DELETE FROM favorites WHERE id::text = ${text(body.id, "recipient", 100)} AND user_id::text = ${actor.id}`; break;
    case "refund.request": {
      const reference = text(body.reference, "order reference", 150), reason = text(body.reason, "refund reason", 1000, 10);
      await withTransaction(async query => {
        const rows = await query("SELECT id,status,amount,metadata,created_at FROM transactions WHERE reference = $1 AND user_id::text = $2 FOR UPDATE", [reference, actor.id]) as { status: string; metadata: Record<string, unknown>; created_at: string }[];
        if (!rows.length || rows[0].metadata?.refunded_to_wallet || !["pending","processing","failed"].includes(rows[0].status.toLowerCase()) || new Date(rows[0].created_at).getTime() < Date.now() - 30 * 86400000) throw new PlatformError(400, "This order is not eligible for an online refund request. Contact support if you need help.");
        await query("INSERT INTO platform_requests(user_id,kind,reference,reason,due_at) VALUES($1,'refund',$2,$3,NOW()+INTERVAL '3 days')", [actor.id, reference, reason]);
        await appendAudit(query, actor.id, "refund.request", reference);
      });
      break;
    }
    case "privacy.request": {
      await requireStepUp(actor.id);
      const kind = body.kind === "deletion" ? "deletion" : "data_access", reason = text(body.reason, "request details", 1000, 5);
      if (kind === "deletion" && body.confirmation !== "DELETE MY ACCOUNT") throw new PlatformError(400, "Type DELETE MY ACCOUNT to confirm your request");
      await sql`INSERT INTO platform_requests(user_id,kind,reason) VALUES(${actor.id},${kind},${reason})`;
      await audit(actor.id, "privacy.request", actor.id, { kind });
      break;
    }
    case "request.cancel": await sql`UPDATE platform_requests SET status = 'cancelled',updated_at = NOW() WHERE id::text = ${text(body.id, "request", 40)} AND user_id = ${actor.id} AND status IN ('pending','reviewing')`; break;
    default: throw new PlatformError(400, "Choose a valid account action");
  }
  return NextResponse.json({ success: true });
});
