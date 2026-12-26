"use client";

import { Check, Fan, Flame, Gauge, Play, ShieldCheck, Snowflake, Wind, Wrench, Zap } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { careerOf, dayNumber, liveStreak } from "@/shared/lib/hvac-lab/game";
import { BADGES, BADGE_NAMES, type BadgeId, COLORS, COLOR_NAMES, type ColorId, NAME_MAX, type Player, careerStats, cleanName, nameAllowed, noLog, noPlayer, playerName, readLog, readPlayer, savePlayer, subscribePlayer } from "@/shared/lib/hvac-lab/player";
import type { Progress } from "@/shared/lib/hvac-lab/progress";
import { ShareRow, countAction, labLink } from "./LabShare";
import { drawPlayerCard } from "./playerCard";

/**
 * The player's own card (2026-12-26): the call sign, badge and color they pick, their rank and career points, every
 * unit's score, and the calls they finished lately. All of it is theirs and stays on their device until they share it.
 */

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const BADGE_ICON: Readonly<Record<BadgeId, typeof Wrench>> = { wrench: Wrench, flame: Flame, snow: Snowflake, bolt: Zap, gauge: Gauge, fan: Fan, shield: ShieldCheck, wind: Wind };

export const usePlayer = (): Player => useSyncExternalStore(subscribePlayer, readPlayer, noPlayer);

/** The player's badge in their color. */
export function PlayerBadge({ player, size = 36 }: { readonly player: Pick<Player, "badge" | "color">; readonly size?: number }) {
  const Icon = BADGE_ICON[player.badge];
  const color = COLORS[player.color];
  return (
    <span aria-hidden="true" className="inline-grid shrink-0 place-items-center rounded-full border-2" style={{ width: size, height: size, borderColor: color, backgroundColor: `${color}29`, color }}>
      <Icon style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2.1} />
    </span>
  );
}

type UnitName = { readonly id: string; readonly name: string };

export function LabPlayerCard({ progress, units, onReplay }: { readonly progress: Progress; readonly units: readonly UnitName[]; /** Plays one of the logged calls again. */ readonly onReplay: (unit: string, id: string) => void }) {
  const player = usePlayer();
  const log = useSyncExternalStore(subscribePlayer, readLog, noLog);
  const career = careerOf(progress.solved);
  const stats = careerStats(progress);
  const nameOf = (id: string) => units.find((u) => u.id === id)?.name ?? id;
  const color = COLORS[player.color];

  // The day is read on the client only (server and browser can disagree near midnight).
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    countAction("profile", false);
    const id = window.setTimeout(() => setDay(dayNumber()), 0);
    return () => window.clearTimeout(id);
  }, []);
  const streak = day === null ? 0 : liveStreak(progress.streak, day);

  // The call sign is saved as it is typed, unless it carries a word the Lab doesn't allow.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? player.name;
  const blocked = !nameAllowed(shown);
  const type = (raw: string) => {
    const next = cleanName(raw);
    setDraft(next);
    if (nameAllowed(next)) {
      savePlayer({ name: next.trim() });
      if (next.trim()) countAction("callsign", false);
    }
  };

  // The picture of the card, redrawn when what it shows changes.
  const badge = useRef<HTMLSpanElement>(null);
  const [card, setCard] = useState<{ readonly file: File; readonly url: string } | null>(null);
  const top = [...stats.units].sort((a, b) => b.proven - a.proven)[0];
  const topUnit = top && top.proven > 0 ? top.unit : null;
  const cardName = playerName(player);
  useEffect(() => {
    let live = true;
    let url = "";
    const id = window.setTimeout(() => {
      const svg = badge.current?.querySelector("svg")?.outerHTML ?? null;
      void drawPlayerCard({ name: cardName, rank: career.rank.title, color, badgeSvg: svg, stats, topUnit }).then((blob) => {
        if (!blob || !live) return;
        url = URL.createObjectURL(blob);
        setCard({ file: new File([blob], "altair-hvac-lab-player-card.png", { type: "image/png" }), url });
      });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(id);
      if (url) URL.revokeObjectURL(url);
    };
    // Redrawn for what the card shows: the name, the look, the rank and the numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardName, player.badge, color, career.rank.title, stats.points, stats.proven, stats.bestStreak, topUnit]);

  const next = career.next;
  const need = !next ? "Every rank earned" : career.proven < next.proven ? `${next.proven - career.proven} more to ${next.title}` : career.units < next.units ? `Prove a call on another unit for ${next.title}` : `${next.hard - career.hard} harder calls to ${next.title}`;
  const tile = "rounded-xl border border-[rgba(230,227,220,0.14)] bg-[rgba(255,255,255,0.03)] px-3.5 py-3";
  const when = (d: number) => (day === null ? "" : d === day ? "Today" : d === day - 1 ? "Yesterday" : `${day - d} days ago`);

  return (
    <div className="mx-auto grid w-full max-w-6xl items-start gap-5 px-3 pb-12 pt-4 sm:px-6 sm:pt-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-6">
      <div className="grid gap-4">
        <section aria-label="Your card" className="rounded-2xl border p-4 sm:p-5" style={{ borderColor: `${color}88`, background: `linear-gradient(160deg, ${color}26 0%, rgba(255,255,255,0.03) 55%)` }}>
          <div className="flex items-center gap-3.5">
            <span ref={badge}>
              <PlayerBadge player={player} size={68} />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="lab-call-sign" className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-[#a89c88]">
                Call sign
              </label>
              <input
                id="lab-call-sign"
                value={shown}
                onChange={(e) => type(e.target.value)}
                onBlur={() => setDraft(null)}
                maxLength={NAME_MAX}
                autoComplete="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Pick a call sign"
                aria-invalid={blocked}
                aria-describedby="lab-call-sign-note"
                className={`mt-0.5 block w-full rounded-lg border bg-[rgba(8,9,7,0.6)] px-3 py-2 text-[20px] font-semibold text-[#fff9ea] placeholder:font-medium placeholder:text-[#7d7465] ${blocked ? "border-[#e3766b]" : "border-[rgba(230,227,220,0.2)]"} ${ring}`}
              />
            </div>
          </div>
          <p id="lab-call-sign-note" className={`mt-1.5 min-h-5 text-[13px] ${blocked ? "text-[#f0a79f]" : "text-[#a89c88]"}`}>
            {blocked ? "Pick another call sign. That one isn\u2019t allowed here." : "Shown on your card and to anyone you play a call with. It stays on this device."}
          </p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div className="shrink-0">
              <p className="whitespace-nowrap text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[#a89c88]">Career points</p>
              <p className="text-[2.6rem] font-semibold leading-none tabular-nums text-[#fff9ea]">{stats.points.toLocaleString("en-US")}</p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[17px] font-semibold" style={{ color }}>
                {career.rank.title}
              </p>
              <p className="text-[13px] leading-snug text-[#c9bfae]">{need}</p>
            </div>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)]" aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${Math.round(career.toNext * 100)}%`, backgroundColor: color }} />
          </div>
        </section>

        <section aria-label="Your look" className="grid gap-3 rounded-2xl border border-[rgba(230,227,220,0.14)] p-4 sm:p-5">
          <div>
            <h2 className="text-[15px] font-semibold text-[#fff9ea]">Badge</h2>
            <div role="radiogroup" aria-label="Badge" className="mt-2 grid grid-cols-8 gap-1.5">
              {BADGES.map((b) => {
                const Icon = BADGE_ICON[b];
                const on = player.badge === b;
                return (
                  <button key={b} type="button" role="radio" aria-checked={on} aria-label={BADGE_NAMES[b]} title={BADGE_NAMES[b]} onClick={() => { savePlayer({ badge: b }); countAction("badge", false); }} className={`grid aspect-square place-items-center rounded-xl border ${ring} ${on ? "bg-[rgba(255,255,255,0.08)]" : "border-[rgba(230,227,220,0.14)] hover:border-[rgba(230,227,220,0.4)]"}`} style={on ? { borderColor: color, color } : { color: "#c9bfae" }}>
                    <Icon aria-hidden="true" className="h-[22px] w-[22px]" />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-[#fff9ea]">Color</h2>
            <div role="radiogroup" aria-label="Color" className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(COLORS) as ColorId[]).map((c) => {
                const on = player.color === c;
                return (
                  <button key={c} type="button" role="radio" aria-checked={on} aria-label={COLOR_NAMES[c]} title={COLOR_NAMES[c]} onClick={() => { savePlayer({ color: c }); countAction("badge", false); }} className={`grid h-11 w-11 place-items-center rounded-full border-2 ${ring}`} style={{ backgroundColor: COLORS[c], borderColor: on ? "#fff9ea" : "transparent" }}>
                    {on ? <Check aria-hidden="true" className="h-5 w-5 text-[#14120e]" strokeWidth={3} /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section aria-labelledby="lab-card-share" className="grid gap-3 rounded-2xl border border-[rgba(230,227,220,0.14)] p-4 sm:p-5">
          <h2 id="lab-card-share" className="text-[15px] font-semibold text-[#fff9ea]">
            Share your card
          </h2>
          <div className="flex items-start gap-3.5">
            {card ? (
              // eslint-disable-next-line @next/next/no-img-element -- a picture drawn in this browser a moment ago
              <img src={card.url} alt={`${cardName}\u2019s player card: ${career.rank.title}, ${stats.points} career points`} className="w-28 shrink-0 rounded-lg border border-[rgba(230,227,220,0.18)] sm:w-32" />
            ) : (
              <div className="aspect-[4/5] w-28 shrink-0 rounded-lg border border-[rgba(230,227,220,0.14)] bg-[rgba(255,255,255,0.03)] sm:w-32" aria-hidden="true" />
            )}
            <p className="text-[14px] leading-snug text-[#c9bfae]">A picture of your rank and your numbers, with a link to the Lab. It never shows what any call{"\u2019"}s problem was.</p>
          </div>
          <ShareRow action="share-rank" file={card?.file ?? null} url={labLink()} text={`I\u2019m a ${career.rank.title} in the Altair HVAC Lab with ${stats.points.toLocaleString("en-US")} career points. Think you can outrank me?`} />
        </section>
      </div>

      <div className="grid gap-4">
        <section aria-label="Your numbers" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[
            ["Calls proven", `${stats.proven}`, `of ${stats.total}`],
            ["Average score", stats.average === null ? "\u2014" : `${stats.average}`, stats.average === null ? "No scored call yet" : "out of 100"],
            ["Perfect calls", `${stats.perfect}`, "scored 100"],
            ["Call of the Day", streak > 0 ? `${streak} day${streak === 1 ? "" : "s"}` : "\u2014", streak > 0 ? "in a row" : "No streak going"],
            ["Best streak", stats.bestStreak > 0 ? `${stats.bestStreak} day${stats.bestStreak === 1 ? "" : "s"}` : "\u2014", "Calls of the Day"],
            ["Harder calls", `${career.hard}`, "proven"],
          ].map(([label, value, note]) => (
            <div key={label} className={tile}>
              <p className="text-[12.5px] font-semibold text-[#a89c88]">{label}</p>
              <p className="mt-0.5 text-[1.45rem] font-semibold leading-tight tabular-nums text-[#fff9ea]">{value}</p>
              <p className="text-[12.5px] text-[#a89c88]">{note}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="lab-card-units" className="rounded-2xl border border-[rgba(230,227,220,0.14)] p-4 sm:p-5">
          <h2 id="lab-card-units" className="text-[15px] font-semibold text-[#fff9ea]">
            Your score by unit
          </h2>
          <ul className="mt-2.5 grid gap-2">
            {stats.units.map((u) => (
              <li key={u.unit} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate text-[14.5px] font-semibold text-[#fff9ea]">{nameOf(u.unit)}</span>
                <span className="text-[13px] tabular-nums text-[#c9bfae]">
                  {u.proven}/{u.total} proven {"\u00b7"} {u.points.toLocaleString("en-US")} pts
                </span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)]" aria-hidden="true">
                  <span className="block h-full rounded-full" style={{ width: `${u.total ? Math.round((u.proven / u.total) * 100) : 0}%`, backgroundColor: color }} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="lab-card-log" className="rounded-2xl border border-[rgba(230,227,220,0.14)] p-4 sm:p-5">
          <h2 id="lab-card-log" className="text-[15px] font-semibold text-[#fff9ea]">
            Your last calls
          </h2>
          {log.length === 0 ? (
            <p className="mt-2 text-[14px] leading-snug text-[#a89c88]">Finish a call and see its score, and it shows up here with a way to run it again.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[rgba(230,227,220,0.1)]">
              {log.slice(0, 12).map((e) => (
                <li key={`${e.id}-${e.day}`} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-[#fff9ea]">
                      {nameOf(e.unit)} {"\u00b7"} Call {e.call}
                    </span>
                    <span className="block text-[12.5px] text-[#a89c88]">
                      {when(e.day)}
                      {e.proven ? " \u00b7 Proven" : " \u00b7 Not proven"}
                    </span>
                  </span>
                  <span className="text-[17px] font-semibold tabular-nums text-[#fff9ea]">{e.points === null ? "\u2014" : e.points}</span>
                  <button type="button" onClick={() => onReplay(e.unit, e.id)} aria-label={`Play ${nameOf(e.unit)} call ${e.call} again`} className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[rgba(230,227,220,0.2)] px-2.5 text-[13px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] ${ring}`}>
                    <Play aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> Again
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
