import { formatDate } from "@/shared/types/customer";

type EstimateIdentityCardProps = {
  estimateNumber: string;
  issueDate: string;
  validUntil?: string | null;
  northStar?: boolean;
  /** The company's time zone, so a timestamp shows the day it was there. */
  timeZone?: string;
};

export function EstimateIdentityCard({
  estimateNumber,
  issueDate,
  validUntil,
  northStar = false,
  timeZone,
}: EstimateIdentityCardProps) {
  const trimmedValidUntil = validUntil?.trim();
  const numberClass = northStar
    ? "text-sm font-bold tabular-nums tracking-tight text-altair-ink-on-paper sm:text-base print:text-sm print:text-slate-900"
    : "text-sm font-bold tabular-nums tracking-tight text-slate-900 sm:text-base print:text-sm";
  const metaClass = northStar
    ? "text-xs leading-snug text-altair-ink-on-paper-muted print:text-slate-700"
    : "text-xs leading-snug text-slate-600 print:text-slate-700";

  return (
    <div className="estimate-document-meta min-w-0">
      <p className={numberClass}>{estimateNumber}</p>
      <p className={`mt-0.5 ${metaClass}`}>
        Created {formatDate(issueDate, timeZone)}
        {trimmedValidUntil ? (
          <>
            <span className={northStar ? "text-altair-brass" : "text-slate-400"} aria-hidden>
              {" "}
              ·{" "}
            </span>
            Valid until {formatDate(trimmedValidUntil)}
          </>
        ) : null}
      </p>
    </div>
  );
}
