import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useCompany } from "../context/CompanyContext";
import { IndustryOptions } from "../industries";

const companyForm = (c) => ({
  name: c?.name || "",
  industry: c?.industry || "",
  country: c?.country || "",
  financial_year: c?.financial_year || "",
  business_size: c?.business_size || "small",
  employees: c?.employees ?? 0,
});

function Message({ text }) {
  if (!text) return null;
  const ok = text.ok;
  return <p className={`text-sm ${ok ? "text-emerald-700" : "text-red-600"}`}>{text.msg}</p>;
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { selectedCompany, refreshCompanies } = useCompany();

  const [company, setCompany] = useState(companyForm(selectedCompany));
  const [companyMsg, setCompanyMsg] = useState(null);
  const [savingCompany, setSavingCompany] = useState(false);
  useEffect(() => setCompany(companyForm(selectedCompany)), [selectedCompany]);

  const [passwords, setPasswords] = useState({ current_password: "", new_password: "" });
  const [passwordMsg, setPasswordMsg] = useState(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const saveCompany = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    setCompanyMsg(null);
    try {
      await api.put(`/company/${selectedCompany.id}`, { ...company, employees: Number(company.employees) });
      await refreshCompanies();
      setCompanyMsg({ ok: true, msg: "Company details saved." });
    } catch (err) {
      setCompanyMsg({ ok: false, msg: err.response?.data?.detail || "Could not save company details." });
    } finally {
      setSavingCompany(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordMsg(null);
    try {
      await api.post("/auth/change-password", passwords);
      setPasswords({ current_password: "", new_password: "" });
      setPasswordMsg({ ok: true, msg: "Password changed." });
    } catch (err) {
      setPasswordMsg({ ok: false, msg: err.response?.data?.detail || "Could not change password." });
    } finally {
      setSavingPassword(false);
    }
  };

  const onCompany = (e) => setCompany((c) => ({ ...c, [e.target.name]: e.target.value }));

  return (
    <AppLayout>
      <h1 className="mb-6 text-2xl font-semibold text-ink-900">Settings</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="card space-y-4">
          <div>
            <h2 className="mb-3 font-semibold text-ink-900">Account</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-ink-500">Name</dt><dd className="min-w-0 break-words text-right text-ink-900">{user?.full_name}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-ink-500">Email</dt><dd className="min-w-0 break-words text-right text-ink-900">{user?.email}</dd></div>
            </dl>
            <button className="btn-secondary mt-4 text-xs" onClick={logout}>Logout</button>
          </div>

          <form className="space-y-3 border-t border-ink-100 pt-4" onSubmit={savePassword}>
            <h3 className="font-semibold text-ink-900">Change Password</h3>
            <div>
              <label className="label" htmlFor="current_password">Current password</label>
              <input id="current_password" className="input" type="password" autoComplete="current-password" required
                value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="new_password">New password</label>
              <input id="new_password" className="input" type="password" autoComplete="new-password" required minLength={8}
                value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} />
              <p className="mt-1 text-xs text-ink-400">At least 8 characters.</p>
            </div>
            <Message text={passwordMsg} />
            <button className="btn-primary" type="submit" disabled={savingPassword}>
              {savingPassword ? "Saving…" : "Change Password"}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold text-ink-900">Active Company</h2>
          {selectedCompany ? (
            <form className="space-y-3" onSubmit={saveCompany}>
              <div>
                <label className="label" htmlFor="name">Name</label>
                <input id="name" className="input" name="name" required value={company.name} onChange={onCompany} />
              </div>
              <div>
                <label className="label" htmlFor="industry">Industry</label>
                <input id="industry" className="input" name="industry" required list="settings-industry-options" value={company.industry} onChange={onCompany} />
                <IndustryOptions id="settings-industry-options" />
              </div>
              <div>
                <label className="label" htmlFor="country">Country</label>
                <input id="country" className="input" name="country" required value={company.country} onChange={onCompany} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="financial_year">Financial Year</label>
                  <input id="financial_year" className="input" name="financial_year" required value={company.financial_year} onChange={onCompany} />
                </div>
                <div>
                  <label className="label" htmlFor="employees">Employees</label>
                  <input id="employees" className="input" type="number" min="0" name="employees" value={company.employees} onChange={onCompany} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="business_size">Business Size</label>
                <select id="business_size" className="input" name="business_size" value={company.business_size} onChange={onCompany}>
                  <option value="micro">Micro</option>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                </select>
              </div>
              <p className="text-xs text-ink-400">
                Currency: {selectedCompany.currency}. It can't be changed, because every stored amount is in it.
              </p>
              <Message text={companyMsg} />
              <button className="btn-primary" type="submit" disabled={savingCompany}>
                {savingCompany ? "Saving…" : "Save Changes"}
              </button>
            </form>
          ) : (
            <p className="text-sm text-ink-400">No company selected. Manage companies from the Companies page.</p>
          )}
        </div>

        <div className="card md:col-span-2">
          <h2 className="mb-3 font-semibold text-ink-900">AI Answers</h2>
          <p className="text-sm text-ink-500">
            When this installation has an OpenAI connection, recommendations, the AI CFO and the AI Briefing are written by
            AI. Without one, they come from BizPulse's built-in rules, so every feature keeps working.
          </p>
        </div>
      </div>
    </AppLayout>
  );
}
