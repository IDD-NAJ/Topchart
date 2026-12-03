import { fireEvent, render, screen } from "@testing-library/react";
import { WorkspaceToolbar } from "@/components/workspace-toolbar";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
test("finds a dashboard page and clears results with Escape", () => {
  render(<WorkspaceToolbar />);
  const input = screen.getByRole("searchbox", { name: "Find a page" });
  fireEvent.change(input, { target: { value: "wallet" } });
  expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("href", "/dashboard/wallet");
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("region", { name: "Matching pages" })).not.toBeInTheDocument();
});
test("shows an empty result and an accessible clear action", () => {
  render(<WorkspaceToolbar admin />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nonexistent" } });
  expect(screen.getByText(/No pages found/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole("searchbox")).toHaveValue("");
});
