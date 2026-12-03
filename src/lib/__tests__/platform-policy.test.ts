import { canEditTable, hasPermission, normalizeRecipient, canonicalJson } from "@/lib/platform/policy";
import { parseBulkCsv } from "@/lib/platform/csv";
test("customer support cannot adjust wallets or grant administrator access", () => {
  expect(hasPermission("support", "support.reply")).toBe(true);
  expect(hasPermission("support", "payments.approve")).toBe(false);
  expect(hasPermission("support", "access.manage")).toBe(false);
  expect(hasPermission("unknown", "overview.read")).toBe(false);
});
test("finance and operations have separate approval permissions", () => {
  expect(hasPermission("finance", "payments.approve")).toBe(true);
  expect(hasPermission("finance", "bulk.approve")).toBe(false);
  expect(hasPermission("operations", "payments.approve")).toBe(false);
});
test.each(["users","transactions","platform_factors","auth_sessions","password_reset_tokens","roles"])("bulk editing protects %s", table => expect(canEditTable(table)).toBe(false));
test("mobile validation normalizes international numbers and warns about portability", () => {
  expect(normalizeRecipient("+233 24 123 4567")).toMatchObject({ phone: "0241234567", network: "MTN" });
  expect(normalizeRecipient("0501234567").network).toBe("Telecel");
  expect(normalizeRecipient("0271234567").network).toBe("AirtelTigo");
  expect(normalizeRecipient("0241234567").warning).toContain("portability");
  expect(() => normalizeRecipient("0301234567")).toThrow();
  expect(() => normalizeRecipient("024123456")).toThrow();
});
test("CSV previews preserve quoted commas and reject malformed or excessive changes", () => {
  expect(parseBulkCsv('table,id,field,value\nproducts,one,name,"Hello, world"')[0].value).toBe("Hello, world");
  expect(() => parseBulkCsv('table,id,field,value\nproducts,one,name,"bad')).toThrow("unclosed");
  expect(() => parseBulkCsv("table,id,field,value\n" + "products,one,name,x\n".repeat(101))).toThrow("1–100");
});
test("approval hashes are independent of JSON property order", () => {
  expect(canonicalJson({ b: [1, { x: true, a: 2 }], a: 1 })).toBe(canonicalJson({ a: 1, b: [1, { a: 2, x: true }] }));
});
