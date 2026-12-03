import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { sql, withTransaction } from "@/lib/db";
import { appendAudit, audit, currentActor, platformAdmin, PlatformError, requireStepUp } from "./core";

function storage() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new PlatformError(503, "Private document storage is not configured");
  return { client: createClient(url, key, { auth: { persistSession: false } }), bucket: process.env.SUPABASE_BUCKET_KYC || "kyc-private" };
}
async function privateStorage() {
  const value = storage(), bucket = await value.client.storage.getBucket(value.bucket);
  if (bucket.error || bucket.data.public) throw new PlatformError(503, "KYC requires a configured private storage bucket");
  return value;
}
export async function uploadKyc(request: NextRequest) {
  const actor = await requireStepUp();
  const pending = await sql`SELECT COUNT(*)::int AS count FROM platform_requests WHERE user_id = ${actor.id} AND kind = 'kyc' AND status IN ('pending','reviewing')`;
  if (Number(pending[0]?.count) >= 3) throw new PlatformError(409, "Wait for your pending documents to be reviewed before uploading another");
  const { client, bucket } = await privateStorage();
  if (!request.body) throw new PlatformError(400, "Choose a document");
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    bytes += item.value.byteLength;
    if (bytes > 6 * 1024 * 1024) { await reader.cancel(); throw new PlatformError(413, "Choose a document under 5 MB"); }
    chunks.push(item.value);
  }
  const body = Buffer.concat(chunks), form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") || "" }, body }).formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 5 * 1024 * 1024) throw new PlatformError(400, "Choose a PNG, JPEG, or PDF under 5 MB");
  let buffer = Buffer.from(await file.arrayBuffer()), mime = file.type;
  if (mime === "application/pdf") {
    if (buffer.subarray(0, 5).toString() !== "%PDF-") throw new PlatformError(400, "The document is not a valid PDF");
  } else if (["image/png","image/jpeg","image/webp"].includes(mime)) {
    buffer = await sharp(buffer, { limitInputPixels: 20000000 }).rotate().resize(2200, 2200, { fit: "inside", withoutEnlargement: true }).webp().toBuffer();
    mime = "image/webp";
  } else throw new PlatformError(400, "Only PNG, JPEG, WebP, and PDF documents are accepted");
  const path = `kyc/${encodeURIComponent(actor.id)}/${randomUUID()}.${mime === "application/pdf" ? "pdf" : "webp"}`;
  const uploaded = await client.storage.from(bucket).upload(path, buffer, { contentType: mime, upsert: false });
  if (uploaded.error) throw new PlatformError(503, "Private upload failed. Please retry.");
  try {
    return await withTransaction(async query => {
      const requests = await query("INSERT INTO platform_requests(user_id,kind,reason) VALUES($1,'kyc','Identity verification document submitted') RETURNING id", [actor.id]) as { id: string }[];
      await query("INSERT INTO platform_kyc_files(user_id,request_id,storage_path,mime_type) VALUES($1,$2,$3,$4)", [actor.id, requests[0].id, path, mime]);
      await appendAudit(query, actor.id, "kyc.upload", requests[0].id);
      return requests[0].id;
    });
  } catch (error) { await client.storage.from(bucket).remove([path]); throw error; }
}
export async function kycAccess(id: string) {
  const actor = await currentActor();
  await requireStepUp(actor.id);
  const files = await sql`SELECT id,user_id,storage_path FROM platform_kyc_files WHERE id::text = ${id} AND status <> 'deleted' AND expires_at > NOW()`;
  if (!files.length) throw new PlatformError(404, "Document expired or not found");
  if (files[0].user_id !== actor.id) await platformAdmin("kyc.read", true);
  const { client, bucket } = await privateStorage();
  const result = await client.storage.from(bucket).createSignedUrl(files[0].storage_path, 60, { download: true });
  if (result.error) throw new PlatformError(503, "Document access is unavailable");
  await audit(actor.id, "kyc.document_access", id);
  return result.data.signedUrl;
}
export async function purgeExpiredKyc() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { configured: false, deleted: 0 };
  const { client, bucket } = await privateStorage();
  const rows = await sql`SELECT id,storage_path FROM platform_kyc_files WHERE expires_at <= NOW() AND status <> 'deleted' LIMIT 100`;
  let deleted = 0;
  for (const row of rows) {
    const result = await client.storage.from(bucket).remove([row.storage_path]);
    if (result.error) continue;
    await sql`UPDATE platform_kyc_files SET status = 'deleted' WHERE id = ${row.id}`;
    await audit("retention-worker", "kyc.document_purged", row.id);
    deleted++;
  }
  return { configured: true, deleted };
}
