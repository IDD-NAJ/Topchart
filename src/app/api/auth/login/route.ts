import { recordLogin, actorSecurity, digest } from "@/lib/platform/core";
import { login } from "@/lib/actions/auth";
import { withRateLimit } from "@/lib/rate-limit";
import { shouldUseSecureCookies } from "@/lib/utils";
import { validateRequest, formatZodError, loginSchema } from "@/lib/validation/schemas";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const rateLimitedPOST = withRateLimit({ type: "public", maxRequests: 5 })(POST);

async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate input
    const validation = validateRequest(loginSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid input",
          errors: formatZodError(validation.errors!),
        },
        { status: 400 }
      );
    }
    
    const result = await login({
      email: validation.data!.email,
      password: validation.data!.password,
    });

    if (result.success && result.user && result.token && result.expiresAt) {
      await recordLogin(result.user.id, result.token, request);
      const security = await actorSecurity(result.user.id, result.user.email, result.user.role || "USER", digest(result.token));
      const response = NextResponse.json({ success: true, user: result.user, mfaRequired: security.mfaRequired, expiresAt: result.expiresAt }, { status: 200 });

        // Set auth loading cookie to prevent middleware redirect during auth flow
        response.cookies.set("auth_loading", "true", {
          httpOnly: true,
          secure: shouldUseSecureCookies(),
          sameSite: "lax",
          maxAge: 30,
          path: "/",
        });

        // Set cookie on the response (this is what the browser receives)
        response.cookies.set("session_token", result.token, {
          httpOnly: true,
          secure: shouldUseSecureCookies(),
          sameSite: "lax",
          maxAge: 24 * 60 * 60,
          path: "/",
        });

      console.log('[Login API] Login successful, set session_token and auth_loading cookies');
      return response;
    } else {
      // Return 200 with success: false so the client
      // can handle validation/auth errors without
      // triggering browser-level 400 errors.
      return NextResponse.json(
        { success: false, error: result.error || "Login failed" },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export { rateLimitedPOST as POST };
