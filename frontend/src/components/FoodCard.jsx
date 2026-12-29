import Card from "./ui/Card";
import Badge from "./ui/Badge";
import { daysAgo, ageBadge } from "../lib/format";

export default function FoodCard({ item, onClick }) {
  const badge = ageBadge(item.frozen_date);

  return (
    <Card
      as="button"
      onClick={() => onClick?.(item)}
      className="w-full text-left p-3.5 sm:p-4 hover:shadow-md hover:border-brand/40 active:scale-[0.99] transition-[box-shadow,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink line-clamp-2 text-[15px] sm:text-base">
            {item.name}
          </h3>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Frozen {daysAgo(item.frozen_date)}
          </p>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Badge tone="neutral">x{item.quantity}</Badge>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
      </div>
    </Card>
  );
}
