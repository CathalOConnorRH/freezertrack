export default function TabButton({ active, onClick, label }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors active:scale-[0.98]
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]
        ${active
          ? "bg-brand text-white shadow-sm"
          : "text-muted hover:bg-surface-2 hover:text-ink"}`}
    >
      {label}
    </button>
  );
}
