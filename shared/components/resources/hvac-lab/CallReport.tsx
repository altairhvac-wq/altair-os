"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Award, Check, Clock, Copy, Flame, PlayCircle, Share2, Star, Wrench } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import type { CallScore } from "@/shared/lib/hvac-lab/score";
import type { BaseFault } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import type { PathStep } from "@/shared/lib/hvac-lab/classSheet";
import type { Rank } from "@/shared/lib/hvac-lab/game";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { storeLabLabel } from "@/shared/lib/store/analytics";
import type { LabShop, LabTool } from "@/shared/lib/store/lab-tools";
import type { BuyLink } from "@/shared/lib/store/types";
import { toolPath } from "@/shared/lib/store/paths";
import { CallReplay } from "./CallReplay";
import { cardLines, drawShareCard } from "./shareCard";
import { type Dare, dareQuery, dareResult } from "@/shared/lib/hvac-lab/dare";
import { readPlayer } from "@/shared/lib/hvac-lab/player";
import { countAction, labLink } from "./labActions";
import styles from "./lab.module.css";

/**
 * The end of a call: the score, what earned or cost points, the School lesson
 * behind this part of the furnace, and a picture to share that dares a friend
 * to beat it on the same call (without giving the fault away).
 */
export function CallReport({
  fault, call, score, best, readings, wrong, hints, onAnother, onBack, onSheet = false, daily, rankUp, path, tools, shop, dare,
}: {
  /** The score someone dared this player to beat, when the call was opened from their link. */
  readonly dare?: Dare;
  /** The Call of the Day, proven: the streak it made. */
  readonly daily?: { readonly streak: number };
  /** The rank this call earned, if it earned one. */
  readonly rankUp: Rank | null;
  readonly path: readonly PathStep[];
  /** The real tools behind the readings taken. Empty on a class sheet: a teacher's students are never sent to a store. */
  readonly tools: readonly LabTool[];
  /** Amazon links for those tools, where they earn. */
  readonly shop?: LabShop;
  readonly fault: BaseFault;
  readonly call: number;
  readonly score: CallScore;
  /** The best score on this call before this one, if there was one. */
  readonly best: number | null;
  readonly readings: number;
  readonly wrong: number;
  readonly hints: number;
  readonly onAnother: () => void;
  /** The call is on a class sheet: the buttons lead along the sheet. */
  readonly onSheet?: boolean;
  readonly onBack: () => void;
}) {
  const [card, setCard] = useState<{ readonly blob: Blob; readonly url: string } | null>(null);
  const [said, setSaid] = useState("");
  const kit = useKit();
  const lesson = kit.lessonFor(fault.section);
  // A furnace call is just ?call=N; any other unit says which one. A scored call's link is a dare: it carries the score
  // to beat and the player's call sign (never the fault), and it is the website's address so it opens for anyone.
  const link = labLink({ ...(kit.id === "furnace" ? {} : { unit: kit.id }), call, ...dareQuery(score.points, readPlayer().name) });
  const shared = () => countAction(score.points === null ? "share-call" : "dare-sent");
  const dared = dare ? dareResult(dare, score.points) : null;
  const beaten = dared?.beaten === true;
  // Amazon allows its links on a website, not inside an installed app. The report only ever renders in the browser.
  const installed = typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches;
  const buy = (slug: string) => (installed ? undefined : shop?.[slug]);
  useEffect(() => {
    if (beaten) countAction("dare-beaten", false);
  }, [beaten]);
  const unit = { id: kit.id, name: kit.name, missing: kit.missing };
  const facts = { call, unit, score, readings, wrong, hints, daily };
  const text = daily
    ? `I proved today\u2019s Call of the Day in the Altair HVAC Lab${daily.streak > 1 ? `, ${daily.streak} days in a row` : ""}. Can you?`
    : score.points === null ? `I worked call ${call} in the Altair HVAC Lab. Can you find it?` : `I scored ${score.points}/100 on call ${call} in the Altair HVAC Lab (${score.time}). Can you beat it?`;

  useEffect(() => {
    trackEngagement("calculator_used", "lab-report", { repeat: true });
    let url = "";
    let live = true;
    void drawShareCard({ call, unit: { id: kit.id, name: kit.name, missing: kit.missing }, score, readings, wrong, hints, daily }).then((blob) => {
      if (!blob || !live) return;
      url = URL.createObjectURL(blob);
      setCard({ blob, url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [call, score, readings, wrong, hints, daily, kit.id, kit.name, kit.missing]);

  const share = async () => {
    const file = card ? new File([card.blob], `altair-hvac-lab-call-${call}.png`, { type: "image/png" }) : null;
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text} ${link}` });
        trackEngagement("calculator_used", "lab-share-picture", { repeat: true });
        shared();
        return;
      }
      if (navigator.share) {
        await navigator.share({ text, url: link });
        trackEngagement("calculator_used", "lab-share-link", { repeat: true });
        shared();
        return;
      }
    } catch {
      return; // the share sheet was closed: nothing to do
    }
    await copy();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${link}`);
      setSaid("Copied. Paste it anywhere.");
      trackEngagement("calculator_used", "lab-share-copy", { repeat: true });
      shared();
    } catch {
      setSaid(link);
    }
  };

  const newBest = score.points !== null && best !== null && score.points > best;
  return (
    <div className={styles.sheet} role="group" aria-label="Your call report" aria-live="polite">
      <div className={styles.inner}>
        <div className={styles.report}>
          <div>
            <p className={styles.kicker}>Call {call} report</p>
            <div className={styles.scoreRow}>
              <p className={styles.score}>
                {score.points === null ? "No score" : <CountUp to={score.points} />}
                {score.points === null ? null : <small>/100</small>}
              </p>
              {score.points === null ? null : (
                <p className={styles.stars} aria-label={`${score.stars} of 3 stars`}>
                  {[0, 1, 2].map((i) => (
                    <Star key={i} aria-hidden="true" size={30} className={i < score.stars ? styles.starOn : undefined} style={i < score.stars ? { animationDelay: `${650 + i * 220}ms` } : undefined} />
                  ))}
                </p>
              )}
            </div>
            <h1>{score.verdict}</h1>
            {rankUp ? (
              <p className={styles.rankUp}>
                <Award aria-hidden="true" size={26} />
                <span>
                  <small>New rank</small>
                  <b>{rankUp.title}</b>
                </span>
              </p>
            ) : null}
            {daily ? (
              <p className={styles.daily}>
                <Flame aria-hidden="true" size={18} /> Call of the Day proven.{daily.streak > 1 ? ` ${daily.streak} days in a row.` : " There\u2019s a new one tomorrow."}
              </p>
            ) : null}
            <p className={styles.lede}>
              <b>{fault.name}.</b> {fault.why}
            </p>
            {score.points !== null && best !== null ? (
              <p className={styles.best}>{newBest ? `New best on this call. Your last best was ${best}.` : `Your best on this call is ${best}.`}</p>
            ) : null}

            {dared ? <p className={styles.best}>{dared.text}</p> : null}

            <div className={`${styles.shareRow} ${styles.phoneShare}`}>
              <button type="button" className={styles.gold} onClick={() => void share()}>
                <Share2 aria-hidden="true" size={17} /> {score.points === null ? "Share this call" : "Share your score"}
              </button>
              <button type="button" className={styles.plain} onClick={() => void copy()} aria-label="Copy a link to this call">
                <Copy aria-hidden="true" size={16} /> Copy link
              </button>
            </div>

            <CallReplay fault={fault} path={path} hints={hints} proven={score.lines.some((l) => l.name === "Proof" && l.ok) && score.points !== null} />

            <div className={styles.results}>
              <section>
                <h2>How the score was made</h2>
                <ul>
                  {score.lines.map((l) => (
                    <li key={l.name} className={l.ok ? styles.mark : styles.miss}>
                      <b>{l.name}.</b> {l.text}
                      {l.points < 0 ? <em>{l.points} points</em> : null}
                    </li>
                  ))}
                  <li>
                    <Clock aria-hidden="true" size={14} className={styles.inlineIcon} /> <b>Time:</b> {score.time}. Shown, not scored: careful beats fast.
                  </li>
                </ul>
              </section>
              <section>
                <h2>{lesson ? "Learn why it happens" : "Why it happens"}</h2>
                {lesson ? (
                  <a className={styles.lessonLink} href={`/school/${lesson.slug}`} target="_blank" rel="noopener" onClick={() => trackEngagement("calculator_used", "lab-report-lesson", { repeat: true })}>
                    <PlayCircle aria-hidden="true" size={22} />
                    <span>
                      <b>{lesson.title}</b>
                      <small>Video lesson in the HVAC School</small>
                    </span>
                    <ArrowRight aria-hidden="true" size={17} />
                  </a>
                ) : null}
                <p className={styles.repair}>
                  <b>The repair:</b> {fault.fix}
                </p>
              </section>
            </div>

            {tools.length && !onSheet ? (
              <section className={styles.toolsUsed}>
                <h2>Tools used on this call</h2>
                <p>What each one does on a real job.</p>
                <ul>
                  {tools.map((t) => (
                    <li key={t.slug} className={styles.toolRow}>
                      <a className={styles.lessonLink} href={toolPath(t.slug)} target="_blank" rel="noopener" onClick={() => trackEngagement("calculator_used", storeLabLabel(t.slug), { repeat: true })}>
                        <Wrench aria-hidden="true" size={19} />
                        <span>
                          <b>{t.kind}</b>
                          <small>{t.name}</small>
                        </span>
                      </a>
                      {buy(t.slug) ? <BuyButton link={buy(t.slug) as BuyLink} slug={t.slug} name={t.name} place="lab" look="plain" tone="dark" short className={styles.toolBuy} /> : null}
                    </li>
                  ))}
                </ul>
                {tools.some((t) => buy(t.slug)) ? <p>As an Amazon Associate I earn from qualifying purchases.</p> : null}
              </section>
            ) : null}
          </div>

          <aside className={styles.cardSide}>
            {card ? (
              // eslint-disable-next-line @next/next/no-img-element -- a picture drawn in this browser a moment ago
              <img src={card.url} width={1080} height={1350} alt={`Call ${call}: ${score.points === null ? "worked" : `${score.points} out of 100`}. ${cardLines(facts).join(". ")}.`} className={styles.card} />
            ) : (
              <div className={styles.card} aria-hidden="true" />
            )}
            <div className={`${styles.shareRow} ${styles.deskShare}`}>
              <button type="button" className={styles.gold} onClick={() => void share()}>
                <Share2 aria-hidden="true" size={17} /> {score.points === null ? "Share this call" : "Share your score"}
              </button>
              <button type="button" className={styles.plain} onClick={() => void copy()} aria-label="Copy a link to this call">
                <Copy aria-hidden="true" size={16} /> Copy link
              </button>
            </div>
            <p className={styles.said} aria-live="polite">{said || "The picture never shows the answer, so a friend can work the same call."}</p>
          </aside>
        </div>

        <div className={styles.foot}>
          <button type="button" className={styles.gold} onClick={onAnother}>
            <Check aria-hidden="true" size={17} /> {onSheet ? "Next on the sheet" : "Take another call"}
          </button>
          <button type="button" className={styles.plain} onClick={onBack}>
            Back to the {onSheet ? "class sheet" : kit.noun}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The score counts up once, then stays: a small moment, and none of it for someone who asked for less motion. */
function CountUp({ to }: { readonly to: number }) {
  const [n, setN] = useState(() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? to : 0));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    // A page in the background gets no frames: the real score still shows.
    const sure = window.setTimeout(() => setN(to), 900);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(sure);
    };
  }, [to]);
  return (
    <>
      <span aria-hidden="true">{n}</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
