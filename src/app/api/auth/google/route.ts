import { NextRequest, NextResponse } from "next/server";
import { getGoogleAuthEnv } from "@/lib/env";
import { randomBytes } from "node:crypto";
import { shouldUseSecureCookies } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const env = getGoogleAuthEnv();
    
    if (!env.GOOGLE_CLIENT_ID) {
      return NextResponse.json({ error: "Google Auth is not configured" }, { status: 501 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "https://topchart.store";
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.append("client_id", env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.append("redirect_uri", redirectUri);
    authUrl.searchParams.append("response_type", "code");
    authUrl.searchParams.append("scope", "openid email profile");
    authUrl.searchParams.append("access_type", "online");
    authUrl.searchParams.append("prompt", "select_account");

    const state = randomBytes(32).toString("hex");
    authUrl.searchParams.set("state", state);
    const response = NextResponse.redirect(authUrl.toString());
    response.cookies.set("topchart_oauth_state", state, { httpOnly: true, secure: shouldUseSecureCookies(), sameSite: "lax", path: "/api/auth/google", maxAge: 600 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Google Auth error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
