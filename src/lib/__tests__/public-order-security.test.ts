import { generateTrackingNumber, publicOrder, validTrackingNumber } from "@/lib/public-order";
import type { GuestOrder } from "@/lib/guest-orders";

test("new tracking links use 128 bits of cryptographic randomness", () => {
  const generated = Array.from({ length: 100 }, generateTrackingNumber);
  expect(new Set(generated).size).toBe(100);
  expect(generated.every(value => /^TCG-\d{8}-[A-F0-9]{32}$/.test(value))).toBe(true);
});

test("legacy tracking links remain supported and malformed input is rejected", () => {
  expect(validTrackingNumber("TCG-20260720-ABCD")).toBe(true);
  expect(validTrackingNumber(generateTrackingNumber())).toBe(true);
  expect(validTrackingNumber("../admin")).toBe(false);
  expect(validTrackingNumber("TCG-20260720-ABCDE")).toBe(false);
});

test("public tracking never serializes provider secrets or recipient details", () => {
  const order = { tracking_number: generateTrackingNumber(), customer_email: "customer@example.com", customer_phone: "0241234567", paystack_webhook_data: { secret: "private" }, product_details: { name: "MTN 1GB", pin: "secret", password: "secret", phone: "0241234567", provider_response: { token: "secret" }, total_ghs: 10 } } as unknown as GuestOrder;
  const result = publicOrder(order);
  expect(result.product_details).toEqual({ name: "MTN 1GB", total_ghs: 10 });
  expect(result.customer_email_masked).toBe("c***@example.com");
  expect(JSON.stringify(result)).not.toMatch(/secret|0241234567|customer@example/);
});
