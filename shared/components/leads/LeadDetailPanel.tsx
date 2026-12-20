"use client";

import { useEffect, useState, useTransition } from "react";
import { useConfirm } from "@/shared/design-system/dialog";
import Link from "next/link";
import { CustomerNameLink } from "@/shared/components/customers/CustomerNameLink";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileText,
  Mail,
  Phone,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import {
  addLeadNoteAction,
  convertLeadToCustomerAction,
  getLeadActivitiesAction,
  logLeadCallAction,
  logLeadEmailAction,
  markLeadLostAction,
  markLeadWonAction,
  moveLeadToTrashAction,
  prepareLeadEstimateAction,
} from "@/app/actions/leads";
import type { LeadAssignableMember } from "@/lib/database/queries/leads";
import { DesktopConditionalDetailPanel } from "@/shared/components/layout/DesktopConditionalDetailPanel";
import { LeadActivityTimeline } from "@/shared/components/leads/LeadActivityTimeline";
import { LeadFollowUpAiAssistant } from "@/shared/components/leads/LeadFollowUpAiAssistant";
import { LeadFollowUpCard } from "@/shared/components/leads/LeadFollowUpCard";
import {
  LeadForm,
  type LeadCreateOutcome,
} from "@/shared/components/leads/LeadForm";
import { LeadStatusBadge } from "@/shared/components/leads/LeadStatusBadge";
import { ls } from "@/shared/components/leads/north-star-m14/lead-north-star-styles";
import { NetworkReferralAttribution } from "@/shared/components/leads/NetworkReferralBadge";
import { useCompanyTimezone } from "@/shared/lib/company-timezone";
import { shouldPromptConvertOnWon } from "@/shared/lib/leads/lead-conversion";
import { formatActionError } from "@/shared/lib/operational-errors";
import { buildSalesHubHref } from "@/shared/lib/sales/sales-hub";
import type { LeadActivity } from "@/shared/types/lead-activity";
import {
  formatLeadName,
  formatLeadSource,
  isLeadClosed,
  LEAD_LOST_REASON_OPTIONS,
  type Lead,
} from "@/shared/types/lead";

type PanelMode = "detail" | "create" | "empty";

type LeadDetailPanelProps = {
  mode: PanelMode;
  lead: Lead | null;
  initialActivities: LeadActivity[];
  assignableMembers: LeadAssignableMember[];
  aiFeaturesEnabled: boolean;
  aiDraftingConfigured: boolean;
  onClose: () => void;
  onCreateSuccess: (lead: Lead, outcome?: LeadCreateOutcome) => void;
  onCreateCancel: () => void;
  onLeadUpdated: (lead: Lead) => void;
  /** Called after "Delete lead" moved it to Recently deleted. */
  onLeadDeleted?: (leadId: string) => void;
  northStar?: boolean;
};

export function LeadDetailPanel({
  mode,
  lead,
  initialActivities,
  assignableMembers,
  aiFeaturesEnabled,
  aiDraftingConfigured,
  onClose,
  onCreateSuccess,
  onCreateCancel,
  onLeadUpdated,
  onLeadDeleted,
  northStar = false,
}: LeadDetailPanelProps) {
  const { confirm, confirmDialog } = useConfirm();
  const router = useRouter();
  const timeZone = useCompanyTimezone();
  const [note, setNote] = useState("");
  const [activities, setActivities] = useState(initialActivities);
  const [lostReason, setLostReason] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionWarning, setActionWarning] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isOpen = mode !== "empty";

  useEffect(() => {
    setNote("");
    setActionError(null);
    setActionWarning(null);
  }, [lead?.id, mode]);

  useEffect(() => {
    setActivities(initialActivities);
  }, [initialActivities]);

  useEffect(() => {
    if (!lead || mode !== "detail") {
      return;
    }

    let cancelled = false;

    void getLeadActivitiesAction(lead.id).then((result) => {
      if (!cancelled && result.activities) {
        setActivities(result.activities);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [lead, mode]);

  const title =
    mode === "create"
      ? "New lead"
      : mode === "detail" && lead
        ? formatLeadName(lead)
        : "Lead details";

  const subtitle =
    mode === "create"
      ? "Capture a new opportunity before it becomes a customer"
      : mode === "detail" && lead
        ? formatLeadSource(lead.source)
        : undefined;

  function runAction(action: () => Promise<void>) {
    setActionError(null);
    setActionWarning(null);
    startTransition(action);
  }

  function handleAddNote() {
    if (!lead || !note.trim()) {
      return;
    }

    runAction(async () => {
      const result = await addLeadNoteAction(lead.id, note);
      if (result.error) {
        setActionError(formatActionError(result.error, "We couldn't save the note."));
        return;
      }

      setNote("");
      router.refresh();
    });
  }

  function handleLogCall() {
    if (!lead) return;

    runAction(async () => {
      const result = await logLeadCallAction(lead.id);
      if (result.error || !result.lead) {
        setActionError(formatActionError(result.error, "We couldn't log the call."));
        return;
      }

      onLeadUpdated(result.lead);
      router.refresh();
    });
  }

  function handleLogEmail() {
    if (!lead) return;

    runAction(async () => {
      const result = await logLeadEmailAction(lead.id);
      if (result.error || !result.lead) {
        setActionError(formatActionError(result.error, "We couldn't log the email."));
        return;
      }

      onLeadUpdated(result.lead);
      router.refresh();
    });
  }

  function handleCreateEstimate() {
    if (!lead) return;

    runAction(async () => {
      const result = await prepareLeadEstimateAction(lead.id);
      if (result.error || !result.customerId) {
        setActionError(
          formatActionError(result.error, "We couldn't prepare this estimate."),
        );
        return;
      }

      if (result.warning) {
        setActionWarning(result.warning);
      }

      if (result.lead) {
        onLeadUpdated(result.lead);
      }

      router.push(
        buildSalesHubHref("estimates", {
          customerId: result.customerId,
          create: "1",
          leadId: lead.id,
        }),
      );
    });
  }

  function handleConvert() {
    if (!lead) return;

    runAction(async () => {
      const result = await convertLeadToCustomerAction(lead.id);
      if (result.error || !result.lead) {
        setActionError(
          formatActionError(result.error, "We couldn't convert this lead."),
        );
        return;
      }

      if (result.warning) {
        setActionWarning(result.warning);
      }

      onLeadUpdated(result.lead);
      router.refresh();
    });
  }

  async function handleMarkWon() {
    if (!lead) return;

    if (shouldPromptConvertOnWon(lead)) {
      const confirmed = await confirm({
        title: "Convert to customer and mark won?",
        description:
          "This lead is not linked to a customer yet, so marking it won will create the customer record too.",
        confirmLabel: "Convert and mark won",
      });
      if (!confirmed) {
        return;
      }
    }

    runAction(async () => {
      const result = await markLeadWonAction(
        lead.id,
        shouldPromptConvertOnWon(lead),
      );
      if (result.error || !result.lead) {
        setActionError(formatActionError(result.error, "We couldn't mark this lead won."));
        return;
      }

      onLeadUpdated(result.lead);
      router.refresh();
    });
  }

  async function handleDelete() {
    if (!lead || isPending) return;
    const ok = await confirm({
      title: "Delete this lead?",
      description:
        "It leaves your lead pipeline and counts. You can bring it back from Recently deleted leads on the Customers page.",
      confirmLabel: "Delete lead",
      destructive: true,
    });
    if (!ok) return;

    runAction(async () => {
      const result = await moveLeadToTrashAction(lead.id);
      if (result.error || !result.deleted) {
        setActionError(formatActionError(result.error, "We couldn't delete this lead."));
        return;
      }

      onLeadDeleted?.(lead.id);
      router.refresh();
    });
  }

  function handleMarkLost() {
    if (!lead) return;

    runAction(async () => {
      const result = await markLeadLostAction(
        lead.id,
        lostReason.trim() || undefined,
      );
      if (result.error || !result.lead) {
        setActionError(formatActionError(result.error, "We couldn't mark this lead lost."));
        return;
      }

      onLeadUpdated(result.lead);
      router.refresh();
    });
  }

  return (
    <DesktopConditionalDetailPanel
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      ariaLabel={mode === "create" ? "Create lead" : "Lead details"}
    >
      {mode === "create" ? (
        <LeadForm
          mode="create"
          assignableMembers={assignableMembers}
          onSuccess={onCreateSuccess}
          onCancel={onCreateCancel}
          northStar={northStar}
        />
      ) : null}

      {mode === "detail" && lead ? (
        <div className="space-y-6">
          <div
            className={
              northStar
                ? ls.sectionCard
                : "rounded-xl border border-slate-200 bg-white p-4"
            }
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3
                  className={
                    northStar
                      ? "text-lg font-bold text-[#17130E]"
                      : "text-lg font-bold text-slate-900"
                  }
                >
                  {lead.convertedCustomerId ? (
                    <CustomerNameLink
                      customerId={lead.convertedCustomerId}
                      customerName={formatLeadName(lead)}
                      canManageCustomers
                      linkClassName={
                        northStar
                          ? "text-lg font-bold text-[#17130E] transition-colors hover:text-[#5F4715]"
                          : "text-lg font-bold text-slate-900 transition-colors hover:text-cyan-700"
                      }
                    />
                  ) : (
                    formatLeadName(lead)
                  )}
                </h3>
                <div
                  className={`mt-2 space-y-1 text-sm ${
                    northStar ? ls.secondaryText : "text-slate-600"
                  }`}
                >
                  {lead.phone ? <p>{lead.phone}</p> : null}
                  {lead.email ? <p>{lead.email}</p> : null}
                </div>
              </div>
              <LeadStatusBadge status={lead.status} northStar={northStar} />
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt
                  className={
                    northStar ? ls.sectionLabel : "text-xs font-medium uppercase tracking-wide text-slate-500"
                  }
                >
                  Source
                </dt>
                <dd className={northStar ? ls.sectionValue : "mt-1 text-slate-800"}>
                  {formatLeadSource(lead.source)}
                </dd>
              </div>
              <div>
                <dt
                  className={
                    northStar ? ls.sectionLabel : "text-xs font-medium uppercase tracking-wide text-slate-500"
                  }
                >
                  Assigned user
                </dt>
                <dd className={northStar ? ls.sectionValue : "mt-1 text-slate-800"}>
                  {lead.assignedUserName ?? "Unassigned"}
                </dd>
              </div>
            </dl>

            {lead.networkReferral ? (
              <div className="mt-4">
                <NetworkReferralAttribution referral={lead.networkReferral} />
              </div>
            ) : null}

            {lead.convertedCustomerId ? (
              <p className="mt-4 text-sm">
                <Link
                  href={`/customers/${lead.convertedCustomerId}`}
                  className={
                    northStar
                      ? ls.linkAccent
                      : "font-medium text-cyan-700 hover:text-cyan-800"
                  }
                >
                  View customer record
                </Link>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {lead.phone ? (
              <a
                href={`tel:${lead.phone}`}
                className={
                  northStar
                    ? `${ls.secondaryButton} text-xs`
                    : "admin-btn-secondary text-xs"
                }
              >
                <Phone className="mr-1.5 inline h-3.5 w-3.5" />
                Call
              </a>
            ) : null}
            {lead.email ? (
              <a
                href={`mailto:${lead.email}`}
                className={
                  northStar
                    ? `${ls.secondaryButton} text-xs`
                    : "admin-btn-secondary text-xs"
                }
              >
                <Mail className="mr-1.5 inline h-3.5 w-3.5" />
                Email
              </a>
            ) : null}
            <button
              type="button"
              disabled={isPending || isLeadClosed(lead.status)}
              onClick={handleCreateEstimate}
              className={
                northStar
                  ? `${ls.secondaryButton} text-xs`
                  : "admin-btn-secondary text-xs"
              }
            >
              <FileText className="mr-1.5 inline h-3.5 w-3.5" />
              Create estimate
            </button>
            <button
              type="button"
              disabled={
                isPending ||
                Boolean(lead.convertedCustomerId) ||
                isLeadClosed(lead.status)
              }
              onClick={handleConvert}
              className={
                northStar
                  ? `${ls.secondaryButton} text-xs`
                  : "admin-btn-secondary text-xs"
              }
            >
              <UserPlus className="mr-1.5 inline h-3.5 w-3.5" />
              Convert to customer
            </button>
            <button
              type="button"
              disabled={isPending || isLeadClosed(lead.status)}
              onClick={handleMarkWon}
              className={
                northStar
                  ? `${ls.secondaryButton} text-xs`
                  : "admin-btn-secondary text-xs"
              }
            >
              <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5" />
              Mark won
            </button>
          </div>

          {!isLeadClosed(lead.status) ? (
            <div
              className={
                northStar
                  ? ls.sectionCard
                  : "rounded-xl border border-slate-200 bg-white p-4"
              }
            >
              <label className="block text-sm">
                <span className={northStar ? ls.formLabel : "font-medium text-slate-700"}>
                  Mark lost
                </span>
                <select
                  value={lostReason}
                  onChange={(event) => setLostReason(event.target.value)}
                  className={
                    northStar
                      ? `${ls.formSelect} mt-2`
                      : "mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  }
                >
                  <option value="">No reason (optional)</option>
                  {LEAD_LOST_REASON_OPTIONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={isPending}
                onClick={handleMarkLost}
                className={
                  northStar
                    ? `mt-3 ${ls.secondaryButton} text-xs`
                    : "mt-3 admin-btn-secondary text-xs"
                }
              >
                <XCircle className="mr-1.5 inline h-3.5 w-3.5" />
                Mark lost
              </button>
            </div>
          ) : null}

          <LeadFollowUpCard
            lead={lead}
            onLeadUpdated={onLeadUpdated}
            northStar={northStar}
          />

          <LeadFollowUpAiAssistant
            leadId={lead.id}
            aiFeaturesEnabled={aiFeaturesEnabled}
            aiDraftingConfigured={aiDraftingConfigured}
            northStar={northStar}
          />

          <div
            className={
              northStar
                ? ls.sectionCard
                : "rounded-xl border border-slate-200 bg-white p-4"
            }
          >
            <h3 className={northStar ? ls.sectionTitle : "text-sm font-semibold text-slate-900"}>
              Edit lead
            </h3>
            <div className="mt-4">
              <LeadForm
                mode="edit"
                lead={lead}
                assignableMembers={assignableMembers}
                onSuccess={onLeadUpdated}
                onCancel={() => undefined}
                northStar={northStar}
              />
            </div>
          </div>

          <div
            className={
              northStar
                ? ls.sectionCard
                : "rounded-xl border border-slate-200 bg-white p-4"
            }
          >
            <h3 className={northStar ? ls.sectionTitle : "text-sm font-semibold text-slate-900"}>
              Add note
            </h3>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              className={
                northStar
                  ? `${ls.formTextarea} mt-3`
                  : "mt-3 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              }
              placeholder="Log a call summary or internal note"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={handleAddNote}
                className={
                  northStar
                    ? `${ls.secondaryButton} text-xs`
                    : "admin-btn-secondary text-xs"
                }
              >
                Save note
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleLogCall}
                className={
                  northStar
                    ? `${ls.secondaryButton} text-xs`
                    : "admin-btn-secondary text-xs"
                }
              >
                Log call
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleLogEmail}
                className={
                  northStar
                    ? `${ls.secondaryButton} text-xs`
                    : "admin-btn-secondary text-xs"
                }
              >
                Log email
              </button>
            </div>
          </div>

          <div
            className={
              northStar
                ? ls.sectionCard
                : "rounded-xl border border-slate-200 bg-white p-4"
            }
          >
            <h3 className={northStar ? ls.sectionTitle : "text-sm font-semibold text-slate-900"}>
              Activity
            </h3>
            <div className="mt-4">
              <LeadActivityTimeline
                activities={activities}
                timeZone={timeZone}
                northStar={northStar}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isPending}
              onClick={handleDelete}
              className="inline-flex items-center rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Delete lead
            </button>
          </div>

          {actionWarning ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {actionWarning}
            </p>
          ) : null}

          {actionError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {actionError}
            </p>
          ) : null}
        </div>
      ) : null}
      {confirmDialog}
    </DesktopConditionalDetailPanel>
  );
}
