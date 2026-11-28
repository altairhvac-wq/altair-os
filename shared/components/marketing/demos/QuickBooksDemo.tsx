"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpenCheck, Check, CreditCard, Link2, Receipt } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { Toast, focusRing, useToast } from "@/shared/components/resources/tools/ToolControls";
import { DemoFrame, DemoStepper, StatusPill } from "@/shared/components/marketing/demos/DemoFrame";

/**
 * "Send an invoice to QuickBooks", the demo on /hvac-quickbooks-integration.
 *
 * Follows the product (docs/product/QUICKBOOKS_ONLINE.md, QuickBooksPanel,
 * QuickBooksSetupForm, InvoiceQuickBooksLabel): the owner connects on
 * Intuit's page, answers the same three questions, and from then on a
 * customer and price book items are created in QuickBooks on first use, an
 * invoice is sent once it leaves draft, and a payment is linked to it and
 * lands in the account picked at setup. One way only; nothing made in
 * QuickBooks is changed. The right-hand pane is a plain list of what arrives,
 * not a copy of QuickBooks' own screens.
 *
 * Every person and number is made up. Nothing leaves the browser.
 */

const TOOL_ID = "quickbooks-demo";

const STEPS = [
  { id: "connect", label: "Connect" },
  { id: "questions", label: "Three questions" },
  { id: "invoice", label: "Send an invoice" },
  { id: "payment", label: "Record the payment" },
] as const;

type StartMode = "with_open" | "today";
type LedgerKind = "Customer" | "Item" | "Invoice" | "Payment";
type LedgerRow = { readonly key: string; readonly kind: LedgerKind; readonly name: string; readonly detail: string; readonly amount?: string };

const COMPANY = "Wasatch Sample Mechanical";
const INCOME_ACCOUNTS = ["Services", "Sales of Product Income"] as const;
const DEPOSIT_ACCOUNTS = ["Undeposited Funds", "Business Checking"] as const;

const OPEN_INVOICES: readonly LedgerRow[] = [
  { key: "c-1038", kind: "Customer", name: "M. Example", detail: "Created from Altair" },
  { key: "i-1038", kind: "Invoice", name: "Invoice 1038", detail: "M. Example · still unpaid", amount: "$189.00" },
  { key: "c-1040", kind: "Customer", name: "Sample Dental Office", detail: "Already in QuickBooks, linked by email" },
  { key: "i-1040", kind: "Invoice", name: "Invoice 1040", detail: "Sample Dental Office · still unpaid", amount: "$640.00" },
];

const LINES = [
  { name: "Diagnostic visit", qty: "Qty 1", price: 129, taxed: false },
  { name: "Run capacitor 45/5", qty: "Qty 1", price: 98, taxed: true },
  { name: "Labor", qty: "1 hr", price: 135, taxed: false },
] as const;
const TAX_RATE = 0.0725;
const SUBTOTAL = LINES.reduce((sum, line) => sum + line.price, 0);
const TAX = Math.round(LINES.filter((line) => line.taxed).reduce((sum, line) => sum + line.price, 0) * TAX_RATE * 100) / 100;
const TOTAL = SUBTOTAL + TAX;
const usd = (value: number) => `$${value.toFixed(2)}`;

export function QuickBooksDemo() {
  const [step, setStep] = useState(0);
  const [startMode, setStartMode] = useState<StartMode>("with_open");
  const [income, setIncome] = useState<(typeof INCOME_ACCOUNTS)[number]>("Services");
  const [deposit, setDeposit] = useState<(typeof DEPOSIT_ACCOUNTS)[number]>("Undeposited Funds");
  const [method, setMethod] = useState<"Card" | "Check">("Card");
  const [ledger, setLedger] = useState<readonly LedgerRow[]>([]);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const toast = useToast();

  const interacted = useRef(false);
  useEffect(() => {
    if (interacted.current) trackEngagement("calculator_used", TOOL_ID);
  }, [step]);

  const arrive = (rows: readonly LedgerRow[]) => {
    setLedger((current) => [...rows, ...current]);
    setFresh(new Set(rows.map((row) => row.key)));
  };

  const connect = () => {
    setStep(1);
    toast.show(`Signed in to ${COMPANY}'s QuickBooks. Nothing is sent until you answer three questions.`);
  };
  const startSending = () => {
    if (startMode === "with_open") arrive(OPEN_INVOICES);
    setStep(2);
    toast.show(startMode === "with_open" ? "Sending started: the two unpaid invoices went first." : "Sending started. Only new work from today goes.");
  };
  const sendInvoice = () => {
    arrive([
      { key: "c-1042", kind: "Customer", name: "R. Sample", detail: "New customer, created on first use" },
      ...LINES.map((line) => ({ key: `item-${line.name}`, kind: "Item" as const, name: line.name, detail: `Price book item · counts toward ${income}` })),
      { key: "i-1042", kind: "Invoice", name: "Invoice 1042", detail: `R. Sample · sales tax ${usd(TAX)} checked`, amount: usd(TOTAL) },
    ]);
    setStep(3);
    toast.show("Invoice 1042 emailed to the customer and sent to QuickBooks.");
  };
  const recordPayment = () => {
    arrive([{ key: "p-1042", kind: "Payment", name: `${method} payment`, detail: `Applied to invoice 1042 · in ${deposit}`, amount: usd(TOTAL) }]);
    setStep(4);
    toast.show(`Payment recorded. Invoice 1042 is paid in Altair and in QuickBooks.`);
  };
  const reset = () => {
    setStep(0);
    setStartMode("with_open");
    setIncome("Services");
    setDeposit("Undeposited Funds");
    setMethod("Card");
    setLedger([]);
    setFresh(new Set());
  };

  const paid = step >= 4;
  const sent = step >= 3;
  const counts = ledger.reduce<Record<LedgerKind, number>>(
    (acc, row) => ({ ...acc, [row.kind]: acc[row.kind] + 1 }),
    { Customer: 0, Item: 0, Invoice: 0, Payment: 0 },
  );

  const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#A4823A] px-5 text-sm font-semibold text-[#080907] transition-colors hover:bg-[#C2A05A] ${focusRing}`;
  const choice = (active: boolean) =>
    `flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
      active ? "border-stone-900 bg-white" : "border-stone-200 bg-white hover:border-[#C2A05A]"
    }`;
  const select = `mt-1.5 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 ${focusRing}`;

  return (
    <DemoFrame
      id={TOOL_ID}
      icon={BookOpenCheck}
      title="Send an invoice to QuickBooks"
      subtitle="Connect once, answer three questions, then work as usual."
      onReset={reset}
      onInteract={() => {
        interacted.current = true;
      }}
    >
      <DemoStepper steps={STEPS} current={Math.min(step, STEPS.length)} onSelect={() => undefined} canSelect={() => false} />
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ---------------- Altair ---------------- */}
        <div className="min-w-0 border-b border-stone-200 p-4 sm:p-6 lg:border-b-0 lg:border-r">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">In Altair</p>

          {step === 0 ? (
            <div className="mt-3 rounded-2xl border border-stone-200 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-semibold text-stone-900">QuickBooks Online</p>
                <StatusPill tone="neutral">Not connected</StatusPill>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Customers, invoices and payments go from Altair into your QuickBooks on their own, so nobody types them twice. Altair only
                sends. It never changes anything you made in QuickBooks.
              </p>
              <button type="button" onClick={connect} className={`${button} mt-4`}>
                <Link2 aria-hidden="true" className="h-4 w-4" />
                Connect QuickBooks
              </button>
              <p className="mt-2 text-xs text-stone-500">You sign in on Intuit&apos;s own page. In this demo, the sign-in is skipped.</p>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="mt-3 space-y-5">
              <p className="text-sm text-stone-600">
                Signed in to <b className="text-stone-900">{COMPANY}</b>. Nothing is sent until you answer three questions.
              </p>
              <fieldset>
                <legend className="text-sm font-semibold text-stone-900">1. Where should Altair start?</legend>
                <div className="mt-2 grid gap-2">
                  {(
                    [
                      ["with_open", "From today, plus invoices still unpaid", "Your two unpaid invoices go to QuickBooks too."],
                      ["today", "From today only", "Use this if your bookkeeper already entered your open invoices in QuickBooks."],
                    ] as const
                  ).map(([value, title, text]) => (
                    <label key={value} className={choice(startMode === value)}>
                      <input
                        type="radio"
                        name="qbo-demo-start"
                        className="mt-1 accent-stone-900"
                        checked={startMode === value}
                        onChange={() => setStartMode(value)}
                      />
                      <span>
                        <span className="block text-sm font-semibold text-stone-900">{title}</span>
                        <span className="block text-xs leading-relaxed text-stone-600">{text}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block text-sm font-semibold text-stone-900">
                2. Which income account should your work count toward?
                <select className={select} value={income} onChange={(event) => setIncome(event.target.value as typeof income)}>
                  {INCOME_ACCOUNTS.map((account) => (
                    <option key={account}>{account}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-stone-900">
                3. Where should payments land?
                <select className={select} value={deposit} onChange={(event) => setDeposit(event.target.value as typeof deposit)}>
                  {DEPOSIT_ACCOUNTS.map((account) => (
                    <option key={account}>{account}</option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={startSending} className={button}>
                Start sending
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {step >= 2 ? (
            <div className="mt-3 rounded-2xl border border-stone-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-stone-900">Invoice 1042 · R. Sample</p>
                  <p className="text-xs text-stone-500">AC not cooling · completed today</p>
                </div>
                <StatusPill tone={paid ? "success" : sent ? "info" : "neutral"}>{paid ? "Paid" : sent ? "Sent" : "Draft"}</StatusPill>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {LINES.map((line) => (
                    <tr key={line.name} className="border-b border-stone-100">
                      <td className="px-4 py-2 text-stone-800">
                        {line.name}
                        <span className="block text-xs text-stone-500">
                          {line.qty}
                          {line.taxed ? " · taxable part" : ""}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-stone-800">{usd(line.price)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="px-4 pt-2 text-xs text-stone-500">Sales tax 7.25% on parts</td>
                    <td className="px-4 pt-2 text-right text-xs tabular-nums text-stone-500">{usd(TAX)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 pb-3 pt-1 font-semibold text-stone-900">Total</td>
                    <td className="px-4 pb-3 pt-1 text-right font-semibold tabular-nums text-stone-900">{usd(TOTAL)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="border-t border-stone-200 px-4 py-3">
                {sent ? (
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                    <span aria-hidden="true">✓</span> In QuickBooks · sent just now
                  </p>
                ) : null}
                {step === 2 ? (
                  <button type="button" onClick={sendInvoice} className={button}>
                    <Receipt aria-hidden="true" className="h-4 w-4" />
                    Send invoice
                  </button>
                ) : null}
                {step === 3 ? (
                  <div className="mt-3 flex flex-wrap items-end gap-3">
                    <label className="text-xs font-semibold text-stone-700">
                      Paid by
                      <select className={`${select} w-36`} value={method} onChange={(event) => setMethod(event.target.value as "Card" | "Check")}>
                        <option>Card</option>
                        <option>Check</option>
                      </select>
                    </label>
                    <button type="button" onClick={recordPayment} className={button}>
                      <CreditCard aria-hidden="true" className="h-4 w-4" />
                      Record {usd(TOTAL)} payment
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* ---------------- what arrives in QuickBooks ---------------- */}
        <div className="min-w-0 bg-stone-50 p-4 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">What arrives in QuickBooks Online</p>
          {ledger.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
              {step === 0 ? "Not connected yet." : "Nothing sent yet. Altair waits for your three answers."}
            </p>
          ) : (
            <ul className="mt-3 space-y-2" aria-live="polite">
              {ledger.map((row) => (
                <li
                  key={row.key}
                  className={`flex items-start justify-between gap-3 rounded-xl border bg-white px-3.5 py-2.5 transition-colors ${
                    fresh.has(row.key) ? "border-[#C2A05A]" : "border-stone-200"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-600">{row.kind}</span>
                      <span className="truncate text-sm font-semibold text-stone-900">{row.name}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-stone-500">
                      {row.key === "i-1042" && paid ? `R. Sample · paid in full` : row.detail}
                    </span>
                  </span>
                  {row.amount ? (
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-stone-900">
                      {row.key === "i-1042" && paid ? "$0.00 due" : row.amount}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {paid ? (
            <div className="mt-4 rounded-xl bg-[#0d0f0c] px-4 py-3 text-sm text-[#f3ebdd]">
              <p className="flex items-center gap-2 font-semibold text-[#fff9ea]">
                <Check aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" />
                Nothing typed twice.
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#c9bfae]">
                Altair sent {counts.Invoice} {counts.Invoice === 1 ? "invoice" : "invoices"} and {counts.Payment}{" "}
                {counts.Payment === 1 ? "payment" : "payments"}, with the customers and items they needed, and reused the customer
                already in QuickBooks instead of making a second one.
              </p>
            </div>
          ) : null}
        </div>
      </div>
      <Toast message={toast.message} />
    </DemoFrame>
  );
}
