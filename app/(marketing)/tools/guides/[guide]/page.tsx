import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { ProductCard, StoreBand, StoreChrome, StoreDisclosure, storeCard, storeEyebrow, storeHeadline, storeInk, storeRing, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { TONE } from "@/shared/lib/site/bands";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { guideBySlug, type GuideSection, TOOL_GUIDES } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOL_BAG_PATH, TOOLS_PATH, toolGuidePath } from "@/shared/lib/store/paths";

/**
 * One buying guide: the answer first, then the tools, then the reasoning.
 *
 * Three bands (shared/components/site/altair-look.ts): the dark first screen holds the question and the short answer,
 * warm cream holds the tools and the reading, dark olive holds where to go next.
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

const H2 = "text-[1.3rem] font-semibold leading-snug tracking-tight text-[#14120e] sm:text-[1.5rem]";
const body = "text-[15.5px] leading-relaxed text-stone-700";
const dark = storeInk.dark;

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
      <StoreBand kind="hero">
        <div className="mb-3 flex items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className={`min-w-0 truncate text-[14px] ${dark.body}`}>
            <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#e8d9ac] ${storeRing.dark}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">{guide.short}</span>
          </nav>
          <BagLink />
        </div>
        <header className="max-w-3xl">
          <h1 className={`${storeHeadline} ${dark.head}`}>{guide.title}</h1>
          <p className={`mt-3 text-[15.5px] leading-relaxed sm:text-base ${dark.body}`}>{guide.intro}</p>
        </header>
        <div className={`mt-6 max-w-3xl px-5 py-5 sm:px-7 ${TONE.dark.cardLit}`}>
          <p className={`${storeEyebrow} ${dark.accent}`}>The short answer</p>
          {guide.answer.map((a) => <p key={a} className={`mt-1.5 text-[15.5px] leading-relaxed ${dark.strong}`}>{a}</p>)}
        </div>
      </StoreBand>

      <StoreBand kind="light">
        <section aria-labelledby="picks">
          <h2 id="picks" className={H2}>{guide.picksTitle}</h2>
          <StoreDisclosure money={storeMoney(picks.map((p) => p.item))} className="mt-1.5 max-w-3xl" />
          <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  <dt className="text-[16px] font-semibold text-[#14120e]">{q.q}</dt>
                  <dd className={`mt-1 ${body}`}>{q.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </StoreBand>

      <StoreBand kind="olive">
        <section aria-labelledby="next">
          <h2 id="next" className={`text-[1.3rem] font-semibold leading-snug tracking-tight sm:text-[1.5rem] ${dark.head}`}>Next</h2>
          <ul className="mt-3.5 grid gap-3 sm:grid-cols-2">
            {next.map((n) => (
              <li key={n.href}>
                <Link href={n.href} data-track={`next-tools-${guide.slug.slice(0, 40)}`} className={`flex h-full flex-col px-5 py-4 ${storeCard.dark} ${TONE.dark.cardHover} ${storeRing.dark}`}>
                  <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#c2a05a]">{n.label} <ArrowRight aria-hidden="true" className="h-4 w-4" /></span>
                  <span className={`mt-0.5 text-[14.5px] leading-snug ${dark.body}`}>{n.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </StoreBand>
    </StoreChrome>
  );
}

function Section({ section }: { readonly section: GuideSection }) {
  return (
    <section>
      <h2 className={H2}>{section.title}</h2>
      {section.text.map((t) => <p key={t} className={`mt-2.5 ${body}`}>{t}</p>)}
      {section.list ? (
        <ul className={`mt-2.5 list-disc space-y-1.5 pl-5 marker:text-[#A4823A] ${body}`}>{section.list.map((l) => <li key={l}>{l}</li>)}</ul>
      ) : null}
      {section.table ? (
        <div className={`mt-3.5 overflow-x-auto ${storeCard.light}`} tabIndex={0} role="region" aria-label={section.title}>
          <table className="w-full text-left text-[14.5px]">
            <thead className="bg-[#f4ecdc] text-[13px] text-stone-700">
              <tr>{section.table.head.map((h, i) => <th key={h || i} scope="col" className="px-3.5 py-2.5 font-semibold">{h || <span className="sr-only">Function</span>}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#e4d9c4] text-stone-800">
              {section.table.rows.map((row) => (
                <tr key={row.join("|")}>
                  {row.map((cell, i) => (i === 0 ? <th key={i} scope="row" className="px-3.5 py-2.5 align-top font-semibold text-[#14120e]">{cell}</th> : <td key={i} className="px-3.5 py-2.5 align-top">{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
