"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, FilePlus2, Plus, Printer, RotateCcw, Trash2 } from "lucide-react";
import { PlanSheet } from "@/shared/components/resources/plan/PlanSheet";
import { Field, NumberInput, TextArea, TextInput, Toast, ToolButton, focusRing, readStorage, removeStorage, rowId, useToast, writeStorage } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { planBlocks, planFileName } from "@/shared/lib/resources/business-plan-docx";
import {
  PLAN_BLANK,
  PLAN_QUARTERS,
  PLAN_SAMPLE,
  PLAN_STEPS,
  calculatePlan,
  planProgress,
  planStepDone,
  planUsd,
  planVerdict,
  type PlanDoc,
  type PlanRow,
} from "@/shared/lib/resources/business-plan";
import { calculatorPath } from "@/shared/lib/resources/catalog";
import { buildDocx } from "@/shared/lib/resources/ooxml";

/**
 * The business plan builder: seven short steps on the left, the plan itself
 * on the right, and the three numbers a lender asks about always in view.
 * Print it, save it as a PDF, or download a Word file of what was typed.
 *
 * It opens on a made-up sample so a finished plan is visible at once.
 * Everything typed is kept in this browser (localStorage) and is never sent
 * anywhere: the Word file is written here, in the page. The only signals
 * are button presses by name.
 */

const SHEET_WIDTH = 816;
const STORAGE_KEY = "altair-business-plan:draft";
const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function isRows(value: unknown): value is PlanRow[] {
  return Array.isArray(value) && value.length <= 30 && value.every((row) => row && typeof row.id === "string" && typeof row.label === "string" && typeof row.amount === "string");
}

function isDoc(value: unknown): value is PlanDoc {
  if (!value || typeof value !== "object") return false;
  const doc = value as Record<string, unknown>;
  const text = ["company", "owner", "cityState", "phone", "date", "structure", "license", "summary", "customers", "services", "different", "competition", "hourlyRate", "serviceCallFee", "pricingNotes", "marketing", "team", "ownerPay", "avgTicket", "directCostPercent", "cashOnHand", "cushionMonths", "goals"];
  return text.every((key) => typeof doc[key] === "string") && isRows(doc.startup) && isRows(doc.overhead) && Array.isArray(doc.jobs) && doc.jobs.length === 4 && doc.jobs.every((jobs) => typeof jobs === "string");
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function Rows({
  rows,
  onChange,
  addLabel,
  amountSuffix,
}: {
  readonly rows: readonly PlanRow[];
  readonly onChange: (rows: PlanRow[]) => void;
  readonly addLabel: string;
  readonly amountSuffix?: string;
}) {
  const set = (id: string, key: "label" | "amount", value: string) => onChange(rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  return (
    <div>
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_112px_36px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_140px_36px]">
            <TextInput compact value={row.label} onChange={(value) => set(row.id, "label", value)} ariaLabel={`Cost ${index + 1}: what it is`} placeholder="What it is" maxLength={60} />
            <NumberInput compact value={row.amount} onChange={(value) => set(row.id, "amount", value)} ariaLabel={`Cost ${index + 1}: amount`} prefix="$" suffix={amountSuffix} />
            <button
              type="button"
              onClick={() => onChange(rows.filter((other) => other.id !== row.id))}
              aria-label={`Remove ${row.label || `cost ${index + 1}`}`}
              className={`flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      {rows.length < 20 ? (
        <ToolButton size="sm" icon={Plus} className="mt-3" onClick={() => onChange([...rows, { id: rowId("plan"), label: "", amount: "" }])}>
          {addLabel}
        </ToolButton>
      ) : null}
    </div>
  );
}

function Stat({ label, value, hint }: { readonly label: string; readonly value: string; readonly hint: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-stone-200 bg-white px-3.5 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">{label}</p>
      <p className="mt-1 truncate text-[22px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">{value}</p>
      <p className="mt-1.5 text-xs leading-snug text-stone-500">{hint}</p>
    </div>
  );
}

export function PlanBuilder() {
  const [doc, setDoc] = useState<PlanDoc>(PLAN_SAMPLE);
  const [isSample, setIsSample] = useState(true);
  const [step, setStep] = useState(0);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(1056);
  const frameRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  // A draft from an earlier visit replaces the sample.
  useEffect(() => {
    const saved = readStorage(STORAGE_KEY);
    if (!isDoc(saved)) return;
    const frame = window.requestAnimationFrame(() => {
      setDoc(saved);
      setIsSample(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // The sheet is drawn at its true size and scaled to the room it has.
  useEffect(() => {
    const frame = frameRef.current;
    const sheet = sheetRef.current;
    if (!frame || !sheet) return;
    const measure = () => {
      setScale(Math.min(1, frame.clientWidth / SHEET_WIDTH));
      setSheetHeight(sheet.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  const change = (next: PlanDoc) => {
    setDoc(next);
    setIsSample(false);
    writeStorage(STORAGE_KEY, next);
  };
  const set = <K extends keyof PlanDoc>(key: K, value: PlanDoc[K]) => change({ ...doc, [key]: value });
  const setJobs = (index: number, value: string) => {
    const jobs = doc.jobs.map((jobs, i) => (i === index ? value : jobs)) as unknown as PlanDoc["jobs"];
    change({ ...doc, jobs });
  };

  const goTo = (next: number) => {
    setStep(Math.max(0, Math.min(PLAN_STEPS.length - 1, next)));
    formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const startBlank = () => {
    trackEngagement("cta_click", "tool-plan-start-blank", { repeat: true });
    change({ ...PLAN_BLANK, date: today() });
    setStep(0);
    toast.show("Blank plan. Fill in one step at a time.");
  };
  const loadSample = () => {
    trackEngagement("cta_click", "tool-plan-load-sample", { repeat: true });
    removeStorage(STORAGE_KEY);
    setDoc(PLAN_SAMPLE);
    setIsSample(true);
    setStep(0);
    toast.show("The sample is back. Nothing was saved.");
  };
  const print = () => {
    trackEngagement("cta_click", `tool-plan-print-${isSample ? "sample" : "own"}`, { repeat: true });
    window.print();
  };
  const downloadWord = () => {
    trackEngagement("cta_click", `tool-plan-word-${isSample ? "sample" : "own"}`, { repeat: true });
    try {
      const bytes = buildDocx(planBlocks(doc), doc.company.trim() ? `${doc.company} business plan` : "Business plan");
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: DOCX_TYPE }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = planFileName(doc);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.show("Word file downloaded.");
    } catch {
      toast.show("The Word file could not be made. Print or save as PDF instead.");
    }
  };

  const numbers = calculatePlan(doc);
  const verdict = planVerdict(numbers);
  const done = planProgress(doc);
  const current = PLAN_STEPS[step];

  return (
    <div id="plan" className="scroll-mt-28">
      <div className="print:hidden">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Break-even" value={numbers.breakEvenJobs !== null ? `${numbers.breakEvenJobs} jobs a month` : "—"} hint={numbers.breakEvenSales !== null ? `${planUsd(numbers.breakEvenSales)} in sales covers every monthly cost and your pay.` : "Fill in steps 5 and 6 to see it."} />
          <Stat label="First year" value={numbers.hasForecast ? planUsd(numbers.yearProfit) : "—"} hint={numbers.hasForecast ? "Profit or loss after your pay, before income tax and loan payments." : "Fill in step 6 to see it."} />
          <Stat label="Money needed to open" value={numbers.moneyNeeded > 0 ? planUsd(numbers.moneyNeeded) : "—"} hint={numbers.moneyNeeded > 0 ? `${planUsd(numbers.toBorrow)} to borrow or raise after the cash you put in.` : "Fill in steps 4 to 7 to see it."} />
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
          <div ref={formRef} className="min-w-0 scroll-mt-28 space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <ToolButton variant="primary" icon={Printer} onClick={print}>
                Print / save as PDF
              </ToolButton>
              <ToolButton icon={Download} onClick={downloadWord}>
                Word file
              </ToolButton>
              <ToolButton icon={FilePlus2} onClick={startBlank}>
                Start blank
              </ToolButton>
              {isSample ? null : (
                <ToolButton icon={RotateCcw} onClick={loadSample}>
                  Sample
                </ToolButton>
              )}
              <p className="w-full text-xs leading-relaxed text-stone-500">
                {isSample
                  ? "This is a made-up sample with invented numbers. Type over anything, or start blank. Your work is kept in this browser only."
                  : `${done} of ${PLAN_STEPS.length} steps filled in. Saved in this browser as you type. Nothing is sent to us.`}
              </p>
            </div>

            <nav aria-label="Plan steps" className="rounded-2xl border border-stone-200 bg-white p-2 shadow-sm">
              <ol className="grid grid-cols-7 gap-1">
                {PLAN_STEPS.map((entry, index) => {
                  const active = index === step;
                  const complete = !isSample && planStepDone(doc, entry.id);
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => setStep(index)}
                        aria-current={active ? "step" : undefined}
                        aria-label={`Step ${index + 1}: ${entry.label}${complete ? " (filled in)" : ""}`}
                        title={entry.label}
                        className={`flex h-10 w-full items-center justify-center rounded-lg text-sm font-semibold tabular-nums transition-colors ${focusRing} ${
                          active ? "bg-[#0d0f0c] text-[#f3ebdd]" : complete ? "bg-[#fbf6e9] text-[#77591B] hover:bg-[#f5ecd3]" : "text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                        {complete && !active ? <Check aria-hidden="true" className="h-4 w-4" /> : index + 1}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <form className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm" onSubmit={(event) => event.preventDefault()} aria-label={current.label}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">
                Step {step + 1} of {PLAN_STEPS.length}
              </p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#0A0A0A]">{current.label}</h3>

              {current.id === "business" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label="Company name" className="sm:col-span-2">
                    {({ id }) => <TextInput id={id} value={doc.company} onChange={(value) => set("company", value)} placeholder="Your company" maxLength={60} autoComplete="organization" />}
                  </Field>
                  <Field label="Owner">{({ id }) => <TextInput id={id} value={doc.owner} onChange={(value) => set("owner", value)} maxLength={60} autoComplete="name" />}</Field>
                  <Field label="City and state">{({ id }) => <TextInput id={id} value={doc.cityState} onChange={(value) => set("cityState", value)} maxLength={60} />}</Field>
                  <Field label="Phone">{({ id }) => <TextInput id={id} value={doc.phone} onChange={(value) => set("phone", value)} maxLength={30} autoComplete="tel" type="tel" />}</Field>
                  <Field label="Date of this plan">{({ id }) => <TextInput id={id} value={doc.date} onChange={(value) => set("date", value)} type="date" />}</Field>
                  <Field label="Business structure" hint="Sole proprietor, LLC, corporation. Your accountant can tell you which fits.">
                    {({ id }) => <TextInput id={id} value={doc.structure} onChange={(value) => set("structure", value)} maxLength={70} />}
                  </Field>
                  <Field label="Licenses and certifications" hint="Contractor license, EPA Section 608, anything your state requires.">
                    {({ id }) => <TextInput id={id} value={doc.license} onChange={(value) => set("license", value)} maxLength={110} />}
                  </Field>
                  <Field label="Summary" hint="Three or four sentences: what the company does, for whom, where, and why you are the one to run it. Write this last if it is hard." className="sm:col-span-2">
                    {({ id }) => <TextArea id={id} value={doc.summary} onChange={(value) => set("summary", value)} rows={6} maxLength={700} />}
                  </Field>
                </div>
              ) : null}

              {current.id === "customers" ? (
                <div className="mt-4 space-y-3">
                  <Field label="Who you serve" hint="Homeowners or businesses, how far you drive, the age of the houses or buildings.">
                    {({ id }) => <TextArea id={id} value={doc.customers} onChange={(value) => set("customers", value)} rows={4} maxLength={500} />}
                  </Field>
                  <Field label="Services" hint="One per line.">
                    {({ id }) => <TextArea id={id} value={doc.services} onChange={(value) => set("services", value)} rows={5} maxLength={500} />}
                  </Field>
                  <Field label="The competition" hint="Who else does this work near you, and what they leave open.">
                    {({ id }) => <TextArea id={id} value={doc.competition} onChange={(value) => set("competition", value)} rows={4} maxLength={500} />}
                  </Field>
                  <Field label="Why customers will choose you" hint="What you will do every time that the others do not.">
                    {({ id }) => <TextArea id={id} value={doc.different} onChange={(value) => set("different", value)} rows={4} maxLength={500} />}
                  </Field>
                </div>
              ) : null}

              {current.id === "pricing" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Hourly labor rate"
                    hint={
                      <>
                        Not sure? The <Link href="/insights/how-to-calculate-hvac-labor-rate" className={link}>labor rate calculator</Link> works it out from your costs.
                      </>
                    }
                  >
                    {({ id }) => <NumberInput id={id} value={doc.hourlyRate} onChange={(value) => set("hourlyRate", value)} prefix="$" suffix="an hour" />}
                  </Field>
                  <Field
                    label="Service call fee"
                    hint={
                      <>
                        The <Link href={calculatorPath("service-call-fee")} className={link}>service call fee calculator</Link> shows what it has to cover.
                      </>
                    }
                  >
                    {({ id }) => <NumberInput id={id} value={doc.serviceCallFee} onChange={(value) => set("serviceCallFee", value)} prefix="$" />}
                  </Field>
                  <Field label="How jobs are priced" hint="Flat rate or time and materials, how replacements are quoted, what agreement customers get." className="sm:col-span-2">
                    {({ id }) => <TextArea id={id} value={doc.pricingNotes} onChange={(value) => set("pricingNotes", value)} rows={4} maxLength={500} />}
                  </Field>
                  <Field label="How customers will find you" hint="One per line. Start with the three you will really do." className="sm:col-span-2">
                    {({ id }) => <TextArea id={id} value={doc.marketing} onChange={(value) => set("marketing", value)} rows={5} maxLength={600} />}
                  </Field>
                  <Field label="Who does the work" hint="You, any help in year one, and when you plan to hire." className="sm:col-span-2">
                    {({ id }) => <TextArea id={id} value={doc.team} onChange={(value) => set("team", value)} rows={4} maxLength={500} />}
                  </Field>
                </div>
              ) : null}

              {current.id === "startup" ? (
                <div className="mt-4">
                  <p className="mb-3 text-[13px] leading-relaxed text-stone-600">Everything you buy once, before the first call. Get real quotes: the amounts are yours to fill in. Leave a row empty to keep it off the plan.</p>
                  <Rows rows={doc.startup} onChange={(rows) => set("startup", rows)} addLabel="Add a cost" />
                  <p className="mt-4 flex items-baseline justify-between border-t border-stone-200 pt-3 text-sm">
                    <span className="font-semibold text-stone-800">Total to open the doors</span>
                    <span className="text-lg font-semibold tabular-nums text-[#0A0A0A]">{planUsd(numbers.startupTotal)}</span>
                  </p>
                </div>
              ) : null}

              {current.id === "monthly" ? (
                <div className="mt-4">
                  <p className="mb-3 text-[13px] leading-relaxed text-stone-600">What the business costs every month whether the phone rings or not. Leave out parts and materials: those come in the next step.</p>
                  <Rows rows={doc.overhead} onChange={(rows) => set("overhead", rows)} addLabel="Add a monthly cost" amountSuffix="/mo" />
                  <div className="mt-4 border-t border-stone-200 pt-4">
                    <Field label="Your own pay" hint="What you need to take home a month. A plan that only works if the owner is unpaid is not a plan.">
                      {({ id }) => <NumberInput id={id} value={doc.ownerPay} onChange={(value) => set("ownerPay", value)} prefix="$" suffix="a month" />}
                    </Field>
                  </div>
                  <p className="mt-4 flex items-baseline justify-between border-t border-stone-200 pt-3 text-sm">
                    <span className="font-semibold text-stone-800">Total a month before any job is done</span>
                    <span className="text-lg font-semibold tabular-nums text-[#0A0A0A]">{planUsd(numbers.fixedMonthly)}</span>
                  </p>
                </div>
              ) : null}

              {current.id === "forecast" ? (
                <div className="mt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Average job" hint="What a typical invoice comes to, across repairs, tune-ups and installs.">
                      {({ id }) => <NumberInput id={id} value={doc.avgTicket} onChange={(value) => set("avgTicket", value)} prefix="$" />}
                    </Field>
                    <Field
                      label="Job costs, share of sales"
                      hint={
                        <>
                          Parts, materials and any technician wages, out of each sales dollar. The <Link href={calculatorPath("job-profitability")} className={link}>job profitability calculator</Link> finds yours.
                        </>
                      }
                    >
                      {({ id }) => <NumberInput id={id} value={doc.directCostPercent} onChange={(value) => set("directCostPercent", value)} suffix="%" />}
                    </Field>
                  </div>
                  <p className="mt-4 text-[13px] font-medium text-stone-800">Jobs a month, as the year goes on</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-stone-500">Be honest about the first months. A new company starts slow.</p>
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {PLAN_QUARTERS.map((quarter, index) => (
                      <Field key={quarter} label={quarter}>
                        {({ id }) => <NumberInput id={id} compact value={doc.jobs[index]} onChange={(value) => setJobs(index, value)} suffix="jobs" />}
                      </Field>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/60 px-3.5 py-3 text-[13px] leading-relaxed text-stone-800">
                    {numbers.hasForecast ? (
                      <>
                        <p>{verdict}</p>
                        {numbers.breakEvenJobs !== null ? <p className="mt-1">You need {numbers.breakEvenJobs} jobs a month to cover every cost and your pay.</p> : null}
                      </>
                    ) : (
                      <p>Enter the average job, the job cost share and at least one quarter to see the year.</p>
                    )}
                  </div>
                </div>
              ) : null}

              {current.id === "money" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label="Cash you are putting in" hint="Savings going into the business.">
                    {({ id }) => <NumberInput id={id} value={doc.cashOnHand} onChange={(value) => set("cashOnHand", value)} prefix="$" />}
                  </Field>
                  <Field label="Cushion" hint="Extra months of costs held back for a slow season or a late start.">
                    {({ id }) => <NumberInput id={id} value={doc.cushionMonths} onChange={(value) => set("cushionMonths", value)} suffix="months" />}
                  </Field>
                  <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 text-[13px] leading-relaxed text-stone-800 sm:col-span-2">
                    <p className="flex justify-between gap-3">
                      <span>Start-up costs</span>
                      <span className="tabular-nums">{planUsd(numbers.startupTotal)}</span>
                    </p>
                    <p className="flex justify-between gap-3">
                      <span>Shortfall until the business covers its costs</span>
                      <span className="tabular-nums">{planUsd(numbers.shortfall)}</span>
                    </p>
                    <p className="flex justify-between gap-3">
                      <span>Cushion</span>
                      <span className="tabular-nums">{planUsd(numbers.cushion)}</span>
                    </p>
                    <p className="mt-1 flex justify-between gap-3 border-t border-stone-200 pt-1 font-semibold text-[#0A0A0A]">
                      <span>Money needed</span>
                      <span className="tabular-nums">{planUsd(numbers.moneyNeeded)}</span>
                    </p>
                    <p className="flex justify-between gap-3 font-semibold text-[#0A0A0A]">
                      <span>To borrow or raise</span>
                      <span className="tabular-nums">{planUsd(numbers.toBorrow)}</span>
                    </p>
                  </div>
                  <Field label="Goals" hint="One per line, each with a date and a number you can check." className="sm:col-span-2">
                    {({ id }) => <TextArea id={id} value={doc.goals} onChange={(value) => set("goals", value)} rows={5} maxLength={600} />}
                  </Field>
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-stone-200 pt-4">
                <ToolButton icon={ArrowLeft} onClick={() => goTo(step - 1)} disabled={step === 0}>
                  Back
                </ToolButton>
                {step < PLAN_STEPS.length - 1 ? (
                  <ToolButton variant="primary" onClick={() => goTo(step + 1)}>
                    Next<span className="hidden sm:inline">: {PLAN_STEPS[step + 1].label}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </ToolButton>
                ) : (
                  <ToolButton variant="primary" icon={Printer} onClick={print}>
                    Print the plan
                  </ToolButton>
                )}
              </div>
            </form>
          </div>

          <div className="min-w-0 xl:sticky xl:top-24 xl:self-start">
            <div ref={frameRef} className="mx-auto w-full max-w-[816px]">
              <div className="overflow-hidden rounded-md bg-white shadow-[0_18px_44px_-18px_rgba(28,25,23,0.4)] ring-1 ring-stone-200 xl:max-h-[calc(100dvh-8rem)] xl:overflow-y-auto" style={{ height: sheetHeight * scale }}>
                <div ref={sheetRef} className="origin-top-left" style={{ width: SHEET_WIDTH, transform: `scale(${scale})` }}>
                  <PlanSheet doc={doc} />
                </div>
              </div>
              <p className="mt-2 text-center text-xs text-stone-500">{isSample ? "A made-up sample. This is the plan that prints." : "This is the plan that prints."}</p>
            </div>
          </div>
        </div>
      </div>

      {/* The plan alone for the printer, drawn at its design width and scaled to the page between the site's 12 mm print margins. */}
      <div className="hidden print:block [zoom:0.885]">
        <PlanSheet doc={doc} print />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
