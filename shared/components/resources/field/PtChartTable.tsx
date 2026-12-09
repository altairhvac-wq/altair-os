import type { PtRefrigerant } from "@/shared/lib/resources/pt-charts";

/**
 * A refrigerant's pressure-temperature chart as a table: on screen in the
 * page, and alone on one letter page when printed. The rows are the
 * published ones, unrounded. Server component.
 */

const exact = "[print-color-adjust:exact] [-webkit-print-color-adjust:exact]";
const fmt = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function PtChartTable({ refrigerant }: { readonly refrigerant: PtRefrigerant }) {
  const rows = refrigerant.rows;
  const perBlock = Math.ceil(rows.length / 3);
  const blocks = [rows.slice(0, perBlock), rows.slice(perBlock, perBlock * 2), rows.slice(perBlock * 2)];

  return (
    <section id="chart" aria-labelledby="pt-chart-heading" className="scroll-mt-28 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[#C2A05A] pb-2">
        <h2 id="pt-chart-heading" className="text-xl font-semibold tracking-tight text-[#0A0A0A]">
          {refrigerant.name} pressure-temperature chart
        </h2>
        <p className="text-xs text-stone-600">Saturation pressure in psig · class {refrigerant.safety}</p>
      </div>

      <div className="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-3 print:grid-cols-3">
        {blocks.map((block, index) => (
          <table key={index} className="w-full border-collapse text-[13px] tabular-nums print:text-[11.5px]">
            <thead>
              <tr className={`bg-stone-100 text-left ${exact}`}>
                <th scope="col" className="px-2 py-1.5 font-semibold text-stone-700">
                  °F
                </th>
                {refrigerant.blend ? (
                  <>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold text-stone-700">
                      Liquid
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold text-stone-700">
                      Vapor
                    </th>
                  </>
                ) : (
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold text-stone-700">
                    psig
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {block.map((row) => (
                <tr key={row[0]} className="border-b border-stone-200">
                  <th scope="row" className="px-2 py-1 text-left font-semibold text-stone-900 print:py-[3px]">
                    {row[0]}
                  </th>
                  <td className="px-2 py-1 text-right text-stone-900 print:py-[3px]">{fmt(row[1])}</td>
                  {refrigerant.blend ? <td className="px-2 py-1 text-right text-stone-900 print:py-[3px]">{fmt(row[2])}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-stone-600">
        {refrigerant.blend
          ? "Liquid is the bubble point: use it for subcooling. Vapor is the dew point: use it for superheat."
          : "One pressure for each temperature: use it for both superheat and subcooling."}{" "}
        Source: {refrigerant.sources[0].label}
        {refrigerant.id === "r-410a" ? `; vapor column: ${refrigerant.sources[1].label}` : ""}. Charts from different publishers can differ by a few psi; use the equipment manufacturer&apos;s chart where it gives one.
      </p>
      <p className="mt-1 hidden text-[10.5px] text-stone-500 print:block">Free chart from altair-op.com/resources/pt-chart/{refrigerant.id}</p>
    </section>
  );
}
