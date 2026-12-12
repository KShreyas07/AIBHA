import { useEffect } from "react";
import { NavLink } from "react-router-dom";

const NAV_SECTIONS = [
  {
    title: "Main menu",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: "📊" },
      { to: "/companies", label: "Companies", icon: "🏢" },
      { to: "/upload", label: "Upload Data", icon: "📤" },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/analytics", label: "Analytics", icon: "📈" },
      { to: "/forecast", label: "Forecast", icon: "🔮" },
      { to: "/recommendations", label: "Recommendations", icon: "💡" },
      { to: "/goals", label: "Goals", icon: "🎯" },
      { to: "/digital-twin", label: "Digital Twin", icon: "🧪" },
      { to: "/briefing", label: "AI Briefing", icon: "🧭" },
    ],
  },
  {
    title: "Preferences",
    items: [
      { to: "/reports", label: "Reports", icon: "📄" },
      { to: "/settings", label: "Settings", icon: "⚙️" },
    ],
  },
];

function SidebarContent({ onNavigate }) {
  return (
    <>
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-500 font-display text-sm font-bold text-white shadow-lg shadow-brand-500/40">
          A
        </span>
        <p className="font-display text-lg font-bold text-white">AIBHA</p>
      </div>
      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-white/35">{section.title}</p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                      isActive ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"
                    }`
                  }
                >
                  <span aria-hidden="true">{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="mt-4 rounded-2xl bg-night-800 p-4 text-center">
        <p className="text-sm font-semibold text-white">AI Briefing</p>
        <p className="mt-1 text-xs text-white/50">Four specialist agents review your cash, risk, growth and goals.</p>
        <NavLink to="/briefing" onClick={onNavigate} className="btn-primary mt-3 w-full py-2 text-xs">
          Open briefing
        </NavLink>
      </div>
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
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-night-900 p-4 md:flex">
        <SidebarContent />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-night-950/60" onClick={onClose} aria-label="Close menu" />
          <aside className="relative flex w-64 flex-col bg-night-900 p-4 shadow-xl">
            <SidebarContent onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
