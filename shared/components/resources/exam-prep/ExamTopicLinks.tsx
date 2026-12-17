import Link from "next/link";
import { EXAM_BLUEPRINTS, practiceTopicPath, type UtahExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { questionsFor } from "@/shared/lib/resources/exam-prep/questions";

/**
 * "Study one topic" links to an exam's topic pages, for the license guides.
 * 2026-12-17 search audit: the topic pages were "discovered, not indexed" because only the exam's own
 * page linked to them; the license guides are the pages Google already sends people to.
 * Only topics with questions are listed, the same rule the topic pages' generateStaticParams uses.
 */
export function ExamTopicLinks({ exam, className }: { readonly exam: UtahExamId; readonly className?: string }) {
  const bank = questionsFor(exam);
  const topics = EXAM_BLUEPRINTS[exam].topics.filter((topic) => bank.some((item) => item.topic === topic.id));
  if (topics.length === 0) return null;
  return (
    <div className={className}>
      <p className="font-medium text-stone-800">Or study one topic:</p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
        {topics.map((topic) => (
          <li key={topic.id}>
            <Link
              href={practiceTopicPath(exam, topic.id)}
              className="font-medium text-[#77591B] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2"
            >
              {topic.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
