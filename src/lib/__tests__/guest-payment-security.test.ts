import { processGuestOrderPayment } from "@/lib/guest-fulfillment";
import { getGuestOrderByPaystackRef, updateGuestOrderFulfillment, updateGuestOrderPayment } from "@/lib/guest-orders";
import { sql } from "@/lib/db";
import { sendGuestOrderConfirmationEmail } from "@/lib/email";
import type { PaystackVerifyResponse } from "@/lib/paystack";

jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("@/lib/guest-orders", () => ({ getGuestOrderByPaystackRef: jest.fn(), updateGuestOrderPayment: jest.fn(), updateGuestOrderFulfillment: jest.fn() }));
jest.mock("@/lib/datamart-v2", () => ({ createDatamartOrder: jest.fn(), submitDatamartPurchase: jest.fn(), resolveNetworkCode: jest.fn(), isValidGhanaPhone: jest.fn() }));
jest.mock("@/lib/email", () => ({ sendGuestOrderConfirmationEmail: jest.fn().mockResolvedValue(undefined) }));

const order = { id: "order", tracking_number: "tracking", paystack_reference: "payment-ref", payment_status: "pending", fulfillment_status: "pending", customer_email: "buyer@example.com", amount_ghs: 21, product_type: "data_bundle", product_details: {} } as Awaited<ReturnType<typeof getGuestOrderByPaystackRef>>;
const payment = { reference: "payment-ref", status: "success", amount: 2100, currency: "GHS", customer: { email: "buyer@example.com" } } as PaystackVerifyResponse["data"];
beforeEach(() => { jest.clearAllMocks(); jest.mocked(getGuestOrderByPaystackRef).mockResolvedValue(order); });

test.each([{ amount: 1 }, { currency: "USD" }, { reference: "another-ref" }, { customer: { email: "other@example.com" } }])("rejects mismatched guest payment %j before any order mutation", async override => {
  await expect(processGuestOrderPayment("payment-ref", { ...payment, ...override } as PaystackVerifyResponse["data"])).rejects.toThrow("does not match");
  expect(sql).not.toHaveBeenCalled();
  expect(updateGuestOrderPayment).not.toHaveBeenCalled();
  expect(updateGuestOrderFulfillment).not.toHaveBeenCalled();
});

test("only the winning atomic claim can fulfill and notify a paid order", async () => {
  jest.mocked(sql).mockResolvedValueOnce([{ id: "order" }] as never).mockResolvedValueOnce([] as never);
  const results = await Promise.all([processGuestOrderPayment("payment-ref", payment), processGuestOrderPayment("payment-ref", payment)]);
  expect(results.filter(result => result.already_processed)).toHaveLength(1);
  expect(updateGuestOrderFulfillment).toHaveBeenCalledTimes(1);
  expect(sendGuestOrderConfirmationEmail).toHaveBeenCalledTimes(1);
});
