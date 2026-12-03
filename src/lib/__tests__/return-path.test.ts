import { safeReturnPath } from "@/lib/return-path";

test.each(["https://attacker.test", "//attacker.test", "/\\attacker.test", "javascript:alert(1)", "\n/dashboard", null])("rejects unsafe redirect %s", value => {
  expect(safeReturnPath(value)).toBe("/dashboard");
});
test("preserves local paths and query parameters", () => {
  expect(safeReturnPath("/dashboard/history?type=data")).toBe("/dashboard/history?type=data");
});
