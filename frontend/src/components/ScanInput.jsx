import { useRef, useEffect, useState, useCallback } from "react";
import { ScanLine } from "lucide-react";
import Card from "./ui/Card";

export default function ScanInput({ onScan }) {
  const inputRef = useRef(null);
  const [buffer, setBuffer] = useState("");
  const lastKeyTime = useRef(0);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    focusInput();
    const id = setInterval(focusInput, 1000);
    return () => clearInterval(id);
  }, [focusInput]);

  const handleKeyDown = (e) => {
    const now = Date.now();
    if (e.key === "Enter") {
      if (buffer.length > 0) {
        onScan(buffer);
      }
      setBuffer("");
      lastKeyTime.current = 0;
      setTimeout(focusInput, 50);
      return;
    }

    if (e.key.length === 1) {
      if (now - lastKeyTime.current > 100 && lastKeyTime.current !== 0) {
        setBuffer(e.key);
      } else {
        setBuffer((b) => b + e.key);
      }
      lastKeyTime.current = now;
    }
  };

  return (
    <Card className="flex flex-col items-center gap-4 px-4 py-8">
      <div className="grid place-items-center w-12 h-12 rounded-2xl bg-brand-soft text-brand">
        <ScanLine size={24} aria-hidden="true" />
      </div>
      <div className="flex items-center gap-2">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-brand" />
        </span>
        <span className="text-sm text-muted">Listening for USB scanner...</span>
      </div>
      {buffer.length > 0 && (
        <div
          role="status"
          className="min-h-10 w-full max-w-xs flex items-center justify-center rounded-xl
            border border-line bg-surface-2 px-3 font-mono text-sm text-ink tracking-wider"
        >
          {buffer}
        </div>
      )}
      <input
        ref={inputRef}
        onKeyDown={handleKeyDown}
        className="opacity-0 absolute h-0 w-0"
        aria-label="Scanner input"
        autoFocus
      />
    </Card>
  );
}
