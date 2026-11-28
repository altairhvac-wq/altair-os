import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronRight } from "lucide-react";
import { TechnicianScheduleContent } from "../schedule-content";

type TechnicianSchedulePageProps = {
  searchParams: Promise<{ jobId?: string }>;
};

export const metadata: Metadata = {
  title: "Schedule",
};

export default async function TechnicianSchedulePage({
  searchParams,
}: TechnicianSchedulePageProps) {
  const { jobId } = await searchParams;

  return (
    <>
      <TechnicianScheduleContent initialJobId={jobId ?? null} />
      <Link
        href="/technician/calendar"
        data-testid="technician-schedule-calendar-link"
        className="mt-4 flex min-h-12 w-full touch-manipulation items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-[0_1px_8px_-2px_rgb(15_23_42_/_0.08)] transition-colors hover:bg-slate-50 active:bg-slate-100"
      >
        <CalendarDays className="h-5 w-5 shrink-0 text-altair-brass" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block">Add jobs to my calendar</span>
          <span className="block text-xs font-medium text-slate-500">Google, Apple or Outlook on your phone</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </Link>
    </>
  );
}
