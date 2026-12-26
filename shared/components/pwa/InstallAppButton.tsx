"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { type AltairApp, APP_PAGES, installApp, useInstallState } from "./install-app-store";
import { useLabInstallPlace } from "./lab-install-place";

/**
 * The button a visitor presses to put one of Altair's two apps on their computer or phone (owner, 2026-12-25: "Is
 * there a way we can get a download button to download this to peoples Windows or whatever?", then "two different
 * types of install. One for the business software and one for the HVAC Lab").
 *
 * It is a plain link to that app's install page, so it works with scripts off and on every browser. Where this page
 * offers that app and the browser can install with one press (Chrome and Edge), the press installs right here and
 * the visitor never leaves. Inside that app's own window it is not shown at all.
 *
 * The Lab app installs from its own address (shared/lib/site/lab-app-host.ts). So on the main site the Lab's button
 * is always a link to that address and never installs in place; on the Lab app's address it works as described above.
 *
 * `place` names where the button sits, for the click count.
 */
export function InstallAppButton({ app, place, className, icon = true, children }: { readonly app: AltairApp; readonly place: string; readonly className: string; readonly icon?: boolean; readonly children?: ReactNode }) {
  const state = useInstallState(app);
  const lab = useLabInstallPlace();
  if (state === "installed") return null;
  const label = (
    <>
      {icon ? <Download aria-hidden="true" className="h-4 w-4 shrink-0" /> : null}
      {children ?? (app === "lab" ? "Install the Lab app" : "Install the app")}
    </>
  );
  const track = `install-${app}-link-${place}`.slice(0, 64);
  if (app === "lab" && !lab.here) {
    return (
      <a href={lab.href} data-track={track} className={className}>
        {label}
      </a>
    );
  }
  return (
    <Link
      href={APP_PAGES[app]}
      data-track={track}
      className={className}
      onClick={(event) => {
        if (state !== "ready" || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        void installApp(app, place);
      }}
    >
      {label}
    </Link>
  );
}
