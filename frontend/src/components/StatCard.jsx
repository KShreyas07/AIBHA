const UP_GOOD = "#16A34A";
const DOWN_BAD = "#E5484D";

function Sparkline({ values, color }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 80},${26 - ((v - min) / span) * 22}`).join(" ");
  return (
    <svg viewBox="0 0 80 28" className="h-8 w-20 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// `trend`: the metric's monthly values, oldest first. Adds a sparkline and the change on the previous month,
// coloured by whether that change is good (`upIsGood` = false for costs).
export default function StatCard({ label, value, hint, accent = "text-ink-900", trend, upIsGood = true }) {
  const values = (trend || []).filter((v) => v != null);
  const [prev, last] = values.slice(-2);
  const change = values.length >= 2 && prev !== 0 ? ((last - prev) / Math.abs(prev)) * 100 : null;
  const color = change == null ? "#8D94A6" : change >= 0 === upIsGood ? UP_GOOD : DOWN_BAD;

  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-500">{label}</p>
        {values.length >= 2 && <Sparkline values={values} color={color} />}
      </div>
      <p className={`mt-1 break-words font-display text-2xl font-bold ${accent}`}>{value}</p>
      {change != null && (
        <p className="mt-1 text-xs font-medium" style={{ color }}>
          {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% vs last month
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </div>
  );
}
