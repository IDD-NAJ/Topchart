import "server-only";
import * as OTPAuth from "otpauth";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse, type AuthenticationResponseJSON, type RegistrationResponseJSON, type AuthenticatorTransport } from "@simplewebauthn/server";
import { sql, withTransaction } from "@/lib/db";
import { actorSecurity, currentActor, decrypt, digest, encrypt, PlatformError, requireStepUp, securityEvent, text } from "./core";

type Actor = Awaited<ReturnType<typeof currentActor>>;
const totp = (secret: string, label = "Account") => new OTPAuth.TOTP({ issuer: "Topchart", label, algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) });
export function validateTotp(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const delta = totp(secret).validate({ token: code, timestamp: now, window: 1 });
  return delta === null ? null : Math.floor(now / 30000) + delta;
}
function relyingParty() {
  const url = new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new PlatformError(503, "Passkeys require an HTTPS application URL");
  return { rpID: url.hostname, origin: url.origin };
}
async function failure(userId: string) {
  await sql`INSERT INTO platform_factors(user_id,failures) VALUES(${userId},1) ON CONFLICT(user_id) DO UPDATE SET failures = platform_factors.failures + 1, locked_until = CASE WHEN platform_factors.failures >= 4 THEN NOW() + INTERVAL '15 minutes' ELSE platform_factors.locked_until END`;
  await securityEvent(userId, "mfa_failure", "A verification attempt failed", {}, "warning");
  throw new PlatformError(400, "Verification failed. Check your code or try another method.");
}
async function checkLock(userId: string) {
  const rows = await sql`SELECT locked_until FROM platform_factors WHERE user_id = ${userId}`;
  if (rows[0]?.locked_until && new Date(rows[0].locked_until).getTime() > Date.now()) throw new PlatformError(429, "Too many verification attempts. Try again in 15 minutes.");
}
export async function elevate(actor: Actor, mfa: boolean) {
  await sql`INSERT INTO platform_sessions(token_hash,user_id,device,ip_hash,mfa_verified_at,elevated_until) VALUES(${actor.tokenHash},${actor.id},'Existing session','unknown',${mfa ? new Date().toISOString() : null},NOW()+INTERVAL '15 minutes') ON CONFLICT(token_hash) DO UPDATE SET mfa_verified_at = COALESCE(EXCLUDED.mfa_verified_at,platform_sessions.mfa_verified_at), elevated_until = EXCLUDED.elevated_until, last_seen_at = NOW()`;
  await sql`UPDATE platform_factors SET failures = 0, locked_until = NULL WHERE user_id = ${actor.id}`;
}
export async function enrollmentAllowed(actor: Actor, password?: unknown) {
  const state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
  if (state.mfaEnabled) { await requireStepUp(actor.id); return; }
  if (typeof password === "string" && password.length <= 128) {
    const rows = await sql`SELECT password_hash FROM users WHERE id::text = ${actor.id}`;
    if (rows[0] && await bcrypt.compare(password, rows[0].password_hash)) return;
  }
  const sessions = await sql`SELECT token_hash FROM platform_sessions WHERE token_hash = ${actor.tokenHash} AND created_at > NOW() - INTERVAL '5 minutes'`;
  if (!sessions.length) throw new PlatformError(403, "Sign in again or enter your current password before adding a security method.");
}
export async function beginTotp(actor: Actor, password?: unknown) {
  await enrollmentAllowed(actor, password);
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  const encrypted = encrypt(secret);
  await sql`INSERT INTO platform_factors(user_id,pending_secret) VALUES(${actor.id},${encrypted}) ON CONFLICT(user_id) DO UPDATE SET pending_secret = EXCLUDED.pending_secret, updated_at = NOW()`;
  return { secret, uri: totp(secret, actor.email).toString() };
}
function recoveryCodes(userId: string) {
  const codes = Array.from({ length: 10 }, () => randomBytes(10).toString("hex").match(/.{1,5}/g)!.join("-"));
  return { codes, hashes: codes.map(code => digest(userId + ":" + code)) };
}
export async function finishTotp(actor: Actor, rawCode: unknown) {
  await checkLock(actor.id);
  const rows = await sql`SELECT pending_secret FROM platform_factors WHERE user_id = ${actor.id} AND updated_at > NOW() - INTERVAL '10 minutes'`;
  const pending = rows[0]?.pending_secret;
  const step = pending ? validateTotp(decrypt(pending), text(rawCode, "code", 10)) : null;
  if (step === null) return failure(actor.id);
  const recovery = recoveryCodes(actor.id);
  const updated = await sql`UPDATE platform_factors SET totp_secret = pending_secret, pending_secret = NULL, enabled = true, recovery_hashes = ${JSON.stringify(recovery.hashes)}::jsonb, last_totp_step = ${step}, updated_at = NOW() WHERE user_id = ${actor.id} AND pending_secret = ${pending} RETURNING user_id`;
  if (!updated.length) throw new PlatformError(409, "Enrollment expired. Start again.");
  await elevate(actor, true);
  await securityEvent(actor.id, "mfa_enabled", "Authenticator verification enabled");
  return { recoveryCodes: recovery.codes };
}
export async function verifyFactor(actor: Actor, rawCode: unknown) {
  await checkLock(actor.id);
  const code = text(rawCode, "verification code", 40);
  const rows = await sql`SELECT totp_secret, enabled FROM platform_factors WHERE user_id = ${actor.id}`;
  const step = rows[0]?.enabled && rows[0].totp_secret ? validateTotp(decrypt(rows[0].totp_secret), code) : null;
  if (step !== null) {
    const consumed = await sql`UPDATE platform_factors SET last_totp_step = ${step} WHERE user_id = ${actor.id} AND last_totp_step < ${step} RETURNING user_id`;
    if (consumed.length) { await elevate(actor, true); return; }
  }
  const codeHash = digest(actor.id + ":" + code);
  const recovered = await sql`UPDATE platform_factors SET recovery_hashes = recovery_hashes - ${codeHash} WHERE user_id = ${actor.id} AND recovery_hashes ? ${codeHash} RETURNING user_id`;
  if (recovered.length) { await elevate(actor, true); await securityEvent(actor.id, "recovery_code_used", "A recovery code was used", {}, "warning"); return; }
  return failure(actor.id);
}
export async function reauthenticate(actor: Actor, password: unknown, code?: unknown) {
  const rows = await sql`SELECT password_hash FROM users WHERE id::text = ${actor.id}`;
  if (typeof password !== "string" || password.length > 128 || !rows[0] || !await bcrypt.compare(password, rows[0].password_hash)) return failure(actor.id);
  const state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
  if (state.mfaRequired) { if (!code) throw new PlatformError(403, "Use an authenticator code, recovery code, or passkey to confirm this session."); await verifyFactor(actor, code); }
  else await elevate(actor, false);
}
export async function regenerateRecovery(actor: Actor) {
  await requireStepUp(actor.id);
  const recovery = recoveryCodes(actor.id);
  await sql`INSERT INTO platform_factors(user_id,recovery_hashes) VALUES(${actor.id},${JSON.stringify(recovery.hashes)}::jsonb) ON CONFLICT(user_id) DO UPDATE SET recovery_hashes = EXCLUDED.recovery_hashes`;
  await securityEvent(actor.id, "recovery_codes_replaced", "Recovery codes replaced", {}, "warning");
  return recovery.codes;
}
export async function passkeyOptions(actor: Actor, registration: boolean, password?: unknown) {
  const { rpID } = relyingParty();
  if (registration) await enrollmentAllowed(actor, password);
  await checkLock(actor.id);
  const keys = await sql`SELECT id, transports FROM platform_passkeys WHERE user_id = ${actor.id}`;
  const credentials = keys.map(key => ({ id: key.id as string, transports: key.transports as AuthenticatorTransport[] }));
  const options = registration ? await generateRegistrationOptions({ rpName: "Topchart", rpID, userID: new Uint8Array(Buffer.from(actor.id)), userName: actor.email, attestationType: "none", excludeCredentials: credentials, authenticatorSelection: { residentKey: "preferred", userVerification: "required" } }) : await generateAuthenticationOptions({ rpID, allowCredentials: credentials, userVerification: "required" });
  if (!registration && !keys.length) throw new PlatformError(400, "No passkey is registered on this account.");
  const challenges = await sql`INSERT INTO platform_challenges(user_id,session_hash,purpose,challenge) VALUES(${actor.id},${actor.tokenHash},${registration ? "register" : "authenticate"},${options.challenge}) RETURNING id`;
  return { options, challengeId: challenges[0].id };
}
export async function verifyPasskey(actor: Actor, registration: boolean, challengeId: unknown, response: unknown, label?: unknown) {
  await checkLock(actor.id);
  const id = text(challengeId, "challenge", 40);
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new PlatformError(400, "Invalid challenge");
  const challenge = await sql`DELETE FROM platform_challenges WHERE id = ${id}::uuid AND user_id = ${actor.id} AND session_hash = ${actor.tokenHash} AND purpose = ${registration ? "register" : "authenticate"} AND expires_at > NOW() RETURNING challenge`;
  if (!challenge.length) throw new PlatformError(400, "Verification expired. Try again.");
  const { rpID, origin } = relyingParty();
  try {
    if (registration) {
      const verification = await verifyRegistrationResponse({ response: response as RegistrationResponseJSON, expectedChallenge: challenge[0].challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!verification.verified || !verification.registrationInfo) return failure(actor.id);
      const credential = verification.registrationInfo.credential;
      await sql`INSERT INTO platform_passkeys(id,user_id,public_key,counter,transports,label) VALUES(${credential.id},${actor.id},${Buffer.from(credential.publicKey).toString("base64url")},${credential.counter},${JSON.stringify(credential.transports || [])}::jsonb,${typeof label === "string" ? label.slice(0,80) : "Passkey"})`;
      await elevate(actor, true);
      await securityEvent(actor.id, "passkey_added", "A passkey was added");
    } else {
      const authentication = response as AuthenticationResponseJSON;
      const keys = await sql`SELECT id,public_key,counter,transports FROM platform_passkeys WHERE id = ${authentication.id} AND user_id = ${actor.id}`;
      if (!keys.length) return failure(actor.id);
      const key = keys[0];
      const verification = await verifyAuthenticationResponse({ response: authentication, expectedChallenge: challenge[0].challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, credential: { id: key.id, publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")), counter: Number(key.counter), transports: key.transports } });
      if (!verification.verified) return failure(actor.id);
      const updated = await sql`UPDATE platform_passkeys SET counter = ${verification.authenticationInfo.newCounter} WHERE id = ${key.id} AND counter = ${key.counter} RETURNING id`;
      if (!updated.length) throw new PlatformError(409, "Passkey state changed. Try again.");
      await elevate(actor, true);
    }
    return { verified: true };
  } catch (error) { if (error instanceof PlatformError) throw error; return failure(actor.id); }
}
export async function removeSecurityMethod(actor: Actor, passkeyId?: string) {
  await requireStepUp(actor.id);
  await withTransaction(async query => {
    await query("SELECT pg_advisory_xact_lock(hashtext($1))", ["factors:" + actor.id]);
    const factors = await query("SELECT enabled FROM platform_factors WHERE user_id = $1", [actor.id]) as { enabled: boolean }[];
    const keys = await query("SELECT id FROM platform_passkeys WHERE user_id = $1", [actor.id]) as { id: string }[];
    const remaining = Number(Boolean(factors[0]?.enabled) && Boolean(passkeyId)) + keys.filter(key => key.id !== passkeyId).length;
    const state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
    if ((actor.role.toUpperCase() === "ADMIN" || state.role) && !remaining) throw new PlatformError(400, "Administrators must keep at least one verification method.");
    if (passkeyId) await query("DELETE FROM platform_passkeys WHERE id = $1 AND user_id = $2", [passkeyId, actor.id]);
    else await query("UPDATE platform_factors SET enabled = false, totp_secret = NULL, pending_secret = NULL WHERE user_id = $1", [actor.id]);
    if (!remaining) await query("UPDATE platform_factors SET recovery_hashes = '[]'::jsonb WHERE user_id = $1", [actor.id]);
  });
  await securityEvent(actor.id, "security_method_removed", "A verification method was removed", {}, "warning");
}
