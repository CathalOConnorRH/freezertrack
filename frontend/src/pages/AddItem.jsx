import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createItem, getCategories, getFreezers, uploadPhoto, saveBarcodeMapping, lookupBarcode } from "../api/client";
import CameraScanner from "../components/CameraScanner";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import PageHeader from "../components/ui/PageHeader";
import { Camera, X, WifiOff } from "lucide-react";

const SHELF_LIFE_MAP = {
  meat: 120, poultry: 180, fish: 90, vegetables: 240, fruit: 240,
  "ready meals": 90, soups: 120, bread: 90, desserts: 180, other: 180,
};

const FIELD_CLS =
  "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

const LABEL_CLS = "block text-xs font-semibold text-muted mb-1.5";

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-danger mt-1.5">
      {message}
    </p>
  );
}

export default function AddItem() {
  const location = useLocation();
  const navigate = useNavigate();
  const prefill = location.state?.prefill;
  const cameFromScanner = location.state?.barcode != null;

  const [categories, setCategories] = useState([]);
  const [freezers, setFreezers] = useState([]);
  const [form, setForm] = useState({
    name: prefill?.name || "",
    brand: prefill?.brand || "",
    barcode: location.state?.barcode || "",
    category: "",
    frozen_date: new Date().toISOString().split("T")[0],
    quantity: 1,
    containers: 1,
    shelf_life_days: "",
    freezer_id: "",
    notes: "",
    auto_print: true,
  });
  const [errors, setErrors] = useState({});
  const [photo, setPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [showCamScanner, setShowCamScanner] = useState(false);
  const [barcodeLookupMsg, setBarcodeLookupMsg] = useState(null);
  const barcodeInputRef = useRef(null);
  const scanBuffer = useRef("");
  const lastKeyTime = useRef(0);

  const handleBarcodeScan = useCallback(async (code) => {
    setForm((f) => ({ ...f, barcode: code }));
    setShowCamScanner(false);
    setBarcodeLookupMsg("Looking up...");
    try {
      const data = await lookupBarcode(code);
      if (data.found) {
        setForm((f) => ({
          ...f,
          name: f.name || data.name,
          brand: f.brand || data.brand || "",
        }));
        setBarcodeLookupMsg(`Found: ${data.name}`);
      } else {
        setBarcodeLookupMsg("Not found in databases — fill in the details manually");
      }
    } catch {
      setBarcodeLookupMsg("Lookup failed");
    }
    setTimeout(() => setBarcodeLookupMsg(null), 4000);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (showCamScanner) return;
      const active = document.activeElement;
      const isTypingInForm = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT");
      if (isTypingInForm && active !== barcodeInputRef.current) return;

      const now = Date.now();
      if (e.key === "Enter" && scanBuffer.current.length >= 6) {
        handleBarcodeScan(scanBuffer.current);
        scanBuffer.current = "";
        lastKeyTime.current = 0;
        e.preventDefault();
        return;
      }
      if (e.key.length === 1) {
        if (now - lastKeyTime.current > 80 && lastKeyTime.current !== 0) {
          scanBuffer.current = e.key;
        } else {
          scanBuffer.current += e.key;
        }
        lastKeyTime.current = now;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleBarcodeScan, showCamScanner]);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
    getFreezers().then(setFreezers).catch(() => {});
  }, []);

  const set = (field) => (e) => {
    setErrors((errs) => (errs[field] ? { ...errs, [field]: null } : errs));
    setForm((f) => {
      const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
      const updated = { ...f, [field]: val };
      if (field === "category" && val && !f.shelf_life_days) {
        const days = SHELF_LIFE_MAP[val.toLowerCase()];
        if (days) updated.shelf_life_days = String(days);
      }
      return updated;
    });
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (Number(form.quantity) < 1) errs.quantity = "Must be at least 1";
    if (Number(form.containers) < 1) errs.containers = "Must be at least 1";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSubmitting(true);
    try {
      const res = await createItem({
        name: form.name,
        brand: form.brand || null,
        category: form.category || null,
        barcode: form.barcode || null,
        frozen_date: form.frozen_date,
        quantity: Number(form.quantity),
        containers: Number(form.containers),
        shelf_life_days: form.shelf_life_days ? Number(form.shelf_life_days) : null,
        freezer_id: form.freezer_id || null,
        notes: form.notes || null,
        auto_print: form.auto_print,
      });

      if (form.barcode && form.name) {
        await saveBarcodeMapping(form.barcode, form.name, form.brand || null).catch(() => {});
      }

      if (photo && res.items?.length > 0) {
        for (const item of res.items) {
          await uploadPhoto(item.id, photo).catch(() => {});
        }
      }

      navigate(cameFromScanner ? "/scan" : "/", { replace: true });
    } catch {
      setSubmitError("Failed to add item. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalItems = Number(form.containers) || 1;
  const servingsEach = Number(form.quantity) || 1;

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader
        title="Add Item"
        subtitle={cameFromScanner ? "Item details prefilled from your scan." : undefined}
      />

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ── Product details ── */}
        <Card as="section" className="p-4 sm:p-5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted mb-3">
            Product
          </h3>
          <div className="space-y-3">
            <div>
              <label className={LABEL_CLS}>
                Name *
                {prefill?.source === "open_food_facts" && (
                  <Badge tone="ok" className="ml-2 align-middle">
                    via Open Food Facts
                  </Badge>
                )}
              </label>
              <input
                type="text"
                value={form.name}
                onChange={set("name")}
                className={`${FIELD_CLS} ${errors.name ? "border-danger" : ""}`}
                autoComplete="off"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              <FieldError id="name-error" message={errors.name} />
            </div>

            <div>
              <label className={LABEL_CLS}>
                Barcode
                {form.barcode && (
                  <Badge tone="brand" className="ml-2 align-middle">
                    will be saved for future scans
                  </Badge>
                )}
              </label>
              <div className="flex gap-2">
                <input
                  ref={barcodeInputRef}
                  type="text" value={form.barcode}
                  onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && form.barcode.length >= 6) {
                      e.preventDefault();
                      handleBarcodeScan(form.barcode);
                    }
                  }}
                  className={FIELD_CLS} placeholder="Type, scan, or use camera"
                  inputMode="numeric"
                />
                <Button
                  type="button"
                  variant={showCamScanner ? "primary" : "secondary"}
                  onClick={() => setShowCamScanner(!showCamScanner)}
                  className="shrink-0 w-10 px-0"
                  title="Scan with camera"
                  aria-label="Scan with camera"
                  aria-pressed={showCamScanner}
                >
                  {showCamScanner ? <X size={18} /> : <Camera size={18} />}
                </Button>
              </div>
              {barcodeLookupMsg && (
                <p className="text-xs text-muted mt-1.5">{barcodeLookupMsg}</p>
              )}
              {showCamScanner && (
                <div className="mt-2 rounded-xl overflow-hidden border border-line">
                  <CameraScanner onScan={handleBarcodeScan} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Brand</label>
                <input
                  type="text" value={form.brand} onChange={set("brand")}
                  className={FIELD_CLS} autoComplete="off"
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Category</label>
                <input
                  type="text" list="categories" value={form.category} onChange={set("category")}
                  className={FIELD_CLS} placeholder="Select or type..."
                />
                <datalist id="categories">
                  {categories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </div>
            </div>
          </div>
        </Card>

        {/* ── Dates & shelf life ── */}
        <Card as="section" className="p-4 sm:p-5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted mb-3">
            Frozen &amp; shelf life
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Frozen Date</label>
              <input
                type="date" value={form.frozen_date} onChange={set("frozen_date")}
                className={FIELD_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Shelf Life (days)</label>
              <input
                type="number" min="1" value={form.shelf_life_days} onChange={set("shelf_life_days")}
                className={FIELD_CLS} placeholder="Auto from category"
              />
            </div>
          </div>
        </Card>

        {/* ── Quantity ── */}
        <Card as="section" className="p-4 sm:p-5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted mb-3">
            Quantity
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Servings</label>
              <input
                type="number" min="1" value={form.quantity} onChange={set("quantity")}
                className={`${FIELD_CLS} ${errors.quantity ? "border-danger" : ""}`}
                aria-invalid={errors.quantity ? true : undefined}
                aria-describedby={errors.quantity ? "quantity-error" : undefined}
              />
              <FieldError id="quantity-error" message={errors.quantity} />
            </div>
            <div>
              <label className={LABEL_CLS}>Containers</label>
              <input
                type="number" min="1" value={form.containers} onChange={set("containers")}
                className={`${FIELD_CLS} ${errors.containers ? "border-danger" : ""}`}
                aria-invalid={errors.containers ? true : undefined}
                aria-describedby={errors.containers ? "containers-error" : undefined}
              />
              <FieldError id="containers-error" message={errors.containers} />
            </div>
          </div>

          {totalItems > 1 && (
            <p className="mt-3 text-sm text-muted bg-surface-2 rounded-xl px-3 py-2.5">
              This will add <strong className="text-ink">{totalItems} items</strong> to the freezer
              ({servingsEach} serving{servingsEach > 1 ? "s" : ""} each)
              {form.auto_print && <> and print <strong className="text-ink">{totalItems} labels</strong></>}.
            </p>
          )}
        </Card>

        {/* ── Extras ── */}
        <Card as="section" className="p-4 sm:p-5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted mb-3">
            Extras
          </h3>
          <div className="space-y-3">
            {freezers.length > 0 && (
              <div>
                <label className={LABEL_CLS}>Freezer</label>
                <select value={form.freezer_id} onChange={set("freezer_id")} className={FIELD_CLS}>
                  <option value="">Default</option>
                  {freezers.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className={LABEL_CLS}>Notes</label>
              <textarea
                value={form.notes} onChange={set("notes")} rows={2}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm resize-y
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Photo</label>
              <input
                type="file" accept="image/*" capture="environment"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                className="w-full text-sm text-muted file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0
                  file:text-sm file:font-medium file:bg-surface-2 file:text-ink hover:file:bg-line"
              />
            </div>

            <label className="flex items-center gap-3 cursor-pointer py-1">
              <input
                type="checkbox" checked={form.auto_print} onChange={set("auto_print")}
                className="w-5 h-5 sm:w-4 sm:h-4 rounded border-line accent-[var(--c-brand)]
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
              />
              <span className="text-sm text-ink">Print label{totalItems > 1 ? "s" : ""}</span>
            </label>
          </div>
        </Card>

        {submitError && (
          <div
            role="alert"
            className="bg-danger-soft border border-danger/30 rounded-xl px-4 py-3 text-sm font-medium text-danger flex items-center gap-2"
          >
            <WifiOff size={16} className="shrink-0" aria-hidden="true" />
            {submitError}
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting}
          size="lg"
          className="w-full"
        >
          {submitting
            ? `Adding ${totalItems > 1 ? `${totalItems} items` : "item"}...`
            : `Add ${totalItems > 1 ? `${totalItems} containers` : ""} to Freezer`}
        </Button>
      </form>
    </div>
  );
}
