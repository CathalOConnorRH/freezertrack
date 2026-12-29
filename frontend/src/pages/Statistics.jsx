import { useState, useEffect, useMemo } from "react";
import { getStats } from "../api/client";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import ErrorBanner from "../components/ErrorBanner";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { Package, PackageOpen, Archive, Timer, FolderClosed } from "lucide-react";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

/** Read chart colors from the design tokens so they are correct in both
 *  light and dark themes, and re-render when the theme class flips. */
function useChartTheme() {
  const [isDark, setIsDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark"),
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  return useMemo(() => {
    const css =
      typeof window === "undefined"
        ? { getPropertyValue: () => "" }
        : getComputedStyle(document.documentElement);
    const v = (name, fallback) => (css.getPropertyValue(name).trim() || fallback);
    return {
      brand: v("--c-brand", "#2b8cd6"),
      danger: v("--c-danger", "#dc2626"),
      ink: v("--c-ink", "#0f1b2d"),
      muted: v("--c-muted", "#5b6b80"),
      line: v("--c-line", "#dfe6ef"),
      surface: v("--c-surface", "#ffffff"),
      isDark,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);
}

export default function Statistics() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);
  const theme = useChartTheme();

  const fetchData = () => {
    setError(false);
    getStats()
      .then(setStats)
      .catch(() => setError(true));
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (error) {
    return (
      <div className="max-w-4xl mx-auto">
        <PageHeader title="Statistics" />
        <ErrorBanner
          message="Failed to load statistics. The backend may have encountered an error."
          onRetry={fetchData}
        />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="max-w-4xl mx-auto">
        <PageHeader title="Statistics" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 sm:h-80 w-full mb-4 sm:mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const timelineData = {
    labels: stats.timeline.map((w) => w.week),
    datasets: [
      {
        label: "Added",
        data: stats.timeline.map((w) => w.added),
        backgroundColor: theme.brand,
        borderRadius: 6,
      },
      {
        label: "Removed",
        data: stats.timeline.map((w) => w.removed),
        backgroundColor: theme.danger,
        borderRadius: 6,
      },
    ],
  };

  const topItemsData = {
    labels: stats.top_items.map((i) => i.name),
    datasets: [
      {
        label: "Times frozen",
        data: stats.top_items.map((i) => i.count),
        backgroundColor: theme.brand,
        borderRadius: 6,
      },
    ],
  };

  const chartOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
        labels: { color: theme.ink },
      },
      tooltip: {
        backgroundColor: theme.surface,
        titleColor: theme.ink,
        bodyColor: theme.muted,
        borderColor: theme.line,
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        ticks: { color: theme.muted },
        grid: { color: theme.line },
        border: { color: theme.line },
      },
      y: {
        ticks: { color: theme.muted, precision: 0 },
        grid: { color: theme.line },
        border: { color: theme.line },
      },
    },
  };

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="Statistics" />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-6">
        <StatCard
          icon={Package}
          label="In Freezer"
          value={stats.total_active}
          badge={<Badge tone="brand">active</Badge>}
        />
        <StatCard
          icon={PackageOpen}
          label="Removed"
          value={stats.total_removed}
          badge={<Badge tone="danger">removed</Badge>}
        />
        <StatCard
          icon={Archive}
          label="All Time"
          value={stats.total_ever}
          badge={<Badge tone="neutral">all time</Badge>}
        />
        <StatCard
          icon={Timer}
          label="Avg Age"
          value={`${stats.average_age_days}d`}
          badge={<Badge tone="warn">avg age</Badge>}
        />
      </div>

      <Card as="section" className="p-4 sm:p-6 mb-4 sm:mb-6">
        <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">
          Weekly Activity
        </h3>
        <div className="h-48 sm:h-64">
          <Bar
            key={`timeline-${theme.isDark}`}
            data={timelineData}
            options={{
              ...chartOpts,
              plugins: { ...chartOpts.plugins, legend: { display: true, position: "top", labels: { color: theme.ink } } },
            }}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card as="section" className="p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">
            Most Frozen Items
          </h3>
          <div className="h-48 sm:h-64">
            <Bar
              key={`top-${theme.isDark}`}
              data={topItemsData}
              options={{ ...chartOpts, indexAxis: "y" }}
            />
          </div>
        </Card>

        <Card as="section" className="p-4 sm:p-6">
          <h3 className="text-base sm:text-lg font-semibold text-ink mb-3">
            By Category
          </h3>
          {stats.categories.length > 0 ? (
            <div className="space-y-2">
              {stats.categories.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2"
                >
                  <span className="text-sm text-ink">{c.name}</span>
                  <Badge tone="brand">{c.count}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FolderClosed}
              title="No categories yet."
            />
          )}
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, badge }) {
  return (
    <Card className="p-3 sm:p-4 flex flex-col items-center text-center gap-1">
      <div className="grid place-items-center w-8 h-8 rounded-xl bg-brand-soft text-brand">
        <Icon size={16} aria-hidden="true" />
      </div>
      <p className="text-2xl sm:text-3xl font-bold text-ink">{value}</p>
      <p className="text-[10px] sm:text-xs text-muted mt-0.5 leading-tight">
        {label}
      </p>
      <div className="mt-0.5">{badge}</div>
    </Card>
  );
}
