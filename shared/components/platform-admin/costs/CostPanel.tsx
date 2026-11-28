"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, X, Paperclip, RefreshCw } from "lucide-react";
import {
  cancelCompanyCostBillAction,
  createCompanyCostAction,
  deleteCompanyCostAction,
  deleteCompanyCostBillAction,
  fillCompanyCostsNowAction,
  prepareCompanyCostReceiptUploadAction,
  updateCompanyCostAction,
  type CompanyCostActionResult,
} from "@/app/actions/platform-company-costs";
import { createClient } from "@/lib/supabase/client";
import { COMPANY_FILES_BUCKET } from "@/lib/storage/company-files";
import { ModalPortal } from "@/shared/components/ui/ModalPortal";
import { AltairConfirmDialog } from "@/shared/design-system/dialog";
import { useDialogFocusTrap } from "@/shared/hooks/useDialogFocusTrap";
import { useScrollLock, useSheetEscape } from "@/shared/hooks/useScrollLock";
import { formatCostDate } from "@/shared/lib/company-costs/schedule";
import {
  COMPANY_COST_CATEGORIES,
  COMPANY_COST_LIMITS,
  COMPANY_COST_RECEIPT_MAX_BYTES,
  COMPANY_COST_REPEATS,
  COMPANY_COSTS_RECEIPT_PATH,
  isCompanyCostReceiptMimeType,
  parseAmountToCents,
  type CompanyCostReceiptInput,
  type CompanyCostRepeat,
} from "@/shared/types/company-costs";

/**
 * The "Add a cost" panel and everything that opens it: a drawer on the right
 * on a computer, the whole screen on a phone. The same panel edits a cost.
 *
 * Every button here calls a Server Action in
 * app/actions/platform-company-costs.ts, and each of those checks for a
 * platform admin itself. Nothing in this file is the authorisation.
 *
 * A receipt is uploaded only when Save is pressed: first a one-object upload
 * grant from the server, then the file goes straight to private storage,
 * then the cost is saved with it.
 */

export type CostPanelRecord = {
  id: string;
  billId: string | null;
  cadence: "monthly" | "yearly" | null;
  paidOn: string;
  paidTo: string;
  category: string;
  amountCents: number;
  amountOverridden: boolean;
  note: string | null;
  receiptName: string | null;
  hasReceipt: boolean;
};

export type CostPanelBill = {
  id: string;
  amountCents: number;
  cadence: "monthly" | "yearly";
  startsOn: string;
  cancelledOn: string | null;
};

export type CostSuggestion = { name: string; category: string };

type PanelMode = { kind: "add" } | { kind: "edit"; record: CostPanelRecord };

type CostPanelContextValue = {
  openAdd: () => void;
  openEdit: (record: CostPanelRecord) => void;
  notify: (message: string) => void;
};

const CostPanelContext = createContext<CostPanelContextValue | null>(null);

function useCostPanel(): CostPanelContextValue {
  const value = useContext(CostPanelContext);
  if (!value) throw new Error("Cost panel controls must be inside CostPanelProvider.");
  return value;
}

const ink = "text-[#17130E]";
const muted = "text-[#6B6255]";
/** Shared box styling; each control adds its own height and type size (16px or more, so phones don't zoom). */
const inputBase =
  "block w-full min-w-0 rounded-xl border border-[rgba(119,89,27,0.24)] bg-white px-3.5 text-[#17130E] outline-none transition-colors placeholder:text-[#9A8F7E] hover:border-[rgba(119,89,27,0.4)] focus-visible:border-[#A4823A] focus-visible:ring-2 focus-visible:ring-[#C2A05A]/35 disabled:bg-[#F5F0E4] disabled:text-[#6B6255]";
const inputClass = `${inputBase} min-h-12 text-base`;
const amountInputClass = `${inputBase} min-h-14 pl-9 text-2xl font-bold tabular-nums`;
const labelClass = "mb-1.5 block text-sm font-semibold text-[#17130E]";
const goldButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#C2A05A] px-4 text-sm font-semibold text-[#17130E] shadow-[0_1px_2px_rgba(119,89,27,0.25)] transition-colors hover:bg-[#B8944C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77591B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const plainButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[rgba(119,89,27,0.24)] bg-white px-4 text-sm font-semibold text-[#17130E] transition-colors hover:bg-[#F5F0E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77591B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const dangerLink =
  "inline-flex min-h-10 items-center rounded-lg px-2 text-sm font-semibold text-[#B42318] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B42318] disabled:opacity-60";

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

/** Windows reports no type for HEIC photos; the extension decides then. */
function receiptMimeType(file: File): string {
  const reported = file.type.toLowerCase();
  if (reported) return reported;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? "";
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/* =================================================================== provider */

export function CostPanelProvider({
  today,
  suggestions,
  bills,
  children,
}: {
  today: string;
  suggestions: CostSuggestion[];
  bills: CostPanelBill[];
  children: ReactNode;
}) {
  const [mode, setMode] = useState<PanelMode | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 6000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const value = useMemo<CostPanelContextValue>(
    () => ({
      openAdd: () => setMode({ kind: "add" }),
      openEdit: (record) => setMode({ kind: "edit", record }),
      notify: (text) => setMessage(text),
    }),
    [],
  );

  return (
    <CostPanelContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 sm:bottom-6">
        {message ? (
          <p className="pointer-events-auto max-w-md rounded-xl bg-[#17130E] px-4 py-3 text-sm font-medium text-[#FFF9EA] shadow-lg">
            {message}
          </p>
        ) : null}
      </div>
      {mode ? (
        <CostPanel
          key={mode.kind === "edit" ? mode.record.id : "add"}
          mode={mode}
          today={today}
          suggestions={suggestions}
          bill={mode.kind === "edit" && mode.record.billId ? (bills.find((bill) => bill.id === mode.record.billId) ?? null) : null}
          onClose={() => setMode(null)}
          onDone={(text) => {
            setMode(null);
            setMessage(text);
          }}
        />
      ) : null}
    </CostPanelContext.Provider>
  );
}

/* ==================================================================== buttons */

export function AddCostButton({ className = "", label = "Add a cost" }: { className?: string; label?: string }) {
  const { openAdd } = useCostPanel();
  return (
    <button type="button" onClick={openAdd} className={`${goldButton} ${className}`} data-testid="company-costs-add">
      <Plus className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

/** A whole list row that opens the cost in the panel. */
export function EditCostButton({ record, children, className = "" }: { record: CostPanelRecord; children: ReactNode; className?: string }) {
  const { openEdit } = useCostPanel();
  return (
    <button
      type="button"
      onClick={() => openEdit(record)}
      className={`block w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A4823A] ${className}`}
    >
      {children}
    </button>
  );
}

export function FillNowButton() {
  const { notify } = useCostPanel();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={plainButton}
      onClick={async () => {
        setPending(true);
        const result = await fillCompanyCostsNowAction();
        setPending(false);
        notify(result.error ?? result.success ?? "Done.");
      }}
    >
      <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
      Add them now
    </button>
  );
}

/* ====================================================================== panel */

type Confirming = null | "delete" | "cancel_bill" | "delete_bill";

function CostPanel({
  mode,
  today,
  suggestions,
  bill,
  onClose,
  onDone,
}: {
  mode: PanelMode;
  today: string;
  suggestions: CostSuggestion[];
  bill: CostPanelBill | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const record = mode.kind === "edit" ? mode.record : null;
  const repeating = Boolean(record?.billId);
  const titleId = useId();
  const descriptionId = useId();
  const fieldId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [amount, setAmount] = useState(record ? centsToInput(record.amountCents) : "");
  const [paidTo, setPaidTo] = useState(record?.paidTo ?? "");
  const [category, setCategory] = useState(record?.category ?? "");
  const [paidOn, setPaidOn] = useState(record?.paidOn ?? today);
  const [repeats, setRepeats] = useState<CompanyCostRepeat>(record ? (record.cadence ?? "once") : "once");
  const [note, setNote] = useState(record?.note ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [scope, setScope] = useState<"this" | "onward">("this");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);

  useScrollLock(true);
  useSheetEscape(() => {
    if (!pending) onClose();
  }, confirming === null);
  useDialogFocusTrap(panelRef, "data-altair-dialog-initial-focus", confirming === null);

  const matches = useMemo(() => {
    const typed = paidTo.trim().toLowerCase();
    return suggestions
      .filter((entry) => entry.name.toLowerCase() !== typed && (!typed || entry.name.toLowerCase().includes(typed)))
      .slice(0, 5);
  }, [paidTo, suggestions]);

  const anchorDay = Number(paidOn.slice(8, 10));
  const repeatHint =
    repeats === "monthly"
      ? `Altair adds it again each month on the same day, so you only enter it once.${anchorDay > 28 ? " In shorter months it's added on the last day." : ""}`
      : repeats === "yearly"
        ? "Altair adds it again each year on the same date, so you only enter it once."
        : "Recorded once.";

  function chooseFile(next: File | null) {
    setError(null);
    if (!next) return;
    if (!isCompanyCostReceiptMimeType(receiptMimeType(next))) {
      setError("Receipts can be a PDF or a photo (JPG, PNG, WEBP or HEIC).");
      return;
    }
    if (next.size <= 0 || next.size > COMPANY_COST_RECEIPT_MAX_BYTES) {
      setError("Receipts can be up to 10 MB.");
      return;
    }
    setFile(next);
    setRemoveReceipt(false);
  }

  async function uploadReceipt(chosen: File): Promise<CompanyCostReceiptInput | { error: string }> {
    const mimeType = receiptMimeType(chosen);
    const grant = await prepareCompanyCostReceiptUploadAction({ fileName: chosen.name, mimeType, sizeBytes: chosen.size });
    if (grant.error || !grant.path || !grant.token) return { error: grant.error ?? "The receipt could not be uploaded." };
    const { error: uploadError } = await createClient()
      .storage.from(COMPANY_FILES_BUCKET)
      .uploadToSignedUrl(grant.path, grant.token, chosen, { contentType: mimeType, upsert: false });
    if (uploadError) return { error: "The receipt could not be uploaded. Check your connection and try again." };
    return { path: grant.path, name: chosen.name, mimeType, sizeBytes: chosen.size };
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (parseAmountToCents(amount) == null) {
      setError("Enter an amount in dollars, like 20 or 49.99 (up to $1,000,000).");
      return;
    }
    if (!paidTo.trim()) {
      setError("Who did you pay? Enter a name, like Vercel.");
      return;
    }
    if (!category) {
      setError("Choose a category.");
      return;
    }
    setPending(true);
    try {
      let receipt: CompanyCostReceiptInput | null = null;
      if (file) {
        const uploaded = await uploadReceipt(file);
        if ("error" in uploaded) {
          setError(uploaded.error);
          return;
        }
        receipt = uploaded;
      }
      const cost = { amount, paidTo, category, paidOn, repeats, note };
      const result: CompanyCostActionResult = record
        ? await updateCompanyCostAction({
            costId: record.id,
            cost,
            scope: repeating ? scope : "this",
            receipt: receipt ? { replace: receipt } : removeReceipt ? { replace: null } : { keep: true },
          })
        : await createCompanyCostAction({ cost, receipt });
      if (result.error) {
        setError(result.error);
        return;
      }
      onDone(result.success ?? "Saved.");
    } catch {
      setError("That didn't save. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function runConfirmed(kind: Exclude<Confirming, null>) {
    if (!record) return;
    setPending(true);
    setError(null);
    try {
      const action =
        kind === "delete" ? deleteCompanyCostAction : kind === "cancel_bill" ? cancelCompanyCostBillAction : deleteCompanyCostBillAction;
      const result = await action({ costId: record.id });
      if (result.error) {
        setConfirming(null);
        setError(result.error);
        return;
      }
      onDone(result.success ?? "Done.");
    } catch {
      setConfirming(null);
      setError("That didn't go through. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const currentYear = today.slice(0, 4);
  const cadenceWord = record?.cadence === "yearly" ? "year" : "month";

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* The dimmed page behind the drawer; a click on it closes the panel
            (Escape and the X do too). Not a tab stop: the X is the control. */}
        <div
          aria-hidden="true"
          onClick={() => {
            if (!pending) onClose();
          }}
          className="absolute inset-0 hidden sm:block"
          style={{ backgroundColor: "rgba(23, 19, 14, 0.42)" }}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          tabIndex={-1}
          data-testid="company-costs-panel"
          className="relative flex h-[100dvh] w-full flex-col bg-[#FFFDF8] shadow-[0_0_40px_rgba(23,19,14,0.25)] outline-none sm:max-w-[30rem] sm:border-l sm:border-[rgba(119,89,27,0.16)]"
        >
          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
            <div className="min-w-0">
              <h2 id={titleId} className={`text-xl font-bold ${ink}`}>
                {record ? `Edit ${record.paidTo}` : "Add a cost"}
              </h2>
              <p id={descriptionId} className={`mt-1 text-sm ${muted}`}>
                {record
                  ? repeating
                    ? `Paid ${formatCostDate(record.paidOn, currentYear)}. Repeats every ${cadenceWord}.`
                    : `Paid ${formatCostDate(record.paidOn, currentYear)}.`
                  : "Four boxes, then Save. Add a receipt now or later."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              aria-label="Close"
              className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#4F4638] hover:bg-[#F5F0E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4823A]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={save} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6">
              {repeating ? (
                <fieldset>
                  <legend className={labelClass}>Change</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["this", `Just this ${cadenceWord}`],
                        ["onward", `This ${cadenceWord} and after`],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold ${
                          scope === key ? "border-[#17130E] bg-white ring-1 ring-[#17130E]" : "border-[rgba(119,89,27,0.24)] bg-white text-[#4F4638]"
                        }`}
                      >
                        <input type="radio" name="scope" value={key} checked={scope === key} onChange={() => setScope(key)} className="sr-only" />
                        {label}
                      </label>
                    ))}
                  </div>
                  <p className={`mt-1.5 text-xs ${muted}`}>
                    {scope === "this"
                      ? `Prices change: this changes only the ${formatCostDate(record!.paidOn, currentYear)} charge.`
                      : "Changes this charge, the ones after it, and every one still to come."}
                  </p>
                </fieldset>
              ) : null}

              <div>
                <label htmlFor={`${fieldId}-amount`} className={labelClass}>
                  Amount
                </label>
                <div className="relative">
                  <span className={`pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-2xl font-bold ${ink}`} aria-hidden="true">
                    $
                  </span>
                  <input
                    id={`${fieldId}-amount`}
                    data-altair-dialog-initial-focus
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.00"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className={amountInputClass}
                  />
                </div>
                {record?.amountOverridden && scope === "this" ? (
                  <p className={`mt-1.5 text-xs ${muted}`}>This {cadenceWord}&apos;s amount was changed on its own.</p>
                ) : null}
              </div>

              <div>
                <label htmlFor={`${fieldId}-paid-to`} className={labelClass}>
                  Paid to
                </label>
                <input
                  id={`${fieldId}-paid-to`}
                  value={paidTo}
                  maxLength={COMPANY_COST_LIMITS.paidTo.max}
                  autoComplete="off"
                  placeholder="Vercel"
                  onChange={(event) => setPaidTo(event.target.value)}
                  className={inputClass}
                />
                {matches.length > 0 ? (
                  <>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {matches.map((entry) => (
                        <button
                          key={entry.name}
                          type="button"
                          onClick={() => {
                            setPaidTo(entry.name);
                            if (!category) setCategory(entry.category);
                          }}
                          className="inline-flex min-h-9 items-center rounded-full bg-[#EFE8D8] px-3 text-sm font-medium text-[#17130E] hover:bg-[#E6DCC6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4823A]"
                        >
                          {entry.name}
                        </button>
                      ))}
                    </div>
                    <p className={`mt-1.5 text-xs ${muted}`}>Names you&apos;ve used before come up first.</p>
                  </>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor={`${fieldId}-category`} className={labelClass}>
                    Category
                  </label>
                  <select
                    id={`${fieldId}-category`}
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className={`${inputClass} pr-8`}
                  >
                    <option value="" disabled>
                      Choose one
                    </option>
                    {COMPANY_COST_CATEGORIES.map((entry) => (
                      <option key={entry.key} value={entry.key}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label htmlFor={`${fieldId}-date`} className={labelClass}>
                    Date paid
                  </label>
                  <input
                    id={`${fieldId}-date`}
                    type="date"
                    value={paidOn}
                    min={COMPANY_COST_LIMITS.earliestDate}
                    max={today}
                    disabled={repeating && scope === "onward"}
                    onChange={(event) => setPaidOn(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <fieldset>
                <legend className={labelClass}>Does it repeat?</legend>
                <div className="grid grid-cols-3 gap-2">
                  {COMPANY_COST_REPEATS.map((entry) => {
                    const active = repeats === entry.key;
                    return (
                      <label
                        key={entry.key}
                        className={`flex min-h-12 items-center justify-center rounded-xl border px-1 text-center text-sm font-semibold ${
                          record ? "cursor-default" : "cursor-pointer"
                        } ${
                          active
                            ? "border-[#17130E] bg-white text-[#17130E] ring-1 ring-[#17130E]"
                            : `border-[rgba(119,89,27,0.24)] bg-white ${record ? "text-[#A89F90]" : "text-[#17130E] hover:bg-[#FBF7EF]"}`
                        }`}
                      >
                        <input
                          type="radio"
                          name="repeats"
                          value={entry.key}
                          checked={active}
                          disabled={Boolean(record)}
                          onChange={() => setRepeats(entry.key)}
                          className="sr-only"
                        />
                        {entry.label}
                      </label>
                    );
                  })}
                </div>
                <p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>
                  {record ? "To change how it repeats, delete it and add it again." : repeatHint}
                </p>
              </fieldset>

              <div>
                <span className={labelClass}>
                  Receipt <span className={`font-normal ${muted}`}>(optional)</span>
                </span>
                {record?.hasReceipt && !file && !removeReceipt ? (
                  <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(119,89,27,0.18)] bg-white px-3 py-2 text-sm">
                    <Paperclip className="h-4 w-4 shrink-0 text-[#77591B]" aria-hidden="true" />
                    <a
                      href={`${COMPANY_COSTS_RECEIPT_PATH}/${record.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 truncate font-semibold text-[#77591B] underline-offset-2 hover:underline"
                    >
                      {record.receiptName ?? "Receipt"}
                    </a>
                    <button type="button" onClick={() => setRemoveReceipt(true)} className="text-sm font-semibold text-[#4F4638] underline-offset-2 hover:underline">
                      Remove
                    </button>
                  </div>
                ) : null}
                <label
                  htmlFor={`${fieldId}-receipt`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    chooseFile(event.dataTransfer.files?.[0] ?? null);
                  }}
                  className={`flex min-h-16 cursor-pointer items-center justify-center rounded-xl border border-dashed px-4 py-4 text-center text-sm ${
                    dragging ? "border-[#77591B] bg-[#F5EBD3]" : "border-[rgba(119,89,27,0.35)] bg-[#FBF8F1]"
                  } text-[#4F4638] focus-within:ring-2 focus-within:ring-[#A4823A]`}
                >
                  {file ? (
                    <span className="min-w-0 truncate font-semibold text-[#17130E]">{file.name}</span>
                  ) : (
                    <span>
                      {record?.hasReceipt && !removeReceipt ? "Replace it: drop a file here, or " : "Drop a PDF or photo here, or "}
                      <strong className="font-semibold text-[#17130E] sm:hidden">take a photo</strong>
                      <strong className="hidden font-semibold text-[#17130E] sm:inline">choose a file</strong>
                    </span>
                  )}
                  <input
                    ref={fileRef}
                    id={`${fieldId}-receipt`}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    className="sr-only"
                    onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                  />
                </label>
                {file ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                    className="mt-1.5 text-sm font-semibold text-[#4F4638] underline-offset-2 hover:underline"
                  >
                    Don&apos;t add this file
                  </button>
                ) : removeReceipt ? (
                  <p className={`mt-1.5 text-xs ${muted}`}>
                    The receipt will be removed when you save.{" "}
                    <button type="button" onClick={() => setRemoveReceipt(false)} className="font-semibold text-[#17130E] underline-offset-2 hover:underline">
                      Keep it
                    </button>
                  </p>
                ) : (
                  <p className={`mt-1.5 text-xs ${muted}`}>PDF, JPG, PNG, WEBP or HEIC, up to 10 MB. Only you can open it.</p>
                )}
              </div>

              <div>
                <label htmlFor={`${fieldId}-note`} className={labelClass}>
                  Note <span className={`font-normal ${muted}`}>(optional)</span>
                </label>
                <input
                  id={`${fieldId}-note`}
                  value={note}
                  maxLength={COMPANY_COST_LIMITS.note.max}
                  placeholder="Voice for School videos"
                  onChange={(event) => setNote(event.target.value)}
                  className={inputClass}
                />
              </div>

              {record ? (
                <div className="space-y-1 border-t border-[rgba(119,89,27,0.14)] pt-4">
                  {repeating && bill && !bill.cancelledOn ? (
                    <button type="button" disabled={pending} onClick={() => setConfirming("cancel_bill")} className={plainButton + " w-full"}>
                      Cancelled this subscription
                    </button>
                  ) : null}
                  {repeating && bill?.cancelledOn ? (
                    <p className={`text-sm ${muted}`}>Cancelled {formatCostDate(bill.cancelledOn, currentYear)}. Nothing more is added.</p>
                  ) : null}
                  <div className="flex flex-wrap gap-x-2 pt-2">
                    <button type="button" disabled={pending} onClick={() => setConfirming("delete")} className={dangerLink}>
                      {repeating ? `Delete this ${cadenceWord}` : "Delete this cost"}
                    </button>
                    {repeating ? (
                      <button type="button" disabled={pending} onClick={() => setConfirming("delete_bill")} className={dangerLink}>
                        Delete the whole bill
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="border-t border-[rgba(119,89,27,0.14)] bg-[#FFFDF8] px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
              {error ? (
                <p role="alert" className="mb-2 rounded-lg bg-[#F9EEEC] px-3 py-2 text-sm font-medium text-[#9F1D14]">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-3">
                <button type="submit" disabled={pending} className={`${goldButton} min-h-12 flex-1 text-base`}>
                  {pending ? "Saving…" : record ? "Save changes" : "Save cost"}
                </button>
                <button type="button" disabled={pending} onClick={onClose} className={`${plainButton} min-h-12 text-base`}>
                  Cancel
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <AltairConfirmDialog
        open={confirming === "delete"}
        onOpenChange={(open) => (open ? null : setConfirming(null))}
        title={repeating ? `Delete the ${formatCostDate(record?.paidOn ?? today, currentYear)} charge?` : `Delete ${record?.paidTo ?? "this cost"}?`}
        description={
          repeating
            ? `Only this ${cadenceWord} is removed, with its receipt. Altair won't add it back. The bill keeps repeating.`
            : "The cost and its receipt are removed for good."
        }
        confirmLabel={repeating ? `Delete this ${cadenceWord}` : "Delete cost"}
        destructive
        pending={pending}
        onConfirm={() => void runConfirmed("delete")}
      />
      <AltairConfirmDialog
        open={confirming === "cancel_bill"}
        onOpenChange={(open) => (open ? null : setConfirming(null))}
        title={`Cancelled ${record?.paidTo ?? "this subscription"}?`}
        description="Altair stops adding it from today. Every charge so far stays in your costs."
        confirmLabel="Yes, it's cancelled"
        pending={pending}
        onConfirm={() => void runConfirmed("cancel_bill")}
      />
      <AltairConfirmDialog
        open={confirming === "delete_bill"}
        onOpenChange={(open) => (open ? null : setConfirming(null))}
        title={`Delete every charge of ${record?.paidTo ?? "this bill"}?`}
        description="For a bill added by mistake: every month of it and their receipts are removed. To keep the history, use Cancelled this subscription instead."
        confirmLabel="Delete the whole bill"
        destructive
        pending={pending}
        onConfirm={() => void runConfirmed("delete_bill")}
      />
    </ModalPortal>
  );
}
