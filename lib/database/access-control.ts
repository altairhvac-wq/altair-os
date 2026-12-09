import { isAlphaHiddenAdminNavHref } from "@/lib/beta/alpha-hardening";
import type {
  ActiveCompanyContext,
  BillingSignatureEntityType,
} from "@/lib/database/types/core-tables";
import type { CompanyRole } from "@/lib/database/types/enums";
import { hasCompanyRole } from "@/lib/database/types/roles";
import type { CalendarFeedScopeAccess } from "@/shared/types/calendar-feed";

export type CompanyAccessScope = {
  canViewBilling: boolean;
  canViewOperationalReports: boolean;
  canViewAllJobs: boolean;
  canViewAssignedJobs: boolean;
  canViewCompanyExpenses: boolean;
  canViewTechnicianRoster: boolean;
  canManageCustomers: boolean;
  canManageTeamMembers: boolean;
  /** Opens Settings (company, plan and billing). */
  canManageCompany: boolean;
  /** Connect / disconnect / re-probe publishing integrations. */
  canManageIntegrations: boolean;
  /** See connection status without being able to change it. */
  canViewIntegrations: boolean;
};

export function getCompanyAccessScope(
  context: Pick<ActiveCompanyContext, "permissions">,
): CompanyAccessScope {
  const permissions = context.permissions;

  return {
    canViewBilling: permissions.manageBilling,
    canViewOperationalReports:
      permissions.manageBilling ||
      permissions.dispatchJobs ||
      permissions.manageCompany,
    canViewAllJobs:
      permissions.dispatchJobs ||
      permissions.manageCustomers ||
      permissions.manageBilling ||
      permissions.manageCompany,
    canViewAssignedJobs: permissions.viewAssignedJobs,
    canViewCompanyExpenses:
      permissions.manageBilling || permissions.dispatchJobs,
    canViewTechnicianRoster:
      permissions.dispatchJobs || permissions.manageCompany,
    canManageCustomers: permissions.manageCustomers,
    canManageTeamMembers: permissions.manageUsers,
    canManageCompany: permissions.manageCompany,
    canManageIntegrations: permissions.manageIntegrations,
    // Reading is deliberately wider than managing, and matches the
    // dispatcher-read RLS policy migration 089 already put on
    // `marketing_connected_accounts`: "is Facebook broken?" is an
    // operational question, while handing a third party a fresh grant on
    // the company's behalf is an ownership decision.
    canViewIntegrations:
      permissions.manageIntegrations || permissions.dispatchJobs,
  };
}

/**
 * Which jobs a person's private calendar link may show (migration 223).
 *
 *   mine        jobs assigned to them: anyone who can be assigned work.
 *   all         every job: anyone who can already see every job in the app.
 *   technician  one technician's jobs: anyone who can see the technician
 *               roster (owners, admins, dispatchers).
 *
 * A link never shows more than its owner can open in Altair. Takes only the
 * permission map so the public feed route can ask the same question about a
 * link's owner from their membership role, with no session.
 */
export function getCalendarFeedScopeAccess(
  context: Pick<ActiveCompanyContext, "permissions">,
): CalendarFeedScopeAccess {
  const access = getCompanyAccessScope(context);
  return {
    mine: access.canViewAssignedJobs,
    all: access.canViewAllJobs,
    technician: access.canViewTechnicianRoster,
  };
}

export function canManageTeamMembers(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canManageTeamMembers;
}

export function canViewTechnicianRoster(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canViewTechnicianRoster;
}

export function canManageIntegrations(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canManageIntegrations;
}

export function canViewIntegrations(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canViewIntegrations;
}

/**
 * The server-side gate for every integration mutation.
 *
 * Returns a message rather than throwing, matching the typed-result
 * convention the actions use. Hiding a Connect button is not authorization:
 * every action calls this itself, because a Server Action is a public
 * boundary reachable without the UI that rendered it.
 */
export function assertIntegrationsManagementAccess(
  context: ActiveCompanyContext,
  companyId: string,
): string | null {
  const scopeError = assertMatchingCompanyScope(context, companyId);
  if (scopeError) {
    return scopeError;
  }

  if (!canManageIntegrations(context)) {
    return "You do not have permission to manage integrations.";
  }

  return null;
}

function normalizeCompanyIdForScope(companyId: string): string {
  return companyId.trim().toLowerCase();
}

export function assertMatchingCompanyScope(
  context: ActiveCompanyContext,
  companyId: string,
): string | null {
  if (
    normalizeCompanyIdForScope(context.company.id) !==
    normalizeCompanyIdForScope(companyId)
  ) {
    return "Company workspace mismatch.";
  }

  return null;
}

export function assertTeamRosterReadAccess(
  context: ActiveCompanyContext,
  companyId: string,
): string | null {
  const scopeError = assertMatchingCompanyScope(context, companyId);
  if (scopeError) {
    return scopeError;
  }

  if (!canManageTeamMembers(context)) {
    return "You do not have permission to view the team roster.";
  }

  return null;
}

export function assertTechnicianRosterReadAccess(
  context: ActiveCompanyContext,
  companyId: string,
): string | null {
  const scopeError = assertMatchingCompanyScope(context, companyId);
  if (scopeError) {
    return scopeError;
  }

  if (!canViewTechnicianRoster(context)) {
    return "You do not have permission to view the technician roster.";
  }

  return null;
}

export function canAccessCompanySettings(
  context: ActiveCompanyContext,
): boolean {
  return canAccessAdminNavItem(context, "/settings");
}

export function assertCompanySettingsAccess(
  context: ActiveCompanyContext,
): string | null {
  if (!canAccessCompanySettings(context)) {
    return "You do not have permission to access company settings.";
  }

  return null;
}

/**
 * Business numbers (migration 218) hold wages, costs and margins: owner and
 * admin only, to read as well as to change. The database enforces the same
 * rule for reads (RLS); writes go through the service role after this check.
 */
export function canManageBusinessNumbers(
  context: ActiveCompanyContext,
): boolean {
  return context.permissions.manageCompany;
}

export function assertBusinessNumbersAccess(
  context: ActiveCompanyContext,
): string | null {
  if (!canManageBusinessNumbers(context)) {
    return "Only an owner or admin can see or change business numbers.";
  }

  return null;
}

const DEMO_DATA_MANAGER_ROLES = ["owner", "admin"] as const satisfies readonly CompanyRole[];

export function canManageDemoData(context: ActiveCompanyContext): boolean {
  return (
    context.membership.status === "active" &&
    normalizeCompanyIdForScope(context.membership.company_id) ===
      normalizeCompanyIdForScope(context.company.id) &&
    hasCompanyRole(context.membership.role, DEMO_DATA_MANAGER_ROLES)
  );
}

export function assertDemoDataManagementAccess(
  context: ActiveCompanyContext,
  companyId?: string,
  action: "seed" | "clear" = "seed",
): string | null {
  if (companyId) {
    const scopeError = assertMatchingCompanyScope(context, companyId);
    if (scopeError) {
      return scopeError;
    }
  }

  if (context.membership.status !== "active") {
    return "Your company membership is not active.";
  }

  if (
    normalizeCompanyIdForScope(context.membership.company_id) !==
    normalizeCompanyIdForScope(context.company.id)
  ) {
    return "Company workspace mismatch.";
  }

  if (!hasCompanyRole(context.membership.role, DEMO_DATA_MANAGER_ROLES)) {
    return action === "clear"
      ? "Only company owners and admins can clear demo data."
      : "Only company owners and admins can load demo data.";
  }

  return null;
}

export function assertTeamManagementAccess(
  context: ActiveCompanyContext,
  companyId: string,
): string | null {
  const settingsError = assertCompanySettingsAccess(context);
  if (settingsError) {
    return settingsError;
  }

  const scopeError = assertMatchingCompanyScope(context, companyId);
  if (scopeError) {
    return scopeError;
  }

  if (!canManageTeamMembers(context)) {
    return "You do not have permission to manage team members.";
  }

  return null;
}

export function canAccessSystemCheck(context: ActiveCompanyContext): boolean {
  return hasCompanyRole(context.role, ["owner"]);
}

export function canViewBilling(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canViewBilling;
}

export function canStartStripeConnectOnboarding(
  context: ActiveCompanyContext,
): boolean {
  return context.permissions.manageCompany;
}

export function assertStripeConnectOnboardingAccess(
  context: ActiveCompanyContext,
): string | null {
  if (!canStartStripeConnectOnboarding(context)) {
    return "You do not have permission to set up online payments.";
  }

  return null;
}

export function canManageOnlineCheckout(context: ActiveCompanyContext): boolean {
  return context.permissions.manageCompany;
}

export function assertOnlineCheckoutManagementAccess(
  context: ActiveCompanyContext,
): string | null {
  if (!canManageOnlineCheckout(context)) {
    return "You do not have permission to manage online checkout.";
  }

  return null;
}

export function canRefreshStripePaymentAccountStatus(
  context: ActiveCompanyContext,
): boolean {
  return (
    context.permissions.manageCompany || context.permissions.manageBilling
  );
}

export function assertStripePaymentAccountRefreshAccess(
  context: ActiveCompanyContext,
): string | null {
  if (!canRefreshStripePaymentAccountStatus(context)) {
    return "You do not have permission to refresh Stripe account status.";
  }

  return null;
}

export function canViewOperationalReports(
  context: ActiveCompanyContext,
): boolean {
  return getCompanyAccessScope(context).canViewOperationalReports;
}

export function canViewAllJobs(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canViewAllJobs;
}

export function canAccessOperationalJobsArea(
  context: ActiveCompanyContext,
): boolean {
  const access = getCompanyAccessScope(context);
  return access.canViewAllJobs || context.permissions.viewAssignedJobs;
}

export function canViewCompanyExpenses(context: ActiveCompanyContext): boolean {
  return getCompanyAccessScope(context).canViewCompanyExpenses;
}

export function canViewCompanyTimeEntries(
  context: ActiveCompanyContext,
): boolean {
  const permissions = context.permissions;

  return (
    permissions.manageBilling ||
    permissions.dispatchJobs ||
    permissions.manageCompany
  );
}

export function canCorrectCompanyTimeEntries(
  context: ActiveCompanyContext,
): boolean {
  return context.permissions.manageCompany || context.permissions.manageBilling;
}

export function canUpdateJobWorkflowStatus(
  permissions: ActiveCompanyContext["permissions"],
  userId: string,
  job: { assignedTechnicianId?: string | null },
): boolean {
  if (permissions.dispatchJobs) {
    return true;
  }

  if (!permissions.viewAssignedJobs) {
    return false;
  }

  return job.assignedTechnicianId === userId;
}

export function canViewJob(
  context: ActiveCompanyContext,
  job: { assignedTechnicianId?: string | null },
): boolean {
  if (canViewAllJobs(context)) {
    return true;
  }

  if (!context.permissions.viewAssignedJobs) {
    return false;
  }

  return job.assignedTechnicianId === context.user.id;
}

export function canApproveEstimateOnSite(
  context: ActiveCompanyContext,
  job: {
    assignedTechnicianId?: string | null;
  },
): boolean {
  if (context.permissions.manageBilling) {
    return true;
  }

  if (!context.permissions.createFieldEstimates) {
    return false;
  }

  return job.assignedTechnicianId === context.user.id;
}

export function canCollectInvoicePaymentOnSite(
  context: ActiveCompanyContext,
  job: { assignedTechnicianId?: string | null },
): boolean {
  if (context.permissions.manageBilling) {
    return true;
  }

  return canViewJob(context, job);
}

export function canCaptureBillingSignature(
  context: ActiveCompanyContext,
  entityType: BillingSignatureEntityType,
  job?: { assignedTechnicianId?: string | null } | null,
): boolean {
  if (context.permissions.manageBilling) {
    return true;
  }

  if (entityType === "estimate" && job) {
    return canApproveEstimateOnSite(context, job);
  }

  return false;
}

export function canCreateFieldEstimate(
  context: ActiveCompanyContext,
  job: {
    customerId?: string | null;
    assignedTechnicianId?: string | null;
  },
): boolean {
  if (!job.customerId?.trim()) {
    return false;
  }

  if (context.permissions.manageBilling) {
    return true;
  }

  if (!context.permissions.createFieldEstimates) {
    return false;
  }

  return job.assignedTechnicianId === context.user.id;
}

export function canViewJobFinancials(context: ActiveCompanyContext): boolean {
  const permissions = context.permissions;

  return (
    permissions.manageBilling ||
    permissions.dispatchJobs ||
    permissions.manageCompany
  );
}

export function canManageExpenseReceipt(
  context: ActiveCompanyContext,
  expense: { technicianId: string },
): boolean {
  if (
    context.permissions.manageBilling ||
    context.permissions.dispatchJobs
  ) {
    return true;
  }

  return expense.technicianId === context.user.id;
}

export type AdminNavHref =
  | "/"
  | "/dispatch"
  | "/schedule"
  | "/team"
  | "/technicians"
  | "/customers"
  | "/leads"
  | "/marketing"
  | "/work"
  | "/jobs"
  | "/sales"
  | "/estimates"
  | "/price-book"
  | "/invoices"
  | "/payments"
  | "/expenses"
  | "/time-clock"
  | "/payroll"
  | "/network"
  | "/community"
  | "/reports"
  | "/alpha-tracker"
  | "/settings"
  | "/help";

const ADMIN_NAV_HREF_SET = new Set<string>([
  "/",
  "/dispatch",
  "/schedule",
  "/team",
  "/technicians",
  "/customers",
  "/leads",
  "/marketing",
  "/work",
  "/jobs",
  "/sales",
  "/estimates",
  "/price-book",
  "/invoices",
  "/payments",
  "/expenses",
  "/time-clock",
  "/payroll",
  "/network",
  "/community",
  "/reports",
  "/alpha-tracker",
  "/settings",
  "/help",
]);

export function isAdminNavHref(href: string): href is AdminNavHref {
  return ADMIN_NAV_HREF_SET.has(href);
}

export function canAccessAdminNavItem(
  context: ActiveCompanyContext,
  href: AdminNavHref,
): boolean {
  const permissions = context.permissions;
  const access = getCompanyAccessScope(context);

  switch (href) {
    case "/":
      return true;
    case "/dispatch":
    case "/schedule":
    case "/work":
    case "/jobs":
      return canAccessOperationalJobsArea(context);
    case "/team":
      return (
        canManageTeamMembers(context) || canViewCompanyTimeEntries(context)
      );
    case "/technicians":
      return canManageTeamMembers(context);
    case "/customers":
    case "/leads":
      return access.canManageCustomers;
    case "/marketing":
      // ==================== INTERNAL-ONLY SURFACE ====================
      // Marketing Hub is the founder's own workspace: the Facebook connection
      // panel, the agent snapshot, the media library and the daily reel queue.
      // Publishing from it has always been restricted to the platform-admin
      // allowlist (assertFounderPublishAccess), which meant a paying customer
      // could explore the entire surface and could not use the one action it
      // exists for.
      //
      // Gated at the access-control layer, not merely hidden from the sidebar,
      // so the page guard and the redirect guard tighten with it. The server
      // actions behind it keep their own canAccessPlatformAdmin checks — this
      // does not replace them.
      return context.isPlatformAdmin && permissions.dispatchJobs;
    case "/sales":
    case "/estimates":
    case "/price-book":
    case "/invoices":
    case "/payments":
      return access.canViewBilling;
    case "/expenses":
      return true;
    case "/time-clock":
    case "/payroll":
      return canViewCompanyTimeEntries(context);
    case "/network":
    case "/community":
      return (
        permissions.dispatchJobs ||
        permissions.manageCompany ||
        permissions.manageBilling ||
        permissions.manageCustomers
      );
    case "/reports":
      return access.canViewOperationalReports;
    case "/alpha-tracker":
      // Internal alpha feedback tracker. Not a customer-facing feature, and a
      // nav item named "Alpha Tracker" in a paid product reads as unfinished.
      return context.isPlatformAdmin && permissions.manageCompany;
    case "/settings":
      return permissions.manageCompany;
    case "/help":
      // Support contacts and live onboarding: everyone in the office shell.
      return true;
    default:
      return false;
  }
}

export function getAccessibleAdminNavHrefs(
  context: ActiveCompanyContext,
): AdminNavHref[] {
  const hrefs: AdminNavHref[] = [
    "/",
    "/dispatch",
    "/schedule",
    "/team",
    // /technicians and /time-clock remain valid AdminNavHrefs for redirects /
    // deep links / Labor permission gating, but are no longer standalone
    // sidebar entries — both live under Team.
    "/customers",
    // /leads remains a valid AdminNavHref for redirects/deep links, but is no
    // longer a standalone sidebar entry — Lead Pipeline lives under Customers.
    "/marketing",
    "/work",
    // /jobs remains a valid AdminNavHref for redirects/deep links, but is no
    // longer a standalone sidebar entry — the Jobs list lives under Work.
    "/sales",
    // /estimates, /invoices, and /payments remain valid AdminNavHrefs for
    // redirects/deep links, but are no longer standalone sidebar entries —
    // those lists live under Sales.
    "/estimates",
    "/price-book",
    "/invoices",
    "/payments",
    "/expenses",
    // /time-clock and /network remain valid AdminNavHrefs for redirects /
    // deep links, but the sidebar entries are /payroll and /community
    // (ALTAIR_ARCHITECTURE.md naming law: one id drives route + label).
    "/time-clock",
    "/payroll",
    "/network",
    "/community",
    "/reports",
    "/alpha-tracker",
    "/settings",
    "/help",
  ];

  const visible = hrefs.filter(
    (href) =>
      canAccessAdminNavItem(context, href) && !isAlphaHiddenAdminNavHref(href),
  );

  return visible.length > 0 ? visible : ["/"];
}

export type TechnicianNavId =
  | "today"
  | "schedule"
  | "jobs"
  | "time"
  | "receipts"
  | "notifications"
  | "profile";

export function canAccessTechnicianNavItem(
  context: ActiveCompanyContext,
  navId: TechnicianNavId,
): boolean {
  switch (navId) {
    case "today":
    case "schedule":
    case "time":
    case "receipts":
    case "notifications":
      return true;
    case "jobs":
      return context.permissions.viewAssignedJobs;
    case "profile":
      return false;
    default:
      return false;
  }
}

export function canAccessAppRedirectPath(
  context: ActiveCompanyContext,
  path: string,
): boolean {
  if (
    path === "/" ||
    path.startsWith("/technician") ||
    path.startsWith("/tech/") ||
    path.startsWith("/setup") ||
    path.startsWith("/help") ||
    path.startsWith("/expenses") ||
    path.startsWith("/time") ||
    path.startsWith("/payroll")
  ) {
    return true;
  }

  if (path.startsWith("/time-clock")) {
    return canViewCompanyTimeEntries(context);
  }

  // The guided setup. The page itself sends anyone else to the dashboard.
  if (path === "/get-started") {
    return canManageBusinessNumbers(context);
  }

  if (path === "/team") {
    return (
      canManageTeamMembers(context) || canViewCompanyTimeEntries(context)
    );
  }

  if (path.startsWith("/team/")) {
    const permissions = context.permissions;
    return (
      permissions.manageUsers ||
      permissions.manageCustomers ||
      permissions.dispatchJobs
    );
  }

  if (path.startsWith("/settings")) {
    if (
      path === "/settings/system-check" ||
      path.startsWith("/settings/system-check/")
    ) {
      return (
        canAccessCompanySettings(context) && canAccessSystemCheck(context)
      );
    }

    return canAccessCompanySettings(context);
  }

  if (
    path.startsWith("/dispatch") ||
    path.startsWith("/schedule") ||
    path.startsWith("/work") ||
    path.startsWith("/jobs")
  ) {
    return canAccessOperationalJobsArea(context);
  }

  if (path.startsWith("/technicians")) {
    return canManageTeamMembers(context);
  }

  if (path.startsWith("/customers") || path.startsWith("/leads")) {
    return context.permissions.manageCustomers;
  }

  if (
    path.startsWith("/sales") ||
    path.startsWith("/estimates") ||
    path.startsWith("/price-book") ||
    path.startsWith("/invoices") ||
    path.startsWith("/payments")
  ) {
    return canViewBilling(context);
  }

  if (path.startsWith("/reports")) {
    return canViewOperationalReports(context);
  }

  if (path.startsWith("/marketing")) {
    return context.isPlatformAdmin && context.permissions.dispatchJobs;
  }

  if (path.startsWith("/network") || path.startsWith("/community")) {
    const permissions = context.permissions;
    return (
      permissions.dispatchJobs ||
      permissions.manageCompany ||
      permissions.manageBilling ||
      permissions.manageCustomers
    );
  }

  if (path.startsWith("/alpha-tracker")) {
    return context.isPlatformAdmin && context.permissions.manageCompany;
  }

  if (path === "/platform" || path.startsWith("/platform/")) {
    return false;
  }

  return false;
}
