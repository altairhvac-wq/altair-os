"use client";

import { LogOut } from "lucide-react";
import {
  canAccessOperationalJobsArea,
  getCompanyAccessScope,
} from "@/lib/database/access-control";
import type { ActiveCompanyContext, MembershipWithCompany } from "@/lib/database/types";
import type { CompanyBillingAccess } from "@/lib/saas-billing/types";
import { logoutAction } from "@/app/actions/auth";
import { CompanySwitcher } from "@/shared/components/company/CompanySwitcher";
import { GlobalSearch } from "@/shared/components/admin/GlobalSearch";
import { HeaderScheduleCalendar } from "@/shared/components/admin/HeaderScheduleCalendar";
import { AvatarUploadControl } from "@/shared/components/profile/AvatarUploadControl";
import { NotificationBell } from "@/shared/components/notifications/NotificationBell";
import { OwnerViewSwitcher } from "@/shared/components/view-mode/OwnerViewSwitcher";
import { useCompanyTimezone } from "@/shared/lib/company-timezone";
import { formatDateInTimeZone, getHourInTimeZone } from "@/shared/lib/datetime";
import type { OwnerViewMode } from "@/shared/lib/owner-view-mode";
import { buildNotificationAccess } from "@/shared/types/notification";
import type { Notification } from "@/shared/types/notification";

type HeaderProps = {
  title: string;
  description?: string;
  companyContext: ActiveCompanyContext;
  userCompanies: MembershipWithCompany[];
  notifications?: Notification[];
  unreadNotificationCount?: number;
  showViewSwitcher?: boolean;
  viewMode?: OwnerViewMode;
  onViewModeChange?: (viewMode: OwnerViewMode) => void;
  /**
   * Accepted for call-site compatibility; the top bar no longer renders a
   * billing pill (see the comment in the account cluster below).
   */
  billingAccess?: CompanyBillingAccess | null;
};

/**
 * Greeting derived from the COMPANY timezone, not the runtime's local clock.
 * The previous version used `new Date().getHours()`, which differs between
 * the server (UTC on Vercel) and the browser — the resulting text mismatch
 * threw React hydration error #418 on every page load.
 */
function getTimeOfDayGreeting(
  timeZone: string,
  reference = new Date(),
): string {
  const hour = getHourInTimeZone(reference, timeZone);
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

function getGreetingName(
  companyName: string | undefined,
  userDisplayName: string | undefined,
): string {
  const company = companyName?.trim();
  if (company) {
    return company;
  }

  const trimmed = userDisplayName?.trim();
  if (!trimmed) {
    return "there";
  }

  const first = trimmed.split(/\s+/)[0] ?? trimmed;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export function Header({
  title,
  description,
  companyContext,
  userCompanies,
  notifications = [],
  unreadNotificationCount = 0,
  showViewSwitcher = false,
  viewMode = "owner_admin",
  onViewModeChange,
}: HeaderProps) {
  const displayName =
    companyContext.profile.full_name ??
    companyContext.user.email ??
    "User";
  const accessScope = getCompanyAccessScope(companyContext);
  const notificationAccess = buildNotificationAccess({
    canManageCustomers: accessScope.canManageCustomers,
    canViewBilling: accessScope.canViewBilling,
    canViewAllJobs: accessScope.canViewAllJobs,
    canViewCompanyExpenses: accessScope.canViewCompanyExpenses,
    canViewAssignedJobs: companyContext.permissions.viewAssignedJobs,
  });
  /* PRESTIGE: one chrome per ROLE, not per breakpoint. The header used to be a
   * light bar below 768px and dark chrome above it (driven by a
   * `useMobileViewport()` read), so the same owner saw two different products
   * depending on the device. Chrome is now the graphite surface at every
   * width, and the child controls are told so — which also removed a
   * client-side viewport read from the shell's first paint. */
  const northStarChrome = true;
  const chromeTone = "dark" as const;
  const showScheduleCalendar = canAccessOperationalJobsArea(companyContext);
  const timeZone = useCompanyTimezone();
  const greetingName = getGreetingName(
    companyContext.company.name,
    displayName,
  );
  const greeting = `${getTimeOfDayGreeting(timeZone)}, ${greetingName}`;
  const dateLabel = formatDateInTimeZone(new Date(), timeZone, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <header className="admin-premium-header mobile-chrome-header-safe relative z-40 flex w-full max-w-full shrink-0 items-center justify-between gap-2 px-3 sm:gap-2.5 sm:px-5 md:h-[3.75rem] md:min-h-[3.75rem] md:pt-0">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {/* Phone: the company name, so the bar says whose workspace this is.
          * There is no menu button here any more. Navigation on a phone is
          * the tab bar at the bottom of the screen (AdminBottomNav). */}
        <p className="north-star-header-company line-clamp-2 min-w-0 text-[14px] font-semibold leading-[1.15] [overflow-wrap:anywhere] lg:hidden">
          {companyContext.company.name}
        </p>

        {/* Hidden below `lg`: with the tablet rail in place the top bar's
          * functional controls take the width they need, and the greeting was
          * truncating to "Good ev…" / "Satu…", which reads as a rendering bug
          * rather than identity. The page header names the page anyway, so the
          * serif moment simply waits until there is room for it. */}
        <div className="min-w-0 max-lg:hidden">
          {/* PRESTIGE: the greeting is the product's one piece of display
            * typography — set in the Altair serif rather than the interface
            * sans. It is the only place the serif appears in the shell, which
            * is what makes it read as identity instead of decoration. */}
          <p
            className={`truncate font-altair text-[1.0625rem] leading-tight tracking-[0.005em] sm:text-[1.1875rem] ${
              northStarChrome ? "" : "text-slate-900 md:text-slate-50"
            }`}
          >
            {greeting}
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-1">
            <p
              className={`truncate text-xs leading-none sm:text-[13px] ${
                northStarChrome ? "" : "text-slate-500 md:text-slate-400"
              }`}
            >
              {dateLabel}
            </p>
            {showScheduleCalendar ? (
              <HeaderScheduleCalendar
                tone={chromeTone}
                triggerClassName={
                  northStarChrome
                    ? "north-star-header-calendar -m-1 p-1"
                    : "-m-1 p-1"
                }
              />
            ) : null}
          </div>
          {/* Keep mobile page title available to screen readers for orientation */}
          <p className="sr-only md:hidden">
            {title}
            {description ? `. ${description}` : ""}
          </p>
        </div>
      </div>

      {/* The bell lives between the two clusters. On a phone the left cluster
       * is only the menu button, so the bell sits beside it (owner request
       * 2026-11-01); from md up the left cluster grows and the bell lands
       * next to the account controls as before. */}
      <NotificationBell
        initialNotifications={notifications}
        initialUnreadCount={unreadNotificationCount}
        notificationAccess={notificationAccess}
        tone={chromeTone}
        triggerClassName={
          northStarChrome ? "north-star-header-bell" : undefined
        }
        badgeClassName={
          northStarChrome ? "north-star-header-bell-badge" : undefined
        }
      />

      {/* `min-w-0`, not `shrink-0`.
       *
       * At 390px this cluster measured 407px inside a 390px header and pushed
       * every admin route 37px sideways — the page itself panned, not a table
       * inside it. The trial pill already declares `min-w-0 shrink
       * max-w-[9.5rem]`, but a `shrink-0` parent blocks a child from ever
       * shrinking, so that intent never applied. Letting the cluster compress
       * lets the pill truncate as it was written to. */}
      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
        {/* Search: screens, how-to notes and free tools (shared/lib/app-search.ts). A
         * Search button once shipped in this slot that did nothing; this one opens
         * a real search, and it does not search customers, jobs or invoices. */}
        <GlobalSearch tone={northStarChrome ? "dark" : "light"} />
        {/* `min-w-0` so this can compress too. At 390px its children — view
         * switcher 120px, trial pill 133px, avatar 36px, sign out 36px, plus
         * gaps — reached x=427 on a 390px screen. `html` and `body` are
         * `overflow-x-clip`, so the page did not pan; the Sign out button was
         * simply cut off and unreachable on a phone. */}
        <div
          className={`flex min-w-0 items-center gap-2 pl-2 sm:ml-2 sm:gap-3 sm:pl-4 ${
            northStarChrome
              ? "north-star-header-divider border-l"
              : "border-l border-slate-200 md:border-white/10"
          }`}
        >
          <CompanySwitcher
            activeCompanyId={companyContext.company.id}
            companies={userCompanies}
            variant="admin"
            tone={chromeTone}
            className={`${
              userCompanies.length > 1 ? "block" : "hidden md:block"
            } ${northStarChrome ? "north-star-company-switcher" : ""}`}
          />
          {/* Only while a preview is on, where it is the way back. In the
            * owner's own view it was a permanent control most owners never
            * use, and on a phone it squeezed the company name. The preview is
            * started from Settings, Users. */}
          {showViewSwitcher && onViewModeChange && viewMode !== "owner_admin" ? (
            <OwnerViewSwitcher
              viewMode={viewMode}
              onViewModeChange={onViewModeChange}
              tone={chromeTone}
              className={northStarChrome ? "north-star-view-switcher" : ""}
            />
          ) : null}
          {/* No billing pill in the top bar. On a phone it pushed the bell,
            * menu, view switcher and sign-out into each other, and it kept
            * announcing a trial date on accounts that were past it. Trial and
            * billing state lives on the dashboard plan card and in Settings,
            * Billing, which is where the owner acts on it. */}
          <AvatarUploadControl
            name={displayName}
            avatarUrl={companyContext.profile.avatar_url}
            target={{ kind: "self" }}
            canEdit
            title={`${displayName} — change your photo`}
            className={
              northStarChrome
                ? "north-star-header-avatar flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-sm font-bold ring-2"
                : "hidden h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-cyan-500 to-cyan-700 text-sm font-bold text-white shadow-sm shadow-cyan-600/30 ring-2 ring-white sm:flex md:ring-white/25"
            }
          />
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign out"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors sm:h-auto sm:w-auto sm:px-2 sm:py-1 ${
                northStarChrome
                  ? "north-star-header-signout"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700 md:text-slate-300 md:hover:bg-white/10 md:hover:text-white"
              }`}
            >
              <LogOut className="h-4 w-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
