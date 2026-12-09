import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { ResourceCard, ResourcePageShell } from "@/shared/components/resources/ResourcePageShell";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_PATH, RESOURCES_TEMPLATES_PATH } from "@/shared/lib/resources/catalog";
import { RESOURCES_FORMS_PATH, RESOURCE_FORMS, formPath } from "@/shared/lib/resources/forms";
import { buildResourceCollectionStructuredData } from "@/shared/lib/resources/structured-data";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

/**
 * /resources/forms: the printable forms, one card each. The list is
 * shared/lib/resources/forms.ts; a form added there appears here, in the
 * sitemap and at its own page.
 */

const TITLE = "Free Printable HVAC Forms and Checklists";
const DESCRIPTION =
  "Printable HVAC forms: a tune-up checklist, a van stocking list, an interview scorecard and a marketing calendar. Your company name on each. PDF or Word.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_FORMS_PATH, title: TITLE, description: DESCRIPTION }),
};

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2";

export default function ResourceFormsPage() {
  return (
    <ResourcePageShell
      eyebrow="Free printable forms"
      title="Printable HVAC forms and checklists"
      intro={
        <p>
          One-page sheets for the truck, the customer and the office. Type your company name, print a stack or save a PDF, or take
          the Word file and change the wording. Each one comes with a filled-in example so you can see a finished sheet.
        </p>
      }
      crumbs={[{ label: "Free tools", href: RESOURCES_PATH }, { label: "Printable forms" }]}
    >
      <JsonLdScript
        data={buildResourceCollectionStructuredData({
          name: TITLE,
          description: DESCRIPTION,
          path: RESOURCES_FORMS_PATH,
          parts: RESOURCE_FORMS.map((form) => ({ name: form.title, path: formPath(form.slug) })),
        })}
      />
      <ul className="grid gap-4 sm:grid-cols-2">
        {RESOURCE_FORMS.map((form) => (
          <li key={form.slug}>
            <ResourceCard className="h-full">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">
                <ClipboardList aria-hidden="true" className="h-4 w-4" />
                {form.kicker}
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#0A0A0A]">{form.title}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-stone-700">{form.summary}</p>
              <Link
                href={formPath(form.slug)}
                data-track={`forms-index-${form.slug}`.slice(0, 64)}
                className={`mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0d0f0c] px-4 text-[13px] font-semibold text-[#f3ebdd] hover:bg-[#1b1e18] ${focusRing}`}
              >
                Open the form
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </ResourceCard>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm leading-relaxed text-stone-600">
        Looking for an estimate, a pricing worksheet or a maintenance agreement outline? Those are on the{" "}
        <Link href={RESOURCES_TEMPLATES_PATH} className="font-medium text-[#77591B] underline-offset-4 hover:underline">
          templates page
        </Link>
        .
      </p>
    </ResourcePageShell>
  );
}
