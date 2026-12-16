import { useCallback, useState } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useCompany } from "../context/CompanyContext";
import Topbar from "./Topbar";
import ChatWidget from "./ChatWidget";

export default function AppLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { ready, loadError, refreshCompanies, loading } = useCompany();
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen bg-surface-100">
      <Sidebar open={menuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {/* Wait for the company list so pages don't briefly say "no company" or use a stale one. */}
          {loadError ? (
            <div className="card max-w-md">
              <p className="text-sm text-ink-700">
                Couldn't reach BizPulse's server. It may still be starting up, which can take up to a minute.
              </p>
              <button className="btn-primary mt-3" onClick={refreshCompanies} disabled={loading}>
                {loading ? "Retrying…" : "Retry"}
              </button>
            </div>
          ) : ready ? (
            <div key={pathname} className="animate-fade-up">{children}</div>
          ) : (
            <p className="text-sm text-ink-400">Loading…</p>
          )}
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
