import { NextRequest, NextResponse } from "next/server";
import { getGoogleAuthEnv } from "@/lib/env";
import { handleGoogleAuth } from "@/lib/actions/auth";
import { shouldUseSecureCookies } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const error = searchParams.get("error");
    const expectedState = request.cookies.get("topchart_oauth_state")?.value;
    const state = searchParams.get("state");
    if (!expectedState || !state || state !== expectedState) {
      return NextResponse.redirect(new URL("/login?error=Invalid+sign-in+state", request.url));
    }

    if (error) {
      return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error)}`, request.url));
    }

    if (!code) {
      return NextResponse.redirect(new URL("/login?error=No+authorization+code+provided", request.url));
    }

    const env = getGoogleAuthEnv();
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return NextResponse.redirect(new URL("/login?error=Google+Auth+not+configured", request.url));
    }

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "https://topchart.store";
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    // Exchange code for token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      console.error("Google token exchange failed", { status: tokenRes.status });
      return NextResponse.redirect(new URL("/login?error=Failed+to+exchange+token", request.url));
    }

    const tokenData = await tokenRes.json();

    // Fetch user info
    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=Failed+to+fetch+user+profile", request.url));
    }

    const userData = await userRes.json();

    if (!userData.email || userData.verified_email !== true) {
      return NextResponse.redirect(new URL("/login?error=Google+account+must+have+a+verified+email", request.url));
    }

    // Authenticate / Register with DB
    const result = await handleGoogleAuth({
      email: userData.email,
      firstName: userData.given_name || "",
      lastName: userData.family_name || "",
    });

    if (result.success && result.token && result.expiresAt) {
      const response = NextResponse.redirect(new URL("/dashboard", request.url));
      
      response.cookies.set("session_token", result.token, {
        httpOnly: true,
        secure: shouldUseSecureCookies(),
        sameSite: "lax",
        expires: new Date(result.expiresAt),
        path: "/",
      });

      response.cookies.set("topchart_oauth_state", "", { path: "/api/auth/google", maxAge: 0 });
      response.headers.set("Cache-Control", "no-store");
      return response;
    } else {
      const errorMsg = result.error || "Authentication+failed";
      return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(errorMsg)}`, request.url));
    }
  } catch (error) {
    console.error("Google callback failed", { type: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.redirect(new URL("/login?error=Internal+Server+Error", request.url));
  }
}
