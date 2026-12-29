import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import ScanInput from "../components/ScanInput";
import CameraScanner from "../components/CameraScanner";
import Modal from "../components/Modal";
import TabButton from "../components/TabButton";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import PageHeader from "../components/ui/PageHeader";
import { CheckCheck, PackageSearch, ClipboardCheck } from "lucide-react";

import {
  startStockCheck,
  scanStockCheck,
  getStockCheckProgress,
  endStockCheck,
  removeMissingItems,
  scanAndCreateItem,
} from "../api/client";

const PHASES = {
  START: "start",
  SCANNING: "scanning",
  SUMMARY: "summary",
};

export default function StockCheck() {
  const [phase, setPhase] = useState(PHASES.START);
  const [sessionId, setSessionId] = useState(null);
  const [progress, setProgress] = useState(null);
  const [missingItems, setMissingItems] = useState([]);
  const [selectedMissing, setSelectedMissing] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [inputTab, setInputTab] = useState("usb");

  // Modal state for adding unknown retail items
  const [showAddModal, setShowAddModal] = useState(false);
  const [pendingBarcode, setPendingBarcode] = useState(null);
  const [addForm, setAddForm] = useState({ name: "", brand: "" });
  const [addError, setAddError] = useState(null);

  const navigate = useNavigate();

  const handleStart = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await startStockCheck();
      setSessionId(data.session_id);
      setPhase(PHASES.SCANNING);
      setProgress({ total: data.total_items, scanned: 0 });
    } catch (err) {
      setError("Failed to start stock check");
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async (barcode) => {
    if (!sessionId) return;

    setScanResult(null);
    try {
      await scanStockCheck(sessionId, [barcode]);
      // Refresh progress immediately
      await refreshProgress();
      setScanResult({ type: "found", text: "Scanned" });
      setTimeout(() => setScanResult(null), 2000);
    } catch (err) {
      setError("Scan failed — try again");
    }
  };

  const handleUnknownBarcode = async (barcode) => {
    setPendingBarcode(barcode);
    setAddForm({ name: "", brand: "" });
    setAddError(null);
    setShowAddModal(true);
  };

  const handleAddSubmit = async () => {
    if (!sessionId || !pendingBarcode) return;
    if (!addForm.name.trim()) {
      setAddError("Name is required");
      return;
    }
    setLoading(true);
    setShowAddModal(false);
    try {
      const data = await scanAndCreateItem(sessionId, {
        name: addForm.name.trim(),
        brand: addForm.brand.trim() || null,
        barcode: pendingBarcode,
        frozen_date: new Date().toISOString().split("T")[0],
        quantity: 1,
      });
      await refreshProgress();
      setScanResult({ type: "created", text: `Added "${data.item.name}"` });
      setTimeout(() => setScanResult(null), 3000);
    } catch (err) {
      setAddError("Failed to add item");
    } finally {
      setLoading(false);
    }
  };

  const refreshProgress = async () => {
    if (!sessionId) return;
    try {
      const data = await getStockCheckProgress(sessionId);
      setProgress({ total: data.total_inventory, scanned: data.scanned });
      setMissingItems(data.missing || []);
    } catch {}
  };

  const handleEnd = async () => {
    setLoading(true);
    try {
      await endStockCheck(sessionId);
      setPhase(PHASES.SUMMARY);
    } catch (err) {
      setError("Failed to end stock check");
    } finally {
      setLoading(false);
    }
  };

  const toggleMissingSelection = (barcode) => {
    setSelectedMissing((prev) => {
      const next = new Set(prev);
      if (next.has(barcode)) {
        next.delete(barcode);
      } else {
        next.add(barcode);
      }
      return next;
    });
  };

  const selectAllMissing = () => {
    setSelectedMissing(new Set(missingItems.map((i) => i.barcode)));
  };

  const deselectAllMissing = () => {
    setSelectedMissing(new Set());
  };

  const handleRemoveSelected = async () => {
    if (selectedMissing.size === 0) return;
    setLoading(true);
    try {
      await removeMissingItems(sessionId, [...selectedMissing]);
      await refreshProgress();
      setSelectedMissing(new Set());
    } catch (err) {
      setError("Failed to remove items");
    } finally {
      setLoading(false);
    }
  };

  const handleGoHome = () => {
    navigate("/");
  };

  const inputCls =
    "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

  const scanResultStyles = {
    found: "bg-ok-soft border-ok/30 text-ok",
    created: "bg-brand-soft border-brand/30 text-brand",
    error: "bg-danger-soft border-danger/30 text-danger",
  };

  function ProgressBar() {
    const pct = progress.total > 0 ? (progress.scanned / progress.total) * 100 : 0;
    return (
      <div
        className="w-full bg-surface-2 rounded-full h-2 overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.scanned}
        aria-label="Stock check progress"
      >
        <div
          className="bg-brand h-2 rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────

  if (phase === PHASES.START) {
    return (
      <div className="max-w-lg mx-auto p-4">
        <PageHeader title="Stock Check" />
        <Card className="flex flex-col items-center justify-center text-center px-6 py-12 gap-5">
          <div className="grid place-items-center w-14 h-14 rounded-2xl bg-brand-soft text-brand">
            <ClipboardCheck size={28} aria-hidden="true" />
          </div>
          <p className="text-sm text-muted max-w-sm">
            Scan every item in the freezer to verify stock levels. Missing items
            are ones that were never scanned — they may have been removed without
            being recorded.
          </p>
          <Button
            onClick={handleStart}
            disabled={loading}
            size="lg"
            className="w-full sm:w-auto px-8 py-6 h-auto text-lg"
          >
            {loading ? "Starting..." : "Start Stock Check"}
          </Button>
        </Card>
      </div>
    );
  }

  if (phase === PHASES.SUMMARY) {
    return (
      <div className="max-w-lg mx-auto p-4">
        <PageHeader
          title="Stock Check Complete"
          actions={
            <Button variant="ghost" size="sm" onClick={handleGoHome}>
              Go Home
            </Button>
          }
        />

        {progress && (
          <Card className="p-4 mb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold text-muted">Scanned</span>
              <Badge tone={progress.scanned >= progress.total ? "ok" : "warn"}>
                {progress.scanned} / {progress.total}
              </Badge>
            </div>
            <ProgressBar />
          </Card>
        )}

        {missingItems.length > 0 && (
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-ink mb-2 flex items-center justify-between">
              <Badge tone="danger">{missingItems.length} item{missingItems.length !== 1 ? "s" : ""} missing</Badge>
            </h3>
            <div className="bg-danger-soft border border-danger/30 rounded-2xl p-4">
              <p className="text-sm text-danger mb-3">
                These items were in inventory but were not scanned during this stock check.
              </p>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {missingItems.map((item) => (
                  <div key={item.barcode} className="flex items-center gap-2 text-sm">
                    <span className="font-mono text-danger">{item.barcode}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {missingItems.length === 0 && (
          <div className="bg-ok-soft border border-ok/30 rounded-2xl p-4 text-sm font-medium text-ok flex items-center gap-2">
            <CheckCheck size={16} className="shrink-0" aria-hidden="true" />
            All items scanned! Stock is up to date.
          </div>
        )}
      </div>
    );
  }

  // SCANNING phase
  return (
    <div className="max-w-lg mx-auto p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => { setPhase(PHASES.START); setSessionId(null); }}
        >
          ← Cancel
        </Button>
        <Button variant="outlineDanger" size="sm" onClick={handleEnd} disabled={loading}>
          End Check
        </Button>
      </div>
      <PageHeader
        title="Stock Check"
        subtitle={progress ? `${progress.scanned} of ${progress.total} items verified` : undefined}
      />

      {/* Session progress */}
      {progress && (
        <Card className="p-4 mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <Badge tone="ok">{progress.scanned} scanned</Badge>
            <Badge tone="warn">{progress.total - progress.scanned} remaining</Badge>
          </div>
          <ProgressBar />
        </Card>
      )}

      {/* Scan result feedback */}
      {scanResult && (
        <div
          role="status"
          className={`mb-4 px-4 py-3 rounded-xl border text-sm font-semibold flex items-center gap-2 ${scanResultStyles[scanResult.type] || scanResultStyles.error}`}
        >
          {scanResult.text}
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 rounded-xl bg-danger-soft border border-danger/30 text-sm font-medium text-danger"
        >
          {error}
        </div>
      )}

      {/* Scanner input */}
      <div
        role="group"
        aria-label="Scan input method"
        className="flex gap-2 mb-3 p-1 rounded-2xl bg-surface-2"
      >
        <TabButton
          active={inputTab === "usb"}
          onClick={() => setInputTab("usb")}
          label="USB Scanner"
        />
        <TabButton
          active={inputTab === "camera"}
          onClick={() => setInputTab("camera")}
          label="Camera"
        />
      </div>

      {inputTab === "usb" && (
        <div className="relative">
          <ScanInput onScan={(barcode) => {
            // For simplicity, all barcodes go through the same handler.
            // In a real app, you'd detect if it's a known retail barcode vs inventory QR.
            handleScan(barcode);
          }} />
        </div>
      )}
      {inputTab === "camera" && (
        <CameraScanner onScan={(barcode) => handleScan(barcode)} />
      )}

      {/* Missing items panel */}
      {progress && progress.total - progress.scanned > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <PackageSearch size={16} className="text-muted" aria-hidden="true" />
              Missing ({missingItems.length})
            </h3>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={selectAllMissing}>
                Select All
              </Button>
              <Button variant="ghost" size="sm" onClick={deselectAllMissing}>
                Deselect
              </Button>
            </div>
          </div>
          <Card className="overflow-hidden">
            <div className="max-h-80 overflow-y-auto divide-y divide-line">
              {missingItems.slice(0, 20).map((item) => (
                <label
                  key={item.barcode}
                  className={`flex items-center gap-3 px-4 py-3 hover:bg-surface-2 cursor-pointer transition-colors ${
                    selectedMissing.has(item.barcode) ? "bg-brand-soft" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedMissing.has(item.barcode)}
                    onChange={() => toggleMissingSelection(item.barcode)}
                    className="w-4 h-4 rounded border-line accent-[var(--c-brand)]
                      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
                  />
                  <span className="text-sm font-mono text-ink">{item.barcode}</span>
                </label>
              ))}
            </div>
          </Card>

          {missingItems.length > 20 && (
            <p className="text-xs text-muted mt-1">
              Showing first 20 of {missingItems.length}
            </p>
          )}

          {selectedMissing.size > 0 && (
            <div className="flex gap-2 mt-3">
              <Button
                variant="danger"
                onClick={handleRemoveSelected}
                disabled={loading}
              >
                Remove Selected ({selectedMissing.size})
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Add unknown item modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Item"
      >
        <form onSubmit={(e) => { e.preventDefault(); handleAddSubmit(); }} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">Barcode</label>
            <input
              type="text"
              value={pendingBarcode || ""}
              readOnly
              className="w-full rounded-xl border border-line bg-surface-2 px-3 h-10 text-sm font-mono text-muted"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">Name *</label>
            <input
              type="text"
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              placeholder="Product name"
              className={inputCls}
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">Brand</label>
            <input
              type="text"
              value={addForm.brand}
              onChange={(e) => setAddForm({ ...addForm, brand: e.target.value })}
              placeholder="Optional brand"
              className={inputCls}
            />
          </div>
          {addError && (
            <p className="text-sm text-danger">{addError}</p>
          )}
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={loading}
              className="flex-1"
            >
              Add Item
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
