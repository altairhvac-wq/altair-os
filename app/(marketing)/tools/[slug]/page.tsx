import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, FlaskConical, Minus, PlayCircle } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { EYEBROW, RING, SERIF, WIDE } from "@/shared/components/resources/store/front/look";
import { BagLink, HaveButton, StickyBuy } from "@/shared/components/resources/store/StoreBag";
import { BuySkip, CallMark, ProductCard, StageBadge, StoreChrome, StoreDisclosure, TierMark, toCards, ToolPicture } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { VideoPicture } from "@/shared/components/resources/store/VideoPicture";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { ART_NOTE, toolArtSrc } from "@/shared/lib/store/art";
import { bagNeedOf } from "@/shared/lib/store/bag";
import { SPECS_CHECKED, TOOL_CATALOG, toolBySlug, toolName } from "@/shared/lib/store/catalog";
import { COMPARISONS } from "@/shared/lib/store/compare";
import { guidesWith } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { makerBuying } from "@/shared/lib/store/makers";
import { OWN_PHOTO_CREDIT, TOOL_PHOTOS } from "@/shared/lib/store/photos";
import { TOOL_BAG_PATH, TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { tierOf } from "@/shared/lib/store/tiers";
import { TOOL_CATEGORIES } from "@/shared/lib/store/types";
import { VERDICTS } from "@/shared/lib/store/verdicts";
import { TOOL_VIDEOS } from "@/shared/lib/store/videos";

/**
 * One tool: what it's for, how it's used, what it won't do, what to get instead, and where to buy it. A hidden or
 * unknown tool is a 404. The storefront's look (owner's mockups, 2026-12-28): the answer and the shop buttons beside
 * the picture first, then the reading on dark panels. With no photo we may use, our own illustration of that type of
 * tool shows, marked as one.
 */
export const revalidate = 3600;
export const generateStaticParams = () => TOOL_CATALOG.map((t) => ({ slug: t.slug }));

type Props = { readonly params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = toolBySlug((await params).slug);
  if (!tool) return {};
  const name = toolName(tool);
  const title = name.length > 38 ? name : `${name}: Is It Worth Buying?`;
  const v = VERDICTS[tool.slug];
  const description = `${tool.kind}. Buy it if: ${v.buy} Skip it if: ${v.skip}`;
  return { title, description, ...buildPublicSocialMetadata({ path: toolPath(tool.slug), title, description }) };
}

const H2 = `${SERIF} text-[1.5rem] leading-[1.15] text-[#fbf7ec] sm:text-[1.75rem]`;
const TEXT = "text-[15px] leading-relaxed text-[#d9d2c2]";
const PANEL = "rounded-xl border border-[#c9a34e]/30 bg-[linear-gradient(180deg,#171510,#0f0e0b)] p-4 sm:p-5";
const LINK = `rounded-sm font-semibold text-[#f1d58b] underline underline-offset-4 ${RING}`;
const ROW = `flex h-full items-center gap-3 rounded-xl border border-[#c9a34e]/30 bg-[#14130f] px-4 py-3 hover:border-[#f1d58b] ${RING}`;

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const store = await loadStore();
  const item = store.find((t) => t.slug === slug);
  if (!item) notFound();
  const name = toolName(item);
  const maker = makerBuying(item.maker);
  const photo = item.photo ? { credit: OWN_PHOTO_CREDIT } : TOOL_PHOTOS[item.slug];
  const video = TOOL_VIDEOS[item.slug];
  const tier = tierOf(item.slug);
  const shelf = TOOL_CATEGORIES.find((c) => c.id === item.category)!;
  const lessons = openLessons().filter((l) => item.lessons.includes(l.slug));
  const guides = guidesWith(item.slug);
  const verdict = VERDICTS[item.slug];
  const bagNeed = bagNeedOf(item.slug);
  const others = (verdict.instead ?? []).flatMap((o) => {
    const other = store.find((t) => t.slug === o.slug);
    return other ? [{ item: other, text: o.text }] : [];
  });
  // Where it sits among its kind, from the store's comparisons: what to step up to, and when not to.
  const ladder = COMPARISONS.find((g) => g.items.some((c) => c.slug === item.slug));
  const rungs = (ladder?.items ?? []).flatMap((c) => {
    const other = store.find((t) => t.slug === c.slug);
    return other ? [{ ...c, item: other }] : [];
  });
  const mates = item.goesWith.flatMap((s) => store.find((t) => t.slug === s) ?? []);
  return (
    <StoreChrome>
      <StoreVisit tool={item.slug} />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "HVAC tools", item: `${PUBLIC_SITE_ORIGIN}${TOOLS_PATH}` },
            { "@type": "ListItem", position: 2, name, item: `${PUBLIC_SITE_ORIGIN}${toolPath(item.slug)}` },
          ],
        }}
      />
      <div className={`${premiumHeading.variable} ${premiumUi.variable} bg-[#0b0a08] font-[family-name:var(--font-altair-ui)]`}>
        <div className="border-b border-[#c9a34e]/35 pb-8 pt-4 sm:pb-10">
          <div className={WIDE}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[14px] text-[#cfc5ae]">
                <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#f1d58b] ${RING}`}>HVAC tools</Link> <span aria-hidden="true">/</span>{" "}
                <Link href={`${TOOLS_PATH}#shelf-${shelf.id}`} className={`rounded-sm font-medium hover:text-[#f1d58b] ${RING}`}>{shelf.label}</Link>
              </nav>
              <BagLink />
            </div>

            <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-start md:gap-10">
              <div>
                {photo ? (
                  <>
                    <ToolPicture item={item} lead tone="dark" sizes="(min-width: 768px) 440px, 92vw" className="h-60 p-3 sm:h-80 md:h-[24rem] md:p-6" />
                    <p className="mt-1.5 text-[12px] text-[#a89f8a]">{photo.credit}</p>
                  </>
                ) : (
                  <>
                    <div className="relative h-60 overflow-hidden rounded-xl border border-[#c9a34e]/45 bg-[#121110] sm:h-80 md:h-[24rem]">
                      <Image src={toolArtSrc(item.slug, item.category)} alt={`Illustration of this type of tool: ${item.kind}`} fill preload sizes="(min-width: 768px) 480px, 92vw" className="object-cover" />
                    </div>
                    <p className="mt-1.5 text-[12px] text-[#a89f8a]">{ART_NOTE}</p>
                  </>
                )}
              </div>
              <div className="min-w-0">
                <StageBadge stage={item.stage} tone="dark" />
                <h1 className={`${SERIF} mt-1.5 ${name.length > 30 ? "text-[1.9rem] sm:text-[2.4rem]" : "text-[2.2rem] sm:text-[3rem]"} leading-[1.06] text-[#fbf7ec]`}>{name}</h1>
                <p className="mt-2 text-[16px] text-[#d9d2c2]">{item.kind}{tier ? <> · <TierMark tier={tier} /></> : null}</p>
                <div className={`mt-4 ${PANEL}`}>
                  <BuySkip verdict={verdict} size="page" tone="dark" />
                  {/* The whole bag's call for this kind of tool: cheap is fine, or spend here, and why. */}
                  {bagNeed ? (
                    <p className="mt-3 border-t border-[#c9a34e]/25 pt-3 text-[15px] leading-snug text-[#d9d2c2]">
                      <CallMark call={bagNeed.call} />. {bagNeed.why}{" "}
                      <Link href={TOOL_BAG_PATH} className={LINK}>See the whole bag</Link>
                    </p>
                  ) : null}
                </div>
                <div id="buy" className="mt-4 flex flex-wrap gap-2">
                  {item.buy.map((link, i) => (
                    <BuyButton key={link.retailer} link={link} slug={item.slug} name={name} place="tool" tone="dark" look={i ? "plain" : "gold"} className="sm:max-w-sm" />
                  ))}
                  <HaveButton slug={item.slug} name={name} tone="dark" />
                </div>
                {item.buy.some((l) => l.relationship === "sponsored") ? <p className="mt-2 text-[12.5px] font-semibold text-[#d9d2c2]">Paid placement</p> : null}
                {maker.note ? (
                  <p className="mt-2.5 text-[13.5px] leading-snug text-[#cfc5ae]">
                    {maker.note}{" "}
                    {maker.source ? <a href={maker.source} target="_blank" rel="nofollow noopener" className={LINK}>Read it<span className="sr-only"> on {item.maker}&rsquo;s site</span></a> : null}
                  </p>
                ) : null}
                <StoreDisclosure money={storeMoney([item, ...mates])} tone="dark" className="mt-2.5" />
              </div>
            </div>
          </div>
        </div>

        <div className={`${WIDE} space-y-10 py-9 sm:py-12`}>
          <div className="grid gap-3 md:grid-cols-2">
            <section aria-labelledby="why" className={PANEL}>
              <h2 id="why" className={H2}>What it&rsquo;s for</h2>
              <p className={`mt-2 ${TEXT}`}>{item.teaches}</p>
              <p className={`mt-2 ${TEXT}`}>{item.why}</p>
            </section>
            <section aria-labelledby="use" className={PANEL}>
              <h2 id="use" className={H2}>How to use it</h2>
              <ol className={`mt-2 list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-[#e2bd66] ${TEXT}`}>
                {item.use.map((u) => <li key={u}>{u}</li>)}
              </ol>
            </section>
            <section aria-labelledby="good" className={PANEL}>
              <h2 id="good" className={H2}>What&rsquo;s good about it</h2>
              <ul className={`mt-2 space-y-1.5 ${TEXT}`}>
                {item.good.map((g) => <li key={g} className="flex gap-2"><Check aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-emerald-300" />{g}</li>)}
              </ul>
            </section>
            <section aria-labelledby="limits" className={PANEL}>
              <h2 id="limits" className={H2}>What it won&rsquo;t do</h2>
              <ul className={`mt-2 space-y-1.5 ${TEXT}`}>
                {item.limits.map((l) => <li key={l} className="flex gap-2"><Minus aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-amber-300" />{l}</li>)}
              </ul>
            </section>
          </div>

          <section aria-labelledby="specs">
            <h2 id="specs" className={H2}>Key specifications</h2>
            <dl className="mt-3 divide-y divide-[#c9a34e]/20 overflow-hidden rounded-xl border border-[#c9a34e]/30 bg-[#14130f]">
              {item.specs.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-[14.5px] sm:grid-cols-[14rem_minmax(0,1fr)]">
                  <dt className="font-medium text-[#a89f8a]">{label}</dt>
                  <dd className="text-[#f3ecdb]">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[13px] text-[#a89f8a]">
              From the <a href={item.source.url} target="_blank" rel="nofollow noopener" className={LINK}>{item.source.label}</a>, read {new Date(`${SPECS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Makers change things, so check the shop&rsquo;s page before you buy.
            </p>
          </section>

          {others.length ? (
            <section aria-labelledby="instead">
              <h2 id="instead" className={H2}>Or this instead</h2>
              <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
                {others.map(({ item: o, text: why }) => (
                  <li key={o.slug}>
                    <Link href={toolPath(o.slug)} className={`${ROW} justify-between`}>
                      <span className="min-w-0"><b className="block text-[15.5px] font-semibold text-[#fbf7ec]">{toolName(o)}</b><span className="block text-[14px] leading-snug text-[#cfc5ae]">{why}</span></span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#e2bd66]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {ladder && rungs.length > 1 ? (
            <section aria-labelledby="ladder">
              <h2 id="ladder" className={H2}>Step up, or save</h2>
              <ol className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {rungs.map((r) => (
                  <li key={r.slug}>
                    <Link href={toolPath(r.slug)} aria-current={r.slug === item.slug ? "page" : undefined} className={`block h-full rounded-xl border p-3.5 ${r.slug === item.slug ? "border-[#e2bd66] bg-[#c9a34e]/15" : "border-[#c9a34e]/30 bg-[#14130f] hover:border-[#f1d58b]"} ${RING}`}>
                      <span className={EYEBROW}>{r.slug === item.slug ? "This one" : r.step}</span>
                      <b className="mt-1 block text-[14.5px] font-bold leading-snug text-[#fbf7ec]">{toolName(r.item)}</b>
                      <span className="mt-1 block text-[13px] leading-snug text-[#cfc5ae]">{r.adds}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              <p className={`mt-3 ${TEXT}`}><b className="text-[#fbf7ec]">When to step up.</b> {ladder.stepUp}</p>
              <p className={`mt-1 ${TEXT}`}><b className="text-[#fbf7ec]">When cheaper is enough.</b> {ladder.enough}</p>
            </section>
          ) : null}

          {item.lab.length || lessons.length ? (
            <section aria-labelledby="practice">
              <h2 id="practice" className={H2}>Practice it first, free</h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {item.lab.map((l) => (
                  <li key={l.unit}>
                    <Link href={`${HVAC_LAB_PATH}?unit=${l.unit}`} className={ROW}>
                      <FlaskConical aria-hidden="true" className="h-5 w-5 shrink-0 text-[#e2bd66]" />
                      <span className="min-w-0 text-[14.5px] leading-snug text-[#f3ecdb]"><b className="block text-[12.5px] font-semibold text-[#e2bd66]">HVAC Lab</b>{l.text}</span>
                    </Link>
                  </li>
                ))}
                {lessons.map((l) => (
                  <li key={l.slug}>
                    <Link href={schoolLessonPath(l.slug)} className={ROW}>
                      <PlayCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-[#e2bd66]" />
                      <span className="min-w-0 text-[14.5px] leading-snug text-[#f3ecdb]"><b className="block text-[12.5px] font-semibold text-[#e2bd66]">{l.video ? "Video lesson" : "Written lesson"}</b>{l.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {video ? (
            <section aria-labelledby="watch" className="max-w-2xl">
              <h2 id="watch" className={H2}>See it used</h2>
              <div className="mt-3">
                <VideoPicture video={video} what={name} wide />
                <p className="mt-1.5 text-[12px] text-[#a89f8a]">Video by {video.channel}. Tap to watch.</p>
              </div>
            </section>
          ) : null}

          {mates.length ? (
            <section aria-labelledby="mates">
              <h2 id="mates" className={H2}>Goes with</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {toCards(mates).map((m) => <li key={m.slug}><ProductCard item={m} place="tool" /></li>)}
              </ul>
            </section>
          ) : null}

          {guides.length ? (
            <section aria-labelledby="in-guides">
              <h2 id="in-guides" className={H2}>Where it fits</h2>
              <ul className="mt-2 space-y-1">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link href={toolGuidePath(g.slug)} className={`inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-[#f1d58b] ${RING}`}>
                      {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
      <StickyBuy watch="buy">
        <BuyButton link={item.buy[0]} slug={item.slug} name={name} place="tool" tone="dark" look="gold" />
      </StickyBuy>
    </StoreChrome>
  );
}
