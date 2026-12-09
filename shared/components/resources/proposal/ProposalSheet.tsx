import {
  PROPOSAL_TIERS,
  proposalDateLabel,
  proposalLines,
  proposalPrice,
  proposalSteps,
  proposalValidUntil,
  type ProposalDoc,
} from "@/shared/lib/resources/proposal";

/**
 * The good-better-best proposal as a letter-size sheet: three options side
 * by side, what every option includes, the terms and a line to sign. Shown
 * scaled as the builder's live preview and printed (or saved as PDF) at full
 * size. No hooks.
 */

const exact = "[print-color-adjust:exact] [-webkit-print-color-adjust:exact]";
const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function Label({ children }: { readonly children: React.ReactNode }) {
  return <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-stone-500">{children}</span>;
}

/** Typed text, or a line to write on when the box was left empty. */
function Filled({ value, className = "" }: { readonly value: string; readonly className?: string }) {
  return value.trim() ? <span className={className}>{value}</span> : <span className="block min-h-[18px] border-b border-stone-400" />;
}

export function ProposalSheet({ doc, print = false }: { readonly doc: ProposalDoc; readonly print?: boolean }) {
  const steps = proposalSteps(doc);
  const until = proposalValidUntil(doc.date, doc.validDays);
  const every = proposalLines(doc.everyOption);

  return (
    <article className={`w-[816px] bg-white text-[12px] leading-snug text-stone-800 ${print ? "" : "px-12 py-10"}`}>
      <header className="flex items-start justify-between gap-6 border-b-2 border-[#C2A05A] pb-3">
        <div className="min-w-0">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#77591B]">Proposal</p>
          <h2 className="mt-0.5 break-words text-[22px] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{doc.job.trim() || "Your options"}</h2>
        </div>
        <div className="min-w-[210px] max-w-[300px] text-right">
          {doc.company.trim() ? (
            <>
              <p className="break-words text-[14px] font-semibold leading-tight text-[#0A0A0A]">{doc.company}</p>
              {doc.phone.trim() ? <p className="text-[11.5px] text-stone-700">{doc.phone}</p> : null}
              {doc.license.trim() ? <p className="text-[10.5px] text-stone-500">License {doc.license}</p> : null}
            </>
          ) : (
            <>
              <span className="block min-h-[20px] border-b border-stone-400" />
              <Label>Your company and phone</Label>
            </>
          )}
        </div>
      </header>

      <div className="mt-3 grid grid-cols-[1.3fr_1.5fr_1fr_1fr] gap-x-5">
        <div>
          <Label>Prepared for</Label>
          <p className="mt-0.5 text-[12.5px] text-stone-900">
            <Filled value={doc.customer} />
          </p>
        </div>
        <div>
          <Label>Address</Label>
          <p className="mt-0.5 text-[12.5px] text-stone-900">
            <Filled value={doc.address} />
          </p>
        </div>
        <div>
          <Label>Date</Label>
          <p className="mt-0.5 text-[12.5px] text-stone-900">
            <Filled value={doc.date ? proposalDateLabel(doc.date) : ""} />
          </p>
        </div>
        <div>
          <Label>Prices hold until</Label>
          <p className="mt-0.5 text-[12.5px] text-stone-900">
            <Filled value={until ? proposalDateLabel(until) : ""} />
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {doc.options.map((option, index) => {
          const price = proposalPrice(option.price);
          const recommended = doc.recommended === index;
          const includes = proposalLines(option.includes);
          return (
            <section
              key={index}
              className={`relative flex flex-col rounded-lg border px-3.5 pb-3.5 pt-4 ${exact} ${recommended ? "border-[#A4823A] bg-[#fbf6e9] ring-1 ring-inset ring-[#C2A05A]/50" : "border-stone-300 bg-white"}`}
            >
              {recommended ? (
                <p className={`absolute -top-2.5 left-3 rounded-full bg-[#0d0f0c] px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#f3ebdd] ${exact}`}>We recommend</p>
              ) : null}
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#77591B]">{PROPOSAL_TIERS[index]}</p>
              <h3 className="mt-0.5 min-h-[20px] break-words text-[16px] font-semibold leading-tight text-[#0A0A0A]">{option.name}</h3>
              <p className="mt-1.5 min-h-[30px] break-words text-[11.5px] leading-snug text-stone-700">{option.equipment}</p>

              <div className="mt-2.5 border-t border-stone-200 pt-2.5">
                {price !== null ? (
                  <p className="text-[24px] font-semibold leading-none tracking-tight tabular-nums text-[#0A0A0A]">{usd(price)}</p>
                ) : (
                  <p className="flex items-end gap-1 text-[18px] font-semibold leading-none text-stone-400">
                    $<span className="mb-0.5 block h-px flex-1 bg-stone-400" />
                  </p>
                )}
                <p className="mt-1 min-h-[14px] text-[10.5px] text-stone-500">{steps[index] !== null ? `${usd(steps[index] ?? 0)} more than ${PROPOSAL_TIERS[0]}` : index === 0 && price !== null ? "installed" : ""}</p>
              </div>

              <ul className="mt-2 flex-1 space-y-1 text-[11.5px] leading-snug">
                {includes.length > 0
                  ? includes.map((line) => (
                      <li key={line} className="flex gap-1.5">
                        <span aria-hidden="true" className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[#A4823A]" />
                        <span className="break-words">{line}</span>
                      </li>
                    ))
                  : [0, 1, 2].map((line) => <li key={line} className="h-[18px] border-b border-stone-300" />)}
              </ul>

              {option.warranty.trim() ? <p className="mt-2.5 border-t border-stone-200 pt-2 text-[10.5px] text-stone-600">{option.warranty}</p> : null}
            </section>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-[1.1fr_1fr] gap-x-7">
        <section>
          <h3 className="border-b border-[#C2A05A] pb-0.5 text-[12.5px] font-semibold text-[#0A0A0A]">Every option includes</h3>
          <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug">
            {every.length > 0
              ? every.map((line) => (
                  <li key={line} className="flex gap-1.5">
                    <span aria-hidden="true" className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[#A4823A]" />
                    <span className="break-words">{line}</span>
                  </li>
                ))
              : [0, 1, 2].map((line) => <li key={line} className="h-[18px] border-b border-stone-300" />)}
          </ul>
        </section>
        <section>
          <h3 className="border-b border-[#C2A05A] pb-0.5 text-[12.5px] font-semibold text-[#0A0A0A]">Terms</h3>
          {doc.terms.trim() ? (
            <p className="mt-1.5 whitespace-pre-line break-words text-[11px] leading-snug text-stone-700">{doc.terms}</p>
          ) : (
            <div className="mt-1.5 space-y-0">
              {[0, 1, 2].map((line) => (
                <span key={line} className="block h-[18px] border-b border-stone-300" />
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mt-5 rounded-lg border border-stone-300 px-4 py-3">
        <p className="text-[11.5px] font-semibold text-[#0A0A0A]">I choose:</p>
        <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-[12px]">
          {doc.options.map((option, index) => (
            <span key={index} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-3.5 w-3.5 rounded-sm border border-stone-500" />
              {PROPOSAL_TIERS[index]}
              {option.name.trim() ? <span className="text-stone-500">({option.name})</span> : null}
            </span>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-[2fr_1fr] gap-x-7">
          <div>
            <span className="block min-h-[20px] border-b border-stone-400" />
            <Label>Customer signature</Label>
          </div>
          <div>
            <span className="block min-h-[20px] border-b border-stone-400" />
            <Label>Date</Label>
          </div>
        </div>
      </section>

    </article>
  );
}
