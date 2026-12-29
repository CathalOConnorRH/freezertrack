import { BarChart3, Tag, Settings } from "lucide-react";
import useTheme from "./hooks/useTheme";
import Dashboard from "./pages/Dashboard";
import Scanner from "./pages/Scanner";
import AddItem from "./pages/AddItem";
import Inventory from "./pages/Inventory";
import Statistics from "./pages/Statistics";
import ShoppingList from "./pages/ShoppingList";
import LabelDesigner from "./pages/LabelDesigner";
import Admin from "./pages/Admin";
import Debug from "./pages/Debug";
import StockCheck from "./pages/StockCheck";
import {
  LayoutDashboard, ScanLine, ClipboardCheck, PlusCircle, Archive, ShoppingCart,
} from "lucide-react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";

const NAV = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/scan", label: "Scan", icon: ScanLine },
  { to: "/stock-check", label: "Stock Check", icon: ClipboardCheck },
  { to: "/add", label: "Add", icon: PlusCircle },
  { to: "/inventory", label: "Items", icon: Archive },
  { to: "/shopping", label: "Shop", icon: ShoppingCart },
];

const SIDEBAR_ONLY = [
  { to: "/stats", label: "Statistics", icon: BarChart3 },
  { to: "/labels", label: "Label Designer", icon: Tag },
  { to: "/admin", label: "Admin", icon: Settings },
];

function NavItem({ to, label, icon: Icon }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ring)]
        ${isActive
          ? "bg-brand text-white shadow-sm"
          : "text-slate-300 hover:bg-white/10 hover:text-white"}`
      }
    >
      <Icon size={19} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid place-items-center w-9 h-9 rounded-xl bg-brand text-white shadow-sm">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 2v20M12 6l-3-3M12 6l3-3M12 18l-3 3M12 18l3 3M3.5 7l17 10M6 6.5 3.5 7 3 9.7M18 17.5l2.5.7.5-2.7M20.5 7l-17 10M18 6.5l2.5.7.5 2.5M6 17.5l-2.5.5-.5-2.5" />
        </svg>
      </div>
      <div>
        <h1 className="text-lg font-bold tracking-tight leading-none">FreezerTrack</h1>
        <p className="text-[11px] text-slate-400 mt-0.5">Freezer Inventory</p>
      </div>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  useTheme();

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col md:flex-row bg-bg text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-nav text-white p-4 fixed h-full z-40 border-r border-white/5">
        <div className="mb-8 px-1.5 pt-1">
          <Brand />
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1 flex-1">
          {[...NAV, ...SIDEBAR_ONLY].map((n) => (
            <NavItem key={n.to} {...n} />
          ))}
        </nav>
        <p className="px-3.5 pt-4 text-[11px] text-slate-500">Track · Freeze · Waste less</p>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-40 bg-nav text-white px-4 py-3 flex items-center justify-between">
        <Brand />
        <div className="flex gap-1.5">
          {SIDEBAR_ONLY.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              className={({ isActive }) =>
                `p-2 rounded-xl transition-colors ${
                  isActive ? "bg-brand text-white" : "text-slate-300 hover:bg-white/10"
                }`
              }
            >
              <Icon size={19} />
            </NavLink>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 pb-24 md:pb-8 px-4 py-4 md:px-8 md:py-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/scan" element={<Scanner />} />
          <Route path="/stock-check" element={<StockCheck />} />
          <Route path="/add" element={<AddItem />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/stats" element={<Statistics />} />
          <Route path="/labels" element={<LabelDesigner />} />
          <Route path="/shopping" element={<ShoppingList />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/debug" element={<Debug />} />
        </Routes>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/95 backdrop-blur border-t border-line flex justify-around px-1 pt-1.5 safe-bottom z-50"
      >
        {NAV.map(({ to, label, icon: Icon }) => {
          const active =
            to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 min-w-[3.25rem] py-1.5 px-2 text-[10px] font-semibold rounded-xl transition-colors
                ${active ? "text-brand" : "text-muted hover:text-ink"}`}
            >
              {active && (
                <span className="absolute -top-1.5 h-1 w-8 rounded-full bg-brand" aria-hidden="true" />
              )}
              <Icon size={20} strokeWidth={active ? 2.5 : 2} />
              {label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
