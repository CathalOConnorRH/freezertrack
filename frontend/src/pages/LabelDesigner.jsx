import { useState, useEffect, useCallback } from "react";
import { getConfig, updateConfig, invalidateLabelCache } from "../api/client";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Skeleton from "../components/ui/Skeleton";
import { Save, RotateCcw } from "lucide-react";

const PRESETS = [
  { name: "Standard (50x30mm)", width: 400, height: 240 },
  { name: "Small (40x20mm)", width: 320, height: 160 },
  { name: "Wide (60x30mm)", width: 480, height: 240 },
  { name: "Square (40x40mm)", width: 320, height: 320 },
];

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]";

const labelCls = "block text-xs font-semibold text-muted mb-1";

const sectionHeadingCls = "text-sm font-semibold text-ink mb-3";

export default function LabelDesigner() {
  const [form, setForm] = useState({
    width: 400,
    height: 240,
    font_size: 22,
    show_brand: true,
    show_notes: false,
    show_category: false,
  });
  const [sample, setSample] = useState({
    name: "Chicken Curry",
    brand: "Home Made",
    category: "Ready Meals",
    qty: 2,
    notes: "Spicy, double portion",
  });
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getConfig().then((data) => {
      const s = data.settings;
      setForm({
        width: Number(s.LABEL_WIDTH) || 400,
        height: Number(s.LABEL_HEIGHT) || 240,
        font_size: Number(s.LABEL_FONT_SIZE) || 22,
        show_brand: s.LABEL_SHOW_BRAND === "true" || s.LABEL_SHOW_BRAND === "True",
        show_notes: s.LABEL_SHOW_NOTES === "true" || s.LABEL_SHOW_NOTES === "True",
        show_category: s.LABEL_SHOW_CATEGORY === "true" || s.LABEL_SHOW_CATEGORY === "True",
      });
      setLoaded(true);
    });
  }, []);

  const refreshPreview = useCallback(() => {
    const params = new URLSearchParams({
      width: form.width,
      height: form.height,
      font_size: form.font_size,
      show_brand: form.show_brand,
      show_notes: form.show_notes,
      show_category: form.show_category,
      sample_name: sample.name,
      sample_brand: sample.brand,
      sample_category: sample.category,
      sample_qty: sample.qty,
      sample_notes: sample.notes,
    });
    setPreviewUrl(`/api/labels/preview-sample?${params.toString()}&_t=${Date.now()}`);
  }, [form, sample]);

  useEffect(() => {
    if (loaded) refreshPreview();
  }, [loaded, refreshPreview]);

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      await updateConfig({
        LABEL_WIDTH: String(form.width),
        LABEL_HEIGHT: String(form.height),
        LABEL_FONT_SIZE: String(form.font_size),
        LABEL_SHOW_BRAND: String(form.show_brand),
        LABEL_SHOW_NOTES: String(form.show_notes),
        LABEL_SHOW_CATEGORY: String(form.show_category),
      });
      await invalidateLabelCache();
      setSaveMsg({ type: "ok", text: "Label settings saved. Cached labels cleared." });
    } catch {
      setSaveMsg({ type: "err", text: "Failed to save." });
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (p) => {
    setForm((f) => ({ ...f, width: p.width, height: p.height }));
  };

  const setField = (key) => (e) => {
    const val = e.target.type === "checkbox" ? e.target.checked : Number(e.target.value) || e.target.value;
    setForm((f) => ({ ...f, [key]: val }));
  };

  const setSampleField = (key) => (e) => {
    setSample((s) => ({ ...s, [key]: e.target.value }));
  };

  if (!loaded) {
    return (
      <div className="max-w-4xl mx-auto">
        <PageHeader title="Label Designer" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        title="Label Designer"
        subtitle="Configure label size and fields, preview, then save and apply."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Template editor */}
        <div className="space-y-4">
          {/* Presets */}
          <Card as="section" className="p-4">
            <h3 className={sectionHeadingCls}>Size Presets</h3>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((p) => {
                const active = form.width === p.width && form.height === p.height;
                return (
                  <button
                    key={p.name}
                    onClick={() => applyPreset(p)}
                    aria-pressed={active}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)] ${
                      active
                        ? "bg-brand text-white shadow-sm"
                        : "bg-surface-2 text-muted hover:text-ink hover:border-brand/50 border border-line"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Dimensions & Font */}
          <Card as="section" className="p-4">
            <h3 className={sectionHeadingCls}>Layout</h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls} htmlFor="label-width">Width (px)</label>
                <input id="label-width" type="number" value={form.width} onChange={setField("width")} min="200" max="800" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="label-height">Height (px)</label>
                <input id="label-height" type="number" value={form.height} onChange={setField("height")} min="100" max="600" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="label-font-size">Font Size</label>
                <input id="label-font-size" type="number" value={form.font_size} onChange={setField("font_size")} min="10" max="40" className={inputCls} />
              </div>
            </div>
          </Card>

          {/* Show/Hide Fields */}
          <Card as="section" className="p-4">
            <h3 className={sectionHeadingCls}>Visible Fields</h3>
            <div className="space-y-2.5">
              {[
                { key: "show_brand", label: "Brand" },
                { key: "show_notes", label: "Notes" },
                { key: "show_category", label: "Category" },
              ].map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center gap-3 cursor-pointer rounded-xl px-2 py-1.5 hover:bg-surface-2 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={setField(key)}
                    className="w-4 h-4 rounded accent-[var(--c-brand)]"
                  />
                  <span className="text-sm text-ink">{label}</span>
                </label>
              ))}
            </div>
          </Card>

          {/* Sample Data */}
          <Card as="section" className="p-4">
            <h3 className={sectionHeadingCls}>Sample Data</h3>
            <div className="space-y-3">
              <div>
                <label className={labelCls} htmlFor="sample-name">Name</label>
                <input id="sample-name" type="text" value={sample.name} onChange={setSampleField("name")} className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="sample-brand">Brand</label>
                  <input id="sample-brand" type="text" value={sample.brand} onChange={setSampleField("brand")} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="sample-category">Category</label>
                  <input id="sample-category" type="text" value={sample.category} onChange={setSampleField("category")} className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="sample-qty">Quantity</label>
                  <input id="sample-qty" type="number" value={sample.qty} onChange={setSampleField("qty")} min="1" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="sample-notes">Notes</label>
                  <input id="sample-notes" type="text" value={sample.notes} onChange={setSampleField("notes")} className={inputCls} />
                </div>
              </div>
            </div>
          </Card>

          {/* Actions */}
          <div className="flex gap-3">
            <Button onClick={refreshPreview} variant="secondary" className="flex-1">
              <RotateCcw size={16} />
              Refresh Preview
            </Button>
            <Button onClick={handleSave} disabled={saving} variant="primary" className="flex-1">
              <Save size={16} />
              {saving ? "Saving..." : "Save & Apply"}
            </Button>
          </div>

          {saveMsg && (
            <div
              role="status"
              className={`px-3 py-2.5 rounded-xl text-sm font-medium ${
                saveMsg.type === "ok"
                  ? "bg-ok-soft text-ok"
                  : "bg-danger-soft text-danger"
              }`}
            >
              {saveMsg.text}
            </div>
          )}
        </div>

        {/* Preview */}
        <div className="lg:sticky lg:top-20 self-start">
          <Card as="section" className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-ink">Preview</h3>
              <Badge tone="neutral">
                {form.width} x {form.height} px
              </Badge>
            </div>
            <div className="bg-surface-2 rounded-xl p-4 flex items-center justify-center min-h-[200px]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Label preview"
                  className="max-w-full h-auto rounded-lg shadow-md border border-line"
                  style={{ imageRendering: "auto" }}
                />
              ) : (
                <Skeleton className="h-32 w-full" />
              )}
            </div>
            <p className="text-xs text-muted mt-2 text-center">
              {form.width} x {form.height} px
            </p>
            <Button onClick={handleSave} disabled={saving} variant="primary" className="w-full mt-3">
              <Save size={16} />
              {saving ? "Saving..." : "Save & Apply"}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
