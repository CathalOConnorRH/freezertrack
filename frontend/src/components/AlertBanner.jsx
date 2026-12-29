import { useState } from "react";
import { X, AlertTriangle, Package } from "lucide-react";

export default function AlertBanner({ alerts = [] }) {
  const [dismissed, setDismissed] = useState(new Set());

  if (!alerts.length) return null;

  const dismiss = (idx) => setDismissed((s) => new Set(s).add(idx));

  return (
    <div className="flex flex-col gap-2">
      {alerts.map((alert, i) => {
        if (dismissed.has(i)) return null;

        const isLowStock = alert.type === "low_stock";
        const Icon = isLowStock ? Package : AlertTriangle;

        return (
          <div
            key={i}
            role="status"
            className={`flex items-start gap-2.5 justify-between px-3 sm:px-4 py-2.5 sm:py-3
              rounded-xl border ${isLowStock ? "bg-danger-soft border-danger/30" : "bg-warn-soft border-warn/30"}`}
          >
            <span
              className={`flex items-start gap-2 text-xs sm:text-sm font-medium leading-snug
                ${isLowStock ? "text-danger" : "text-warn"}`}
            >
              <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              {isLowStock
                ? `Only ${alert.current_count} items left in freezer`
                : `${alert.name} has been frozen for ${alert.days_frozen} days`}
            </span>
            <button
              onClick={() => dismiss(i)}
              aria-label="Dismiss alert"
              className={`${isLowStock ? "text-danger" : "text-warn"} opacity-70 hover:opacity-100 shrink-0 p-0.5 rounded`}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
