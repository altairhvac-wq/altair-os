"use client";

import Link from "next/link";
import { ArrowDown, Check, Download } from "lucide-react";
import { useSyncExternalStore } from "react";
import { BAND, GOLD_PRIMARY_BUTTON, TONE } from "@/shared/lib/site/bands";
import type { DeviceSteps, InstallDevice } from "@/shared/lib/site/install-steps";
import { type AltairApp, installApp, installDevice, isDesktopFirefox, useInstallState } from "./install-app-store";

/**
 * The parts of an install page (/app for the software, /hvac-lab/app for the Lab) that depend on the visitor's own
 * browser: the one button at the top, and which device's steps come first. The server sends every device's steps in one fixed order, so the page reads the same with scripts off
 * and for a search engine; after it loads, the visitor's own device moves to the front and is marked.
 */

const darkRing = "focus-visible:ring-offset-[#080907]";
const lightRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";

const noWatch = () => () => {};
/** The visitor's device, known only after the page has loaded. */
const useDevice = (): InstallDevice => useSyncExternalStore(noWatch, installDevice, () => "other");
const useFirefox = (): boolean => useSyncExternalStore(noWatch, isDesktopFirefox, () => false);

export const INSTALL_STEPS_ID = "steps";

/** One app's button. One press where the browser allows it; otherwise it points down at the steps. `name` is what the button installs, in words. */
export function InstallAppAction({ app, name }: { readonly app: AltairApp; readonly name: string }) {
  const state = useInstallState(app);
  const firefox = useFirefox();
  if (state === "installed") {
    return (
      <p className={`inline-flex min-h-12 items-center gap-2.5 rounded-lg border border-emerald-400/50 bg-emerald-400/10 px-5 text-[15px] font-semibold text-emerald-100`}>
        <Check aria-hidden="true" className="h-4 w-4 shrink-0" /> {name} is installed on this device.
      </p>
    );
  }
  if (state === "ready") {
    return (
      <div>
        <button type="button" onClick={() => void installApp(app, "page")} className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
          <Download aria-hidden="true" className="h-4 w-4 shrink-0" /> Install {name}
        </button>
        <p className={`mt-3 text-[13.5px] leading-relaxed ${TONE.dark.body}`}>One press, then Install in the box your browser shows. Nothing else to download.</p>
      </div>
    );
  }
  return (
    <div>
      <a href={`#${INSTALL_STEPS_ID}`} data-track={`install-${app}-steps`} className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
        See the steps for your device <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
      </a>
      <p className={`mt-3 max-w-xl text-[13.5px] leading-relaxed ${TONE.dark.body}`}>
        {firefox ? "Firefox cannot install a website as an app. Open this page in Chrome or Edge and an Install button shows here." : "On this browser it takes a few taps instead of one. The steps are right below."}
      </p>
    </div>
  );
}

/** Every device's steps as cards on the warm-cream band. The visitor's own device comes first, with a gold edge. */
export function InstallAppSteps({ devices, title = "Pick your device." }: { readonly devices: readonly DeviceSteps[]; readonly title?: string }) {
  const mine = useDevice();
  return (
    <section id={INSTALL_STEPS_ID} aria-labelledby="steps-title" className={`${BAND.light} scroll-mt-20 px-5 py-12 sm:px-8 sm:py-16`}>
      <div className="mx-auto max-w-5xl">
        <p className={`${eyebrow} ${TONE.light.eyebrow}`}>How to install it</p>
        <h2 id="steps-title" className={`ah-hero-display mt-2 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.light.heading}`}>{title}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {devices.map((device) => {
            const here = device.id === mine;
            return (
              <li key={device.id} className={here ? "order-first" : ""}>
                <article className={`flex h-full flex-col p-5 sm:p-6 ${TONE.light.card} ${here ? "ring-2 ring-[#c2a05a]" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <p className={`${eyebrow} ${TONE.light.eyebrow}`}>{device.needs}</p>
                    {here ? <span className="rounded-full bg-[#c2a05a] px-2.5 py-0.5 text-[11px] font-semibold text-[#14120e]">This device</span> : null}
                  </div>
                  <h3 className={`mt-1.5 text-[19px] font-semibold leading-snug tracking-tight ${TONE.light.heading}`}>{device.title}</h3>
                  <ol className="mt-3.5 space-y-2.5">
                    {device.steps.map((step, i) => (
                      <li key={step} className="flex gap-3 text-[15px] leading-snug text-stone-800">
                        <span aria-hidden="true" className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f4ecdc] text-[12.5px] font-semibold tabular-nums text-[#77591B]">{i + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {device.note ? <p className={`mt-4 border-t pt-3.5 text-[13.5px] leading-relaxed ${TONE.light.divider} ${TONE.light.body}`}>{device.note}</p> : null}
                  {device.link ? (
                    <Link href={device.link.href} data-track="install-app-pictures" className={`mt-2 inline-flex min-h-10 items-center self-start rounded-sm text-[14.5px] ${TONE.light.link} ${lightRing}`}>
                      {device.link.label}
                    </Link>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
