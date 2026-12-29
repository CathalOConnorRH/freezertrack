import { useState, useEffect } from "react";
import {
  getShoppingList,
  addShoppingItem,
  completeShoppingItem,
  deleteShoppingItem,
  suggestShoppingItems,
} from "../api/client";
import ErrorBanner from "../components/ErrorBanner";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import { CardListSkeleton } from "../components/ui/Skeleton";
import { Plus, Trash2, Sparkles, Check, ShoppingBasket } from "lucide-react";

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm text-ink placeholder:text-muted " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

export default function ShoppingList() {
  const [items, setItems] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [justDone, setJustDone] = useState(() => new Set());

  const fetchData = () => {
    getShoppingList()
      .then(setItems)
      .catch(() => setError("Failed to load shopping list."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await addShoppingItem({ name: newName.trim() });
      setNewName("");
      fetchData();
    } catch {
      setError("Failed to add item.");
    }
    setAdding(false);
  };

  const handleComplete = async (id) => {
    try {
      await completeShoppingItem(id);
      // Show the strike-through "done" state briefly before the refetch
      // (the API list excludes completed items).
      setJustDone((prev) => new Set(prev).add(id));
      fetchData();
    } catch {
      setError("Failed to complete item.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteShoppingItem(id);
      fetchData();
    } catch {
      setError("Failed to delete item.");
    }
  };

  const handleSuggest = async () => {
    try {
      const data = await suggestShoppingItems();
      setSuggestions(data);
    } catch {
      setError("Failed to load suggestions.");
    }
  };

  const handleAddSuggestion = async (s) => {
    try {
      await addShoppingItem({ name: s.name, brand: s.brand });
      setSuggestions((prev) => prev.filter((x) => x.name !== s.name));
      fetchData();
    } catch {
      setError("Failed to add suggestion.");
    }
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto">
        <PageHeader title="Shopping List" />
        <CardListSkeleton count={5} />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="Shopping List" />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} onRetry={() => { setError(null); fetchData(); }} />
        </div>
      )}

      <form onSubmit={handleAdd} className="flex gap-2 mb-4">
        <label htmlFor="shopping-new-item" className="sr-only">Add item</label>
        <input
          id="shopping-new-item"
          type="text"
          placeholder="Add item..."
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className={inputCls}
        />
        <Button
          type="submit"
          variant="primary"
          disabled={adding || !newName.trim()}
          aria-label="Add item"
          className="w-10 shrink-0 px-0"
        >
          <Plus size={18} />
        </Button>
      </form>

      <Button
        onClick={handleSuggest}
        variant="secondary"
        className="w-full mb-4 bg-warn-soft border-warn/30 text-warn hover:border-warn/60"
      >
        <Sparkles size={16} />
        Suggest from recently used
      </Button>

      {suggestions.length > 0 && (
        <Card className="mb-4 bg-warn-soft border-warn/30 p-3 space-y-2">
          <p className="text-xs font-semibold text-warn mb-1">Suggestions:</p>
          {suggestions.map((s) => (
            <button
              key={s.name}
              onClick={() => handleAddSuggestion(s)}
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-surface border border-line px-3 py-2 text-sm text-ink hover:border-warn/60 active:scale-[0.98] transition-colors"
            >
              <span className="min-w-0 truncate text-left">
                {s.name}
                {s.brand && <span className="text-muted ml-1">({s.brand})</span>}
              </span>
              <Plus size={14} className="text-warn shrink-0" />
            </button>
          ))}
        </Card>
      )}

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShoppingBasket}
            title="Shopping list is empty."
            hint="Add items above or use suggestions from recently used items."
          />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((item) => {
            const done = justDone.has(item.id);
            return (
              <div
                key={item.id}
                className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                  done ? "opacity-60" : ""
                }`}
              >
                <button
                  onClick={() => handleComplete(item.id)}
                  className={`grid place-items-center w-6 h-6 shrink-0 rounded-full border-2 transition-colors ${
                    done
                      ? "border-ok bg-ok-soft text-ok"
                      : "border-line text-transparent hover:border-ok hover:bg-ok-soft hover:text-ok"
                  } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]`}
                  aria-label={`Complete ${item.name}`}
                >
                  <Check size={14} />
                </button>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium text-ink truncate ${
                      done ? "line-through" : ""
                    }`}
                  >
                    {item.name}
                  </p>
                  {item.brand && (
                    <p
                      className={`text-xs text-muted truncate ${
                        done ? "line-through" : ""
                      }`}
                    >
                      {item.brand}
                    </p>
                  )}
                </div>
                {done && <Badge tone="ok">Done</Badge>}
                <button
                  onClick={() => handleDelete(item.id)}
                  className="p-1 rounded-lg text-muted hover:text-danger transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
