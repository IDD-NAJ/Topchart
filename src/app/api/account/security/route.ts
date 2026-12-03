import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { actorSecurity, audit, currentActor, digest, platformRoute, readBody, securityEvent, text, requireStepUp, PlatformError } from "@/lib/platform/core";
import { beginTotp, finishTotp, passkeyOptions, reauthenticate, regenerateRecovery, removeSecurityMethod, verifyFactor, verifyPasskey } from "@/lib/platform/factors";
import { rolePermissions } from "@/lib/platform/policy";
import { withRateLimit } from "@/lib/rate-limit";

export const GET = platformRoute(async () => {
  const actor = await currentActor();
  const [state, sessions, details, factors, passkeys, events] = await Promise.all([
    actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash),
    sql`SELECT id, token::text, expires_at, created_at FROM auth_sessions WHERE user_id::text = ${actor.id} AND expires_at > NOW() ORDER BY created_at DESC LIMIT 50`,
    sql`SELECT token_hash,device,last_seen_at,created_at FROM platform_sessions WHERE user_id = ${actor.id}`,
    sql`SELECT enabled, jsonb_array_length(recovery_hashes) AS recovery_codes_remaining FROM platform_factors WHERE user_id = ${actor.id}`,
    sql`SELECT id,label,created_at FROM platform_passkeys WHERE user_id = ${actor.id}`,
    sql`SELECT id,kind,severity,title,details,created_at,read_at FROM platform_events WHERE user_id = ${actor.id} ORDER BY created_at DESC LIMIT 40`,
  ]);
  const safeSessions = sessions.map(session => { const hash = digest(session.token), info = details.find(row => row.token_hash === hash); return { id: session.id, device: info?.device || "Existing session", current: hash === actor.tokenHash, created_at: session.created_at, expires_at: session.expires_at, last_seen_at: info?.last_seen_at || session.created_at }; });
  return NextResponse.json({ success: true, state, permissions: state.role ? rolePermissions[state.role] : [], authenticatorEnabled: Boolean(factors[0]?.enabled), recoveryCodesRemaining: factors[0]?.recovery_codes_remaining || 0, passkeys, sessions: safeSessions, events });
});
const mutate = platformRoute(async request => {
  const actor = await currentActor(), body = await readBody(request);
  switch (body.action) {
    case "totp.begin": return NextResponse.json({ success: true, ...await beginTotp(actor, body.password) });
    case "totp.finish": return NextResponse.json({ success: true, ...await finishTotp(actor, body.code) });
    case "verify": await verifyFactor(actor, body.code); break;
    case "reauthenticate": await reauthenticate(actor, body.password, body.code); break;
    case "recovery.replace": return NextResponse.json({ success: true, recoveryCodes: await regenerateRecovery(actor) });
    case "passkey.options": return NextResponse.json({ success: true, ...await passkeyOptions(actor, body.registration === true, body.password) });
    case "passkey.verify": return NextResponse.json({ success: true, ...await verifyPasskey(actor, body.registration === true, body.challengeId, body.response, body.label) });
    case "factor.remove": await removeSecurityMethod(actor, typeof body.passkeyId === "string" ? body.passkeyId : undefined); break;
    case "session.revoke": {
      await requireStepUp(actor.id);
      const id = text(body.id, "session", 100);
      const revoked = await sql`DELETE FROM auth_sessions WHERE id::text = ${id} AND user_id::text = ${actor.id} RETURNING token::text`;
      if (!revoked.length) throw new PlatformError(404, "Session not found");
      await sql`DELETE FROM platform_sessions WHERE token_hash = ${digest(revoked[0].token)} AND user_id = ${actor.id}`;
      await securityEvent(actor.id, "session_revoked", "A session was signed out");
      await audit(actor.id, "session.revoke", id);
      break;
    }
    case "event.read": await sql`UPDATE platform_events SET read_at = NOW() WHERE id::text = ${text(body.id, "event", 40)} AND user_id = ${actor.id}`; break;
    default: throw new PlatformError(400, "Choose a valid security action");
  }
  return NextResponse.json({ success: true });
});
export const POST = withRateLimit({ type: "oauth", maxRequests: 10 })(async request => mutate(request) as Promise<NextResponse>);
