import type { Metadata } from "next";
import { HVAC_LAB_MANIFEST_PATH } from "@/shared/lib/site/hvac-lab-path";

/**
 * What a page under /hvac-lab adds to its metadata so the browser offers the HVAC Lab app there, not the business
 * software's: the Lab's manifest, its name for an iPhone's Home Screen, and its gold icon. Spread it into the page's
 * `metadata`. The site's own values are in app/layout.tsx and app/manifest.ts.
 */
export const LAB_APP_METADATA: Pick<Metadata, "manifest" | "appleWebApp" | "icons"> = {
  manifest: HVAC_LAB_MANIFEST_PATH,
  appleWebApp: { capable: true, title: "HVAC Lab", statusBarStyle: "black" },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/lab-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/lab-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/lab-apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};
