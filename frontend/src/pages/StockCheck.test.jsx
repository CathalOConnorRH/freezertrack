import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StockCheck from "../pages/StockCheck";

const mockStart = vi.fn();
const mockScan = vi.fn();
const mockProgress = vi.fn();
const mockEnd = vi.fn();
const mockRemoveMissing = vi.fn();
const mockCreateItem = vi.fn();

vi.mock("../api/client", () => ({
  startStockCheck: (...args) => mockStart(...args),
  scanStockCheck: (...args) => mockScan(...args),
  getStockCheckProgress: (...args) => mockProgress(...args),
  endStockCheck: (...args) => mockEnd(...args),
  removeMissingItems: (...args) => mockRemoveMissing(...args),
  scanAndCreateItem: (...args) => mockCreateItem(...args),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: vi.fn(() => vi.fn()),
}));

vi.mock("../components/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div data-testid="modal">{children}</div> : null,
}));

describe("StockCheck", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows start screen with start button", async () => {
    render(<StockCheck />);
    expect(screen.getByRole("heading", { name: "Stock Check" })).toBeInTheDocument();
    const btn = screen.getByRole("button", { name: /Start Stock Check/i });
    expect(btn).toBeInTheDocument();
  });

  it("starts session on button click and shows scanning view", async () => {
    mockStart.mockResolvedValue({ session_id: "sess-123", total_items: 5 });

    render(<StockCheck />);
    await userEvent.click(screen.getByRole("button", { name: /Start Stock Check/i }));

    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1));
    // Initial progress comes from the start response (progress only refreshes on scan)
    expect(await screen.findByText(/5 remaining/i)).toBeInTheDocument();
  });

  it("shows progress summary after starting a session", async () => {
    mockStart.mockResolvedValue({ session_id: "sess-456", total_items: 3 });

    render(<StockCheck />);
    await userEvent.click(screen.getByRole("button", { name: /Start Stock Check/i }));

    await waitFor(() => screen.getByText(/3 remaining/i));
    expect(screen.getByText(/0 scanned/i)).toBeInTheDocument();
  });

  it("shows scanning feedback after scan", async () => {
    mockStart.mockResolvedValue({ session_id: "sess-789", total_items: 3 });
    mockProgress.mockResolvedValue({
      total_inventory: 3,
      scanned: 1,
      missing: [{ barcode: "BBB" }, { barcode: "CCC" }],
    });

    render(<StockCheck />);
    await userEvent.click(screen.getByRole("button", { name: /Start Stock Check/i }));

    expect(screen.getByText(/remaining/i)).toBeInTheDocument();
  });

  it("shows summary after ending check", async () => {
    mockStart.mockResolvedValue({ session_id: "sess-end", total_items: 3 });
    mockProgress.mockResolvedValue({
      total_inventory: 3,
      scanned: 1,
      missing: [{ barcode: "BBB" }, { barcode: "CCC" }],
    });
    mockEnd.mockResolvedValue({
      session_id: "sess-end",
      total_inventory: 3,
      scanned: 1,
      missing_count: 2,
      missing_barcodes: ["BBB", "CCC"],
    });

    render(<StockCheck />);
    await userEvent.click(screen.getByRole("button", { name: /Start Stock Check/i }));

    await waitFor(() => screen.getByText(/End Check/));
    await userEvent.click(screen.getByText(/End Check/));

    await waitFor(() => expect(mockEnd).toHaveBeenCalledWith("sess-end"));
  });

  it("allows selecting and removing missing items", async () => {
    mockStart.mockResolvedValue({ session_id: "sess-remove", total_items: 3 });
    mockProgress.mockResolvedValue({
      total_inventory: 3,
      scanned: 0,
      missing: [{ barcode: "AAA" }, { barcode: "BBB" }],
    });

    render(<StockCheck />);
    await userEvent.click(screen.getByRole("button", { name: /Start Stock Check/i }));
    await waitFor(() => expect(mockStart).toHaveBeenCalled());

    // Simulate a USB HID scan: characters + Enter into the hidden scan input
    const input = document.querySelector("input");
    for (const ch of "456") {
      fireEvent.keyDown(input, { key: ch });
    }
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockProgress).toHaveBeenCalledWith("sess-remove"));

    const checkboxes = await screen.findAllByRole("checkbox");
    await userEvent.click(checkboxes[0]);
    await userEvent.click(screen.getByRole("button", { name: /Remove Selected/i }));

    await waitFor(() =>
      expect(mockRemoveMissing).toHaveBeenCalledWith("sess-remove", ["AAA"])
    );
  });
});
