import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { sql, withTransaction } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { withRateLimit } from "@/lib/rate-limit";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function resetPassword(request: NextRequest) {
  try {
    const body = await request.json();
    if (body.token) {
      if (typeof body.token !== "string" || !/^[a-f0-9]{64}$/.test(body.token) || typeof body.password !== "string" || body.password.length < 12 || Buffer.byteLength(body.password, "utf8") > 72) return NextResponse.json({ success: false, error: "Use a valid reset link and a password of at least 12 characters and at most 72 UTF-8 bytes." }, { status: 400 });
      const hash = await bcrypt.hash(body.password, 12);
      const changed = await withTransaction(async query => {
        const tokens = await query("DELETE FROM password_reset_tokens WHERE token_hash = $1 AND expires_at > NOW() RETURNING user_id", [hashToken(body.token)]) as { user_id: string }[];
        if (!tokens.length) return false;
        const userId = tokens[0].user_id;
        await query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [hash, userId]);
        await query("DELETE FROM auth_sessions WHERE user_id = $1", [userId]);
        await query("DELETE FROM password_reset_tokens WHERE user_id = $1", [userId]);
        return true;
      });
      if (!changed) return NextResponse.json({ success: false, error: "This reset link has expired or was already used. Request another link." }, { status: 400 });
      return NextResponse.json({ success: true, message: "Password updated. Please sign in again." });
    }
    if (typeof body.email !== "string" || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return NextResponse.json({ success: false, error: "Enter a valid email address." }, { status: 400 });
    if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return NextResponse.json({ success: false, error: "Password recovery is temporarily unavailable. Contact support@topchart.store." }, { status: 503 });
    const users = await sql`SELECT id, email FROM users WHERE email = ${body.email.trim().toLowerCase()} LIMIT 1`;
    if (users.length) {
      const token = randomBytes(32).toString("hex");
      await sql`INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${users[0].id}, NOW() + INTERVAL '30 minutes')`;
      const base = process.env.NEXT_PUBLIC_APP_URL || "https://topchart.store";
      const url = new URL(`/reset-password?token=${token}`, base).toString();
      const sent = await sendEmail({ to: users[0].email, subject: "Reset your Topchart password", html: `<p>A password reset was requested for your account.</p><p><a href="${url}">Reset your password</a></p><p>This link expires in 30 minutes. If you did not request it, ignore this message.</p>` });
      if (!sent) {
        await sql`DELETE FROM password_reset_tokens WHERE token_hash = ${hashToken(token)}`;
      }
    }
    return NextResponse.json({ success: true, message: "If an account matches that email, a reset link will be sent. Check your inbox and spam folder." });
  } catch {
    return NextResponse.json({ success: false, error: "Password recovery is temporarily unavailable. Please try again later." }, { status: 503 });
  }
}

export const POST = withRateLimit({ type: "public", maxRequests: 5, windowMs: 15 * 60 * 1000 })(resetPassword);
