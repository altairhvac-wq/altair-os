import { HelpLibrary, type HelpLibraryNote } from "@/shared/components/support/HelpLibrary";
import { TECHNICIAN_HELP_PATH } from "@/shared/lib/help/technician-help";

/**
 * The technician's Help screen (/tech/help): the how-to notes written for the
 * technician view, with the same search box the office Help page has.
 *
 * Reached from the Help card on the technician home. It holds only the fixed
 * notes; nothing about the company, a customer or a job is read here.
 */

const CARD = "rounded-2xl border border-altair-border/40 bg-altair-paper p-4 shadow-[var(--elev-hairline)]";

/** One heading for the whole list: on a phone the notes read best in the order of the day. */
const AREAS = [{ id: "all", label: "How do I..." }] as const;

type TechnicianHelpViewProps = {
  /** Only the notes this person can follow, in catalog order. */
  notes: readonly Omit<HelpLibraryNote, "areaId">[];
};

export function TechnicianHelpView({ notes }: TechnicianHelpViewProps) {
  const listed = notes.map((note) => ({ ...note, areaId: AREAS[0].id }));

  return (
    <div data-testid="page-technician-help" className="space-y-4 px-1 pb-6 pt-1">
      <header>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-altair-ink-on-paper">Help</h1>
        <p className="mt-0.5 text-sm text-altair-ink-on-paper-secondary">
          Short notes on doing your day in the app. Each one ends with a button that opens the right screen.
        </p>
      </header>

      <section aria-label="How-to notes" className={CARD}>
        <HelpLibrary
          notes={listed}
          areas={AREAS}
          basePath={TECHNICIAN_HELP_PATH}
          searchPlaceholder="Search: photos, clock in, receipt"
          noResultsText="Nothing matches that yet. Try one word, like photo or time."
        />
      </section>

      <p className="px-1 text-[13px] leading-relaxed text-altair-ink-on-paper-secondary">
        Something missing from a job, or a screen you cannot open? Your office sets what each person can see and do.
      </p>
    </div>
  );
}
