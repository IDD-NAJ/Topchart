import { createHmac } from "node:crypto";
import { paymentMatchesTransaction } from "@/lib/payment-integrity";
import { validatePaystackWebhook } from "@/lib/paystack-utils";

describe("payment integrity", () => {
  const transaction = { amount: 100, metadata: { charge_amount: 102 } };
  test("accepts the complete GHS charge", () => {
    expect(paymentMatchesTransaction(transaction, { amount: 10200, currency: "GHS" })).toBe(true);
  });
  test.each([10000, 10199, NaN, Infinity, -10200, 10200.5])("rejects an invalid or incomplete charge: %s", amount => {
    expect(paymentMatchesTransaction(transaction, { amount, currency: "GHS" })).toBe(false);
  });
  test("rejects another currency and missing currency", () => {
    expect(paymentMatchesTransaction(transaction, { amount: 10200, currency: "USD" })).toBe(false);
    expect(paymentMatchesTransaction(transaction, { amount: 10200 })).toBe(false);
  });
  test("rejects malformed HMAC signatures without throwing", () => {
    const original = process.env.PAYSTACK_SECRET_KEY;
    process.env.PAYSTACK_SECRET_KEY = "test-only-key";
    try {
      for (const signature of ["", "zz", "a".repeat(127), "a".repeat(130), "x".repeat(128)]) {
        expect(validatePaystackWebhook("{}", signature)).toBe(false);
      }
      const signature = createHmac("sha512", "test-only-key").update("{}").digest("hex");
      expect(validatePaystackWebhook("{}", signature)).toBe(true);
      expect(validatePaystackWebhook('{"changed":true}', signature)).toBe(false);
    } finally {
      if (original === undefined) delete process.env.PAYSTACK_SECRET_KEY;
      else process.env.PAYSTACK_SECRET_KEY = original;
    }
  });
});
