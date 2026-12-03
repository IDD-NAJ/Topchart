import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "@/lib/db";
import { configuredOwners, digest, PlatformError } from "./core";
import { configurationReadiness } from "./providers";

export async function verifyAuditChain() {
  let previous = "GENESIS", sequence = 0, count = 0;
  for (;;) {
    const rows = await sql`SELECT sequence,canonical_payload,previous_hash,entry_hash FROM platform_audit WHERE sequence > ${sequence} ORDER BY sequence LIMIT 1000`;
    if (!rows.length) break;
    for (const row of rows) {
      if (row.previous_hash !== previous || digest(previous + ":" + row.canonical_payload) !== row.entry_hash) throw new PlatformError(409, `Audit integrity check failed at entry ${row.sequence}`);
      previous = row.entry_hash; sequence = Number(row.sequence); count++;
    }
    if (count >= 250000) throw new PlatformError(409, "This audit needs an offline checkpoint verification");
  }
  const checkpoint = JSON.stringify({ count, sequence, hash: previous });
  return { verified: true, count, sequence, hash: previous, signature: process.env.AUDIT_SIGNING_KEY ? createHmac("sha256", process.env.AUDIT_SIGNING_KEY).update(checkpoint).digest("hex") : null, signatureConfigured: Boolean(process.env.AUDIT_SIGNING_KEY) };
}
export async function adminSectionData(section: string, q = "") {
  const search = "%" + q.slice(0, 100) + "%";
  switch (section) {
    case "security": return { rows: await sql`SELECT u.id,u.email,COALESCE(a.role,'unassigned') AS administrator_role,COALESCE(f.enabled,false) AS authenticator_enabled,EXISTS(SELECT 1 FROM platform_passkeys p WHERE p.user_id = u.id::text) AS passkey_enabled FROM users u LEFT JOIN platform_admins a ON a.user_id = u.id::text LEFT JOIN platform_factors f ON f.user_id = u.id::text WHERE UPPER(u.role) = 'ADMIN' ORDER BY u.email LIMIT 200`, configuration: configurationReadiness(), ownersConfigured: configuredOwners().length };
    case "access": return { rows: await sql`SELECT u.id,u.email,a.role,a.granted_by,a.updated_at FROM users u LEFT JOIN platform_admins a ON a.user_id = u.id::text WHERE UPPER(u.role) = 'ADMIN' OR a.user_id IS NOT NULL ORDER BY u.email LIMIT 200`, bootstrapOwners: configuredOwners() };
    case "approvals": return { rows: await sql`SELECT id,actor_id,action,payload,reason,required_permission,status,approved_by,execute_at,expires_at,result,created_at FROM platform_approvals ORDER BY created_at DESC LIMIT 100` };
    case "audit": return { rows: await sql`SELECT sequence,actor_id,action,target,previous_hash,entry_hash,created_at FROM platform_audit ORDER BY sequence DESC LIMIT 100` };
    case "reconciliation": return { rows: await sql`SELECT id,reference,expected_amount,gateway_amount,currency,status,message,checked_by,created_at FROM platform_reconciliation ORDER BY created_at DESC LIMIT 100` };
    case "fraud": return { rows: await sql`SELECT id,user_id,kind,severity,title,details,acknowledged_by,resolution,created_at FROM platform_events WHERE severity IN ('warning','critical') AND kind IN ('large_purchase','mfa_failure','new_device','password_changed','recovery_code_used') ORDER BY created_at DESC LIMIT 100` };
    case "alerts": return { rows: await sql`SELECT id,user_id,kind,severity,title,details,acknowledged_by,resolution,created_at FROM platform_events WHERE severity IN ('warning','critical') ORDER BY created_at DESC LIMIT 100` };
    case "providers": return { rows: await sql`SELECT DISTINCT ON(provider) id,provider,status,latency_ms,balance,message,created_at FROM platform_provider_checks ORDER BY provider,created_at DESC`, configuration: configurationReadiness().filter(item => /API_KEY|PAYSTACK|DATAMART/.test(item.name)) };
    case "webhooks": return { rows: await sql`SELECT id,provider,event_type,reference,status,attempts,last_error,next_attempt_at,processed_at,created_at FROM platform_webhooks ORDER BY created_at DESC LIMIT 100` };
    case "exceptions": return { rows: await sql`SELECT id,reference,user_id,type,amount,status,created_at,updated_at FROM transactions WHERE LOWER(status) IN ('pending','processing','failed') AND created_at < NOW()-INTERVAL '15 minutes' ORDER BY created_at LIMIT 100`, refunds: await sql`SELECT id,user_id,reference,reason,status,created_at,due_at FROM platform_requests WHERE kind = 'refund' AND status IN ('pending','reviewing','approved') ORDER BY created_at LIMIT 100` };
    case "support": {
      const users = await sql`SELECT id,email,first_name,last_name,created_at FROM users WHERE email ILIKE ${search} OR id::text = ${q} ORDER BY created_at DESC LIMIT 25`;
      return { rows: await sql`SELECT t.id,t."userId" AS user_id,t.subject,t.category,t.priority,t.status,t."createdAt" AS created_at,t."updatedAt" AS updated_at FROM tickets t WHERE t.subject ILIKE ${search} OR t.id::text ILIKE ${search} ORDER BY t."updatedAt" DESC LIMIT 100`, customers: users };
    }
    case "kyc": return { rows: await sql`SELECT r.id,r.user_id,r.status,r.reason,r.review_note,r.due_at,r.created_at,f.id AS document_id,f.mime_type,f.expires_at FROM platform_requests r LEFT JOIN platform_kyc_files f ON f.request_id = r.id WHERE r.kind = 'kyc' ORDER BY r.created_at DESC LIMIT 100` };
    case "credentials": return { rows: await sql`SELECT id,provider,key_name,owner,rotated_at,rotate_after,note FROM platform_credentials ORDER BY rotate_after`, configuration: configurationReadiness() };
    case "sessions": {
      const sessions = await sql`SELECT s.id,s.user_id,s.token::text,s.created_at,s.expires_at,u.email FROM auth_sessions s JOIN users u ON u.id::text = s.user_id::text WHERE UPPER(u.role) = 'ADMIN' AND s.expires_at > NOW() ORDER BY s.created_at DESC LIMIT 200`;
      const details = await sql`SELECT token_hash,device,last_seen_at,mfa_verified_at FROM platform_sessions WHERE user_id IN (SELECT id::text FROM users WHERE UPPER(role) = 'ADMIN')`;
      return { rows: sessions.map(session => { const detail = details.find(row => row.token_hash === digest(session.token)); return { id: session.id, user_id: session.user_id, email: session.email, created_at: session.created_at, expires_at: session.expires_at, device: detail?.device || "Existing session", mfa_verified: Boolean(detail?.mfa_verified_at), last_seen_at: detail?.last_seen_at || session.created_at }; }) };
    }
    case "pricing": return { rows: await sql`SELECT id,bundle_id,previous_price,new_price,actor_id,reason,activated_at FROM platform_prices ORDER BY activated_at DESC LIMIT 100`, bundles: await sql`SELECT id,name,price FROM data_bundles ORDER BY name LIMIT 500` };
    case "incidents": return { rows: await sql`SELECT id,service,title,message,status,pause_purchases,starts_at,ends_at,actor_id,created_at FROM platform_incidents ORDER BY created_at DESC LIMIT 100` };
    case "backups": return { rows: await sql`SELECT id,status,artifact_hash,database_label,restored_tables,restore_verified_at,evidence,created_at FROM platform_backups ORDER BY created_at DESC LIMIT 100`, configuration: [{ name: "Backup worker", configured: Boolean(process.env.BACKUP_ATTESTATION_SECRET) }, { name: "Private backup storage", configured: Boolean(process.env.SUPABASE_BUCKET_BACKUPS && process.env.SUPABASE_SERVICE_ROLE_KEY) }] };
    case "bulk": return { rows: await sql`SELECT id,actor_id,reason,status,result,approved_by,created_at FROM platform_approvals WHERE action = 'bulk.update' ORDER BY created_at DESC LIMIT 100` };
    case "privacy": return { rows: await sql`SELECT id,user_id,kind,status,reason,review_note,due_at,completed_at,created_at,payload FROM platform_requests WHERE kind IN ('deletion','data_access') ORDER BY created_at LIMIT 100`, retentionDays: Number(process.env.FINANCIAL_RETENTION_DAYS || 2555) };
    case "analytics": return {
      rows: await sql`SELECT date_trunc('day',created_at)::date AS day,COUNT(*)::int AS orders,COUNT(*) FILTER(WHERE LOWER(status) IN ('success','completed'))::int AS successful,COUNT(*) FILTER(WHERE LOWER(status) = 'failed')::int AS failed,COUNT(*) FILTER(WHERE LOWER(status) = 'refunded')::int AS refunded,ROUND(AVG(EXTRACT(EPOCH FROM (updated_at-created_at))) FILTER(WHERE LOWER(status) IN ('success','completed')),1) AS average_completion_seconds FROM transactions WHERE created_at >= NOW()-INTERVAL '30 days' AND LOWER(type) NOT IN ('deposit','refund','bonus') GROUP BY 1 ORDER BY 1 DESC`,
      metrics: (await sql`SELECT COUNT(*) FILTER(WHERE status IN ('pending','reviewing'))::int AS open_requests,COUNT(*) FILTER(WHERE due_at < NOW() AND status IN ('pending','reviewing'))::int AS overdue_requests,ROUND(AVG(EXTRACT(EPOCH FROM (completed_at-created_at)) / 3600) FILTER(WHERE kind = 'refund' AND completed_at IS NOT NULL),1) AS average_refund_hours FROM platform_requests`)[0],
      support: (await sql`SELECT COUNT(*) FILTER(WHERE status::text IN ('OPEN','IN_PROGRESS'))::int AS open_tickets,ROUND(AVG(EXTRACT(EPOCH FROM ("updatedAt"-"createdAt")) / 3600) FILTER(WHERE status::text IN ('RESOLVED','CLOSED')),1) AS average_resolution_hours FROM tickets`)[0],
    };
    default: throw new PlatformError(404, "Operations section not found");
  }
}
