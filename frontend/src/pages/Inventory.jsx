import { useState, useEffect } from "react";
import {
  getGroupedItems,
  getHistory,
  getCategories,
  getFreezers,
  removeItem,
  decrementItem,
  readdItem,
  printLabel,
  deleteItem,
  updateItem,
} from "../api/client";
import { Pencil, ChevronDown, ChevronUp } from "lucide-react";
import Modal from "../components/Modal";
import TabButton from "../components/TabButton";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { CardListSkeleton } from "../components/ui/Skeleton";
import { daysAgo, ageBadge } from "../lib/format";

const PRESET_CATEGORIES = [
  "Meat", "Poultry", "Fish", "Vegetables", "Fruit",
  "Ready Meals", "Soups", "Bread", "Desserts", "Other",
];

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

const warnBtnCls =
  "inline-flex items-center justify-center h-10 px-4 rounded-xl text-sm font-semibold " +
  "bg-warn-soft text-warn hover:opacity-90 active:scale-[0.98] disabled:opacity-50 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

export default function Inventory() {
  const [groups, setGroups] = useState([]);
  const [history, setHistory] = useState([]);
  const [categories, setCategories] = useState([]);
  const [freezers, setFreezers] = useState([]);
  const [tab, setTab] = useState("active");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [freezerFilter, setFreezerFilter] = useState("");
  const [selected, setSelected] = useState(null);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);
  const [acting, setActing] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [showItems, setShowItems] = useState(false);
  const [loading, setLoading] = useState(true);

  const startEdit = (item) => {
    setEditingItem(item.id);
    setEditForm({
      name: item.name || "",
      brand: item.brand || "",
      barcode: item.barcode || "",
      category: item.category || "",
      quantity: item.quantity,
      frozen_date: item.frozen_date,
      notes: item.notes || "",
    });
    setActionMsg(null);
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setEditForm({});
  };

  const saveEdit = async () => {
    setActing(true);
    try {
      const changes = {};
      const orig = selected?.items?.find((i) => i.id === editingItem);
      if (!orig) return;
      if (editForm.name !== (orig.name || "")) changes.name = editForm.name;
      if (editForm.brand !== (orig.brand || "")) changes.brand = editForm.brand || null;
      if (editForm.barcode !== (orig.barcode || "")) changes.barcode = editForm.barcode || null;
      if (editForm.category !== (orig.category || "")) changes.category = editForm.category || null;
      if (editForm.quantity !== orig.quantity) changes.quantity = parseInt(editForm.quantity, 10);
      if (editForm.frozen_date !== orig.frozen_date) changes.frozen_date = editForm.frozen_date;
      if (editForm.notes !== (orig.notes || "")) changes.notes = editForm.notes || null;

      if (Object.keys(changes).length === 0) {
        cancelEdit();
        return;
      }
      await updateItem(editingItem, changes);
      setActionMsg({ type: "ok", text: "Item updated" });
      cancelEdit();
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to save changes" });
    } finally {
      setActing(false);
    }
  };

  const fetchData = () => {
    const filters = {};
    if (catFilter) filters.category = catFilter;
    if (freezerFilter) filters.freezer_id = freezerFilter;
    Promise.allSettled([
      getGroupedItems(filters).then(setGroups).catch(() => {}),
      getHistory().then(setHistory).catch(() => {}),
      getCategories().then(setCategories).catch(() => {}),
      getFreezers().then(setFreezers).catch(() => {}),
    ]).finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [catFilter, freezerFilter]);

  const totalActive = groups.reduce((sum, g) => sum + g.count, 0);

  const filteredGroups = groups.filter(
    (g) =>
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      (g.brand && g.brand.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredHistory = history.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleRemoveOldest = async (group) => {
    setActing(true);
    setActionMsg(null);
    try {
      await removeItem(group.oldest_id);
      setActionMsg({ type: "ok", text: `Removed 1 ${group.name} (oldest first)` });
      setSelected(null);
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to remove item" });
    } finally {
      setActing(false);
    }
  };

  const handleDecrement = async (group) => {
    setActing(true);
    setActionMsg(null);
    try {
      const res = await decrementItem(group.oldest_id);
      if (res.removed) {
        setActionMsg({ type: "ok", text: `Last serving used — container removed` });
      } else {
        setActionMsg({ type: "ok", text: `1 serving used (${res.remaining} left in container)` });
      }
      setSelected(null);
      fetchData();
    } catch {
      setActionMsg({ type: "err", text: "Failed to decrement" });
    } finally {
      setActing(false);
    }
  };

  const handleReprint = async (group) => {
    setActing(true);
    setActionMsg(null);
    try {
      await printLabel(group.oldest_id);
      setActionMsg({ type: "ok", text: "Label sent to printer" });
    } catch {
      setActionMsg({ type: "err", text: "Failed to print" });
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="Inventory" />

      <div className="flex gap-2 mb-3 sm:mb-4">
        <TabButton
          active={tab === "active"}
          onClick={() => setTab("active")}
          label={`In Freezer (${totalActive})`}
        />
        <TabButton
          active={tab === "history"}
          onClick={() => setTab("history")}
          label={`History (${history.length})`}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-3 sm:mb-4">
        <input
          type="text"
          placeholder="Search items..."
          aria-label="Search items by name or brand"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`flex-1 ${inputCls}`}
        />
        {tab === "active" && categories.length > 0 && (
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-line bg-surface px-3 h-10 text-base sm:text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        {tab === "active" && freezers.length > 0 && (
          <select
            value={freezerFilter}
            onChange={(e) => setFreezerFilter(e.target.value)}
            className="rounded-xl border border-line bg-surface px-3 h-10 text-base sm:text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
          >
            <option value="">All Freezers</option>
            {freezers.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.item_count})</option>)}
          </select>
        )}
      </div>

      {loading && <CardListSkeleton count={6} />}

      {!loading && tab === "active" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredGroups.map((group) => {
            const badge = ageBadge(group.oldest_date);
            return (
              <Card
                as="button"
                key={group.name}
                onClick={() => { setSelected(group); setActionMsg(null); }}
                className="w-full text-left p-3.5 sm:p-4 hover:shadow-md hover:border-brand/40 active:scale-[0.99] transition-[box-shadow,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-ink truncate text-[15px] sm:text-base">
                      {group.name}
                    </h3>
                    {group.brand && (
                      <p className="text-xs text-muted truncate">{group.brand}</p>
                    )}
                    <p className="text-xs sm:text-sm text-muted mt-0.5">
                      {group.freezer_name && (
                        <span className="text-brand mr-1">{group.freezer_name}</span>
                      )}
                      Oldest: {daysAgo(group.oldest_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <Badge tone="brand">{group.count}</Badge>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {!loading && tab === "history" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredHistory.map((item) => (
            <Card
              as="button"
              key={item.id}
              onClick={() => { setSelectedHistory(item); setActionMsg(null); }}
              className="w-full text-left p-3.5 sm:p-4 opacity-70 hover:opacity-100 hover:shadow-md hover:border-brand/40 active:scale-[0.99] transition-[box-shadow,border-color,transform,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
            >
              <h3 className="font-semibold text-muted truncate text-[15px] sm:text-base">
                {item.name}
              </h3>
              {item.brand && <p className="text-xs text-muted">{item.brand}</p>}
              <p className="text-xs text-muted mt-0.5">
                Removed {daysAgo(item.removed_at)}
              </p>
            </Card>
          ))}
        </div>
      )}

      {!loading && ((tab === "active" && filteredGroups.length === 0) ||
        (tab === "history" && filteredHistory.length === 0)) && (
        <Card>
          <EmptyState
            title={search ? "No matching items." : "No items to display."}
          />
        </Card>
      )}

      {/* Group Detail Panel */}
      <Modal
        open={!!selected}
        onClose={() => { setSelected(null); cancelEdit(); setShowItems(false); }}
        title={selected?.name || ""}
      >
        {selected && (
          <div>
            {selected.brand && (
              <p className="text-sm text-muted -mt-2 mb-4">{selected.brand}</p>
            )}

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-surface-2 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-brand">{selected.count}</p>
                <p className="text-xs text-muted">Containers</p>
              </div>
              <div className="bg-surface-2 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-ink">{selected.total_servings}</p>
                <p className="text-xs text-muted">Total Servings</p>
              </div>
            </div>

            <p className="text-xs text-muted mb-4">
              {selected.freezer_name && <><span className="text-brand">{selected.freezer_name}</span> &middot; </>}
              Oldest frozen: {selected.oldest_date} &middot; Newest: {selected.newest_date}
            </p>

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

            <div className="flex flex-col gap-2 mb-4">
              <Button
                onClick={() => handleRemoveOldest(selected)}
                disabled={acting}
                className="w-full h-12 sm:h-10"
              >
                Remove Container (oldest first)
              </Button>
              {selected.total_servings > 1 && (
                <button
                  onClick={() => handleDecrement(selected)}
                  disabled={acting}
                  className={`${warnBtnCls} w-full h-12 sm:h-10`}
                >
                  Use 1 Serving
                </button>
              )}
              <Button
                variant="secondary"
                onClick={() => handleReprint(selected)}
                disabled={acting}
                className="w-full h-12 sm:h-10"
              >
                Reprint Label
              </Button>
            </div>

            {/* Individual items in this group */}
            <button
              onClick={() => { setShowItems(!showItems); cancelEdit(); }}
              className="w-full flex items-center justify-between py-2.5 px-1 text-sm font-medium text-muted hover:text-ink rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
            >
              <span>{selected.items?.length || 0} individual item{selected.items?.length !== 1 ? "s" : ""}</span>
              {showItems ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showItems && selected.items && (
              <div className="border-t border-line pt-2 space-y-2">
                {selected.items.map((item) => (
                  <div key={item.id} className="bg-surface-2 rounded-xl p-3">
                    {editingItem === item.id ? (
                      <div className="space-y-3">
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
                        <div>
                          <label className="block text-xs font-semibold text-muted mb-1">Barcode</label>
                          <input
                            type="text"
                            value={editForm.barcode}
                            onChange={(e) => setEditForm({ ...editForm, barcode: e.target.value })}
                            placeholder="Retail barcode"
                            inputMode="numeric"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted mb-1">Category</label>
                          <select
                            value={editForm.category}
                            onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                            className={inputCls}
                          >
                            <option value="">None</option>
                            {[...new Set([...PRESET_CATEGORIES, ...categories])].map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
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
                        <div className="flex gap-2">
                          <Button onClick={saveEdit} disabled={acting} className="flex-1">
                            Save
                          </Button>
                          <Button variant="secondary" onClick={cancelEdit} className="flex-1">
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink truncate">{item.name}</p>
                          <p className="text-xs text-muted">
                            {item.frozen_date} &middot; x{item.quantity}
                            {item.category && <> &middot; {item.category}</>}
                            {item.barcode && <> &middot; <span className="text-muted/80">{item.barcode}</span></>}
                          </p>
                        </div>
                        <button
                          onClick={() => startEdit(item)}
                          className="p-1.5 rounded-lg text-muted hover:bg-surface hover:text-ink shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
                          title="Edit item"
                        >
                          <Pencil size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
      {/* History Detail Panel */}
      <Modal
        open={!!selectedHistory}
        onClose={() => setSelectedHistory(null)}
        title={selectedHistory?.name || ""}
      >
        {selectedHistory && (
          <div>
            {selectedHistory.brand && (
              <p className="text-sm text-muted -mt-2 mb-4">{selectedHistory.brand}</p>
            )}
            <div className="space-y-2 text-sm text-muted mb-5">
              <p>Was frozen: {selectedHistory.frozen_date}</p>
              <p>Quantity: {selectedHistory.quantity} serving(s)</p>
              {selectedHistory.category && <p>Category: {selectedHistory.category}</p>}
              {selectedHistory.notes && <p>Notes: {selectedHistory.notes}</p>}
            </div>
            {actionMsg && (
              <div role="status" className={`mb-4 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                actionMsg.type === "ok" ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
              }`}>{actionMsg.text}</div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={async () => {
                  setActing(true);
                  try {
                    await readdItem(selectedHistory.id);
                    setActionMsg({ type: "ok", text: "Added back to freezer!" });
                    setSelectedHistory(null);
                    fetchData();
                  } catch { setActionMsg({ type: "err", text: "Failed to re-add" }); }
                  setActing(false);
                }}
                disabled={acting}
                className="flex-1 h-12 sm:h-10"
              >
                Re-add to Freezer
              </Button>
              <Button
                variant="outlineDanger"
                onClick={async () => {
                  setActing(true);
                  try {
                    await deleteItem(selectedHistory.id);
                    setSelectedHistory(null);
                    fetchData();
                  } catch {
                    setActionMsg({ type: "err", text: "Failed to delete" });
                  }
                  setActing(false);
                }}
                disabled={acting}
                className="h-12 sm:h-10 px-4"
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
