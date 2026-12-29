import { useState, useEffect, useRef } from "react";
import {
  getConfig, updateConfig, triggerUpdate, getUpdateStatus,
  restartService, restoreBackup, getPrinterStatus, invalidateLabelCache,
  getFreezers, createFreezer, deleteFreezer,
  purgeAllItems, purgeHistory, purgeBarcodeCache, purgeShopping,
} from "../api/client";
import {
  RefreshCw, Save, RotateCcw, Download, FileDown, Upload,
  Printer, Plus, Trash2, Sun, Moon, Monitor, AlertTriangle,
} from "lucide-react";
import useTheme from "../hooks/useTheme";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import Modal from "../components/Modal";
import EmptyState from "../components/ui/EmptyState";
import { CardListSkeleton } from "../components/ui/Skeleton";

const CONFIG_FIELDS = {
  NIIMBOT_MAC: { label: "Printer Bluetooth MAC", placeholder: "AA:BB:CC:DD:EE:FF" },
  AUTO_PRINT: { label: "Auto-print labels on add", type: "toggle" },
  UPC_ITEM_DB_KEY: { label: "UPC Item DB API Key", placeholder: "Optional" },
  BARCODE_LOOKUP_API_KEY: { label: "Barcode Lookup API Key", placeholder: "Optional — barcodelookup.com" },
  BARCODE_CACHE_TTL_SECONDS: { label: "Barcode cache TTL (seconds)", type: "number" },
  ALERT_DAYS_FROZEN: { label: "Alert after days frozen", type: "number" },
  LOW_STOCK_THRESHOLD: { label: "Low stock alert threshold", type: "number" },
};

const LABEL_FIELDS = {
  LABEL_WIDTH: { label: "Label width (px)", type: "number" },
  LABEL_HEIGHT: { label: "Label height (px)", type: "number" },
  LABEL_FONT_SIZE: { label: "Font size", type: "number" },
  LABEL_SHOW_BRAND: { label: "Show brand on label", type: "toggle" },
  LABEL_SHOW_NOTES: { label: "Show notes on label", type: "toggle" },
  LABEL_SHOW_CATEGORY: { label: "Show category on label", type: "toggle" },
};

/* Shared form-control classes (UI kit §3) */
const inputCls =
  "w-full h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";
const labelCls = "block text-xs font-semibold text-muted mb-1.5";
/* Anchor styling matching Button variant="secondary" */
const linkCls =
  "inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold " +
  "bg-surface-2 text-ink border border-line hover:border-brand/50 active:scale-[0.98] " +
  "transition-[background,color,border-color,transform] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

function Msg({ kind, children }) {
  return (
    <div
      className={`px-3 py-2.5 rounded-xl text-sm font-medium ${
        kind === "ok" ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
      }`}
    >
      {children}
    </div>
  );
}

export default function Admin() {
  const { theme, setTheme } = useTheme();
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState(false);
  // Destructive-action confirmation: { title, message, action, errorText }
  const [confirmOp, setConfirmOp] = useState(null);

  const runConfirmed = async () => {
    const op = confirmOp;
    setConfirmOp(null);
    if (!op) return;
    try {
      const msg = await op.action();
      if (msg) setSaveMsg({ type: "ok", text: msg });
    } catch {
      setSaveMsg({ type: "err", text: op.errorText || "Action failed." });
    }
  };
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [updateLog, setUpdateLog] = useState("");
  const [updateDone, setUpdateDone] = useState(null);
  const [restarting, setRestarting] = useState(false);
  const [printerStatus, setPrinterStatus] = useState(null);
  const [freezers, setFreezers] = useState([]);
  const [newFreezerName, setNewFreezerName] = useState("");
  const logRef = useRef(null);

  useEffect(() => {
    getConfig()
      .then((data) => { setConfig(data); setForm(data.settings); })
      .catch(() => setLoadError(true));
    getFreezers().then(setFreezers).catch(() => {});
  }, []);

  useEffect(() => {
    if (!updating) return;
    const id = setInterval(async () => {
      try {
        const status = await getUpdateStatus();
        setUpdateLog(status.log || "");
        if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
        if (!status.running) {
          setUpdating(false);
          setUpdateDone(status.exit_code === 0 ? "success" : "failed");
          clearInterval(id);
        }
      } catch {}
    }, 2000);
    return () => clearInterval(id);
  }, [updating]);

  const handleSave = async () => {
    setSaving(true); setSaveMsg(null);
    try {
      const res = await updateConfig(form);
      if (res.updated.length > 0) {
        setSaveMsg({ type: "ok", text: `Updated: ${res.updated.join(", ")}. ${res.restart_required ? "Restart required." : ""}` });
        if (res.updated.some((k) => k.startsWith("LABEL_"))) {
          await invalidateLabelCache();
        }
      } else {
        setSaveMsg({ type: "ok", text: "No changes to save." });
      }
    } catch { setSaveMsg({ type: "err", text: "Failed to save." }); }
    finally { setSaving(false); }
  };

  const handleRestart = async () => {
    setRestarting(true);
    try { await restartService(); setSaveMsg({ type: "ok", text: "Service restarted." }); }
    catch { setSaveMsg({ type: "err", text: "Failed to restart." }); }
    finally { setRestarting(false); }
  };

  const handleUpdate = () => {
    setConfirmOp({
      title: "Update FreezerTrack",
      message: "Update FreezerTrack to the latest version?",
      action: async () => {
        setUpdating(true); setUpdateLog(""); setUpdateDone(null);
        try {
          await triggerUpdate();
        } catch (e) {
          if (e.response?.status === 409) setUpdateLog("Update already in progress...\n");
          else { setUpdating(false); setUpdateDone("failed"); }
        }
      },
    });
  };

  const checkPrinter = async () => {
    setPrinterStatus(null);
    try { setPrinterStatus(await getPrinterStatus()); }
    catch { setPrinterStatus({ connected: false, error: "Check failed" }); }
  };

  const handleAddFreezer = async () => {
    if (!newFreezerName.trim()) return;
    await createFreezer({ name: newFreezerName.trim() });
    setNewFreezerName("");
    getFreezers().then(setFreezers);
  };

  const handleDeleteFreezer = (id) => {
    setConfirmOp({
      title: "Delete freezer",
      message: "Delete this freezer? Freezers with items in them cannot be deleted.",
      errorText: "Cannot delete a freezer that has items in it.",
      action: async () => {
        await deleteFreezer(id);
        getFreezers().then(setFreezers);
        return "Freezer deleted.";
      },
    });
  };

  const handlePurgeAllItems = () => {
    setConfirmOp({
      title: "Purge all items",
      message: "Delete ALL food items (active + deleted)? This cannot be undone.",
      errorText: "Failed to purge items.",
      action: async () => {
        const res = await purgeAllItems();
        return `Deleted ${res.deleted} items.`;
      },
    });
  };

  const handlePurgeHistory = () => {
    setConfirmOp({
      title: "Purge history",
      message: "Hard-delete all soft-deleted items? This cannot be undone.",
      errorText: "Failed to purge history.",
      action: async () => {
        const res = await purgeHistory();
        return `Deleted ${res.deleted} deleted items.`;
      },
    });
  };

  const handlePurgeBarcodeCache = () => {
    setConfirmOp({
      title: "Clear barcode cache",
      message: "Clear the barcode lookup cache?",
      errorText: "Failed to purge cache.",
      action: async () => {
        const res = await purgeBarcodeCache();
        return `Cleared ${res.deleted} cache entries.`;
      },
    });
  };

  const handlePurgeShopping = () => {
    setConfirmOp({
      title: "Purge shopping list",
      message: "Delete all shopping list items (active + completed)?",
      errorText: "Failed to purge shopping list.",
      action: async () => {
        const res = await purgeShopping();
        return `Deleted ${res.deleted} shopping items.`;
      },
    });
  };

  const set = (key) => (e) => {
    const val = e.target.type === "checkbox" ? String(e.target.checked) : e.target.value;
    setForm((f) => ({ ...f, [key]: val }));
  };

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto">
        <PageHeader title="Admin" />
        <Card className="p-6 text-center">
          <p className="text-danger font-medium mb-2">Failed to load settings</p>
          <p className="text-sm text-muted">Check that FreezerTrack is fully installed.</p>
        </Card>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="max-w-2xl mx-auto">
        <PageHeader title="Admin" />
        <CardListSkeleton count={5} />
      </div>
    );
  }

  const isTruthy = (v) => v === "true" || v === "True";

  const renderFields = (fields) =>
    Object.entries(fields).map(([key, meta]) => (
      <div key={key}>
        <label className={labelCls}>{meta.label}</label>
        {meta.type === "toggle" ? (
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isTruthy(form[key])}
              onChange={(e) => setForm((f) => ({ ...f, [key]: String(e.target.checked) }))}
              className="w-5 h-5 sm:w-4 sm:h-4 rounded accent-[var(--c-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
            />
            <span className="text-sm text-muted">{isTruthy(form[key]) ? "Enabled" : "Disabled"}</span>
          </label>
        ) : (
          <input
            type={meta.type === "number" ? "number" : "text"}
            value={form[key] || ""}
            onChange={set(key)}
            placeholder={meta.placeholder || ""}
            className={inputCls}
          />
        )}
      </div>
    ));

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-6">
      <PageHeader title="Admin" />

      {/* Appearance */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">Appearance</h3>
        <div className="flex gap-2 rounded-xl bg-surface-2 p-1">
          {[
            { value: "light", icon: Sun, label: "Light" },
            { value: "dark", icon: Moon, label: "Dark" },
            { value: "system", icon: Monitor, label: "System" },
          ].map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-lg text-sm font-semibold transition-colors active:scale-[0.98]
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]
                ${theme === value ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-surface hover:text-ink"}`}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Printer Status */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">Printer</h3>
        <Button variant="secondary" onClick={checkPrinter} className="w-full">
          <Printer size={16} aria-hidden="true" />
          Check Printer Status
        </Button>
        {printerStatus && (
          <div
            className={`mt-3 flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${
              printerStatus.connected ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${printerStatus.connected ? "bg-ok" : "bg-danger"}`} />
            {printerStatus.connected
              ? `Connected (${printerStatus.mac})`
              : `Not connected: ${printerStatus.error || "unreachable"}`}
          </div>
        )}
      </Card>

      {/* Configuration */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-4">Configuration</h3>
        <div className="space-y-4">{renderFields(CONFIG_FIELDS)}</div>
        {saveMsg && <div className="mt-4"><Msg kind={saveMsg.type}>{saveMsg.text}</Msg></div>}
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mt-5">
          <Button onClick={handleSave} disabled={saving} className="flex-1">
            <Save size={16} aria-hidden="true" />
            {saving ? "Saving..." : "Save Settings"}
          </Button>
          <Button variant="secondary" onClick={handleRestart} disabled={restarting} className="flex-1">
            <RotateCcw size={16} aria-hidden="true" />
            {restarting ? "Restarting..." : "Restart Service"}
          </Button>
        </div>
      </Card>

      {/* Label Settings */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-4">Label Template</h3>
        <div className="space-y-4">{renderFields(LABEL_FIELDS)}</div>
        <p className="text-xs text-muted mt-3">Save settings above to apply. Cached labels will be regenerated on next print.</p>
      </Card>

      {/* Freezer Management */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">Freezers</h3>
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            placeholder="New freezer name..."
            value={newFreezerName}
            onChange={(e) => setNewFreezerName(e.target.value)}
            className={`flex-1 ${inputCls}`}
            aria-label="New freezer name"
          />
          <Button onClick={handleAddFreezer} disabled={!newFreezerName.trim()} aria-label="Add freezer">
            <Plus size={18} aria-hidden="true" />
          </Button>
        </div>
        <div className="space-y-2">
          {freezers.map((f) => (
            <div key={f.id} className="flex items-center justify-between bg-surface-2 rounded-xl px-4 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{f.name}</p>
                <p className="text-xs text-muted">{f.item_count} items{f.location ? ` · ${f.location}` : ""}</p>
              </div>
              <button
                onClick={() => handleDeleteFreezer(f.id)}
                aria-label={`Delete freezer ${f.name}`}
                className="p-1 rounded-lg text-muted hover:text-danger hover:bg-danger-soft transition-colors
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        {freezers.length === 0 && (
          <EmptyState
            icon={Plus}
            title="No freezers configured. Items use the default freezer."
          />
        )}
      </Card>

      {/* Data Management */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-4">Data Management</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mb-4">
          <a href="/api/admin/export/csv" download className={linkCls}>
            <FileDown size={16} aria-hidden="true" />
            Export CSV
          </a>
          <a href="/api/admin/export/json" download className={linkCls}>
            <FileDown size={16} aria-hidden="true" />
            Export JSON
          </a>
        </div>
        <div className="border-t border-line pt-4">
          <h4 className="text-sm font-semibold text-ink mb-3">Database Backup</h4>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <a href="/api/admin/backup" download className={`${linkCls} flex-1 bg-brand text-white border-transparent hover:bg-brand-strong`}>
              <Download size={16} aria-hidden="true" />
              Download Backup
            </a>
            <label
              className={`flex-1 ${linkCls} border-danger text-danger hover:bg-danger-soft cursor-pointer
                focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--c-ring)]`}
            >
              <Upload size={16} aria-hidden="true" />
              Restore Backup
              <input type="file" accept=".db" className="hidden" onChange={async (e) => {
                const file = e.target.files?.[0]; if (!file) return;
                setConfirmOp({
                  title: "Restore backup",
                  message: `Restore "${file.name}"? This will REPLACE all current data.`,
                  errorText: "Failed to restore.",
                  action: async () => {
                    const res = await restoreBackup(file);
                    return res.message;
                  },
                });
                e.target.value = "";
              }} />
            </label>
          </div>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="p-4 sm:p-6 border-danger/40">
        <h3 className="text-sm font-bold text-danger flex items-center gap-2 mb-1">
          <AlertTriangle size={16} aria-hidden="true" />
          Danger Zone
        </h3>
        <p className="text-xs text-muted mb-4">These operations permanently delete data and cannot be undone.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
          <Button variant="danger" onClick={handlePurgeAllItems}>
            <Trash2 size={16} aria-hidden="true" />
            Delete All Items
          </Button>
          <Button variant="danger" onClick={handlePurgeHistory}>
            <Trash2 size={16} aria-hidden="true" />
            Purge Deleted Items
          </Button>
          <Button variant="outlineDanger" onClick={handlePurgeBarcodeCache}>Clear Barcode Cache</Button>
          <Button variant="outlineDanger" onClick={handlePurgeShopping}>Clear Shopping List</Button>
        </div>
      </Card>

      {/* Software Update */}
      <Card className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-2">Software Update</h3>
        <p className="text-sm text-muted mb-4">Pull latest from GitHub, rebuild, and restart.</p>
        <Button variant="secondary" onClick={handleUpdate} disabled={updating} className="w-full">
          {updating ? (
            <>
              <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
              Updating...
            </>
          ) : (
            <>
              <Download size={16} aria-hidden="true" />
              Check for Updates
            </>
          )}
        </Button>
        {(updateLog || updateDone) && (
          <div className="mt-4">
            <div
              ref={logRef}
              className="bg-surface-2 border border-line text-ink text-xs font-mono rounded-xl p-3 sm:p-4 max-h-64 overflow-y-auto whitespace-pre-wrap"
            >
              {updateLog || "Waiting..."}
            </div>
            {updateDone && (
              <div className="mt-3">
                <Msg kind={updateDone === "success" ? "ok" : "err"}>
                  {updateDone === "success" ? "Update complete. App will reload shortly." : "Update failed. Check log above."}
                </Msg>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Destructive-action confirmation dialog */}
      <Modal open={!!confirmOp} onClose={() => setConfirmOp(null)} title={confirmOp?.title || ""}>
        {confirmOp && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="shrink-0 text-danger mt-0.5" aria-hidden="true" />
              <p className="text-sm text-ink">{confirmOp.message}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOp(null)}>Cancel</Button>
              <Button variant="danger" onClick={runConfirmed}>Confirm</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
