"use client";

import Link from "next/link";
import { calculatorPath } from "@/shared/lib/resources/catalog";
import {
  AnalysisCard,
  AnalysisGrid,
  CalculatorTool,
  EmptyAnalysis,
  InputGroup,
  NoResult,
  NumField,
  ResultHero,
  ResultReading,
  ResultTile,
  ResultTiles,
  WhatIfTable,
  YourMath,
  money,
  pct,
} from "@/shared/components/resources/calc/CalculatorTool";
import { CHART, SplitBar } from "@/shared/components/resources/calc/charts";
import { recapOf, typed, type CalcGuideSpec } from "@/shared/components/resources/calc/CalcGuide";
import { num, useCalculatorTool, type CalcPreset } from "@/shared/components/resources/calc/useCalculatorTool";
import {
  MARKUP_CHART,
  MARKUP_MARGIN_DEFAULTS as D,
  calculateMarkupMargin,
  marginFromMarkup,
  type MarkupMarginInput,
  type MarkupMarginResult,
} from "@/shared/lib/resources/markup-margin";

/**
 * The markup and margin calculator at /resources/calculators/markup-margin.
 *
 * One job's cost and the markup added to it give the price and the margin
 * that markup really keeps. A target margin gives the price and the markup
 * that reach it, and the difference per job and per year. The chart under it
 * converts the common markups, so the page also works as a lookup table.
 */

const KEYS = ["jobCost", "markupPercent", "targetMarginPercent", "jobsPerYear"] as const;
type K = (typeof KEYS)[number];

const EXAMPLE: Record<K, string> = {
  jobCost: String(D.jobCost),
  markupPercent: String(D.markupPercent),
  targetMarginPercent: String(D.targetMarginPercent),
  jobsPerYear: String(D.jobsPerYear),
};

const PRESETS: readonly CalcPreset<K>[] = [
  { id: "example", label: "Worked example", text: "A $4,000 replacement job marked up 50%, by an owner who wants to keep 50%. The numbers in the guide below.", values: EXAMPLE },
  {
    id: "repair",
    label: "A repair part",
    text: "A $60 part doubled, against a 60% target. Made-up numbers.",
    values: { jobCost: "60", markupPercent: "100", targetMarginPercent: "60", jobsPerYear: "" },
  },
  { id: "blank", label: "Start blank", text: "Empty fields for your own job.", values: { jobCost: "", markupPercent: "", targetMarginPercent: "", jobsPerYear: "" } },
];

function toInput(v: Record<K, string>): MarkupMarginInput {
  return {
    jobCost: num(v.jobCost),
    markupPercent: num(v.markupPercent),
    targetMarginPercent: num(v.targetMarginPercent),
    jobsPerYear: num(v.jobsPerYear),
  };
}

const link = "font-semibold text-[#77591B] underline underline-offset-2";

export function MarkupMarginCalculator() {
  const tool = useCalculatorTool<K>({ slug: "markup-margin", keys: KEYS, presets: PRESETS });
  const input = toInput(tool.values);
  const result = calculateMarkupMargin(input);
  const targetBad = input.targetMarginPercent >= 100;
  const markupBad = input.markupPercent < 0;

  // Each field once: the full calculator and the guided questions draw the same element.
  const f = {
    jobCost: (
      <NumField
        tool={tool}
        k="jobCost"
        label="What the job costs you"
        prefix="$"
        hint="Equipment, materials, labor, permits. Not overhead."
        find={
          <>
            Add the supplier invoice for the equipment and materials, the permit, any subcontractor, and the labor: the hours times what an hour costs you. The{" "}
            <Link href={calculatorPath("job-profitability")} className={link}>
              job profitability calculator
            </Link>{" "}
            adds these up for one job. For a single part, type the part&apos;s cost.
          </>
        }
      />
    ),
    markupPercent: (
      <NumField
        tool={tool}
        k="markupPercent"
        label="The markup you add"
        suffix="%"
        invalid={markupBad}
        hint="What you add on top of cost today. Doubling it is 100%."
        find="Take a recent job: price minus cost, divided by cost. A $4,000 job sold for $6,000 is $2,000 ÷ $4,000 = 50%. If you multiply cost by a number, subtract 1: cost × 1.5 is a 50% markup."
      />
    ),
    targetMarginPercent: (
      <NumField
        tool={tool}
        k="targetMarginPercent"
        label="The margin you want to keep"
        suffix="%"
        invalid={targetBad}
        hint="The share of the price left after the job's own costs."
        find="Your overhead as a share of sales, plus the profit you want. If the office, trucks and owner's pay take 35% of sales and you want 15% profit, the jobs have to keep 50%. Last year's Profit and Loss shows the first number."
      />
    ),
    jobsPerYear: (
      <NumField
        tool={tool}
        k="jobsPerYear"
        label="Jobs like this a year"
        suffix="jobs"
        hint="Optional. Shows what the difference adds up to."
        find="Count last year's jobs of this kind in your invoices: replacements, for example."
      />
    ),
  };

  const head = result ? (
    <>
      <ResultHero
        label={`A ${pct(input.markupPercent / 100)} markup keeps`}
        value={pct(result.marginAtMarkup)}
        unit="margin"
        note={
          <>
            Price <span className="font-semibold text-[#e8d9ac]">{money(result.priceAtMarkup)}</span>, of which {money(result.profitAtMarkup)} is left after the job&apos;s costs.
          </>
        }
      />
      <Reading input={input} result={result} />
    </>
  ) : null;

  const gv = tool.values;
  const guide: CalcGuideSpec<K> = {
    headline: "Is your markup keeping the margin you think it is?",
    get: ["The margin your markup really keeps", "The price and markup that reach the margin you want", "What the difference is worth per job and per year"],
    answer: head,
    problem: markupBad ? "A markup cannot be below 0%." : "Type what the job costs you and the markup you add.",
    questions: [
      {
        label: "The job's cost",
        title: "What does the job cost you?",
        help: "Equipment, materials, labor and permits for one job. Leave overhead out.",
        keys: ["jobCost"],
        body: f.jobCost,
        forNow: { label: `Use ${money(D.jobCost, 0)} for now`, values: { jobCost: tool.example.jobCost }, note: "That is the worked example: one replacement job." },
        recap: () => recapOf(typed(gv.jobCost) && `The job costs ${money(input.jobCost, 0)}`),
      },
      {
        label: "Your markup",
        title: "What markup do you add to that cost today?",
        keys: ["markupPercent"],
        body: f.markupPercent,
        check: () => (markupBad ? "A markup cannot be below 0%." : null),
        recap: () => recapOf(typed(gv.markupPercent) && `${gv.markupPercent}% markup`),
      },
      {
        label: "The margin you want",
        title: "What share of the price do you want to keep?",
        help: "This adds the price and the markup that get you there.",
        optional: true,
        keys: ["targetMarginPercent", "jobsPerYear"],
        optionalKeys: ["targetMarginPercent", "jobsPerYear"],
        body: (
          <>
            {f.targetMarginPercent}
            {f.jobsPerYear}
          </>
        ),
        check: () => (targetBad ? "A margin has to be below 100%: at 100% the job would cost nothing." : null),
        recap: () => recapOf(typed(gv.targetMarginPercent) && `${gv.targetMarginPercent}% margin wanted`, typed(gv.jobsPerYear) && `${gv.jobsPerYear} jobs a year`),
      },
    ],
  };

  const t = result?.target ?? null;

  return (
    <CalculatorTool
      name="Markup and Margin Calculator"
      tool={tool}
      guide={guide}
      printTitle="Markup and margin on one job"
      mobile={{
        label: `${pct(input.markupPercent / 100)} markup keeps`,
        value: result ? `${pct(result.marginAtMarkup)} margin` : "Check inputs",
        note: result ? `Price ${money(result.priceAtMarkup, 0)}` : undefined,
      }}
      printInputs={[
        { label: "What the job costs you", value: money(input.jobCost) },
        { label: "Markup you add", value: `${input.markupPercent}%` },
        { label: "Margin you want to keep", value: `${input.targetMarginPercent}%` },
        { label: "Jobs like this a year", value: String(input.jobsPerYear) },
      ]}
      inputs={
        <>
          <InputGroup title="The job" text="One job, or one part. Cost is what it costs you directly, before overhead.">
            {f.jobCost}
            {f.markupPercent}
          </InputGroup>
          <InputGroup title="What you want to keep" text="Optional. Gives the price and the markup that reach your margin.">
            {f.targetMarginPercent}
            {f.jobsPerYear}
          </InputGroup>
        </>
      }
      results={
        result ? (
          <>
            {head}
            <ResultTiles>
              <ResultTile label="Your price today" value={money(result.priceAtMarkup)} note={`cost + ${pct(input.markupPercent / 100)}`} strong />
              <ResultTile label="Left after job costs" value={money(result.profitAtMarkup)} note="gross profit, before overhead" />
              <ResultTile label="Price for your margin" value={t ? money(t.price) : "–"} note={t ? `keeps ${pct(input.targetMarginPercent / 100)}` : targetBad ? "margin has to be under 100%" : "enter the margin you want"} strong={!!t} />
              <ResultTile label="Markup that gets there" value={t ? pct(t.markup) : "–"} note={t ? `cost × ${(1 + t.markup).toFixed(2)}` : "–"} />
              <ResultTile
                label="Difference per job"
                value={t ? money(Math.abs(t.gapPerJob)) : "–"}
                note={t ? (t.gapPerJob > 0.005 ? "under the price you need" : t.gapPerJob < -0.005 ? "over the price you need" : "right on it") : "–"}
                tone={t ? (t.gapPerJob > 0.005 ? "negative" : "positive") : "neutral"}
              />
              <ResultTile
                label="Difference per year"
                value={t && t.gapPerYear !== null ? money(Math.abs(t.gapPerYear), 0) : "–"}
                note={t && t.gapPerYear !== null ? `over ${input.jobsPerYear} jobs` : "enter jobs a year"}
                tone={t && t.gapPerYear !== null ? (t.gapPerJob > 0.005 ? "negative" : "positive") : "neutral"}
              />
            </ResultTiles>
          </>
        ) : markupBad ? (
          <NoResult title="Check the markup" text="A markup cannot be below 0%." />
        ) : (
          <NoResult text="Enter what the job costs you and the markup you add." />
        )
      }
      analysis={<Analysis input={input} result={result} />}
    />
  );
}

/** "What this means": the gap between the markup and the margin, in the owner's terms. */
function Reading({ input, result }: { readonly input: MarkupMarginInput; readonly result: MarkupMarginResult }) {
  const t = result.target;
  const markup = pct(input.markupPercent / 100);
  const kept = pct(result.marginAtMarkup);

  if (!t) {
    return (
      <ResultReading tone="watch" title={`Adding ${markup} to cost keeps ${kept} of the price, not ${markup}.`}>
        <p>Markup is measured against your cost. Margin is measured against the price, which is larger, so the margin is always the smaller number.</p>
        <p>Enter the margin you want to keep to see the price and the markup that reach it.</p>
      </ResultReading>
    );
  }

  const want = pct(input.targetMarginPercent / 100);
  if (t.gapPerJob > 0.005) {
    return (
      <ResultReading tone="bad" title={`You want to keep ${want}. This markup keeps ${kept}.`}>
        <p>
          To keep {want}, the price has to be {money(t.price)}, which is a {pct(t.markup)} markup (cost × {(1 + t.markup).toFixed(2)}). Today&apos;s price is {money(t.gapPerJob)} under that.
        </p>
        {t.gapPerYear !== null ? (
          <p>
            Over {input.jobsPerYear} jobs a year that is {money(t.gapPerYear, 0)} that was meant to cover overhead and profit and is not being charged.
          </p>
        ) : null}
        <p>
          The margin here is before overhead. Whether {want} is enough depends on what the office, the trucks and your own pay take: the{" "}
          <Link href={calculatorPath("break-even")} className={link}>
            break-even calculator
          </Link>{" "}
          shows that.
        </p>
      </ResultReading>
    );
  }
  return (
    <ResultReading tone="good" title={`This markup keeps ${kept}, which meets your ${want} target.`}>
      <p>
        The price that keeps exactly {want} is {money(t.price)} (a {pct(t.markup)} markup). {t.gapPerJob < -0.005 ? `Today's price is ${money(-t.gapPerJob)} above it.` : "Today's price is right on it."}
      </p>
      <p>The margin here is before overhead: it still has to pay for the office, the trucks and the owner before any of it is profit.</p>
    </ResultReading>
  );
}

function Analysis({ input, result }: { readonly input: MarkupMarginInput; readonly result: MarkupMarginResult | null }) {
  if (!result) {
    return (
      <AnalysisGrid>
        <AnalysisCard title="Where the price goes">
          <EmptyAnalysis />
        </AnalysisCard>
        <AnalysisCard title="Markup to margin chart">
          <EmptyAnalysis />
        </AnalysisCard>
      </AnalysisGrid>
    );
  }

  const t = result.target;
  const chart = Array.from(new Set([...MARKUP_CHART, input.markupPercent].filter((value) => value >= 0))).sort((a, b) => a - b);

  return (
    <AnalysisGrid>
      <AnalysisCard title="Where the price goes" text={`Of ${money(result.priceAtMarkup)}, the job's own costs take ${pct(1 - result.marginAtMarkup)} and ${pct(result.marginAtMarkup)} is left.`}>
        <SplitBar
          ariaLabel="The price split into the job's cost and what is left"
          format={(value) => money(value, 0)}
          slices={[
            { key: "cost", label: "Job cost", value: input.jobCost, color: CHART.ink },
            { key: "left", label: "Left after job costs", value: result.profitAtMarkup, color: CHART.brass },
          ]}
        />
        {t ? (
          <>
            <p className="mt-4 text-[13px] leading-relaxed text-stone-600">At the price that keeps {pct(input.targetMarginPercent / 100)}:</p>
            <SplitBar
              ariaLabel="The target price split into the job's cost and what is left"
              format={(value) => money(value, 0)}
              slices={[
                { key: "cost", label: "Job cost", value: input.jobCost, color: CHART.ink },
                { key: "left", label: "Left after job costs", value: t.profit, color: CHART.brass },
              ]}
            />
          </>
        ) : null}
      </AnalysisCard>

      <AnalysisCard title="Markup to margin chart" text="What each markup really keeps, on this job's cost. Your markup is highlighted.">
        <WhatIfTable
          caption="The margin and price each markup gives on this job's cost"
          corner="Markup"
          minWidth={360}
          columns={[
            { key: "m", label: "Margin kept" },
            { key: "x", label: "Cost ×" },
            { key: "p", label: "Price" },
          ]}
          rows={chart.map((markup) => ({
            key: String(markup),
            current: markup === input.markupPercent,
            label: `${markup}%`,
            cells: [{ text: pct(marginFromMarkup(markup / 100)), tone: "strong" as const }, { text: (1 + markup / 100).toFixed(2) }, { text: money(input.jobCost * (1 + markup / 100), 0) }],
          }))}
        />
      </AnalysisCard>

      <AnalysisCard wide title="The formula, with your numbers">
        <YourMath
          note="Cost here is the job's direct cost. The margin is a gross margin: overhead and profit both come out of it."
          rows={[
            { label: "Price at your markup", working: `${money(input.jobCost)} × (1 + ${pct(input.markupPercent / 100)})`, value: money(result.priceAtMarkup), strong: true },
            { label: "Left after job costs", working: `${money(result.priceAtMarkup)} − ${money(input.jobCost)}`, value: money(result.profitAtMarkup) },
            { label: "Margin that markup keeps", working: `${money(result.profitAtMarkup)} ÷ ${money(result.priceAtMarkup)}`, value: pct(result.marginAtMarkup), strong: true },
            ...(t
              ? [
                  { label: `Price that keeps ${pct(input.targetMarginPercent / 100)}`, working: `${money(input.jobCost)} ÷ (1 − ${pct(input.targetMarginPercent / 100)})`, value: money(t.price), strong: true },
                  { label: "Markup that gets there", working: `${pct(input.targetMarginPercent / 100)} ÷ (1 − ${pct(input.targetMarginPercent / 100)})`, value: pct(t.markup) },
                  { label: "Difference per job", working: `${money(t.price)} − ${money(result.priceAtMarkup)}`, value: money(t.gapPerJob) },
                  ...(t.gapPerYear !== null ? [{ label: "Difference per year", working: `${money(t.gapPerJob)} × ${input.jobsPerYear}`, value: money(t.gapPerYear) }] : []),
                ]
              : []),
          ]}
        />
      </AnalysisCard>
    </AnalysisGrid>
  );
}
