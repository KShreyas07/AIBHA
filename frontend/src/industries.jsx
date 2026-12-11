// Industries the backend has benchmark averages for (benchmark_service.INDUSTRY_BENCHMARKS); others use general averages.
export const BENCHMARK_INDUSTRIES = ["Retail", "Technology", "Manufacturing", "Food & Beverage", "Services"];

export function IndustryOptions({ id }) {
  return (
    <datalist id={id}>
      {BENCHMARK_INDUSTRIES.map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );
}
