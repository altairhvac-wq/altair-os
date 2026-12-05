"use client";

import { Download, Printer } from "lucide-react";
import { focusRing } from "@/shared/components/resources/tools/ToolControls";
import { INVOICE_TEMPLATE_FILE_NAMES } from "@/shared/lib/resources/invoice-template";
import { templateFilePath } from "@/shared/lib/resources/templates";

/**
 * "Download the blank template": the invoice as a Word file, an Excel file
 * and a printable blank, above the Invoice Builder.
 *
 * ============ WHY IT EXISTS (2026-12-04) ============
 * A search for "hvac invoice template" is a search for a file. Every result
 * on page one hands one over; this page had the builder and no file. The
 * Word and Excel files are built at build time (template-files.ts) and
 * served from /resources/templates/download/<file>, with no form in front.
 *
 * There is no PDF file on purpose: a blank PDF cannot be typed into. The
 * third button prints the builder's own blank invoice, and the browser's
 * print window saves that as a PDF.
 */

/** Fired by the "PDF" button; the Invoice Builder answers by printing its blank paper. */
export const PRINT_BLANK_INVOICE_EVENT = "altair:print-blank-invoice";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors";

export function InvoiceTemplateDownloads() {
  const file = (name: string) => templateFilePath(name);
  return (
    <section
      id="download"
      aria-labelledby="download-heading"
      className="mb-5 scroll-mt-28 rounded-2xl border border-[#C2A05A]/55 bg-[#fffdf7] p-4 shadow-[0_10px_30px_-22px_rgba(90,68,24,0.45)] sm:p-5 print:hidden"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 id="download-heading" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]">
            Download the blank template · free, no email
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-stone-600">
            The same fields as the builder below. The Excel file adds up the lines, the tax and the balance due as you type.{" "}
            <span className="whitespace-nowrap">
              Filled-in example:{" "}
              <a href={file(INVOICE_TEMPLATE_FILE_NAMES.docxExample)} download={INVOICE_TEMPLATE_FILE_NAMES.docxExample} aria-label="Filled-in example, Word" className={`rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}>
                Word
              </a>{" "}
              or{" "}
              <a href={file(INVOICE_TEMPLATE_FILE_NAMES.xlsxExample)} download={INVOICE_TEMPLATE_FILE_NAMES.xlsxExample} aria-label="Filled-in example, Excel" className={`rounded font-semibold text-[#77591B] underline underline-offset-2 ${focusRing}`}>
                Excel
              </a>
              .
            </span>
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-2 sm:flex">
          <a
            href={file(INVOICE_TEMPLATE_FILE_NAMES.docx)}
            download={INVOICE_TEMPLATE_FILE_NAMES.docx}
            className={`${button} bg-[#0d0f0c] text-[#f3ebdd] hover:bg-[#1c1f19] ${focusRing}`}
          >
            <Download aria-hidden="true" className="h-4 w-4 max-sm:hidden" />
            Word
            <span className="text-xs font-medium text-[#a99f8f] max-sm:hidden">.docx</span>
          </a>
          <a
            href={file(INVOICE_TEMPLATE_FILE_NAMES.xlsx)}
            download={INVOICE_TEMPLATE_FILE_NAMES.xlsx}
            className={`${button} border border-stone-300 bg-white text-stone-900 hover:border-[#C2A05A] ${focusRing}`}
          >
            <Download aria-hidden="true" className="h-4 w-4 max-sm:hidden" />
            Excel
            <span className="text-xs font-medium text-stone-500 max-sm:hidden">.xlsx</span>
          </a>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(PRINT_BLANK_INVOICE_EVENT))}
            className={`${button} border border-stone-300 bg-white text-stone-900 hover:border-[#C2A05A] ${focusRing}`}
          >
            <Printer aria-hidden="true" className="h-4 w-4 max-sm:hidden" />
            PDF
            <span className="text-xs font-medium text-stone-500 max-sm:hidden">print a blank</span>
          </button>
        </div>
      </div>
    </section>
  );
}
