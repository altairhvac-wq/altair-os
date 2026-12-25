import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";

/**
 * The HVAC Lab app's manifest (owner, 2026-12-25: "we need to have two different types of install. One for the
 * business software and one for the HVAC Lab").
 *
 * Next.js builds one manifest for the whole site from app/manifest.ts: that one is the business software's app. This
 * is the second app. It has its own identity (`id`), its own name and gold icon, and it opens straight to the Lab.
 * Pages under /hvac-lab link this file in place of the site's (shared/lib/site/lab-app.ts), so installing from a Lab
 * page installs the Lab app.
 *
 * `scope` is the Lab's own address. A link out of the Lab (a School lesson, a tool) still opens; the browser just
 * shows its address while you are there.
 *
 * The start address marks the visit's sender as "lab-app", so Platform > Analytics can tell app visits from browser
 * visits. Static: nothing here depends on the request.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(
    JSON.stringify({
      id: HVAC_LAB_PATH,
      name: "Altair HVAC Lab",
      short_name: "HVAC Lab",
      description: "Free HVAC troubleshooting simulator: put your meter on a real system and find the fault.",
      start_url: `${HVAC_LAB_PATH}?utm_source=lab-app&utm_medium=installed`,
      scope: HVAC_LAB_PATH,
      display: "standalone",
      background_color: "#080907",
      theme_color: "#080907",
      icons: [
        { src: "/icons/lab-icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/lab-icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icons/lab-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    }),
    { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
  );
}
