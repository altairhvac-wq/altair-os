"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { restoreLeadFromTrashAction } from "@/app/actions/leads";
import type { DeletedLeadSummary } from "@/lib/database/queries/leads";
import { formatActionError } from "@/shared/lib/operational-errors";
import { formatLeadSource } from "@/shared/types/lead";

type DeletedLeadsListProps = {
  leads: DeletedLeadSummary[];
  timeZone: string;
};

function formatDeletedOn(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleDateString("en-US");
  }
}

export function DeletedLeadsList({ leads, timeZone }: DeletedLeadsListProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (leads.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-600">
        No deleted leads.
      </p>
    );
  }

  function handleRestore(leadId: string) {
    if (isPending) return;
    setError(null);
    setPendingId(leadId);
    startTransition(async () => {
      const result = await restoreLeadFromTrashAction(leadId);
      setPendingId(null);
      if (result.error || !result.restored) {
        setError(formatActionError(result.error, "We couldn't restore this lead."));
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {leads.map((lead) => {
          const name = `${lead.firstName} ${lead.lastName}`.trim() || lead.companyName || "Unnamed lead";
          return (
            <li key={lead.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{name}</p>
                <p className="text-xs text-slate-500">
                  {formatLeadSource(lead.source)} · deleted {formatDeletedOn(lead.deletedAt, timeZone)}
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleRestore(lead.id)}
                className="admin-btn-secondary shrink-0 text-xs"
              >
                {pendingId === lead.id ? "Restoring…" : "Restore"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
