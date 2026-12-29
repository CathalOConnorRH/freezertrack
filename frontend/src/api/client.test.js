import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import * as client from "./client";

vi.mock("axios", () => {
  const mockAxios = {
    create: vi.fn(() => mockAxios),
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  };
  return {
    default: mockAxios,
  };
});

describe("stock-check client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("startStockCheck posts to /stock-check/start", async () => {
    const api = axios.create();
    api.post = vi.fn().mockResolvedValue({ data: { session_id: "s1", total_items: 3 } });

    const result = await client.startStockCheck();

    expect(api.post).toHaveBeenCalledWith("/stock-check/start");
    expect(result).toEqual({ session_id: "s1", total_items: 3 });
  });

  it("scanStockCheck posts barcodes to the session endpoint", async () => {
    const api = axios.create();
    api.post = vi.fn().mockResolvedValue({ data: { scanned: 2 } });

    const result = await client.scanStockCheck("s1", ["123", "456"]);

    expect(api.post).toHaveBeenCalledWith("/stock-check/s1/scan", {
      barcodes: ["123", "456"],
    });
    expect(result).toEqual({ scanned: 2 });
  });

  it("removeMissingItems posts selected barcodes to the session endpoint", async () => {
    const api = axios.create();
    api.post = vi.fn().mockResolvedValue({ data: { removed: 2 } });

    const result = await client.removeMissingItems("s1", ["123", "456"]);

    expect(api.post).toHaveBeenCalledWith("/stock-check/s1/remove-missing", {
      barcodes: ["123", "456"],
    });
    expect(result).toEqual({ removed: 2 });
  });
});
