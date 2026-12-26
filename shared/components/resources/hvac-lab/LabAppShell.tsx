"use client";

import { ArrowLeft, ArrowRight, ClipboardList, GraduationCap, Play, Shuffle, UserPlus, Users, Wrench } from "lucide-react";
import { Instrument_Serif } from "next/font/google";
import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { runningApp } from "@/shared/components/pwa/running-app";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { LAB_APP_START_LABEL, labAppPickLabel } from "@/shared/lib/hvac-lab/analytics";
import { careerOf, dayNumber, liveStreak } from "@/shared/lib/hvac-lab/game";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { type Progress, sectionProgress } from "@/shared/lib/hvac-lab/progress";
import styles from "./LabApp.module.css";
import { LabPlayerCard, PlayerBadge, usePlayer } from "./LabPlayerCard";
import { ShareRow, countAction, labLink } from "./LabShare";
import { openRoom, useRoom } from "./roomClient";
import { cleanRoomKey, isRoomKey } from "@/shared/lib/hvac-lab/room";
import { type Player, playerName } from "@/shared/lib/hvac-lab/player";

/**
 * The installed Lab app's own front (owner 2026-12-26: "it brings you into the Lab in its own game almost. Like how
 * you would enter a video game. Right now it just looks like it is going off of the website still").
 *
 * In the app window the website never shows: a title screen with Start, then a board of units, then a unit's own
 * screen with its parts. The calls, the bench, the rank and the saved progress are the Lab's own, unchanged; this is
 * only the way in. In a browser tab none of this runs and the Lab's web page is exactly as it was.
 */

const display = Instrument_Serif({ weight: "400", subsets: ["latin"], display: "swap" });

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";

// ------------------------------------------------------------------ is this the app?
const PREVIEW_KEY = "altair_lab_app_preview";
const never = () => () => {};
/**
 * The installed Lab app, or a browser tab asked to preview it: /hvac-lab?view=app turns the preview on for that tab
 * (so the app's front can be looked at without installing anything) and ?view=web turns it back off.
 */
function inLabApp(): boolean {
  if (runningApp() === "lab") return true;
  try {
    const query = new URLSearchParams(window.location.search);
    const view = query.get("view");
    // A link into someone's room opens the game's front too: that is where the room is.
    if (view === "app" || isRoomKey(cleanRoomKey(query.get("join") ?? ""))) window.sessionStorage.setItem(PREVIEW_KEY, "1");
    else if (view === "web") window.sessionStorage.removeItem(PREVIEW_KEY);
    return window.sessionStorage.getItem(PREVIEW_KEY) === "1";
  } catch {
    return false;
  }
}
export const useInLabApp = (): boolean => useSyncExternalStore(never, inLabApp, () => false);

/** The app's own counts (never sent from a preview in a browser tab). */
function count(label: string, repeat = false) {
  if (runningApp() === "lab") trackEngagement("calculator_used", label, { repeat });
}

/** A short real sound from the bench's own set, played on a press (browsers allow sound only after a press). */
function clack(name: "contactor" | "clip", loud: number) {
  try {
    const audio = new Audio(`/marketing/hvac-lab/sfx/${name}.mp3`);
    audio.volume = loud;
    void audio.play().catch(() => {});
  } catch {
    // No sound is fine.
  }
}

// ------------------------------------------------------------------ the title scene
/** The title screen's picture and name. Drawn by the page's cover first, then by the app's front, in the same place. */
function TitleArt({ heading = false, children }: { readonly heading?: boolean; readonly children?: ReactNode }) {
  const Name = heading ? "h1" : "p";
  return (
    <>
      <div className={styles.scene} aria-hidden="true">
        <div className={styles.flame} />
        <div className={styles.shade} />
        <div className={styles.glow} />
      </div>
      <div className="relative flex h-full flex-col items-center overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[clamp(2rem,9vh,5.5rem)] text-center">
        <div
          aria-hidden="true"
          className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-[1.15rem] bg-cover shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] ring-1 ring-[rgba(255,249,234,0.18)]"
          style={{ backgroundImage: "url(/icons/lab-icon.svg)" }}
        />
        <p className="mt-5 text-[12.5px] font-semibold uppercase tracking-[0.42em] text-[#c2a05a]">Altair</p>
        <Name className={`${display.className} mt-1 text-[3.1rem] leading-none tracking-tight text-[#fff9ea] sm:text-[4.25rem]`}>HVAC Lab</Name>
        <p className="mt-3 max-w-[22rem] text-[15.5px] leading-snug text-[#d8cfbd] sm:text-[17px]">Real service calls. Your meter. Find the fault and prove it.</p>
        {children}
      </div>
    </>
  );
}

/**
 * Drawn by the Lab's page itself, and shown only in an app window (a CSS rule, so it is there before any script runs):
 * the app opens on its own title picture, never on the website. It takes itself away in the business software's app.
 */
export function LabAppCover() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (runningApp() === "software") setGone(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  if (gone) return null;
  return (
    <div aria-hidden="true" data-lab-cover="" className={`${styles.cover} fixed inset-0 z-[55] bg-[#080907]`}>
      <TitleArt>
        <p className={`${styles.loading} mt-10 text-[14px] text-[#a89c88]`}>Opening the Lab{"\u2026"}</p>
      </TitleArt>
    </div>
  );
}

// ------------------------------------------------------------------ the app's front
export type AppUnit = { readonly id: string; readonly name: string; readonly detail: string; readonly image: string; readonly ready: boolean };
export type AppBrief = { readonly title: string; readonly text: string; readonly quote: string };
type Screen = "title" | "board" | "unit" | "player" | "room";
type Icon = typeof Wrench;

export function LabAppShell({
  units,
  kits,
  testing,
  progress,
  kit,
  brief,
  icons,
  game,
  ways,
  sheet,
  onUnit,
  onPart,
  onRandom,
  onTour,
  onClass,
  onReplay,
  room,
}: {
  readonly units: readonly AppUnit[];
  readonly kits: Readonly<Record<string, AnyKit>>;
  /** A unit still in testing, opened from its private link. */
  readonly testing: string | null;
  readonly progress: Progress;
  /** The unit picked on the board. */
  readonly kit: AnyKit;
  readonly brief: AppBrief;
  readonly icons: Readonly<Record<string, Icon>>;
  /** The rank, the Call of the Day and the missed calls. */
  readonly game: ReactNode;
  /** Watch troubleshooting, Start simulator and the hints switch, for the picked unit. */
  readonly ways: ReactNode;
  /** A class sheet, when one is open. */
  readonly sheet: ReactNode | null;
  readonly onUnit: (id: string) => void;
  readonly onPart: (section: string) => void;
  readonly onRandom: () => void;
  readonly onTour: () => void;
  readonly onClass: () => void;
  /** Plays a call from the player's log again. */
  readonly onReplay: (unit: string, id: string) => void;
  /** The room to play a call together in; it is handed the way to the player's card. */
  readonly room: (onCard: () => void) => ReactNode;
}) {
  const [screen, setScreen] = useState<Screen>("title");
  const player = usePlayer();
  const [inviting, setInviting] = useState(false);
  const crew = useRoom();

  // Each screen is a step in the window's history, so Back (a phone's, or the mouse's) goes to the screen before.
  const go = useCallback((next: Screen) => {
    window.history.pushState({ labScreen: next }, "");
    setScreen(next);
  }, []);
  useEffect(() => {
    // The app always opens on its title screen, so this step of the history is the title (after a reload it could
    // still be marked as the screen that was open before).
    window.history.replaceState({ ...((window.history.state as object | null) ?? {}), labScreen: "title", lab: false }, "");
    const back = (e: PopStateEvent) => {
      const state = e.state as { labScreen?: Screen; lab?: boolean } | null;
      if (state?.lab) return; // forward onto a call that has closed: stay where we are
      setScreen(state?.labScreen ?? "title");
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  // A link into someone's room (/hvac-lab?join=K7X9Q) goes straight there and joins.
  useEffect(() => {
    const key = cleanRoomKey(new URLSearchParams(window.location.search).get("join") ?? "");
    if (!isRoomKey(key)) return;
    const id = window.setTimeout(() => {
      go("room");
      countAction("room-joined", false);
      void openRoom(key);
    }, 0);
    return () => window.clearTimeout(id);
  }, [go]);

  // The website is still underneath; it must not scroll behind the app's front, be tabbed into or be read out.
  useEffect(() => {
    const page = document.documentElement;
    const was = [page.style.overflow, document.body.style.overflow];
    const site = document.querySelector("[data-public-site]");
    page.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    site?.setAttribute("inert", "");
    return () => {
      [page.style.overflow, document.body.style.overflow] = was;
      site?.removeAttribute("inert");
    };
  }, []);

  const playable = units.filter((u) => u.ready || u.id === testing);
  const ready = units.filter((u) => u.ready);
  const calls = ready.reduce((n, u) => n + (kits[u.id]?.faults.length ?? 0), 0);
  const career = careerOf(progress.solved);
  const played = Object.keys(progress.solved).length > 0 || progress.toured;
  const unit = units.find((u) => u.id === kit.id) ?? units[0];
  const sections = kit.sections as readonly { readonly id: string; readonly title: string; readonly text: string }[];
  const provenIn = (k: AnyKit | undefined) => (k ? k.faults.filter((f) => progress.solved[f.id] === true).length : 0);

  const start = () => {
    clack("contactor", 0.32);
    count(LAB_APP_START_LABEL);
    go("board");
  };
  const pick = (id: string) => {
    clack("clip", 0.3);
    count(labAppPickLabel(id), true);
    onUnit(id);
    go("unit");
  };

  // The player's own chip: their badge, call sign and rank. It opens their card.
  const chip = (
    <button type="button" onClick={() => go("player")} data-cta="lab-app-player" aria-label={`Your player card: ${playerName(player)}, ${career.rank.title}`} className={`inline-flex min-h-11 max-w-[46%] items-center gap-2 rounded-full border border-[rgba(230,227,220,0.18)] bg-[rgba(255,255,255,0.04)] py-1 pl-1 pr-3 text-left hover:border-[#c2a05a] ${ring}`}>
      <PlayerBadge player={player} size={34} />
      <span className="min-w-0">
        <span className="block truncate text-[13.5px] font-semibold leading-tight text-[#fff9ea]">{playerName(player)}</span>
        <span className="block truncate text-[11.5px] leading-tight text-[#a89c88]">{career.rank.title}</span>
      </span>
    </button>
  );
  const bar = (label: string, title: string, right: ReactNode = chip) => (
    <div className="sticky top-0 z-10 border-b border-[rgba(230,227,220,0.1)] bg-[rgba(8,9,7,0.92)] backdrop-blur">
      <div className="mx-auto flex min-h-[3.5rem] w-full max-w-6xl items-center gap-3 px-3 sm:px-6">
        <button type="button" onClick={() => window.history.back()} className={`-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[14.5px] font-semibold text-[#e8d9ac] hover:text-[#fff9ea] ${ring}`}>
          <ArrowLeft aria-hidden="true" className="h-[18px] w-[18px]" /> {label}
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[16px] font-semibold text-[#fff9ea] sm:text-[17px]">{title}</h1>
        {right}
      </div>
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="HVAC Lab" data-lab-app={sheet ? "sheet" : screen} className="fixed inset-0 z-[56] bg-[#080907] text-[#c9bfae]">
      {sheet ? (
        <div className="h-full overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{sheet}</div>
        </div>
      ) : screen === "title" ? (
        <TitleArt heading>
          <div className={`${styles.rise} mt-7 flex w-full max-w-[21rem] flex-col items-center gap-3 sm:mt-9`}>
            {played || player.name ? <TitleRank progress={progress} player={player} /> : null}
            <button
              type="button"
              autoFocus
              onClick={start}
              data-cta="lab-app-start"
              className={`${styles.start} inline-flex min-h-[3.9rem] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-[#ecd08f] to-[#b8954a] text-[19px] font-semibold text-[#14120e] hover:brightness-110 active:translate-y-px ${ring}`}
            >
              <Play aria-hidden="true" className="h-5 w-5 fill-current" /> {played ? "Continue" : "Start"}
            </button>
            <button type="button" onClick={onTour} data-cta="lab-app-tour" className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-[14.5px] font-semibold text-[#e8d9ac] hover:text-[#fff9ea] ${ring}`}>
              <GraduationCap aria-hidden="true" className="h-[18px] w-[18px] text-[#c2a05a]" /> {played ? "How it works" : "New here? See how it works"}
            </button>
          </div>
          <p className={`${styles.riseLate} mt-auto pt-8 text-[13px] font-medium text-[#d8cfbd] [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]`}>
            {calls} calls {"\u00b7"} {ready.length} units {"\u00b7"} Free, no account
          </p>
        </TitleArt>
      ) : screen === "board" ? (
        <div key="board" className={`${styles.screen} h-full overflow-y-auto`}>
          {bar("Title", "Service board")}
          <div className="mx-auto grid w-full max-w-6xl gap-6 px-3 pb-12 pt-4 sm:px-6 sm:pt-6">
            {game}
            <button type="button" onClick={() => go("room")} data-cta="lab-app-room" className={`-mt-2 flex min-h-[3.75rem] w-full items-center gap-3 rounded-2xl border border-[#c2a05a]/70 bg-[linear-gradient(100deg,rgba(194,160,90,0.2),rgba(194,160,90,0.05))] px-4 text-left hover:border-[#e2c27e] ${ring}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#c2a05a]/25 text-[#e2c27e]">
                <Users aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold leading-tight text-[#fff9ea]">{crew.key ? `Room ${crew.key}` : "Play together"}</span>
                <span className="block truncate text-[13px] text-[#c9bfae]">{crew.key ? `${crew.crew.length} in the crew. Back to the room.` : "Make a room or join one with a key. Work the same call."}</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 text-[#e2c27e]" />
            </button>
            <section aria-labelledby="lab-app-units">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="lab-app-units" className="text-[18px] font-semibold text-[#fff9ea] sm:text-xl">
                  Pick a unit
                </h2>
                <p className="text-[13px] text-[#a89c88]">
                  {career.proven} of {calls} calls proven
                </p>
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
                {playable.map((u) => {
                  const k = kits[u.id];
                  const total = k?.faults.length ?? 0;
                  const done = provenIn(k);
                  return (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => pick(u.id)}
                        data-cta={`lab-app-unit-${u.id}`}
                        className={`group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[rgba(230,227,220,0.14)] bg-[#12110d] text-left transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-[#c2a05a] active:translate-y-0 ${ring}`}
                      >
                        <span className="relative block">
                          {/* eslint-disable-next-line @next/next/no-img-element -- small fixed cards; the pictures are already sized webp */}
                          <img src={u.image} alt="" loading="lazy" className="h-28 w-full bg-black object-cover object-[50%_30%] sm:h-32" />
                          <span className="absolute inset-0 bg-gradient-to-t from-[#12110d] via-transparent to-transparent" aria-hidden="true" />
                          {u.ready ? null : <span className="absolute left-2 top-2 rounded-full bg-[#e8d9ac] px-2 py-0.5 text-[11px] font-bold text-[#14120e]">In testing</span>}
                          {u.ready && u.id === player.last && done < total ? <span className="absolute left-2 top-2 rounded-full bg-[rgba(8,9,7,0.78)] px-2 py-0.5 text-[11px] font-bold text-[#e2c27e] ring-1 ring-[#c2a05a]/70">Last played</span> : null}
                          {total > 0 && done === total ? <span className="absolute right-2 top-2 rounded-full bg-[#8fd3b0] px-2 py-0.5 text-[11px] font-bold text-[#0e1a14]">Cleared</span> : null}
                        </span>
                        <span className="flex flex-1 flex-col px-3 pb-3 pt-1">
                          <span className="text-[15px] font-semibold leading-tight text-[#fff9ea]">{u.name}</span>
                          <span className="mt-auto flex items-center gap-2 pt-2.5">
                            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(230,227,220,0.12)]" aria-hidden="true">
                              <span className="block h-full rounded-full bg-[#c2a05a]" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
                            </span>
                            <span className="text-[12.5px] tabular-nums text-[#a89c88]">
                              {done}/{total}
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
              <button type="button" aria-expanded={inviting} onClick={() => setInviting((on) => !on)} data-cta="lab-app-invite" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#c2a05a] bg-[#c2a05a]/15 px-2 text-[14px] font-semibold text-[#fff9ea] hover:bg-[#c2a05a]/25 sm:px-4 ${ring}`}>
                <UserPlus aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#e2c27e]" /> Invite
              </button>
              <button type="button" onClick={onTour} data-cta="lab-app-tour" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.2)] px-3 text-[14px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] sm:px-4 ${ring}`}>
                <GraduationCap aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#c2a05a]" /> How it works
              </button>
              <button type="button" onClick={onClass} data-cta="lab-app-class" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.2)] px-3 text-[14px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] sm:px-4 ${ring}`}>
                <ClipboardList aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#c2a05a]" /> Class sheet
              </button>
            </div>
            {inviting ? (
              <section aria-label="Invite a friend" className="-mt-2 rounded-2xl border border-[rgba(230,227,220,0.14)] p-4">
                <h2 className="text-[15px] font-semibold text-[#fff9ea]">Bring someone into the Lab</h2>
                <p className="mb-3 mt-1 text-[14px] leading-snug text-[#c9bfae]">It{"\u2019"}s free and there is no account. The link opens the Lab in their browser, on a phone or a computer.</p>
                <ShareRow action="share-lab" url={labLink()} text={"Free HVAC troubleshooting game: real service calls, your meter, find the fault and prove it."} />
              </section>
            ) : null}
          </div>
        </div>
      ) : screen === "room" ? (
        <div key="room" className={`${styles.screen} h-full overflow-y-auto`}>
          {bar("Back", "Play together")}
          {room(() => go("player"))}
        </div>
      ) : screen === "player" ? (
        <div key="player" className={`${styles.screen} h-full overflow-y-auto`}>
          {bar("Back", "Your card", <span className="w-16" aria-hidden="true" />)}
          <LabPlayerCard progress={progress} units={units} onReplay={onReplay} />
        </div>
      ) : (
        <div key={`unit-${kit.id}`} className={`${styles.screen} h-full overflow-y-auto`}>
          {bar("Units", unit.name)}
          <div className="mx-auto w-full max-w-6xl px-3 pb-12 pt-4 sm:px-6 sm:pt-6">
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-6">
              <div className="relative overflow-hidden rounded-2xl border border-[rgba(230,227,220,0.14)] bg-black lg:sticky lg:top-[4.5rem] lg:h-[min(calc(100dvh-6.5rem),42rem)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- one fixed picture; already a sized webp */}
                <img src={unit.image} alt="" className="h-40 w-full object-cover object-[50%_30%] sm:h-56 lg:h-full" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[rgba(8,9,7,0.92)] to-transparent px-4 pb-3 pt-10">
                  <span className="block text-[13px] text-[#c9bfae]">{unit.detail}</span>
                  <span className="block text-[13px] font-semibold tabular-nums text-[#e2c27e]">
                    {provenIn(kit)} of {kit.faults.length} calls proven
                  </span>
                </span>
              </div>
              <div className="grid content-start gap-3">
                <div className="rounded-xl bg-[#f8f3e8] px-4 py-3 text-[14.5px] leading-snug text-[#3b3527] sm:px-5">
                  <h2 className="inline font-semibold text-[#14120e]">{brief.title}</h2> {brief.text} <span className="text-[#14120e]">{brief.quote}</span>
                </div>
                {ways}
            <section aria-labelledby="lab-app-parts" className="mt-2">
              <h2 id="lab-app-parts" className="text-[18px] font-semibold text-[#fff9ea] sm:text-xl">
                Or practice one part
              </h2>
              <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                <li className="col-span-2 sm:col-span-1">
                  <button
                    type="button"
                    onClick={onRandom}
                    data-cta="lab-app-part-any"
                    className={`flex h-full min-h-[4.75rem] w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-4 text-left font-semibold text-[#14120e] hover:brightness-110 ${ring}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Shuffle aria-hidden="true" className="h-5 w-5" /> A random call
                    </span>
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </button>
                </li>
                {sections.map((s) => {
                  const done = sectionProgress(progress, s.id, kit.faults);
                  const Part = icons[s.id] ?? Wrench;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => onPart(s.id)}
                        data-cta={`lab-app-part-${s.id}`}
                        className={`flex h-full min-h-[4.75rem] w-full flex-col justify-between gap-1.5 rounded-xl border border-[rgba(230,227,220,0.16)] bg-[rgba(255,255,255,0.03)] p-3 text-left hover:border-[#c2a05a] active:border-[#c2a05a] ${ring}`}
                      >
                        <span className="flex items-center justify-between">
                          <Part aria-hidden="true" className="h-5 w-5 text-[#c2a05a]" />
                          <span className={`text-[12.5px] tabular-nums ${done.proven === done.total ? "text-[#8fd3b0]" : "text-[#a89c88]"}`}>
                            {done.proven}/{done.total}
                          </span>
                        </span>
                        <span className="text-[15px] font-semibold leading-tight text-[#fff9ea]">{s.title}</span>
                        <span className="text-[13px] leading-snug text-[#a89c88] max-sm:hidden">{s.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** On the title screen, for someone who has played or picked a call sign: who they are and what they have earned. */
function TitleRank({ progress, player }: { readonly progress: Progress; readonly player: Player }) {
  // The day is read on the client only (server and browser can disagree near midnight).
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setDay(dayNumber()), 0);
    return () => window.clearTimeout(id);
  }, []);
  const career = careerOf(progress.solved);
  const streak = day === null ? 0 : liveStreak(progress.streak, day);
  return (
    <div className="flex w-full items-center gap-3 rounded-2xl border border-[rgba(230,227,220,0.18)] bg-[rgba(8,9,7,0.6)] px-3 py-2.5 text-left backdrop-blur-sm">
      <PlayerBadge player={player} size={42} />
      <p className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-semibold leading-tight text-[#fff9ea]">{playerName(player)}</span>
        <span className="block truncate text-[13px] leading-snug text-[#c9bfae]">
          {career.rank.title} {"\u00b7"} {career.proven} proven
          {streak > 1 ? ` \u00b7 ${streak} days in a row` : ""}
        </span>
      </p>
    </div>
  );
}
