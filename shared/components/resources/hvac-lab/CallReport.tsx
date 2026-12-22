"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock, Copy, PlayCircle, Share2, Star } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import type { CallScore } from "@/shared/lib/hvac-lab/score";
import type { BaseFault } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { cardLines, drawShareCard } from "./shareCard";
import styles from "./lab.module.css";

/**
 * The end of a call: the score, what earned or cost points, the School lesson
 * behind this part of the furnace, and a picture to share that dares a friend
 * to beat it on the same call (without giving the fault away).
 */
export function CallReport({
  fault, call, score, best, readings, wrong, hints, onAnother, onBack, daily,
}: {
  readonly fault: BaseFault;
  readonly call: number;
  readonly score: CallScore;
  /** The best score on this call before this one, if there was one. */
  readonly best: number | null;
  readonly readings: number;
  readonly wrong: number;
  readonly hints: number;
  readonly onAnother: () => void;
  readonly onBack: () => void;
  /** The Call of the Day, proven: the streak it made. */
  readonly daily?: { readonly streak: number };
}) {
  const [card, setCard] = useState<{ readonly blob: Blob; readonly url: string } | null>(null);
  const [said, setSaid] = useState("");
  const kit = useKit();
  const lesson = kit.lessonFor(fault.section);
  // A furnace call is just ?call=N; any other unit says which one.
  const link = `${window.location.origin}${HVAC_LAB_PATH}?${kit.id === "furnace" ? "" : `unit=${kit.id}&`}call=${call}`;
  const unit = { id: kit.id, name: kit.name, missing: kit.missing };
  const facts = { call, score, readings, wrong, hints, unit, daily };
  const text = daily
    ? `I proved today's Call of the Day in the Altair HVAC Lab (${kit.name.toLowerCase()}, call ${call})${daily.streak > 1 ? `, ${daily.streak} days in a row` : ""}. Can you?`
    : score.points === null ? `I worked call ${call} in the Altair HVAC Lab. Can you find it?` : `I scored ${score.points}/100 on call ${call} in the Altair HVAC Lab (${score.time}). Can you beat it?`;

  useEffect(() => {
    trackEngagement("calculator_used", "lab-report", { repeat: true });
    let url = "";
    let live = true;
    void drawShareCard({ call, score, readings, wrong, hints, unit: { id: kit.id, name: kit.name, missing: kit.missing }, daily }).then((blob) => {
      if (!blob || !live) return;
      url = URL.createObjectURL(blob);
      setCard({ blob, url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [call, score, readings, wrong, hints, kit.id, kit.name, kit.missing, daily]);

  const share = async () => {
    const file = card ? new File([card.blob], `altair-hvac-lab-call-${call}.png`, { type: "image/png" }) : null;
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text} ${link}` });
        trackEngagement("calculator_used", "lab-share-picture", { repeat: true });
        return;
      }
      if (navigator.share) {
        await navigator.share({ text, url: link });
        trackEngagement("calculator_used", "lab-share-link", { repeat: true });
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
                {score.points === null ? "No score" : score.points}
                {score.points === null ? null : <small>/100</small>}
              </p>
              {score.points === null ? null : (
                <p className={styles.stars} aria-label={`${score.stars} of 3 stars`}>
                  {[0, 1, 2].map((i) => (
                    <Star key={i} aria-hidden="true" size={30} className={i < score.stars ? styles.starOn : undefined} />
                  ))}
                </p>
              )}
            </div>
            <h1>{score.verdict}</h1>
            <p className={styles.lede}>
              <b>{fault.name}.</b> {fault.why}
            </p>
            {score.points !== null && best !== null ? (
              <p className={styles.best}>{newBest ? `New best on this call. Your last best was ${best}.` : `Your best on this call is ${best}.`}</p>
            ) : null}

            <div className={`${styles.shareRow} ${styles.phoneShare}`}>
              <button type="button" className={styles.gold} onClick={() => void share()}>
                <Share2 aria-hidden="true" size={17} /> Share your score
              </button>
              <button type="button" className={styles.plain} onClick={() => void copy()} aria-label="Copy a link to this call">
                <Copy aria-hidden="true" size={16} /> Copy link
              </button>
            </div>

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
                <Share2 aria-hidden="true" size={17} /> Share your score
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
            <Check aria-hidden="true" size={17} /> Take another call
          </button>
          <button type="button" className={styles.plain} onClick={onBack}>
            Back to the {kit.noun}
          </button>
        </div>
      </div>
    </div>
  );
}
