import { useEffect } from "react";
import { NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "📊" },
  { to: "/companies", label: "Companies", icon: "🏢" },
  { to: "/upload", label: "Upload Data", icon: "📤" },
  { to: "/analytics", label: "Analytics", icon: "📈" },
  { to: "/forecast", label: "Forecast", icon: "🔮" },
  { to: "/recommendations", label: "Recommendations", icon: "💡" },
  { to: "/goals", label: "Goals", icon: "🎯" },
  { to: "/digital-twin", label: "Digital Twin", icon: "🧪" },
  { to: "/briefing", label: "AI Briefing", icon: "🧭" },
  { to: "/reports", label: "Reports", icon: "📄" },
  { to: "/settings", label: "Settings", icon: "⚙️" },
];

function SidebarContent({ onNavigate }) {
  return (
    <>
      <div className="mb-8 flex items-center gap-2 px-2">
        <p className="font-display text-lg font-semibold text-ink-900 leading-tight">AIBHA</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-full px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-ink-900 text-cream-50"
                  : "text-ink-500 hover:bg-cream-200 hover:text-ink-900"
              }`
            }
          >
            <span>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <p className="px-2 text-xs text-ink-300">v1.0.0 · SME Edition</p>
    </>
  );
}

// Desktop: a fixed sidebar. Below the md breakpoint it's hidden, and the same links open as a
// slide-out drawer from the top bar's menu button (`open` / `onClose`).
export default function Sidebar({ open = false, onClose = () => {} }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col border-r border-ink-100 bg-cream-50 p-4 md:flex">
        <SidebarContent />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-ink-900/40" onClick={onClose} aria-label="Close menu" />
          <aside className="relative flex w-64 flex-col bg-cream-50 p-4 shadow-xl">
            <SidebarContent onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
