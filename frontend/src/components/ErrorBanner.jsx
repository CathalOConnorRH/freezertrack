import { RefreshCw, WifiOff } from "lucide-react";
import Button from "./ui/Button";

export default function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="bg-danger-soft border border-danger/30 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
    >
      <p className="text-sm font-medium text-danger flex items-center gap-2">
        <WifiOff size={16} className="shrink-0" aria-hidden="true" />
        {message || "Something went wrong."}
      </p>
      {onRetry && (
        <Button variant="outlineDanger" size="sm" onClick={onRetry}>
          <RefreshCw size={14} />
          Retry
        </Button>
      )}
    </div>
  );
}
