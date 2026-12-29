const TONES = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  brand: "bg-brand-soft text-brand",
  neutral: "bg-surface-2 text-muted",
};

export default function Badge({ tone = "neutral", className = "", children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5
        text-[11px] sm:text-xs font-semibold whitespace-nowrap
        ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
