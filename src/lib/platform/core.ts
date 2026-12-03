import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { sql, withTransaction } from "@/lib/db";
import { canonicalJson, hasPermission, type PlatformRole } from "./policy";

export type Query = (text: string, values?: unknown[]) => Promise<unknown[]>;
export class PlatformError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export function safeEqual(a: string, b: string) { const first = Buffer.from(a), second = Buffer.from(b); return first.length === second.length && timingSafeEqual(first, second); }
function encryptionKey() {
  const value = process.env.PLATFORM_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw new PlatformError(503, "Secure storage is not configured. Ask an owner to configure PLATFORM_ENCRYPTION_KEY.");
  return Buffer.from(value, "hex");
}
export function encrypt(value: string) {
  const nonce = randomBytes(12), cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(":");
}
export function decrypt(value: string) {
  const [version, nonce, tag, ciphertext] = value.split(":");
  if (version !== "v1" || !nonce || !tag || !ciphertext) throw new PlatformError(500, "Invalid encrypted record");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
export function configuredOwners() { return (process.env.PLATFORM_OWNER_EMAILS || "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean); }
export async function currentActor() {
  const user = await requireAuth();
  const token = (await cookies()).get("session_token")?.value;
  if (!user || !token) throw new PlatformError(401, "Please sign in to continue.");
  return { ...user, tokenHash: digest(token) };
}
export async function actorSecurity(userId: string, email: string, legacyRole: string, tokenHash: string) {
  const [factors, keys, sessions, memberships] = await Promise.all([
    sql`SELECT enabled FROM platform_factors WHERE user_id = ${userId}`,
    sql`SELECT id FROM platform_passkeys WHERE user_id = ${userId}`,
    sql`SELECT mfa_verified_at, elevated_until FROM platform_sessions WHERE token_hash = ${tokenHash} AND user_id = ${userId}`,
    sql`SELECT role FROM platform_admins WHERE user_id = ${userId}`,
  ]);
  const bootstrapOwner = legacyRole.toUpperCase() === "ADMIN" && configuredOwners().includes(email.toLowerCase());
  const role = bootstrapOwner ? "owner" : memberships[0]?.role as PlatformRole | undefined;
  const mfaEnabled = Boolean(factors[0]?.enabled || keys.length);
  return { role, mfaEnabled, mfaRequired: legacyRole.toUpperCase() === "ADMIN" || Boolean(role) || mfaEnabled, mfaVerified: Boolean(sessions[0]?.mfa_verified_at), elevated: Boolean(sessions[0]?.elevated_until && new Date(sessions[0].elevated_until).getTime() > Date.now()), keyCount: keys.length };
}
export async function requireStepUp(userId?: string) {
  const actor = await currentActor();
  if (userId && actor.id !== userId) throw new PlatformError(403, "Access denied");
  const state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
  if (!state.elevated || (state.mfaRequired && !state.mfaVerified)) throw new PlatformError(403, "Confirm your identity in Security before continuing.");
  return actor;
}
export async function platformAdmin(permission: string, elevated = false) {
  const actor = await currentActor();
  const state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
  if (!state.role || !hasPermission(state.role, permission)) throw new PlatformError(403, "Your administrator role does not allow this action.");
  if (!state.mfaEnabled || !state.mfaVerified) throw new PlatformError(403, "Complete multi-factor verification in Security to access administration.");
  if (elevated && !state.elevated) throw new PlatformError(403, "Confirm your identity in Security before this action.");
  return { ...actor, platformRole: state.role };
}
export async function appendAudit(query: Query, actor: string, action: string, target: string, details: unknown = {}) {
  await query("SELECT pg_advisory_xact_lock(hashtext('platform:audit'))");
  const previous = await query("SELECT entry_hash FROM platform_audit ORDER BY sequence DESC LIMIT 1") as { entry_hash: string }[];
  const previousHash = previous[0]?.entry_hash || "GENESIS";
  const payload = canonicalJson({ actor, action, target, details, at: new Date().toISOString() });
  await query("INSERT INTO platform_audit(actor_id,action,target,canonical_payload,previous_hash,entry_hash) VALUES($1,$2,$3,$4,$5,$6)", [actor, action, target, payload, previousHash, digest(previousHash + ":" + payload)]);
}
export async function audit(actor: string, action: string, target: string, details: unknown = {}) { await withTransaction(query => appendAudit(query, actor, action, target, details)); }
export async function securityEvent(userId: string, kind: string, title: string, details: unknown = {}, severity = "info") {
  await withTransaction(async query => {
    const events = await query("INSERT INTO platform_events(user_id,kind,title,details,severity) VALUES($1,$2,$3,$4::jsonb,$5) RETURNING id", [userId, kind, title, JSON.stringify(details), severity]) as { id: string }[];
    const prefs = await query("SELECT notifications FROM platform_preferences WHERE user_id = $1", [userId]) as { notifications: Record<string, boolean> }[];
    if (prefs[0]?.notifications.email && kind !== "marketing") await query("INSERT INTO platform_outbox(user_id,event_id) VALUES($1,$2)", [userId, events[0].id]);
  });
}
export async function recordLogin(userId: string, token: string, request: Request) {
  const tokenHash = digest(token), device = (request.headers.get("user-agent") || "Unknown browser").slice(0, 240);
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = digest(userId + ":" + ip);
  const known = await sql`SELECT token_hash FROM platform_sessions WHERE user_id = ${userId} AND device = ${device} AND ip_hash = ${ipHash} LIMIT 1`;
  await sql`INSERT INTO platform_sessions(token_hash,user_id,device,ip_hash) VALUES(${tokenHash},${userId},${device},${ipHash}) ON CONFLICT(token_hash) DO NOTHING`;
  await securityEvent(userId, known.length ? "login" : "new_device", known.length ? "You signed in" : "A new device signed in", { device }, known.length ? "info" : "warning");
}
export function platformRoute(handler: (request: NextRequest) => Promise<Response>) {
  return async (request: NextRequest) => {
    try { return await handler(request); }
    catch (error) {
      if (error instanceof PlatformError) return NextResponse.json({ success: false, error: error.message }, { status: error.status });
      console.error("Platform request failed", error);
      return NextResponse.json({ success: false, error: "This service is unavailable. Check database migrations and configuration, then retry." }, { status: 503 });
    }
  };
}
export async function readLimitedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new PlatformError(413, "Request is too large");
  if (!request.body) return "";
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > limit) { await reader.cancel(); throw new PlatformError(413, "Request is too large"); }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function readBody(request: NextRequest) {
  const source = await readLimitedBody(request, 128000);
  try {
    const value = JSON.parse(source);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid object");
    return value as Record<string, unknown>;
  } catch { throw new PlatformError(400, "Invalid request data"); }
}
export function text(value: unknown, label: string, max = 500, min = 1) {
  if (typeof value !== "string" || value.trim().length < min || value.length > max) throw new PlatformError(400, `Enter a valid ${label}.`);
  return value.trim();
}
