import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { SourceLine } from "@/shared/components/resources/exam-prep/SourceLine";
import { RelatedGrid, ToolHero, ToolPageShell } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SUPERHEAT_PATH, epa608SectionPath } from "@/shared/lib/resources/catalog";
import type { Epa608ExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { EPA608_BLUEPRINTS, EPA608_PATH, EPA608_SECTION_SLUG } from "@/shared/lib/resources/exam-prep/epa608";
import { epa608QuestionsFor } from "@/shared/lib/resources/exam-prep/epa608-questions";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

/**
 * /resources/epa-608-practice-test/<section>: every practice question for
 * one section of the EPA 608 test, on one static page. Each answer sits in a
 * native <details>, so a reader can test themselves with no script and a
 * crawler can read the questions, answers and sources.
 *
 * Only sections that have questions are built; any other path is a 404.
 */

export const dynamicParams = false;

const LETTERS = ["A", "B", "C", "D"];
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

const SECTIONS = EPA608_BLUEPRINTS.map((blueprint) => ({
  slug: EPA608_SECTION_SLUG[blueprint.id as Epa608ExamId],
  blueprint,
  items: epa608QuestionsFor(blueprint.id as Epa608ExamId),
})).filter((entry) => entry.items.length > 0);

export function generateStaticParams() {
  return SECTIONS.map((entry) => ({ section: entry.slug }));
}

type Params = { section: string };
const find = (params: Params) => SECTIONS.find((entry) => entry.slug === params.section) ?? null;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const found = find(await params);
  if (!found) return {};
  const title = `EPA 608 ${found.blueprint.short} Practice Questions (Free)`;
  const description = `${found.items.length} free EPA 608 ${found.blueprint.short} practice questions with the answer, why, and the passage of 40 CFR part 82 each rule answer comes from.`;
  return { title: { absolute: title }, description, ...buildPublicSocialMetadata({ path: epa608SectionPath(found.slug), title, description }) };
}

export default async function Epa608SectionPage({ params }: { params: Promise<Params> }) {
  const found = find(await params);
  if (!found) notFound();
  const { slug, blueprint, items } = found;
  const url = `${PUBLIC_SITE_ORIGIN}${epa608SectionPath(slug)}`;
  const filled = blueprint.topics.map((topic) => ({ topic, questions: items.filter((item) => item.topic === topic.id) })).filter((group) => group.questions.length > 0);
  // Questions are numbered straight through the page: each group starts after the ones before it.
  const groups = filled.map((group, index) => ({ ...group, start: filled.slice(0, index).reduce((sum, before) => sum + before.questions.length, 0) }));
  const showHeadings = groups.length > 1;
  const others = SECTIONS.filter((entry) => entry.slug !== slug);

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: `EPA 608 ${blueprint.short} practice questions`,
              url,
              dateModified: MODIFIED.iso,
              isAccessibleForFree: true,
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_PATH}` },
                { "@type": "ListItem", position: 2, name: "EPA 608 practice test", item: `${PUBLIC_SITE_ORIGIN}${EPA608_PATH}` },
                { "@type": "ListItem", position: 3, name: blueprint.short, item: url },
              ],
            },
          ],
        }}
      />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        trail={[
          { label: "Free tools", href: RESOURCES_PATH },
          { label: "EPA 608 practice test", href: EPA608_PATH },
        ]}
        crumb={blueprint.short}
        eyebrow={`EPA Section 608 · ${blueprint.name}`}
        title={`EPA 608 ${blueprint.short}: ${items.length} practice questions`}
        question={`Every ${blueprint.name} question we have, with the answer and the rule under each one.`}
        lead={
          <p>
            Every practice question we have for {blueprint.name} of the EPA Section 608 test. The real test has 25 questions on this section. These are our own
            questions, not real test questions: the ones about the rule quote the passage of 40 CFR part 82 that proves the answer. Try each one, then open
            the answer. For a timed, scored version,{" "}
            <Link href={`${EPA608_PATH}#practice`} className={link}>
              take the practice test
            </Link>
            .
          </p>
        }
        updated={MODIFIED}
        facts={["Answer and source for every question", "Not real test questions", "Free"]}
        jumpLinks={[{ href: "#questions", label: "Questions" }]}
      />

      <section id="questions" aria-label="Practice questions" className="mx-auto max-w-4xl scroll-mt-24 px-4 sm:px-8">
        {groups.map((group) => (
          <div key={group.topic.id} className="mt-8 first:mt-0">
            {showHeadings ? <h2 className="mb-3 text-lg font-semibold tracking-tight text-[#0A0A0A]">{group.topic.label}</h2> : null}
            <ol className="space-y-4" start={group.start + 1}>
              {group.questions.map((item, index) => {
                const number = group.start + index + 1;
                return (
                  <li key={item.id} id={item.id} className="scroll-mt-24 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                    <h3 className="text-base font-semibold leading-snug text-[#0A0A0A] sm:text-[17px]">
                      <span className="mr-1.5 tabular-nums text-[#77591B]">{number}.</span>
                      {item.question}
                    </h3>
                    <ul className="mt-3 space-y-1.5 text-[15px] text-stone-700">
                      {item.choices.map((choice, choiceIndex) => (
                        <li key={choice} className="flex gap-2">
                          <span className="w-5 shrink-0 font-semibold text-stone-500">{LETTERS[choiceIndex]}</span>
                          {choice}
                        </li>
                      ))}
                    </ul>
                    <details className="mt-3">
                      <summary className="cursor-pointer select-none text-sm font-semibold text-[#77591B] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50">
                        Show the answer
                      </summary>
                      <div className="mt-2 rounded-xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200">
                        <p className="text-sm font-semibold text-stone-900">
                          {LETTERS[item.answer]}. {item.choices[item.answer]}
                        </p>
                        <p className="mt-1 text-[15px] leading-relaxed text-stone-700">{item.explain}</p>
                        <SourceLine item={item} />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}

        {others.length > 0 ? (
          <nav aria-label="Other sections" className="mt-10">
            <h2 className="text-base font-semibold text-[#0A0A0A]">Other sections</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {others.map((entry) => (
                <li key={entry.slug}>
                  <Link
                    href={epa608SectionPath(entry.slug)}
                    className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-900 hover:border-[#C2A05A]"
                  >
                    {entry.blueprint.name}
                    <span className="text-xs tabular-nums text-stone-500">{entry.items.length} questions</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </section>

      <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
        <SchoolLinks slugs={["refrigeration-cycle", "pressure-and-boiling", "pt-chart"]} />

        <RelatedGrid
          title="Keep going"
          links={[
            { href: EPA608_PATH, title: "EPA 608 practice test", text: "Timed 25-question tests, study by topic, missed questions." },
            { href: RESOURCES_LEAK_RATE_PATH, title: "Refrigerant leak rate calculator", text: "Both EPA methods, the rate that applies, and every step shown." },
            { href: RESOURCES_SUPERHEAT_PATH, title: "Superheat and subcooling calculator", text: "R-410A, R-454B and R-32, from your gauge and clamp readings." },
          ]}
        />
      </div>
    </ToolPageShell>
  );
}
