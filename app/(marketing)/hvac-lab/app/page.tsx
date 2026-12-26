import type { Metadata } from "next";
import Link from "next/link";
import { AppWindow, Check, FlaskConical, RefreshCw, Wifi } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { InstallAppAction, InstallAppSteps } from "@/shared/components/pwa/InstallAppPanel";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { GET_APP_PATH } from "@/shared/lib/site/about";
import { BAND, TONE } from "@/shared/lib/site/bands";
import { HVAC_LAB_APP_PATH, HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { LAB_APP_INSTALL_URL } from "@/shared/lib/site/lab-app-host";
import { deviceSteps } from "@/shared/lib/site/install-steps";
import { LAB_APP_METADATA } from "@/shared/lib/site/lab-app";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

/**
 * /hvac-lab/app: put the HVAC Lab on a computer or a phone, as its own app.
 *
 * ============ WHY (owner, 2026-12-25) ============
 * "Is there a way we can get a download button to download this to peoples Windows or whatever?", then "I think we
 * need to have two different types of install. One for the business software and one for the HVAC Lab." This is the
 * Lab's. It sits under the Lab's own address so the browser offers the Lab app here (its own name, gold icon and
 * start page: app/hvac-lab.webmanifest/route.ts), not the business software's. The software's page is /app.
 *
 * ============ ITS OWN ADDRESS (owner, 2026-12-26) ============
 * A browser that already has the software's app will not offer a second app from the same address, so the Lab app
 * installs from its own: lab.altair-op.com (shared/lib/site/lab-app-host.ts). This page is served there; asked for
 * on the main site, it is forwarded (middleware.ts). That is why its canonical address is the Lab app's, and why it
 * is not in the main site's sitemap.
 *
 * ============ WHAT IT PROMISES, AND WHAT IT DOES NOT ============
 * It is the Lab in its own window with its own icon: free, no app store, always current. It is not an app-store
 * download and it needs an internet connection, and the page says both. On an iPhone the Home Screen app keeps its
 * own storage, apart from Safari, so a rank earned in Safari does not follow it there; the iPhone card says so.
 */

const TITLE = "Get the HVAC Lab App: Windows, Mac, iPhone and Android";
const H1 = "Put the HVAC Lab on your computer and your phone.";
const DESCRIPTION = "Install the free HVAC Lab troubleshooting simulator as its own app on Windows, Mac, Chromebook, iPhone or Android. No app store and no account.";

const SOCIAL = buildPublicSocialMetadata({ path: HVAC_LAB_APP_PATH, title: TITLE, description: DESCRIPTION });

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...SOCIAL,
  // This page's one address is on the Lab app's own host, not the main site's.
  alternates: { canonical: LAB_APP_INSTALL_URL },
  openGraph: { ...SOCIAL.openGraph, url: LAB_APP_INSTALL_URL },
  ...LAB_APP_METADATA,
};

const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";

const DEVICES = deviceSteps("Install HVAC Lab", "HVAC Lab");

const GETS = [
  { Icon: AppWindow, title: "Its own window and gold icon", text: "Open the Lab from your taskbar, Dock or home screen. It opens straight on the units." },
  { Icon: FlaskConical, title: "Every unit and every call", text: "The same Lab as the website: the furnace, the heat pump, the rooftop unit, the chiller plant and the rest." },
  { Icon: RefreshCw, title: "Always the current version", text: "There is nothing to update. Each time you open it, you have the newest units and fixes." },
  { Icon: Check, title: "Free, with no app store", text: "No store account, no sign-up and no card." },
] as const;

export default function GetTheLabAppPage() {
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
            url: LAB_APP_INSTALL_URL,
            isPartOf: { "@type": "WebSite", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
          }}
        />
        <section className={`${BAND.hero} px-5 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28`}>
          <div className="mx-auto max-w-5xl">
            <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>Free app · HVAC Lab</p>
            <h1 className="ah-hero-display mt-4 max-w-3xl text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] [text-wrap:balance] sm:text-[3rem] sm:leading-[1.08]">{H1}</h1>
            <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
              The troubleshooting simulator in its own window, with its own icon. It works on Windows, Mac, Chromebook, iPhone and Android.
            </p>
            <div className="mt-6">
              <InstallAppAction app="lab" name="HVAC Lab" />
            </div>
            <p className={`mt-6 text-[14px] ${TONE.dark.body}`}>
              Run a shop?{" "}
              <Link href={GET_APP_PATH} data-track="lab-app-to-software" className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
                The business software has its own app
              </Link>
              .
            </p>
          </div>
        </section>

        <InstallAppSteps devices={DEVICES} />

        <section aria-labelledby="gets-title" className={`${BAND.olive} px-5 py-12 sm:px-8 sm:py-16`}>
          <div className="mx-auto max-w-5xl">
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>What you get</p>
            <h2 id="gets-title" className={`ah-hero-display mt-2 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>The Lab, one click away.</h2>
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
                <b className={`font-semibold ${TONE.dark.strong}`}>Good to know.</b> It is the Lab from our website in its own window, not a download from an app store, so it takes almost no space and it needs an internet connection. The app keeps its own progress: a rank you earned in the Lab on the website does not show here. A lesson or a tool you open from the Lab still opens; the window just shows its address while you are there. To remove it, uninstall it the way you would any other app.
              </p>
            </div>
            <Link href={HVAC_LAB_PATH} data-track="lab-app-open-lab" className={`mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(230,227,220,0.25)] px-5 text-sm font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a] ${darkRing}`}>
              <FlaskConical aria-hidden="true" className="h-4 w-4" /> Open the Lab in the browser
            </Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
