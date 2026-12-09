import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormTool } from "@/shared/components/resources/forms/FormTool";
import { BulletList, Callout, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, ToolStage } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_PATH } from "@/shared/lib/resources/catalog";
import { RESOURCES_FORMS_PATH, RESOURCE_FORMS, findResourceForm, formPath } from "@/shared/lib/resources/forms";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/forms/<slug>: one printable form.
 *
 * The sheet, its filled-in example, the guide and the FAQ all come from
 * shared/lib/resources/forms.ts, so the page, the print and the Word file say
 * the same thing. The form's working area is the only client component; the
 * guide and the FAQ are server-rendered.
 *
 * Only the listed forms exist (`dynamicParams = false`).
 */

export const dynamicParams = false;

const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;

export function generateStaticParams() {
  return RESOURCE_FORMS.map((form) => ({ slug: form.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const form = findResourceForm(slug);
  if (!form) return {};
  return {
    title: { absolute: form.metaTitle },
    description: form.metaDescription,
    ...buildPublicSocialMetadata({ path: formPath(form.slug), title: form.metaTitle, description: form.metaDescription }),
  };
}

export default async function ResourceFormPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = findResourceForm(slug);
  if (!form) notFound();

  const url = `${PUBLIC_SITE_ORIGIN}${formPath(form.slug)}`;
  const nav = [
    { id: "how-to-use", label: "How to use it" },
    ...form.guide.map((section) => ({ id: section.id, label: section.title })),
    { id: "faq", label: "Questions owners ask" },
    ...(form.sources ? [{ id: "sources", label: "Sources" }] : []),
  ];

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: form.title,
              description: form.metaDescription,
              url,
              dateModified: MODIFIED.iso,
              author: buildArticleAuthorStructuredData(),
              ...(form.sources ? { citation: form.sources.map((source) => source.href) } : {}),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_PATH}` },
                { "@type": "ListItem", position: 2, name: "Printable forms", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_FORMS_PATH}` },
                { "@type": "ListItem", position: 3, name: form.title, item: url },
              ],
            },
          ],
        }}
      />
      <JsonLdScript data={buildFaqPageStructuredData(form.faq)} />

      <div className="print:hidden">
        <ToolHero
          author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
          trail={[
            { label: "Free tools", href: RESOURCES_PATH },
            { label: "Printable forms", href: RESOURCES_FORMS_PATH },
          ]}
          crumb={form.title}
          eyebrow="Free printable form"
          title={form.title}
          question={form.question}
          lead={<p>{form.lead}</p>}
          updated={MODIFIED}
          facts={["No sign-up", "Your company name on it", "Print, PDF or Word"]}
          jumpLinks={[
            { href: "#form", label: "Open the form" },
            { href: "#how-to-use", label: "How to use it" },
            { href: "#faq", label: "FAQ" },
          ]}
        />
      </div>

      <ToolStage>
        <FormTool form={form} />
      </ToolStage>

      <div className="print:hidden">
        <GuideLayout eyebrow="The guide" title={`How to use the ${form.title.replace(/^HVAC /, "")}`} nav={nav}>
          <GuideSection id="how-to-use" n={1} title="How to use it">
            {form.notice ? (
              <Callout title="What this form is, and is not" tone="brass">
                {form.notice}
              </Callout>
            ) : null}
            <ol className="space-y-2.5">
              {form.howToUse.map((text, index) => (
                <li key={text} className="flex gap-3 rounded-xl bg-stone-50 p-4 ring-1 ring-inset ring-stone-200">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#A4823A] text-[11px] font-semibold text-[#080907]">{index + 1}</span>
                  <span className="min-w-0 text-[15px] leading-relaxed text-stone-700">{text}</span>
                </li>
              ))}
            </ol>
          </GuideSection>

          {form.guide.map((section, index) => (
            <GuideSection key={section.id} id={section.id} n={index + 2} title={section.title}>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.bullets ? <BulletList items={section.bullets} /> : null}
            </GuideSection>
          ))}

          <GuideSection id="faq" n={form.guide.length + 2} title="Questions owners ask">
            <FaqList items={form.faq} />
          </GuideSection>

          {form.sources ? (
            <GuideSection id="sources" n={form.guide.length + 3} title="Sources">
              <p>
                Every item on this form comes from the rule text below. Each source was opened and read on {form.sourcesChecked}; the regulation
                links are to the Code of Federal Regulations annual edition on govinfo.gov. Rules are amended, so check the current version
                before you rely on this page.
              </p>
              <SourceList sources={form.sources} />
            </GuideSection>
          ) : null}
        </GuideLayout>

        <div className="mx-auto mt-10 max-w-6xl px-3 pb-16 sm:px-8">
          <RelatedGrid title="Goes with this form" links={form.related} />
        </div>
      </div>
    </ToolPageShell>
  );
}
