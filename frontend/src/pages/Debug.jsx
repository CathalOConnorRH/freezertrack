import { useState, useEffect, useCallback } from "react";
import {
  getItems,
  getHistory,
  deleteItem,
  purgeHistory,
  purgeAllItems,
  purgeBarcodeCache,
  purgeShopping,
} from "../api/client";
import {
  RefreshCw,
  Trash2,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Package,
  Archive,
} from "lucide-react";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import TabButton from "../components/TabButton";
import Modal from "../components/Modal";
import { CardListSkeleton } from "../components/ui/Skeleton";

const DANGER_ACTIONS = [
  {
    key: "history",
    label: "Purge History",
    description: "Hard-delete all removed items from the database.",
    confirmTitle: "Purge all history?",
    confirmMessage:
      "This will permanently delete every food item marked as removed. This cannot be undone.",
    action: purgeHistory,
  },
  {
    key: "all",
    label: "Purge All Items",
    description: "Hard-delete every food item — active and removed.",
    confirmTitle: "Purge ALL items?",
    confirmMessage:
      "This will permanently delete every food item in the database (active + history). This cannot be undone.",
    action: purgeAllItems,
  },
  {
    key: "barcode",
    label: "Clear Barcode Cache",
    description: "Remove all cached barcode lookups.",
    confirmTitle: "Clear barcode cache?",
    confirmMessage:
      "All cached barcode-to-product mappings will be deleted. Future scans will re-fetch from external APIs.",
    action: purgeBarcodeCache,
  },
  {
    key: "shopping",
    label: "Clear Shopping List",
    description: "Delete all shopping list items (active + completed).",
    confirmTitle: "Clear shopping list?",
    confirmMessage:
      "Every item on the shopping list will be permanently deleted.",
    action: purgeShopping,
  },
];

const COLS = [
  "id",
  "name",
  "brand",
  "category",
  "barcode",
  "frozen_date",
  "quantity",
  "shelf_life_days",
  "freezer_id",
  "notes",
  "removed_at",
  "qr_code_id",
  "created_at",
];

export default function Debug() {
  const [active, setActive] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("active");
  const [confirm, setConfirm] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const fetchData = useCallback(() => {
    setLoading(true);
    Promise.all([
      getItems().then(setActive),
      getHistory().then(setHistory),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDeleteRow = (item) => {
    setConfirm({
      title: "Delete item?",
      message: `Permanently delete "${item.name}" (${item.id.slice(0, 8)}…) from the database?`,
      onConfirm: async () => {
        setConfirm(null);
        try {
          await deleteItem(item.id);
          fetchData();
        } catch {
          /* endpoint returns 204, swallow */
        }
      },
    });
  };

  const handleBulkAction = (action) => {
    setConfirm({
      title: action.confirmTitle,
      message: action.confirmMessage,
      onConfirm: async () => {
        setConfirm(null);
        setBusyAction(action.key);
        try {
          await action.action();
          fetchData();
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const items = tab === "active" ? active : history;
  const toggleRow = (id) => setExpandedId((cur) => (cur === id ? null : id));

  return (
    <div className="max-w-full mx-auto">
      {confirm && (
        <Modal
          open
          onClose={() => setConfirm(null)}
          title={confirm.title}
        >
          <div className="flex items-start gap-3 mb-6">
            <AlertTriangle size={20} className="text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-muted">{confirm.message}</p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirm.onConfirm}>
              Delete
            </Button>
          </div>
        </Modal>
      )}

      <PageHeader
        title="Debug — Raw DB Rows"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {/* Status cards */}
      <div className="grid grid-cols-2 gap-3 mb-4 sm:mb-6">
        <Card className="p-4 flex items-center gap-3">
          <div className="grid place-items-center w-10 h-10 rounded-xl bg-brand-soft text-brand shrink-0">
            <Package size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">Active items</p>
            <p className="text-lg font-bold text-ink leading-tight">{active.length}</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="grid place-items-center w-10 h-10 rounded-xl bg-surface-2 text-muted shrink-0">
            <Archive size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">History rows</p>
            <p className="text-lg font-bold text-ink leading-tight">{history.length}</p>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 rounded-xl bg-surface-2 p-1 mb-4">
        <TabButton
          active={tab === "active"}
          onClick={() => setTab("active")}
          label={`Active (${active.length})`}
        />
        <TabButton
          active={tab === "history"}
          onClick={() => setTab("history")}
          label={`History (${history.length})`}
        />
      </div>

      {/* Table */}
      {loading ? (
        <CardListSkeleton count={6} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={tab === "active" ? Package : Archive}
            title="No items."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-surface-2">
                  <th className="px-2 py-2 text-left font-semibold text-muted whitespace-nowrap border-b border-line" />
                  {COLS.map((col) => (
                    <th
                      key={col}
                      className="px-3 py-2 text-left font-semibold text-muted whitespace-nowrap border-b border-line"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <RowPair
                    key={item.id}
                    item={item}
                    expanded={expandedId === item.id}
                    onToggle={() => toggleRow(item.id)}
                    onDelete={() => handleDeleteRow(item)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Danger Zone */}
      <Card className="mt-10 border-danger/40 overflow-hidden">
        <div className="px-5 py-3 bg-danger-soft border-b border-danger/30">
          <h3 className="text-sm font-semibold text-danger flex items-center gap-2">
            <AlertTriangle size={15} aria-hidden="true" />
            Danger Zone
          </h3>
        </div>
        <div className="divide-y divide-line">
          {DANGER_ACTIONS.map((da) => (
            <div
              key={da.key}
              className="flex items-center justify-between gap-3 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {da.label}
                </p>
                <p className="text-xs text-muted">
                  {da.description}
                </p>
              </div>
              <Button
                variant="outlineDanger"
                size="sm"
                onClick={() => handleBulkAction(da)}
                disabled={busyAction === da.key}
                className="shrink-0"
              >
                {busyAction === da.key ? "Working…" : da.label}
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function RowPair({ item, expanded, onToggle, onDelete }) {
  return (
    <>
      <tr
        className={`border-b border-line hover:bg-surface-2/60 group transition-colors ${
          expanded ? "bg-surface-2/60" : ""
        }`}
      >
        <td className="px-2 py-2 whitespace-nowrap">
          <div className="flex items-center gap-0.5">
            <button
              onClick={onToggle}
              aria-expanded={expanded}
              aria-label={expanded ? "Collapse JSON detail" : "Expand JSON detail"}
              className="p-1 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-all
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
            >
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
            <button
              onClick={onDelete}
              className="p-1 rounded-lg text-muted opacity-0 group-hover:opacity-100 hover:text-danger hover:bg-danger-soft transition-all
                focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
              title="Delete permanently"
              aria-label="Delete permanently"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </td>
        {COLS.map((col) => (
          <td
            key={col}
            className="px-3 py-2 whitespace-nowrap text-ink max-w-[200px] truncate"
            title={String(item[col] ?? "")}
          >
            {col === "id" || col === "qr_code_id" ? (
              (item[col] || "").slice(0, 8) + "..."
            ) : item[col] === null || item[col] === undefined ? (
              <span className="text-muted italic">
                null
              </span>
            ) : (
              String(item[col])
            )}
          </td>
        ))}
      </tr>
      {expanded && (
        <tr className="border-b border-line">
          <td colSpan={COLS.length + 1} className="px-3 pb-3">
            <div className="rounded-xl bg-surface-2 border border-line p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2">
                <Badge tone="brand">JSON</Badge>
                <span className="text-[11px] font-mono text-muted">{item.id}</span>
              </div>
              <pre className="font-mono text-xs text-ink overflow-x-auto whitespace-pre">
                {JSON.stringify(item, null, 2)}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
