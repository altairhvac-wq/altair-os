import {
  PLAN_QUARTERS,
  calculatePlan,
  planAmount,
  planDateLabel,
  planLines,
  planUsd,
  planVerdict,
  type PlanDoc,
  type PlanRow,
} from "@/shared/lib/resources/business-plan";

/**
 * The business plan as letter-size pages: a cover block, the written
 * sections, the cost tables, the first-year forecast and the money needed.
 * Shown scaled as the builder's live preview and printed (or saved as PDF)
 * at full size. An empty answer prints as lines to write on, so a blank plan
 * is a usable paper template. No hooks.
 */

const exact = "[print-color-adjust:exact] [-webkit-print-color-adjust:exact]";

function Label({ children }: { readonly children: React.ReactNode }) {
  return <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-stone-500">{children}</span>;
}

function Lines({ count }: { readonly count: number }) {
  return (
    <div>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="block h-[22px] border-b border-stone-300" />
      ))}
    </div>
  );
}

function Section({ n, title, children }: { readonly n: number; readonly title: string; readonly children: React.ReactNode }) {
  return (
    <section className="mt-5 break-inside-avoid">
      <h3 className="flex items-baseline gap-2 border-b border-[#C2A05A] pb-1 text-[14px] font-semibold text-[#0A0A0A]">
        <span className="text-[10px] font-semibold tabular-nums tracking-[0.12em] text-[#77591B]">{String(n).padStart(2, "0")}</span>
        {title}
      </h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Prose({ label, value, lines = 3 }: { readonly label?: string; readonly value: string; readonly lines?: number }) {
  return (
    <div className="mt-2 first:mt-0">
      {label ? <Label>{label}</Label> : null}
      {value.trim() ? <p className="mt-0.5 whitespace-pre-line break-words text-[12px] leading-relaxed text-stone-800">{value}</p> : <Lines count={lines} />}
    </div>
  );
}

function Bullets({ label, value, lines = 4 }: { readonly label?: string; readonly value: string; readonly lines?: number }) {
  const items = planLines(value);
  return (
    <div className="mt-2 first:mt-0">
      {label ? <Label>{label}</Label> : null}
      {items.length > 0 ? (
        <ul className="mt-1 space-y-1 text-[12px] leading-snug text-stone-800">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="flex gap-2">
              <span aria-hidden="true" className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#A4823A]" />
              <span className="break-words">{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Lines count={lines} />
      )}
    </div>
  );
}

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="min-w-0">
      <Label>{label}</Label>
      {value.trim() ? <p className="mt-0.5 break-words text-[12px] text-stone-900">{value}</p> : <span className="mt-0.5 block h-[18px] border-b border-stone-300" />}
    </div>
  );
}

const money = (value: number, blank: boolean) => (blank ? "" : planUsd(value));

function CostTable({ rows, totalLabel, total, extra }: { readonly rows: readonly PlanRow[]; readonly totalLabel: string; readonly total: number; readonly extra?: readonly { readonly label: string; readonly value: number }[] }) {
  const shown = rows.filter((row) => row.label.trim() !== "" || row.amount.trim() !== "");
  const blank = total === 0 && (extra ?? []).every((line) => line.value === 0);
  return (
    <table className="w-full border-collapse text-[12px]">
      <tbody>
        {shown.map((row) => {
          const amount = planAmount(row.amount);
          return (
            <tr key={row.id} className="border-b border-stone-200">
              <td className="py-1 pr-3 text-stone-800">{row.label}</td>
              <td className="w-[130px] py-1 text-right tabular-nums text-stone-900">{amount !== null && amount > 0 ? planUsd(amount) : ""}</td>
            </tr>
          );
        })}
        {(extra ?? []).map((line) => (
          <tr key={line.label} className="border-b border-stone-200">
            <td className="py-1 pr-3 text-stone-800">{line.label}</td>
            <td className="w-[130px] py-1 text-right tabular-nums text-stone-900">{line.value > 0 ? planUsd(line.value) : ""}</td>
          </tr>
        ))}
        <tr className={`bg-[#fbf6e9] ${exact}`}>
          <td className="px-2 py-1.5 font-semibold text-[#0A0A0A]">{totalLabel}</td>
          <td className="w-[130px] px-2 py-1.5 text-right font-semibold tabular-nums text-[#0A0A0A]">{money(total, blank)}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function PlanSheet({ doc, print = false }: { readonly doc: PlanDoc; readonly print?: boolean }) {
  const numbers = calculatePlan(doc);
  const verdict = planVerdict(numbers);
  const noForecast = !numbers.hasForecast;
  const rate = planAmount(doc.hourlyRate);
  const fee = planAmount(doc.serviceCallFee);
  const ticket = planAmount(doc.avgTicket);
  const direct = planAmount(doc.directCostPercent);
  const noMoney = numbers.moneyNeeded === 0;

  const forecastRows: readonly { readonly label: string; readonly pick: (index: number) => number; readonly total: number; readonly strong?: boolean; readonly plain?: boolean }[] = [
    { label: "Jobs a month", pick: (index) => numbers.quarters[index].jobsPerMonth, total: numbers.quarters.reduce((sum, quarter) => sum + quarter.jobsPerMonth * 3, 0), plain: true },
    { label: "Sales", pick: (index) => numbers.quarters[index].sales, total: numbers.yearSales },
    { label: "Parts, materials and job labor", pick: (index) => numbers.quarters[index].directCosts, total: numbers.yearDirectCosts },
    { label: "Left after job costs", pick: (index) => numbers.quarters[index].grossProfit, total: numbers.yearGrossProfit },
    { label: "Monthly costs and owner pay", pick: (index) => numbers.quarters[index].fixedCosts, total: numbers.yearFixedCosts },
    { label: "Profit or loss", pick: (index) => numbers.quarters[index].profit, total: numbers.yearProfit, strong: true },
  ];

  return (
    <article className={`w-[816px] bg-white text-[12px] leading-snug text-stone-800 ${print ? "" : "px-12 py-10"}`}>
      <header className="border-b-2 border-[#C2A05A] pb-3">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#77591B]">Business plan</p>
        {doc.company.trim() ? (
          <h2 className="mt-0.5 break-words text-[26px] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{doc.company}</h2>
        ) : (
          <span className="mt-1 block h-[30px] border-b border-stone-400" />
        )}
        <div className="mt-3 grid grid-cols-4 gap-x-5">
          <Fact label="Owner" value={doc.owner} />
          <Fact label="Location" value={doc.cityState} />
          <Fact label="Phone" value={doc.phone} />
          <Fact label="Date" value={doc.date ? planDateLabel(doc.date) : ""} />
        </div>
      </header>

      <Section n={1} title="Summary">
        <Prose value={doc.summary} lines={5} />
      </Section>

      <Section n={2} title="The company">
        <div className="grid grid-cols-2 gap-x-6">
          <Fact label="Business structure" value={doc.structure} />
          <Fact label="Licenses and certifications" value={doc.license} />
        </div>
        <Prose label="Who does the work" value={doc.team} lines={3} />
      </Section>

      <Section n={3} title="Customers and the market">
        <Prose label="Who we serve" value={doc.customers} lines={3} />
        <Prose label="The competition" value={doc.competition} lines={3} />
        <Prose label="Why customers will choose us" value={doc.different} lines={3} />
      </Section>

      <Section n={4} title="Services and pricing">
        <div className="grid grid-cols-[1.4fr_1fr] gap-x-7">
          <Bullets label="Services" value={doc.services} lines={5} />
          <div>
            <div className="grid grid-cols-2 gap-x-4">
              <Fact label="Hourly labor rate" value={rate !== null && rate > 0 ? planUsd(rate) : ""} />
              <Fact label="Service call fee" value={fee !== null && fee > 0 ? planUsd(fee) : ""} />
            </div>
            <Prose label="How jobs are priced" value={doc.pricingNotes} lines={3} />
          </div>
        </div>
      </Section>

      <Section n={5} title="Marketing and sales">
        <Bullets value={doc.marketing} lines={5} />
      </Section>

      <Section n={6} title="Goals">
        <Bullets value={doc.goals} lines={4} />
      </Section>

      <Section n={7} title="Start-up costs">
        <CostTable rows={doc.startup} totalLabel="Total to open the doors" total={numbers.startupTotal} />
      </Section>

      <Section n={8} title="Monthly costs and break-even">
        <CostTable
          rows={doc.overhead}
          totalLabel="Total a month before any job is done"
          total={numbers.fixedMonthly}
          extra={[{ label: "Owner pay", value: numbers.ownerPay }]}
        />
        <div className="mt-3 grid grid-cols-4 gap-x-5">
          <Fact label="Average job" value={ticket !== null && ticket > 0 ? planUsd(ticket) : ""} />
          <Fact label="Job costs, share of sales" value={direct !== null ? `${direct}%` : ""} />
          <Fact label="Break-even sales a month" value={numbers.breakEvenSales !== null ? planUsd(numbers.breakEvenSales) : ""} />
          <Fact label="Break-even jobs a month" value={numbers.breakEvenJobs !== null ? String(numbers.breakEvenJobs) : ""} />
        </div>
      </Section>

      <Section n={9} title="First-year forecast">
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr className={`bg-stone-100 text-left ${exact}`}>
              <th className="px-2 py-1.5 font-semibold text-stone-700"> </th>
              {PLAN_QUARTERS.map((quarter) => (
                <th key={quarter} className="px-2 py-1.5 text-right font-semibold text-stone-700">
                  {quarter}
                </th>
              ))}
              <th className="px-2 py-1.5 text-right font-semibold text-stone-900">Year</th>
            </tr>
          </thead>
          <tbody>
            {forecastRows.map((row) => (
              <tr key={row.label} className={row.strong ? `bg-[#fbf6e9] ${exact}` : "border-b border-stone-200"}>
                <td className={`px-2 py-1.5 ${row.strong ? "font-semibold text-[#0A0A0A]" : "text-stone-800"}`}>{row.label}</td>
                {PLAN_QUARTERS.map((quarter, index) => (
                  <td key={quarter} className={`px-2 py-1.5 text-right tabular-nums ${row.strong ? "font-semibold text-[#0A0A0A]" : "text-stone-900"}`}>
                    {noForecast ? "" : row.plain ? row.pick(index).toLocaleString("en-US") : planUsd(row.pick(index))}
                  </td>
                ))}
                <td className={`px-2 py-1.5 text-right tabular-nums ${row.strong ? "font-semibold text-[#0A0A0A]" : "font-medium text-stone-900"}`}>
                  {noForecast ? "" : row.plain ? row.total.toLocaleString("en-US") : planUsd(row.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {verdict ? <p className="mt-2 text-[12px] leading-relaxed text-stone-800">{verdict}</p> : null}
        <p className="mt-1.5 text-[10.5px] leading-snug text-stone-500">
          A forecast is an estimate from the owner&apos;s own assumptions, not a promise. Profit is shown after owner pay and before income tax and loan payments.
        </p>
      </Section>

      <Section n={10} title="Money needed">
        <table className="w-full border-collapse text-[12px]">
          <tbody>
            {[
              { label: "Start-up costs", value: numbers.startupTotal },
              { label: "Operating shortfall until the business covers its costs", value: numbers.shortfall },
              { label: `Cushion: ${numbers.cushionMonths || "__"} month${numbers.cushionMonths === 1 ? "" : "s"} of monthly costs`, value: numbers.cushion },
            ].map((line) => (
              <tr key={line.label} className="border-b border-stone-200">
                <td className="py-1 pr-3 text-stone-800">{line.label}</td>
                <td className="w-[130px] py-1 text-right tabular-nums text-stone-900">{noMoney ? "" : planUsd(line.value)}</td>
              </tr>
            ))}
            <tr className="border-b border-stone-200">
              <td className="py-1 pr-3 font-semibold text-[#0A0A0A]">Total money needed</td>
              <td className="w-[130px] py-1 text-right font-semibold tabular-nums text-[#0A0A0A]">{money(numbers.moneyNeeded, noMoney)}</td>
            </tr>
            <tr className="border-b border-stone-200">
              <td className="py-1 pr-3 text-stone-800">Cash the owner is putting in</td>
              <td className="w-[130px] py-1 text-right tabular-nums text-stone-900">{noMoney || numbers.cashOnHand === 0 ? "" : planUsd(numbers.cashOnHand)}</td>
            </tr>
            <tr className={`bg-[#fbf6e9] ${exact}`}>
              <td className="px-2 py-1.5 font-semibold text-[#0A0A0A]">Amount to borrow or raise</td>
              <td className="w-[130px] px-2 py-1.5 text-right font-semibold tabular-nums text-[#0A0A0A]">{money(numbers.toBorrow, noMoney)}</td>
            </tr>
          </tbody>
        </table>
      </Section>

    </article>
  );
}
