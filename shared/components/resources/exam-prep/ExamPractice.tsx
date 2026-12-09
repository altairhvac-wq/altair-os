"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CheckCircle2, Clock, RotateCcw, Target, XCircle } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { SourceLine } from "./SourceLine";
import {
  EXAM_BLUEPRINTS,
  type ExamBlueprint,
  type ExamId,
  type PracticeQuestionItem,
} from "@/shared/lib/resources/exam-prep/blueprints";

/**
 * The practice exam: three ways to study one exam's question bank. Built for
 * the Utah contractor exams and reused for the EPA Section 608 sections: the
 * page passes its own blueprints, the address its bank is fetched from and
 * its own storage key (the defaults are Utah's).
 *   - Practice exam: questions drawn in the real exam's blueprint proportions
 *     from every area we have questions for, timed at the real exam's pace,
 *     scored at the end against the 70% pass line.
 *   - Study by topic: untimed, the answer and its source shown right away.
 *   - Missed questions: every question this browser last answered wrong.
 *
 * ============ PROGRESS ============
 * Kept in this browser's localStorage only (no account, nothing sent to us):
 * per question, how often it was answered and whether the last try was
 * right; and the last practice-exam scores. Every read and write is wrapped,
 * so a private window or blocked storage just starts fresh.
 *
 * Choices are shuffled when a session starts (client only, after a click),
 * so a reader learns the answer, not its letter.
 */

type Mode = "exam" | "study" | "missed";
type Progress = {
  readonly q: Record<string, { readonly n: number; readonly ok: number; readonly last: 0 | 1 }>;
  readonly runs: readonly { readonly exam: ExamId; readonly at: string; readonly pct: number; readonly n: number }[];
};
type SessionQuestion = { readonly item: PracticeQuestionItem; readonly order: readonly number[] };
type Session = {
  readonly exam: ExamId;
  readonly mode: Mode;
  readonly title: string;
  readonly questions: readonly SessionQuestion[];
  readonly endsAt: number | null;
};

const UTAH_STORAGE_KEY = "altair_utah_exam_prep_v1";
const UTAH_BLUEPRINTS: readonly ExamBlueprint[] = Object.values(EXAM_BLUEPRINTS);
const EMPTY: Progress = { q: {}, runs: [] };
const LETTERS = ["A", "B", "C", "D", "E", "F"];

function loadProgress(storageKey: string): Progress {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Progress;
    return { q: parsed.q ?? {}, runs: Array.isArray(parsed.runs) ? parsed.runs.slice(-20) : [] };
  } catch {
    return EMPTY;
  }
}

function saveProgress(storageKey: string, progress: Progress) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    // Storage blocked or full: progress just isn't kept.
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toSession(items: readonly PracticeQuestionItem[]): SessionQuestion[] {
  return items.map((item) => ({ item, order: shuffle(item.choices.map((_, index) => index)) }));
}

/** The practice exam: each area's real share, capped by what the bank holds. */
function examDraw(blueprint: ExamBlueprint, bank: readonly PracticeQuestionItem[]) {
  if (blueprint.draw === "random") {
    // No published share per topic: the real exam's length, drawn across the whole bank.
    const all = shuffle(bank).slice(0, blueprint.questions);
    return { picked: all, covered: [], minutes: Math.max(5, Math.round((blueprint.minutes * all.length) / blueprint.questions)) };
  }
  const picked: PracticeQuestionItem[] = [];
  const covered: { label: string; take: number; of: number }[] = [];
  for (const topic of blueprint.topics) {
    const pool = bank.filter((item) => item.topic === topic.id);
    if (pool.length === 0) continue;
    const take = Math.min(topic.examQuestions, pool.length);
    picked.push(...shuffle(pool).slice(0, take));
    covered.push({ label: topic.label, take, of: topic.examQuestions });
  }
  const minutes = Math.max(5, Math.round((blueprint.minutes * picked.length) / blueprint.questions));
  return { picked: shuffle(picked), covered, minutes };
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const primaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0d0f0c] px-5 text-sm font-semibold text-[#fff9ea] transition-colors hover:bg-[#262a24] disabled:opacity-40 ${focusRing}`;
const secondaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-800 transition-colors hover:border-[#C2A05A] disabled:opacity-40 ${focusRing}`;

/** What the menu needs about each question: no text, so the page stays light. */
export type QuestionIndexEntry = { readonly id: string; readonly topic: string };

export function ExamPractice({
  questionIndex,
  blueprints = UTAH_BLUEPRINTS,
  bankBase = "/utah/practice-exam/bank",
  storageKey = UTAH_STORAGE_KEY,
  trackPrefix = "utah-exam",
}: {
  readonly questionIndex: Partial<Record<ExamId, readonly QuestionIndexEntry[]>>;
  /** The exams this page offers, in the order of their buttons. */
  readonly blueprints?: readonly ExamBlueprint[];
  /** Where an exam's questions are fetched from: `${bankBase}/<exam id>`. */
  readonly bankBase?: string;
  readonly storageKey?: string;
  readonly trackPrefix?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loaded = useRef<Partial<Record<ExamId, PracticeQuestionItem[]>>>({});
  const loadBank = async (exam: ExamId): Promise<PracticeQuestionItem[]> => {
    const cached = loaded.current[exam];
    if (cached) return cached;
    const response = await fetch(`${bankBase}/${exam}`);
    if (!response.ok) throw new Error(String(response.status));
    const items = (await response.json()) as PracticeQuestionItem[];
    loaded.current[exam] = items;
    return items;
  };
  const [examId, setExamId] = useState<ExamId>(blueprints[0].id);
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const [session, setSession] = useState<Session | null>(null);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const topRef = useRef<HTMLDivElement>(null);

  // Progress lives in the browser: read it once mounted (the server renders the empty state).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage once after mount
    setProgress(loadProgress(storageKey));
  }, [storageKey]);

  const blueprint = blueprints.find((entry) => entry.id === examId) ?? blueprints[0];
  const bank = useMemo(() => questionIndex[examId] ?? [], [questionIndex, examId]);
  const missed = useMemo(() => bank.filter((item) => progress.q[item.id]?.last === 0), [bank, progress]);
  const answeredHere = bank.filter((item) => progress.q[item.id]).length;
  const plan = useMemo(() => {
    if (blueprint.draw === "random") {
      const count = Math.min(blueprint.questions, bank.length);
      return { covered: [], count, minutes: Math.max(5, Math.round((blueprint.minutes * count) / blueprint.questions)) };
    }
    const covered = blueprint.topics.filter((topic) => bank.some((item) => item.topic === topic.id));
    const count = covered.reduce((sum, topic) => sum + Math.min(topic.examQuestions, bank.filter((item) => item.topic === topic.id).length), 0);
    return { covered, count, minutes: Math.max(5, Math.round((blueprint.minutes * count) / blueprint.questions)) };
  }, [blueprint, bank]);
  const lastRuns = progress.runs.filter((run) => run.exam === examId).slice(-3).reverse();

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const begin = async (mode: Mode, topicId?: string) => {
    let full: PracticeQuestionItem[];
    setLoadError(false);
    setLoading(true);
    try {
      full = await loadBank(examId);
    } catch {
      setLoadError(true);
      setLoading(false);
      return;
    }
    setLoading(false);
    let items: readonly PracticeQuestionItem[];
    let title: string;
    let endsAt: number | null = null;
    if (mode === "exam") {
      const { picked, minutes } = examDraw(blueprint, full);
      items = picked;
      title = `${blueprint.short}: practice exam`;
      endsAt = Date.now() + minutes * 60_000;
    } else if (mode === "missed") {
      const missedIds = new Set(missed.map((entry) => entry.id));
      items = shuffle(full.filter((item) => missedIds.has(item.id)));
      title = "Questions you missed";
    } else {
      const topic = blueprint.topics.find((entry) => entry.id === topicId);
      items = shuffle(full.filter((item) => item.topic === topicId));
      title = `Study: ${topic?.label ?? "topic"}`;
    }
    if (items.length === 0) return;
    trackEngagement("calculator_used", `${trackPrefix}-${examId}`.slice(0, 64));
    setSession({ exam: examId, mode, title, questions: toSession(items), endsAt });
    setIndex(0);
    setPicks({});
    setFinished(false);
    setNow(Date.now());
    scrollTop();
  };

  const record = useCallback((results: readonly { id: string; ok: boolean }[], run?: Progress["runs"][number]) => {
    setProgress((previous) => {
      const q = { ...previous.q };
      for (const result of results) {
        const before = q[result.id] ?? { n: 0, ok: 0, last: 0 as const };
        q[result.id] = { n: before.n + 1, ok: before.ok + (result.ok ? 1 : 0), last: result.ok ? 1 : 0 };
      }
      const next: Progress = { q, runs: run ? [...previous.runs, run].slice(-20) : previous.runs };
      saveProgress(storageKey, next);
      return next;
    });
  }, [storageKey]);

  const finish = useCallback(() => {
    if (!session || finished) return;
    if (session.mode === "exam") {
      const results = session.questions.map(({ item }) => ({ id: item.id, ok: picks[item.id] === item.answer }));
      const pct = Math.round((results.filter((result) => result.ok).length / results.length) * 100);
      record(results, { exam: session.exam, at: new Date().toISOString(), pct, n: results.length });
    }
    setFinished(true);
    scrollTop();
  }, [session, finished, picks, record]);

  // The exam clock: tick each second, submit at zero.
  useEffect(() => {
    if (!session?.endsAt || finished) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (session.endsAt !== null && t >= session.endsAt) finish();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, finished, finish]);

  // ------------------------------------------------------------ the session
  if (session) {
    const current = session.questions[index];
    const total = session.questions.length;
    const answered = Object.keys(picks).length;
    const correctCount = session.questions.filter(({ item }) => picks[item.id] === item.answer).length;

    if (finished) {
      const pct = Math.round((correctCount / total) * 100);
      const examBlueprint = blueprints.find((entry) => entry.id === session.exam) ?? blueprint;
      const byTopic = examBlueprint.topics
        .map((topic) => {
          const inTopic = session.questions.filter(({ item }) => item.topic === topic.id);
          return { topic, n: inTopic.length, ok: inTopic.filter(({ item }) => picks[item.id] === item.answer).length };
        })
        .filter((row) => row.n > 0);
      const passed = pct >= examBlueprint.passPct;
      return (
        <div ref={topRef} className="scroll-mt-24 space-y-5">
          <div className={`rounded-2xl p-6 ring-1 ring-inset ${session.mode === "exam" ? (passed ? "bg-emerald-50 ring-emerald-200" : "bg-amber-50 ring-amber-200") : "bg-stone-50 ring-stone-200"}`}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600">{session.title}</p>
            <p className="mt-2 text-4xl font-semibold tabular-nums tracking-tight text-[#0A0A0A]">{pct}%</p>
            <p className="mt-1 text-sm text-stone-700">
              {correctCount} of {total} right
              {session.mode === "exam" ? ` · ${passed ? "above" : "below"} the ${examBlueprint.passPct}% pass line` : ""}
              {session.mode === "exam" && answered < total ? ` · ${total - answered} left blank` : ""}
            </p>
            {byTopic.length > 1 ? (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {byTopic.map((row) => (
                  <li key={row.topic.id} className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 text-sm">
                    <span className="text-stone-800">{row.topic.label}</span>
                    <span className="tabular-nums font-semibold text-stone-900">
                      {row.ok}/{row.n}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className={primaryButton} onClick={() => setSession(null)}>
                Back to the menu
              </button>
            </div>
          </div>
          <h3 className="text-lg font-semibold text-[#0A0A0A]">Review every question</h3>
          <ol className="space-y-3">
            {session.questions.map(({ item, order }, questionIndex) => (
              <ReviewCard key={item.id} item={item} order={order} picked={picks[item.id]} number={questionIndex + 1} />
            ))}
          </ol>
        </div>
      );
    }

    const pickedOriginal = picks[current.item.id];
    const revealed = session.mode !== "exam" && pickedOriginal !== undefined;
    const remaining = session.endsAt !== null ? session.endsAt - now : null;

    const choose = (original: number) => {
      if (revealed) return;
      setPicks((previous) => ({ ...previous, [current.item.id]: original }));
      if (session.mode !== "exam") record([{ id: current.item.id, ok: original === current.item.answer }]);
    };

    return (
      <div ref={topRef} className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3 ring-1 ring-inset ring-stone-200">
          <p className="text-sm font-semibold text-stone-900">{session.title}</p>
          <div className="flex items-center gap-4 text-sm tabular-nums text-stone-700">
            <span>
              Question {index + 1} of {total}
            </span>
            {remaining !== null ? (
              <span className={`inline-flex items-center gap-1 font-semibold ${remaining < 5 * 60_000 ? "text-red-700" : "text-stone-900"}`} aria-live="off">
                <Clock aria-hidden="true" className="h-4 w-4" />
                {formatClock(remaining)}
              </span>
            ) : (
              <span>
                {correctCount}/{answered} right
              </span>
            )}
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
          <div className="h-full rounded-full bg-[#A4823A] transition-all" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>

        <fieldset className="mt-5">
          <legend className="text-[17px] font-semibold leading-snug text-[#0A0A0A] sm:text-lg">{current.item.question}</legend>
          <div className="mt-4 space-y-2">
            {current.order.map((original, position) => {
              const selected = pickedOriginal === original;
              const isRight = original === current.item.answer;
              let tone = "border-stone-300 bg-white hover:border-[#C2A05A]";
              if (selected && !revealed) tone = "border-[#0d0f0c] bg-stone-100";
              if (revealed && isRight) tone = "border-emerald-500 bg-emerald-50";
              if (revealed && selected && !isRight) tone = "border-red-400 bg-red-50";
              return (
                <button
                  key={original}
                  type="button"
                  aria-pressed={selected}
                  disabled={revealed}
                  onClick={() => choose(original)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-snug text-stone-900 transition-colors disabled:cursor-default ${tone} ${focusRing}`}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-900 text-[11px] font-semibold text-[#e8d9ac]">
                    {LETTERS[position]}
                  </span>
                  <span className="flex-1">{current.item.choices[original]}</span>
                  {revealed && isRight ? <CheckCircle2 aria-label="Correct answer" className="h-5 w-5 shrink-0 text-emerald-600" /> : null}
                  {revealed && selected && !isRight ? <XCircle aria-label="Your answer" className="h-5 w-5 shrink-0 text-red-600" /> : null}
                </button>
              );
            })}
          </div>
        </fieldset>

        {revealed ? <Explanation item={current.item} correct={pickedOriginal === current.item.answer} /> : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={secondaryButton} onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}>
            Previous
          </button>
          <div className="flex flex-wrap gap-2">
            {session.mode === "exam" ? (
              <button type="button" className={secondaryButton} onClick={finish}>
                Submit exam ({answered}/{total} answered)
              </button>
            ) : null}
            {index < total - 1 ? (
              <button
                type="button"
                className={primaryButton}
                onClick={() => setIndex((value) => Math.min(total - 1, value + 1))}
                disabled={session.mode !== "exam" && pickedOriginal === undefined}
              >
                Next question
              </button>
            ) : session.mode === "exam" ? null : (
              <button type="button" className={primaryButton} onClick={finish} disabled={pickedOriginal === undefined}>
                See my results
              </button>
            )}
          </div>
        </div>
        <p className="mt-4 text-center">
          <button type="button" onClick={() => setSession(null)} className={`text-sm text-stone-500 underline-offset-4 hover:underline ${focusRing}`}>
            Quit and go back
          </button>
        </p>
      </div>
    );
  }

  // ------------------------------------------------------------ the menu
  return (
    <div ref={topRef} className="scroll-mt-24 space-y-6">
      <div role="group" aria-label="Choose an exam" className="grid gap-2 sm:grid-cols-2">
        {blueprints.map((entry) => {
          const id = entry.id;
          const active = id === examId;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setExamId(id)}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${active ? "border-[#0d0f0c] bg-[#0d0f0c] text-[#fff9ea]" : "border-stone-300 bg-white text-stone-800 hover:border-[#C2A05A]"} ${focusRing}`}
            >
              <span className="block text-sm font-semibold">{entry.name}</span>
              <span className={`mt-0.5 block text-[13px] ${active ? "text-[#c9bfae]" : "text-stone-600"}`}>
                {entry.questions} questions · {entry.paceIsOurs ? `${entry.minutes} min practice pace` : entry.minutes / 60 >= 1 ? `${entry.minutes / 60} hours` : `${entry.minutes} min`} · {entry.passPct}% to pass · {(questionIndex[id] ?? []).length} practice questions so far
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <ModeCard
          icon={<Target aria-hidden="true" className="h-5 w-5" />}
          title="Practice exam"
          text={
            blueprint.paceIsOurs
              ? `${plan.count} questions in ${plan.minutes} minutes, the length of this section on the real test. Scored at the end against the ${blueprint.passPct}% pass line.`
              : `${plan.count} questions in ${plan.minutes} minutes, the real exam's pace, mixed like the real exam. Scored at the end.`
          }
          note={
            blueprint.draw === "random"
              ? `Drawn at random from all ${bank.length} practice questions for this section.`
              : `Covers ${plan.covered.map((topic) => topic.label.toLowerCase()).join(", ")}: ${plan.count} of the real ${blueprint.questions}.`
          }
          action={loading ? "Loading…" : "Start the practice exam"}
          onClick={() => void begin("exam")}
          disabled={plan.count === 0 || loading}
        />
        <ModeCard
          icon={<BookOpen aria-hidden="true" className="h-5 w-5" />}
          title="Study by topic"
          text="No clock. See the answer, why, and the exact rule it comes from after each question."
          note="Pick a topic below."
          action="Choose a topic below"
          onClick={() => document.getElementById("exam-topics")?.scrollIntoView({ behavior: "smooth" })}
        />
        <ModeCard
          icon={<RotateCcw aria-hidden="true" className="h-5 w-5" />}
          title="Missed questions"
          text="Every question you got wrong last time, until you get it right."
          note={answeredHere > 0 ? `${missed.length} to review · ${answeredHere} of ${bank.length} answered on this device.` : "Saved on this device as you study."}
          action={missed.length > 0 ? `Review ${missed.length} missed` : "Nothing missed yet"}
          onClick={() => void begin("missed")}
          disabled={missed.length === 0 || loading}
        />
      </div>

      {loadError ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-inset ring-red-200">
          The questions could not be loaded. Check your connection and try again.
        </p>
      ) : null}

      {lastRuns.length > 0 ? (
        <p className="text-sm text-stone-600">
          Your last practice exams on this device:{" "}
          {lastRuns.map((run, runIndex) => (
            <span key={run.at} className="tabular-nums">
              {runIndex > 0 ? " · " : null}
              <strong className={run.pct >= blueprint.passPct ? "text-emerald-700" : "text-stone-900"}>{run.pct}%</strong> ({run.n} questions)
            </span>
          ))}
        </p>
      ) : null}

      <div id="exam-topics" className="scroll-mt-24">
        <h3 className="text-base font-semibold text-[#0A0A0A]">Study by topic: {blueprint.name}</h3>
        <p className="mt-1 text-sm text-stone-600">
          {blueprint.topicsNote ??
            "Each area with its share of the real exam. Areas without questions yet are written from books we are still working from; they open as they are added."}
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {blueprint.topics.map((topic) => {
            const inBank = bank.filter((item) => item.topic === topic.id);
            const done = inBank.filter((item) => progress.q[item.id]?.last === 1).length;
            const ready = inBank.length > 0;
            return (
              <li key={topic.id}>
                <button
                  type="button"
                  disabled={!ready || loading}
                  onClick={() => void begin("study", topic.id)}
                  className={`flex h-full w-full flex-col rounded-xl border px-4 py-3 text-left transition-colors ${ready ? "border-stone-300 bg-white hover:border-[#C2A05A]" : "cursor-default border-dashed border-stone-300 bg-stone-50"} ${focusRing}`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className={`text-sm font-semibold ${ready ? "text-stone-900" : "text-stone-500"}`}>{topic.label}</span>
                    {blueprint.draw === "random" ? null : <span className="shrink-0 text-xs tabular-nums text-stone-500">{topic.examQuestions} on the exam</span>}
                  </span>
                  <span className="mt-1 text-[13px] text-stone-500">{topic.references}</span>
                  <span className={`mt-2 text-[13px] font-semibold ${ready ? "text-[#77591B]" : "text-stone-400"}`}>
                    {ready ? `${inBank.length} questions · ${done} right last time` : "Coming"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ModeCard({
  icon,
  title,
  text,
  note,
  action,
  onClick,
  disabled,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly text: string;
  readonly note: string;
  readonly action: string;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0d0f0c] text-[#e8d9ac]">{icon}</span>
      <p className="mt-3 text-base font-semibold text-[#0A0A0A]">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{text}</p>
      <p className="mt-2 text-[13px] leading-snug text-stone-500">{note}</p>
      <div className="mt-auto pt-4">
        <button type="button" className={`${primaryButton} w-full`} onClick={onClick} disabled={disabled}>
          {action}
        </button>
      </div>
    </div>
  );
}

function Explanation({ item, correct }: { readonly item: PracticeQuestionItem; readonly correct: boolean }) {
  return (
    <div className={`mt-4 rounded-xl p-4 ring-1 ring-inset ${correct ? "bg-emerald-50 ring-emerald-200" : "bg-red-50/70 ring-red-200"}`} aria-live="polite">
      <p className="text-sm font-semibold text-stone-900">{correct ? "Correct." : `Not quite. The answer is: ${item.choices[item.answer]}`}</p>
      <p className="mt-1 text-[15px] leading-relaxed text-stone-700">{item.explain}</p>
      <SourceLine item={item} />
    </div>
  );
}

function ReviewCard({
  item,
  order,
  picked,
  number,
}: {
  readonly item: PracticeQuestionItem;
  readonly order: readonly number[];
  readonly picked: number | undefined;
  readonly number: number;
}) {
  const correct = picked === item.answer;
  return (
    <li className="rounded-xl bg-white p-4 ring-1 ring-inset ring-stone-200">
      <p className="flex gap-2 font-semibold text-stone-900">
        {correct ? (
          <CheckCircle2 aria-label="Right" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        ) : (
          <XCircle aria-label={picked === undefined ? "Left blank" : "Wrong"} className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        )}
        <span>
          {number}. {item.question}
        </span>
      </p>
      <ul className="mt-2 space-y-1 pl-7 text-[14.5px]">
        {order.map((original, position) => (
          <li
            key={original}
            className={original === item.answer ? "font-semibold text-emerald-800" : original === picked ? "text-red-700 line-through" : "text-stone-600"}
          >
            {LETTERS[position]}. {item.choices[original]}
          </li>
        ))}
      </ul>
      {picked === undefined ? <p className="mt-1 pl-7 text-[13px] text-stone-500">Left blank.</p> : null}
      <div className="pl-7">
        <Explanation item={item} correct={correct} />
      </div>
    </li>
  );
}

