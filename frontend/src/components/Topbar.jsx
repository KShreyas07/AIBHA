import { useAuth } from "../context/AuthContext";
import { useCompany } from "../context/CompanyContext";
import { useNavigate } from "react-router-dom";

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { companies, selectedCompanyId, selectCompany } = useCompany();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-ink-100 bg-white/80 px-4 py-3 backdrop-blur md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {/* Visibility lives on wrappers: .btn-secondary is declared after Tailwind's utilities, so it would override hidden/md:hidden. */}
        <div className="md:hidden">
          <button className="btn-secondary" onClick={onMenu} aria-label="Open menu">
            ☰
          </button>
        </div>
        <select
          className="input min-w-0 max-w-xs flex-1"
          value={selectedCompanyId || ""}
          onChange={(e) => selectCompany(e.target.value)}
        >
          {companies.length === 0 && <option value="">No companies yet</option>}
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="hidden lg:block">
          <button className="btn-secondary text-xs" onClick={() => navigate("/companies")}>
            + Manage Companies
          </button>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <div className="hidden items-center gap-2 lg:flex">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-600" aria-hidden="true">
            {(user?.full_name || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <span className="text-sm font-medium text-ink-700">{user?.full_name}</span>
        </div>
        <button className="btn-secondary text-xs" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
}
