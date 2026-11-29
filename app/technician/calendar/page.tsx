import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { loadCalendarFeedPanel } from "@/lib/calendar/panel";
import { loadGoogleCalendarPanel } from "@/lib/google-calendar/panel";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { CalendarFeedCard } from "@/shared/components/calendar/CalendarFeedCard";
import { readGoogleCalendarFlash } from "@/shared/types/google-calendar";

export const metadata: Metadata = {
  title: "Add jobs to my calendar",
};

/**
 * The technician app's place for a person's own calendar link, reached from
 * Schedule. Everyone who can open the technician app may open it; the card
 * says so plainly when a role has no jobs to show, and the actions check
 * again on the server.
 */
export default async function TechnicianCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ google_calendar?: string }>;
}) {
  const context = await getActiveCompanyContext();

  if (!context) {
    redirect("/setup");
  }

  const [view, google, params] = await Promise.all([
    loadCalendarFeedPanel(context),
    loadGoogleCalendarPanel(context),
    searchParams,
  ]);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-3" data-testid="page-technician-calendar">
      <Link
        href="/technician/schedule"
        className="inline-flex min-h-11 w-fit touch-manipulation items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Schedule
      </Link>
      <div>
        <h1 className="text-lg font-bold tracking-tight text-slate-900">Add jobs to my calendar</h1>
        <p className="mt-0.5 text-sm leading-6 text-slate-600">
          Your jobs show up next to the rest of your day, in the calendar you already use.
        </p>
      </div>
      <CalendarFeedCard
        view={view}
        google={google}
        googleFlash={readGoogleCalendarFlash(params.google_calendar)}
        returnTo="/technician/calendar"
      />
    </div>
  );
}
