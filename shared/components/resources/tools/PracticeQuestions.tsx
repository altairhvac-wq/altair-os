/**
 * Self-check questions for the Utah license guides. Each answer is folded in
 * a native <details> (no script) and names the rule or document it comes
 * from, so a reader can check it against the source. These are our own
 * questions written from the rule text, not questions from any real exam.
 */

export type PracticeQuestion = {
  readonly question: string;
  readonly choices: readonly string[];
  /** Index into `choices`. */
  readonly answer: number;
  /** Why, and where it is written. */
  readonly explain: string;
};

const LETTERS = ["A", "B", "C", "D", "E"];

export function PracticeQuestions({ items }: { readonly items: readonly PracticeQuestion[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.question} className="rounded-xl bg-stone-50 p-4 ring-1 ring-inset ring-stone-200">
          <p className="font-semibold text-stone-900">
            <span className="mr-1.5 tabular-nums text-[#77591B]">{index + 1}.</span>
            {item.question}
          </p>
          <ul className="mt-2 space-y-1 text-[15px] text-stone-700">
            {item.choices.map((choice, choiceIndex) => (
              <li key={choice} className="flex gap-2">
                <span className="w-5 shrink-0 font-semibold text-stone-500">{LETTERS[choiceIndex]}</span>
                {choice}
              </li>
            ))}
          </ul>
          <details className="group mt-3">
            <summary className="cursor-pointer select-none text-sm font-semibold text-[#77591B] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50">
              Show the answer
            </summary>
            <p className="mt-2 text-[15px] leading-relaxed text-stone-700">
              <strong className="text-stone-900">
                {LETTERS[item.answer]}. {item.choices[item.answer]}
              </strong>{" "}
              {item.explain}
            </p>
          </details>
        </li>
      ))}
    </ol>
  );
}
