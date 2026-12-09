"use client";

import { useEffect, useRef, useState } from "react";
import { FilePlus2, Printer, RotateCcw } from "lucide-react";
import { ProposalSheet } from "@/shared/components/resources/proposal/ProposalSheet";
import { Field, NumberInput, Segmented, TextArea, TextInput, Toast, ToolButton, readStorage, removeStorage, useToast, writeStorage } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { PROPOSAL_BLANK, PROPOSAL_SAMPLE, PROPOSAL_TIERS, proposalReady, type ProposalDoc, type ProposalOption } from "@/shared/lib/resources/proposal";

/**
 * The good-better-best proposal builder: type the job and three options on
 * the left, watch the one-page proposal on the right, print it or save it as
 * a PDF.
 *
 * It opens on a made-up sample so the finished page is visible at once.
 * Everything typed is kept in this browser (localStorage) and is never sent
 * anywhere; the only signals are button presses by name.
 */

const SHEET_WIDTH = 816;
const STORAGE_KEY = "altair-proposal:draft";
const TIER_OPTIONS = PROPOSAL_TIERS.map((tier, index) => ({ value: String(index), label: tier }));
const RECOMMEND_OPTIONS = [...PROPOSAL_TIERS.map((tier, index) => ({ value: String(index), label: tier })), { value: "-1", label: "None" }];

function isDoc(value: unknown): value is ProposalDoc {
  if (!value || typeof value !== "object") return false;
  const doc = value as Partial<ProposalDoc>;
  return (
    typeof doc.company === "string" &&
    typeof doc.job === "string" &&
    typeof doc.everyOption === "string" &&
    typeof doc.terms === "string" &&
    typeof doc.recommended === "number" &&
    Array.isArray(doc.options) &&
    doc.options.length === 3 &&
    doc.options.every((option) => option && typeof option.name === "string" && typeof option.price === "string" && typeof option.includes === "string")
  );
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function ProposalBuilder() {
  const [doc, setDoc] = useState<ProposalDoc>(PROPOSAL_SAMPLE);
  const [isSample, setIsSample] = useState(true);
  const [tab, setTab] = useState("0");
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(1056);
  const frameRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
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

  const change = (next: ProposalDoc) => {
    setDoc(next);
    setIsSample(false);
    writeStorage(STORAGE_KEY, next);
  };
  const set = <K extends keyof ProposalDoc>(key: K, value: ProposalDoc[K]) => change({ ...doc, [key]: value });
  const setOption = (index: number, key: keyof ProposalOption, value: string) => {
    const options = doc.options.map((option, i) => (i === index ? { ...option, [key]: value } : option)) as unknown as ProposalDoc["options"];
    change({ ...doc, options });
  };

  const startBlank = () => {
    trackEngagement("cta_click", "tool-proposal-start-blank", { repeat: true });
    // The company block is kept: it is the same on every proposal.
    change({ ...PROPOSAL_BLANK, company: isSample ? "" : doc.company, phone: isSample ? "" : doc.phone, license: isSample ? "" : doc.license, date: today() });
    setTab("0");
    toast.show("Blank proposal. Your company details were kept.");
  };
  const loadSample = () => {
    trackEngagement("cta_click", "tool-proposal-load-sample", { repeat: true });
    removeStorage(STORAGE_KEY);
    setDoc(PROPOSAL_SAMPLE);
    setIsSample(true);
    setTab("0");
    toast.show("The sample is back. Nothing was saved.");
  };
  const print = () => {
    trackEngagement("cta_click", `tool-proposal-print-${isSample ? "sample" : "own"}`, { repeat: true });
    window.print();
  };

  const index = Number(tab);
  const option = doc.options[index];
  const ready = proposalReady(doc);

  return (
    <div id="proposal" className="scroll-mt-28">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)] print:hidden">
        <form className="min-w-0 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="Proposal details">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <ToolButton variant="primary" icon={Printer} onClick={print}>
              Print / save as PDF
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
                ? "This is a made-up sample. Type over anything, or start blank. Your work is kept in this browser only."
                : ready
                  ? "Saved in this browser as you type. Nothing is sent to us."
                  : "Add the job and at least two priced options, then print. Saved in this browser as you type."}
            </p>
          </div>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">1. Your company</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Company name" className="sm:col-span-2">
                {({ id }) => <TextInput id={id} value={doc.company} onChange={(value) => set("company", value)} placeholder="Your company" maxLength={60} autoComplete="organization" />}
              </Field>
              <Field label="Phone">{({ id }) => <TextInput id={id} value={doc.phone} onChange={(value) => set("phone", value)} placeholder="(555) 555-0100" maxLength={30} autoComplete="tel" type="tel" />}</Field>
              <Field label="License number" hint="Optional.">
                {({ id }) => <TextInput id={id} value={doc.license} onChange={(value) => set("license", value)} maxLength={40} />}
              </Field>
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">2. The customer and the job</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Customer">{({ id }) => <TextInput id={id} value={doc.customer} onChange={(value) => set("customer", value)} maxLength={60} />}</Field>
              <Field label="Address">{({ id }) => <TextInput id={id} value={doc.address} onChange={(value) => set("address", value)} maxLength={90} />}</Field>
              <Field label="The job" hint="One line, in the customer's words." className="sm:col-span-2">
                {({ id }) => <TextInput id={id} value={doc.job} onChange={(value) => set("job", value)} placeholder="Replace the air conditioner and furnace" maxLength={70} />}
              </Field>
              <Field label="Date">{({ id }) => <TextInput id={id} value={doc.date} onChange={(value) => set("date", value)} type="date" />}</Field>
              <Field label="Prices hold for" hint="Days from the date.">
                {({ id }) => <NumberInput id={id} value={doc.validDays} onChange={(value) => set("validDays", value)} suffix="days" />}
              </Field>
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">3. The three options</legend>
            <Segmented label="Option to edit" value={tab} options={TIER_OPTIONS} onChange={setTab} />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label={`Name for ${PROPOSAL_TIERS[index]}`} hint="Your own name for it.">
                {({ id }) => <TextInput id={id} value={option.name} onChange={(value) => setOption(index, "name", value)} placeholder={["Dependable", "Comfort", "Premium"][index]} maxLength={28} />}
              </Field>
              <Field label="Price" hint="Installed, all in.">
                {({ id }) => <NumberInput id={id} value={option.price} onChange={(value) => setOption(index, "price", value)} prefix="$" />}
              </Field>
              <Field label="Equipment" hint="One line: what is being installed." className="sm:col-span-2">
                {({ id }) => <TextInput id={id} value={option.equipment} onChange={(value) => setOption(index, "equipment", value)} maxLength={90} />}
              </Field>
              <Field label="What this option includes" hint="One item per line. Say what it does for them, not only the part." className="sm:col-span-2">
                {({ id }) => <TextArea id={id} value={option.includes} onChange={(value) => setOption(index, "includes", value)} rows={5} maxLength={420} />}
              </Field>
              <Field label="Warranty" hint="Optional." className="sm:col-span-2">
                {({ id }) => <TextInput id={id} value={option.warranty} onChange={(value) => setOption(index, "warranty", value)} maxLength={70} />}
              </Field>
            </div>
            <div className="mt-4 border-t border-stone-200 pt-4">
              <p className="text-[13px] font-medium text-stone-800">Which one do you recommend?</p>
              <div className="mt-1.5">
                <Segmented label="Recommended option" value={String(doc.recommended)} options={RECOMMEND_OPTIONS} onChange={(value) => set("recommended", Number(value))} />
              </div>
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">4. On every option</legend>
            <div className="space-y-3">
              <Field label="Every option includes" hint="One item per line: removal, permit, start-up, your labor warranty.">
                {({ id }) => <TextArea id={id} value={doc.everyOption} onChange={(value) => set("everyOption", value)} rows={5} maxLength={420} />}
              </Field>
              <Field label="Terms" hint="Deposit, when the balance is due, what is not included.">
                {({ id }) => <TextArea id={id} value={doc.terms} onChange={(value) => set("terms", value)} rows={4} maxLength={420} />}
              </Field>
            </div>
          </fieldset>
        </form>

        <div className="min-w-0 xl:sticky xl:top-24 xl:self-start">
          <div ref={frameRef} className="mx-auto w-full max-w-[816px]">
            <div className="overflow-hidden rounded-md bg-white shadow-[0_18px_44px_-18px_rgba(28,25,23,0.4)] ring-1 ring-stone-200" style={{ height: sheetHeight * scale }}>
              <div ref={sheetRef} className="origin-top-left" style={{ width: SHEET_WIDTH, transform: `scale(${scale})` }}>
                <ProposalSheet doc={doc} />
              </div>
            </div>
            <p className="mt-2 text-center text-xs text-stone-500">{isSample ? "A made-up sample. This is the page that prints." : "This is the page that prints."}</p>
          </div>
        </div>
      </div>

      {/* The sheet alone for the printer, drawn at its design width and scaled to the page between the site's 12 mm print margins. */}
      <div className="hidden print:block [zoom:0.885]">
        <ProposalSheet doc={doc} print />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
