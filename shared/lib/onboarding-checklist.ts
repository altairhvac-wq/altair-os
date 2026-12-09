import type { ActiveCompanyContext } from "@/lib/database/types/core-tables";
import { canAccessAppRedirectPath } from "@/lib/database/access-control";
import { buildSalesHubHref } from "@/shared/lib/sales/sales-hub";
import type {
  OnboardingChecklist,
  OnboardingChecklistItem,
  OnboardingSnapshot,
} from "@/shared/types/onboarding";

function getRequiredItems(items: OnboardingChecklistItem[]): OnboardingChecklistItem[] {
  return items.filter((item) => !item.optional);
}

function buildChecklistMetrics(items: OnboardingChecklistItem[]): Pick<
  OnboardingChecklist,
  "completedCount" | "totalCount" | "isComplete"
> {
  const requiredItems = getRequiredItems(items);
  const completedCount = requiredItems.filter((item) => item.completed).length;

  return {
    completedCount,
    totalCount: requiredItems.length,
    isComplete:
      requiredItems.length > 0 && completedCount === requiredItems.length,
  };
}

export function buildOnboardingChecklist(
  snapshot: OnboardingSnapshot,
): OnboardingChecklist {
  const items: OnboardingChecklistItem[] = [
    {
      id: "workspace-ready",
      title: "Create your company",
      description: "Done. Your company is set up.",
      href: "/",
      completed: true,
    },
    {
      id: "add-customer",
      title: "Add your first customer",
      description:
        "Jobs, estimates and invoices all start from a customer.",
      href: "/customers",
      completed: snapshot.customerCount > 0,
      tip: "Use a real customer you will see this week.",
    },
    {
      id: "invite-team",
      title: "Invite your team",
      description:
        "Add technicians or office staff when you are ready — optional if you run solo.",
      href: "/settings/users",
      completed: snapshot.hasInvitedOrActiveTeam,
      optional: true,
      tip: "Invites stay pending until the teammate signs up with the same email.",
    },
    {
      id: "create-job",
      title: "Book your first job",
      description:
        "Pick the customer and a time. You do the work and bill it from that job.",
      href: "/work",
      completed: snapshot.jobCount > 0,
      tip: "A simple repair is enough to see how it works.",
    },
    {
      id: "setup-price-book",
      title: "Build your price book",
      description:
        "Your common repairs with a price on each, ready to pick on an estimate or invoice.",
      href: "/price-book",
      completed: snapshot.serviceItemCount > 0,
      tip: "Three to five frequent services is a good starting set.",
    },
    {
      id: "add-lead",
      title: "Add your first lead",
      description:
        "Keep track of people who asked for a price before they become customers.",
      href: "/customers?tab=pipeline",
      completed: snapshot.leadCount > 0,
      optional: true,
      tip: "Leads stay separate until you convert or send an estimate.",
    },
    {
      id: "money-path",
      title: "Send your first invoice",
      description:
        "Open a job and press Create Invoice. An estimate first is optional.",
      href: buildSalesHubHref("invoices"),
      // An invoice is the step; it used to need an estimate too, which a plain repair never has.
      completed: snapshot.invoiceCount > 0,
      tip: "Record the payment on the invoice when the customer pays.",
    },
    {
      id: "billing-defaults",
      title: "Check your invoice settings",
      description:
        "Your tax rate, when payment is due, and the note printed on every invoice.",
      href: "/settings/company#documents",
      completed: snapshot.hasBillingDefaultsConfigured,
      optional: true,
      tip: "Defaults apply automatically on new billing documents.",
    },
  ];

  return {
    items,
    ...buildChecklistMetrics(items),
  };
}

export function shouldShowOnboardingChecklist(
  checklist: OnboardingChecklist,
): boolean {
  return checklist.items.length > 0 && !checklist.isComplete;
}

export function filterOnboardingChecklistForContext(
  checklist: OnboardingChecklist,
  context: ActiveCompanyContext,
): OnboardingChecklist {
  const items = checklist.items.filter((item) => {
    if (item.completed) {
      return true;
    }

    return canAccessAppRedirectPath(context, item.href);
  });

  return {
    items,
    ...buildChecklistMetrics(items),
  };
}
