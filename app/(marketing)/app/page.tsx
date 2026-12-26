import type { Metadata } from "next";
import Link from "next/link";
import { AppWindow, ArrowRight, Check, RefreshCw, Wifi } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { InstallAppAction, InstallAppSteps } from "@/shared/components/pwa/InstallAppPanel";
import { LabAppLink } from "@/shared/components/pwa/LabAppLink";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { GET_APP_PATH } from "@/shared/lib/site/about";
import { BAND, GOLD_PRIMARY_BUTTON, TONE } from "@/shared/lib/site/bands";
import { deviceSteps } from "@/shared/lib/site/install-steps";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

/**
 * /app: Altair's two apps, and how to install the business software's.
 *
 * ============ WHY (owner, 2026-12-25) ============
 * "Is there a way we can get a download button to download this to peoples Windows or whatever?" The site was already
 * an installable app (app/manifest.ts, public/sw.js) and /install already walks a shop's technicians through it on a
 * phone. What was missing was a button for everyone else, and any word about computers. Then: "I think we need to
 * have two different types of install. One for the business software and one for the HVAC Lab."
 *
 * So the first screen is the choice between the two. The Lab's app installs from its own page (/hvac-lab/app, on
 * the Lab app's own address: shared/lib/site/lab-app-host.ts), because a browser offers the app that the page it is
 * on belongs to, and will not offer a second app from inside one it already has. This page belongs to the business software:
 * its button installs Altair Operating System right here, and the steps under it are for that app.
 *
 * ============ WHAT IT PROMISES, AND WHAT IT DOES NOT ============
 * Each is the website in its own window with its own icon: no app store, always current. Neither is an app-store
 * download and both need an internet connection (the service worker keeps nothing offline); the page says so.
 *
 * The look is the landing pages' own (shared/lib/site/bands.ts): a dark first screen, warm cream, dark olive.
 */

const TITLE = "Get the Altair Apps: Windows, Mac, iPhone and Android";
const H1 = "Two apps. Pick the one you need.";
const DESCRIPTION = "Install the free HVAC Lab simulator or the Altair Operating System shop software as an app on Windows, Mac, Chromebook, iPhone or Android. No app store.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: GET_APP_PATH, title: TITLE, description: DESCRIPTION }),
};

const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-[#080907]";
const cardTitle = `ah-hero-display mt-2 text-[1.6rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[1.9rem] ${TONE.dark.heading}`;

const DEVICES = deviceSteps("Install Altair", "Altair", { href: "/install", label: "See it with pictures" });

const GETS = [
  { Icon: AppWindow, title: "Its own window and icon", text: "Open it from your taskbar, Dock or home screen. No browser tabs to hunt through." },
  { Icon: Check, title: "Stay signed in", text: "Sign in once. After that it opens on your dashboard, or on your jobs if you are a technician." },
  { Icon: RefreshCw, title: "Always the current version", text: "There is nothing to update. Each time you open it, you have the newest version." },
  { Icon: Wifi, title: "Needs a connection", text: "It is this website in its own window, not a download from an app store, so it takes almost no space and it needs the internet." },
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
            <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>Altair apps</p>
            <h1 className="ah-hero-display mt-4 max-w-3xl text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] [text-wrap:balance] sm:text-[3rem] sm:leading-[1.08]">{H1}</h1>
            <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
              Both work on Windows, Mac, Chromebook, iPhone and Android. Each gets its own window and its own icon, and you can have both.
            </p>

            <ul className="mt-7 grid gap-4 md:grid-cols-2">
              <li className={`flex flex-col p-5 sm:p-7 ${TONE.dark.cardLit}`}>
                <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>For techs and students · Free</p>
                <h2 className={cardTitle}>HVAC Lab</h2>
                <p className={`mt-2.5 text-[15px] leading-relaxed ${TONE.dark.body}`}>The troubleshooting simulator. Put your meter on a furnace, a heat pump, a rooftop unit or a chiller plant and find the fault. No account.</p>
                <div className="mt-auto pt-5">
                  <LabAppLink track="apps-pick-lab" className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
                    Get the Lab app <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </LabAppLink>
                </div>
              </li>
              <li className={`flex flex-col p-5 sm:p-7 ${TONE.dark.cardLit}`}>
                <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>For shops and their crews</p>
                <h2 className={cardTitle}>Altair Operating System</h2>
                <p className={`mt-2.5 text-[15px] leading-relaxed ${TONE.dark.body}`}>The business software: your dispatch board, jobs, estimates and invoices. Sign in once and it opens on your dashboard.</p>
                <div className="mt-auto pt-5">
                  <InstallAppAction app="software" name="Altair" />
                </div>
              </li>
            </ul>
          </div>
        </section>

        <InstallAppSteps devices={DEVICES} title="Install Altair Operating System." />

        <section aria-labelledby="gets-title" className={`${BAND.olive} px-5 py-12 sm:px-8 sm:py-16`}>
          <div className="mx-auto max-w-5xl">
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>What you get</p>
            <h2 id="gets-title" className={`ah-hero-display mt-2 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>Your shop, one click away.</h2>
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
            <p className={`mt-7 text-[14.5px] leading-relaxed ${TONE.dark.body}`}>
              Not using the software yet?{" "}
              <Link href="/software" data-track="apps-to-software" className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
                See what it does
              </Link>
              . To remove either app, uninstall it the way you would any other app.
            </p>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
