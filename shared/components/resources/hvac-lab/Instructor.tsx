"use client";

/**
 * The Lab's instructor (owner 2026-12-23: "an instructor which is basically the help button. He can help you walk
 * through the troubleshooting when you click on him or he can give helpful hints"). He speaks for the same advice the
 * hint button gave (the bench's hint engine: the next test that narrows it down, never the answer):
 *   - a hint: the next test, its points lit up, the tool in hand;
 *   - a walkthrough: after every reading he says what you read and what it means, then the next test;
 *   - "put my leads there", for a learner who is lost.
 *   - "watch me solve it": the whole call worked in front of them (RayWalkthrough.tsx).
 * He also speaks up once on his own when a call has sat with no reading (2027-01-01 usage review: a third of the
 * people who opened a call never took one, and never knew he was there).
 */
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Hint } from "./useBench";
import styles from "./lab.module.css";

export type InstructorSay = { readonly reading?: string; readonly text?: boolean; readonly meaning?: string; readonly next: Hint; /** He spoke up on his own. */ readonly opening?: boolean; /** His word after a reading, in a walkthrough. */ readonly follow?: boolean };

/** How long a call sits with no reading before he speaks up: sooner on the easy ones, not at all on the tough ones. */
const SPEAK_AFTER_MS: Readonly<Record<number, number | null>> = { 1: 20_000, 2: 45_000, 3: null };

type Props = {
  /** Asks the hint engine for the next step (and lights it up); returns what it said. `follow`: his next step after a
   *  reading in a walkthrough, which leaves the leads, the tool and the picture where they are. */
  readonly ask: (follow?: boolean) => Hint;
  /** Puts the leads (or the tool) where the step says. */
  readonly place: (hint: Hint) => void;
  /** The newest reading, in words, and what it means; changes when a reading is taken. */
  readonly latest: { readonly id: number; readonly words: string; readonly text: boolean; readonly meaning: string } | null;
  /** The bench is open, nothing is over it and no reading has been taken yet. */
  readonly lost: boolean;
  /** The first step, lit up without moving the picture or counting as a hint. */
  readonly speakUp: () => Hint;
  /** "Put my leads there" taken from what he said on his own. */
  readonly onTaken: (hint: Hint) => void;
  /** The call's level, 1 to 3. */
  readonly level: number;
  /** He works the whole call in front of them. Absent where that isn't allowed (a class sheet, a crew). */
  readonly onWatch?: () => void;
};

export const INSTRUCTOR_NAME = "Ray";

export function Instructor({ ask, place, latest, lost, level, speakUp, onTaken, onWatch }: Props) {
  const [open, setOpen] = useState(false);
  const [guiding, setGuiding] = useState(false);
  const [say, setSay] = useState<InstructorSay | null>(null);

  // Walking through it: each new reading gets his word on it, then the next step (asking the bench for it lights
  // up the next points and puts the tool in hand, so it happens after the reading has drawn).
  const seen = useRef(latest?.id ?? 0);
  const askNow = useRef(ask);
  useEffect(() => {
    askNow.current = ask;
  }, [ask]);
  // Once a call: if they ask him first, he has nothing to add.
  const spoken = useRef(false);
  const speak = useRef(speakUp);
  useEffect(() => {
    speak.current = speakUp;
  }, [speakUp]);
  useEffect(() => {
    const wait = level in SPEAK_AFTER_MS ? SPEAK_AFTER_MS[level] : SPEAK_AFTER_MS[1];
    if (!lost || spoken.current || wait === null) return;
    const id = window.setTimeout(() => {
      if (spoken.current) return;
      spoken.current = true;
      setSay({ next: speak.current(), opening: true });
      setOpen(true);
    }, wait);
    return () => window.clearTimeout(id);
  }, [lost, level]);
  useEffect(() => {
    if (!latest || latest.id === seen.current) return;
    seen.current = latest.id;
    // What he offered unasked is done with once they have a reading.
    if (say?.opening) {
      setSay(null);
      setOpen(false);
    }
    if (!guiding) return;
    const next = askNow.current(true);
    setSay({ reading: latest.words, text: latest.text, meaning: latest.meaning, next, follow: true });
    setOpen(true);
  }, [latest, guiding, say?.opening]);

  // On a narrow screen his card sits over the top of the picture: a touch on the unit (starting to work) folds him back
  // into his button, and his next word after a reading opens him again (owner 2027-01-01: Ray "blocks the screen").
  useEffect(() => {
    if (!open) return;
    const fold = (e: PointerEvent) => {
      if (window.innerWidth > 1020) return;
      if ((e.target as Element | null)?.closest?.("[data-stage]")) setOpen(false);
    };
    document.addEventListener("pointerdown", fold, true);
    return () => document.removeEventListener("pointerdown", fold, true);
  }, [open]);

  const hint = () => {
    spoken.current = true;
    setSay({ next: ask() });
    setOpen(true);
  };
  const walk = () => {
    spoken.current = true;
    setGuiding(true);
    setSay({ next: ask() });
    setOpen(true);
  };

  return (
    <div className={styles.coachWrap}>
      <button type="button" className={styles.coachButton} aria-expanded={open} onClick={() => (open ? setOpen(false) : say ? setOpen(true) : hint())}>
        <RayFace />
        <span>
          <b>{INSTRUCTOR_NAME}</b>
          <small>{guiding ? "Walking you through it" : "Your instructor"}</small>
        </span>
      </button>
      {open ? (
        <section className={styles.coachPanel} data-follow={say?.follow ? "" : undefined} aria-live="polite" aria-label={`${INSTRUCTOR_NAME}, your instructor`}>
          <header>
            <RayFace />
            <p>
              <b>{INSTRUCTOR_NAME}</b>
              <small>{guiding ? "Walking you through it" : "Instructor"}</small>
            </p>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}>
              <X aria-hidden="true" size={16} />
            </button>
          </header>
          <div className={styles.coachSay}>
            {say?.reading ? (
              <p className={styles.coachRead}>
                {say.text ? <>{say.reading}.</> : <>You read <b>{say.reading}</b>.</>}
                {say.meaning ? ` ${say.meaning}` : ""}
              </p>
            ) : null}
            {say ? <p>{say.reading ? <b>Next: </b> : say.opening ? <b>Not sure where to start? </b> : null}{say.next.text}</p> : <p>Stuck? I can give you a hint, or walk you through this call one test at a time.</p>}
          </div>
          <div className={styles.coachActions}>
            {say?.next.test ? (
              <button type="button" onClick={() => { if (say.opening) onTaken(say.next); place(say.next); }}>
                {"a" in say.next.test && "b" in say.next.test ? "Put my leads there" : "Show me there"}
              </button>
            ) : null}
            {guiding ? (
              <button type="button" onClick={() => setGuiding(false)}>
                Stop walking me through
              </button>
            ) : (
              <>
                <button type="button" onClick={hint}>Give me a hint</button>
                <button type="button" className={styles.coachMain} onClick={walk}>Walk me through it</button>
              </>
            )}
            {onWatch ? (
              <button type="button" onClick={onWatch} data-cta="hvac-lab-ray-solve">
                Watch me solve it
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Ray: a service instructor in a white hard hat, drawn plain and friendly. */
export function RayFace() {
  return (
    <svg viewBox="0 0 48 48" className={styles.coachFace} aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#2f4a63" />
      <path d="M8 48c1-9 7-13 16-13s15 4 16 13z" fill="#d9a441" />
      <path d="M19 36l5 5 5-5" fill="#f3efe4" />
      <ellipse cx="24" cy="25" rx="10" ry="11.5" fill="#e8b48a" />
      <ellipse cx="13.6" cy="26" rx="2" ry="3" fill="#dca37a" />
      <ellipse cx="34.4" cy="26" rx="2" ry="3" fill="#dca37a" />
      <path d="M17.5 30.5q6.5 4 13 0q-1.2 4.5-6.5 4.5t-6.5-4.5z" fill="#6b4a2e" />
      <path d="M19.5 29q4.5-2 9 0" stroke="#6b4a2e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="20" cy="24.5" r="1.4" fill="#2a2018" />
      <circle cx="28" cy="24.5" r="1.4" fill="#2a2018" />
      <path d="M17.5 21.5q2.5-1.6 5 0M25.5 21.5q2.5-1.6 5 0" stroke="#6b4a2e" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M11.5 19.5q0-11 12.5-11t12.5 11z" fill="#f4f2ec" />
      <path d="M9 19.5h30q1 0 1 1.3t-1 1.3H9q-1 0-1-1.3t1-1.3z" fill="#e2dfd6" />
      <path d="M22.5 9.2h3v10h-3z" fill="#e2dfd6" />
    </svg>
  );
}
