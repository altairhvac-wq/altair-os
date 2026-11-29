import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { loadCalendarFeedPanel } from "@/lib/calendar/panel";
import { loadGoogleCalendarPanel } from "@/lib/google-calendar/panel";
import { canAccessOperationalJobsArea } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { CalendarFeedCard } from "@/shared/components/calendar/CalendarFeedCard";
import { UnauthorizedAccessView } from "@/shared/components/layout/UnauthorizedAccessView";
import {
  MasterContentStack,
  MasterPageCanvas,
  MasterPageHeader,
  MasterShellPage,
  masterSecondaryActionClass,
} from "@/shared/design-system/shell";
import { readGoogleCalendarFlash } from "@/shared/types/google-calendar";

export const metadata: Metadata = {
  title: "Add to my calendar",
};

/**
 * Schedule > Add to my calendar: the office app's place for a person's own
 * calendar link (dispatchers and office staff have no Settings). Owners and
 * admins see the same card on Settings > Integrations.
 */
export default async function ScheduleCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ google_calendar?: string }>;
}) {
  const companyContext = await getActiveCompanyContext();

  if (!companyContext) {
    redirect("/setup");
  }

  if (!canAccessOperationalJobsArea(companyContext)) {
    return (
      <UnauthorizedAccessView description="Schedule access is limited to roles that can view or manage jobs." />
    );
  }

  const [view, google, params] = await Promise.all([
    loadCalendarFeedPanel(companyContext),
    loadGoogleCalendarPanel(companyContext),
    searchParams,
  ]);

  return (
    <MasterShellPage density="compact" data-testid="page-schedule-calendar">
      <MasterPageCanvas width="standard">
        <MasterContentStack density="compact">
          <MasterPageHeader
            title="Add to my calendar"
            subtitle="Your jobs in the calendar app you already use."
            density="compact"
            secondaryAction={
              <Link href="/schedule" className={masterSecondaryActionClass}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Back to Schedule</span>
                <span className="sm:hidden">Back</span>
              </Link>
            }
          />
          <div className="min-w-0 max-w-3xl">
            <CalendarFeedCard
              view={view}
              google={google}
              googleFlash={readGoogleCalendarFlash(params.google_calendar)}
              returnTo="/schedule/calendar"
            />
          </div>
        </MasterContentStack>
      </MasterPageCanvas>
    </MasterShellPage>
  );
}
