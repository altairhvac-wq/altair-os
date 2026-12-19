"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { FreeLength, TrialButtonLabel } from "@/shared/components/marketing/FoundingOfferContext";
import { trackEngagement } from "@/shared/lib/analytics/client";
import {
  CALLS,
  callHourCost,
  clampField,
  costOfCall,
  dailyCall,
  DEFAULT_TARGET,
  judgePrice,
  MAX_PRICE,
  priceBookCsv,
  sanitizePrice,
  sanitizeShop,
  sanitizeTarget,
  scorecard,
  type ServiceCall,
  SHOP_DEFAULTS,
  SHOP_LIMITS,
  type ShopField,
  type ShopNumbers,
  TARGET_OPTIONS,
} from "@/shared/lib/resources/price-the-call";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";

/**
 * The owners' pricing game: set up the shop, see the true cost of an hour on
 * a call, price five calls, get a scorecard. Everything stays in this
 * browser (localStorage); nothing is sent but the anonymous step counts.
 */

type Screen = "start" | "setup" | "rate" | "call" | "score";
type State = {
  screen: Screen;
  q: number;
  shop: ShopNumbers;
  target: number;
  call: number;
  phase: "price" | "result";
  /** Playing the daily call instead of the five. */
  daily: boolean;
  prices: Record<string, number>;
};

const STORAGE_KEY = "altair_price_the_call_v1";
const INITIAL: State = { screen: "start", q: 0, shop: SHOP_DEFAULTS, target: DEFAULT_TARGET, call: 0, phase: "price", daily: false, prices: {} };
const SCREENS: readonly Screen[] = ["start", "setup", "rate", "call", "score"];

const QUESTIONS: readonly { key: ShopField; title: string; lead: string; chips: readonly number[]; hint?: string; label: string }[] = [
  { key: "techs", label: "Techs", title: "How many techs run calls?", lead: "Count everyone on a truck, you too if you still run calls.", chips: [1, 2, 3, 4, 5, 6, 8, 10] },
  { key: "wage", label: "Average wage", title: "What's the average tech wage?", lead: "Per hour, before taxes. A rough average is fine.", chips: [22, 25, 28, 32, 36, 40] },
  {
    key: "callHoursPerDay",
    label: "Hours on calls a day",
    title: "Of an 8-hour day, how many hours are on calls?",
    lead: "Driving to calls and working them. Not shop time, meetings, or waiting for the next call.",
    chips: [4, 4.5, 5, 5.5, 6, 6.5, 7],
    hint: "Most owners guess high. If you're not sure, pick one lower than your first guess.",
  },
  {
    key: "shopCostsPerMonth",
    label: "Shop costs a month",
    title: "What does the shop cost a month?",
    lead: "Trucks, fuel, insurance, rent, phones, office help, software, ads. Everything except tech wages and your pay.",
    chips: [5000, 9000, 15000, 25000, 40000],
  },
  {
    key: "ownerPayPerMonth",
    label: "Your pay a month",
    title: "What do you pay yourself a month?",
    lead: "If you don't pay yourself yet, put what you should be paid. Your time costs money too.",
    chips: [0, 4000, 6000, 8000, 10000],
  },
];

const BAR_COLORS = { techPay: "#c2a05a", burden: "#8f7a45", shop: "#6f8fa8", owner: "#9a6fa0" } as const;

function money(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? "−" : ""}$${Math.abs(r).toLocaleString("en-US")}`;
}
function fieldText(key: ShopField, v: number): string {
  if (key === "techs") return String(v);
  if (key === "callHoursPerDay") return `${v} hrs`;
  return money(v);
}
function mins(h: number): string {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
}
const pct = (f: number) => `${Math.round(f * 100)}%`;

function restore(raw: string | null): State | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<State>;
    const prices: Record<string, number> = {};
    for (const [id, p] of Object.entries(s.prices ?? {})) {
      const v = sanitizePrice(p);
      if (v !== null && /^[a-z-]{1,40}$/.test(id)) prices[id] = v;
    }
    const screen = SCREENS.includes(s.screen as Screen) ? (s.screen as Screen) : "start";
    return {
      screen,
      q: Math.min(QUESTIONS.length - 1, Math.max(0, Math.round(Number(s.q) || 0))),
      shop: sanitizeShop(s.shop),
      target: sanitizeTarget(s.target),
      call: Math.min(CALLS.length - 1, Math.max(0, Math.round(Number(s.call) || 0))),
      phase: s.phase === "result" ? "result" : "price",
      daily: s.daily === true,
      prices,
    };
  } catch {
    return null;
  }
}

function Stars({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`tracking-[2px] text-[#e2bf72] ${className}`} aria-label={`${n} of 3 stars`} role="img">
      {"★".repeat(n)}
      <span className="text-[#4a4638]">{"★".repeat(3 - n)}</span>
    </span>
  );
}

function Dots({ at, of }: { at: number; of: number }) {
  return (
    <span className="flex gap-1.5" aria-hidden="true">
      {Array.from({ length: of }, (_, k) => (
        <span key={k} className={`h-1.5 w-5 rounded-full ${k <= at ? "bg-[#c2a05a]" : "bg-white/12"}`} />
      ))}
    </span>
  );
}

const goBtn =
  "inline-flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[#c2a05a] px-5 text-[17px] font-semibold text-[#14120e] transition-colors hover:bg-[#d4b26a] disabled:cursor-default disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12150f]";
const linkBtn = "min-h-11 py-2.5 text-left font-medium text-[#e2bf72] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72] rounded";
const chipBtn = (on: boolean) =>
  `min-h-11 min-w-14 rounded-lg border px-3.5 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72] ${
    on ? "border-[#c2a05a] bg-[#2c2716] text-[#e2bf72]" : "border-white/12 bg-white/[0.04] text-[#fff9ea] hover:border-white/25"
  }`;

function Ticket({ call, label }: { call: ServiceCall; label: string }) {
  return (
    <div className="rounded-2xl bg-[#f4eddc] p-4 text-[#1d1a14] sm:p-5">
      <p className="text-[13px] text-[#6b6252]">{label}</p>
      <p className="mt-1.5 font-[family-name:var(--font-altair-display)] text-[21px] leading-snug">“{call.quote}”</p>
      <p className="mt-1 text-[13px] text-[#6b6252]">{call.who}</p>
      <p className="mt-3 text-[15px]">
        <strong>Found:</strong> {call.found}
      </p>
      <ul className="mt-3 grid gap-1 border-t border-dashed border-[#b9ae95] pt-3 text-[15px]">
        {call.time.map((t) => (
          <li key={t.label} className="flex gap-3">
            {t.label}
            <span className="ml-auto text-[#4c4536]">{mins(t.hours)}</span>
          </li>
        ))}
        <li className="flex gap-3">
          {call.part ? `${call.part.name}, your cost` : "No parts"}
          <span className="ml-auto text-[#4c4536]">{call.part ? money(call.part.cost) : "—"}</span>
        </li>
      </ul>
    </div>
  );
}

export function PriceTheCallGame() {
  const [s, setS] = useState<State>(INITIAL);
  const [loaded, setLoaded] = useState(false);
  const [flash, setFlash] = useState("");
  const [today, setToday] = useState<ServiceCall | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // Restore this browser's shop and prices, and pick the day's call, after hydration.
  useEffect(() => {
    const id = window.setTimeout(() => {
      let saved: State | null = null;
      try {
        saved = restore(window.localStorage.getItem(STORAGE_KEY));
      } catch {
        /* storage blocked: start fresh */
      }
      if (saved) setS(saved);
      setToday(dailyCall(new Date()));
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      /* storage full or blocked: the game still works */
    }
  }, [s, loaded]);

  // Each new screen starts at the top of the game on a phone.
  const screenKey = `${s.screen}-${s.q}-${s.call}-${s.phase}-${s.daily}`;
  useEffect(() => {
    if (!moved.current) return;
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [screenKey]);

  const update = (next: Partial<State>) => {
    moved.current = true;
    setFlash("");
    setS((prev) => ({ ...prev, ...next }));
  };

  const rate = callHourCost(s.shop);
  const playing = s.daily && today ? today : CALLS[s.call]!;
  const started = s.screen !== "start" && s.screen !== "setup";

  function lockPrice() {
    const p = sanitizePrice(s.prices[playing.id]);
    if (p === null) return;
    trackEngagement("calculator_used", s.daily ? "ptc-daily" : `ptc-call-${s.call + 1}`);
    update({ phase: "result" });
  }

  function nextCall() {
    if (s.daily) {
      update({ screen: "score", daily: false, phase: "price" });
    } else if (s.call < CALLS.length - 1) {
      update({ call: s.call + 1, phase: "price" });
    } else {
      trackEngagement("calculator_used", "ptc-finished");
      update({ screen: "score", phase: "price" });
    }
  }

  function setPrice(value: number | null) {
    setS((prev) => {
      const prices = { ...prev.prices };
      if (value === null) delete prices[playing.id];
      else prices[playing.id] = value;
      return { ...prev, prices };
    });
  }

  const card = scorecard(CALLS, s.shop, s.prices, s.target);
  const shareText = `My shop's true cost is ${money(rate.total)} for every hour a tech is on a call. I priced ${card.hitTarget} of ${CALLS.length} calls to hit my target. Can you?`;

  async function share() {
    trackEngagement("calculator_used", "ptc-share", { repeat: true });
    const url = `${window.location.origin}${PRICE_THE_CALL_PATH}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Price the Call", text: shareText, url });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${url}`);
      setFlash("Copied. Paste it anywhere.");
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") setFlash(`${shareText} ${url}`);
    }
  }

  function downloadCsv() {
    trackEngagement("calculator_used", "ptc-csv", { repeat: true });
    const blob = new Blob([priceBookCsv(CALLS, s.shop, s.prices)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "price-the-call-prices.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFlash("Saved. In Altair Operating System, open Price Book, then Import, and choose this file.");
  }

  let body: ReactNode;
  if (s.screen === "start") {
    const back = loaded && Object.keys(s.prices).length > 0;
    body = (
      <>
        <div className="flex justify-between text-sm text-[#9a8f7b]">
          <span>Owners&apos; edition</span>
          <span>{CALLS.length} calls</span>
        </div>
        <h2 className="mt-3 font-[family-name:var(--font-altair-display)] text-[2rem] leading-[1.08] text-[#fff9ea] sm:text-[2.6rem]">Are you charging enough?</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-[#c9bfae]">
          Tell us about your shop in about a minute. Then price five real calls, a capacitor in July to a 2 AM no-heat, and see what each one really made you.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm text-[#c9bfae]">
          {["About 3 minutes", "Free", "No account", "Works on your phone"].map((t) => (
            <li key={t} className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-5" aria-hidden="true">
          <div className="rounded-2xl bg-[#f4eddc] p-4 text-[#1d1a14]">
            <p className="text-[13px] text-[#6b6252]">Call 1 · {CALLS[0]!.when}</p>
            <p className="mt-1.5 font-[family-name:var(--font-altair-display)] text-[20px] leading-snug">“The outside unit is humming but the fan isn&apos;t spinning…”</p>
            <ul className="mt-3 grid gap-1 border-t border-dashed border-[#b9ae95] pt-3 text-[15px]">
              <li className="flex">Drive there<span className="ml-auto">30 min</span></li>
              <li className="flex">On site<span className="ml-auto">25 min</span></li>
              <li className="flex">Capacitor, your cost<span className="ml-auto">$14</span></li>
              <li className="flex font-semibold">What would you charge?<span className="ml-auto">?</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-auto grid gap-1 pt-5">
          <button
            type="button"
            className={goBtn}
            onClick={() => {
              trackEngagement("calculator_used", "ptc-setup-start");
              update({ screen: "setup", q: 0 });
            }}
          >
            {back ? "Check my shop numbers" : "Set up my shop · 60 seconds"}
          </button>
          {back ? (
            <button type="button" className={linkBtn} onClick={() => update({ screen: "score" })}>
              See my last scorecard
            </button>
          ) : null}
        </div>
      </>
    );
  } else if (s.screen === "setup") {
    const Q = QUESTIONS[s.q]!;
    const v = s.shop[Q.key];
    const lim = SHOP_LIMITS[Q.key];
    const set = (value: unknown) => update({ shop: { ...s.shop, [Q.key]: clampField(Q.key, value) } });
    body = (
      <>
        <div className="flex items-center justify-between gap-3 text-sm text-[#9a8f7b]">
          <span>
            Your shop · {s.q + 1} of {QUESTIONS.length}
          </span>
          <Dots at={s.q} of={QUESTIONS.length} />
        </div>
        <h2 className="mt-3 font-[family-name:var(--font-altair-display)] text-[1.9rem] leading-[1.1] text-[#fff9ea] sm:text-[2.3rem]">{Q.title}</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-[#c9bfae]">{Q.lead}</p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" aria-label="Less" className="size-14 shrink-0 rounded-full border border-white/12 bg-white/[0.04] text-2xl text-[#fff9ea]" onClick={() => set(v - lim.step)}>
            −
          </button>
          <label className="sr-only" htmlFor="ptc-field">
            {Q.title}
          </label>
          <input
            key={`${Q.key}-${v}`}
            id="ptc-field"
            inputMode={Q.key === "callHoursPerDay" ? "decimal" : "numeric"}
            autoComplete="off"
            className="w-full max-w-[13rem] bg-transparent text-center font-[family-name:var(--font-altair-display)] text-[3.2rem] leading-none text-[#fff9ea] outline-none focus:underline focus:decoration-[#c2a05a] focus:decoration-2 focus:underline-offset-8"
            defaultValue={fieldText(Q.key, v)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => {
              const n = Number(e.currentTarget.value.replace(/[^0-9.]/g, ""));
              if (e.currentTarget.value.trim() !== "" && Number.isFinite(n)) set(n);
              else e.currentTarget.value = fieldText(Q.key, v);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          <button type="button" aria-label="More" className="size-14 shrink-0 rounded-full border border-white/12 bg-white/[0.04] text-2xl text-[#fff9ea]" onClick={() => set(v + lim.step)}>
            +
          </button>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {Q.chips.map((c) => (
            <button key={c} type="button" className={chipBtn(c === v)} aria-pressed={c === v} onClick={() => set(c)}>
              {fieldText(Q.key, c)}
            </button>
          ))}
        </div>
        {Q.hint ? <p className="mx-auto mt-3 max-w-md text-center text-sm text-[#9a8f7b]">{Q.hint}</p> : null}
        <div className="mt-auto grid gap-1 pt-6">
          <button
            type="button"
            className={goBtn}
            onClick={() => {
              if (s.q < QUESTIONS.length - 1) update({ q: s.q + 1 });
              else {
                trackEngagement("calculator_used", "ptc-setup-done");
                update({ screen: "rate" });
              }
            }}
          >
            {s.q < QUESTIONS.length - 1 ? "Next" : "Show my number"}
          </button>
          {s.q > 0 ? (
            <button type="button" className={linkBtn} onClick={() => update({ q: s.q - 1 })}>
              Back
            </button>
          ) : null}
        </div>
      </>
    );
  } else if (s.screen === "rate") {
    body = (
      <>
        <div className="flex items-center justify-between gap-3 text-sm text-[#9a8f7b]">
          <span>Your shop&apos;s number</span>
          <Dots at={QUESTIONS.length - 1} of={QUESTIONS.length} />
        </div>
        <p className="mt-4 text-[16px] text-[#c9bfae]">Every hour a tech spends on a call costs you</p>
        <p className="font-[family-name:var(--font-altair-display)] text-[4.5rem] leading-none text-[#e2bf72] sm:text-[5.5rem]">{money(rate.total)}</p>
        <p className="mt-2 text-[16px] leading-relaxed text-[#c9bfae]">
          before a single part. That&apos;s your break-even: anything you charge below it, for each hour on the call, comes out of your pocket.
        </p>
        <div className="mt-4 flex h-3.5 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
          {rate.parts.map((p) => (
            <span key={p.key} style={{ width: `${(p.perHour / rate.total) * 100}%`, background: BAR_COLORS[p.key] }} />
          ))}
        </div>
        <ul className="mt-3 grid gap-1.5 text-[15px] text-[#fff9ea]">
          {rate.parts.map((p) => (
            <li key={p.key} className="flex items-center gap-2.5">
              <span className="size-3 shrink-0 rounded-[3px]" style={{ background: BAR_COLORS[p.key] }} />
              {p.label}
              <span className="ml-auto text-[#c9bfae]">{money(p.perHour)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-xl bg-white/[0.05] px-4 py-3 text-[15px] text-[#c9bfae]">
          Your techs are paid for 8 hours and on calls for {s.shop.callHoursPerDay}. So every call hour carries{" "}
          <strong className="text-[#fff9ea]">{rate.paidHoursPerCallHour.toFixed(2)} paid hours</strong>.
        </p>
        <h3 className="mt-5 text-lg font-semibold text-[#fff9ea]">What profit are you aiming for?</h3>
        <p className="mt-1 text-[15px] text-[#c9bfae]">After every cost, including your pay. You can change it any time.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {TARGET_OPTIONS.map((t) => (
            <button key={t} type="button" className={chipBtn(Math.abs(t - s.target) < 1e-6)} aria-pressed={Math.abs(t - s.target) < 1e-6} onClick={() => update({ target: t })}>
              {pct(t)}
            </button>
          ))}
        </div>
        <div className="mt-auto grid gap-1 pt-6">
          <button type="button" className={goBtn} onClick={() => update({ screen: "call", call: 0, phase: "price", daily: false })}>
            Price your first call
          </button>
          <button type="button" className={linkBtn} onClick={() => update({ screen: "setup", q: 0 })}>
            Change my shop numbers
          </button>
        </div>
      </>
    );
  } else if (s.screen === "call") {
    const price = s.prices[playing.id];
    const label = s.daily ? `Today's call · ${playing.when}` : `Call ${s.call + 1} of ${CALLS.length} · ${playing.when}`;
    const head = (
      <div className="flex items-center justify-between gap-3 text-sm text-[#9a8f7b]">
        <span>{playing.name}</span>
        {s.daily ? <span>Today&apos;s call</span> : <Dots at={s.call} of={CALLS.length} />}
      </div>
    );
    if (s.phase === "price" || !price) {
      body = (
        <>
          {head}
          <div className="mt-3">
            <Ticket call={playing} label={label} />
          </div>
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              lockPrice();
            }}
          >
            <label htmlFor="ptc-price" className="text-[15px] font-medium text-[#fff9ea]">
              What would you charge for this call?
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3 py-2 focus-within:border-[#c2a05a]">
              <span className="font-[family-name:var(--font-altair-display)] text-3xl text-[#9a8f7b]">$</span>
              <input
                id="ptc-price"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Your price"
                className="w-full bg-transparent font-[family-name:var(--font-altair-display)] text-[2.4rem] leading-tight text-[#fff9ea] outline-none placeholder:text-[#5f5a4c]"
                value={price ?? ""}
                onChange={(e) => {
                  const digits = e.currentTarget.value.replace(/[^0-9]/g, "");
                  setPrice(digits ? Math.min(MAX_PRICE, Number(digits)) : null);
                }}
              />
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {[-25, -5, 5, 25].map((d) => (
                <button key={d} type="button" className="min-h-11 rounded-lg border border-white/12 bg-white/[0.04] text-[#fff9ea]" onClick={() => setPrice(sanitizePrice((price ?? 0) + d))}>
                  {d > 0 ? `+${d}` : `−${-d}`}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-sm text-[#9a8f7b]">The whole ticket, the way you&apos;d quote it on the call. The card fee is counted for you.</p>
            <div className="mt-5">
              <button type="submit" className={goBtn} disabled={!price}>
                Lock in my price
              </button>
            </div>
          </form>
        </>
      );
    } else {
      const r = judgePrice(playing, s.shop, price, s.target)!;
      const { lines } = costOfCall(playing, s.shop);
      const firstForgot = lines.findIndex((l) => l.key === playing.forgot);
      const tone = {
        target: ["bg-[#16301f] text-[#cdf0da]", "Hit your target", `${pct(r.margin)} profit. Nicely priced.`],
        short: ["bg-[#2e2a17] text-[#f3e1b0]", "Making money", `${pct(r.margin)} profit. Short of your ${pct(s.target)}.`],
        even: ["bg-[#3a2a12] text-[#ffe2b5]", "Barely broke even", `${pct(r.margin)} profit. One callback and it's a loss.`],
        loss: ["bg-[#3a1a14] text-[#ffd9cf]", `Lost ${money(-r.profit)}`, "on this call, after every cost."],
      }[r.verdict];
      body = (
        <>
          {head}
          <div className={`mt-3 rounded-2xl p-4 ${tone[0]}`} role="status">
            <p className="font-[family-name:var(--font-altair-display)] text-[2.1rem] leading-[1.05]">{tone[1]}</p>
            <p className="mt-1 text-[15px]">{tone[2]}</p>
            <Stars n={r.stars} className="mt-1.5 block text-xl" />
          </div>
          <dl className="mt-3 grid gap-0.5 text-[15px] text-[#fff9ea]">
            <div className="flex gap-3 px-2.5 py-2 font-semibold">
              <dt>Your price</dt>
              <dd className="ml-auto tabular-nums">{money(r.price)}</dd>
            </div>
            <div className="flex gap-3 px-2.5 py-2">
              <dt>Card fee (3%)</dt>
              <dd className="ml-auto tabular-nums">−{money(r.cardFee)}</dd>
            </div>
            {lines.map((l, i) => {
              const forgot = l.key === playing.forgot;
              return (
                <div key={`${l.key}-${i}`} className={`flex gap-3 rounded-lg px-2.5 py-2 ${forgot ? "bg-[#2c2716] text-[#e2bf72]" : ""}`}>
                  <dt>
                    {l.label}
                    {l.hours !== undefined && l.key !== "callback" && l.key !== "overtime" ? ` · ${mins(l.hours)}` : ""}
                    {forgot && i === firstForgot ? <span className="block text-[13px] text-[#c9bfae]">Most owners forget this one</span> : null}
                  </dt>
                  <dd className="ml-auto whitespace-nowrap tabular-nums">−{money(l.amount)}</dd>
                </div>
              );
            })}
            <div className="mt-1 flex gap-3 border-t border-white/12 px-2.5 py-2 font-semibold">
              <dt>{r.profit < 0 ? "Lost" : "Made"}</dt>
              <dd className={`ml-auto tabular-nums ${r.profit < 0 ? "text-[#f08a76]" : "text-[#7fd1a5]"}`}>{money(r.profit)}</dd>
            </div>
          </dl>
          <p className="mt-3 rounded-xl bg-white/[0.05] px-4 py-3 text-[15px] leading-relaxed text-[#c9bfae]">{playing.tip}</p>
          <p className="mt-3 text-[17px] text-[#fff9ea]">
            If each of your {s.shop.techs} tech{s.shop.techs > 1 ? "s" : ""} ran this call once a week:{" "}
            <strong className={`text-xl ${r.perYear < 0 ? "text-[#f08a76]" : "text-[#7fd1a5]"}`}>{money(r.perYear)}</strong> a year.
          </p>
          {r.targetPrice !== null ? (
            <p className="mt-1 text-[15px] text-[#9a8f7b]">
              The price that hits your {pct(s.target)}: <strong className="text-[#fff9ea]">{money(r.targetPrice)}</strong>
            </p>
          ) : null}
          <div className="mt-auto grid gap-1 pt-5">
            <button type="button" className={goBtn} onClick={nextCall}>
              {s.daily ? "Back to my scorecard" : s.call < CALLS.length - 1 ? "Next call" : "See my scorecard"}
            </button>
            <button type="button" className={linkBtn} onClick={() => update({ phase: "price" })}>
              Try a different price
            </button>
          </div>
        </>
      );
    }
  } else {
    const done = card.results.filter((x) => x.result).length;
    body = (
      <>
        <div className="flex items-center justify-between gap-3 text-sm text-[#9a8f7b]">
          <span>Your scorecard</span>
          <Stars n={Math.round(card.stars / CALLS.length)} />
        </div>
        <h2 className="mt-3 font-[family-name:var(--font-altair-display)] text-[2rem] leading-[1.08] text-[#fff9ea] sm:text-[2.5rem]">
          {card.hitTarget} of {CALLS.length} calls hit your target
        </h2>
        <ul className="mt-3 grid gap-0.5 text-[15px] text-[#fff9ea]">
          {card.results.map(({ call, result }, i) => (
            <li key={call.id}>
              <button
                type="button"
                className="flex min-h-11 w-full flex-wrap items-center gap-x-3 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72]"
                onClick={() => update({ screen: "call", call: i, daily: false, phase: result ? "result" : "price" })}
              >
                {call.name}
                <span className="ml-auto flex items-center gap-2 tabular-nums">
                  {result ? (
                    <>
                      {money(result.price)} · <strong className={result.profit < 0 ? "text-[#f08a76]" : "text-[#7fd1a5]"}>{money(result.profit)}</strong>
                      <Stars n={result.stars} />
                    </>
                  ) : (
                    <span className="text-[#9a8f7b]">Not priced yet</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-xl bg-white/[0.05] px-4 py-3 text-[15px] leading-relaxed text-[#c9bfae]">
          {card.shortPerYear > 0 ? (
            <>
              Priced like this, about <strong className="text-[#fff9ea]">{money(card.shortPerYear)} a year</strong> stays short of your {pct(s.target)} target, if each tech runs each of these calls once a week.
            </>
          ) : done === CALLS.length ? (
            "Every call hit your target. Your prices cover your real costs, your pay and your profit."
          ) : (
            "Price the rest of the calls to see your whole year."
          )}
        </p>
        <div className="mt-4 rounded-2xl border border-[#c2a05a] bg-[linear-gradient(160deg,#211d10,#14150f)] p-4">
          <p className="text-sm text-[#e2bf72]">Price the Call</p>
          <p className="mt-1 font-[family-name:var(--font-altair-display)] text-[1.6rem] leading-[1.15] text-[#fff9ea]">
            My true cost: {money(rate.total)} for every hour on a call. I priced {card.hitTarget} of {CALLS.length} calls right.
          </p>
          <p className="mt-1 text-sm text-[#9a8f7b]">Can you? altair-op.com/price-the-call</p>
        </div>
        <button type="button" onClick={share} className="mt-2.5 min-h-12 w-full rounded-xl border border-white/15 text-[#fff9ea] hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72]">
          Share my score
        </button>
        {today ? (
          <button
            type="button"
            onClick={() => update({ screen: "call", daily: true, phase: s.prices[today.id] ? "result" : "price" })}
            className="mt-2 min-h-12 w-full rounded-xl border border-white/15 text-[#fff9ea] hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72]"
          >
            Today&apos;s call: {today.name}
          </button>
        ) : null}
        <div className="mt-4 rounded-2xl bg-white/[0.05] p-4">
          <h3 className="text-lg font-semibold text-[#fff9ea]">Keep these prices</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#c9bfae]">
            In Altair Operating System, your prices live in a price book, so every tech quotes the same price for the same job, right from the phone. Start a trial, then
            import this file under Price Book. <FreeLength>14 days</FreeLength> free.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link href="/signup" data-cta="ptc-trial" className={goBtn}>
              <TrialButtonLabel>Start my free trial</TrialButtonLabel>
            </Link>
            <button type="button" onClick={downloadCsv} disabled={done === 0} className="min-h-[52px] rounded-xl border border-white/15 px-4 font-semibold text-[#fff9ea] hover:border-white/30 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2bf72]">
              Save my prices (CSV)
            </button>
          </div>
        </div>
        <p className="mt-2 min-h-5 break-words text-sm text-[#7fd1a5]" aria-live="polite">
          {flash}
        </p>
        <div className="mt-auto flex flex-wrap gap-x-6 pt-2">
          <button type="button" className={linkBtn} onClick={() => update({ prices: {}, screen: "call", call: 0, phase: "price", daily: false })}>
            Price them again
          </button>
          <button type="button" className={linkBtn} onClick={() => update({ screen: "setup", q: 0 })}>
            Change my shop numbers
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
      <div ref={top} className="flex min-h-[34rem] scroll-mt-20 flex-col rounded-[1.25rem] border border-white/10 bg-[#12150f] p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)] sm:p-6" aria-live="polite">
        {body}
      </div>
      <aside className="grid gap-4" aria-label="Your shop and the calls">
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-base font-semibold text-[#fff9ea]">Your shop</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px] text-[#c9bfae]">
            {QUESTIONS.map((q) => (
              <div key={q.key} className="contents">
                <dt>{q.label}</dt>
                <dd className="text-right text-[#fff9ea]">{fieldText(q.key, s.shop[q.key])}</dd>
              </div>
            ))}
            <dt>Target profit</dt>
            <dd className="text-right text-[#fff9ea]">{pct(s.target)}</dd>
            <dt className="font-semibold text-[#fff9ea]">True cost per call hour</dt>
            <dd className="text-right font-semibold text-[#e2bf72]">{started ? money(rate.total) : "after setup"}</dd>
          </dl>
        </section>
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-base font-semibold text-[#fff9ea]">The five calls</h2>
          <ol className="mt-2 grid gap-2 text-[15px]">
            {CALLS.map((c, i) => {
              const p = s.prices[c.id];
              const r = p ? judgePrice(c, s.shop, p, s.target) : null;
              const now = s.screen === "call" && !s.daily && s.call === i;
              const shown = r && (s.screen === "score" || (s.screen === "call" && (i < s.call || (i === s.call && s.phase === "result"))));
              return (
                <li key={c.id} className={`flex items-center gap-2.5 ${now ? "text-[#fff9ea]" : "text-[#c9bfae]"}`}>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${shown ? "bg-[#c2a05a] text-[#14120e]" : now ? "border border-[#c2a05a] text-[#e2bf72]" : "bg-white/[0.06] text-[#9a8f7b]"}`}
                  >
                    {i + 1}
                  </span>
                  {c.name}
                  <span className="ml-auto">{shown && r ? <Stars n={r.stars} className="text-sm" /> : null}</span>
                </li>
              );
            })}
          </ol>
        </section>
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-base font-semibold text-[#fff9ea]">Today&apos;s call</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#c9bfae]">
            {today ? `${today.name}. ` : ""}A different extra call every day, from a frozen coil to a rooftop unit at lunch. It opens after your five calls.
          </p>
        </section>
      </aside>
    </div>
  );
}
