"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { FormSheet, type FormVariant } from "@/shared/components/resources/forms/FormSheet";
import { FieldLabel, Segmented, TextInput, ToolButton, readStorage, writeStorage } from "@/shared/components/resources/tools/ToolControls";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { formFileName, type ResourceForm } from "@/shared/lib/resources/forms";
import { templateFilePath } from "@/shared/lib/resources/templates";

/**
 * A printable form's working area: put your company name on the sheet, look
 * at it blank or filled in, print it (or save it as a PDF), or take the Word
 * file to edit.
 *
 * The company name and phone stay in this browser (localStorage, shared by
 * every form so they are typed once). Nothing typed is sent anywhere; the
 * only signals are button presses by name.
 */

const SHEET_WIDTH = 816;
const STORAGE_KEY = "altair-forms:company";
const VARIANTS: readonly { readonly value: FormVariant; readonly label: string }[] = [
  { value: "blank", label: "Blank" },
  { value: "example", label: "Filled-in example" },
];
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2";

export function FormTool({ form }: { readonly form: ResourceForm }) {
  const [variant, setVariant] = useState<FormVariant>("blank");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(1056);
  const frameRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // The name typed on another form (or an earlier visit) is offered again.
  useEffect(() => {
    const saved = readStorage(STORAGE_KEY);
    if (saved && typeof saved === "object") {
      const { company: savedCompany, phone: savedPhone } = saved as { company?: unknown; phone?: unknown };
      const frame = window.requestAnimationFrame(() => {
        if (typeof savedCompany === "string") setCompany(savedCompany.slice(0, 60));
        if (typeof savedPhone === "string") setPhone(savedPhone.slice(0, 30));
      });
      return () => window.cancelAnimationFrame(frame);
    }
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

  const remember = (nextCompany: string, nextPhone: string) => {
    writeStorage(STORAGE_KEY, { company: nextCompany, phone: nextPhone });
  };

  const print = () => {
    trackEngagement("cta_click", `tool-forms-${form.slug}-print-${variant}`.slice(0, 64), { repeat: true });
    window.print();
  };

  return (
    <div id="form" className="scroll-mt-28">
      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] print:hidden">
        <div className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">1. Put your name on it</p>
            <div className="mt-3 space-y-3">
              <div>
                <FieldLabel htmlFor="form-company">Company name</FieldLabel>
                <TextInput
                  id="form-company"
                  value={company}
                  onChange={(value) => {
                    setCompany(value);
                    remember(value, phone);
                  }}
                  placeholder="Your company"
                  maxLength={60}
                  autoComplete="organization"
                />
              </div>
              <div>
                <FieldLabel htmlFor="form-phone">Phone</FieldLabel>
                <TextInput
                  id="form-phone"
                  value={phone}
                  onChange={(value) => {
                    setPhone(value);
                    remember(company, value);
                  }}
                  placeholder="(555) 555-0100"
                  maxLength={30}
                  autoComplete="tel"
                  type="tel"
                />
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">Optional. Printed at the top of the sheet. Kept in this browser only.</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">2. Print it or edit it</p>
            <div className="mt-3">
              <Segmented label={`${form.title} version`} value={variant} options={VARIANTS} onChange={setVariant} />
            </div>
            <ToolButton variant="primary" icon={Printer} onClick={print} className="mt-3 w-full justify-center">
              {variant === "blank" ? "Print / save as PDF" : "Print the example"}
            </ToolButton>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">In the print window, choose &quot;Save as PDF&quot; to keep a copy.</p>
            <div className="mt-4 border-t border-stone-200 pt-4">
              <p className="text-[13px] font-semibold text-stone-900">Want to change the wording?</p>
              <p className="text-xs leading-relaxed text-stone-500">The Word file opens in Word, Google Docs or Pages.</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(["blank", "example"] as const).map((kind) => {
                  const name = formFileName(form, kind);
                  return (
                    // A plain anchor: a file download from a Route Handler, not a page.
                    <a
                      key={kind}
                      href={templateFilePath(name)}
                      download={name}
                      data-track={`tool-forms-${form.slug}-docx-${kind}`.slice(0, 64)}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-[13px] font-semibold text-stone-800 hover:border-[#C2A05A] ${focusRing}`}
                    >
                      <Download aria-hidden="true" className="h-3.5 w-3.5" />
                      {kind === "blank" ? "Word, blank" : "Word, example"}
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div ref={frameRef} className="mx-auto w-full max-w-[816px]">
            <div className="overflow-hidden rounded-md bg-white shadow-[0_18px_44px_-18px_rgba(28,25,23,0.4)] ring-1 ring-stone-200" style={{ height: sheetHeight * scale }}>
              <div ref={sheetRef} className="origin-top-left" style={{ width: SHEET_WIDTH, transform: `scale(${scale})` }}>
                <FormSheet form={form} variant={variant} company={company} phone={phone} />
              </div>
            </div>
            <p className="mt-2 text-center text-xs text-stone-500">
              {variant === "blank" ? "This is the sheet that prints." : "A made-up example, to show a finished sheet. Switch to Blank to print your own."}
            </p>
          </div>
        </div>
      </div>

      {/* The sheet alone for the printer, drawn at its design width and scaled to the page between the site's 12 mm print margins. */}
      <div className="hidden print:block [zoom:0.885]">
        <FormSheet form={form} variant={variant} company={company} phone={phone} print />
      </div>
    </div>
  );
}
