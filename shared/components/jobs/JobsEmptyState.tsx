import { Calendar, SearchX, UserPlus, Wrench } from "lucide-react";
import { Button } from "@/shared/design-system/components";
import { adminEmptyWrapClass } from "@/shared/lib/admin-density";

type JobsEmptyStateProps = {
  variant:
    | "no-jobs"
    | "no-results"
    | "no-jobs-today"
    | "no-customer-search-results"
    | "no-company-customers";
  onCreateJob?: () => void;
  canAddCustomer?: boolean;
  /** For "no-jobs-today": how many jobs the company has on other days, so the screen never reads as "your job is gone". */
  otherJobsCount?: number;
  /** For "no-jobs-today": switches the list to every job. */
  onShowAllJobs?: () => void;
  /** @deprecated Mission Control unifies presentation; retained for call-site compatibility. */
  northStar?: boolean;
};

/**
 * Calm Mission Control empty states — paper surface, quiet copy, sparse brass CTA.
 */
export function JobsEmptyState({
  variant,
  onCreateJob,
  canAddCustomer = false,
  otherJobsCount = 0,
  onShowAllJobs,
}: JobsEmptyStateProps) {
  const isNoResults = variant === "no-results";
  const isNoJobsToday = variant === "no-jobs-today";
  const isNoCustomerSearchResults = variant === "no-customer-search-results";
  const isNoCompanyCustomers = variant === "no-company-customers";

  const icon =
    isNoResults || isNoCustomerSearchResults
      ? SearchX
      : isNoJobsToday
        ? Calendar
        : Wrench;

  const title = isNoCompanyCustomers
    ? "Add a customer first"
    : isNoCustomerSearchResults
      ? "No matching customers"
      : isNoResults
        ? "No jobs found"
        : isNoJobsToday
          ? "No jobs today"
          : "Let's schedule your first job";

  const description = isNoCompanyCustomers
    ? canAddCustomer
      ? "Jobs need a customer. Add one, then come back here to put work on the board."
      : "Jobs need a customer. Ask your office team to add one before scheduling."
    : isNoCustomerSearchResults
      ? "Try a different name, phone number, or company."
      : isNoResults
        ? "Try adjusting your search or filters to find the work you need."
        : isNoJobsToday
          ? otherJobsCount > 0
            ? `Nothing is scheduled for today. You have ${otherJobsCount} ${otherJobsCount === 1 ? "job" : "jobs"} on other days.`
            : "Nothing is scheduled for today."
          : onCreateJob
            ? "Put work on the board — then you can estimate, dispatch, and invoice from it."
            : "Assigned and scheduled jobs will appear here once dispatch adds work to the board.";

  const Icon = icon;

  return (
    <div className={adminEmptyWrapClass}>
      <div className="w-full max-w-md rounded-xl border border-altair-border bg-altair-paper-subtle px-5 py-6 text-center">
        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-altair-paper shadow-sm ring-1 ring-altair-border">
          <Icon className="h-4 w-4 text-altair-ink-on-paper-muted" />
        </div>

        <p className="mt-3 text-sm font-semibold text-altair-ink-on-paper">
          {title}
        </p>

        <p className="mt-1 text-xs leading-relaxed text-altair-ink-on-paper-secondary">
          {description}
        </p>

        {isNoCompanyCustomers && canAddCustomer ? (
          <div className="mt-4 flex justify-center">
            <Button
              href="/customers"
              size="sm"
              leadingIcon={<UserPlus className="h-3.5 w-3.5" />}
            >
              Go to Customers
            </Button>
          </div>
        ) : null}

        {(variant === "no-jobs" || variant === "no-jobs-today") && (onCreateJob || (isNoJobsToday && otherJobsCount > 0 && onShowAllJobs)) ? (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {isNoJobsToday && otherJobsCount > 0 && onShowAllJobs ? (
              <Button size="sm" onClick={onShowAllJobs} leadingIcon={<Calendar className="h-3.5 w-3.5" />}>
                See all jobs
              </Button>
            ) : null}
            {onCreateJob ? (
            <Button
              size="sm"
              onClick={onCreateJob}
              leadingIcon={<Wrench className="h-3.5 w-3.5" />}
            >
              {variant === "no-jobs-today" ? "New Job" : "Create your first job"}
            </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
