import type { PracticeQuestionItem } from "@/shared/lib/resources/exam-prep/blueprints";

/** Under each answer: the quoted law, or the formula, topic or code section it rests on. Server-safe. */
const BASIS_LABEL: Record<PracticeQuestionItem["basis"], string> = {
  law: "",
  calc: "Formula",
  general: "Topic",
  code: "Look it up in",
};

export function SourceLine({ item }: { readonly item: PracticeQuestionItem }) {
  if (item.basis === "law" && item.quote) {
    return (
      <figure className="mt-3 border-l-2 border-[#C2A05A] pl-3">
        <blockquote className="text-[13.5px] italic leading-relaxed text-stone-600">&ldquo;{item.quote}&rdquo;</blockquote>
        <figcaption className="mt-1 text-xs font-semibold text-stone-500">{item.cite}</figcaption>
      </figure>
    );
  }
  return (
    <p className="mt-3 border-l-2 border-[#C2A05A] pl-3 text-xs font-semibold text-stone-500">
      {BASIS_LABEL[item.basis]}: <span className="font-normal text-stone-600">{item.cite}</span>
    </p>
  );
}
