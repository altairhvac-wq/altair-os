import Image from "next/image";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { toolPath } from "@/shared/lib/store/paths";
import { makerBuying } from "@/shared/lib/store/makers";
import type { ToolBadge } from "@/shared/lib/store/badges";
import { TOOL_PHOTOS, toolPhotoSrc } from "@/shared/lib/store/photos";
import { callOf, SPEND_WORDS, type SpendCall } from "@/shared/lib/store/bag";
import { type PriceTier, TIERS, tierOf } from "@/shared/lib/store/tiers";
import type { StoreMoney } from "@/shared/lib/store/links";
import { toolArtSrc } from "@/shared/lib/store/art";
import { type StoreItem, TOOL_CATEGORIES, TOOL_STAGES, type ToolCategory, toolName } from "@/shared/lib/store/types";
import type { StorePlace } from "@/shared/lib/store/analytics";
import { type Verdict, VERDICTS } from "@/shared/lib/store/verdicts";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { BAND } from "@/shared/lib/site/bands";
import { TOOL_VIDEOS, videoCrop } from "@/shared/lib/store/videos";
import { BuyButton } from "./BuyButton";

/**
 * The store's look: the rules and the class strings live in shared/components/site/altair-look.ts. They are
 * re-exported here so the store's files have one place to import from.
 */
import { storeButton, storeCard, storeChosen, storeDisplay, storeEyebrow, storeGold, storeHeadline, storeInk, storeInkFill, storeLink, storeOutline, storeRing, storeTitle, type StoreTone } from "@/shared/components/site/altair-look";

export { storeButton, storeCard, storeChosen, storeDisplay, storeEyebrow, storeGold, storeHeadline, storeInk, storeInkFill, storeLink, storeOutline, storeRing, storeTitle, type StoreTone };

/** The frame of every store page: the site's dark ground, its menu and its footer. The bands go inside. */
export function StoreChrome({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">{children}</main>
      <MarketingFooter />
    </div>
  );
}

const BAND_WIDTH = { app: "max-w-6xl", wide: "max-w-5xl" } as const;
/** How much room each kind of band takes. The first screen starts under the menu. */
const BAND_ROOM = { hero: "pb-9 pt-24 sm:pb-12 sm:pt-28", light: "py-11 sm:py-14", olive: "py-11 sm:py-14", gold: "py-12 sm:py-16" } as const;

/** One band of a store page. Text inside takes its colors from the band's tone: dark for hero and olive, light for the others. */
export function StoreBand({ kind, width = "wide", tight = false, className = "", children }: { readonly kind: keyof typeof BAND_ROOM; readonly width?: keyof typeof BAND_WIDTH; /** The store's own first screen: it starts right under the menu, so the tools do. */ readonly tight?: boolean; readonly className?: string; readonly children: ReactNode }) {
  return (
    <div className={`${BAND[kind]} ${tight ? "pb-9 pt-[4.6rem] sm:pb-12 sm:pt-[5.25rem]" : BAND_ROOM[kind]} px-4 sm:px-8 ${className}`}>
      <div className={`mx-auto ${BAND_WIDTH[width]}`}>{children}</div>
    </div>
  );
}

/**
 * What we earn, said plainly beside the links and never tucked away. The words follow the links on the page: with no
 * earning link there is nothing to claim, and claiming an Amazon membership we don't have would be false.
 */
export function StoreDisclosure({ money, tone = "light", brief = false, className = "" }: { readonly money: StoreMoney; readonly tone?: StoreTone; /** Only the sentence that has to be seen before the first shop button; the whole of it follows the list. */ readonly brief?: boolean; readonly className?: string }) {
  const earns = money.amazon || money.otherShops;
  const ink = storeInk[tone];
  if (brief) {
    return (
      <p className={`text-[12px] leading-snug ${tone === "dark" ? ink.body : ink.soft} ${className}`}>
        <b className={`font-semibold ${ink.strong}`}>{!earns ? "We earn nothing from these links today." : money.amazon ? "As an Amazon Associate I earn from qualifying purchases." : "Some links here earn us a commission."}</b>
      </p>
    );
  }
  return (
    <p className={`text-[13px] leading-relaxed ${tone === "dark" ? ink.body : ink.soft} ${className}`}>
      {earns ? (
        <>
          <b className={`font-semibold ${ink.strong}`}>{money.amazon ? "As an Amazon Associate I earn from qualifying purchases." : "Some links here earn us a commission."}</b>{money.amazon && money.otherShops ? " Some links to other shops pay us too." : ""} It costs you
          nothing extra, and it never decides which tools are here.
        </>
      ) : (
        <>
          <b className={`font-semibold ${ink.strong}`}>We earn nothing from these links today.</b> If that changes, this line will say so.
        </>
      )}
      {money.anySponsored ? <> Anything a company paid to place is marked &ldquo;Paid placement&rdquo;.</> : null} You buy from the shop, not from us, and the price is the shop&rsquo;s.
    </p>
  );
}

/**
 * The picture we may show for a tool, or null. The owner's own photo (taken on a phone at Platform > Tool store, a
 * square, served from our storage) comes first; then a file in the repo that photos.ts vouches for.
 */
export const pictureOf = (item: { readonly slug: string; readonly photo?: string }): { readonly src: string; readonly own: boolean } | null =>
  item.photo ? { src: item.photo, own: true } : TOOL_PHOTOS[item.slug] ? { src: toolPhotoSrc(item.slug), own: false } : null;

/** Whether a card or a row has anything to show for a tool. */
export const hasVisual = (item: { readonly slug: string; readonly photo?: string }): boolean => pictureOf(item) !== null || TOOL_VIDEOS[item.slug] !== undefined;

/**
 * The real photo, on white the way the makers shoot them. Nothing at all when we have no photo we may use. On the dark
 * first screen the plate gets a thin gold edge and sits in the band's warm light.
 */
export function ToolPicture({ item, sizes, tone = "light", className = "", lead = false }: { readonly item: Pick<StoreItem, "slug" | "maker" | "model" | "name" | "photo">; readonly sizes: string; readonly tone?: StoreTone; readonly className?: string; readonly lead?: boolean }) {
  const picture = pictureOf(item);
  if (!picture) return null;
  return (
    <div className={`rounded-xl border bg-white ${tone === "dark" ? "border-[#c2a05a]/45 shadow-[0_30px_70px_-34px_rgba(194,160,90,0.55)]" : "border-[#e4d9c4]"} ${className}`}>
      <div className="relative h-full w-full">
        {picture.own ? (
          // Our own photo, already a small square, served from our storage.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture.src} alt={toolName(item)} loading={lead ? "eager" : "lazy"} decoding="async" className="absolute inset-0 h-full w-full rounded-lg object-contain" />
        ) : (
          <Image src={picture.src} alt={toolName(item)} fill sizes={sizes} preload={lead} className="object-contain" />
        )}
      </div>
    </div>
  );
}

export function StageBadge({ stage, tone = "light" }: { readonly stage: StoreItem["stage"]; readonly tone?: StoreTone }) {
  return <span className={`${storeEyebrow} ${storeInk[tone].accent}`}>{TOOL_STAGES[stage]}</span>;
}

/** The two lines this store is built around. */
export function BuySkip({ verdict, size = "card", tone = "light" }: { readonly verdict: Verdict; readonly size?: "card" | "page" | "tight"; readonly tone?: StoreTone }) {
  const text = size === "page" ? "text-[16px]" : size === "tight" ? "text-[14px]" : "text-[15px]";
  const ink = storeInk[tone];
  return (
    <ul className={`${size === "tight" ? "space-y-1.5" : "space-y-2"} leading-snug ${ink.strong} ${text}`}>
      <li className="flex gap-2.5">
        <Check aria-hidden="true" className={`mt-[3px] h-4 w-4 shrink-0 ${ink.good}`} />
        <span><b className={`font-semibold ${ink.head}`}>Buy it if</b> {lower(verdict.buy)}</span>
      </li>
      <li className="flex gap-2.5">
        <Minus aria-hidden="true" className={`mt-[3px] h-4 w-4 shrink-0 ${ink.skip}`} />
        <span><b className={`font-semibold ${ink.head}`}>Skip it if</b> {lower(verdict.skip)}</span>
      </li>
    </ul>
  );
}
/** "You work on rooftops." reads on after "Buy it if" as "you work on rooftops." "I" and initials keep their capital. */
export const lower = (s: string) => (/^(I|[A-Z]{2,})\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** What a card needs. The shelf is a client component, so it gets this and not the whole entry. */
export type StoreCard = { readonly name: string; readonly verdict: Verdict; readonly tier: PriceTier | null; /** "Cheap is fine" or "Spend here", for a tool that is in the whole bag. */ readonly call: SpendCall | null; /** What the catalog's search looks through: maker, model, kind, shelf, what it is for and its specs. */ readonly words: string } & Pick<StoreItem, "slug" | "maker" | "model" | "kind" | "category" | "stage" | "training" | "commercial" | "bestFor" | "buy" | "photo">;
/** (No "New" tag: the owner's brief, 2026-12-26, called it meaningless. A tool is here because it earns its place, not because it is recent.) */
export const toCard = ({ slug, name, maker, model, kind, category, stage, training, commercial, bestFor, teaches, specs, buy, photo }: StoreItem): StoreCard => ({
  name: toolName({ name, maker, model }),
  verdict: VERDICTS[slug],
  tier: tierOf(slug),
  call: callOf(slug),
  words: [maker, model, kind, TOOL_CATEGORIES.find((c) => c.id === category)?.label ?? "", bestFor, teaches, ...specs.flat()].join(" ").toLowerCase(),
  slug, maker, model, kind, category, stage, training, commercial, bestFor, buy,
  ...(photo ? { photo } : {}),
});

export const toCards = (items: readonly StoreItem[]): readonly StoreCard[] => items.map(toCard);

// ------------------------------------------------------------------ the store's card (owner's brief, 2026-12-26)
/**
 * The small picture at the start of a row in a list (a shelf, a pocket of the bag). A row stays as short as it was:
 * the picture is no taller than the row's two lines. A list shows it once any of its tools has a photo (`hold`), so
 * the names stay in one line down the page; a tool with no picture keeps the space empty.
 */
export function RowPhoto({ item, hold = false, art }: { readonly item: Pick<StoreCard, "slug" | "photo">; /** Keep the space when this tool has no photo yet. */ readonly hold?: boolean; /** The tool's shelf: with no photo, its illustration shows. */ readonly art?: ToolCategory }) {
  const picture = pictureOf(item);
  if (!picture && art) {
    return (
      <span aria-hidden="true" data-row-photo="art" className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-md bg-[#121110]">
        <Image src={toolArtSrc(item.slug, art)} alt="" fill sizes="48px" loading="lazy" className="object-cover" />
      </span>
    );
  }
  const video = picture ? undefined : TOOL_VIDEOS[item.slug];
  if (!picture && !video && !hold) return null;
  return (
    <span aria-hidden="true" data-row-photo={picture ? "yes" : video ? "video" : "none"} className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-md ${picture || video ? "block bg-[#efe8da]" : "hidden sm:block"}`}>
      {picture?.own ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      ) : picture ? (
        <Image src={picture.src} alt="" fill sizes="48px" loading="lazy" className="object-contain p-[8%]" />
      ) : video ? (
        // eslint-disable-next-line @next/next/no-img-element -- YouTube's own frame of the maker's video
        <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" style={videoCrop(video.crop)} className="absolute max-w-none" />
      ) : null}
    </span>
  );
}

const BADGE_LOOK: Readonly<Record<ToolBadge, string>> = {
  "Start here": "bg-[#c2a05a] text-[#14120e]",
  "In Start Here": "border border-[#c2a05a]/60 text-[#e8d9ac]",
  "Pro upgrade": "border border-[rgba(230,227,220,0.3)] text-[#f3ebdd]",
  "Shop supplies": "border border-[rgba(230,227,220,0.3)] text-[#c9bfae]",
  "Do not buy yet": "border border-amber-400/60 text-amber-200",
};
/** The one badge a card wears, for a dark ground. */
export function BadgePill({ badge, className = "" }: { readonly badge: ToolBadge; readonly className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-5 ${BADGE_LOOK[badge]} ${className}`}>{badge}</span>;
}

/** "$" with the rest of the scale dimmed beside it, and the words for someone who can't see it. */
export function TierMark({ tier, tone = "dark" }: { readonly tier: PriceTier; readonly tone?: StoreTone }) {
  return (
    <span className="font-semibold tabular-nums tracking-wide">
      <span aria-hidden="true" className={storeInk[tone].accent}>{TIERS[tier].mark}</span>
      <span aria-hidden="true" className={tone === "dark" ? "text-[#5c5547]" : "text-stone-300"}>{"$".repeat(3 - tier)}</span>
      <span className="sr-only">Price tier {tier} of 3: {TIERS[tier].words}.</span>
    </span>
  );
}

/** "Cheap is fine" or "Spend here": the store's one piece of money advice, in two colors so it reads at a glance. */
export function CallMark({ call, tone = "dark" }: { readonly call: SpendCall; readonly tone?: StoreTone }) {
  const look = tone === "dark" ? (call === "spend" ? "text-[#e8d9ac]" : "text-emerald-300") : call === "spend" ? "text-[#77591B]" : "text-emerald-800";
  return <span className={`whitespace-nowrap font-semibold ${look}`}>{SPEND_WORDS[call]}</span>;
}

/** A tool on a guide or beside another tool: the picture (ours, marked, when there is no photo), the reason (the guide's own, or buy and skip), one button. */
export function ProductCard({ item, place, note, heading }: { readonly item: StoreCard; readonly place: StorePlace; readonly note?: ReactNode; readonly heading?: "h2" | "h3" }) {
  const link = item.buy[0];
  const short = makerBuying(item.maker).short;
  const picture = pictureOf(item);
  const Heading = heading ?? "h3";
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#c9a34e]/35 bg-[linear-gradient(180deg,#191711_0%,#0e0d0a_100%)]">
      <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className={`relative block aspect-[4/3] ${picture ? "bg-white" : "bg-[#121110]"}`}>
        {picture?.own ? (
          // eslint-disable-next-line @next/next/no-img-element -- our own photo, already a small square
          <img src={picture.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain p-1" />
        ) : (
          <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw" className={picture ? "object-contain p-2" : "object-cover"} />
        )}
        {picture ? null : <span className="absolute bottom-0 left-0 rounded-tr-md bg-[rgba(9,8,6,0.82)] px-1.5 py-0.5 text-[10px] text-[#cfc5ae]">Illustration</span>}
      </Link>
      <div className="flex flex-1 flex-col p-3.5">
        <Heading className="text-[15.5px] font-bold leading-snug text-[#fbf7ec]">
          <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#f1d58b] ${storeRing.dark}`}>{item.name}</Link>
        </Heading>
        <p className="text-[13px] leading-snug text-[#cfc5ae]">{item.kind}{item.tier ? <> · <TierMark tier={item.tier} /></> : null}</p>
        <div className="mt-2.5 border-t border-[#c9a34e]/20 pt-2.5">
          {note ? <p className="text-[14.5px] leading-snug text-[#eee8da]">{note}</p> : <BuySkip verdict={item.verdict} size="tight" tone="dark" />}
        </div>
        {short ? <p className="mt-2 text-[12.5px] leading-snug text-[#a89f8a]">{short}</p> : null}
        <div className="mt-auto pt-3">
          <BuyButton link={link} slug={item.slug} name={item.name} place={place} tone="dark" look="plain" className="w-full" />
        </div>
        {link.relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-[#d9d2c2]">Paid placement</p> : null}
      </div>
    </article>
  );
}
