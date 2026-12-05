"use client";

import Link from "next/link";
import { calculatorPath } from "@/shared/lib/resources/catalog";
import { useCarried } from "@/shared/components/resources/calc/carry";
import {
  AnalysisCard,
  AnalysisGrid,
  CalculatorTool,
  CarryBanner,
  EmptyAnalysis,
  InputGroup,
  NoResult,
  NumField,
  Panel,
  ResultHero,
  ResultReading,
  ResultTile,
  ResultTiles,
  WhatIfTable,
  YourMath,
  hours,
  money,
  pct,
} from "@/shared/components/resources/calc/CalculatorTool";
import { CHART, HBars, SplitBar } from "@/shared/components/resources/calc/charts";
import { cash, recapOf, typed, type CalcGuideSpec, type GuideCarryField } from "@/shared/components/resources/calc/CalcGuide";
import { num, useCalculatorTool, type CalcPreset } from "@/shared/components/resources/calc/useCalculatorTool";
import {
  CALLBACK_COST_DEFAULTS as D,
  calculateCallbackCost,
  type CallbackCostInput,
  type CallbackCostResult,
} from "@/shared/lib/resources/callback-cost";

const KEYS = ["callbacksPerMonth", "jobsPerMonth", "hoursPerCallback", "costPerBillableHour", "partsPerCallback", "billableRate"] as const;
type K = (typeof KEYS)[number];

const EXAMPLE: Record<K, string> = {
  callbacksPerMonth: String(D.callbacksPerMonth),
  jobsPerMonth: String(D.jobsPerMonth),
  hoursPerCallback: String(D.hoursPerCallback),
  costPerBillableHour: String(D.costPerBillableHour),
  partsPerCallback: String(D.partsPerCallback),
  billableRate: String(D.billableRate),
};

const PRESETS: readonly CalcPreset<K>[] = [
  { id: "example", label: "Worked example", text: "6 callbacks in 120 jobs, 1.5 hours each. The numbers in the guide below.", values: EXAMPLE },
  {
    id: "rough",
    label: "A rough summer month",
    text: "14 callbacks in 160 jobs. Made-up numbers.",
    values: { ...EXAMPLE, callbacksPerMonth: "14", jobsPerMonth: "160", hoursPerCallback: "1.75", partsPerCallback: "35" },
  },
  {
    id: "blank",
    label: "Start blank",
    text: "Empty fields for last month's real numbers.",
    values: { callbacksPerMonth: "", jobsPerMonth: "", hoursPerCallback: "", costPerBillableHour: "", partsPerCallback: "", billableRate: "" },
  },
];

function toInput(v: Record<K, string>): CallbackCostInput {
  return {
    callbacksPerMonth: num(v.callbacksPerMonth),
    jobsPerMonth: num(v.jobsPerMonth),
    hoursPerCallback: num(v.hoursPerCallback),
    costPerBillableHour: num(v.costPerBillableHour),
    partsPerCallback: num(v.partsPerCallback),
    billableRate: num(v.billableRate),
  };
}

export function CallbackCostTool() {
  const tool = useCalculatorTool<K>({ slug: "callback-cost", keys: KEYS, presets: PRESETS });
  const carried = useCarried();
  const input = toInput(tool.values);
  const r = calculateCallbackCost(input);
  const result = r && input.callbacksPerMonth > 0 ? r : null;
  const tooMany = r === null;


  // Each field once: the full calculator and the guided questions draw the same element.
  const f = {
    callbacksPerMonth: (
      <NumField
        tool={tool}
        k="callbacksPerMonth"
        label="Callbacks"
        suffix="callbacks"
        invalid={tooMany}
        hint="Unpaid return trips to finished jobs."
        find="In your job software, count last month's jobs that went back to a job you'd already finished and billed $0: recalls, warranty or callback jobs. If you don't tag them, ask your dispatcher; they usually know."
    />
    ),
    jobsPerMonth: <NumField tool={tool} k="jobsPerMonth" label="Jobs completed" suffix="jobs" invalid={tooMany} hint="All jobs in the same month, for the callback rate." find="Your job software's list of finished jobs for the same month, or the number of invoices you sent." />,
    hoursPerCallback: <NumField tool={tool} k="hoursPerCallback" label="Hours per callback" suffix="hrs" hint="Time on site plus the drive to it." find="The timesheets for a few recent callbacks: from leaving the previous job to finishing the callback. Use the average." />,
    partsPerCallback: (
      <NumField
        tool={tool}
        k="partsPerCallback"
        label="Parts given away per callback"
        prefix="$"
        hint="At your cost, on a typical callback. Add fuel for the trip if you want it counted."
        find="Supply house prices for the parts used on recent callbacks, at what you paid. Add about what a trip costs in fuel if you want the truck counted too."
    />
    ),
    costPerBillableHour: (
      <NumField
        tool={tool}
        k="costPerBillableHour"
        label="Cost per billable hour"
        prefix="$"
        suffix="/hr"
        invalid={input.costPerBillableHour <= 0}
        hint="Wage, burden, unbilled time and overhead for one hour: your break-even rate."
        find={
          <>
            The &ldquo;Break-even rate&rdquo; from the{" "}
            <Link href={calculatorPath("labor-rate")} className="font-semibold text-[#77591B] underline underline-offset-2">
              labor rate calculator
            </Link>
            . Work it out there once; after that, the bar at the top of this calculator offers to fill it in.
          </>
        }
    />
    ),
    billableRate: <NumField tool={tool} k="billableRate" label="Your billable rate" prefix="$" suffix="/hr" hint="What an hour bills on paying work." find="The hourly labor rate in your price book, or the result of the labor rate calculator." />,
  };

  // The result and what it means: the top of the results panel, and the guided answer.
  const head = result ? (
    <>
      <ResultHero
        label="Callbacks cost"
        value={money(result.costPerMonth)}
        unit="a month"
        note={
          <>
            <span className="font-semibold text-[#e8d9ac]">{money(result.costPerYear, 0)}</span> a year at this pace.
          </>
        }
      />
      <ResultReading tone="watch" title={`Each callback costs you about ${money(result.costPerCallback, 0)}, and ${money(result.costPerYear, 0)} a year at this pace.`}>
        <p>
          That counts the technician&apos;s time at cost and the parts. In a busy month, when those {hours(result.hoursLostPerMonth)} could have been paying work, the loss is
          closer to {money((result.revenueNotBilledPerMonth + input.callbacksPerMonth * input.partsPerCallback) * 12, 0)} a year.
        </p>
        <p>Cutting callbacks in half saves about {money(result.costPerYear / 2, 0)} a year. A short checklist before a technician leaves a job is the usual place to start.</p>
      </ResultReading>
      <Panel title="What a month of callbacks uses up">
        <SplitBar
          ariaLabel="Monthly callback cost split into technician time and parts"
          format={(n) => money(n)}
          slices={[
            { key: "time", label: "Technician time, at cost", value: result.hoursLostPerMonth * input.costPerBillableHour, color: CHART.ink },
            { key: "parts", label: "Parts given away", value: input.callbacksPerMonth * input.partsPerCallback, color: CHART.brass },
          ]}
        />
      </Panel>
    </>
  ) : null;

  // The labor tools' saved numbers that fit a field here: offered in the banner and on the matching question.
  const carryFields: readonly GuideCarryField<K>[] = [
    { key: "costPerBillableHour", from: "costPerBilledHour", label: "Cost per billed hour", format: (n) => money(n) },
    { key: "billableRate", from: "billedRate", label: "Labor rate", format: (n) => `${money(n, 0)}/hr` },
  ];

  const gv = tool.values;
  const guide: CalcGuideSpec<K> = {
    headline: "What are free callbacks costing you?",
    get: ["What callbacks cost a month and a year", "Your callback rate", "The paying hours they take away"],
    answer: head,
    problem: tooMany ? "Callbacks can't be more than the jobs completed in the same month." : "Type last month's callbacks to see what they cost.",
    carry: { carried, fields: carryFields },
    questions: [
      {
        label: "Last month",
        title: "How many free return trips did you make last month, and how many jobs did you finish?",
        help: "A callback is a trip back to a finished job that nobody paid for.",
        keys: ["callbacksPerMonth", "jobsPerMonth"],
        optionalKeys: ["jobsPerMonth"],
        body: (
          <>
            {f.callbacksPerMonth}
            {f.jobsPerMonth}
          </>
        ),
        check: () => (input.callbacksPerMonth <= 0 ? "Type at least one callback." : tooMany ? "Callbacks can't be more than the jobs completed." : null),
        recap: () => recapOf(typed(gv.callbacksPerMonth) && `${gv.callbacksPerMonth} callbacks`, typed(gv.jobsPerMonth) && `${gv.jobsPerMonth} jobs finished`),
      },
      {
        label: "Each callback",
        title: "What does one callback take: hours, and parts you give away?",
        keys: ["hoursPerCallback", "partsPerCallback"],
        optionalKeys: ["partsPerCallback"],
        body: (
          <>
            {f.hoursPerCallback}
            {f.partsPerCallback}
          </>
        ),
        recap: () => recapOf(typed(gv.hoursPerCallback) && `${gv.hoursPerCallback} hours each`, input.partsPerCallback > 0 && `${cash(input.partsPerCallback)} of parts each`),
      },
      {
        label: "Your hourly numbers",
        title: "What does a technician's hour cost you, and what does it bill for?",
        help: "The cost is your break-even rate, not the wage.",
        keys: ["costPerBillableHour", "billableRate"],
        optionalKeys: ["billableRate"],
        body: (
          <>
            {f.costPerBillableHour}
            {f.billableRate}
          </>
        ),
        recap: () => recapOf(typed(gv.costPerBillableHour) && `An hour costs you ${cash(input.costPerBillableHour)}`, typed(gv.billableRate) && `bills at ${money(input.billableRate, 0)}`),
      },
    ],
  };

  return (
    <CalculatorTool
      name="Callback Cost Calculator"
      tool={tool}
      guide={guide}
      printTitle="What callbacks cost"
      mobile={{
        label: "Callbacks cost",
        value: result ? `${money(result.costPerMonth, 0)}/mo` : "Check inputs",
        note: result ? `${money(result.costPerYear, 0)}/yr` : undefined,
      }}
      printInputs={[
        { label: "Callbacks per month", value: String(input.callbacksPerMonth) },
        { label: "Jobs completed per month", value: String(input.jobsPerMonth) },
        { label: "Hours per callback, drive included", value: hours(input.hoursPerCallback) },
        { label: "Cost per billable hour", value: money(input.costPerBillableHour) },
        { label: "Parts per callback, at cost", value: money(input.partsPerCallback) },
        { label: "Billable hourly rate", value: money(input.billableRate) },
      ]}
      carry={
        <CarryBanner
          tool={tool}
          carried={carried}
          fields={carryFields}
          emptyText="A callback hour costs what any billed hour costs you. The Labor Cost Workspace works out that number and hands it to this calculator."
        />
      }
      inputs={
        <>
          <InputGroup title="Last month" text="Count return trips to a finished job that nobody paid for, and every job completed in the same month.">
            {f.callbacksPerMonth}
            {f.jobsPerMonth}
            {f.hoursPerCallback}
            {f.partsPerCallback}
          </InputGroup>
          <InputGroup title="Your hourly numbers">
            {f.costPerBillableHour}
            {f.billableRate}
          </InputGroup>
        </>
      }
      results={
        result ? (
          <>
            {head}
            <ResultTiles>
              <ResultTile label="Callback rate" value={pct(result.callbackRate)} note={result.callbackRate === null ? "enter jobs completed" : "of jobs completed"} strong />
              <ResultTile label="Cost per callback" value={money(result.costPerCallback)} note="time plus parts" />
              <ResultTile label="Hours lost" value={hours(result.hoursLostPerMonth)} note="per month" />
              <ResultTile label="Those hours would bill" value={money(result.revenueNotBilledPerMonth, 0)} note="a month, on paying work" />
              <ResultTile
                label="On a full board"
                value={money(result.revenueNotBilledPerMonth + input.callbacksPerMonth * input.partsPerCallback, 0)}
                note="a month: lost billing plus parts, when the hours could have gone to paying work"
              />
              <ResultTile label="Callbacks a year" value={String(Math.round(input.callbacksPerMonth * 12))} note={`${hours(result.hoursLostPerMonth * 12)} of technician time`} />
            </ResultTiles>
          </>
        ) : !tooMany && tool.values.callbacksPerMonth.trim() === "0" ? (
          <ResultReading tone="good" title="No callbacks last month: nothing lost to return trips.">
            <p>Try a busier month too. Callbacks usually rise with the workload.</p>
          </ResultReading>
        ) : tooMany ? (
          <NoResult title="Check the two counts" text="Callbacks cannot be more than the jobs completed in the same month. Check that both numbers are for the same month." />
        ) : (
          <NoResult text="Enter last month's callbacks to see what they cost." />
        )
      }
      analysis={<Analysis input={input} result={result} />}
    />
  );
}

function Analysis({ input, result }: { readonly input: CallbackCostInput; readonly result: CallbackCostResult | null }) {
  if (!result) {
    return (
      <AnalysisGrid>
        <AnalysisCard title="What cutting callbacks is worth">
          <EmptyAnalysis />
        </AnalysisCard>
        <AnalysisCard title="Callback rate against cost">
          <EmptyAnalysis />
        </AnalysisCard>
      </AnalysisGrid>
    );
  }

  const cuts = [
    { key: "now", label: "Now", share: 1 },
    { key: "quarter", label: "A quarter fewer", share: 0.75 },
    { key: "half", label: "Half as many", share: 0.5 },
    { key: "most", label: "Three quarters fewer", share: 0.25 },
  ];
  const rates = input.jobsPerMonth > 0 ? Array.from(new Set([0.01, 0.02, 0.03, 0.05, 0.08, result.callbackRate ?? 0])).filter((x) => x > 0).sort((a, b) => a - b) : [];
  const yearHours = result.hoursLostPerMonth * 12;

  return (
    <AnalysisGrid>
      <AnalysisCard
        title="What cutting callbacks is worth"
        text={`A year of callbacks at your pace, and what fewer would save. ${hours(yearHours)} a year is about ${(yearHours / 40).toFixed(1)} forty-hour weeks of a technician's time.`}
      >
        <HBars
          ariaLabel="Yearly callback cost now and with fewer callbacks"
          rows={cuts.map((cut) => {
            const cost = result.costPerYear * cut.share;
            return {
              key: cut.key,
              label: `${cut.label} · ${(input.callbacksPerMonth * cut.share).toLocaleString("en-US", { maximumFractionDigits: 1 })}/mo`,
              value: cost,
              display: `${money(cost, 0)}/yr`,
              sub: cut.share < 1 ? `saves ${money(result.costPerYear - cost, 0)}` : undefined,
              highlight: cut.share === 1,
              color: cut.share === 1 ? CHART.ink : CHART.light,
            };
          })}
        />
      </AnalysisCard>

      <AnalysisCard title="Callback rate against cost" text={input.jobsPerMonth > 0 ? `At ${input.jobsPerMonth.toLocaleString("en-US")} jobs a month, with your hours, parts and cost per hour.` : "Enter jobs completed to compare callback rates."}>
        {rates.length > 0 ? (
          <WhatIfTable
            caption="Monthly and yearly callback cost at different callback rates"
            corner="Callback rate"
            minWidth={400}
            columns={[
              { key: "n", label: "Callbacks / mo" },
              { key: "m", label: "Cost / mo" },
              { key: "y", label: "Cost / yr" },
            ]}
            rows={rates.map((rate) => {
              const callbacks = rate * input.jobsPerMonth;
              const res = calculateCallbackCost({ ...input, callbacksPerMonth: callbacks });
              return {
                key: String(rate),
                current: Math.abs(rate - (result.callbackRate ?? -1)) < 1e-9,
                label: pct(rate),
                cells: [
                  { text: callbacks.toLocaleString("en-US", { maximumFractionDigits: 1 }) },
                  { text: res ? money(res.costPerMonth, 0) : "–" },
                  { text: res ? money(res.costPerYear, 0) : "–" },
                ],
              };
            })}
          />
        ) : (
          <EmptyAnalysis text="No jobs entered." />
        )}
      </AnalysisCard>

      <AnalysisCard wide title="The formula, with your numbers">
        <YourMath
          note="The cost and the revenue those hours would have billed are shown side by side, not added. The second only applies if paying work was waiting for those hours."
          rows={[
            { label: "Callback rate", working: `${input.callbacksPerMonth} ÷ ${input.jobsPerMonth}`, value: pct(result.callbackRate) },
            { label: "Cost per callback", working: `${hours(input.hoursPerCallback)} × ${money(input.costPerBillableHour)} + ${money(input.partsPerCallback)}`, value: money(result.costPerCallback) },
            { label: "Cost per month", working: `${input.callbacksPerMonth} × ${money(result.costPerCallback)}`, value: money(result.costPerMonth), strong: true },
            { label: "Cost per year", working: `${money(result.costPerMonth)} × 12`, value: money(result.costPerYear), strong: true },
            { label: "Hours lost per month", working: `${input.callbacksPerMonth} × ${hours(input.hoursPerCallback)}`, value: hours(result.hoursLostPerMonth) },
            { label: "Revenue those hours would bill", working: `${hours(result.hoursLostPerMonth)} × ${money(input.billableRate)}`, value: money(result.revenueNotBilledPerMonth) },
          ]}
        />
      </AnalysisCard>
    </AnalysisGrid>
  );
}
