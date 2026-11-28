/**
 * Company costs: the "Download for your accountant (CSV)" file, pure.
 *
 * ========================= FORMULA INJECTION =========================
 * A spreadsheet treats a cell that starts with = + - or @ as a formula, and
 * a formula can run commands or send data away when the file is opened.
 * "Paid to" and "Note" are typed by hand, so any text cell that starts with
 * one of those (or with a tab or carriage return, which some programs strip
 * first), even after leading spaces, gets a leading apostrophe: the
 * spreadsheet shows the text and runs nothing. Amounts are written by this
 * module as plain positive numbers and never need it.
 *
 * Cells are quoted when they hold a comma, a quote or a line break, quotes
 * are doubled, lines end in CRLF and the file starts with a UTF-8 byte order
 * mark so Excel reads accented names correctly.
 */

import { companyCostCategoryLabel } from "@/shared/types/company-costs";

const FORMULA_START = /^[\s]*[=+\-@\t\r]/;

/** One CSV cell: neutralised if it could be read as a formula, then quoted if needed. */
export function csvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  let text = typeof value === "number" ? String(value) : value;
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export type CsvCostRow = {
  id: string;
  paidOn: string;
  paidTo: string;
  category: string;
  amountCents: number;
  cadence: "monthly" | "yearly" | null;
  note: string | null;
  hasReceipt: boolean;
};

export const COMPANY_COSTS_CSV_HEADER = ["Date", "Paid to", "Category", "Amount (USD)", "Repeats", "Note", "Receipt"] as const;

/** "1234.50": a plain number a spreadsheet adds up, two decimals, no symbol. */
export function csvAmount(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * The whole file. `receiptUrl` builds the link for a cost that has a receipt:
 * a page in the app that asks for a platform admin's sign-in before it shows
 * the file. Never a public or permanent storage address.
 */
export function buildCompanyCostsCsv(rows: readonly CsvCostRow[], receiptUrl: (id: string) => string): string {
  const lines = [COMPANY_COSTS_CSV_HEADER.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(
      [
        csvCell(row.paidOn),
        csvCell(row.paidTo),
        csvCell(companyCostCategoryLabel(row.category)),
        csvCell(csvAmount(row.amountCents)),
        csvCell(row.cadence === "monthly" ? "Every month" : row.cadence === "yearly" ? "Every year" : "One time"),
        csvCell(row.note ?? ""),
        csvCell(row.hasReceipt ? receiptUrl(row.id) : ""),
      ].join(","),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
