import { actorSecurity, digest, audit, PlatformError } from "@/lib/platform/core";
import { permissionForPath, canEditTable } from "@/lib/platform/policy";
import { requireAdmin } from "@/lib/admin-auth";
import { requireAuth } from "@/lib/auth";
import { NextRequest,NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

const maintenanceRoutes = new Set([
  "/api/migrate-emails",
  "/api/test-reseller-config",
  "/api/datamart/sync",
  "/api/datamart/sync-prices",
  "/api/datamart/verify-all",
  "/api/datamart/sync-delivery-status",
  "/api/datamart/bulk-purchase",
]);
const cronRoutes = new Set([
  "/api/admin/datamart/sync-order-status-scheduled",
  "/api/admin/payments/reconcile",
  "/api/admin/sync-datamart-plans-scheduled",
]);

function validCron(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer /, "") || request.headers.get("x-cron-secret");
  if (!secret || !supplied) return false;
  const expected = Buffer.from(secret);
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (path.startsWith("/api/")) {
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    const origin = request.headers.get("origin");
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && request.headers.get("sec-fetch-site") === "cross-site" && !path.startsWith("/api/webhooks/") && path !== "/api/payments/webhook") return NextResponse.json({ success: false, error: "Cross-site request rejected" }, { status: 403 });
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !path.startsWith("/api/webhooks/") && path !== "/api/payments/webhook" && origin) {
      const host = request.headers.get("host");
      let originHost: string;
      try { originHost = new URL(origin).host; } catch { originHost = ""; }
      if (originHost !== host) return NextResponse.json({ success: false, error: "Cross-origin request rejected" }, { status: 403 });
    }
    if ((path.startsWith("/api/admin/") && path !== "/api/admin/login") || maintenanceRoutes.has(path)) {
      if (cronRoutes.has(path) && validCron(request)) return response;
      const admin = await requireAdmin(path.startsWith("/api/admin/control") ? "overview.read" : permissionForPath(path, request.method));
      if (!admin.ok) return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !path.startsWith("/api/admin/control")) {
        if (/\/(?:transactions|payments|users|orders|purchases|guest-orders|resellers|roles|permissions|admin-management|repair|migrate[^/]*|run-migration|pricing|data-bundles)/.test(path)) return NextResponse.json({ success: false, error: "Submit this sensitive change through Operations approvals." }, { status: 409 });
        if (path.includes("/db/") || path === "/api/admin/tables") {
          const table = path.includes("/db/") ? path.split("/db/")[1].split("/")[0] : request.nextUrl.searchParams.get("table") || String((await request.clone().json().catch(() => ({}))).table || "");
          if (!canEditTable(table) || /^(data_bundles|bundle_types|networks|resellers|reseller_tiers|settings|app_settings)$/.test(table)) return NextResponse.json({ success: false, error: "Protected records must be changed through approved workflows." }, { status: 403 });
        }
        await audit(admin.userId, "legacy.admin.request", path, { method: request.method });
      }
    }
  }
  if (path === "/admin" || path.startsWith("/admin/") || path === "/dashboard" || path.startsWith("/dashboard/")) {
    const user = await requireAuth();
    if (!user) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", path + request.nextUrl.search);
      return NextResponse.redirect(url);
    }
    try {
      const sessionToken = request.cookies.get("session_token")?.value || "";
      const state = await actorSecurity(user.id, user.email, user.role, digest(sessionToken));
      if (state.mfaRequired && !state.mfaVerified && (!path.startsWith("/dashboard/security") || request.headers.has("next-action"))) return NextResponse.redirect(new URL("/dashboard/security?verify=1", request.url));
    } catch { if (!path.startsWith("/dashboard/security")) return NextResponse.redirect(new URL("/dashboard/security?setup=required", request.url)); }
    if (path.startsWith("/admin")) {
      const admin = await requireAdmin();
      if (!admin.ok) return NextResponse.redirect(new URL("/dashboard/security", request.url));
    }
  }
  if (path.startsWith("/api/") && !path.startsWith("/api/auth/") && !path.startsWith("/api/account/security") && !path.startsWith("/api/webhooks/") && path !== "/api/payments/webhook" && !path.startsWith("/api/guest/") && !path.startsWith("/api/platform/")) {
    const token = request.cookies.get("session_token")?.value;
    if (token) {
      try {
        const actor = await requireAuth();
        if (actor) {
          const state = await actorSecurity(actor.id, actor.email, actor.role, digest(token));
          if (state.mfaRequired && !state.mfaVerified) return NextResponse.json({ success: false, error: "Complete verification in Security" }, { status: 403 });
          if (!["GET","HEAD","OPTIONS"].includes(request.method) && /\/(?:purchases|purchase|withdraw)/.test(path)) {
            const body = await request.clone().json().catch(() => ({}));
            const amount = Number(body.amount || body.planPrice || body.effectivePrice || 0);
            const { sql } = await import("@/lib/db");
            const preferences = await sql`SELECT step_up_threshold FROM platform_preferences WHERE user_id = ${actor.id}`;
            if (amount >= Number(preferences[0]?.step_up_threshold || 500) && !state.elevated) return NextResponse.json({ success: false, error: "Confirm your identity in Security before this purchase" }, { status: 403 });
          }
        }
      } catch (error) { return NextResponse.json({ success: false, error: error instanceof PlatformError ? error.message : "Security controls are unavailable" }, { status: 503 }); }
    }
  }
  return response;
}

export const config = { matcher: ["/api/:path*", "/admin/:path*", "/dashboard/:path*"] };
