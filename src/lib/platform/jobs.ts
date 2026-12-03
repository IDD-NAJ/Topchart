import "server-only";
import { sql } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { executeScheduledApprovals } from "./approvals";
import { retryWebhooks } from "./webhooks";

const htmlEscape = (value: unknown) => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
export async function processNotificationOutbox() {
  await sql`UPDATE platform_outbox SET status = 'failed',next_attempt_at = NOW() WHERE status = 'sending' AND next_attempt_at < NOW()-INTERVAL '10 minutes'`;
  const records = await sql`UPDATE platform_outbox SET status = 'sending',attempts = attempts + 1,next_attempt_at = NOW() WHERE id IN (SELECT id FROM platform_outbox WHERE status IN ('pending','failed') AND attempts < 5 AND next_attempt_at <= NOW() ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,user_id,event_id,attempts`;
  for (const record of records) {
    const rows = await sql`SELECT u.email,e.title,e.kind,p.notifications FROM users u JOIN platform_events e ON e.id = ${record.event_id} LEFT JOIN platform_preferences p ON p.user_id = u.id::text WHERE u.id::text = ${record.user_id}`;
    const preferences = rows[0]?.notifications;
    if (!preferences?.email || (rows[0]?.kind === "order_status" && preferences.orders === false)) {
      await sql`UPDATE platform_outbox SET status = 'skipped',last_error = 'Delivery disabled by account preferences' WHERE id = ${record.id}`;
      continue;
    }
    const sent = rows[0] ? await sendEmail({ to: rows[0].email, subject: "Topchart: " + rows[0].title, html: `<p>${htmlEscape(rows[0].title)}</p><p>Sign in to Topchart and open Security to review your account activity. We will never ask you to share your password or verification codes.</p>` }) : false;
    await sql`UPDATE platform_outbox SET status = ${sent ? "sent" : "failed"},last_error = ${sent ? null : "Email delivery unavailable"},next_attempt_at = ${new Date(Date.now() + 60000 * 2 ** Number(record.attempts)).toISOString()} WHERE id = ${record.id}`;
  }
  return records.length;
}
export async function runPlatformJobs() {
  await sql`UPDATE platform_backups SET status = 'failed',evidence = evidence || '{"message":"Backup worker lease expired"}'::jsonb WHERE status = 'pending' AND evidence ? 'claimed_at' AND (evidence->>'claimed_at')::timestamptz < NOW()-INTERVAL '1 hour'`;
  const approvals = await executeScheduledApprovals();
  const webhooks = await retryWebhooks();
  const notifications = await processNotificationOutbox();
  await sql`UPDATE platform_incidents SET status = 'resolved',pause_purchases = false,updated_at = NOW() WHERE ends_at <= NOW() AND status <> 'resolved'`;
  await sql`DELETE FROM platform_challenges WHERE expires_at < NOW()`;
  await sql`DELETE FROM platform_sessions WHERE last_seen_at < NOW()-INTERVAL '90 days'`;
  await sql`DELETE FROM platform_webhooks WHERE status = 'completed' AND created_at < NOW()-INTERVAL '30 days'`;
  return { approvals, webhooks, notifications };
}
