import type { MetadataRoute } from "next";

/** Matches `--surface-canvas` in globals.css */
const APP_SHELL_BACKGROUND = "#f8f7f4";
/** Premium slate accent used across auth/admin surfaces */
/* Matches `--chrome` (--pg-graphite-900), same as the layout's theme colour. */
const APP_THEME_COLOR = "#1c211a";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Altair Operating System",
    short_name: "Altair",
    description: "Field service command center for trades companies",
    // The app's identity stays "/", so phones and computers that already have it installed keep the same app.
    id: "/",
    // Opening the installed app is marked, so Platform > Analytics can tell app visits from browser visits
    // (owner, 2026-12-25: "will we still be able to track how much people use it if they are using it from the
    // desktop?"). It shows there as the sender "software-app". The HVAC Lab is a second app with its own manifest
    // (app/hvac-lab.webmanifest/route.ts) and the sender "lab-app".
    start_url: "/?utm_source=software-app&utm_medium=installed",
    scope: "/",
    display: "standalone",
    background_color: APP_SHELL_BACKGROUND,
    theme_color: APP_THEME_COLOR,
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
