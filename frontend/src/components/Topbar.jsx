import { useAuth } from "../context/AuthContext";
import { useCompany } from "../context/CompanyContext";
import { useNavigate } from "react-router-dom";

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { companies, selectedCompanyId, selectCompany } = useCompany();
  const navigate = useNavigate();

  return (
    <header className="flex items-center justify-between gap-3 border-b border-ink-100 bg-cream-50 px-4 py-3 md:px-6">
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
        <div className="hidden sm:block">
          <button className="btn-secondary text-xs" onClick={() => navigate("/companies")}>
            + Manage Companies
          </button>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <span className="hidden text-sm text-ink-500 sm:inline">{user?.full_name}</span>
        <button className="btn-secondary text-xs" onClick={logout}>
          Logout
        </button>
      </div>
    </header>
  );
}
