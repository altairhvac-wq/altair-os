"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNorthStarShellEnabled } from "@/lib/beta/north-star-shell";
import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";
import { BarChart3, Bug, Building2, Handshake, LayoutDashboard, Palette, ShoppingBag, Users, Wallet } from "lucide-react";

const LINKS = [
  {
    href: "/platform",
    label: "Overview",
    icon: LayoutDashboard,
    match: (pathname: string) => pathname === "/platform",
  },
  {
    // The owner's own button for what people did on the site (2026-12-17). Before Analytics: Company costs stays next to it (verify-company-costs).
    href: "/platform/analytics/visitors",
    label: "Visitors",
    icon: Users,
    match: (pathname: string) => pathname.startsWith("/platform/analytics/visitors"),
  },
  {
    href: "/platform/analytics",
    label: "Analytics",
    icon: BarChart3,
    match: (pathname: string) =>
      pathname === "/platform/analytics" || (pathname.startsWith("/platform/analytics/") && !pathname.startsWith("/platform/analytics/visitors")),
  },
  {
    href: "/platform/costs",
    label: "Company costs",
    icon: Wallet,
    match: (pathname: string) =>
      pathname === "/platform/costs" || pathname.startsWith("/platform/costs/"),
  },
  {
    href: "/platform/directory",
    label: "Directory",
    icon: Building2,
    match: (pathname: string) =>
      pathname === "/platform/directory" || pathname.startsWith("/platform/directory/"),
  },
  {
    href: "/platform/affiliates",
    label: "Affiliates",
    icon: Handshake,
    match: (pathname: string) =>
      pathname === "/platform/affiliates" || pathname.startsWith("/platform/affiliates/"),
  },
  {
    href: "/platform/store",
    label: "Tool store",
    icon: ShoppingBag,
    match: (pathname: string) => pathname === "/platform/store" || pathname.startsWith("/platform/store/"),
  },
  {
    href: "/platform/design-lab",
    label: "Design Lab",
    icon: Palette,
    match: (pathname: string) =>
      pathname === "/platform/design-lab" ||
      pathname.startsWith("/platform/design-lab/"),
  },
  {
    href: "/platform/bugs",
    label: "Bug reports",
    icon: Bug,
    match: (pathname: string) =>
      pathname === "/platform/bugs" || pathname.startsWith("/platform/bugs/"),
  },
] as const;

export function PlatformAdminSubNav() {
  const pathname = usePathname();
  const northStar = isNorthStarShellEnabled();

  if (northStar) {
    return (
      <nav
        aria-label="Platform admin"
        className={pt.subNavBand}
      >
        <div className={pt.subNavControl}>
          {LINKS.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);

            return (
              <Link
                key={href}
                href={href}
                className={`${pt.subNavItem} ${
                  active ? pt.subNavItemActive : ""
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Platform admin"
      className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
    >
      {LINKS.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);

        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
              active
                ? "bg-cyan-950 text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
