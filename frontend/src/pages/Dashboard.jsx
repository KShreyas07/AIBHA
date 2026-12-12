import { useCallback, useEffect, useState } from "react";
import { Line, Pie, Radar } from "react-chartjs-2";
import AppLayout from "../components/AppLayout";
import StatCard from "../components/StatCard";
import HealthGauge from "../components/HealthGauge";
import api from "../services/api";
import { useCompany } from "../context/CompanyContext";
import { formatMoney } from "../money";
import { CHART_COLORS, moneyLineOptions, basePieOptions, dnaRadarDataset, radarOptions } from "../chartSetup";


const RISK_COLOR = { Healthy: "text-emerald-600", Warning: "text-amber-600", Critical: "text-red-600" };

function trendDataset(points, label, color) {
  return {
    labels: points.map((p) => p.period.slice(0, 7)),
    datasets: [
      {
        label,
        data: points.map((p) => p.value),
        borderColor: color,
        backgroundColor: `${color}33`,
        fill: true,
        tension: 0.35,
      },
    ],
  };
}

function runwayForecastDataset(points) {
  return {
    labels: points.map((p) => p.period.slice(0, 7)),
    datasets: [
      {
        label: "Projected Cash Balance",
        data: points.map((p) => p.predicted_value),
        borderColor: CHART_COLORS.brand,
        backgroundColor: `${CHART_COLORS.brand}22`,
        segment: {
          borderColor: (ctx) => (ctx.p0.parsed.y < 0 || ctx.p1.parsed.y < 0 ? CHART_COLORS.red : CHART_COLORS.brand),
        },
        fill: true,
        tension: 0.3,
        pointRadius: 2,
      },
      {
        label: "Break-even",
        data: points.map(() => 0),
        borderColor: CHART_COLORS.slate,
        borderDash: [4, 4],
        pointRadius: 0,
        fill: false,
      },
    ],
  };
}

const hasValues = (points) => points.some((p) => p.value != null);

function NoChartData({ what }) {
  return (
    <p className="flex h-full items-center justify-center text-center text-sm text-ink-400">
      No {what} figures uploaded yet.
    </p>
  );
}

function pieDataset(obj) {
  return {
    labels: Object.keys(obj),
    datasets: [
      {
        data: Object.values(obj),
        backgroundColor: [CHART_COLORS.brand, CHART_COLORS.orange, CHART_COLORS.green, CHART_COLORS.red],
        borderWidth: 0,
      },
    ],
  };
}

export default function Dashboard() {
  const { selectedCompanyId, selectedCompany } = useCompany();
  const money = (v) => formatMoney(v, selectedCompany?.currency);
  const lineOptions = moneyLineOptions(selectedCompany?.currency);
  const [data, setData] = useState(null);
  const [cashRunway, setCashRunway] = useState(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    if (!selectedCompanyId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/dashboard/${selectedCompanyId}`);
      setData(data);
      if (data.has_data) {
        api
          .get(`/dashboard/${selectedCompanyId}/cash-runway`)
          .then((r) => setCashRunway(r.data))
          .catch(() => setCashRunway(null));
      } else {
        setCashRunway(null);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const runAnalysis = async () => {
    if (!selectedCompanyId) return;
    setRunning(true);
    setError("");
    try {
      await api.post(`/analyze/${selectedCompanyId}`);
      await api.post(`/predict/${selectedCompanyId}`);
      await api.post(`/recommendations/${selectedCompanyId}`);
      await fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.detail || "Analysis failed — make sure you have uploaded and processed data.");
    } finally {
      setRunning(false);
    }
  };

  if (!selectedCompanyId) {
    return (
      <AppLayout>
        <p className="text-ink-500">Select or create a company first from the top bar.</p>
      </AppLayout>
    );
  }

  const hasPrediction = data?.cards?.health_score != null;

  return (
    <AppLayout>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">{selectedCompany?.name || "Dashboard"}</h1>
          <p className="text-sm text-ink-500">{selectedCompany?.industry}</p>
        </div>
        <button className="btn-primary" onClick={runAnalysis} disabled={running}>
          {running ? "Analyzing…" : "Run Full Analysis"}
        </button>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {!loading && data && !data.has_data && (
        <p className="text-ink-500">No processed data yet. Head to Upload Data, then come back and run analysis.</p>
      )}

      {data?.has_data && (
        <>
          {!hasPrediction && (
            <p className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Data's uploaded and processed, but this company hasn't been analyzed yet — the health score, risk
              level, and prediction below aren't available until you click <strong>Run Full Analysis</strong>.
            </p>
          )}

          {cashRunway && cashRunway.severity !== "healthy" && (
            <div
              className={`mb-6 rounded-2xl border px-4 py-3 text-sm ${
                cashRunway.severity === "critical"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <strong>{cashRunway.severity === "critical" ? "⚠ Cash Runway Critical" : "⚠ Cash Runway Warning"}:</strong>{" "}
              at the current burn rate ({money(cashRunway.avg_monthly_burn)}/mo), cash runs out in{" "}
              <strong>
                {cashRunway.runway_months} month{cashRunway.runway_months === 1 ? "" : "s"}
              </strong>
              {cashRunway.depletion_date && <> — around {cashRunway.depletion_date}</>}.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Revenue" value={money(data.cards.revenue)} trend={data.charts.revenue_trend.map((p) => p.value)} />
            <StatCard label="Profit" value={money(data.cards.profit)} accent={data.cards.profit >= 0 ? "text-emerald-600" : "text-red-600"} trend={data.charts.profit_trend.map((p) => p.value)} />
            <StatCard label="Expenses" value={money(data.cards.expenses)} trend={data.charts.expense_trend.map((p) => p.value)} upIsGood={false} />
            <StatCard label="Cash Flow" value={money(data.cards.cash_flow)} trend={data.charts.cash_flow_trend.map((p) => p.value)} />
            <StatCard label="Health Score" value={data.cards.health_score ?? "Not analyzed"} />
            <StatCard
              label="Risk Level"
              value={data.cards.risk_level ?? "Not analyzed"}
              accent={RISK_COLOR[data.cards.risk_level] || "text-ink-900"}
            />
            <StatCard label="Prediction" value={data.cards.prediction ?? "Not analyzed"} />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="card flex flex-col items-center justify-center lg:col-span-1">
              <p className="mb-2 text-sm font-medium text-ink-700">Business Health Score</p>
              {hasPrediction ? (
                <HealthGauge score={data.health_score_gauge.score} label={data.health_score_gauge.label} />
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <span className="text-3xl">🔍</span>
                  <p className="mt-3 text-sm text-ink-500">Run analysis to see your score</p>
                </div>
              )}
            </div>
            <div className="card lg:col-span-2">
              <p className="mb-3 text-sm font-medium text-ink-700">Revenue Trend</p>
              <div className="h-52">
                {hasValues(data.charts.revenue_trend) ? (
                  <Line data={trendDataset(data.charts.revenue_trend, "Revenue", CHART_COLORS.brand)} options={lineOptions} />
                ) : (
                  <NoChartData what="revenue" />
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 card">
            <p className="mb-1 text-sm font-medium text-ink-700">Business DNA</p>
            <p className="mb-3 text-xs text-ink-400">
              The six health-score dimensions, each scaled to 0-100% of its own max — a shape you can compare
              month over month.
            </p>
            {hasPrediction ? (
              <div className="mx-auto h-72 max-w-sm">
                <Radar data={dnaRadarDataset(data.health_score_gauge.breakdown)} options={radarOptions} />
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-ink-500">Run analysis to see your Business DNA profile.</p>
            )}
          </div>

          {cashRunway && (
            <div className="mt-6 card">
              <p className="mb-1 text-sm font-medium text-ink-700">Cash Runway</p>
              <p className="mb-3 text-xs text-ink-400">
                Trailing burn rate cross-checked against the 12-month cash-flow forecast.
              </p>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="space-y-4 md:col-span-1">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-500">Current Cash</p>
                    <p className="text-xl font-semibold text-ink-900">{money(cashRunway.current_cash)}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-500">Avg. Monthly Burn</p>
                    <p className="text-xl font-semibold text-ink-900">
                      {cashRunway.avg_monthly_burn > 0 ? money(cashRunway.avg_monthly_burn) : "Stable / growing"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-500">Runway</p>
                    <p
                      className={`text-xl font-semibold ${
                        cashRunway.severity === "critical"
                          ? "text-red-600"
                          : cashRunway.severity === "warning"
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {cashRunway.runway_months == null ? "12+ months" : `${cashRunway.runway_months} months`}
                    </p>
                  </div>
                </div>
                <div className="h-56 md:col-span-2">
                  {cashRunway.forecast_points.length > 0 ? (
                    <Line data={runwayForecastDataset(cashRunway.forecast_points)} options={lineOptions} />
                  ) : (
                    <p className="flex h-full items-center justify-center text-center text-sm text-ink-500">
                      Not enough history yet to forecast a cash trajectory — at least 3 months of data are needed.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Profit Trend</p>
              <div className="h-48">
                {hasValues(data.charts.profit_trend) ? (
                  <Line data={trendDataset(data.charts.profit_trend, "Profit", CHART_COLORS.green)} options={lineOptions} />
                ) : (
                  <NoChartData what="profit" />
                )}
              </div>
            </div>
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Expense Trend</p>
              <div className="h-48">
                {hasValues(data.charts.expense_trend) ? (
                  <Line data={trendDataset(data.charts.expense_trend, "Expenses", CHART_COLORS.orange)} options={lineOptions} />
                ) : (
                  <NoChartData what="expense" />
                )}
              </div>
            </div>
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Cash Flow Trend</p>
              <div className="h-48">
                {hasValues(data.charts.cash_flow_trend) ? (
                  <Line data={trendDataset(data.charts.cash_flow_trend, "Cash Balance", CHART_COLORS.brand)} options={lineOptions} />
                ) : (
                  <NoChartData what="cash balance" />
                )}
              </div>
            </div>
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Expense Breakdown</p>
              <div className="h-48">
                <Pie data={pieDataset(data.pie_charts.expenses)} options={basePieOptions} />
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Revenue Composition</p>
              <div className="h-48">
                <Pie data={pieDataset(data.pie_charts.revenue_composition)} options={basePieOptions} />
              </div>
            </div>
            <div className="card">
              <p className="mb-3 text-sm font-medium text-ink-700">Inventory</p>
              <div className="h-48">
                <Pie data={pieDataset(data.pie_charts.inventory)} options={basePieOptions} />
              </div>
            </div>
          </div>
        </>
      )}
    </AppLayout>
  );
}
