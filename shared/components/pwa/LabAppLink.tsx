"use client";

import type { ReactNode } from "react";
import { useLabInstallPlace } from "./lab-install-place";

/**
 * A link to the HVAC Lab app's install page. That page lives on the Lab app's own address
 * (shared/lib/site/lab-app-host.ts), so this is a plain link that loads the page, never an in-page route change.
 */
export function LabAppLink({ track, className, children }: { readonly track: string; readonly className: string; readonly children: ReactNode }) {
  const { href } = useLabInstallPlace();
  return (
    <a href={href} data-track={track} className={className}>
      {children}
    </a>
  );
}
