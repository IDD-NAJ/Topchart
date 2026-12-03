import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "@/lib/db";
import { controlSections } from "@/lib/platform/catalog";
import { adminSectionData, verifyAuditChain } from "@/lib/platform/admin-data";
import { appendAudit, audit, platformAdmin, platformRoute, readBody, securityEvent, text, PlatformError, digest } from "@/lib/platform/core";
import { createProposal, decideApproval, previewBulk } from "@/lib/platform/approvals";
import { configurationReadiness, credentialNames, runProviderChecks } from "@/lib/platform/providers";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { paymentMatchesTransaction } from "@/lib/payment-integrity";
import { kycAccess } from "@/lib/platform/kyc";
import { withRateLimit } from "@/lib/rate-limit";

export const GET = platformRoute(async request => {
  const section = request.nextUrl.searchParams.get("section") || "approvals", definition = controlSections.find(item => item.key === section);
  if (!definition) throw new PlatformError(404, "Section not found");
  const admin = await platformAdmin(definition.permission);
  if (section === "support" && request.nextUrl.searchParams.has("ticket")) {
    const id = text(request.nextUrl.searchParams.get("ticket"), "ticket", 100);
    const tickets = await sql`SELECT id,subject,status FROM tickets WHERE id::text = ${id}`;
    if (!tickets.length) throw new PlatformError(404, "Ticket not found");
    const messages = await sql`SELECT id,"senderType" AS sender,body,"createdAt" AS created_at FROM ticket_messages WHERE "ticketId"::text = ${id} ORDER BY "createdAt" LIMIT 500`;
    await audit(admin.id, "support.view", id);
    return NextResponse.json({ success: true, messages });
  }
  const result = await adminSectionData(section, request.nextUrl.searchParams.get("q") || "");
  if (request.nextUrl.searchParams.get("export") === "true") {
    await platformAdmin(definition.permission, true);
    await audit(admin.id, "operations.export", section, { rows: result.rows.length });
    return new NextResponse(JSON.stringify(result.rows, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="topchart-${section}.json"`, "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ success: true, section, role: admin.platformRole, ...result });
});
const mutate = platformRoute(async request => {
  const body = await readBody(request), action = text(body.action, "action", 80);
  if (action === "approval.create") return NextResponse.json({ success: true, id: await createProposal(text(body.operation, "operation", 50), (body.payload || {}) as Record<string, unknown>, body.reason, body.executeAt) });
  if (action === "approval.decide") return NextResponse.json({ success: true, result: await decideApproval(text(body.id, "approval", 40), body.approve === true, text(body.reason, "review note", 1000, 5)) });
  if (action === "bulk.preview") { await platformAdmin("bulk.propose", true); return NextResponse.json({ success: true, preview: await previewBulk(body.changes) }); }
  if (action === "audit.verify") { const admin = await platformAdmin("audit.read", true); const result = await verifyAuditChain(); await audit(admin.id, "audit.verify", String(result.sequence), { hash: result.hash }); return NextResponse.json({ success: true, result }); }
  if (action === "providers.check") { const admin = await platformAdmin("providers.check"); const result = await runProviderChecks(); await audit(admin.id, "providers.check", "providers", result); return NextResponse.json({ success: true, result }); }
  if (action === "payment.check") {
    const admin = await platformAdmin("payments.read", true), reference = text(body.reference, "reference", 150);
    const rows = await sql`SELECT amount,metadata FROM transactions WHERE reference = ${reference} LIMIT 1`;
    if (!rows.length) throw new PlatformError(404, "Transaction not found");
    const verified = await verifyPaystackTransaction(reference), paid = verified.data;
    const matched = Boolean(verified.success && paid?.status === "success" && paymentMatchesTransaction(rows[0], paid));
    const status = !verified.success ? "unavailable" : paid?.status !== "success" ? "not_paid" : matched ? "matched" : "mismatch";
    await withTransaction(async query => {
      await query("INSERT INTO platform_reconciliation(reference,expected_amount,gateway_amount,currency,status,checked_by,message) VALUES($1,$2,$3,$4,$5,$6,$7)", [reference, rows[0].metadata?.charge_amount || rows[0].amount, paid ? paid.amount / 100 : null, paid?.currency || null, status, admin.id, matched ? "Amount and currency match gateway evidence" : "Payment needs investigation"]);
      if (matched) await query("UPDATE transactions SET metadata = COALESCE(metadata,'{}'::jsonb) || '{\"payment_verified\":true}'::jsonb WHERE reference = $1", [reference]);
      await appendAudit(query, admin.id, "payment.reconcile", reference, { status });
    });
    return NextResponse.json({ success: true, result: { status } });
  }
  if (action === "webhook.retry") {
    const admin = await platformAdmin("webhooks.retry", true), id = text(body.id, "webhook", 40);
    const rows = await sql`UPDATE platform_webhooks SET status = 'queued',next_attempt_at = NOW() WHERE id::text = ${id} AND status = 'failed' AND attempts < 5 RETURNING id`;
    if (!rows.length) throw new PlatformError(409, "Only failed events below the retry limit can be queued");
    await audit(admin.id, "webhook.retry", id);
  } else if (action === "alert.review") {
    const admin = await platformAdmin("fraud.review"), id = text(body.id, "alert", 40), reason = text(body.reason, "resolution note", 1000, 10);
    const rows = await sql`UPDATE platform_events SET acknowledged_by = ${admin.id},resolution = ${reason} WHERE id::text = ${id} AND acknowledged_by IS NULL RETURNING user_id`;
    if (!rows.length) throw new PlatformError(409, "This alert has already been reviewed");
    await audit(admin.id, "alert.review", id, { reason });
  } else if (action === "support.reply") {
    const admin = await platformAdmin("support.reply"), id = text(body.id, "ticket", 100), message = text(body.message, "reply", 5000, 2);
    await withTransaction(async query => {
      const tickets = await query('SELECT id FROM tickets WHERE id::text = $1 FOR UPDATE', [id]);
      if (!tickets.length) throw new PlatformError(404, "Ticket not found");
      await query('INSERT INTO ticket_messages(id,"ticketId","senderType",body,"createdAt") VALUES($1,$2,\'ADMIN\',$3,NOW())', [randomUUID(), id, message]);
      await query('UPDATE tickets SET status = \'IN_PROGRESS\',"updatedAt" = NOW() WHERE id::text = $1', [id]);
      await appendAudit(query, admin.id, "support.reply", id, { messageHash: digest(message) });
    });
  } else if (action === "kyc.open") {
    await platformAdmin("kyc.read", true);
    return NextResponse.json({ success: true, url: await kycAccess(text(body.id, "document", 40)) });
  } else if (action === "kyc.review") {
    const admin = await platformAdmin("kyc.review", true), id = text(body.id, "request", 40), reason = text(body.reason, "review note", 1000, 10), status = body.approve === true ? "approved" : "rejected";
    const rows = await sql`UPDATE platform_requests SET status = ${status},reviewed_by = ${admin.id},review_note = ${reason},updated_at = NOW() WHERE id::text = ${id} AND kind = 'kyc' AND status IN ('pending','reviewing') RETURNING user_id`;
    if (!rows.length) throw new PlatformError(409, "This review is no longer open");
    await sql`UPDATE platform_kyc_files SET status = ${status},expires_at = LEAST(expires_at,NOW()+INTERVAL '30 days') WHERE request_id::text = ${id}`;
    await audit(admin.id, "kyc.review", id, { status, reason });
    await securityEvent(rows[0].user_id, "kyc_reviewed", "Your identity review was updated", { status });
  } else if (action === "credential.save") {
    const admin = await platformAdmin("access.manage", true), provider = text(body.provider, "provider", 60), keyName = text(body.keyName, "key name", 100), owner = text(body.owner, "owner", 150), note = typeof body.note === "string" ? body.note.slice(0, 500) : "";
    if (!credentialNames.includes(keyName) || /sk_live_|sk_test_|postgres(?:ql)?:\/\/|PRIVATE KEY/.test(note)) throw new PlatformError(400, "Record an approved environment variable name, never a secret value");
    const due = new Date(String(body.rotateAfter));
    if (!Number.isFinite(due.getTime())) throw new PlatformError(400, "Choose a rotation date");
    await sql`INSERT INTO platform_credentials(provider,key_name,owner,rotated_at,rotate_after,note) VALUES(${provider},${keyName},${owner},${body.rotated === true ? new Date().toISOString() : null},${due.toISOString()},${note}) ON CONFLICT(provider,key_name) DO UPDATE SET owner = EXCLUDED.owner,rotate_after = EXCLUDED.rotate_after,note = EXCLUDED.note,rotated_at = COALESCE(EXCLUDED.rotated_at,platform_credentials.rotated_at),updated_at = NOW()`;
    await audit(admin.id, "credential.metadata_update", keyName, { owner, provider });
  } else if (action === "admin-session.revoke") {
    const admin = await platformAdmin("access.manage", true), id = text(body.id, "session", 100);
    const sessions = await sql`DELETE FROM auth_sessions s USING users u WHERE s.user_id::text = u.id::text AND UPPER(u.role) = 'ADMIN' AND s.id::text = ${id} RETURNING s.token::text,s.user_id`;
    if (!sessions.length) throw new PlatformError(404, "Administrator session not found");
    await sql`DELETE FROM platform_sessions WHERE token_hash = ${digest(sessions[0].token)}`;
    await audit(admin.id, "admin_session.revoke", id);
  } else if (action === "price.rollback") {
    const versions = await sql`SELECT bundle_id,previous_price FROM platform_prices WHERE id::text = ${text(body.id, "version", 40)}`;
    if (!versions.length) throw new PlatformError(404, "Price version not found");
    return NextResponse.json({ success: true, id: await createProposal("price.publish", { bundleId: versions[0].bundle_id, price: Number(versions[0].previous_price) }, body.reason) });
  } else if (action === "incident.create" || action === "incident.resolve") {
    const admin = await platformAdmin("incidents.write", true);
    if (action === "incident.resolve") {
      const id = text(body.id, "incident", 40);
      await sql`UPDATE platform_incidents SET status = 'resolved',pause_purchases = false,updated_at = NOW() WHERE id::text = ${id}`;
      await audit(admin.id, action, id);
    } else {
      const service = text(body.service, "service", 40), title = text(body.title, "title", 120), message = text(body.message, "customer message", 1000, 10);
      if (!["all","data","bills","verification","proxy","giftcard","result_checker"].includes(service)) throw new PlatformError(400, "Choose a valid service");
      const ends = body.endsAt ? new Date(String(body.endsAt)) : null;
      if (ends && (!Number.isFinite(ends.getTime()) || ends.getTime() <= Date.now())) throw new PlatformError(400, "Choose a future end time");
      await sql`INSERT INTO platform_incidents(service,title,message,pause_purchases,ends_at,actor_id) VALUES(${service},${title},${message},${body.pause === true},${ends?.toISOString() || null},${admin.id})`;
      await audit(admin.id, action, service, { title, pause: body.pause === true });
    }
  } else if (action === "backup.request") {
    const admin = await platformAdmin("access.manage", true);
    if (!process.env.BACKUP_ATTESTATION_SECRET || !process.env.SUPABASE_BUCKET_BACKUPS) throw new PlatformError(503, "Configure the backup worker, private storage, and attestation secret first");
    await sql`INSERT INTO platform_backups(status,database_label) VALUES('pending','Topchart application database')`;
    await audit(admin.id, "backup.request", "database");
  } else if (action === "privacy.review") {
    const admin = await platformAdmin("privacy.manage", true), id = text(body.id, "request", 40), note = text(body.reason, "review note", 1000, 10), status = String(body.status);
    if (!["reviewing","rejected","completed"].includes(status)) throw new PlatformError(400, "Choose a valid review status");
    const rows = await sql`UPDATE platform_requests SET status = ${status},review_note = ${note},reviewed_by = ${admin.id},updated_at = NOW(),completed_at = ${status === "completed" ? new Date().toISOString() : null} WHERE id::text = ${id} AND kind IN ('deletion','data_access') AND status IN ('pending','reviewing') AND (kind <> 'deletion' OR ${status} <> 'completed') RETURNING id`;
    if (!rows.length) throw new PlatformError(409, "Use a separately approved deletion proposal to complete an account deletion");
    await audit(admin.id, "privacy.review", id, { status, note });
  } else throw new PlatformError(400, "Choose a valid operations action");
  return NextResponse.json({ success: true, configuration: action === "credential.save" ? configurationReadiness() : undefined });
});
export const POST = withRateLimit({ type: "admin", maxRequests: 30 })(async request => mutate(request) as Promise<NextResponse>);
