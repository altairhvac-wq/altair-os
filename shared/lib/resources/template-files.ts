/**
 * The editable template files: Excel for the two spreadsheets, Word for the
 * two documents, each blank and as a filled-in HVAC example. Built from the
 * content in templates.ts by the small writer in ooxml.ts, and served by
 * app/(marketing)/resources/templates/download/[file]/route.ts, which is
 * prerendered at build time.
 *
 * Pure: relative imports only.
 */
import { XS, buildDocx, buildXlsx, colName, type DocxBlock, type DocxCell, type XlsxCell, type XlsxSheet } from "./ooxml";
import { RESOURCE_FORMS, formFileName, type ResourceForm } from "./forms";
import {
  INVOICE_TEMPLATE_BLANK,
  INVOICE_TEMPLATE_EXAMPLE,
  INVOICE_TEMPLATE_FILE_NAMES,
  INVOICE_TEMPLATE_ID,
  INVOICE_TEMPLATE_LINE_ROWS,
  invoiceTemplateTotals,
  type InvoiceTemplateDoc,
} from "./invoice-template";
import {
  AGREEMENT_CHECKLIST,
  AGREEMENT_DISCLAIMER,
  AGREEMENT_SECTIONS,
  CHECKLIST_SECTIONS,
  ESTIMATE_BLANK,
  ESTIMATE_EXAMPLE,
  ESTIMATE_TERMS_HINTS,
  RESOURCE_TEMPLATES,
  WORKSHEET_NOTES,
  WORKSHEET_ROWS,
  estimateTotals,
  pricingWorksheetExample,
  templateFileName,
  type EstimateDoc,
} from "./templates";

export type TemplateFileVariant = "blank" | "example";

export type TemplateFile = {
  /** The URL segment and the download name, e.g. "altair-estimate-template.xlsx". */
  readonly name: string;
  readonly templateId: string;
  readonly variant: TemplateFileVariant;
  readonly ext: "xlsx" | "docx";
  readonly contentType: string;
  readonly build: () => Uint8Array;
};

export const OFFICE_CONTENT_TYPES = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

const SITE = "altair-op.com/resources/templates";

/* ------------------------------------------------------------ estimate */

function estimateSheet(doc: EstimateDoc, example: boolean): XlsxSheet {
  const rows: (XlsxCell | null)[][] = [];
  const merges: string[] = [];
  const heights: Record<number, number> = {};
  const add = (cells: (XlsxCell | null)[]) => {
    rows.push(cells);
    return rows.length;
  };
  const text = (v: string, s: number = XS.normal): XlsxCell => ({ v, s });

  const titleRow = add([text("Estimate", XS.title)]);
  heights[titleRow] = 30;
  add([
    text(
      example
        ? `Filled-in example. ${ESTIMATE_EXAMPLE.company[0].value} and every name, address and price here are samples.`
        : "Fill in the yellow cells. Line totals, subtotal, tax and total work themselves out.",
      XS.note,
    ),
  ]);
  merges.push(`A2:G2`);
  add([]);
  add([text("From", XS.section), text("", XS.section), text("", XS.section), null, text("Estimate", XS.section), text("", XS.section), text("", XS.section)]);
  doc.company.forEach((row, i) => {
    const n = add([
      text(row.label, XS.label),
      { v: row.value, s: XS.inputText },
      { v: null, s: XS.inputText },
      null,
      text(doc.details[i]?.label ?? "", XS.label),
      { v: doc.details[i]?.value ?? "", s: XS.inputText },
      { v: null, s: XS.inputText },
    ]);
    merges.push(`B${n}:C${n}`, `F${n}:G${n}`);
  });
  add([]);
  add([text("Customer", XS.section), ...Array.from({ length: 6 }, () => text("", XS.section))]);
  for (const row of doc.customer) {
    const n = add([text(row.label, XS.label), { v: row.value, s: XS.inputText }, ...Array.from({ length: 5 }, () => ({ v: null, s: XS.inputText }))]);
    merges.push(`B${n}:G${n}`);
  }
  add([]);
  add(["Section", "Item", "Description", "Qty", "Unit", "Unit price", "Line total"].map((h) => text(h, XS.header)));
  const lineCount = Math.max(8, doc.lines.length + 3);
  const firstLine = rows.length + 1;
  for (let i = 0; i < lineCount; i += 1) {
    const line = doc.lines[i];
    const n = rows.length + 1;
    const total = line && line.qty !== null && line.unitPrice !== null ? line.qty * line.unitPrice : "";
    add([
      { v: line?.section ?? "", s: XS.inputText },
      { v: line?.item ?? "", s: XS.inputText },
      { v: line?.description ?? "", s: XS.inputText },
      { v: line?.qty ?? null, s: XS.inputNumber },
      { v: line?.unit ?? "", s: XS.inputText },
      { v: line?.unitPrice ?? null, s: XS.inputMoney },
      { f: `IF(OR(D${n}="",F${n}=""),"",D${n}*F${n})`, v: total, s: XS.money },
    ]);
  }
  const lastLine = rows.length;
  const totals = estimateTotals(doc);
  add([]);
  const sub = add([null, null, null, null, text("Subtotal", XS.bold), null, { f: `SUM(G${firstLine}:G${lastLine})`, v: totals.subtotal, s: XS.money }]);
  const disc = add([null, null, null, null, text("Discount", XS.bold), null, { v: doc.discount, s: XS.inputMoney }]);
  const rate = add([null, null, null, null, text("Sales tax rate", XS.bold), text("your local rate", XS.note), { v: doc.taxRate, s: XS.inputPercent }]);
  const tax = add([null, null, null, null, text("Sales tax", XS.bold), null, { f: `IF(G${rate}="",0,(G${sub}-G${disc})*G${rate})`, v: totals.tax, s: XS.money }]);
  const totalRow = add([null, null, null, null, text("Total", XS.bold), null, { f: `G${sub}-G${disc}+G${tax}`, v: totals.total, s: XS.totalMoney }]);
  heights[totalRow] = 22;
  add([]);
  add([text("Terms", XS.section), ...Array.from({ length: 6 }, () => text("", XS.section))]);
  for (const term of doc.terms) {
    const n = add([text(term.label, XS.label), { v: term.text || ESTIMATE_TERMS_HINTS[term.label] || "", s: XS.inputText }, ...Array.from({ length: 5 }, () => ({ v: null, s: XS.inputText }))]);
    merges.push(`B${n}:G${n}`);
    heights[n] = 34;
  }
  add([]);
  const sign = add([text("Customer approval", XS.label), text("Signature", XS.note), { v: null, s: XS.wrap }, null, text("Date", XS.note), { v: null, s: XS.wrap }, { v: null, s: XS.wrap }]);
  heights[sign] = 30;
  add([]);
  const n1 = add([text("This is a template, not a contract. Have your own terms reviewed by an attorney in your state.", XS.note)]);
  const n2 = add([text(`Example prices are placeholders, not industry figures. Free template from ${SITE}.`, XS.note)]);
  merges.push(`A${n1}:G${n1}`, `A${n2}:G${n2}`);

  return { name: example ? "Estimate example" : "Estimate", widths: [16, 20, 40, 8, 13, 13, 14], rows, merges, heights };
}

/* --------------------------------------------------- pricing worksheet */

function worksheetSheet(example: boolean): XlsxSheet {
  const ex = pricingWorksheetExample();
  const rows: (XlsxCell | null)[][] = [];
  const merges: string[] = [];
  const add = (cells: (XlsxCell | null)[]) => {
    rows.push(cells);
    return rows.length;
  };
  add([{ v: "Pricing worksheet", s: XS.title }]);
  add([
    {
      v: example
        ? "Filled-in example: the condenser fan motor repair from the estimate example (3 hours, $213 of parts). Sample numbers."
        : "Fill the yellow cells in Your numbers. Every other line works itself out. The Example column shows a finished calculation.",
      s: XS.note,
    },
  ]);
  merges.push("A2:E2");
  add([]);
  add(["Step", "Line", "Your numbers", "Example", "How it is worked out"].map((v) => ({ v, s: XS.header })));
  const first = rows.length + 1;
  const rowOf = new Map(WORKSHEET_ROWS.map((row, i) => [row.key, first + i]));
  const formulaFor = (formula: string, col: string) => formula.replace(/\{(\w+)\}/g, (_, key: string) => `${col}${rowOf.get(key as never)}`);
  const optional = new Set(WORKSHEET_ROWS.filter((row) => row.optional).map((row) => row.key as string));
  // Empty optional inputs (markup, other direct costs) count as 0, so they never hold the price back.
  const refsIn = (formula: string, col: string) =>
    [...formula.matchAll(/\{(\w+)\}/g)].filter((m) => !optional.has(m[1])).map((m) => `${col}${rowOf.get(m[1] as never)}`);

  for (const row of WORKSHEET_ROWS) {
    const value = ex[row.key];
    const inputStyle = row.unit === "$" ? XS.inputMoney : row.unit === "%" ? XS.inputPercent : XS.inputNumber;
    const outStyle = row.unit === "$" ? XS.money : row.unit === "%" ? XS.percent : XS.number;
    let yours: XlsxCell;
    let sample: XlsxCell;
    if (row.input) {
      yours = { v: example ? value : null, s: inputStyle };
      sample = { v: value, s: outStyle };
    } else {
      const formula = row.formula ?? "";
      const refs = Array.from(new Set(refsIn(formula, "C")));
      const expression = formulaFor(formula, "C");
      yours = {
        f: refs.length > 0 ? `IF(OR(${refs.map((r) => `${r}=""`).join(",")}),"",${expression})` : expression,
        v: example ? value : "",
        s: outStyle,
      };
      sample = { f: formulaFor(formula, "D"), v: value, s: outStyle };
    }
    add([{ v: row.step, s: XS.label }, { v: row.line, s: row.key === "price" ? XS.bold : XS.normal }, yours, sample, { v: row.how ?? "", s: XS.note }]);
  }
  add([]);
  for (const note of WORKSHEET_NOTES) {
    const n = add([{ v: note, s: XS.note }]);
    merges.push(`A${n}:E${n}`);
  }
  const n = add([{ v: `Free template from ${SITE}.`, s: XS.note }]);
  merges.push(`A${n}:E${n}`);
  return { name: example ? "Worksheet example" : "Pricing worksheet", widths: [20, 44, 15, 15, 34], rows, merges, heights: { 1: 30 } };
}

/* ---------------------------------------------------------- documents */

function agreementBlocks(example: boolean): DocxBlock[] {
  const blocks: DocxBlock[] = [
    { kind: "title", text: example ? "Maintenance agreement outline: filled-in example" : "Maintenance agreement outline" },
    { kind: "subtitle", text: example ? "Sample two-visit HVAC plan · not a contract" : "Free template · Altair Operating System" },
    { kind: "callout", text: AGREEMENT_DISCLAIMER },
  ];
  if (example) {
    blocks.push({ kind: "note", text: "The business, customer, prices and terms below are made up to show how a finished outline reads. Replace every one with your own." });
  }
  AGREEMENT_SECTIONS.forEach((section, index) => {
    blocks.push({ kind: "heading", text: `${index + 1}. ${section.title}` });
    if (example) {
      for (const answer of section.example) blocks.push({ kind: "bullet", text: answer });
    } else {
      blocks.push({ kind: "note", text: "What this section has to decide:" });
      for (const item of section.decide) blocks.push({ kind: "bullet", text: item });
      blocks.push({ kind: "field", label: "Our answer" }, { kind: "line" }, { kind: "line" });
    }
  });
  blocks.push({ kind: "heading", text: "Before you use your version" });
  for (const item of AGREEMENT_CHECKLIST) blocks.push({ kind: "check", text: item });
  blocks.push({ kind: "note", text: `Free template from ${SITE}.` });
  return blocks;
}

function checklistBlocks(example: boolean): DocxBlock[] {
  const blocks: DocxBlock[] = [
    { kind: "title", text: example ? "Daily operations checklist: filled-in example" : "Daily operations checklist" },
    { kind: "subtitle", text: example ? "One made-up day at a three-truck shop" : "Free template · Altair Operating System" },
    {
      kind: "para",
      text: "A routine for a small field service office. Adapt the times to your shop; keep the order. Items marked (owner) are the ones that most often slip when the owner is also working in the field.",
    },
    { kind: "field", label: "Date", value: example ? "Tuesday, November 17, 2026 (sample day)" : undefined },
    { kind: "field", label: "Completed by", value: example ? "Office manager (sample)" : undefined },
  ];
  for (const section of CHECKLIST_SECTIONS) {
    blocks.push({ kind: "heading", text: section.title });
    for (const item of section.items) {
      blocks.push({
        kind: "check",
        text: `${item.owner ? "(owner) " : ""}${item.text}`,
        checked: example && item.example !== undefined,
        detail: example ? item.example : undefined,
      });
    }
  }
  blocks.push({ kind: "note", text: `This is a starting point, not a rule book. Remove what does not apply and add what you keep forgetting. Free template from ${SITE}.` });
  return blocks;
}

/* ------------------------------------------------------------- invoice */

const INVOICE_SITE = "altair-op.com/insights/hvac-invoice-template";

function usd(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * The invoice as a spreadsheet: six columns (A label or description, B its
 * second half, C quantity, D rate, E taxable, F amount). Line amounts, the
 * subtotal, the tax on the lines marked Y, the total and the balance due are
 * formulas; everything yellow is typed.
 */
function invoiceSheet(doc: InvoiceTemplateDoc, example: boolean): XlsxSheet {
  const rows: (XlsxCell | null)[][] = [];
  const merges: string[] = [];
  const heights: Record<number, number> = {};
  const add = (cells: (XlsxCell | null)[]) => {
    rows.push(cells);
    return rows.length;
  };
  const text = (v: string, s: number = XS.normal): XlsxCell => ({ v, s });
  const blankInput = (): XlsxCell => ({ v: null, s: XS.inputText });
  const section = (title: string) => add([text(title, XS.section), ...Array.from({ length: 5 }, () => text("", XS.section))]);
  /** A label in A and one typed value across B to F. */
  const wide = (row: { label: string; value: string }, tall = false) => {
    const n = add([text(row.label, XS.label), { v: row.value, s: XS.inputText }, ...Array.from({ length: 4 }, blankInput)]);
    merges.push(`B${n}:F${n}`);
    if (tall) heights[n] = 34;
    return n;
  };

  const titleRow = add([text("Invoice", XS.title)]);
  heights[titleRow] = 30;
  const noteRow = add([
    text(
      example
        ? `Filled-in example: one service call. ${doc.company[0].value} and every name, address and price here are samples.`
        : "Fill in the yellow cells. Line amounts, the subtotal, tax, total and balance due work themselves out.",
      XS.note,
    ),
  ]);
  merges.push(`A${noteRow}:F${noteRow}`);
  add([]);

  add([text("From", XS.section), text("", XS.section), null, text("Invoice", XS.section), text("", XS.section), text("", XS.section)]);
  doc.company.forEach((row, i) => {
    const n = add([text(row.label, XS.label), { v: row.value, s: XS.inputText }, null, text(doc.details[i]?.label ?? "", XS.label), { v: doc.details[i]?.value ?? "", s: XS.inputText }, blankInput()]);
    merges.push(`E${n}:F${n}`);
  });
  add([]);

  section("Bill to");
  for (const row of doc.customer) wide(row);
  add([]);

  section("Equipment and refrigerant");
  for (const row of doc.equipment) wide(row);
  add([]);

  section("Work performed");
  for (const row of doc.work) wide(row, true);
  add([]);

  const headerRow = add(["Description", "", "Qty", "Rate", "Taxable (Y)", "Amount"].map((h) => text(h, XS.header)));
  merges.push(`A${headerRow}:B${headerRow}`);
  const lineCount = Math.max(INVOICE_TEMPLATE_LINE_ROWS, doc.lines.length + 3);
  const firstLine = rows.length + 1;
  for (let i = 0; i < lineCount; i += 1) {
    const line = doc.lines[i];
    const n = rows.length + 1;
    const amount = line && line.qty !== null && line.rate !== null ? line.qty * line.rate : "";
    add([
      { v: line?.description ?? "", s: XS.inputText },
      blankInput(),
      { v: line?.qty ?? null, s: XS.inputNumber },
      { v: line?.rate ?? null, s: XS.inputMoney },
      { v: line?.taxable ? "Y" : "", s: XS.inputText },
      { f: `IF(OR(C${n}="",D${n}=""),"",C${n}*D${n})`, v: amount, s: XS.money },
    ]);
    merges.push(`A${n}:B${n}`);
  }
  const lastLine = rows.length;
  const totals = invoiceTemplateTotals(doc);
  add([]);
  const label = (v: string, hint = ""): (XlsxCell | null)[] => [null, null, null, text(v, XS.bold), text(hint, XS.note)];
  const sub = add([...label("Subtotal"), { f: `SUM(F${firstLine}:F${lastLine})`, v: totals.subtotal, s: XS.money }]);
  const disc = add([...label("Discount"), { v: doc.discount, s: XS.inputMoney }]);
  const taxable = add([...label("Taxable amount", "lines marked Y"), { f: `SUMIF(E${firstLine}:E${lastLine},"Y",F${firstLine}:F${lastLine})`, v: totals.taxableSubtotal, s: XS.money }]);
  const rate = add([...label("Sales tax rate", "your local rate"), { v: doc.taxRate, s: XS.inputPercent }]);
  const tax = add([...label("Sales tax"), { f: `IF(F${rate}="",0,ROUND(F${taxable}*F${rate},2))`, v: totals.tax, s: XS.money }]);
  const total = add([...label("Total"), { f: `F${sub}-F${disc}+F${tax}`, v: totals.total, s: XS.totalMoney }]);
  heights[total] = 22;
  const paid = add([...label("Amount paid"), { v: doc.amountPaid, s: XS.inputMoney }]);
  const due = add([...label("Balance due"), { f: `F${total}-F${paid}`, v: totals.balanceDue, s: XS.totalMoney }]);
  heights[due] = 22;
  add([]);

  section("Payment and warranty");
  for (const row of doc.closing) wide(row, true);
  add([]);
  const sign = add([text("Customer signature", XS.label), { v: null, s: XS.wrap }, { v: null, s: XS.wrap }, text("Date", XS.label), { v: null, s: XS.wrap }, { v: null, s: XS.wrap }]);
  merges.push(`B${sign}:C${sign}`, `E${sign}:F${sign}`);
  heights[sign] = 30;
  add([]);
  const n1 = add([text("Sales tax on labor and parts differs by state and city. Check your own rules or ask your accountant.", XS.note)]);
  const n2 = add([text(`Example prices are placeholders, not industry figures. Free template from ${INVOICE_SITE}.`, XS.note)]);
  merges.push(`A${n1}:F${n1}`, `A${n2}:F${n2}`);

  return { name: example ? "Invoice example" : "Invoice", widths: [24, 26, 9, 13, 13, 15], rows, merges, heights };
}

/** The same invoice for Word: tables to type in. Word does not add up, so the totals are typed (the example shows them worked). */
function invoiceBlocks(doc: InvoiceTemplateDoc, example: boolean): DocxBlock[] {
  const head = (v: string): DocxCell => ({ text: v, shade: true, small: true, bold: true });
  const right = (v: string, bold = false): DocxCell => ({ text: v, align: "right", bold });
  const pairs = (rows: readonly { label: string; value: string }[]): DocxCell[][] => rows.map((row) => [head(row.label), row.value]);
  const totals = invoiceTemplateTotals(doc);
  const money = (value: number) => (example ? usd(value) : "");

  const blocks: DocxBlock[] = [
    { kind: "title", text: "Invoice" },
    { kind: "subtitle", text: example ? "Filled-in example · sample data" : "Free HVAC invoice template · Altair Operating System" },
  ];
  if (example) {
    blocks.push({ kind: "note", text: `${doc.company[0].value} and every name, address and price below are made up to show a finished invoice. Replace every one with your own.` });
  } else {
    blocks.push({ kind: "note", text: "Type into the empty cells. Word does not add up: work out the amounts yourself, or use the Excel version, which does." });
  }

  blocks.push({
    kind: "table",
    widths: [1500, 3540, 1500, 3540],
    rows: doc.company.map((row, i) => [head(row.label), row.value, head(doc.details[i]?.label ?? ""), doc.details[i]?.value ?? ""]),
    rowHeight: 380,
  });

  blocks.push({ kind: "heading", text: "Bill to" });
  blocks.push({ kind: "table", widths: [2200, 7880], rows: pairs(doc.customer), rowHeight: 380 });

  blocks.push({ kind: "heading", text: "Equipment and refrigerant" });
  const equipment: DocxCell[][] = [];
  for (let i = 0; i < doc.equipment.length; i += 2) {
    const a = doc.equipment[i];
    const b = doc.equipment[i + 1];
    equipment.push([head(a.label), a.value, head(b?.label ?? ""), b?.value ?? ""]);
  }
  blocks.push({ kind: "table", widths: [2200, 2840, 2400, 2640], rows: equipment, rowHeight: 380 });

  blocks.push({ kind: "heading", text: "Work performed" });
  blocks.push({ kind: "table", widths: [2200, 7880], rows: pairs(doc.work), rowHeight: example ? 380 : 760 });

  blocks.push({ kind: "heading", text: "Charges" });
  const lineRows: DocxCell[][] = [["Description", "Qty", "Rate", "Taxable", "Amount"]];
  const lineCount = Math.max(example ? doc.lines.length : INVOICE_TEMPLATE_LINE_ROWS, doc.lines.length);
  for (let i = 0; i < lineCount; i += 1) {
    const line = doc.lines[i];
    lineRows.push(
      line && line.qty !== null && line.rate !== null
        ? [line.description, right(String(line.qty)), right(usd(line.rate)), line.taxable ? "Yes" : "No", right(usd(line.qty * line.rate))]
        : ["", "", "", "", ""],
    );
  }
  blocks.push({ kind: "table", widths: [5080, 900, 1400, 1000, 1700], rows: lineRows, header: true, rowHeight: 380 });

  const taxLabel = example && doc.taxRate !== null ? `Sales tax (${(doc.taxRate * 100).toFixed(1).replace(/\.0$/, "")}% of the taxable lines)` : "Sales tax";
  blocks.push({
    kind: "table",
    widths: [8380, 1700],
    rows: [
      [right("Subtotal"), right(money(totals.subtotal))],
      [right("Discount"), right(example ? `-${usd(totals.discount)}` : "")],
      [right(taxLabel), right(money(totals.tax))],
      [{ text: "Total", align: "right", bold: true, shade: true }, { text: money(totals.total), align: "right", bold: true, shade: true }],
      [right("Amount paid"), right(money(totals.amountPaid))],
      [{ text: "Balance due", align: "right", bold: true, shade: true }, { text: money(totals.balanceDue), align: "right", bold: true, shade: true }],
    ],
    rowHeight: 380,
  });

  blocks.push({ kind: "heading", text: "Payment and warranty" });
  blocks.push({ kind: "table", widths: [2200, 7880], rows: pairs(doc.closing), rowHeight: example ? 380 : 620 });

  blocks.push({ kind: "field", label: "Customer signature" });
  blocks.push({ kind: "field", label: "Date" });
  blocks.push({ kind: "note", text: "Sales tax on labor and parts differs by state and city. Check your own rules or ask your accountant." });
  blocks.push({ kind: "note", text: `Example prices are placeholders, not industry figures. Free template from ${INVOICE_SITE}.` });
  return blocks;
}

const INVOICE_TITLE = "HVAC invoice template";

/** The invoice in Word and Excel, blank and filled in. Offered on the Invoice Builder page and the templates page. */
export const INVOICE_TEMPLATE_FILES: readonly TemplateFile[] = (["blank", "example"] as const).flatMap((variant) => {
  const example = variant === "example";
  const doc = example ? INVOICE_TEMPLATE_EXAMPLE : INVOICE_TEMPLATE_BLANK;
  const title = example ? `${INVOICE_TITLE}: filled-in example` : INVOICE_TITLE;
  return [
    {
      name: example ? INVOICE_TEMPLATE_FILE_NAMES.docxExample : INVOICE_TEMPLATE_FILE_NAMES.docx,
      templateId: INVOICE_TEMPLATE_ID,
      variant,
      ext: "docx" as const,
      contentType: OFFICE_CONTENT_TYPES.docx,
      build: () => buildDocx(invoiceBlocks(doc, example), title),
    },
    {
      name: example ? INVOICE_TEMPLATE_FILE_NAMES.xlsxExample : INVOICE_TEMPLATE_FILE_NAMES.xlsx,
      templateId: INVOICE_TEMPLATE_ID,
      variant,
      ext: "xlsx" as const,
      contentType: OFFICE_CONTENT_TYPES.xlsx,
      build: () => buildXlsx([invoiceSheet(doc, example)], title),
    },
  ];
});

/* --------------------------------------------------------------- list */

const BUILDERS: Record<string, (example: boolean, title: string) => Uint8Array> = {
  "estimate-template": (example, title) => buildXlsx([estimateSheet(example ? ESTIMATE_EXAMPLE : ESTIMATE_BLANK, example)], title),
  "pricing-worksheet": (example, title) => buildXlsx([worksheetSheet(example)], title),
  "maintenance-agreement-outline": (example, title) => buildDocx(agreementBlocks(example), title),
  "daily-operations-checklist": (example, title) => buildDocx(checklistBlocks(example), title),
};

/** A blank and an example file for each template on the templates page. */
const LIBRARY_FILES: readonly TemplateFile[] = RESOURCE_TEMPLATES.flatMap((template) =>
  (["blank", "example"] as const).map((variant) => ({
    name: templateFileName(template, variant),
    templateId: template.id,
    variant,
    ext: template.editable,
    contentType: OFFICE_CONTENT_TYPES[template.editable],
    build: () => BUILDERS[template.id](variant === "example", variant === "example" ? `${template.title}: filled-in example` : template.title),
  })),
);

/* -------------------------------------------------------------- forms */

/** A letter page between this file's margins, in twentieths of a point. */
const DOCX_PAGE_WIDTH = 10080;

/** One printable form (forms.ts) as a Word document: the same fields, steps, tables and lines as its printed sheet. */
export function formBlocks(form: ResourceForm, example: boolean): DocxBlock[] {
  const blocks: DocxBlock[] = [
    { kind: "title", text: example ? `${form.title}: filled-in example` : form.title },
    { kind: "subtitle", text: example ? form.exampleKicker : "Free form · Altair Operating System" },
  ];
  if (example) {
    blocks.push({ kind: "note", text: "The business, customer and entries below are made up to show how a finished sheet reads. Replace every one with your own." });
  } else {
    blocks.push({ kind: "field", label: "Company and phone" });
  }
  for (const field of form.fields) blocks.push({ kind: "field", label: field.label, value: example ? field.example : undefined });

  for (const section of form.sections) {
    blocks.push({ kind: "heading", text: section.title });
    if (section.note) blocks.push({ kind: "note", text: section.note });
    if (section.kind === "checks") {
      for (const item of section.items) {
        const done = example && section.exampleDone !== false;
        blocks.push({ kind: "check", text: item.text, checked: done, detail: done ? item.example : undefined });
      }
    } else if (section.kind === "table") {
      const total = section.widths.reduce((sum, width) => sum + width, 0);
      const widths = section.widths.map((width) => Math.round((width / total) * DOCX_PAGE_WIDTH));
      const header: DocxCell[] = section.columns.map((column) => ({ text: column, bold: true, shade: true, small: true }));
      const rows: DocxCell[][] = section.rows.map((row) => {
        let next = 0;
        return row.cells.map((cell) => (cell === "" ? (example ? (row.example?.[next++] ?? "") : "") : cell));
      });
      blocks.push({ kind: "table", widths, rows: [header, ...rows], header: true, borders: "grid", rowHeight: 320 });
    } else {
      for (let index = 0; index < section.count; index++) {
        const text = example ? section.example?.[index] : undefined;
        blocks.push(text ? { kind: "para", text } : { kind: "line" });
      }
    }
  }

  for (const who of form.signatures) blocks.push({ kind: "field", label: who });
  blocks.push({ kind: "note", text: `${form.sheetNote} Free form from altair-op.com/resources/forms.` });
  return blocks;
}

/** A blank and an example Word file for each printable form. */
export const FORM_FILES: readonly TemplateFile[] = RESOURCE_FORMS.flatMap((form) =>
  (["blank", "example"] as const).map((variant) => ({
    name: formFileName(form, variant),
    templateId: form.slug,
    variant,
    ext: "docx" as const,
    contentType: OFFICE_CONTENT_TYPES.docx,
    build: () => buildDocx(formBlocks(form, variant === "example"), variant === "example" ? `${form.title}: filled-in example` : form.title),
  })),
);

/** Every file the download route serves. */
export const TEMPLATE_FILES: readonly TemplateFile[] = [...LIBRARY_FILES, ...INVOICE_TEMPLATE_FILES, ...FORM_FILES];

export function findTemplateFile(name: string): TemplateFile | null {
  return TEMPLATE_FILES.find((file) => file.name === name) ?? null;
}

/** Column letter helper, re-exported for the verifier. */
export { colName };
