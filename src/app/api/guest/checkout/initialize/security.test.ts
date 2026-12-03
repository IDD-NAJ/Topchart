import { NextRequest } from "next/server";
import { POST } from "./route";
import { sql } from "@/lib/db";
import { createGuestOrder } from "@/lib/guest-orders";
import { initializePaystackTransaction } from "@/lib/paystack";

jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("@/lib/guest-orders", () => ({ createGuestOrder: jest.fn(), setGuestOrderPaystackRef: jest.fn() }));
jest.mock("@/lib/paystack", () => ({ generatePaystackReference: () => "test-reference", initializePaystackTransaction: jest.fn() }));
jest.mock("@/lib/rate-limit", () => ({ withRateLimit: () => (handler: unknown) => handler }));

beforeEach(() => jest.clearAllMocks());
const bundle = "83f5ac6a-aeb4-4225-ab7b-afb1a85a4448";
const send = (body: object) => POST(new NextRequest("https://topchart.store/api/guest/checkout/initialize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

test.each(["bill_payment", "foreign_number"])("rejects unfinished guest %s fulfillment before accepting payment", async product_type => {
  const response = await send({ email: "buyer@example.com", phone: "0241234567", product_type, amount: 0.01 });
  expect(response.status).toBe(400);
  expect(sql).not.toHaveBeenCalled();
  expect(initializePaystackTransaction).not.toHaveBeenCalled();
});

test("requires a valid recipient before creating a data payment", async () => {
  const response = await send({ email: "buyer@example.com", product_type: "data_bundle", bundle_id: bundle });
  expect(response.status).toBe(400);
  expect(createGuestOrder).not.toHaveBeenCalled();
});

test("a client amount cannot substitute for an invalid server price", async () => {
  jest.mocked(sql).mockResolvedValue([{ id: bundle, name: "Test plan", price: "NaN" }] as never);
  const response = await send({ email: "buyer@example.com", phone: "0241234567", product_type: "data_bundle", bundle_id: bundle, amount: 0.01 });
  expect(response.status).toBe(409);
  expect(createGuestOrder).not.toHaveBeenCalled();
  expect(initializePaystackTransaction).not.toHaveBeenCalled();
});

test("charges the server plan price and fee even if the client supplies a cheaper amount", async () => {
  jest.mocked(sql).mockResolvedValue([{ id: bundle, name: "Test plan", price: "20" }] as never);
  jest.mocked(createGuestOrder).mockResolvedValue({ id: "order-id", tracking_number: "TCG-20261203-TEST" } as Awaited<ReturnType<typeof createGuestOrder>>);
  jest.mocked(initializePaystackTransaction).mockResolvedValue({ success: true, data: { authorization_url: "https://checkout.paystack.com/test", access_code: "test", reference: "test-reference" } });
  const response = await send({ email: "buyer@example.com", phone: "0241234567", product_type: "data_bundle", bundle_id: bundle, amount: 0.01 });
  expect(response.status).toBe(200);
  expect(createGuestOrder).toHaveBeenCalledWith(expect.objectContaining({ amount_ghs: 21 }));
  expect(initializePaystackTransaction).toHaveBeenCalledWith("buyer@example.com", 2100, "test-reference", expect.any(Object), expect.stringContaining("/checkout/callback"));
});
