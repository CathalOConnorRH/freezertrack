import { useState, useEffect, useRef } from "react";
import {
  getItems,
  getHAState,
  getScannerMode,
  setScannerMode,
  updateItem,
  removeItem,
  decrementItem,
  getCategories,
} from "../api/client";
import AlertBanner from "../components/AlertBanner";
import ErrorBanner from "../components/ErrorBanner";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import Skeleton, { CardListSkeleton } from "../components/ui/Skeleton";
import { daysAgo } from "../lib/format";
import { useNavigate } from "react-router-dom";
import {
  LogIn, LogOut, Pencil, Check, X, Trash2, Minus,
  ChevronDown, ChevronUp, Plus, SearchX, Snowflake,
} from "lucide-react";

const PRESET_CATEGORIES = [
  "Meat", "Poultry", "Fish", "Vegetables", "Fruit",
  "Ready Meals", "Soups", "Bread", "Desserts", "Other",
];

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

const iconBtnCls =
  "p-1.5 rounded-lg text-muted hover:bg-surface-2 hover:text-ink transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

export default function Dashboard() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [haState, setHAState] = useState(null);
  const [scanMode, setScanMode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [acting, setActing] = useState(false);
  const [actionMsg, setActionMsg] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState(new Set());
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const intervalRef = useRef(null);

  const fetchData = () => {
    Promise.all([
      getItems().then(setItems),
      getHAState().then(setHAState),
      getScannerMode().then((s) => setScanMode(s.mode)),
      getCategories().then(setCategories),
    ])
      .catch(() => setError("Failed to load dashboard data."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
    const start = () => { intervalRef.current = setInterval(fetchData, 5000); };
    const stop = () => clearInterval(intervalRef.current);

    start();
    const onVisibility = () => { document.hidden ? stop() : start(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  const toggleScanMode = (m) => {
    setScanMode(m);
    setScannerMode(m).catch(() => {});
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name || "",
      brand: item.brand || "",
      category: item.category || "",
      quantity: item.quantity,
      frozen_date: item.frozen_date,
      notes: item.notes || "",
    });
    setActionMsg(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEdit = async () => {
    setActing(true);
    try {
      const orig = items.find((i) => i.id === editingId);
      if (!orig) return;
      const changes = {};
      if (editForm.name !== (orig.name || "")) changes.name = editForm.name;
      if (editForm.brand !== (orig.brand || "")) changes.brand = editForm.brand || null;
      if (editForm.category !== (orig.category || "")) changes.category = editForm.category || null;
      if (editForm.quantity !== orig.quantity) changes.quantity = parseInt(editForm.quantity, 10);
      if (editForm.frozen_date !== orig.frozen_date) changes.frozen_date = editForm.frozen_date;
      if (editForm.notes !== (orig.notes || "")) changes.notes = editForm.notes || null;

      if (Object.keys(changes).length === 0) {
        cancelEdit();
        return;
      }
      await updateItem(editingId, changes);
      setActionMsg({ type: "ok", text: "Item updated" });
      cancelEdit();
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to save changes" });
    } finally {
      setActing(false);
    }
  };

  const handleRemove = async (item) => {
    setActing(true);
    try {
      await removeItem(item.id);
      setActionMsg({ type: "ok", text: `Removed ${item.name}` });
      cancelEdit();
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to remove item" });
    } finally {
      setActing(false);
    }
  };

  const handleDecrement = async (item) => {
    setActing(true);
    try {
      const res = await decrementItem(item.id);
      if (res.removed) {
        setActionMsg({ type: "ok", text: `Last serving used — removed` });
      } else {
        setActionMsg({ type: "ok", text: `1 serving used (${res.remaining} left)` });
      }
      cancelEdit();
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to decrement" });
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <CardListSkeleton count={5} />
      </div>
    );
  }

  const totalItems = items.length;
  const addedThisWeek = items.filter((i) => {
    const d = new Date(i.created_at);
    return d.getTime() > Date.now() - 7 * 86400000;
  }).length;
  const needsAttention =
    haState?.alerts?.filter((a) => a.type === "old_item").length || 0;
  const allCategories = [...new Set([...PRESET_CATEGORIES, ...categories])];

  const groups = buildGroups(items);

  const filteredGroups = groups.filter(
    (g) =>
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      (g.brand && g.brand.toLowerCase().includes(search.toLowerCase()))
  );

  const toggleGroup = (key) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); cancelEdit(); }
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        title="Dashboard"
        actions={
          <Button onClick={() => navigate("/add")}>
            <Plus size={16} /> Add Item
          </Button>
        }
      />

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={() => { setError(null); setLoading(true); fetchData(); }} /></div>}

      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
        <StatCard label="In Freezer" value={totalItems} color="text-brand" />
        <StatCard label="This Week" value={addedThisWeek} color="text-ok" />
        <StatCard label="Attention" value={needsAttention} color="text-warn" />
      </div>

      {scanMode !== null && (
        <Card className="p-3 sm:p-4 mb-4 sm:mb-6">
          <p className="text-xs font-semibold text-muted mb-2">USB Scanner Mode</p>
          <div className="flex gap-2">
            <button
              onClick={() => toggleScanMode("in")}
              aria-pressed={scanMode === "in"}
              className={`flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold border transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)] ${
                scanMode === "in"
                  ? "bg-ok-soft text-ok border-ok/40"
                  : "bg-surface-2 text-muted border-line hover:border-brand/50 hover:text-ink"
              }`}
            >
              <LogIn size={16} />Scan In
            </button>
            <button
              onClick={() => toggleScanMode("out")}
              aria-pressed={scanMode === "out"}
              className={`flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold border transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)] ${
                scanMode === "out"
                  ? "bg-brand-soft text-brand border-brand/40"
                  : "bg-surface-2 text-muted border-line hover:border-brand/50 hover:text-ink"
              }`}
            >
              <LogOut size={16} />Scan Out
            </button>
          </div>
        </Card>
      )}

      {haState?.alerts?.length > 0 && (
        <div className="mb-4 sm:mb-6"><AlertBanner alerts={haState.alerts} /></div>
      )}

      {actionMsg && (
        <div
          role="status"
          className={`mb-4 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
            actionMsg.type === "ok"
              ? "bg-ok-soft text-ok"
              : "bg-danger-soft text-danger"
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">All Items</h3>

      {items.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-3 sm:mb-4">
          <input
            type="text"
            placeholder="Search by name or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`flex-1 ${inputCls}`}
          />
        </div>
      )}

      <div className="space-y-2.5">
        {filteredGroups.map((group) => {
          const isMulti = group.items.length > 1;
          const isExpanded = expandedGroups.has(group.key);

          return (
            <Card
              key={group.key}
              className="overflow-hidden transition-shadow hover:shadow-md"
            >
              {/* Group summary row */}
              <div
                className={`flex items-center gap-3 p-3.5 sm:p-4 ${isMulti ? "cursor-pointer" : ""}`}
                onClick={isMulti ? () => toggleGroup(group.key) : undefined}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-ink text-[15px] sm:text-base">
                      {group.name}
                    </h3>
                    {group.brand && (
                      <span className="text-xs text-muted">{group.brand}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs sm:text-sm text-muted">
                      {isMulti
                        ? `${group.items.length} containers · oldest ${daysAgo(group.oldestDate)}`
                        : `Frozen ${daysAgo(group.oldestDate)}`}
                    </span>
                    {group.category && (
                      <Badge tone="neutral">{group.category}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span className="bg-brand-soft text-brand text-sm sm:text-base font-bold px-2.5 py-1 rounded-full">
                    x{group.totalQty}
                  </span>
                  {isMulti ? (
                    <span className="p-1.5 text-muted">
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </span>
                  ) : (
                    <button
                      onClick={() => startEdit(group.items[0])}
                      className={iconBtnCls}
                      title="Edit item"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded: individual items within the group */}
              {isMulti && isExpanded && (
                <div className="border-t border-line bg-surface-2/40 divide-y divide-line">
                  {group.items.map((item) => {
                    if (editingId === item.id) {
                      return (
                        <div key={item.id} className="p-4 bg-brand-soft/40">
                          <EditForm
                            editForm={editForm}
                            setEditForm={setEditForm}
                            allCategories={allCategories}
                            onSave={saveEdit}
                            onCancel={cancelEdit}
                            onDecrement={() => handleDecrement(item)}
                            onRemove={() => handleRemove(item)}
                            acting={acting}
                            showDecrement={item.quantity > 1}
                          />
                        </div>
                      );
                    }
                    return (
                      <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink truncate">{item.name}</p>
                          <p className="text-xs text-muted mt-0.5">
                            Frozen {daysAgo(item.frozen_date)}
                            {item.notes && <span className="italic text-muted/80 ml-2">{item.notes}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <span className="bg-surface-2 border border-line text-ink text-sm sm:text-base font-bold px-2.5 py-1 rounded-full">
                            x{item.quantity}
                          </span>
                          <button
                            onClick={() => startEdit(item)}
                            className={iconBtnCls}
                            title="Edit item"
                          >
                            <Pencil size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Single-item inline edit */}
              {!isMulti && editingId === group.items[0].id && (
                <div className="border-t border-brand/30 p-4 bg-brand-soft/40">
                  <EditForm
                    editForm={editForm}
                    setEditForm={setEditForm}
                    allCategories={allCategories}
                    onSave={saveEdit}
                    onCancel={cancelEdit}
                    onDecrement={() => handleDecrement(group.items[0])}
                    onRemove={() => handleRemove(group.items[0])}
                    acting={acting}
                    showDecrement={group.items[0].quantity > 1}
                  />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {items.length > 0 && filteredGroups.length === 0 && (
        <Card className="mt-2.5">
          <EmptyState
            icon={SearchX}
            title="No items match your search."
            hint="Try a different name or brand."
          />
        </Card>
      )}

      {items.length === 0 && (
        <Card>
          <EmptyState
            icon={Snowflake}
            title="No items in freezer yet."
            hint="Scan or add your first item to start tracking."
            action={
              <Button onClick={() => navigate("/add")}>
                <Plus size={16} /> Add your first item
              </Button>
            }
          />
        </Card>
      )}
    </div>
  );
}

function buildGroups(items) {
  const map = new Map();
  for (const item of items) {
    const key = item.barcode || `_solo_${item.id}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: item.name,
        brand: item.brand,
        category: item.category,
        oldestDate: item.frozen_date,
        newestCreated: item.created_at,
        totalQty: 0,
        items: [],
      });
    }
    const g = map.get(key);
    g.totalQty += item.quantity;
    if (item.frozen_date < g.oldestDate) g.oldestDate = item.frozen_date;
    if (item.created_at > g.newestCreated) g.newestCreated = item.created_at;
    g.items.push(item);
  }
  const groups = [...map.values()];
  groups.sort((a, b) => new Date(b.newestCreated) - new Date(a.newestCreated));
  for (const g of groups) {
    g.items.sort((a, b) => new Date(a.frozen_date) - new Date(b.frozen_date));
  }
  return groups;
}

const warnBtnCls =
  "inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-sm font-semibold " +
  "bg-warn-soft text-warn hover:opacity-90 active:scale-[0.98] disabled:opacity-50 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

function EditForm({ editForm, setEditForm, allCategories, onSave, onCancel, onDecrement, onRemove, acting, showDecrement }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Name</label>
          <input
            type="text"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Brand</label>
          <input
            type="text"
            value={editForm.brand}
            onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Category</label>
          <select
            value={editForm.category}
            onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
            className={inputCls}
          >
            <option value="">None</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Quantity</label>
          <input
            type="number"
            min="1"
            value={editForm.quantity}
            onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value, 10) || 1 })}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Frozen date</label>
          <input
            type="date"
            value={editForm.frozen_date}
            onChange={(e) => setEditForm({ ...editForm, frozen_date: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>
      <div>
        <label className="block text-xs font-semibold text-muted mb-1">Notes</label>
        <input
          type="text"
          value={editForm.notes}
          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
          placeholder="Optional notes..."
          className={inputCls}
        />
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button onClick={onSave} disabled={acting}>
          <Check size={14} /> Save
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          <X size={14} /> Cancel
        </Button>
        {showDecrement && (
          <button onClick={onDecrement} disabled={acting} className={`${warnBtnCls} ml-auto`}>
            <Minus size={14} /> Use 1
          </button>
        )}
        <Button
          variant="outlineDanger"
          onClick={onRemove}
          disabled={acting}
          className={!showDecrement ? "ml-auto" : ""}
        >
          <Trash2 size={14} /> Remove
        </Button>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <Card className="px-3 py-3 sm:p-4 text-center">
      <p className={`text-2xl sm:text-3xl font-bold ${color}`}>{value}</p>
      <p className="text-[10px] sm:text-xs text-muted mt-0.5 sm:mt-1 leading-tight">{label}</p>
    </Card>
  );
}
