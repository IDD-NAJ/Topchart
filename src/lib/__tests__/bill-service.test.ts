import { UnifiedBillService } from "@/lib/bills/service";
import type { BillProviderInterface } from "@/lib/bills/types";

jest.mock("@/lib/bills/providers/datamart", () => ({ datamartBillProvider: {} }));
jest.mock("@/lib/bills/providers/vtpass", () => ({ vtpassProvider: {} }));

const request = { serviceId: "ecg", accountNumber: "123456789", amount: 20, phoneNumber: "0241234567", reference: "BILL-example" };
function provider(name: "vtpass" | "datamart"): BillProviderInterface {
  return { name, isAvailable: jest.fn().mockResolvedValue(true), getServices: jest.fn().mockResolvedValue([{ id: "ecg" }]), validateAccount: jest.fn(), pay: jest.fn(), checkStatus: jest.fn() };
}
test("does not retry or switch providers after an ambiguous payment", async () => {
  const first = provider("vtpass"), second = provider("datamart");
  jest.mocked(first.pay).mockRejectedValue(new Error("Connection lost after submission"));
  const result = await new UnifiedBillService([first, second]).pay(request);
  expect(result.status).toBe("pending");
  expect(first.pay).toHaveBeenCalledTimes(1);
  expect(second.pay).not.toHaveBeenCalled();
});
test("skips a provider that does not offer the chosen service", async () => {
  const first = provider("vtpass"), second = provider("datamart");
  jest.mocked(first.getServices).mockResolvedValue([]);
  jest.mocked(second.pay).mockResolvedValue({ status: "success", provider: "datamart", service: "ecg", amount: 20, reference: request.reference, message: "Delivered", raw: {} });
  expect((await new UnifiedBillService([first, second]).pay(request)).status).toBe("success");
  expect(first.pay).not.toHaveBeenCalled();
  expect(second.pay).toHaveBeenCalledTimes(1);
});
test("does not call a payment provider when no service is available", async () => {
  const first = provider("vtpass");
  jest.mocked(first.isAvailable).mockResolvedValue(false);
  expect((await new UnifiedBillService([first]).pay(request)).status).toBe("failed");
  expect(first.pay).not.toHaveBeenCalled();
});
