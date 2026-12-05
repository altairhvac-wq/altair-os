"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardCopy,
  Eye,
  FileText,
  LayoutList,
  Pencil,
  PencilLine,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Field,
  NumberInput,
  Segmented,
  Switch,
  TextArea,
  TextInput,
  Toast,
  ToolButton,
  copyText,
  focusRing,
  readStorage,
  removeStorage,
  rowId,
  useToast,
  writeStorage,
} from "@/shared/components/resources/tools/ToolControls";
import {
  COMPANY_KEYS,
  LINE_KIND_LABEL,
  QTY_UNIT,
  STORAGE_KEY_COMPANY,
  type InvoiceKind,
  type InvoiceState,
  type TextKey,
} from "@/shared/components/resources/invoice/invoice-state";
import { BLANK_BY_DOC, BLANK_TEXT_BY_DOC, DOC_WORDS, SAMPLE_BY_DOC, type DocKind } from "@/shared/components/resources/invoice/doc-words";
import { InvoicePaper, computeInvoice } from "@/shared/components/resources/invoice/InvoicePaper";
import { PRINT_BLANK_INVOICE_EVENT } from "@/shared/components/resources/invoice/InvoiceTemplateDownloads";
import { formatCents, lineAmountCents, type InvoiceLine } from "@/shared/lib/resources/invoice-builder";
import { guideBigButton, guideEyebrow, guideHeading, guideHelp, settleGuideScreen } from "@/shared/components/resources/tools/GuideParts";

/**
 * HVAC Invoice Builder.
 *
 * ============ CUSTOMER DETAILS NEVER LEAVE THE BROWSER ============
 * No request, no form post, no analytics payload with anything typed in it,
 * and no share link (a link would put a customer's name and address in a
 * URL). The only thing ever stored is the visitor's OWN company block, and
 * only when they turn "Remember my company details" on.
 */

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * ============ THE GUIDED STEPS (owner, 2026-12-04) ============
 * The builder opened on 26 boxes with no place to start, and the charges,
 * the part that matters, were the sixth section down. A first-time visitor
 * now gets a start screen and five steps, each showing only its own part of
 * this same form, then the finished paper with Print as the one clear action.
 * "full" is the whole form at once, as before.
 */
type Flow = "start" | "steps" | "done" | "full";

/** Which numbered sections of the form each step shows. */
const GUIDE_STEPS = [
  { id: "company", label: "Your company", sections: [2] },
  { id: "customer", label: "The customer", sections: [3] },
  { id: "charges", label: "The charges", sections: [6] },
  { id: "numbers", label: "Number, dates and tax", sections: [1, 7] },
  { id: "service", label: "Service details", sections: [4, 5, 8] },
] as const;

/** Set while a guided step is showing: the sections it shows, drawn open and without their numbers. */
const GuideSections = createContext<{ readonly visible: readonly number[]; readonly plain: boolean } | null>(null);

/**
 * `doc` picks the document: "invoice" (the default, unchanged) or "estimate",
 * the same builder with an estimate's words, sample and totals
 * (shared/components/resources/invoice/doc-words.ts).
 */
export function InvoiceBuilder({ doc = "invoice" }: { readonly doc?: DocKind } = {}) {
  const w = DOC_WORDS[doc];
  const [state, setState] = useState<InvoiceState>(BLANK_BY_DOC[doc]);
  const [view, setView] = useState<"form" | "preview">("form");
  const [blankPrint, setBlankPrint] = useState(false);
  const [rememberCompany, setRememberCompany] = useState(false);
  const [flow, setFlow] = useState<Flow>("start");
  const [stepIndex, setStepIndex] = useState(0);
  // Reached a step from "Change" on the finished paper: Next goes straight back to it.
  const [editingStep, setEditingStep] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const toast = useToast();

  // "Tool used" (first-party analytics, once per page view, never a value):
  // the invoice changed because the visitor pressed or typed something, not
  // because today's date or a remembered company block was filled in on load.
  const interacted = useRef(false);
  const markInteracted = () => {
    interacted.current = true;
  };
  useEffect(() => {
    if (interacted.current) trackEngagement("calculator_used", w.toolId);
  }, [state, w.toolId]);
  const trackAction = (action: "print" | "print-blank" | "copy-blank") =>
    trackEngagement("cta_click", `tool-${w.toolId}-${action}`, { repeat: true });
  /** A step of the guided screens, once per page view: shows where visitors stop. Never a value. */
  const trackGuide = (action: string) => trackEngagement("cta_click", `tool-${w.toolId}-guide-${action}`);

  // After the visitor moves between guided screens (never on first load).
  useEffect(() => {
    if (!moved.current) return;
    settleGuideScreen(cardRef.current, headingRef.current);
  }, [flow, stepIndex]);
  const printInvoice = () => {
    trackAction("print");
    window.print();
  };

  // After mount: today's date, and the visitor's own saved company block.
  useEffect(() => {
    const saved = readStorage(STORAGE_KEY_COMPANY);
    /* eslint-disable react-hooks/set-state-in-effect -- reads the clock and browser storage once after mount */
    setState((s) => {
      const next = { ...s, date: s.date || todayIso() };
      if (saved && typeof saved === "object") {
        for (const key of COMPANY_KEYS) {
          const value = (saved as Record<string, unknown>)[key];
          if (typeof value === "string") next[key] = value.slice(0, 160);
        }
      }
      return next;
    });
    if (saved) setRememberCompany(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // The "PDF" button in the download box above the builder (InvoiceTemplateDownloads) asks for the blank paper.
  const toolId = w.toolId;
  useEffect(() => {
    const onAsk = () => {
      trackEngagement("cta_click", `tool-${toolId}-print-blank`, { repeat: true });
      setBlankPrint(true);
    };
    window.addEventListener(PRINT_BLANK_INVOICE_EVENT, onAsk);
    return () => window.removeEventListener(PRINT_BLANK_INVOICE_EVENT, onAsk);
  }, [toolId]);

  // Blank-template printing: render the blank paper, print, then restore.
  useEffect(() => {
    if (!blankPrint) return;
    const done = () => setBlankPrint(false);
    window.addEventListener("afterprint", done);
    const frame = window.requestAnimationFrame(() => window.print());
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", done);
    };
  }, [blankPrint]);

  const persistCompany = (next: InvoiceState, remember: boolean) => {
    if (!remember) return;
    writeStorage(
      STORAGE_KEY_COMPANY,
      Object.fromEntries(COMPANY_KEYS.map((key) => [key, next[key]])),
    );
  };

  const set = (key: TextKey, value: string) =>
    setState((s) => {
      const next = { ...s, [key]: value };
      if ((COMPANY_KEYS as readonly string[]).includes(key)) persistCompany(next, rememberCompany);
      return next;
    });
  const patch = (next: Partial<InvoiceState>) => setState((s) => ({ ...s, ...next }));

  const toggleRemember = (on: boolean) => {
    setRememberCompany(on);
    if (on) {
      persistCompany(state, true);
      toast.show("Your company details will be remembered in this browser.");
    } else {
      removeStorage(STORAGE_KEY_COMPANY);
      toast.show("Company details forgotten.");
    }
  };

  const keepCompany = (base: InvoiceState): InvoiceState => {
    if (!rememberCompany) return base;
    const next = { ...base };
    for (const key of COMPANY_KEYS) next[key] = state[key];
    return next;
  };

  const loadSample = () => {
    setState(SAMPLE_BY_DOC[doc]);
    toast.show(w.sampleToast);
  };
  const clear = () => {
    setState(keepCompany({ ...BLANK_BY_DOC[doc], date: todayIso() }));
    toast.show(rememberCompany ? "Cleared. Your company details were kept." : "Cleared.");
  };
  const copyBlank = async () => {
    trackAction("copy-blank");
    const ok = await copyText(BLANK_TEXT_BY_DOC[doc]);
    toast.show(ok ? "Blank template copied. Paste it into any document." : "Could not copy. Your browser blocked the clipboard.");
  };

  const updateLine = (id: string, next: Partial<InvoiceLine>) =>
    setState((s) => ({ ...s, lines: s.lines.map((l) => (l.id === id ? { ...l, ...next } : l)) }));
  const removeLine = (id: string) => setState((s) => ({ ...s, lines: s.lines.filter((l) => l.id !== id) }));
  const addLine = (kind: InvoiceLine["kind"], description = "") =>
    setState((s) =>
      s.lines.length >= 40
        ? s
        : {
            ...s,
            lines: [
              ...s.lines,
              {
                id: rowId("l"),
                kind,
                description,
                partNumber: "",
                qty: kind === "labor" ? "" : "1",
                price: "",
                taxable: kind === "part" || kind === "refrigerant",
              },
            ],
          },
    );

  const computed = useMemo(() => computeInvoice(state, doc), [state, doc]);
  const printBlank = () => {
    trackAction("print-blank");
    setBlankPrint(true);
  };
  // Which of the folded sections already hold something (a loaded sample, or the owner's own entries).
  const has = (...keys: (keyof InvoiceState)[]) => keys.some((key) => String(state[key] ?? "").trim() !== "");
  const filled = {
    equipment: has("equipmentType", "make", "model", "serial", "location", "refrigerantType", "lbsAdded", "lbsRecovered"),
    work: has("complaint", "cause", "correction"),
    tax: state.kind !== "standard" || [state.taxRate, state.discount, state.amountPaid].some((value) => Number.parseFloat(value) > 0),
    terms: has("paymentInstructions", "warranty", "permit", "inspection", "technician", "notes"),
  };

  /* ---------------- the guided screens ---------------- */
  const guided = flow !== "full";
  // The made-up sample is showing untouched (any edit makes a new state, and it is the visitor's own from then on).
  const example = state === SAMPLE_BY_DOC[doc];
  const step = GUIDE_STEPS[stepIndex];
  const go = (nextFlow: Flow, nextIndex = stepIndex) => {
    moved.current = true;
    setStepError(null);
    setStepIndex(nextIndex);
    setFlow(nextFlow);
  };
  const startMine = () => {
    trackGuide("start");
    setEditingStep(false);
    setState(keepCompany({ ...BLANK_BY_DOC[doc], date: todayIso() }));
    go("steps", 0);
  };
  const showExample = () => {
    trackGuide("example");
    setState(SAMPLE_BY_DOC[doc]);
    go("done");
  };
  const changeStep = (index: number) => {
    trackGuide("change");
    setEditingStep(true);
    go("steps", index);
  };
  const charged = state.lines.some((line) => lineAmountCents(line) > 0);
  const stepProblem = (): string | null => {
    if (step.id === "company") return state.companyName.trim() ? null : "Type your company name. It goes at the top of the paper.";
    if (step.id === "customer") return state.customerName.trim() ? null : "Type the customer's name.";
    if (step.id === "charges") return charged ? null : "Add at least one charge with a price.";
    return null;
  };
  const nextStep = () => {
    const problem = stepProblem();
    if (problem) {
      setStepError(problem);
      return;
    }
    trackGuide(`q${stepIndex + 1}`);
    if (editingStep || stepIndex === GUIDE_STEPS.length - 1) {
      setEditingStep(false);
      trackGuide("answer");
      go("done");
    } else {
      go("steps", stepIndex + 1);
    }
  };
  const backStep = () => {
    if (editingStep) {
      setEditingStep(false);
      go("done");
    } else if (stepIndex === 0) {
      go("start");
    } else {
      go("steps", stepIndex - 1);
    }
  };
  const STEP_WORDS: Record<(typeof GUIDE_STEPS)[number]["id"], { readonly title: string; readonly help: string }> = {
    company: { title: `Who is the ${w.noun} from?`, help: "Your company name is enough to go on. Add the rest if you want it on the paper." },
    customer: { title: "Who is it for?", help: "The customer's name is enough to go on." },
    charges: {
      title: "What are you charging for?",
      help: "One line for each charge: labor, a part, refrigerant, the service call. Tick Taxable on the lines your state taxes.",
    },
    numbers: { title: `What number and dates go on it, and does tax apply?`, help: "Fill in what applies and leave the rest. The date is already today's." },
    service: {
      title: "Add the equipment and the work done?",
      help: `For service work this is what makes it an HVAC ${w.noun}: the unit, the refrigerant, and what you found and fixed. Skip it for a simple one.`,
    },
  };
  const optionalStep = step.id === "numbers" || step.id === "service";
  // The message goes away as soon as what it asked for is typed.
  const shownError = stepError !== null ? stepProblem() : null;
  const answerOf = (id: (typeof GUIDE_STEPS)[number]["id"]): string | null => {
    if (id === "company") return state.companyName.trim() || null;
    if (id === "customer") return state.customerName.trim() || null;
    if (id === "charges") {
      const count = state.lines.filter((line) => lineAmountCents(line) > 0).length;
      return count > 0 ? `${count} ${count === 1 ? "charge" : "charges"}, ${formatCents(computed.totals.totalCents)} in all` : null;
    }
    if (id === "numbers") {
      const parts = [state.number.trim() ? `No. ${state.number.trim()}` : null, state.terms.trim() || null, Number.parseFloat(state.taxRate) > 0 ? `${state.taxRate}% sales tax` : null].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : null;
    }
    return filled.equipment || filled.work || filled.terms ? [filled.equipment ? "equipment" : null, filled.work ? "work done" : null, filled.terms ? "terms" : null].filter(Boolean).join(", ") : null;
  };
  const guideStatus = flow === "start" ? "Free · no sign-up" : flow === "steps" ? `Step ${stepIndex + 1} of ${GUIDE_STEPS.length}` : example ? "Example" : `Your ${w.noun}`;
  const sectionsNow = flow === "steps" ? { visible: step.sections as readonly number[], plain: step.sections.length === 1 } : null;

  return (
    <div id={w.toolId} ref={cardRef} className="scroll-mt-24" onPointerDownCapture={markInteracted} onKeyDownCapture={markInteracted}>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_40px_100px_-60px_rgba(28,25,23,0.55)] print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {/* ---------- toolbar ---------- */}
        {/* A phone shows one row: the name and "Load sample". The PDF button is in the bar at the bottom of
            the screen there, and Clear and the blank copies are under the form. */}
        {guided ? (
          <>
            <div className="flex items-center justify-between gap-3 bg-[#0d0f0c] px-4 py-3 sm:px-6 print:hidden">
              <p className="truncate text-sm font-semibold text-[#fff9ea]">{w.toolName}</p>
              <p className="shrink-0 text-xs font-medium text-[#c9bfae]">{guideStatus}</p>
            </div>
            {flow === "steps" ? (
              <div role="progressbar" aria-label="Steps done" aria-valuemin={0} aria-valuemax={GUIDE_STEPS.length} aria-valuenow={stepIndex} className="h-1.5 bg-stone-200 print:hidden">
                <div className="h-full bg-[#A4823A] transition-[width] duration-300" style={{ width: `${((stepIndex + 1) / GUIDE_STEPS.length) * 100}%` }} />
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-amber-50/60 px-4 py-2 text-[13px] text-stone-700 sm:px-5 print:hidden">
            <span>The full builder: every section at once.</span>
            <button
              type="button"
              onClick={() => {
                setFlow(charged ? "done" : "start");
                document.getElementById(w.toolId)?.scrollIntoView({ block: "start" });
              }}
              className={`inline-flex min-h-8 items-center gap-1 rounded font-semibold text-[#77591B] hover:underline ${focusRing}`}
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> Back to the simple version
            </button>
          </div>
        )}
        <div className={`flex items-center justify-between gap-3 bg-[#0d0f0c] px-4 py-2.5 sm:flex-col sm:items-stretch sm:px-5 sm:py-3 xl:flex-row xl:items-center print:hidden ${guided ? "hidden" : ""}`}>
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A4823A]/15 ring-1 ring-inset ring-[#C2A05A]/30 max-sm:hidden">
              <FileText aria-hidden="true" className="h-4.5 w-4.5 text-[#e8d9ac]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#fff9ea]">{w.toolName}</p>
              <p className="hidden text-[11px] text-[#a99f8f] sm:block">Customer details stay on this device. Nothing is uploaded.</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ToolButton variant="dark" size="sm" icon={Sparkles} onClick={loadSample}>
              Load sample
            </ToolButton>
            <ToolButton variant="dark" size="sm" icon={RotateCcw} onClick={clear} className="max-sm:hidden">
              Clear
            </ToolButton>
            <ToolButton variant="dark" size="sm" icon={ClipboardCopy} onClick={copyBlank} className="max-sm:hidden">
              Copy blank template
            </ToolButton>
            <ToolButton variant="dark" size="sm" icon={FileText} onClick={printBlank} className="max-sm:hidden">
              Print blank
            </ToolButton>
            <ToolButton variant="primary" size="sm" icon={Printer} onClick={printInvoice} className="max-sm:hidden">
              Print / Save PDF
            </ToolButton>
          </div>
        </div>

        {/* ---------- phone: form / preview switch ---------- */}
        <div className={`sticky top-16 z-20 border-b border-stone-200 bg-white lg:hidden print:hidden ${guided ? "hidden" : "flex"}`} role="tablist" aria-label="Builder view">
          {(
            [
              { id: "form", label: "Edit", icon: PencilLine },
              { id: "preview", label: "Preview", icon: Eye },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setView(tab.id);
                  document.getElementById(w.toolId)?.scrollIntoView({ block: "start" });
                }}
                className={`relative flex min-h-12 flex-1 items-center justify-center gap-2 text-sm font-semibold ${
                  active ? "text-stone-900" : "text-stone-500"
                } ${focusRing}`}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
                {tab.label}
                {active ? <span aria-hidden="true" className="absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-[#A4823A]" /> : null}
              </button>
            );
          })}
        </div>

        <div className={`grid print:block ${flow === "start" ? "" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"}`}>
          {/* ---------- form ---------- */}
          <div className={`min-w-0 border-stone-200 lg:block lg:border-r print:hidden ${guided || view === "form" ? "block" : "hidden"}`}>
            {flow === "start" ? (
              <div className="mx-auto w-full max-w-2xl px-4 py-7 sm:px-8 sm:py-10">
                <p className={guideEyebrow}>{GUIDE_STEPS.length} steps</p>
                <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
                  A complete HVAC {w.noun}, ready to print.
                </h2>
                <p className={guideHelp}>Five short steps: your company, the customer, the charges, tax, and the service details if you want them. You get:</p>
                <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
                  {[`A clean one-page ${w.noun} with your company at the top`, "Every line, the tax and the total added up for you", "A PDF to save or a page to print, with nothing uploaded"].map((item) => (
                    <li key={item} className="flex items-start gap-3 py-3 text-[15px] leading-snug text-stone-800 sm:text-base">
                      <Check aria-hidden="true" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#A4823A]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm leading-relaxed text-stone-600">You can change anything later. Customer details stay on this device.</p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <ToolButton variant="primary" onClick={startMine} className={guideBigButton}>
                    Start my {w.noun}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </ToolButton>
                  <ToolButton onClick={showExample} className={guideBigButton}>
                    Show me a finished example
                  </ToolButton>
                </div>
              </div>
            ) : null}

            {flow === "done" ? (
              <div className="px-4 py-7 sm:px-8 sm:py-9">
                {example ? (
                  <div className="mb-5 rounded-xl border border-[#C2A05A]/50 bg-amber-50/70 px-4 py-3 text-sm leading-relaxed text-stone-700">
                    <strong className="text-stone-900">This is an example, not yours.</strong> Every name and price on it is made up.
                  </div>
                ) : null}
                <p className={guideEyebrow}>{example ? `The example ${w.noun}` : `Your ${w.noun}`}</p>
                <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
                  {example ? `This is what a finished ${w.noun} looks like.` : `Your ${w.noun} is ready.`}
                </h2>
                <p className={guideHelp}>
                  {computed.dueLabel}: <strong className="tabular-nums text-stone-900">{formatCents(computed.dueNowCents)}</strong>.{" "}
                  <span className="lg:hidden">The paper is below.</span>
                  <span className="max-lg:hidden">The paper is on the right.</span>
                </p>
                {example ? (
                  <div className="mt-6">
                    <ToolButton variant="primary" onClick={startMine} className={`${guideBigButton} sm:w-full`}>
                      Now make mine
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </ToolButton>
                  </div>
                ) : (
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={printInvoice}
                      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#A4823A] px-5 py-3 text-[15px] font-semibold text-[#080907] hover:bg-[#C2A05A] ${focusRing}`}
                    >
                      <Printer aria-hidden="true" className="h-4 w-4" />
                      Print it, or save it as a PDF
                    </button>
                    <p className="mt-2 text-center text-xs text-stone-500">Your browser&apos;s print window opens. Choose a printer, or &ldquo;Save as PDF&rdquo;.</p>
                  </div>
                )}
                <div className="mt-7 border-t border-stone-200 pt-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[15px] font-semibold text-stone-900">{example ? "What is on the example" : "What is on it"}</p>
                    {example ? null : (
                      <button type="button" onClick={startMine} className={`inline-flex items-center gap-1 rounded text-[13px] font-semibold text-stone-600 hover:text-stone-900 hover:underline ${focusRing}`}>
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" /> Start over
                      </button>
                    )}
                  </div>
                  <ul className="mt-2 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
                    {GUIDE_STEPS.map((item, index) => {
                      const answer = answerOf(item.id);
                      return (
                        <li key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                          <span className="min-w-0">
                            <span className="block text-xs text-stone-500">{item.label}</span>
                            <span className={`block truncate ${answer ? "text-stone-800" : "text-stone-500"}`}>{answer ?? "Left out"}</span>
                          </span>
                          {example ? null : (
                            <button type="button" onClick={() => changeStep(index)} aria-label={`Change: ${item.label}`} className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded px-1 text-[13px] font-semibold text-[#77591B] hover:underline ${focusRing}`}>
                              <Pencil aria-hidden="true" className="h-3.5 w-3.5" /> {answer ? "Change" : "Add"}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="mt-5">
                  <ToolButton
                    icon={LayoutList}
                    onClick={() => {
                      trackGuide("full");
                      setFlow("full");
                    }}
                    className="min-h-12 w-full"
                  >
                    Open the full builder
                  </ToolButton>
                  <p className="mt-2 text-center text-xs leading-relaxed text-stone-500">{w.fullNote}</p>
                </div>
              </div>
            ) : null}

            <GuideSections.Provider value={sectionsNow}>
            <div className={`divide-y divide-stone-200 ${flow === "start" || flow === "done" ? "hidden" : ""}`}>
              {flow === "steps" ? (
                <div className="px-4 pb-2 pt-7 sm:px-6 sm:pt-9">
                  <p className={guideEyebrow}>
                    {step.label}
                    {optionalStep ? " · optional" : ""}
                  </p>
                  <h2 ref={headingRef} tabIndex={-1} className={guideHeading}>
                    {STEP_WORDS[step.id].title}
                  </h2>
                  <p className={guideHelp}>{STEP_WORDS[step.id].help}</p>
                </div>
              ) : null}
              <p className={`bg-stone-50 px-4 py-2.5 text-[13px] leading-snug text-stone-700 sm:px-6 ${guided ? "hidden" : ""}`}>
                <strong className="font-semibold text-stone-900">{w.intro}</strong>
                <span className="hidden sm:inline">: the details, your company, the customer and the lines</span>. The folded sections are there
                when the job needs them.
              </p>
              <FormSection n={1} title={w.detailsTitle}>
                <div className="mb-4">
                  <Segmented label={w.kindLabel} value={state.kind} onChange={(value: InvoiceKind) => patch({ kind: value })} options={[...w.kinds]} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={w.numberLabel}>{({ id }) => <TextInput id={id} value={state.number} onChange={(v) => set("number", v)} placeholder="1001" maxLength={20} />}</Field>
                  <Field label="Customer PO (optional)">{({ id }) => <TextInput id={id} value={state.poNumber} onChange={(v) => set("poNumber", v)} placeholder="PO number" maxLength={30} />}</Field>
                  <Field label={w.dateLabel}>{({ id }) => <TextInput id={id} type="date" value={state.date} onChange={(v) => set("date", v)} />}</Field>
                  <Field label={w.dueDateLabel}>{({ id }) => <TextInput id={id} type="date" value={state.dueDate} onChange={(v) => set("dueDate", v)} />}</Field>
                  <Field label={w.termsLabel} className="sm:col-span-2">
                    {({ id }) => (
                      <div className="flex flex-wrap gap-2">
                        <div className="min-w-0 flex-1 basis-48">
                          <TextInput id={id} value={state.terms} onChange={(v) => set("terms", v)} placeholder={w.termsPlaceholder} maxLength={60} />
                        </div>
                        {w.termsChoices.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => set("terms", term)}
                            aria-pressed={state.terms === term}
                            className={`min-h-11 rounded-lg border px-3 text-[13px] font-semibold ${
                              state.terms === term ? "border-[#A4823A] bg-amber-50 text-[#77591B]" : "border-stone-300 text-stone-700 hover:border-[#C2A05A]"
                            } ${focusRing}`}
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
              </FormSection>

              <FormSection n={2} title="Your company">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Company name" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.companyName} onChange={(v) => set("companyName", v)} placeholder="Your company name" autoComplete="organization" />}</Field>
                  <Field label="Address" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.companyAddress} onChange={(v) => set("companyAddress", v)} placeholder="Street, city, state, ZIP" />}</Field>
                  <Field label="Phone">{({ id }) => <TextInput id={id} type="tel" value={state.companyPhone} onChange={(v) => set("companyPhone", v)} placeholder="(555) 555-0100" />}</Field>
                  <Field label="Email">{({ id }) => <TextInput id={id} type="email" value={state.companyEmail} onChange={(v) => set("companyEmail", v)} placeholder="office@yourcompany.com" />}</Field>
                  <Field label="License number" hint="Some states require it on invoices or contracts.">{({ id }) => <TextInput id={id} value={state.companyLicense} onChange={(v) => set("companyLicense", v)} placeholder="If your state requires it" maxLength={40} />}</Field>
                  <div className="flex items-end pb-1">
                    <Switch checked={rememberCompany} onChange={toggleRemember} label="Remember my company details" description="Saved in this browser only. Customer details are never saved." />
                  </div>
                </div>
              </FormSection>

              <FormSection n={3} title="Customer and site">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Customer name" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.customerName} onChange={(v) => set("customerName", v)} placeholder="Name or business" />}</Field>
                  <Field label="Billing address" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.customerAddress} onChange={(v) => set("customerAddress", v)} placeholder="Street, city, state, ZIP" />}</Field>
                  <Field label="Phone">{({ id }) => <TextInput id={id} value={state.customerPhone} onChange={(v) => set("customerPhone", v)} placeholder="Customer phone" />}</Field>
                  <Field label="Email">{({ id }) => <TextInput id={id} value={state.customerEmail} onChange={(v) => set("customerEmail", v)} placeholder="Customer email" />}</Field>
                  <Field label="Service address" hint="Leave empty when it is the billing address." className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.serviceAddress} onChange={(v) => set("serviceAddress", v)} placeholder="Same as billing" />}</Field>
                </div>
              </FormSection>

              <FormSection n={4} title="Equipment and refrigerant" tag="For service work" filled={filled.equipment}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Equipment" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.equipmentType} onChange={(v) => set("equipmentType", v)} placeholder="e.g. Gas furnace, heat pump outdoor unit" />}</Field>
                  <Field label="Make">{({ id }) => <TextInput id={id} value={state.make} onChange={(v) => set("make", v)} placeholder="From the data plate" />}</Field>
                  <Field label="Model">{({ id }) => <TextInput id={id} value={state.model} onChange={(v) => set("model", v)} placeholder="Model number" />}</Field>
                  <Field label="Serial">{({ id }) => <TextInput id={id} value={state.serial} onChange={(v) => set("serial", v)} placeholder="Serial number" />}</Field>
                  <Field label="Location">{({ id }) => <TextInput id={id} value={state.location} onChange={(v) => set("location", v)} placeholder="Attic, side yard, roof" />}</Field>
                  <Field label="Refrigerant type">
                    {({ id }) => (
                      <div className="space-y-2">
                        <TextInput id={id} value={state.refrigerantType} onChange={(v) => set("refrigerantType", v)} placeholder="R-410A, R-454B, R-32, R-22" maxLength={20} />
                        <div className="flex flex-wrap gap-1.5">
                          {["R-410A", "R-454B", "R-32", "R-22"].map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => set("refrigerantType", type)}
                              className={`min-h-8 rounded-md border px-2 text-xs font-semibold ${state.refrigerantType === type ? "border-[#A4823A] bg-amber-50 text-[#77591B]" : "border-stone-300 text-stone-600 hover:border-[#C2A05A]"} ${focusRing}`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Added">{({ id }) => <NumberInput id={id} value={state.lbsAdded} onChange={(v) => set("lbsAdded", v)} suffix="lb" placeholder="0" />}</Field>
                    <Field label="Recovered">{({ id }) => <NumberInput id={id} value={state.lbsRecovered} onChange={(v) => set("lbsRecovered", v)} suffix="lb" placeholder="0" />}</Field>
                  </div>
                </div>
              </FormSection>

              <FormSection n={5} title={w.workTitle} tag="For service work" filled={filled.work}>
                <div className="grid gap-4">
                  <Field label={w.work[0].label} hint={w.work[0].hint}>{({ id }) => <TextArea id={id} value={state.complaint} onChange={(v) => set("complaint", v)} placeholder={w.work[0].placeholder} />}</Field>
                  <Field label={w.work[1].label} hint={w.work[1].hint}>{({ id }) => <TextArea id={id} value={state.cause} onChange={(v) => set("cause", v)} placeholder={w.work[1].placeholder} />}</Field>
                  <Field label={w.work[2].label} hint={w.work[2].hint}>{({ id }) => <TextArea id={id} value={state.correction} onChange={(v) => set("correction", v)} placeholder={w.work[2].placeholder} rows={3} />}</Field>
                </div>
              </FormSection>

              <FormSection n={6} title="Labor, parts and fees">
                {state.lines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-600">
                    No line items yet. Add labor, parts, refrigerant or a fee below.
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {state.lines.map((line, index) => (
                      <LineEditor
                        key={line.id}
                        line={line}
                        index={index}
                        amount={computed.totals.lineCents[index] ?? 0}
                        onChange={(next) => updateLine(line.id, next)}
                        onRemove={() => removeLine(line.id)}
                      />
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("labor")}>Labor</ToolButton>
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("part")}>Part</ToolButton>
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("refrigerant", state.refrigerantType ? `Refrigerant ${state.refrigerantType}` : "Refrigerant")}>Refrigerant ($/lb)</ToolButton>
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("fee", "Diagnostic service call")}>Service call</ToolButton>
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("fee", "Permit fee")}>Permit</ToolButton>
                  <ToolButton size="sm" icon={Plus} onClick={() => addLine("fee", "Old equipment removal and disposal")}>Disposal</ToolButton>
                </div>
              </FormSection>

              <FormSection n={7} title={w.moneyTitle} tag="If it applies" filled={filled.tax}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sales tax rate" hint="Applied to lines marked taxable. Check your state's rules for parts and labor.">
                    {({ id, hintId }) => <NumberInput id={id} describedBy={hintId} value={state.taxRate} onChange={(v) => set("taxRate", v)} suffix="%" placeholder="0" />}
                  </Field>
                  <Field label="Discount">
                    {({ id }) => (
                      <div className="flex gap-2">
                        <Segmented
                          label="Discount type"
                          value={state.discountMode}
                          onChange={(value) => patch({ discountMode: value })}
                          options={[
                            { value: "amount", label: "$" },
                            { value: "percent", label: "%" },
                          ]}
                        />
                        <div className="min-w-0 flex-1">
                          <NumberInput id={id} value={state.discount} onChange={(v) => set("discount", v)} prefix={state.discountMode === "amount" ? "$" : undefined} suffix={state.discountMode === "percent" ? "%" : undefined} placeholder="0" />
                        </div>
                      </div>
                    )}
                  </Field>
                  <div className="sm:col-span-2">
                    <Switch
                      checked={state.discountReducesTax}
                      onChange={(checked) => patch({ discountReducesTax: checked })}
                      label="Discount lowers the taxed amount"
                      description="Leave off when the discount is on labor or a service fee that is not taxed."
                    />
                  </div>
                  {state.kind !== "standard" ? (
                    <Field label={state.kind === "deposit" ? "Deposit requested" : "This invoice bills"} hint={state.kind === "deposit" ? "Share of the job total due now." : "Share of the contract total due on this progress invoice."}>
                      {({ id, hintId }) => <NumberInput id={id} describedBy={hintId} value={state.depositPct} onChange={(v) => set("depositPct", v)} suffix="% of total" />}
                    </Field>
                  ) : null}
                  {/* Nothing has been paid on an estimate. */}
                  {doc === "invoice" ? (
                    <Field label={state.kind === "standard" ? "Already paid (deposit received)" : "Previously paid"}>
                      {({ id }) => <NumberInput id={id} value={state.amountPaid} onChange={(v) => set("amountPaid", v)} prefix="$" placeholder="0.00" />}
                    </Field>
                  ) : null}
                </div>
              </FormSection>

              <FormSection n={8} title={w.termsTitle} tag="If it applies" filled={filled.terms}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={w.payLabel} className="sm:col-span-2">{({ id }) => <TextArea id={id} value={state.paymentInstructions} onChange={(v) => set("paymentInstructions", v)} placeholder={w.payPlaceholder} />}</Field>
                  <Field label="Warranty" className="sm:col-span-2">{({ id }) => <TextInput id={id} value={state.warranty} onChange={(v) => set("warranty", v)} placeholder="e.g. 1 year labor; parts per manufacturer" maxLength={200} />}</Field>
                  <Field label="Permit number">{({ id }) => <TextInput id={id} value={state.permit} onChange={(v) => set("permit", v)} placeholder="For installs" maxLength={40} />}</Field>
                  <Field label="Inspection status">{({ id }) => <TextInput id={id} value={state.inspection} onChange={(v) => set("inspection", v)} placeholder="Scheduled, passed" maxLength={60} />}</Field>
                  <Field label="Technician">{({ id }) => <TextInput id={id} value={state.technician} onChange={(v) => set("technician", v)} placeholder="Technician name" maxLength={60} />}</Field>
                  <Field label="Note to customer" className="sm:col-span-2">{({ id }) => <TextArea id={id} value={state.notes} onChange={(v) => set("notes", v)} placeholder="Recommendations, thank-you note" />}</Field>
                </div>
              </FormSection>
              {flow === "steps" ? (
                <div className="px-4 py-5 sm:px-6">
                  {shownError ? (
                    <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
                      {shownError}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-3">
                    <ToolButton variant="ghost" icon={ArrowLeft} onClick={backStep} className="min-h-12">
                      {editingStep ? "Cancel" : "Back"}
                    </ToolButton>
                    <ToolButton variant="primary" onClick={nextStep} className="min-h-12 flex-1 px-6 text-[15px] sm:flex-none">
                      {editingStep ? `Back to my ${w.noun}` : stepIndex === GUIDE_STEPS.length - 1 ? `See my ${w.noun}` : "Next"}
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </ToolButton>
                  </div>
                </div>
              ) : null}
              {/* phone: the toolbar's other buttons */}
              <div className={`flex flex-wrap gap-2 px-4 py-4 sm:hidden ${guided ? "hidden" : ""}`}>
                <ToolButton size="sm" icon={RotateCcw} onClick={clear}>
                  Clear
                </ToolButton>
                <ToolButton size="sm" icon={ClipboardCopy} onClick={copyBlank}>
                  Copy blank template
                </ToolButton>
                <ToolButton size="sm" icon={FileText} onClick={printBlank}>
                  Print blank
                </ToolButton>
              </div>
            </div>
            </GuideSections.Provider>
          </div>

          {/* ---------- preview ---------- */}
          <div
            className={`min-w-0 bg-stone-100/80 px-3 py-5 sm:px-6 print:block print:bg-white print:p-0 ${
              flow === "start" ? "hidden" : flow === "done" ? "block" : flow === "steps" ? "hidden lg:block" : `lg:block ${view === "preview" ? "block" : "hidden"}`
            }`}
          >
            <div className="lg:sticky lg:top-24">
              <div className="mb-3 flex items-center justify-between print:hidden">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">Live preview</p>
                <p className="text-xs text-stone-500">Prints on one page, letter or A4</p>
              </div>
              <InvoicePaper state={state} computed={computed} blank={blankPrint} doc={doc} />
            </div>
          </div>
        </div>
      </div>

      {/* phone: the balance stays in view */}
      <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden print:hidden ${guided ? "hidden" : ""}`}>
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{computed.dueLabel}</p>
            <p className="text-lg font-semibold tabular-nums text-stone-900">{formatCents(computed.dueNowCents)}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setView(view === "form" ? "preview" : "form")}
              className={`inline-flex min-h-10 items-center rounded-lg border border-stone-300 px-3 text-[13px] font-semibold text-stone-800 ${focusRing}`}
            >
              {view === "form" ? "Preview" : "Edit"}
            </button>
            <button
              type="button"
              onClick={printInvoice}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0d0f0c] px-3 text-[13px] font-semibold text-[#f3ebdd] ${focusRing}`}
            >
              <Printer aria-hidden="true" className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        </div>
      </div>

      <Toast message={toast.message} />
    </div>
  );
}

/**
 * One numbered part of the form. With a `tag` the section folds: it starts
 * closed while it is empty, so a first-time visitor sees the four parts every
 * invoice needs and not 46 boxes (2026-11-27 audit), and opens by itself when
 * it holds something (a loaded sample, a deposit invoice). A press on the
 * heading always wins.
 */
function FormSection({
  n,
  title,
  children,
  tag,
  filled = false,
}: {
  readonly n: number;
  readonly title: string;
  readonly children: React.ReactNode;
  /** Short note beside the title, e.g. "If it applies". Makes the section foldable. */
  readonly tag?: string;
  readonly filled?: boolean;
}) {
  const [pressed, setPressed] = useState<boolean | null>(null);
  const bodyId = useId();
  const guide = useContext(GuideSections);
  if (guide) {
    if (!guide.visible.includes(n)) return null;
    return (
      <section className="px-4 py-5 sm:px-6">
        <h3 className={guide.plain ? "sr-only" : "mb-4 text-[15px] font-semibold text-stone-900"}>{title}</h3>
        {children}
      </section>
    );
  }
  const badge = (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-900 text-[11px] font-semibold text-white">{n}</span>
  );
  if (!tag) {
    return (
      <section className="px-4 py-5 sm:px-6">
        <h3 className="mb-4 flex items-center gap-2.5 text-[15px] font-semibold text-stone-900">
          {badge}
          {title}
        </h3>
        {children}
      </section>
    );
  }
  const open = pressed ?? filled;
  return (
    <section className="px-4 sm:px-6">
      <h3 className="text-[15px] font-semibold text-stone-900">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setPressed(!open)}
          className={`flex min-h-14 w-full items-center gap-2.5 rounded-lg text-left ${focusRing}`}
        >
          {badge}
          <span className="min-w-0 flex-1">{title}</span>
          <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">{!open && filled ? "Filled in" : tag}</span>
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-stone-500 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      <div id={bodyId} hidden={!open} className="pb-5 pt-1">
        {children}
      </div>
    </section>
  );
}

function LineEditor({
  line,
  index,
  amount,
  onChange,
  onRemove,
}: {
  readonly line: InvoiceLine;
  readonly index: number;
  readonly amount: number;
  readonly onChange: (next: Partial<InvoiceLine>) => void;
  readonly onRemove: () => void;
}) {
  const showPartNumber = line.kind === "part";
  return (
    <li className="rounded-xl border border-stone-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`kind-${line.id}`}>Line {index + 1} type</label>
        <select
          id={`kind-${line.id}`}
          value={line.kind}
          onChange={(event) => onChange({ kind: event.target.value as InvoiceLine["kind"] })}
          className={`min-h-10 rounded-lg border border-stone-300 bg-stone-50 px-2 text-[13px] font-semibold text-stone-800 ${focusRing}`}
        >
          {(Object.keys(LINE_KIND_LABEL) as InvoiceLine["kind"][]).map((kind) => (
            <option key={kind} value={kind}>{LINE_KIND_LABEL[kind]}</option>
          ))}
        </select>
        <div className="min-w-0 flex-1 basis-48">
          <TextInput value={line.description} onChange={(v) => onChange({ description: v })} ariaLabel={`Line ${index + 1} description`} placeholder="Description" maxLength={120} compact />
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove line ${index + 1}`}
          className={`flex h-10 w-10 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <div className={`mt-2 grid gap-2 ${showPartNumber ? "grid-cols-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_auto]" : "grid-cols-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_auto]"} items-center`}>
        {showPartNumber ? (
          <TextInput value={line.partNumber} onChange={(v) => onChange({ partNumber: v })} ariaLabel={`Line ${index + 1} part number`} placeholder="Part no." maxLength={40} compact />
        ) : null}
        <NumberInput value={line.qty} onChange={(v) => onChange({ qty: v.replace(/-/g, "") })} suffix={QTY_UNIT[line.kind]} ariaLabel={`Line ${index + 1} ${line.kind === "labor" ? "hours" : "quantity"}`} placeholder="0" compact />
        <NumberInput value={line.price} onChange={(v) => onChange({ price: v })} prefix="$" suffix={line.kind === "labor" ? "/hr" : line.kind === "refrigerant" ? "/lb" : "each"} ariaLabel={`Line ${index + 1} ${line.kind === "labor" ? "rate" : "price"}`} placeholder="0.00" compact />
        <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          <label className="flex min-h-10 cursor-pointer items-center gap-1.5 text-xs font-medium text-stone-600">
            <input
              type="checkbox"
              checked={line.taxable}
              onChange={(event) => onChange({ taxable: event.target.checked })}
              className="h-4 w-4 accent-[#A4823A]"
            />
            Taxable
          </label>
          <span className="min-w-[84px] text-right text-sm font-semibold tabular-nums text-stone-900">{formatCents(amount)}</span>
        </div>
      </div>
    </li>
  );
}
