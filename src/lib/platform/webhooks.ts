import "server-only";
import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { decrypt, digest, encrypt, safeEqual, readLimitedBody, PlatformError } from "./core";

type Provider = "paystack" | "datamart";
function secret(provider: Provider) { return provider === "paystack" ? process.env.PAYSTACK_SECRET_KEY : process.env.DATAMART_WEBHOOK_SECRET || process.env.DATAMART_SIGNING_SECRET; }
export function webhookSignature(provider: Provider, body: string) {
  const key = secret(provider);
  if (!key) throw new PlatformError(503, "Webhook verification is not configured");
  return createHmac(provider === "paystack" ? "sha512" : "sha256", key).update(body).digest("hex");
}
export function durableWebhook(provider: Provider, handler: (request: NextRequest) => Promise<NextResponse>) {
  return async (request: NextRequest) => {
    let id: string | undefined;
    try {
      const raw = await readLimitedBody(request.clone(), 1024 * 1024);
      if (raw.length > 1024 * 1024) return NextResponse.json({ error: "Webhook is too large" }, { status: 413 });
      const signature = request.headers.get(provider === "paystack" ? "x-paystack-signature" : "x-datamart-signature") || "";
      if (!safeEqual(webhookSignature(provider, raw), signature.toLowerCase())) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      const payload = JSON.parse(raw), data = payload.data || payload;
      const eventType = String(payload.event || request.headers.get("x-datamart-event") || "unknown").slice(0, 100);
      const eventKey = digest(raw);
      const rows = await sql`
        INSERT INTO platform_webhooks(provider,event_key,event_type,reference,encrypted_payload)
        VALUES(${provider},${eventKey},${eventType},${String(data.reference || data.orderReference || data.order_id || "").slice(0,150)},${encrypt(raw)})
        ON CONFLICT(provider,event_key) DO UPDATE SET status = 'processing',attempts = platform_webhooks.attempts + 1
        WHERE platform_webhooks.status IN ('failed','queued') AND platform_webhooks.attempts < 5
        RETURNING id
      `;
      if (!rows.length) return NextResponse.json({ received: true, duplicate: true });
      id = rows[0].id;
      const response = await handler(request);
      const result = await response.clone().json().catch(() => ({}));
      const failed = response.status >= 500 || Boolean(result.error);
      await sql`UPDATE platform_webhooks SET status = ${failed ? "failed" : "completed"},last_error = ${failed ? "Handler could not complete processing" : null},processed_at = NOW(),next_attempt_at = ${failed ? new Date(Date.now() + 60000).toISOString() : null} WHERE id = ${id}`;
      return response;
    } catch (error) {
      if (id) await sql`UPDATE platform_webhooks SET status = 'failed',last_error = 'Processing interrupted',next_attempt_at = NOW()+INTERVAL '1 minute' WHERE id = ${id}`.catch(() => {});
      return NextResponse.json({ error: error instanceof PlatformError ? error.message : "Webhook processing unavailable; delivery will be retried" }, { status: error instanceof PlatformError ? error.status : 503 });
    }
  };
}
export async function retryWebhooks() {
  const records = await sql`UPDATE platform_webhooks SET status = 'queued',next_attempt_at = NOW()+INTERVAL '5 minutes' WHERE id IN (SELECT id FROM platform_webhooks WHERE ((status IN ('failed','queued') AND next_attempt_at <= NOW()) OR (status = 'processing' AND COALESCE(next_attempt_at,created_at) < NOW()-INTERVAL '10 minutes')) AND attempts < 5 ORDER BY created_at LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING id,provider,encrypted_payload,attempts,event_type`;
  const results = [];
  for (const record of records) {
    const provider = record.provider as Provider;
    try {
      const raw = decrypt(record.encrypted_payload);
      const base = process.env.PLATFORM_INTERNAL_APP_URL || process.env.NEXT_PUBLIC_APP_URL;
      if (!base) throw new Error("Internal application URL is not configured");
      const url = new URL(provider === "paystack" ? "/api/payments/webhook" : "/api/webhooks/datamart", base);
      const response = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(30000), headers: { "content-type": "application/json", [provider === "paystack" ? "x-paystack-signature" : "x-datamart-signature"]: webhookSignature(provider, raw), "x-datamart-event": record.event_type }, body: raw });
      if (!response.ok) throw new Error("Delivery returned an error");
      results.push({ id: record.id, success: true });
    } catch {
      await sql`UPDATE platform_webhooks SET status = 'failed',attempts = attempts + 1,last_error = 'Retry failed; inspect configuration and provider state',next_attempt_at = ${new Date(Date.now() + Math.min(3600000, 60000 * 2 ** Number(record.attempts))).toISOString()} WHERE id = ${record.id} AND status <> 'completed'`;
      results.push({ id: record.id, success: false });
    }
  }
  return results;
}
