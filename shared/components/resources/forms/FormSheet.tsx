import type { FormSection, ResourceForm } from "@/shared/lib/resources/forms";

/**
 * One printable form as a letter-size sheet: the same content as its Word
 * file (shared/lib/resources/forms.ts), shown scaled as a preview on the
 * form's page and printed (or saved as PDF) at full size.
 *
 * No hooks, so it renders on the server for the page's HTML and again in the
 * browser when the visitor types their company name.
 */

export type FormVariant = "blank" | "example";

const exact = "[print-color-adjust:exact] [-webkit-print-color-adjust:exact]";

function Label({ children }: { readonly children: React.ReactNode }) {
  return <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-stone-500">{children}</span>;
}

function Line({ value }: { readonly value?: string }) {
  return <span className="block min-h-[20px] border-b border-stone-400 px-1 pb-0.5 text-[12px] text-stone-900">{value || " "}</span>;
}

function Box({ done }: { readonly done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-[1px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border text-[9px] font-bold ${exact} ${done ? "border-[#0d0f0c] bg-[#0d0f0c] text-white" : "border-stone-500"}`}
    >
      {done ? "✓" : ""}
    </span>
  );
}

function SectionTitle({ children }: { readonly children: React.ReactNode }) {
  return <h3 className="border-b border-[#C2A05A] pb-0.5 text-[12.5px] font-semibold text-[#0A0A0A]">{children}</h3>;
}

/** The example's entries dropped into a table row's empty cells, in order. */
export function filledCells(row: { readonly cells: readonly string[]; readonly example?: readonly string[] }, example: boolean): readonly string[] {
  if (!example || !row.example) return row.cells;
  let next = 0;
  return row.cells.map((cell) => (cell === "" ? (row.example?.[next++] ?? "") : cell));
}

function Section({ section, example }: { readonly section: FormSection; readonly example: boolean }) {
  if (section.kind === "checks") {
    return (
      <section className="break-inside-avoid">
        <SectionTitle>{section.title}</SectionTitle>
        {section.note ? <p className="mt-1 text-[10.5px] text-stone-500">{section.note}</p> : null}
        <ul className="mt-1.5 space-y-1 text-[11px] leading-snug">
          {section.items.map((item) => (
            <li key={item.text} className="flex gap-2">
              {/* On the example a finished section is ticked; one that did not apply that day stays empty. */}
              <Box done={example && section.exampleDone !== false} />
              <span>
                {item.text}
                {example && section.exampleDone !== false && item.example ? <span className="block italic text-[#77591B]">{item.example}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (section.kind === "table") {
    const total = section.widths.reduce((sum, width) => sum + width, 0);
    return (
      <section className="break-inside-avoid">
        <SectionTitle>{section.title}</SectionTitle>
        {section.note ? <p className="mt-1 text-[10.5px] text-stone-500">{section.note}</p> : null}
        <table className="mt-1.5 w-full table-fixed border-collapse text-[11px] leading-snug">
          <colgroup>
            {section.widths.map((width, index) => (
              <col key={index} style={{ width: `${(width / total) * 100}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {section.columns.map((column, index) => (
                <th key={index} scope="col" className={`border border-stone-400 bg-stone-100 px-1.5 py-1 text-left text-[9.5px] font-semibold uppercase tracking-[0.08em] text-stone-600 ${exact}`}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row, rowIndex) => {
              const cells = filledCells(row, example);
              return (
                <tr key={rowIndex}>
                  {cells.map((cell, cellIndex) => {
                    const written = row.cells[cellIndex] === "";
                    return (
                      <td key={cellIndex} className={`h-[22px] border border-stone-400 px-1.5 py-0.5 align-middle ${written ? "italic text-[#77591B]" : "text-stone-800"}`}>
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    );
  }

  return (
    <section className="break-inside-avoid">
      <SectionTitle>{section.title}</SectionTitle>
      {section.note ? <p className="mt-1 text-[10.5px] text-stone-500">{section.note}</p> : null}
      <div className="mt-1 space-y-1">
        {Array.from({ length: section.count }, (_, index) => (
          <span key={index} className="block min-h-[21px] border-b border-stone-400 px-1 pb-0.5 text-[11.5px] italic text-[#77591B]">
            {(example ? section.example?.[index] : "") || " "}
          </span>
        ))}
      </div>
    </section>
  );
}

export function FormSheet({
  form,
  variant,
  company = "",
  phone = "",
  print = false,
}: {
  readonly form: ResourceForm;
  readonly variant: FormVariant;
  /** Printed at the top right; typed by the visitor, never sent anywhere. */
  readonly company?: string;
  readonly phone?: string;
  /** The copy sent to the printer: full sheet width with no screen padding (FormTool scales it to the page). */
  readonly print?: boolean;
}) {
  const example = variant === "example";
  const name = company.trim() || (example ? "Example Heating & Air (sample)" : "");
  const number = phone.trim() || (example ? "(555) 555-0100" : "");
  // Check lists sit two to a row; tables and write-in lines take the full width.
  const checks = form.sections.filter((section) => section.kind === "checks");
  const rest = form.sections.filter((section) => section.kind !== "checks");
  const tablesFirst = form.sections[0]?.kind !== "checks";

  const checkGrid =
    checks.length > 0 ? (
      <div className={checks.length > 1 ? "columns-2 gap-x-7 [&>*]:mb-3" : ""}>
        {checks.map((section) => (
          <Section key={section.title} section={section} example={example} />
        ))}
      </div>
    ) : null;

  const restBlocks = rest.filter((section) => section.kind === "table");
  const lineBlocks = rest.filter((section) => section.kind === "lines");

  return (
    <article className={`w-[816px] bg-white text-[12px] leading-snug text-stone-800 ${print ? "" : "px-12 py-10"}`}>
      <header className="flex items-end justify-between gap-6 border-b-2 border-[#C2A05A] pb-2.5">
        <div className="min-w-0">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#77591B]">{example ? form.exampleKicker : form.kicker}</p>
          <h2 className="mt-0.5 text-[23px] font-semibold tracking-tight text-[#0A0A0A]">{form.title}</h2>
        </div>
        <div className="min-w-[200px] max-w-[300px] text-right">
          {name ? (
            <>
              <p className="break-words text-[14px] font-semibold leading-tight text-[#0A0A0A]">{name}</p>
              {number ? <p className="text-[11.5px] text-stone-700">{number}</p> : null}
            </>
          ) : (
            <>
              <Line />
              <p className="mt-0.5">
                <Label>Your company and phone</Label>
              </p>
            </>
          )}
        </div>
      </header>

      <div className={`mt-3 grid gap-x-6 gap-y-2 ${form.fields.length > 4 ? "grid-cols-3" : "grid-cols-2"}`}>
        {form.fields.map((field) => (
          <div key={field.label}>
            <Label>{field.label}</Label>
            <Line value={example ? field.example : ""} />
          </div>
        ))}
      </div>

      <div className="mt-3.5 space-y-3">
        {tablesFirst ? (
          <>
            <div className={form.fullWidthTables ? "space-y-3" : restBlocks.length > 1 ? "columns-2 gap-x-7 [&>*]:mb-3" : ""}>
              {restBlocks.map((section) => (
                <Section key={section.title} section={section} example={example} />
              ))}
            </div>
            {checks.length === 1 && lineBlocks.length === 1 ? null : checkGrid}
          </>
        ) : (
          <>
            {checkGrid}
            {restBlocks.map((section) => (
              <Section key={section.title} section={section} example={example} />
            ))}
          </>
        )}
        {tablesFirst && checks.length === 1 && lineBlocks.length === 1 ? (
          // A short check list and a short write-in box share the last row.
          <div className="grid grid-cols-2 gap-x-7">
            <Section section={checks[0]} example={example} />
            <Section section={lineBlocks[0]} example={example} />
          </div>
        ) : lineBlocks.length > 0 ? (
          <div className={`grid gap-x-7 gap-y-3 ${lineBlocks.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {lineBlocks.map((section) => (
              <Section key={section.title} section={section} example={example} />
            ))}
          </div>
        ) : null}
      </div>

      {form.signatures.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-x-7">
          {form.signatures.map((who) => (
            <div key={who}>
              <Line />
              <Label>{who}</Label>
            </div>
          ))}
        </div>
      ) : null}

      <footer className="mt-4 border-t border-stone-200 pt-1.5 text-[9.5px] leading-snug text-stone-500">
        {form.sheetNote} Free form from altair-op.com/resources/forms
      </footer>
    </article>
  );
}
