# FreezerTrack UI Kit — reference for page refactors

Design tokens are in `src/index.css` (Tailwind v4). Semantic utility classes
work in BOTH light and dark automatically — never use `dark:` variants for
these and never use raw `gray-*`, `bg-white`, `bg-gray-50/100` classes:

- Backgrounds: `bg-bg` (page), `bg-surface` (cards), `bg-surface-2` (chips/inputs/inset)
- Text: `text-ink` (primary), `text-muted` (secondary)
- Borders: `border-line`
- Brand: `bg-brand` / `text-brand` / `bg-brand-soft` / `text-brand-strong` (hover)
- Semantic: `ok`, `warn`, `danger` each with `-soft` background variants
- Focus ring: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]`

## Shared components (import, don't reinvent)
- `components/ui/Button.jsx` — `<Button variant="primary|secondary|ghost|danger|outlineDanger" size="sm|md|lg">`
- `components/ui/Card.jsx` — `<Card className>` = bg-surface border-line rounded-2xl shadow-sm; supports `as` prop
- `components/ui/Badge.jsx` — `<Badge tone="ok|warn|danger|brand|neutral">`
- `components/ui/EmptyState.jsx` — `<EmptyState icon={Icon} title hint action>`
- `components/ui/Skeleton.jsx` — `<Skeleton className>` + `<CardListSkeleton count>`
- `components/ui/PageHeader.jsx` — `<PageHeader title subtitle actions>`
- `components/Modal.jsx` — unchanged API (open, onClose, title, children); already tokenized
- `components/AlertBanner.jsx`, `ErrorBanner.jsx`, `TabButton.jsx` — already tokenized
- `lib/format.js` — `daysAgo(dateStr)`, `ageInDays`, `ageBadge(dateStr) -> {label, tone}`
  Delete any local copies of daysAgo/ageBadge in pages and import from here.

## Rules
1. PRESERVE every feature: all API calls, state logic, handlers, routes, polling,
   webhooks/camera code, form fields and validation semantics. This is a styling/
   structure refactor only. If unsure whether markup is load-bearing, keep it.
2. Replace loading spinners with `CardListSkeleton`/`Skeleton`; empty lists with
   `EmptyState`; give each page a `PageHeader`.
3. Inputs: `class="w-full rounded-xl border border-line bg-surface px-3 h-10 text-sm
   focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"`
   (adjust h- as needed). Labels: `text-xs font-semibold text-muted`.
4. Keep all `aria-*`, roles and visible label TEXT (tests mount StockCheck).
5. Only edit YOUR assigned page files. Never touch index.css, App.jsx,
   components/** , lib/** or other pages.
6. Verify: `cd ~/work/freezertrack/frontend && npx vite build --outDir /tmp/dist-<yourname>`
   must succeed. Report the result.
7. Do not run git commands; do not commit.
