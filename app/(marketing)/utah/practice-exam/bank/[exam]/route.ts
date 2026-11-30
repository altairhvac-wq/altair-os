import { EXAM_BLUEPRINTS, type ExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { questionsFor } from "@/shared/lib/resources/exam-prep/questions";

/**
 * One exam's practice questions as static JSON, fetched by the practice exam
 * only when someone starts studying. Keeping the bank out of the page's HTML
 * keeps /utah/practice-exam light on a phone (the full bank is several
 * hundred KB). Built once at build time; not meant to be indexed.
 */

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return (Object.keys(EXAM_BLUEPRINTS) as ExamId[]).map((exam) => ({ exam }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  if (!(exam in EXAM_BLUEPRINTS)) return new Response("Not found", { status: 404 });
  return Response.json(questionsFor(exam as ExamId), {
    headers: { "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
