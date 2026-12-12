import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  RadialLinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadarController,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { formatMoney } from "./money";

ChartJS.register(
  CategoryScale, LinearScale, RadialLinearScale, PointElement, LineElement, BarElement,
  ArcElement, RadarController, Title, Tooltip, Legend, Filler
);

// Blue and amber as the two lead series (as in the TrafficTrace reference), then status colours.
export const CHART_COLORS = {
  brand: "#3F6FEA",
  orange: "#F59E42",
  green: "#16A34A",
  amber: "#F5B83D",
  red: "#E5484D",
  slate: "#8D94A6",
};
const TEXT = "#353C4E";
const TICK = "#8D94A6";
const GRID = "#ECEFF4";

export const baseLineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: TEXT, usePointStyle: true, boxWidth: 8 } },
    tooltip: { backgroundColor: "#141824", padding: 10, cornerRadius: 8, displayColors: false },
  },
  elements: { point: { radius: 0, hoverRadius: 5 }, line: { borderWidth: 2.5 } },
  interaction: { mode: "index", intersect: false },
  scales: {
    x: { ticks: { color: TICK }, grid: { display: false }, border: { display: false } },
    y: { ticks: { color: TICK }, grid: { color: GRID }, border: { display: false } },
  },
};

// Line charts of money: y-axis ticks in the company's currency (Indian grouping for INR).
export const moneyLineOptions = (currency) => ({
  ...baseLineOptions,
  scales: {
    ...baseLineOptions.scales,
    y: { ...baseLineOptions.scales.y, ticks: { ...baseLineOptions.scales.y.ticks, callback: (v) => formatMoney(v, currency) } },
  },
});

export const basePieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom", labels: { color: TEXT, usePointStyle: true, boxWidth: 8 } },
  },
};

// Mirrors the axis weights in backend/app/ml/health_score.py — each raw point
// value is normalized to a 0-100 share of its own max so all six axes are
// comparable on one radar, regardless of how many points that axis is worth.
export const DNA_AXES = [
  { key: "revenue_growth", label: "Revenue Growth", max: 20 },
  { key: "profit_margin", label: "Profitability", max: 20 },
  { key: "cash_flow", label: "Cash Flow", max: 20 },
  { key: "inventory", label: "Inventory", max: 15 },
  { key: "debt", label: "Debt Health", max: 15 },
  { key: "customer_growth", label: "Customer Growth", max: 10 },
];

// A component with no uploaded data is null: it plots as a gap and its label says so,
// rather than drawing as 0% (which would look like bad health).
const dnaPct = (breakdown, a) => (breakdown?.[a.key] == null ? null : Math.round((breakdown[a.key] / a.max) * 100));
// "n/a" covers both data that was never uploaded and inventory for a services company.
const dnaLabels = (breakdown) => DNA_AXES.map((a) => (breakdown?.[a.key] == null ? `${a.label} (n/a)` : a.label));

export function dnaRadarDataset(breakdown) {
  return {
    labels: dnaLabels(breakdown),
    datasets: [
      {
        label: "Health",
        data: DNA_AXES.map((a) => dnaPct(breakdown, a)),
        borderColor: CHART_COLORS.brand,
        backgroundColor: `${CHART_COLORS.brand}33`,
        pointBackgroundColor: CHART_COLORS.brand,
        fill: true,
      },
    ],
  };
}

export const radarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    r: {
      min: 0,
      max: 100,
      ticks: { display: false, stepSize: 25 },
      grid: { color: GRID },
      angleLines: { color: GRID },
      pointLabels: { color: TEXT, font: { size: 11 } },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw}%` } },
  },
};

// Two-dataset variant for the Digital Twin: baseline (dashed, faint) overlaid with
// the simulated what-if shape (solid), so the shift is visible axis by axis.
export function dnaTwinRadarDataset(baselineBreakdown, simulatedBreakdown) {
  const toPct = (breakdown) => DNA_AXES.map((a) => dnaPct(breakdown, a));
  return {
    labels: dnaLabels(baselineBreakdown),
    datasets: [
      {
        label: "What-if",
        data: toPct(simulatedBreakdown),
        borderColor: CHART_COLORS.brand,
        backgroundColor: `${CHART_COLORS.brand}33`,
        pointBackgroundColor: CHART_COLORS.brand,
        fill: true,
        order: 1,
      },
      {
        label: "Current",
        data: toPct(baselineBreakdown),
        borderColor: CHART_COLORS.slate,
        backgroundColor: "transparent",
        borderDash: [4, 4],
        pointBackgroundColor: CHART_COLORS.slate,
        fill: false,
        order: 2,
      },
    ],
  };
}

export const twinRadarOptions = {
  ...radarOptions,
  plugins: {
    legend: { display: true, position: "bottom", labels: { color: TEXT, boxWidth: 12, font: { size: 11 } } },
    tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label} — ${ctx.label}: ${ctx.raw}%` } },
  },
};
