import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { HelpLine } from "@/shared/components/support/HelpNoteView";
import { TECHNICIAN_HELP_PATH, technicianHelpNotePath } from "@/shared/lib/help/technician-help";
import type { HelpNote } from "@/shared/lib/help/types";

/**
 * One how-to note inside the technician app: the steps, what to know first,
 * and a button that opens the screen the note starts on. The same text as the
 * office Help page and the public /how-to page, in the technician shell.
 */

const CARD = "rounded-2xl border border-altair-border/40 bg-altair-paper p-4 shadow-[var(--elev-hairline)]";
const quietLinkClass =
  "inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-sm text-sm font-semibold text-[var(--brand-metal-text)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]";

type TechnicianHelpNoteViewProps = {
  note: HelpNote;
  /** Related notes this person can open here. */
  related: readonly HelpNote[];
};

export function TechnicianHelpNoteView({ note, related }: TechnicianHelpNoteViewProps) {
  // A public page (installing the app) opens outside the technician shell.
  const startsOutsideApp = note.surface === "any";

  return (
    <div data-testid="page-technician-help-note" className="space-y-4 px-1 pb-6 pt-1">
      <Link href={TECHNICIAN_HELP_PATH} className={quietLinkClass}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Help
      </Link>

      <header>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-altair-ink-on-paper">{note.title}</h1>
        <p className="mt-0.5 text-sm text-altair-ink-on-paper-secondary">{note.summary}</p>
      </header>

      <section aria-label="Steps" className={CARD}>
        <ol className="space-y-3.5">
          {note.steps.map((step, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-altair-brass/20 text-xs font-bold text-[var(--brand-metal-text)]"
              >
                {index + 1}
              </span>
              <span className="text-[15px] leading-relaxed text-altair-ink-on-paper-secondary">
                <span className="sr-only">Step {index + 1}: </span>
                <HelpLine text={step} />
              </span>
            </li>
          ))}
        </ol>

        <Link
          href={note.startHref}
          prefetch={startsOutsideApp ? false : undefined}
          className="mt-5 inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-altair-brass px-4 py-2.5 text-sm font-bold text-[#1C1913] transition-colors hover:bg-altair-brass-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          {note.startLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {note.goodToKnow && note.goodToKnow.length > 0 ? (
        <section className={CARD}>
          <h2 className="text-sm font-bold text-altair-ink-on-paper">Good to know</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-altair-ink-on-paper-secondary">
            {note.goodToKnow.map((line, index) => (
              <li key={index}>
                <HelpLine text={line} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className={CARD}>
          <h2 className="text-sm font-bold text-altair-ink-on-paper">Often next</h2>
          <ul className="mt-1">
            {related.map((other) => (
              <li key={other.slug}>
                <Link href={technicianHelpNotePath(other.slug)} className={quietLinkClass}>
                  {other.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
