// Shared date/label helpers — single source of truth.

export function daysAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return `${w} week${w === 1 ? "" : "s"} ago`;
  }
  const m = Math.floor(days / 30);
  return `${m} month${m === 1 ? "" : "s"} ago`;
}

export function ageInDays(dateStr) {
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
}

// Returns { label, tone } where tone maps to Badge tones.
export function ageBadge(dateStr) {
  const days = ageInDays(dateStr);
  if (days < 30) return { label: "Fresh", tone: "ok" };
  if (days < 90) return { label: "Aging", tone: "warn" };
  return { label: "Old", tone: "danger" };
}
