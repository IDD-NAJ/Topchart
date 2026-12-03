import { render, screen } from "@testing-library/react";
import CallbackPage from "@/app/checkout/callback/page";
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
test("a callback without a reference offers order recovery without verifying or requesting another payment", () => {
  global.fetch = jest.fn();
  render(<CallbackPage />);
  expect(screen.getByRole("heading", { level: 1, name: "Let’s find your order." })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Track an order" })).toHaveAttribute("href", "/track");
  expect(screen.getByText(/before paying again/)).toBeInTheDocument();
  expect(screen.queryByText("Confirming your payment")).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});
