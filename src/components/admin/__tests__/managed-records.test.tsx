import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ManagedRecords } from "@/components/admin/managed-records";
import useSWR from "swr";
import { adminMutate } from "@/lib/admin-fetcher";

jest.mock("swr", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/admin-fetcher", () => ({ adminFetcher: jest.fn(), adminMutate: jest.fn(), exportToCsv: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
const mutate = jest.fn();
const response = {
  rows: [{ id: "product-1", name: "Ghana data", price: 12 }],
  columns: [{ name: "id", dataType: "uuid", isNullable: false, defaultValue: "gen_random_uuid()", isPrimaryKey: true }, { name: "name", dataType: "text", isNullable: false, defaultValue: null, isPrimaryKey: false }, { name: "price", dataType: "numeric", isNullable: false, defaultValue: null, isPrimaryKey: false }],
  primaryKeys: ["id"], pagination: { total: 1 },
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSWR).mockReturnValue({ data: response, error: undefined, isLoading: false, isValidating: false, mutate } as ReturnType<typeof useSWR>);
  jest.mocked(adminMutate).mockResolvedValue({ success: true });
});
test("searches with an encoded query and resets pagination", () => {
  render(<ManagedRecords title="Products" table="esim_products" />);
  fireEvent.change(screen.getByRole("textbox", { name: "Search products" }), { target: { value: "Ghana & data" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(useSWR).toHaveBeenLastCalledWith(expect.stringContaining("q=Ghana%20%26%20data"), expect.anything(), expect.anything());
});
test("creates a record through the API and refreshes the table", async () => {
  render(<ManagedRecords title="Products" table="esim_products" />);
  fireEvent.click(screen.getByRole("button", { name: "Add record" }));
  fireEvent.change(screen.getByLabelText("Name *"), { target: { value: "Travel plan" } });
  fireEvent.change(screen.getByLabelText("Price *"), { target: { value: "20" } });
  fireEvent.click(screen.getByRole("button", { name: "Save record" }));
  await waitFor(() => expect(adminMutate).toHaveBeenCalledWith("/api/admin/db/esim_products", "POST", { data: { name: "Travel plan", price: "20" } }));
  await waitFor(() => expect(mutate).toHaveBeenCalled());
});
test("requires confirmation before deleting", async () => {
  render(<ManagedRecords title="Products" table="esim_products" />);
  fireEvent.click(screen.getByRole("button", { name: "Delete record product-1" }));
  expect(adminMutate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Delete record" }));
  await waitFor(() => expect(adminMutate).toHaveBeenCalledWith("/api/admin/db/esim_products", "DELETE", { id: "product-1" }));
});
test("shows a retry action on errors", () => {
  jest.mocked(useSWR).mockReturnValue({ data: undefined, error: new Error("Service unavailable"), isLoading: false, isValidating: false, mutate } as ReturnType<typeof useSWR>);
  render(<ManagedRecords title="Products" table="esim_products" />);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(mutate).toHaveBeenCalled();
});
test("financial event pages expose no editing controls", () => {
  render(<ManagedRecords title="Payment events" table="payment_events" readOnly />);
  expect(screen.queryByRole("button", { name: "Add record" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Edit record product-1" })).not.toBeInTheDocument();
});
