/** A meter reading as the meter shows it: OL for open, k and M for ohms, and the digits each tool really shows. */
export function formatValue(mode: string, v: number | string | null): string {
  if (v === null) return "– –";
  if (typeof v === "string") return v;
  if (v === Infinity) return "OL";
  if (mode === "ohms") return v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1000 ? `${(v / 1000).toFixed(2)}k` : v.toFixed(1);
  if (mode === "temperature") return v.toFixed(0);
  if (mode === "volts") return (v < 0.05 ? 0 : v).toFixed(1);
  if (mode === "vdc") return (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);
  if (mode === "pressure" && Math.abs(v) >= 20) return v.toFixed(0);
  if (mode === "microfarads") return v.toFixed(1);
  if (mode === "rh") return v.toFixed(0);
  return (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
}
