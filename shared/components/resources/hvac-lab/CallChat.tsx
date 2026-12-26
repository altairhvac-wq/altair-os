"use client";

import { ArrowUp, Check, Mouse, Phone, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { BaseFault } from "@/shared/lib/hvac-lab/kit";
import { clipFor } from "@/shared/lib/hvac-lab/voices";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";

/**
 * The service call as a conversation: the customer says what's wrong, the
 * technician takes a first guess, and when the heat is back on the technician
 * tells the customer what it was. Nothing typed here leaves the browser.
 */

type Part = "arrive" | "again" | "tell";
type Props = {
  readonly fault: BaseFault;
  readonly part: Part;
  readonly guess: string;
  readonly told: string;
  /** What the tech sees once it works again (the kit says it from the unit's state). */
  readonly repaired: string;
  readonly onGuess: (words: string) => void;
  readonly onTold: (words: string) => void;
  readonly onClose: () => void;
  readonly onAnother: () => void;
  /** Opens the call report: offered once the customer has been told. */
  readonly onReport?: () => void;
  /** The Lab's sound is off: the caller types instead of talking. */
  readonly quiet?: boolean;
  /** A friend dared this player with a score on this call: said under the dispatch line as the call opens. */
  readonly dare?: string;
};

export function CallChat({ fault, part, guess, told, repaired, onGuess, onTold, onClose, onAnother, onReport, quiet = false, dare }: Props) {
  const kit = useKit();
  const customer = kit.customer;
  const caller = customer.caller(fault as never);
  const total = caller.lines.length + 1;
  // Three ways to tell the customer (2026-12-24: it took typing on a phone keyboard to finish a call). One says it well;
  // the others are the two ways techs get it wrong: shop talk, and saying nothing. The order changes from call to call.
  const ways = useMemo(() => {
    const all = [customer.say(fault as never) as string, `${fault.name}. ${fault.fix}`, "You\u2019re all set. It\u2019s running now."].filter(Boolean);
    const turn = (kit.callNumber(fault.id) as number) % all.length;
    return [...all.slice(turn), ...all.slice(0, turn)];
  }, [customer, fault, kit]);
  const [shown, setShown] = useState(part === "arrive" && !guess ? 1 : total);
  const [words, setWords] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const go = useRef<HTMLButtonElement>(null);

  // The messages come in one at a time, the way they do on a phone. With the
  // sound on, the caller says each one (2026-12-17) and the next waits until
  // they finish; if a clip can't play (sound off, no tap yet, slow network)
  // the old pace takes over, so the call never stalls.
  const voice = useRef<HTMLAudioElement | null>(null);
  const say = (words: string, then: () => void, pace: number) => {
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      then();
    };
    const fallback = window.setTimeout(next, pace);
    // A unit still in testing has no recorded voices: its caller types.
    if (quiet || !customer.voiced || typeof Audio === "undefined") return () => window.clearTimeout(fallback);
    window.clearTimeout(fallback);
    const audio = new Audio(clipFor(caller.name, words));
    voice.current?.pause();
    voice.current = audio;
    let guard = window.setTimeout(next, 12_000);
    audio.onended = () => {
      window.clearTimeout(guard);
      guard = window.setTimeout(next, 350);
    };
    audio.onerror = () => {
      window.clearTimeout(guard);
      guard = window.setTimeout(next, pace);
    };
    audio.play().catch(() => {
      window.clearTimeout(guard);
      guard = window.setTimeout(next, pace);
    });
    return () => {
      window.clearTimeout(guard);
      audio.onended = audio.onerror = null;
      audio.pause();
    };
  };
  useEffect(() => {
    if (shown > total || part !== "arrive" || guess) return;
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const line = caller.lines[shown - 1];
    if (!line) return;
    return say(line, () => setShown((n) => Math.min(total, n + 1)), quick ? 0 : 650);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clip per line shown
  }, [shown]);
  useEffect(() => {
    if (part !== "tell") return;
    return say(told ? customer.thanksDone : customer.thanksAsk, () => undefined, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clip per step of the thank-you
  }, [part, Boolean(told)]);
  useEffect(() => () => voice.current?.pause(), []);
  useEffect(() => {
    if (quiet) voice.current?.pause();
  }, [quiet]);
  // The first guesses come up with the second line, so nobody waits out the whole call to start (it took 15 seconds).
  const asking = part === "arrive" ? !guess && shown >= Math.min(2, total) : part === "tell" && !told;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    // On a phone this would throw the keyboard over the message.
    if (asking) {
      if (window.matchMedia("(hover: hover)").matches) field.current?.focus({ preventScroll: true });
    }
    else if (part !== "tell" || told) go.current?.focus({ preventScroll: true });
  }, [asking, guess, part, shown, told]);

  const pickGuess = (text: string) => {
    setShown(total);
    onGuess(text);
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = words.trim();
    if (!text) return;
    setWords("");
    if (part === "tell") onTold(text);
    else pickGuess(text);
  };
  const back = told ? customer.readBack(told, fault as never) : null;

  return (
    <div className={styles.chatRoom}>
      <section className={styles.chat} role="group" aria-label={part === "tell" ? "Tell the customer" : "The service call"}>
        <header>
          <span className={styles.face} aria-hidden="true">
            {caller.name[0]}
          </span>
          <h2>
            {caller.name}
            <small>
              <Phone aria-hidden="true" size={12} /> Service call {kit.callNumber(fault.id)}
            </small>
          </h2>
          {part === "arrive" && !guess ? (
            <button type="button" className={styles.skip} onClick={onClose}>
              Skip
            </button>
          ) : (
            <button type="button" className={styles.skip} aria-label="Close the chat" onClick={onClose}>
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </header>

        <div className={styles.thread} aria-live="polite">
          {part === "arrive" ? <p className={styles.aside}>{caller.dispatch}</p> : null}
          {part === "arrive" && dare ? (
            <p className={styles.aside}>
              <b>{dare}</b>
            </p>
          ) : null}
          {caller.lines.slice(0, shown).map((line) => (
            <Them key={line}>{line}</Them>
          ))}
          {shown < total ? (
            <p className={`${styles.them} ${styles.typing}`} aria-hidden="true">
              <i />
              <i />
              <i />
            </p>
          ) : null}
          {shown >= total ? <p className={styles.aside}>{guess ? "Your first guess" : "Before you open it up, what's your first guess?"}</p> : null}
          {guess ? <p className={styles.you}>{guess}</p> : null}

          {part === "arrive" && guess ? (
            <div className={styles.howTo}>
              <p>Now go prove it.</p>
              <ul className={styles.withMouse}>
                <li>
                  <Mouse aria-hidden="true" size={17} className={styles.redMouse} /> <b>Left click</b> sets the red lead
                </li>
                <li>
                  <Mouse aria-hidden="true" size={17} className={styles.blackMouse} /> <b>Right click</b> sets the black lead
                </li>
                <li>Click the same spot again to take it off</li>
              </ul>
              <ul className={styles.withTouch}>
                <li>
                  <b>Tap</b> a terminal for the red lead, then one for the black
                </li>
                <li>Tap the same spot again to take it off, or a new spot to start over</li>
              </ul>
            </div>
          ) : null}

          {part === "tell" ? (
            <>
              <p className={styles.aside}>
                <Check aria-hidden="true" size={14} /> {repaired}
              </p>
              <Them>{customer.thanksAsk}</Them>
              {told ? <p className={styles.you}>{told}</p> : null}
            </>
          ) : null}
          {back ? (
            <>
              <Them>{customer.thanksDone}</Them>
              <div className={styles.review}>
                <h3>How that came across</h3>
                <ul>
                  <Told ok={back.named} yes="You said what was wrong" no="Say what was wrong" />
                  <Told ok={back.did} yes="You said what you did" no="Say what you did about it" />
                  <Told ok={back.next} yes="You said it's tested, or what to expect" no="Say you tested it, or what to watch for" />
                  {back.shop.length ? <Told ok={false} no={`Most customers won't know: ${back.shop.slice(0, 4).join(", ")}`} /> : null}
                </ul>
                <h3>One way to say it</h3>
                <p>{customer.say(fault as never)}</p>
              </div>
            </>
          ) : null}
          <div ref={end} />
        </div>

        {asking ? (
          <form onSubmit={send}>
            {part === "arrive" ? (
              <div className={styles.quick}>
                {customer.quick.map((q) => (
                  <button key={q} type="button" onClick={() => pickGuess(q)}>
                    {q}
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.ways} role="group" aria-label="Pick what you would say">
                {ways.map((w) => (
                  <button key={w} type="button" onClick={() => onTold(w)}>
                    {w}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.write}>
              {part === "tell" ? (
                <textarea
                  ref={field}
                  rows={1}
                  value={words}
                  maxLength={600}
                  aria-label="What you tell the customer"
                  placeholder="Or say it your own way"
                  onChange={(e) => setWords(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) send(e);
                  }}
                />
              ) : (
                <input ref={field} value={words} maxLength={160} aria-label="Your first guess" placeholder="Or type your guess" onChange={(e) => setWords(e.target.value)} />
              )}
              <button type="submit" aria-label="Send" disabled={!words.trim()}>
                <ArrowUp aria-hidden="true" size={19} />
              </button>
            </div>
          </form>
        ) : shown >= total ? (
          <footer>
            {part === "tell" ? (
              <>
                {onReport ? (
                  <>
                    <button ref={go} type="button" className={styles.gold} onClick={onReport}>
                      See your score
                    </button>
                    <button type="button" className={styles.plain} onClick={onAnother}>
                      Take another call
                    </button>
                  </>
                ) : (
                  <>
                    <button ref={go} type="button" className={styles.gold} onClick={onAnother}>
                      Take another call
                    </button>
                    <button type="button" className={styles.plain} onClick={onClose}>
                      Back to the {kit.noun}
                    </button>
                  </>
                )}
              </>
            ) : (
              <button ref={go} type="button" className={styles.gold} onClick={onClose}>
                {part === "arrive" ? `Go to the ${kit.noun}` : `Back to the ${kit.noun}`}
              </button>
            )}
          </footer>
        ) : null}
      </section>
    </div>
  );
}

const Them = ({ children }: { readonly children: ReactNode }) => <p className={styles.them}>{children}</p>;

function Told({ ok, yes = "", no }: { readonly ok: boolean; readonly yes?: string; readonly no: string }) {
  return <li className={ok ? styles.mark : styles.miss}>{ok ? yes : no}</li>;
}
