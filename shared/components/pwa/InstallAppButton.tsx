"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { GET_APP_PATH } from "@/shared/lib/site/about";
import { installApp, useInstallState } from "./install-app-store";

/**
 * "Install app": the button a visitor presses to put Altair on their computer or phone (owner, 2026-12-25: "Is there
 * a way we can get a download button to download this to peoples Windows or whatever?").
 *
 * It is a plain link to /app, so it works with scripts off and on every browser. Where the browser can install with
 * one press (Chrome and Edge), the press installs right here and the visitor never leaves the page. Inside the
 * installed app it is not shown at all.
 *
 * `place` names where the button sits, for the click count (install-app-<place>).
 */
export function InstallAppButton({ place, className, icon = true, children = "Install app" }: { readonly place: string; readonly className: string; readonly icon?: boolean; readonly children?: ReactNode }) {
  const state = useInstallState();
  if (state === "installed") return null;
  return (
    <Link
      href={GET_APP_PATH}
      data-track={`install-app-link-${place}`.slice(0, 64)}
      className={className}
      onClick={(event) => {
        if (state !== "ready" || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        void installApp(place);
      }}
    >
      {icon ? <Download aria-hidden="true" className="h-4 w-4 shrink-0" /> : null}
      {children}
    </Link>
  );
}
