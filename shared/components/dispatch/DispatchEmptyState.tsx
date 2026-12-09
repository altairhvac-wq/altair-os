import { Radio, SearchX } from "lucide-react";
import { EmptyState } from "@/shared/design-system/components";

type DispatchEmptyStateProps = {
  variant: "no-results" | "no-jobs";
  canDispatchJobs?: boolean;
};

export function DispatchEmptyState({
  variant,
  canDispatchJobs = false,
}: DispatchEmptyStateProps) {
  const title =
    variant === "no-jobs" ? "No jobs today" : "No jobs match";
  const description =
    variant === "no-jobs"
      ? canDispatchJobs
        ? "Jobs scheduled for today show up here so you can assign them. Jobs on other days are under Work, All Jobs."
        : "Jobs scheduled for today show up here once the office assigns them."
      : "Try a different search or filter.";

  return (
    <div className="flex min-h-[10rem] items-center justify-center py-6 sm:min-h-[12rem] sm:py-8">
      <EmptyState
        title={title}
        description={description}
        tone="neutral"
        className="border-altair-border/60 bg-white/[0.04] text-altair-paper shadow-none [&_h3]:text-altair-paper [&_p]:text-altair-ink-on-graphite-muted [&_.rounded-xl]:border-altair-border [&_.rounded-xl]:bg-white/[0.06] [&_.rounded-xl]:text-altair-ink-on-graphite-muted"
        icon={
          variant === "no-results" ? (
            <SearchX className="h-6 w-6" />
          ) : (
            <Radio className="h-6 w-6" />
          )
        }
        action={
          variant === "no-jobs" && canDispatchJobs
            ? {
                label: "See all jobs",
                href: "/work?view=all",
              }
            : undefined
        }
      />
    </div>
  );
}
