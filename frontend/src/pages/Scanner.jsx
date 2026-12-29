import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { removeItem, decrementItem, lookupBarcode, searchItems, getItemsByBarcode, getScannerMode, setScannerMode, saveBarcodeMapping } from "../api/client";
import ScanInput from "../components/ScanInput";
import CameraScanner from "../components/CameraScanner";
import TabButton from "../components/TabButton";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import { LogIn, LogOut, X, Pencil, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

export default function Scanner() {
  const isMobile =
    typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
  const [inputTab, setInputTab] = useState(isMobile ? "camera" : "usb");
  const [mode, setMode] = useState("out");
  const [result, setResult] = useState(null);
  const [matches, setMatches] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [fixBarcode, setFixBarcode] = useState(null);
  const [fixName, setFixName] = useState("");
  const [fixBrand, setFixBrand] = useState("");
  const [fixing, setFixing] = useState(false);
  const navigate = useNavigate();
  const intervalRef = useRef(null);

  useEffect(() => {
    const poll = () => getScannerMode().then((s) => setMode(s.mode)).catch(() => {});
    poll();
    const start = () => { intervalRef.current = setInterval(poll, 3000); };
    const stop = () => clearInterval(intervalRef.current);

    start();
    const onVisibility = () => { document.hidden ? stop() : start(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  const changeMode = useCallback((m) => {
    setMode(m);
    setResult(null);
    setMatches(null);
    if (m === "stockCheck") {
      navigate("/stock-check");
      return;
    }
    setScannerMode(m).catch(() => {});
  }, [navigate]);

  const handleScan = async (rawString) => {
    setMatches(null);
    setResult(null);

    // Try parsing as our QR code JSON (has an id field)
    try {
      const parsed = JSON.parse(rawString);
      if (parsed.id) {
        if (mode === "out") {
          await removeItem(parsed.id);
          setResult({
            type: "success",
            message: `${parsed.name || "Item"} removed from freezer`,
          });
        } else {
          setResult({
            type: "warn",
            message: `"${parsed.name || "Item"}" is already in the freezer`,
          });
        }
        return;
      }
    } catch {
      // Not JSON, treat as retail barcode
    }

    if (mode === "out") {
      await handleScanOut(rawString);
    } else {
      await handleScanIn(rawString);
    }
  };

  const handleScanIn = async (barcode) => {
    try {
      const data = await lookupBarcode(barcode);
      if (data.found && data.name) {
        setFixBarcode(barcode);
        setFixName(data.name);
        setFixBrand(data.brand || "");
        setResult(null);
        setMatches(null);
      } else {
        navigate("/add", { state: { barcode, prefill: { name: "", brand: "" } } });
      }
    } catch {
      setResult({ type: "error", message: "Barcode lookup failed. Try again." });
    }
  };

  const handleFixBarcode = async () => {
    if (!fixBarcode || !fixName.trim()) return;
    setFixing(true);
    try {
      await saveBarcodeMapping(fixBarcode, fixName.trim(), fixBrand || null);
      setResult({ type: "success", message: `"${fixBarcode}" → "${fixName.trim()}" saved for future scans` });
      setFixBarcode(null);
      setMatches(null);
    } catch {
      setResult({ type: "error", message: "Failed to save barcode name." });
    } finally {
      setFixing(false);
    }
  };

  const handleUseCached = async () => {
    if (!fixBarcode) return;
    navigate("/add", { state: { barcode: fixBarcode, prefill: { name: fixName, brand: fixBrand } } });
  };

  const handleScanOut = async (barcode) => {
    try {
      // Try direct barcode lookup first (items that stored this barcode)
      const byBarcode = await getItemsByBarcode(barcode);
      if (byBarcode.length === 1) {
        await doRemove(byBarcode[0]);
        return;
      } else if (byBarcode.length > 1) {
        setMatches(byBarcode);
        return;
      }

      // Fall back to name-based search via barcode cache
      const data = await lookupBarcode(barcode);
      const searchName = data.found ? data.name : barcode;

      const found = await searchItems(searchName);

      if (found.length === 0) {
        setResult({
          type: "warn",
          message: `No items matching "${searchName}" found in freezer`,
        });
      } else if (found.length === 1) {
        await doRemove(found[0]);
      } else {
        setMatches(found);
      }
    } catch {
      setResult({ type: "error", message: "Search failed. Try again." });
    }
  };

  const doDecrement = async (item) => {
    setRemoving(item.id);
    try {
      const res = await decrementItem(item.id);
      setMatches(null);
      setResult({
        type: "success",
        message: res.removed
          ? `${item.name} — last serving used, container removed`
          : `${item.name} — 1 serving used (${res.remaining} left)`,
      });
    } catch {
      setResult({ type: "error", message: `Failed to decrement ${item.name}` });
    } finally {
      setRemoving(null);
    }
  };

  const doRemove = async (item) => {
    setRemoving(item.id);
    try {
      await removeItem(item.id);
      setMatches(null);
      setResult({
        type: "success",
        message: `${item.name} (x${item.quantity}) removed from freezer`,
      });
    } catch {
      setResult({ type: "error", message: `Failed to remove ${item.name}` });
    } finally {
      setRemoving(null);
    }
  };

  const resultStyles = {
    success: "bg-ok-soft border-ok/30 text-ok",
    warn: "bg-warn-soft border-warn/30 text-warn",
    error: "bg-danger-soft border-danger/30 text-danger",
  };

  const resultIcons = {
    success: CheckCircle2,
    warn: AlertTriangle,
    error: XCircle,
  };

  const modeHint = mode === "in"
    ? "Scan a barcode to add a new item to the freezer."
    : mode === "stockCheck"
    ? "Scan barcodes to check stock levels."
    : "Scan a barcode or QR label to remove an item from the freezer.";

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="Scanner" subtitle={modeHint} />

      {/* Scan In / Scan Out mode toggle */}
      <div
        role="group"
        aria-label="Scan mode"
        className="flex gap-2 mb-4 p-1 rounded-2xl bg-surface-2"
      >
        <ModeButton
          active={mode === "in"}
          onClick={() => changeMode("in")}
          icon={<LogIn size={16} />}
          label="Scan In"
          color="ok"
        />
        <ModeButton
          active={mode === "out"}
          onClick={() => changeMode("out")}
          icon={<LogOut size={16} />}
          label="Scan Out"
          color="brand"
        />
      </div>

      {/* Stock Check link */}
      <button
        onClick={() => changeMode("stockCheck")}
        className="mb-5 w-full h-11 px-4 inline-flex items-center justify-center gap-2
          bg-warn-soft border border-warn/30 rounded-xl text-sm font-semibold text-warn
          transition-colors hover:opacity-90 active:scale-[0.98]
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
      >
        🔍 Stock Check →
      </button>

      {/* Input method toggle */}
      <div
        role="group"
        aria-label="Scan input method"
        className="flex gap-2 mb-4 sm:mb-6 p-1 rounded-2xl bg-surface-2"
      >
        <TabButton
          active={inputTab === "camera"}
          onClick={() => setInputTab("camera")}
          label="Camera"
        />
        <TabButton
          active={inputTab === "usb"}
          onClick={() => setInputTab("usb")}
          label="USB Scanner"
        />
      </div>

      {inputTab === "usb" && <ScanInput onScan={handleScan} />}
      {inputTab === "camera" && <CameraScanner onScan={handleScan} />}

      {/* Match picker for scan-out with multiple results */}
      {matches && (
        <Card className="mt-4 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <p className="text-sm font-semibold text-ink">
              {matches.length} items found — tap to remove
            </p>
            <button
              onClick={() => setMatches(null)}
              aria-label="Dismiss matches"
              className="p-1 rounded-lg text-muted hover:bg-surface-2 hover:text-ink
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="divide-y divide-line max-h-64 overflow-y-auto">
            {matches.map((item) => (
              <button
                key={item.id}
                onClick={() => doRemove(item)}
                disabled={removing === item.id}
                className="w-full text-left px-4 py-3 hover:bg-surface-2 active:bg-surface-2
                  flex items-center justify-between gap-3 disabled:opacity-50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {item.frozen_date} &middot; x{item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {item.quantity > 1 && (
                    <span
                      onClick={(e) => { e.stopPropagation(); doDecrement(item); }}
                      className="text-xs font-semibold text-warn cursor-pointer hover:underline"
                    >
                      -1
                    </span>
                  )}
                  <span className="text-xs font-semibold text-danger">
                    {removing === item.id ? "..." : "Remove"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Result feedback */}
      {result && (
        <div
          role="status"
          className={`mt-4 sm:mt-6 px-4 py-3 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${resultStyles[result.type]}`}
        >
          {(() => {
            const ResultIcon = resultIcons[result.type];
            return ResultIcon ? <ResultIcon size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> : null;
          })()}
          <span>{result.message}</span>
        </div>
      )}

      {/* Barcode name fix form */}
      {fixBarcode && (
        <Card className="mt-4 border-warn/40 p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-warn mb-1 flex items-center gap-2">
            <Pencil size={16} aria-hidden="true" />
            Fix Barcode Name
          </h3>
          <p className="text-xs text-muted mb-4">
            This barcode currently resolves to "{fixName}". Edit the name below so future scans resolve correctly.
          </p>
          <label className="block text-xs font-semibold text-muted mb-1.5">Barcode</label>
          <input
            type="text"
            value={fixBarcode}
            readOnly
            className="w-full rounded-xl border border-line bg-surface-2 px-3 h-10 text-sm text-muted font-mono mb-3"
          />
          <label className="block text-xs font-semibold text-muted mb-1.5">Product Name</label>
          <input
            type="text"
            value={fixName}
            onChange={(e) => setFixName(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm mb-3
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
          />
          <label className="block text-xs font-semibold text-muted mb-1.5">Brand (optional)</label>
          <input
            type="text"
            value={fixBrand}
            onChange={(e) => setFixBrand(e.target.value)}
            placeholder="Optional"
            className="w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm mb-4
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleFixBarcode} disabled={fixing || !fixName.trim()} className="flex-1">
              {fixing ? "Saving..." : "Save"}
            </Button>
            <Button variant="secondary" onClick={handleUseCached} className="flex-1">
              Use as-is → Add Item
            </Button>
            <Button
              variant="ghost"
              onClick={() => { setFixBarcode(null); setResult(null); }}
            >
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

const MODE_COLORS = {
  ok: "bg-ok text-white shadow-sm",
  brand: "bg-brand text-white shadow-sm",
  amber: "bg-warn text-white shadow-sm",
};

function ModeButton({ active, onClick, icon, label, color }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold
        transition-colors active:scale-[0.98]
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]
        ${active
          ? MODE_COLORS[color]
          : "text-muted hover:bg-surface hover:text-ink"}`}
    >
      {icon}
      {label}
    </button>
  );
}
