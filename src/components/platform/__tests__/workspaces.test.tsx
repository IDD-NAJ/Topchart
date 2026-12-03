import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import useSWR from "swr";
import { AccountWorkspace } from "../account-workspace";
import { SecurityCenter } from "../security-center";
import { ActionForm } from "../shared";
jest.mock("swr", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("qrcode", () => ({ toDataURL: jest.fn() }));
jest.mock("@simplewebauthn/browser", () => ({ startRegistration: jest.fn(), startAuthentication: jest.fn() }));
const mutate = jest.fn();
beforeEach(() => { jest.clearAllMocks(); global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) }); });
function response(data: unknown) { jest.mocked(useSWR).mockReturnValue({ data, mutate, isLoading: false, error: undefined, isValidating: false } as ReturnType<typeof useSWR>); }
test("recipient creation sends the confirmed network and refreshes records", async () => {
  response({ rows: [] }); render(<AccountWorkspace section="recipients" />);
  fireEvent.change(screen.getByLabelText("Recipient nickname"), { target: { value: "Family" } });
  fireEvent.change(screen.getByLabelText("Ghana mobile number"), { target: { value: "0241234567" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/account/control", expect.objectContaining({ body: JSON.stringify({ action: "recipient.save", phone: "0241234567", name: "Family", network: "MTN" }) })));
  await waitFor(() => expect(mutate).toHaveBeenCalled());
});
test("failed actions display an error and permit retry", async () => {
  const submit = jest.fn().mockRejectedValueOnce(new Error("Verification expired")).mockResolvedValueOnce({ success: true });
  render(<ActionForm title="Sensitive operation" submit={submit}><p>Review the operation</p></ActionForm>);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Verification expired");
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Request completed successfully");
});
test("unverified administrators receive verification guidance before administration", () => {
  response({ state: { role: "owner", mfaRequired: true, mfaVerified: false, mfaEnabled: true }, passkeys: [], sessions: [], events: [], authenticatorEnabled: true });
  render(<SecurityCenter />);
  expect(screen.getByText(/Complete a verification below/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Open administration" })).not.toBeInTheDocument();
  expect(screen.getByLabelText("Authenticator or recovery code")).toBeInTheDocument();
});
test("privacy deletion requires an explicit typed confirmation field", () => {
  response({ rows: [] }); render(<AccountWorkspace section="privacy" />);
  fireEvent.change(screen.getByLabelText("Request type"), { target: { value: "deletion" } });
  expect(screen.getByLabelText("Type DELETE MY ACCOUNT")).toBeRequired();
});
test("read-only operations cannot be submitted by keyboard or button", () => {
  const submit = jest.fn();
  render(<ActionForm title="Read-only action" submit={submit} disabled><p>Review the current information</p></ActionForm>);
  const button = screen.getByRole("button", { name: "Save changes" });
  expect(button).toBeDisabled();
  fireEvent.submit(button.closest("form")!);
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByText("Your role has read-only access to this action.")).toBeInTheDocument();
});
