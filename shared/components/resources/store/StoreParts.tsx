import Image from "next/image";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { toolPath } from "@/shared/lib/store/paths";
import { makerBuying } from "@/shared/lib/store/makers";
import { TOOL_PHOTOS, toolPhotoSrc } from "@/shared/lib/store/photos";
import type { StoreMoney } from "@/shared/lib/store/links";
import { type StoreItem, TOOL_STAGES, toolName } from "@/shared/lib/store/types";
import type { StorePlace } from "@/shared/lib/store/analytics";
import { type Verdict, VERDICTS } from "@/shared/lib/store/verdicts";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { BAND } from "@/shared/lib/site/bands";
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
export function StoreBand({ kind, width = "wide", className = "", children }: { readonly kind: keyof typeof BAND_ROOM; readonly width?: keyof typeof BAND_WIDTH; readonly className?: string; readonly children: ReactNode }) {
  return (
    <div className={`${BAND[kind]} ${BAND_ROOM[kind]} px-4 sm:px-8 ${className}`}>
      <div className={`mx-auto ${BAND_WIDTH[width]}`}>{children}</div>
    </div>
  );
}

/**
 * What we earn, said plainly beside the links and never tucked away. The words follow the links on the page: with no
 * earning link there is nothing to claim, and claiming an Amazon membership we don't have would be false.
 */
export function StoreDisclosure({ money, tone = "light", className = "" }: { readonly money: StoreMoney; readonly tone?: StoreTone; readonly className?: string }) {
  const earns = money.amazon || money.otherShops;
  const ink = storeInk[tone];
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
 * The real photo, on white the way the makers shoot them. Nothing at all when we have no photo we may use. On the dark
 * first screen the plate gets a thin gold edge and sits in the band's warm light.
 */
export function ToolPicture({ item, sizes, tone = "light", className = "", lead = false }: { readonly item: Pick<StoreItem, "slug" | "maker" | "model" | "name">; readonly sizes: string; readonly tone?: StoreTone; readonly className?: string; readonly lead?: boolean }) {
  if (!TOOL_PHOTOS[item.slug]) return null;
  return (
    <div className={`rounded-xl border bg-white ${tone === "dark" ? "border-[#c2a05a]/45 shadow-[0_30px_70px_-34px_rgba(194,160,90,0.55)]" : "border-[#e4d9c4]"} ${className}`}>
      <div className="relative h-full w-full">
        <Image src={toolPhotoSrc(item.slug)} alt={toolName(item)} fill sizes={sizes} preload={lead} className="object-contain" />
      </div>
    </div>
  );
}

export function StageBadge({ stage, tone = "light" }: { readonly stage: StoreItem["stage"]; readonly tone?: StoreTone }) {
  return <span className={`${storeEyebrow} ${storeInk[tone].accent}`}>{TOOL_STAGES[stage]}</span>;
}

/** The two lines this store is built around. */
export function BuySkip({ verdict, size = "card", tone = "light" }: { readonly verdict: Verdict; readonly size?: "card" | "page"; readonly tone?: StoreTone }) {
  const text = size === "page" ? "text-[16px]" : "text-[15px]";
  const ink = storeInk[tone];
  return (
    <ul className={`space-y-2 leading-snug ${ink.strong} ${text}`}>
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
const lower = (s: string) => (/^(I|[A-Z]{2,})\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** What a card needs. The shelf is a client component, so it gets this and not the whole entry. */
export type StoreCard = { readonly name: string; readonly isNew: boolean; readonly verdict: Verdict } & Pick<StoreItem, "slug" | "maker" | "model" | "kind" | "category" | "stage" | "training" | "commercial" | "bestFor" | "buy">;
/** A tool is "New" for six weeks after it went on the shelf. */
const NEW_FOR_MS = 42 * 24 * 60 * 60 * 1000;
export const toCard = ({ slug, name, maker, model, kind, category, stage, training, commercial, bestFor, buy, added }: StoreItem, now: number): StoreCard => ({
  name: toolName({ name, maker, model }),
  isNew: Boolean(added) && now - Date.parse(`${added}T12:00:00Z`) < NEW_FOR_MS,
  verdict: VERDICTS[slug],
  slug, maker, model, kind, category, stage, training, commercial, bestFor, buy,
});

/** Every card for a page, stamped with today so "New" is worked out once on the server. */
export function toCards(items: readonly StoreItem[]): readonly StoreCard[] {
  const now = Date.now();
  return items.map((item) => toCard(item, now));
}

/**
 * The top of a card. What the tool IS comes first and large, because a new tech knows "clamp meter" long before
 * "CL320KIT"; the maker and model sit above it, small. A book leads with its title.
 */
export function ToolPlate({ item, heading: H = "h3" }: { readonly item: StoreCard; readonly heading?: "h2" | "h3" }) {
  const book = item.category === "books";
  return (
    <div className="min-w-0">
      <p className={`${storeEyebrow} text-stone-600`}>{book ? item.maker : item.name}{item.isNew ? <span className="ml-2 text-[#77591B]">New</span> : null}</p>
      <H className="mt-1.5 text-[19px] font-semibold leading-[1.2] tracking-tight text-[#14120e]">
        <Link href={toolPath(item.slug)} aria-label={`${item.name}, ${item.kind}`} className={`rounded-sm hover:text-[#77591B] ${storeRing.light}`}>{book ? item.model : item.kind}</Link>
      </H>
      {book ? <p className="mt-1 text-[14.5px] leading-snug text-stone-700">{item.kind}</p> : null}
    </div>
  );
}

/** A tool on a guide or beside another tool, on a cream band: the plate, the reason (the guide's own, or buy and skip), one filled button. */
export function ProductCard({ item, place, note, heading }: { readonly item: StoreCard; readonly place: StorePlace; readonly note?: ReactNode; readonly heading?: "h2" | "h3" }) {
  const link = item.buy[0];
  const short = makerBuying(item.maker).short;
  return (
    <article className={`flex h-full flex-col p-5 ${storeCard.light}`}>
      {TOOL_PHOTOS[item.slug] ? (
        <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className="mb-4 block">
          <ToolPicture item={item} sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw" className="aspect-[6/4] p-3" />
        </Link>
      ) : null}
      <ToolPlate item={item} heading={heading} />
      <div className="mt-3.5 border-t border-[#e4d9c4] pt-3.5">
        {note ? <p className="text-[15px] leading-snug text-stone-800">{note}</p> : <BuySkip verdict={item.verdict} />}
      </div>
      {short ? <p className="mt-2.5 text-[13px] leading-snug text-stone-600">{short}</p> : null}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <BuyButton link={link} slug={item.slug} name={item.name} place={place} />
        <Link href={toolPath(item.slug)} className={`${storeButton} ${storeOutline.light} shrink-0 ${storeRing.light}`}>
          Details<span className="sr-only">: {item.name}</span>
        </Link>
      </div>
      {link.relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-stone-600">Paid placement</p> : null}
    </article>
  );
}
