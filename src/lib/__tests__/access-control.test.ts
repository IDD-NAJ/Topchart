import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { requireAdmin } from "@/lib/admin-auth";
import { requireAuth } from "@/lib/auth";
import { requireAdmin as realRequireAdmin } from "@/lib/admin-auth";
import { getFavorites, addFavorite, removeFavorite } from "@/lib/actions/favorites";
import { getCurrentUser } from "@/lib/actions/auth";
import { sql } from "@/lib/db";

jest.mock("@/lib/admin-auth", () => ({ requireAdmin: jest.fn() }));
jest.mock("@/lib/auth", () => ({ requireAuth: jest.fn() }));
jest.mock("@/lib/actions/auth", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

beforeEach(() => { jest.clearAllMocks(); jest.mocked(requireAdmin).mockResolvedValue({ ok: false, status: 401, error: "Unauthorized" }); jest.mocked(requireAuth).mockResolvedValue(null); });

test.each(["/api/admin/users", "/api/admin/migrate-missing-tables", "/api/admin/db/users", "/api/migrate-emails", "/api/datamart/sync-prices", "/api/datamart/bulk-purchase"])("blocks unauthenticated access to %s", async path => {
  const response = await proxy(new NextRequest(`https://example.test${path}`, { method: "POST" }));
  expect(response.status).toBe(401);
  expect(sql).not.toHaveBeenCalled();
});
test("a forged session cookie cannot unlock dashboard pages", async () => {
  const response = await proxy(new NextRequest("https://example.test/dashboard/wallet", { headers: { cookie: "session_token=forged; auth_loading=true" } }));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toContain("/login?next=");
});
test("rejects cross-origin mutations and malformed origins", async () => {
  for (const origin of ["https://attacker.test", "null"]) {
    const response = await proxy(new NextRequest("https://example.test/api/admin/users", { method: "POST", headers: { host: "example.test", origin } }));
    expect(response.status).toBe(403);
  }
});
test("favorites cannot be read or changed for a different user", async () => {
  jest.mocked(getCurrentUser).mockResolvedValue({ id: "current-user" } as Awaited<ReturnType<typeof getCurrentUser>>);
  expect((await getFavorites("other-user")).success).toBe(false);
  expect((await addFavorite({ userId: "other-user", phoneNumber: "0241234567" })).success).toBe(false);
  expect((await removeFavorite("favorite-id", "other-user")).success).toBe(false);
  expect(sql).not.toHaveBeenCalled();
  expect(realRequireAdmin).not.toHaveBeenCalled();
});

test("Fetch Metadata rejects cross-site writes even without an Origin header", async () => {
  const response = await proxy(new NextRequest("https://example.test/api/auth/profile", { method: "PATCH", headers: { "sec-fetch-site": "cross-site" } }));
  expect(response.status).toBe(403);
  expect(sql).not.toHaveBeenCalled();
});
