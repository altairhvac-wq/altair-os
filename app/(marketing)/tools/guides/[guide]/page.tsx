import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { EYEBROW, RING, SERIF, WIDE } from "@/shared/components/resources/store/front/look";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { ProductCard, StoreChrome, StoreDisclosure, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { guideBySlug, type GuideSection, TOOL_GUIDES } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOL_BAG_PATH, TOOLS_PATH, toolGuidePath } from "@/shared/lib/store/paths";

/**
 * One buying guide: the answer first, then the tools, then the reasoning.
 *
 * The storefront's look (owner's mockups, 2026-12-28): the question and the short answer first, then the tools with
 * their pictures, then the reasoning, then where to go next.
 */
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => TOOL_GUIDES.map((g) => ({ guide: g.slug }));

type Props = { readonly params: Promise<{ guide: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).guide);
  if (!guide) return {};
  return { title: guide.metaTitle, description: guide.description, ...buildPublicSocialMetadata({ path: toolGuidePath(guide.slug), title: guide.metaTitle, description: guide.description }) };
}

const H2 = `${SERIF} text-[1.5rem] leading-[1.15] text-[#fbf7ec] sm:text-[1.8rem]`;
const TEXT = "text-[15.5px] leading-relaxed text-[#d9d2c2]";

export default async function ToolGuidePage({ params }: Props) {
  const guide = guideBySlug((await params).guide);
  if (!guide) notFound();
  const store = await loadStore();
  const picks = guide.picks.flatMap((p) => {
    const item = store.find((t) => t.slug === p.slug);
    return item ? [{ item, why: p.why }] : [];
  });
  const cards = toCards(picks.map((p) => p.item));
  // Every guide ends by pointing at the whole bag (owner, 2026-12-27), unless it already does.
  const next = guide.next.some((n) => n.href === TOOL_BAG_PATH) ? guide.next : [...guide.next, { href: TOOL_BAG_PATH, label: "Build your whole bag", text: "Every tool a tech carries, with where to save and where to spend." }];
  return (
    <StoreChrome>
      <StoreVisit />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.description,
          url: `${PUBLIC_SITE_ORIGIN}${toolGuidePath(guide.slug)}`,
          author: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
          publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
        }}
      />
      <div className={`${premiumHeading.variable} ${premiumUi.variable} bg-[#0b0a08] font-[family-name:var(--font-altair-ui)]`}>
        <div className="border-b border-[#c9a34e]/35 pb-7 pt-4 sm:pb-9">
          <div className={WIDE}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[14px] text-[#cfc5ae]">
                <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#f1d58b] ${RING}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">{guide.short}</span>
              </nav>
              <BagLink />
            </div>
            <header className="max-w-3xl">
              <h1 className={`${SERIF} text-[2rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.7rem]`}>{guide.title}</h1>
              <p className={`mt-3 ${TEXT}`}>{guide.intro}</p>
            </header>
            <div className="mt-5 max-w-3xl rounded-xl border border-[#e2bd66]/50 bg-[linear-gradient(180deg,#1b1810,#100f0b)] px-5 py-4 sm:px-6">
              <p className={EYEBROW}>The short answer</p>
              {guide.answer.map((a) => <p key={a} className="mt-1.5 text-[15.5px] leading-relaxed text-[#f3ecdb]">{a}</p>)}
            </div>
          </div>
        </div>

        <div className={`${WIDE} py-9 sm:py-12`}>
          <section aria-labelledby="picks">
            <h2 id="picks" className={H2}>{guide.picksTitle}</h2>
            <StoreDisclosure money={storeMoney(picks.map((p) => p.item))} tone="dark" className="mt-1.5 max-w-3xl" />
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {picks.map(({ item, why }, i) => <li key={item.slug}><ProductCard item={cards[i]} place="guide" note={why} /></li>)}
            </ol>
          </section>

          <div className="mt-11 max-w-3xl space-y-10">
            {guide.sections.map((s) => <Section key={s.title} section={s} />)}
            <section aria-labelledby="questions">
              <h2 id="questions" className={H2}>Questions people ask</h2>
              <dl className="mt-3 space-y-5">
                {guide.questions.map((q) => (
                  <div key={q.q}>
                    <dt className="text-[16px] font-semibold text-[#fbf7ec]">{q.q}</dt>
                    <dd className={`mt-1 ${TEXT}`}>{q.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <section aria-labelledby="next" className="mt-11 border-t border-[#c9a34e]/35 pt-8">
            <h2 id="next" className={H2}>Next</h2>
            <ul className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {next.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} data-track={`next-tools-${guide.slug.slice(0, 40)}`} className={`flex h-full flex-col rounded-xl border border-[#c9a34e]/30 bg-[#14130f] px-4 py-3.5 hover:border-[#f1d58b] ${RING}`}>
                    <span className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold text-[#f1d58b]">{n.label} <ArrowRight aria-hidden="true" className="h-4 w-4" /></span>
                    <span className="mt-0.5 text-[14px] leading-snug text-[#cfc5ae]">{n.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </StoreChrome>
  );
}

function Section({ section }: { readonly section: GuideSection }) {
  return (
    <section>
      <h2 className={H2}>{section.title}</h2>
      {section.text.map((t) => <p key={t} className={`mt-2.5 ${TEXT}`}>{t}</p>)}
      {section.list ? (
        <ul className={`mt-2.5 list-disc space-y-1.5 pl-5 marker:text-[#e2bd66] ${TEXT}`}>{section.list.map((l) => <li key={l}>{l}</li>)}</ul>
      ) : null}
      {section.table ? (
        <div className={`mt-3.5 overflow-x-auto rounded-xl border border-[#c9a34e]/30 bg-[#14130f] ${RING}`} tabIndex={0} role="region" aria-label={section.title}>
          <table className="w-full text-left text-[14.5px]">
            <thead className="bg-[#1d1a12] text-[13px] text-[#e2bd66]">
              <tr>{section.table.head.map((h, i) => <th key={h || i} scope="col" className="px-3.5 py-2.5 font-semibold">{h || <span className="sr-only">Function</span>}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#c9a34e]/20 text-[#e4ddcc]">
              {section.table.rows.map((row) => (
                <tr key={row.join("|")}>
                  {row.map((cell, i) => (i === 0 ? <th key={i} scope="row" className="px-3.5 py-2.5 align-top font-semibold text-[#fbf7ec]">{cell}</th> : <td key={i} className="px-3.5 py-2.5 align-top">{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
