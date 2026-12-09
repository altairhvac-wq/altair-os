import type { Epa608ExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { EPA608_EXAM_IDS } from "@/shared/lib/resources/exam-prep/epa608";
import { epa608QuestionsFor } from "@/shared/lib/resources/exam-prep/epa608-questions";

/**
 * One EPA 608 section's practice questions as static JSON, fetched by the
 * practice test only when someone starts studying, so the page itself stays
 * light on a phone. Built once at build time; not meant to be indexed (the
 * section pages hold the crawlable questions).
 */

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return EPA608_EXAM_IDS.map((exam) => ({ exam }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  if (!EPA608_EXAM_IDS.includes(exam as Epa608ExamId)) return new Response("Not found", { status: 404 });
  return Response.json(epa608QuestionsFor(exam as Epa608ExamId), {
    headers: { "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
