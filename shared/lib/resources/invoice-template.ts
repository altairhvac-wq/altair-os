/**
 * The downloadable HVAC invoice template: what is on it, blank and as the
 * filled-in service call the Invoice Builder page uses as its example.
 *
 * Pure: no imports, so the verifier can load it directly.
 *
 * ============ WHY IT EXISTS (2026-12-04) ============
 * People searching "hvac invoice template" want a file: every result on
 * page one hands over Word, Excel or PDF. The Invoice Builder page had the
 * builder and a printable blank, but no file to download. These are the
 * same fields the builder has, in the order they print.
 *
 * The example is the builder's own sample invoice (invoice-state.ts,
 * SAMPLE_INVOICE): a diagnostic call, half an hour of labor, a capacitor and
 * two pounds of refrigerant, a $10 member discount and 7% tax on the parts,
 * for a total of $389.92. The verifier holds that number.
 */

export type InvoiceTemplateLine = {
  description: string;
  qty: number | null;
  rate: number | null;
  /** Sales tax applies to this line. */
  taxable: boolean;
};

export type InvoiceTemplateRow = { label: string; value: string };

export type InvoiceTemplateDoc = {
  company: readonly InvoiceTemplateRow[];
  details: readonly InvoiceTemplateRow[];
  customer: readonly InvoiceTemplateRow[];
  equipment: readonly InvoiceTemplateRow[];
  work: readonly InvoiceTemplateRow[];
  lines: readonly InvoiceTemplateLine[];
  /** Dollars off the subtotal. */
  discount: number | null;
  /** Sales tax rate as a fraction, or null to leave for the owner. */
  taxRate: number | null;
  amountPaid: number | null;
  closing: readonly InvoiceTemplateRow[];
};

export const INVOICE_TEMPLATE_BLANK: InvoiceTemplateDoc = {
  company: [
    { label: "Company", value: "" },
    { label: "Address", value: "" },
    { label: "Phone", value: "" },
    { label: "Email", value: "" },
    { label: "License #", value: "" },
  ],
  details: [
    { label: "Invoice #", value: "" },
    { label: "Invoice date", value: "" },
    { label: "Due date", value: "" },
    { label: "Terms", value: "" },
    { label: "Technician", value: "" },
  ],
  customer: [
    { label: "Customer", value: "" },
    { label: "Billing address", value: "" },
    { label: "Phone", value: "" },
    { label: "Email", value: "" },
    { label: "Service address", value: "" },
  ],
  equipment: [
    { label: "Equipment", value: "" },
    { label: "Make", value: "" },
    { label: "Model", value: "" },
    { label: "Serial #", value: "" },
    { label: "Location", value: "" },
    { label: "Refrigerant type", value: "" },
    { label: "Refrigerant added (lb)", value: "" },
    { label: "Refrigerant recovered (lb)", value: "" },
  ],
  work: [
    { label: "Complaint", value: "" },
    { label: "Cause", value: "" },
    { label: "Correction", value: "" },
  ],
  lines: [],
  discount: null,
  taxRate: null,
  amountPaid: null,
  closing: [
    { label: "How to pay", value: "" },
    { label: "Warranty", value: "" },
    { label: "Notes", value: "" },
  ],
};

export const INVOICE_TEMPLATE_EXAMPLE: InvoiceTemplateDoc = {
  company: [
    { label: "Company", value: "Example Heating & Cooling Co." },
    { label: "Address", value: "100 Sample Way, Anytown, ST 00000" },
    { label: "Phone", value: "(555) 010-0100" },
    { label: "Email", value: "office@example.com" },
    { label: "License #", value: "EX-00000" },
  ],
  details: [
    { label: "Invoice #", value: "1042" },
    { label: "Invoice date", value: "March 3, 2026" },
    { label: "Due date", value: "March 3, 2026" },
    { label: "Terms", value: "Due on receipt" },
    { label: "Technician", value: "J. Sample" },
  ],
  customer: [
    { label: "Customer", value: "Pat Sample" },
    { label: "Billing address", value: "200 Example Street, Anytown, ST 00000" },
    { label: "Phone", value: "(555) 010-0199" },
    { label: "Email", value: "pat@example.com" },
    { label: "Service address", value: "Same as billing" },
  ],
  equipment: [
    { label: "Equipment", value: "Split-system air conditioner, outdoor unit" },
    { label: "Make", value: "Sample Brand" },
    { label: "Model", value: "AC-36-SAMPLE" },
    { label: "Serial #", value: "SN-0000-0000" },
    { label: "Location", value: "Side yard" },
    { label: "Refrigerant type", value: "R-410A" },
    { label: "Refrigerant added (lb)", value: "2" },
    { label: "Refrigerant recovered (lb)", value: "0" },
  ],
  work: [
    { label: "Complaint", value: "House not cooling. Outdoor fan running but compressor not starting." },
    { label: "Cause", value: "Failed dual run capacitor; system charge slightly low." },
    {
      label: "Correction",
      value: "Replaced capacitor, added 2 lb R-410A, confirmed compressor start and normal operation. Recommended a leak search, quoted separately.",
    },
  ],
  lines: [
    { description: "Diagnostic service call", qty: 1, rate: 119, taxable: false },
    { description: "Labor, replace run capacitor", qty: 0.5, rate: 121, taxable: false },
    { description: "Dual run capacitor 45/5 MFD 440V (CAP-4554)", qty: 1, rate: 36, taxable: true },
    { description: "Refrigerant R-410A, per lb", qty: 2, rate: 85, taxable: true },
  ],
  discount: 10,
  taxRate: 0.07,
  amountPaid: 0,
  closing: [
    { label: "How to pay", value: "Pay by the payment link in the email, by card on site, or by check payable to Example Heating & Cooling Co." },
    { label: "Warranty", value: "1 year on labor for this repair; capacitor per manufacturer." },
    { label: "Notes", value: "Maintenance member discount applied to the service call." },
  ],
};

export type InvoiceTemplateTotals = {
  subtotal: number;
  taxableSubtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
};

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * The same arithmetic the spreadsheet's formulas do: tax is charged on the
 * taxable lines, and the discount comes off the subtotal without reducing
 * the tax (the builder's default).
 */
export function invoiceTemplateTotals(doc: InvoiceTemplateDoc): InvoiceTemplateTotals {
  let subtotal = 0;
  let taxableSubtotal = 0;
  for (const line of doc.lines) {
    if (line.qty === null || line.rate === null) continue;
    const amount = line.qty * line.rate;
    subtotal += amount;
    if (line.taxable) taxableSubtotal += amount;
  }
  const discount = doc.discount ?? 0;
  const tax = cents(taxableSubtotal * (doc.taxRate ?? 0));
  const total = cents(subtotal - discount + tax);
  const amountPaid = doc.amountPaid ?? 0;
  return { subtotal: cents(subtotal), taxableSubtotal: cents(taxableSubtotal), discount, tax, total, amountPaid, balanceDue: cents(total - amountPaid) };
}

/** Rows in the blank file's line table, enough for a service call or a small install. */
export const INVOICE_TEMPLATE_LINE_ROWS = 10;

export const INVOICE_TEMPLATE_ID = "invoice-template";
export const INVOICE_TEMPLATE_FILE_BASE = "altair-hvac-invoice-template";

/** The four files: Word and Excel, blank and filled in. */
export const INVOICE_TEMPLATE_FILE_NAMES = {
  docx: `${INVOICE_TEMPLATE_FILE_BASE}.docx`,
  xlsx: `${INVOICE_TEMPLATE_FILE_BASE}.xlsx`,
  docxExample: `${INVOICE_TEMPLATE_FILE_BASE}-example.docx`,
  xlsxExample: `${INVOICE_TEMPLATE_FILE_BASE}-example.xlsx`,
} as const;
