import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCompanyAccessScope } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { listDeletedLeads } from "@/lib/database/queries/leads";
import { DeletedLeadsList } from "@/shared/components/leads/DeletedLeadsList";
import { UnauthorizedAccessView } from "@/shared/components/layout/UnauthorizedAccessView";

export const metadata: Metadata = {
  title: "Recently deleted leads",
};

/**
 * Leads moved here with "Delete lead" on the pipeline. Nothing is erased:
 * Restore puts a lead back exactly as it was.
 */
export default async function DeletedLeadsPage() {
  const companyContext = await getActiveCompanyContext();

  if (!companyContext) {
    redirect("/setup");
  }

  if (!getCompanyAccessScope(companyContext).canManageCustomers) {
    return (
      <UnauthorizedAccessView description="Leads are limited to office and dispatch roles." />
    );
  }

  const leads = await listDeletedLeads(companyContext.company.id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <div>
        <Link
          href="/customers?tab=pipeline"
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          ← Lead pipeline
        </Link>
        <h1 className="mt-2 text-xl font-semibold text-slate-900">Recently deleted leads</h1>
        <p className="mt-1 text-sm text-slate-600">
          Deleted leads are out of your pipeline and counts. Restore one to put it back exactly
          as it was.
        </p>
      </div>
      <DeletedLeadsList leads={leads} timeZone={companyContext.company.timezone} />
    </div>
  );
}
