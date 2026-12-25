"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { type AltairApp, APP_PAGES, installApp, useInstallState } from "./install-app-store";

/**
 * The button a visitor presses to put one of Altair's two apps on their computer or phone (owner, 2026-12-25: "Is
 * there a way we can get a download button to download this to peoples Windows or whatever?", then "two different
 * types of install. One for the business software and one for the HVAC Lab").
 *
 * It is a plain link to that app's install page, so it works with scripts off and on every browser. Where this page
 * offers that app and the browser can install with one press (Chrome and Edge), the press installs right here and
 * the visitor never leaves. Inside that app's own window it is not shown at all.
 *
 * `place` names where the button sits, for the click count.
 */
export function InstallAppButton({ app, place, className, icon = true, children }: { readonly app: AltairApp; readonly place: string; readonly className: string; readonly icon?: boolean; readonly children?: ReactNode }) {
  const state = useInstallState(app);
  if (state === "installed") return null;
  return (
    <Link
      href={APP_PAGES[app]}
      data-track={`install-${app}-link-${place}`.slice(0, 64)}
      className={className}
      onClick={(event) => {
        if (state !== "ready" || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        void installApp(app, place);
      }}
    >
      {icon ? <Download aria-hidden="true" className="h-4 w-4 shrink-0" /> : null}
      {children ?? (app === "lab" ? "Install the Lab app" : "Install the app")}
    </Link>
  );
}
