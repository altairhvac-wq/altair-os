"use client";

import { GOLD_PRIMARY_BUTTON } from "@/shared/lib/site/bands";
import { AP_BUTTON } from "@/shared/lib/site/premium";
import { premiumUi } from "@/shared/lib/site/premium-bar-font";
import { HOME_LAB_UNITS } from "@/shared/lib/site/home-page";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Menu, PhoneCall, X } from "lucide-react";
import { SiteSearch } from "@/shared/components/site/SiteSearch";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { TOOLS_PATH } from "@/shared/lib/store/paths";
import { TALK_PATH } from "@/shared/lib/site/about";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import { FoundingOfferLookup, TrialButtonLabel } from "@/shared/components/marketing/FoundingOfferContext";
import {
  SITE_MENU,
  SITE_MENU_PRICING,
  siteMenuGroupForPath,
  type SiteMenuGroup,
  type SiteMenuLink,
} from "@/shared/lib/site/site-menu";
import { AltairWordmark } from "./premium/AltairWordmark";
import premium from "./premium/home-premium.module.css";

/**
 * The top bar on every public page.
 *
 * ============ MENUS, NOT SIX WORDS (2026-11-21) ============
 * It used to be six short links, and every other page was only in the
 * footer; below 1280 px the links hid behind the menu button. The owner:
 * "we can't find any of the other pages from it." Now four menus (Software,
 * Free tools, Learn, Company) and Pricing open a panel naming every page with
 * one line on what it is for (shared/lib/site/site-menu.ts), from 1024 px up.
 *
 * ============ PHONE: GROUPS THAT OPEN (2026-11-27) ============
 * On phones the menu button used to show all 27 links at once, about three
 * screens of scrolling with the free tools on the second and About at the
 * bottom of the third. Now it shows Pricing and the four groups on one
 * screen; a tap unfolds one, and the group the current page belongs to is
 * already open with that page marked.
 *
 * ============ THE PREMIUM BAR (owner's redesign brief and mockups, 2026-12-27) ============
 * A larger logo; then Learn, HVAC Lab, Field Tools, Run your shop, Software, Store and Company; then the search,
 * Sign In and the offer button. "HVAC Lab" and "Store" are plain links beside the menus (each also stays inside its
 * menu). Pricing moved from the bar into the Software menu, and "Talk to the tech" into the Company menu; both are
 * still one tap away in the phone menu. The bar is always solid black with a hairline under it.
 *
 * The full row needs about 1,200 px, so it shows from 1280 px wide (it used to show from 1024). Below that the bar is
 * the logo, the search and the menu button, as in the brief's tablet and phone mockups, and every page is still in
 * the menu that button opens (Sign In and the offer are the first two things in it).
 *
 * ============ THE DESIGN ITSELF (2026-12-28) ============
 * The owner rejected a bar that only resembled his drawing. So: the drawn emblem beside ALTAIR and HVAC OPERATING
 * SYSTEM, the names in his order with his chevrons (HVAC Lab opens its own list of units), then search, Sign In and
 * one gold button. On the home page the bar is measured in the design's pixels (home-premium.module.css).
 *
 * A menu opens on click, Enter or Space, and on mouse hover; Escape, a click
 * outside, or moving to another page closes it. It is a disclosure (a button
 * with aria-expanded and a panel of ordinary links), not an ARIA menu, so
 * screen readers and the Tab key treat the links as links.
 */

/** The space the design draws before each name on the bar, in its own pixels. */
const GAP: Readonly<Record<string, number>> = { learn: 0, lab: 43, tools: 43, shop: 44, software: 37, store: 31, company: 35 };
const gap = (id: string) => ({ ["--gap" as string]: GAP[id] ?? 40 });

type OpenId = SiteMenuGroup["id"] | "lab";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0f0b]";

/** Plain links on the bar, each placed after one menu. */
const BAR_LINKS: Partial<Record<SiteMenuGroup["id"], { readonly href: string; readonly label: string; readonly track: string }>> = {
  learn: { href: HVAC_LAB_PATH, label: "HVAC Lab", track: "nav-lab" },
  software: { href: TOOLS_PATH, label: "Store", track: "nav-store" },
};

/** The pages with a dark first screen under the bar, where the bar starts clear: the home page and the software page. */
function isHomepagePath(pathname: string) {
  // The tool store's pages and the School's front page open on a dark band too (2026-12-25). Lessons do not yet.
  return pathname === "/" || pathname === "/welcome" || pathname === "/software" || pathname === "/utah" || pathname === "/app" || pathname === "/hvac-lab/app" || pathname === "/school" || pathname === "/tools" || pathname.startsWith("/tools/");
}

/** Links in menu order, gathered under their job heading; one untitled set when a group has none. */
function linkSections(group: SiteMenuGroup) {
  const sections: { title: string | null; links: SiteMenuLink[] }[] = [];
  for (const link of group.links) {
    const title = link.section ?? null;
    const last = sections[sections.length - 1];
    if (last && last.title === title) last.links.push(link);
    else sections.push({ title, links: [link] });
  }
  return sections;
}

function PanelLink({
  link,
  groupId,
  onNavigate,
}: {
  readonly link: SiteMenuLink;
  readonly groupId: SiteMenuGroup["id"];
  readonly onNavigate: () => void;
}) {
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      data-track={`menu-${groupId}`}
      className={`group block rounded-xl px-3.5 py-3 transition-colors hover:bg-white/[0.05] ${focusRing}`}
    >
      <span className="flex items-center gap-1.5 text-sm font-semibold text-[#fff9ea]">
        {link.label}
        <ArrowRight
          aria-hidden="true"
          className="h-3.5 w-3.5 -translate-x-1 text-[#c2a05a] opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none"
        />
      </span>
      <span className="mt-0.5 block text-[13px] leading-snug text-[#a89c88]">{link.text}</span>
    </Link>
  );
}

function Panel({ group, onNavigate }: { readonly group: SiteMenuGroup; readonly onNavigate: () => void }) {
  const wide = group.links.length > 4;
  const sections = linkSections(group);
  const titled = sections.some((section) => section.title);
  return (
    <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-[rgba(230,227,220,0.14)] bg-[#0f120e] shadow-[0_40px_100px_-40px_rgba(0,0,0,0.95)]">
      <div className={`grid gap-0 ${group.feature ? "lg:grid-cols-[minmax(0,1fr)_17rem]" : ""}`}>
        <div className="p-4 sm:p-5">
          {titled ? (
            <div className="grid gap-x-2 gap-y-4 sm:grid-cols-2">
              {sections.map((section) => (
                <section key={section.title} aria-label={section.title ?? undefined}>
                  <h3 className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">
                    {section.title}
                  </h3>
                  <ul className="grid gap-0.5">
                    {section.links.map((link) => (
                      <li key={link.href}>
                        <PanelLink link={link} groupId={group.id} onNavigate={onNavigate} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className={`grid gap-1 ${wide ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
              {group.links.map((link) => (
                <li key={link.href}>
                  <PanelLink link={link} groupId={group.id} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          )}
          {group.more?.length ? (
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 border-t border-[rgba(230,227,220,0.08)] px-3.5 pt-3">
              {group.more.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onNavigate}
                  data-track={`menu-${group.id}`}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-sm text-[13px] font-semibold text-[#c2a05a] hover:text-[#e8d9ac] ${focusRing}`}
                >
                  {link.label}
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          ) : null}
        </div>
        {group.feature ? (
          <Link
            href={group.feature.href}
            onClick={onNavigate}
            data-track={`menu-${group.id}-feature`}
            className={`flex flex-col border-t border-[rgba(230,227,220,0.1)] bg-[linear-gradient(160deg,rgba(164,130,58,0.24)_0%,rgba(15,18,14,0.95)_75%)] p-5 transition-colors hover:bg-[linear-gradient(160deg,rgba(164,130,58,0.34)_0%,rgba(15,18,14,0.95)_75%)] lg:border-l lg:border-t-0 ${focusRing}`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">
              {group.feature.eyebrow}
            </span>
            <span className="mt-2 text-base font-semibold text-[#fff9ea]">{group.feature.title}</span>
            <span className="mt-1.5 text-[13px] leading-relaxed text-[#c9bfae]">{group.feature.text}</span>
            <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[#e8d9ac]">
              Open
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** HVAC Lab's panel: the Lab, then each unit it has. */
function LabPanel({ onNavigate }: { readonly onNavigate: () => void }) {
  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[rgba(230,227,220,0.14)] bg-[#0f120e] p-4 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.95)] sm:p-5">
      <Link
        href={HVAC_LAB_PATH}
        onClick={onNavigate}
        data-track="nav-lab"
        className={`flex items-center justify-between gap-3 rounded-xl border border-[rgba(194,160,90,0.45)] px-4 py-3 text-sm font-semibold text-[#fff9ea] transition-colors hover:bg-white/[0.05] ${focusRing}`}
      >
        Open the HVAC Lab, free in your browser
        <ArrowRight aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" />
      </Link>
      <ul className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-5">
        {HOME_LAB_UNITS.map((unit) => (
          <li key={unit.id}>
            <Link
              href={`${HVAC_LAB_PATH}?unit=${unit.id}`}
              onClick={onNavigate}
              data-track="menu-lab"
              className={`block rounded-lg px-3 py-2.5 text-[13.5px] font-semibold text-[#f3ebdd] hover:bg-white/[0.05] hover:text-[#fff9ea] ${focusRing}`}
            >
              {unit.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HomepageNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<OpenId | null>(null);
  // Phone menu: which group is unfolded. Opening the menu unfolds the group this page is in.
  const [phoneGroup, setPhoneGroup] = useState<SiteMenuGroup["id"] | null>(null);
  const menuId = useId();
  const panelId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const triggers = useRef<Partial<Record<OpenId, HTMLButtonElement | null>>>({});
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onHomepage = isHomepagePath(pathname);
  const activeGroup = siteMenuGroupForPath(pathname);
  const solid = scrolled || !onHomepage || openGroup !== null || menuOpen;

  // A new page closes whatever was open (adjusted during render, not in an effect).
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpenGroup(null);
    setMenuOpen(false);
  }

  const closeAll = useCallback(() => {
    // A hover that was about to open a menu must not reopen it after a click.
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setOpenGroup(null);
    setMenuOpen(false);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen && openGroup === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (openGroup) triggers.current[openGroup]?.focus();
      closeAll();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) closeAll();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen, openGroup, closeAll]);

  const hover = (id: OpenId | null, delay: number) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpenGroup(id), delay);
  };

  const openPanel = openGroup !== null;
  /** The home page's bar is the design's own size; every other page keeps the usual height. */
  const onFrontDoor = pathname === "/";

  // ============ THE BAR HAS TO FIT ON ONE LINE (measured 2026-12-27) ============
  // Logo + menu + buttons need about 944 px at 1024 wide and 1153 px at 1280 wide (where
  // "Talk to the tech" and the long button appear), and the bar has 944 and 1152 px to give.
  // Renaming "Tools" to "Field Tools" used up the last 35 px, and the names broke onto two lines.
  // So: the side padding of each name is 8 px until 1360 wide (48 px back), 12 px from there up,
  // and nothing in the bar may wrap. Before adding or lengthening a name, measure both widths.
  const topLink = (active: boolean) =>
    [
      "inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-[14px] font-semibold capitalize transition-colors duration-200 motion-reduce:transition-none min-[1360px]:px-2.5",
      active ? "text-[#fff9ea]" : "text-[#f3ebdd]/85 hover:text-[#fff9ea]",
      focusRing,
    ].join(" ");

  return (
    <header
      ref={headerRef}
      className={[
        // One solid color, no fade-in and no see-through (owner, 2026-11-23: on a phone the
        // top of the screen looked faded and the bar was hard to read). Only a computer
        // still gets the clear bar over the homepage hero until it scrolls.
        "ah-nav fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none",
        // Always solid. At the top of the home page it has no hairline, as the design draws it.
        onFrontDoor ? "border-b bg-[#0b0a08]" : "border-b bg-ap-bg",
        onFrontDoor && !solid ? "border-transparent" : "border-ap-text/10",
        premiumUi.variable,
        premium.bar,
        onFrontDoor ? premium.design : "",
      ].join(" ")}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") hover(null, 180);
      }}
    >
      {/* Every public page has this header, so this is the one place that asks whether the offer is open. */}
      <FoundingOfferLookup />
      <div className={`${premium.row} relative mx-auto flex h-16 max-w-[99rem] items-center justify-between gap-3 px-5 sm:h-[4.5rem] sm:px-8 xl:gap-4 xl:px-12`}>
        {/* The emblem with the name beside it, as the design draws the lockup. */}
        <Link href="/" data-nav-logo className={`${premium.logo} relative z-10 rounded-sm ${focusRing}`} aria-label="Altair home">
          <span className={premium.emblem}>
            <AltairLogo variant="white" size="lg" showWordmark={false} className="h-full w-full" />
          </span>
          <span className={premium.wordmark} aria-hidden="true">
            <span className={premium.name}>
              <AltairWordmark />
            </span>
            <span className={premium.sub}>HVAC OPERATING SYSTEM</span>
          </span>
        </Link>

        <nav aria-label="Primary" className={`${premium.names} hidden items-center gap-0.5 xl:flex`}>
          {SITE_MENU.map((group) => {
            const trigger = (id: OpenId, label: string, active: boolean) => {
              const open = openGroup === id;
              return (
                <button
                  key={id}
                  ref={(node) => {
                    triggers.current[id] = node;
                  }}
                  type="button"
                  style={gap(id)}
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenGroup(open ? null : id)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") hover(id, openGroup ? 0 : 90);
                  }}
                  className={topLink(open || active)}
                >
                  {label}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 opacity-70 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                  />
                </button>
              );
            };
            const button = trigger(group.id, group.label, activeGroup === group.id);
            // After Learn comes the Lab, with its own list; after Software comes the Store, a plain link.
            if (group.id === "learn") return [button, trigger("lab", "HVAC Lab", pathname.startsWith(HVAC_LAB_PATH))];
            const beside = BAR_LINKS[group.id];
            if (beside) {
              const here = pathname === beside.href || pathname.startsWith(`${beside.href}/`);
              return [
                button,
                <Link
                  key={beside.href}
                  href={beside.href}
                  style={gap("store")}
                  data-track={beside.track}
                  aria-current={pathname === beside.href ? "page" : undefined}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") hover(null, 90);
                  }}
                  className={topLink(here)}
                >
                  {beside.label}
                </Link>,
              ];
            }
            return button;
          })}
        </nav>

        <div className={`${premium.end} relative z-10 flex items-center gap-2 xl:gap-2.5`}>
          <SiteSearch buttonClassName={`${premium.search} inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ap-text transition-colors hover:text-ap-gold-light ${focusRing}`} />
          <Link
            href="/login"
            className={`${premium.signIn} hidden h-10 shrink-0 items-center whitespace-nowrap rounded-lg border border-ap-text/45 px-3.5 text-[14px] font-semibold text-ap-text transition-colors duration-200 hover:border-ap-gold hover:text-ap-gold-light motion-reduce:transition-none xl:inline-flex ${focusRing}`}
          >
            Sign In
          </Link>
          {/* The offer is for the business software; the button's title and its words to a screen reader say so. */}
          <Link href="/signup" data-cta="nav" data-nav-offer title="Business software" className={`${premium.offerButton} ${AP_BUTTON.primarySmall} !hidden whitespace-nowrap !font-bold xl:!inline-flex ${focusRing}`}>
            <TrialButtonLabel size="get">Free 14-Day Trial</TrialButtonLabel>
            <span className="sr-only">, business software</span>
          </Link>
          <button
            type="button"
            className={`relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#fbf7ef] xl:hidden ${focusRing}`}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => {
              setPhoneGroup(activeGroup);
              setMenuOpen((open) => !open);
            }}
          >
            {menuOpen ? <X className="h-7 w-7" aria-hidden="true" /> : <Menu className="h-7 w-7" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Desktop panel: one at a time, under the bar. All four are in the page's HTML (the
          closed ones hidden), so a search engine reads every menu link without opening anything. */}
      <div id={panelId} className={`absolute inset-x-0 top-full hidden px-5 pt-2 xl:px-12 ${openPanel ? "xl:block" : ""}`}>
        <div
          hidden={openGroup !== "lab"}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") hover("lab", 0);
          }}
        >
          <LabPanel onNavigate={closeAll} />
        </div>
        {SITE_MENU.map((group) => (
          <div
            key={group.id}
            hidden={openGroup !== group.id}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") hover(group.id, 0);
            }}
          >
            <Panel group={group} onNavigate={closeAll} />
          </div>
        ))}
      </div>

      {/* Phone and tablet: the four groups on one screen; a tap unfolds one. */}
      {menuOpen ? (
        <div
          id={menuId}
          className="max-h-[calc(100dvh-4rem-var(--safe-area-top))] overflow-y-auto overscroll-contain border-t border-[rgba(251,247,239,0.08)] bg-[rgba(8,9,7,0.97)] backdrop-blur-xl xl:hidden"
        >
          <nav aria-label="Mobile" className="mx-auto max-w-3xl px-5 pb-8 pt-4">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/signup"
                data-cta="nav-mobile"
                onClick={closeAll}
                className={`${GOLD_PRIMARY_BUTTON} px-3 ${focusRing}`}
              >
                <TrialButtonLabel size="short">Free 14-Day Trial</TrialButtonLabel>
              </Link>
              <Link
                href="/login"
                onClick={closeAll}
                className={`inline-flex min-h-12 items-center justify-center rounded-lg border border-[rgba(251,247,239,0.16)] px-3 text-sm font-semibold text-[#fbf7ef] ${focusRing}`}
              >
                Sign In
              </Link>
            </div>
            <Link
              href={TALK_PATH}
              data-track="nav-mobile-talk"
              onClick={closeAll}
              className={`mt-2 flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(194,160,90,0.45)] px-3 text-sm font-semibold text-[#fff9ea] ${focusRing}`}
            >
              <PhoneCall aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" />
              Talk to the tech who built it
            </Link>
            <Link
              href={SITE_MENU_PRICING.href}
              onClick={closeAll}
              className={`mt-4 flex min-h-12 items-center justify-between rounded-xl border border-[rgba(230,227,220,0.12)] bg-[rgba(24,28,22,0.6)] px-4 text-base font-semibold text-[#fff9ea] ${focusRing}`}
            >
              Pricing
              <ArrowRight aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" />
            </Link>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {Object.values(BAR_LINKS).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  data-track={`${link.track}-mobile`}
                  onClick={closeAll}
                  className={`flex min-h-12 items-center justify-between rounded-xl border border-[rgba(230,227,220,0.12)] bg-[rgba(24,28,22,0.6)] px-4 text-base font-semibold text-[#fff9ea] ${focusRing}`}
                >
                  {link.label === "Store" ? "Tool Store" : link.label}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" />
                </Link>
              ))}
            </div>
            <ul className="mt-3 grid gap-2">
              {SITE_MENU.map((group) => {
                const open = phoneGroup === group.id;
                const sectionId = `${menuId}-${group.id}`;
                return (
                  <li
                    key={group.id}
                    className={`overflow-hidden rounded-xl border ${open ? "border-[#c2a05a]/45 bg-[rgba(24,28,22,0.75)]" : "border-[rgba(230,227,220,0.12)] bg-[rgba(24,28,22,0.6)]"}`}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={sectionId}
                      onClick={() => setPhoneGroup(open ? null : group.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${focusRing}`}
                    >
                      <span>
                        <span className="block text-base font-semibold text-[#fff9ea]">{group.label}</span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-[#a89c88]">{group.summary}</span>
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-5 w-5 shrink-0 text-[#c2a05a] transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                      />
                    </button>
                    {open ? (
                      <div id={sectionId} className="border-t border-[rgba(230,227,220,0.1)] px-1.5 pb-2 pt-1">
                        {linkSections(group).map((section) => (
                          <div key={section.title ?? group.id}>
                            {section.title ? (
                              <p className="px-2.5 pb-0.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">
                                {section.title}
                              </p>
                            ) : null}
                            <ul className="grid sm:grid-cols-2">
                              {section.links.map((link) => (
                                <li key={link.href}>
                                  <Link
                                    href={link.href}
                                    onClick={closeAll}
                                    data-track={`menu-${group.id}`}
                                    aria-current={pathname === link.href ? "page" : undefined}
                                    className={`block rounded-lg px-2.5 py-2.5 hover:bg-[rgba(8,9,7,0.6)] aria-[current=page]:bg-[rgba(164,130,58,0.14)] ${focusRing}`}
                                  >
                                    <span className="block text-[15px] font-semibold text-[#fbf7ef]">{link.label}</span>
                                    <span className="mt-0.5 block text-[13px] leading-snug text-[#a89c88]">{link.text}</span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {group.more?.length ? (
                          <p className="mt-1 flex flex-wrap gap-x-5 border-t border-[rgba(230,227,220,0.08)] px-2.5 pt-1">
                            {group.more.map((link) => (
                              <Link
                                key={link.href}
                                href={link.href}
                                onClick={closeAll}
                                className={`inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-[#c2a05a] ${focusRing}`}
                              >
                                {link.label}
                                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                              </Link>
                            ))}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
