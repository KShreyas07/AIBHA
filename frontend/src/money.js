// Amounts are stored in each company's own currency; INR uses Indian lakh/crore grouping (₹5,05,000).
export function formatMoney(value, currency = "USD", { signed = false } = {}) {
  if (value == null) return "—";
  const text = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
  return (value < 0 ? "−" : signed ? "+" : "") + text;
}
