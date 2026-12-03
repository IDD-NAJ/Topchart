import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { platformRoute, safeEqual, readBody, readLimitedBody, audit, PlatformError, text } from "@/lib/platform/core";

export const GET = platformRoute(async request => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(request.headers.get("authorization") || "", `Bearer ${secret}`)) throw new PlatformError(401, "Unauthorized");
  const rows = await sql`UPDATE platform_backups SET evidence = evidence || jsonb_build_object('claimed_at',NOW()) WHERE id IN (SELECT id FROM platform_backups WHERE status = 'pending' AND NOT evidence ? 'claimed_at' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id`;
  return NextResponse.json({ success: true, job: rows[0] || null });
});
export const POST = platformRoute(async request => {
  const raw = await readLimitedBody(request.clone(), 128000), timestamp = request.headers.get("x-backup-timestamp") || "", signature = request.headers.get("x-backup-signature") || "", secret = process.env.BACKUP_ATTESTATION_SECRET;
  if (!secret || !/^\d+$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 300000 || !safeEqual(signature, createHmac("sha256", secret).update(timestamp + ":" + raw).digest("hex"))) throw new PlatformError(401, "Invalid backup attestation");
  const body = await readBody(request), id = text(body.id, "job", 40);
  const success = body.status === "verified";
  if (success && (typeof body.artifactHash !== "string" || !/^[a-f0-9]{64}$/.test(body.artifactHash) || !Number.isInteger(body.restoredTables) || Number(body.restoredTables) < 1 || !body.auditVerified || typeof body.storagePath !== "string" || !body.storagePath.startsWith("backups/"))) throw new PlatformError(400, "A verified backup needs an artifact hash, private storage path, restored tables, and audit verification evidence");
  const updated = await sql`UPDATE platform_backups SET status = ${success ? "verified" : "failed"},artifact_hash = ${success ? String(body.artifactHash) : null},storage_path = ${success ? String(body.storagePath) : null},restored_tables = ${success ? Number(body.restoredTables) : null},restore_verified_at = ${success ? new Date().toISOString() : null},evidence = evidence || ${JSON.stringify({ worker: "pg_dump-pg_restore", audit_verified: success, message: success ? "Encrypted artifact downloaded, decrypted, restored, and validated" : "Backup worker reported failure" })}::jsonb WHERE id::text = ${id} AND status = 'pending' AND evidence ? 'claimed_at' RETURNING id`;
  if (!updated.length) throw new PlatformError(409, "This backup attestation was already used or the job does not exist");
  await audit("backup-worker", "backup.attest", id, { verified: success, hash: success ? body.artifactHash : null });
  return NextResponse.json({ success: true });
});
