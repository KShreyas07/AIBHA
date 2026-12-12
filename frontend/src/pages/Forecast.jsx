import { useState } from "react";
import { Line } from "react-chartjs-2";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import { useCompany } from "../context/CompanyContext";
import { CHART_COLORS, moneyLineOptions } from "../chartSetup";

// Same columns the backend forecasts (METRIC_COLUMNS in app/ml/forecasting.py).
const HISTORY_FIELD = { revenue: "revenue", profit: "net_profit", expenses: "operating_expenses", cash_flow: "cash_balance" };
// The backend only fits yearly seasonality with two full years of history.
const SEASONAL_MONTHS = 24;

const METRICS = [
  { value: "revenue", label: "Revenue" },
  { value: "profit", label: "Profit" },
  { value: "expenses", label: "Expenses" },
  { value: "cash_flow", label: "Cash Flow" },
];

export default function Forecast() {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const [metric, setMetric] = useState("revenue");
  const [horizon, setHorizon] = useState(6);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const runForecast = async () => {
    if (!selectedCompanyId) return;
    setLoading(true);
    setError("");
    try {
      const [{ data }, rows] = await Promise.all([
        api.post(`/forecast/${selectedCompanyId}`, null, { params: { metric, horizon_months: horizon } }),
        api.get(`/analyze/${selectedCompanyId}/financial-data`),
      ]);
      const field = HISTORY_FIELD[metric];
      const history = rows.data.filter((r) => r[field] != null).map((r) => ({ period: r.period, value: r[field] }));
      setResult({ ...data, history, label: METRICS.find((m) => m.value === metric)?.label });
    } catch (err) {
      setError(err.response?.data?.detail || "Forecast failed — you need at least 3 months of processed data.");
    } finally {
      setLoading(false);
    }
  };

  // Actual history first, then the forecast starting from the last actual month so the two lines join.
  const history = result?.history || [];
  const lastActual = history.length ? [history[history.length - 1].value] : [];
  const afterHistory = (values) => [...Array(Math.max(history.length - 1, 0)).fill(null), ...lastActual, ...values];
  const chartData = result && {
    labels: [...history.map((p) => p.period.slice(0, 7)), ...result.points.map((p) => p.period.slice(0, 7))],
    datasets: [
      {
        label: `Actual ${result.label}`,
        data: [...history.map((p) => p.value), ...result.points.map(() => null)],
        borderColor: CHART_COLORS.orange,
        backgroundColor: "transparent",
        tension: 0.3,
      },
      {
        label: `Forecast ${result.label}`,
        data: afterHistory(result.points.map((p) => p.predicted_value)),
        borderColor: CHART_COLORS.brand,
        backgroundColor: CHART_COLORS.brand,
        tension: 0.35,
      },
      {
        label: "Upper Bound",
        data: afterHistory(result.points.map((p) => p.upper_bound)),
        backgroundColor: `${CHART_COLORS.brand}1A`,
        fill: "+1", // shade the likely range down to the lower bound
        borderColor: `${CHART_COLORS.slate}80`,
        borderDash: [4, 4],
        pointRadius: 0,
      },
      {
        label: "Lower Bound",
        data: afterHistory(result.points.map((p) => p.lower_bound)),
        borderColor: `${CHART_COLORS.slate}80`,
        borderDash: [4, 4],
        pointRadius: 0,
      },
    ],
  };

  if (!selectedCompanyId) {
    return (
      <AppLayout>
        <p className="text-ink-500">Select or create a company first from the top bar.</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <h1 className="mb-6 text-2xl font-semibold text-ink-900">Forecast</h1>

      <div className="card mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="label">Metric</label>
          <select className="input" value={metric} onChange={(e) => setMetric(e.target.value)}>
            {METRICS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Horizon</label>
          <select className="input" value={horizon} onChange={(e) => setHorizon(Number(e.target.value))}>
            <option value={6}>6 Months</option>
            <option value={12}>12 Months</option>
          </select>
        </div>
        <button className="btn-primary" onClick={runForecast} disabled={loading}>
          {loading ? "Forecasting…" : "Generate Forecast"}
        </button>
        {result && <span className="text-xs text-ink-400">Model: {result.model_used}</span>}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {result && (
        <div className="card">
          <div className="h-96">
            <Line data={chartData} options={moneyLineOptions(selectedCompany?.currency)} />
          </div>
          {history.length < SEASONAL_MONTHS && (
            <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
              Based on {history.length} month{history.length === 1 ? "" : "s"} of history. Seasonal peaks and dips need at
              least {SEASONAL_MONTHS} months to learn reliably, so until then the forecast follows the overall level or
              trend, and the dashed bounds show the likely range. Upload earlier months to unlock seasonal forecasts.
            </p>
          )}
        </div>
      )}
    </AppLayout>
  );
}
