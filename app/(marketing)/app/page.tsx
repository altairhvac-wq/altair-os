import type { Metadata } from "next";
import Link from "next/link";
import { AppWindow, Check, FlaskConical, GraduationCap, RefreshCw, Wifi } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { type DeviceSteps, InstallAppAction, InstallAppSteps } from "@/shared/components/pwa/InstallAppPanel";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { GET_APP_PATH } from "@/shared/lib/site/about";
import { BAND, TONE } from "@/shared/lib/site/bands";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

/**
 * /app: put Altair on a computer or a phone.
 *
 * ============ WHY (owner, 2026-12-25) ============
 * "Is there a way we can get a download button to download this to peoples Windows or whatever?" The site was already
 * an installable app (app/manifest.ts, public/sw.js) and /install already walks a shop's technicians through it on a
 * phone. What was missing was a button for everyone else, and any word about computers. This page is where every
 * "Install app" button leads when the browser cannot install with one press.
 *
 * ============ WHAT IT PROMISES, AND WHAT IT DOES NOT ============
 * It is the website in its own window with its own icon: free, no app store, always current. It is not an app-store
 * download and it needs an internet connection (the service worker keeps nothing offline), and the page says both.
 * On an iPhone the Home Screen app keeps its own storage, apart from Safari, so progress made in Safari does not
 * follow it there; the iPhone card says so.
 *
 * The look is the landing pages' own (shared/lib/site/bands.ts): a dark first screen, warm cream, dark olive.
 */

const TITLE = "Get the Altair App: Windows, Mac, iPhone and Android";
const H1 = "Put Altair on your computer and your phone.";
const DESCRIPTION = "Install Altair on your computer or phone: the HVAC Lab, HVAC School, tool store and shop software in their own window. Free, with no app store.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: GET_APP_PATH, title: TITLE, description: DESCRIPTION }),
};

const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";

/** In one fixed order for the server; the page moves the visitor's own device to the front after it loads. */
const DEVICES: readonly DeviceSteps[] = [
  {
    id: "windows",
    title: "Windows or Chromebook",
    needs: "Chrome or Edge",
    steps: ["Press Install Altair at the top of this page.", "Press Install in the small box your browser shows.", "Altair opens in its own window. Pin it to your taskbar so it is one click away."],
    note: "No Install button? Look for an install icon at the right end of the address bar, or open the browser's menu and choose its Install or Apps item.",
  },
  {
    id: "mac",
    title: "Mac",
    needs: "Chrome, Edge or Safari",
    steps: ["In Chrome or Edge, press Install Altair at the top of this page, then Install.", "In Safari, open the File menu and choose Add to Dock.", "Open Altair from the Dock or from Launchpad."],
    note: "Add to Dock needs macOS Sonoma or newer.",
  },
  {
    id: "iphone",
    title: "iPhone or iPad",
    needs: "Safari",
    steps: ["Open this page in Safari.", "Tap Share. On newer iPhones, tap the three dots beside the address bar first.", "Scroll down, tap Add to Home Screen, then tap Add."],
    note: "Apple does not let a website install with one tap, so this takes about 20 seconds. The Home Screen app keeps its own progress, apart from Safari.",
    link: { href: "/install", label: "See it with pictures" },
  },
  {
    id: "android",
    title: "Android phone or tablet",
    needs: "Chrome",
    steps: ["Press Install Altair at the top of this page.", "Tap Install.", "Open Altair from your home screen."],
    note: "No Install button? Tap the three dots in Chrome and choose Install app or Add to Home screen.",
  },
];

const GETS = [
  { Icon: AppWindow, title: "Its own window and icon", text: "Open it from your taskbar, Dock or home screen. No browser tabs to hunt through." },
  { Icon: FlaskConical, title: "Everything in one place", text: "The HVAC Lab, the School, the tool store, the free calculators and the shop software." },
  { Icon: RefreshCw, title: "Always the current version", text: "There is nothing to update. Each time you open it, you have the newest lessons and fixes." },
  { Icon: Check, title: "Free, with no app store", text: "No store account and no sign-up for the Lab, the School or the tools." },
] as const;

export default function GetTheAppPage() {
  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        <JsonLdScript
          data={{
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: TITLE,
            description: DESCRIPTION,
            url: `${PUBLIC_SITE_ORIGIN}${GET_APP_PATH}`,
            isPartOf: { "@type": "WebSite", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
          }}
        />
        <section className={`${BAND.hero} px-5 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28`}>
          <div className="mx-auto max-w-5xl">
            <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>Free app</p>
            <h1 className="ah-hero-display mt-4 max-w-3xl text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] [text-wrap:balance] sm:text-[3rem] sm:leading-[1.08]">{H1}</h1>
            <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
              The HVAC Lab, the School, the tool store and the shop software, in their own window with their own icon. It works on Windows, Mac, Chromebook, iPhone and Android.
            </p>
            <div className="mt-6">
              <InstallAppAction />
            </div>
          </div>
        </section>

        <InstallAppSteps devices={DEVICES} />

        <section aria-labelledby="gets-title" className={`${BAND.olive} px-5 py-12 sm:px-8 sm:py-16`}>
          <div className="mx-auto max-w-5xl">
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>What you get</p>
            <h2 id="gets-title" className={`ah-hero-display mt-2 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>The whole site, one click away.</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {GETS.map(({ Icon, title, text }) => (
                <li key={title} className={`flex items-start gap-3.5 p-5 ${TONE.dark.card}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(194,160,90,0.14)] text-[#e8d9ac]">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block font-semibold ${TONE.dark.heading}`}>{title}</span>
                    <span className={`mt-0.5 block text-[14.5px] leading-relaxed ${TONE.dark.body}`}>{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className={`mt-8 flex items-start gap-3 border-t pt-6 ${TONE.dark.divider}`}>
              <Wifi aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#c2a05a]" />
              <p className={`max-w-3xl text-[14.5px] leading-relaxed ${TONE.dark.body}`}>
                <b className={`font-semibold ${TONE.dark.strong}`}>Good to know.</b> It is this website in its own window, not a download from an app store, so it takes almost no space and it needs an internet connection. To remove it, uninstall it the way you would any other app.
              </p>
            </div>
            <div className="mt-7 grid max-w-md grid-cols-2 gap-2.5">
              <Link href={HVAC_LAB_PATH} data-track="app-lab" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(230,227,220,0.25)] px-4 text-sm font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a] ${darkRing}`}>
                <FlaskConical aria-hidden="true" className="h-4 w-4" /> HVAC Lab
              </Link>
              <Link href={SCHOOL_PATH} data-track="app-school" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(230,227,220,0.25)] px-4 text-sm font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a] ${darkRing}`}>
                <GraduationCap aria-hidden="true" className="h-4 w-4" /> HVAC School
              </Link>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
