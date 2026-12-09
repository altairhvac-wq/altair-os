import { ExternalLink } from "lucide-react";
import { LeakRateCalculator } from "@/shared/components/resources/field/LeakRateCalculator";
import { PtTool } from "@/shared/components/resources/field/PtTool";
import { RESOURCES_EPA608_PATH, RESOURCES_SEER2_PATH, ptChartPath } from "@/shared/lib/resources/catalog";
import { PT_REFRIGERANTS } from "@/shared/lib/resources/pt-charts";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

/**
 * The technician's Tools screen (/tech/tools): the field calculators from the
 * public site, inside the app a technician already has open on the job.
 *
 * Superheat and subcooling and the leak rate calculator are the same
 * components the public pages use, so there is one set of numbers and one
 * set of checks (scripts/verify-resource-center.mjs). The charts and the
 * longer pages open on the public site in a new tab.
 *
 * Nothing typed here is saved to the job or sent anywhere; these are
 * calculators, not records.
 */

const CARD = "rounded-2xl border border-altair-border/40 bg-altair-paper p-4 shadow-[var(--elev-hairline)]";
const site = (path: string) => `${PUBLIC_SITE_ORIGIN}${path}`;

const MORE: readonly { readonly label: string; readonly text: string; readonly href: string }[] = [
  ...PT_REFRIGERANTS.map((refrigerant) => ({
    label: `${refrigerant.name} PT chart`,
    text: refrigerant.blend ? "Liquid and vapor pressures, -40 to 150 °F." : "Pressures from -40 to 150 °F.",
    href: site(ptChartPath(refrigerant.id)),
  })),
  { label: "SEER to SEER2", text: "The Department of Energy's own pairs and the minimum by state.", href: site(RESOURCES_SEER2_PATH) },
  { label: "EPA 608 practice test", text: "Core and Types I, II and III, with the rule quoted under each answer.", href: site(RESOURCES_EPA608_PATH) },
];

export function TechnicianToolsView() {
  return (
    <div data-testid="page-technician-tools" className="space-y-4 px-1 pb-6 pt-1">
      <header>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-altair-ink-on-paper">Tools</h1>
        <p className="mt-0.5 text-sm text-altair-ink-on-paper-secondary">Field calculators and charts. Nothing you type here is saved or sent.</p>
      </header>

      <section aria-labelledby="tools-superheat" className={CARD}>
        <h2 id="tools-superheat" className="text-base font-bold text-altair-ink-on-paper">
          Superheat and subcooling
        </h2>
        <p className="mb-3 mt-0.5 text-[13px] text-altair-ink-on-paper-secondary">Pick the refrigerant, enter the pressure and the line temperature.</p>
        <PtTool />
      </section>

      <section aria-labelledby="tools-leak" className={CARD}>
        <details>
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <h2 id="tools-leak" className="inline text-base font-bold text-altair-ink-on-paper">
              Refrigerant leak rate
            </h2>
            <span className="ml-2 text-[13px] font-semibold text-[var(--brand-metal-text)]">Open</span>
            <p className="mt-0.5 text-[13px] text-altair-ink-on-paper-secondary">Both EPA methods, the rate that applies, and every step for the service record.</p>
          </summary>
          <div className="mt-4">
            <LeakRateCalculator />
          </div>
        </details>
      </section>

      <section aria-labelledby="tools-more" className={CARD}>
        <h2 id="tools-more" className="text-base font-bold text-altair-ink-on-paper">
          Charts and more
        </h2>
        <ul className="mt-2 divide-y divide-altair-border/40">
          {MORE.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener"
                className="flex min-h-12 touch-manipulation items-center justify-between gap-3 py-2.5 active:bg-altair-paper-subtle"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-altair-ink-on-paper">{item.label}</span>
                  <span className="block text-xs text-altair-ink-on-paper-secondary">{item.text}</span>
                </span>
                <ExternalLink className="h-4 w-4 shrink-0 text-altair-ink-on-paper-muted" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-altair-ink-on-paper-muted">These open in a new tab.</p>
      </section>
    </div>
  );
}
