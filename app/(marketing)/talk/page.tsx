import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { getLiveOnboardingInfo } from "@/lib/onboarding/live-onboarding";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { CallRequestForm } from "@/shared/components/marketing/CallRequestForm";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { ABOUT_PATH, FOUNDER, FOUNDER_PHOTO, TALK_PATH } from "@/shared/lib/site/about";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

/**
 * /talk: "Talk to the tech who built it" (2026-12-17).
 *
 * The growth deep dive (reports/HVAC software customer acquisition levers.txt) found that the
 * accounts that went anywhere came from people the founder talked to, and that every "request
 * a call" link on the site jumped to the home page. This page is the call form on its own,
 * linked from the site header on every page. Written about the founder, never in his voice.
 */

const TITLE = "Talk to the HVAC Tech Who Built It";
const DESCRIPTION = `A free 10-minute call with ${FOUNDER.name}, ${FOUNDER.yearsInTrade} years in HVAC, about how your shop runs today and whether Altair Operating System fits. No pitch.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TALK_PATH, title: TITLE, description: DESCRIPTION }),
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const textLink = `font-semibold text-[#e8d9ac] underline-offset-4 hover:underline ${focusRing}`;

const ASK_ABOUT = [
  "How your calls, estimates and invoices would run in it, step by step",
  "Moving off paper, a spreadsheet or another app, and what comes across",
  "What it costs for your crew, and the founding offer",
  "Whether it fits at all. If it doesn't, you'll hear that too",
] as const;

export default function TalkPage() {
  const first = FOUNDER.name.split(" ")[0];
  const bookingUrl = getLiveOnboardingInfo().joinUrl;
  return (
    <div className="relative min-h-dvh bg-[#080907]">
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: TITLE,
          description: DESCRIPTION,
          url: `${PUBLIC_SITE_ORIGIN}${TALK_PATH}`,
          about: { "@type": "Person", name: FOUNDER.name, jobTitle: FOUNDER.title, worksFor: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN } },
        }}
      />
      <HomepageNav />
      <main className="bg-[radial-gradient(52%_60%_at_78%_20%,rgba(194,160,90,0.16)_0%,transparent_72%)] text-[#c9bfae]">
        <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-10 px-5 pb-20 pt-24 sm:px-8 sm:pt-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:pb-28">
          <section aria-labelledby="talk-heading" className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">Talk to the tech who built it</p>
            <h1 id="talk-heading" className="mt-2 text-[2.1rem] font-semibold leading-[1.08] tracking-tight text-[#fff9ea] sm:text-5xl">
              A 10-minute call with {first}
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed">
              {first} ran HVAC calls for {FOUNDER.yearsInTrade} years before he built {PUBLIC_SITE_NAME}. Tell him how your shop runs today, and he&apos;ll tell
              you straight whether it fits. Free, and no sales pitch.
            </p>
            <h2 className="mt-8 text-sm font-semibold text-[#fff9ea]">Good things to ask about</h2>
            <ul className="mt-3 grid max-w-xl gap-2.5 text-[15px] leading-relaxed">
              {ASK_ABOUT.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#c2a05a]" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex max-w-xl items-center gap-4">
              <Image
                src={FOUNDER_PHOTO.src}
                alt={FOUNDER_PHOTO.alt}
                width={FOUNDER_PHOTO.width}
                height={FOUNDER_PHOTO.height}
                sizes="72px"
                className="h-[5.5rem] w-[4.1rem] shrink-0 rounded-xl object-cover"
              />
              <p className="text-sm leading-relaxed">
                <span className="font-semibold text-[#fff9ea]">{FOUNDER.name}</span>, {FOUNDER.title}. {FOUNDER.yearsInTrade} years in HVAC, based in Utah.{" "}
                <Link href={ABOUT_PATH} className={textLink}>
                  His story
                </Link>
              </p>
            </div>
          </section>

          <div className="min-w-0 lg:pt-6">
            <CallRequestForm source="talk" />
            <div className="mt-5 space-y-2 text-sm">
              {bookingUrl ? (
                <p>
                  Rather see it on a screen?{" "}
                  <a href={bookingUrl} target="_blank" rel="noopener noreferrer" data-cta="talk-zoom" className={textLink}>
                    Book a Zoom walkthrough
                  </a>
                  .
                </p>
              ) : null}
              <p>
                Ready to look on your own?{" "}
                <Link href="/signup" data-cta="talk-signup" className={`inline-flex items-center gap-1 ${textLink}`}>
                  Start free
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
