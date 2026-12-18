import type { Metadata } from "next";
import { UtahOwnersGroupCard } from "@/shared/components/site/UtahOwnersGroupCard";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SourceLine } from "@/shared/components/resources/exam-prep/SourceLine";
import { ExamUpdatesSignup } from "@/shared/components/resources/exam-prep/ExamUpdatesSignup";
import { RelatedGrid, ToolHero, ToolPageShell } from "@/shared/components/resources/tools/ToolGuide";
import {
  EXAM_BLUEPRINTS,
  practiceTopicPath,
  type UtahExamId,
} from "@/shared/lib/resources/exam-prep/blueprints";
import { questionsFor } from "@/shared/lib/resources/exam-prep/questions";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { UTAH_CONTRACTOR_LICENSE_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /utah/practice-exam/<exam>/<topic>: every practice question for one exam
 * area as plain, readable HTML (the interactive exam renders questions only
 * after a click, so search engines and print need this page). Answers sit in
 * native <details>, so a reader can test themselves without any script.
 * Only topics with questions are built; any other path is a 404.
 */

export const dynamicParams = false;

const LETTERS = ["A", "B", "C", "D", "E"];

export function generateStaticParams() {
  return (Object.keys(EXAM_BLUEPRINTS) as UtahExamId[]).flatMap((exam) => {
    const bank = questionsFor(exam);
    return EXAM_BLUEPRINTS[exam].topics
      .filter((topic) => bank.some((item) => item.topic === topic.id))
      .map((topic) => ({ exam, topic: topic.id }));
  });
}

type Params = { exam: string; topic: string };

function resolve(params: Params) {
  const blueprint = EXAM_BLUEPRINTS[params.exam as UtahExamId];
  if (!blueprint) return null;
  const topic = blueprint.topics.find((entry) => entry.id === params.topic);
  if (!topic) return null;
  const items = questionsFor(blueprint.id).filter((item) => item.topic === topic.id);
  if (items.length === 0) return null;
  return { blueprint, topic, items };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const found = resolve(await params);
  if (!found) return {};
  const { blueprint, topic, items } = found;
  const title = `Utah ${blueprint.short}: ${topic.label} practice questions`;
  const description = `${items.length} free practice questions on ${topic.label.toLowerCase()} for the ${blueprint.name}, each with the answer, why, and the source. ${topic.label} is about ${topic.examQuestions} of the exam's ${blueprint.questions} questions.`;
  return { title, description, ...buildPublicSocialMetadata({ path: practiceTopicPath(blueprint.id, topic.id), title, description }) };
}

export default async function PracticeTopicPage({ params }: { params: Promise<Params> }) {
  const found = resolve(await params);
  if (!found) notFound();
  const { blueprint, topic, items } = found;
  const path = practiceTopicPath(blueprint.id, topic.id);
  const url = `${PUBLIC_SITE_ORIGIN}${path}`;
  const bank = questionsFor(blueprint.id);
  const siblings = blueprint.topics.filter((entry) => entry.id !== topic.id && bank.some((item) => item.topic === entry.id));

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: `${blueprint.name}: ${topic.label} practice questions`,
              url,
              isAccessibleForFree: true,
              about: { "@type": "State", name: "Utah" },
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}/resources` },
                { "@type": "ListItem", position: 2, name: "Utah practice exam", item: `${PUBLIC_SITE_ORIGIN}${UTAH_PRACTICE_EXAM_PATH}` },
                { "@type": "ListItem", position: 3, name: `${blueprint.short}: ${topic.label}`, item: url },
              ],
            },
          ],
        }}
      />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        trail={[
          { label: "Free tools", href: "/resources" },
          { label: "Utah practice exam", href: UTAH_PRACTICE_EXAM_PATH },
        ]}
        crumb={`${blueprint.short}: ${topic.label}`}
        eyebrow={`${blueprint.name} · ${topic.label}`}
        title={`${topic.label}: ${items.length} practice questions`}
        question={`${items.length} practice questions on ${topic.label}, with the answer and its source under each one.`}
        lead={
          <p>
            {topic.label} is about {topic.examQuestions} of the {blueprint.questions} questions on the {blueprint.name}.
            These are our own questions, written from {topic.writtenFrom}. On the real exam, this area draws on {topic.references}. Try each one, then open the answer to see why
            and where it comes from. For a timed, scored version,{" "}
            <Link href={`${UTAH_PRACTICE_EXAM_PATH}#practice`} className="font-medium text-[#77591B] underline-offset-4 hover:underline">
              take the practice exam
            </Link>
            .
          </p>
        }
        updated={{ iso: "2026-11-29T00:00:00.000Z", label: "November 29, 2026" }}
        facts={["Answer and source for every question", "Not real exam questions", "Free"]}
        jumpLinks={[{ href: "#questions", label: "Questions" }]}
      />

      <section id="questions" aria-label="Practice questions" className="mx-auto max-w-4xl scroll-mt-24 px-4 sm:px-8">
        <ol className="space-y-4">
          {items.map((item, index) => (
            <li key={item.id} id={item.id} className="scroll-mt-24 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold leading-snug text-[#0A0A0A] sm:text-[17px]">
                <span className="mr-1.5 tabular-nums text-[#77591B]">{index + 1}.</span>
                {item.question}
              </h2>
              <ul className="mt-3 space-y-1.5 text-[15px] text-stone-700">
                {item.choices.map((choice, choiceIndex) => (
                  <li key={choice} className="flex gap-2">
                    <span className="w-5 shrink-0 font-semibold text-stone-500">{LETTERS[choiceIndex]}</span>
                    {choice}
                  </li>
                ))}
              </ul>
              <details className="mt-3">
                <summary className="cursor-pointer select-none text-sm font-semibold text-[#77591B] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50">
                  Show the answer
                </summary>
                <div className="mt-2 rounded-xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200">
                  <p className="text-sm font-semibold text-stone-900">
                    {LETTERS[item.answer]}. {item.choices[item.answer]}
                  </p>
                  <p className="mt-1 text-[15px] leading-relaxed text-stone-700">{item.explain}</p>
                  <SourceLine item={item} />
                </div>
              </details>
            </li>
          ))}
        </ol>

        <div className="mt-10">
          <ExamUpdatesSignup />
        </div>

        {siblings.length > 0 ? (
          <nav aria-label="Other topics" className="mt-10">
            <h2 className="text-base font-semibold text-[#0A0A0A]">More {blueprint.short} topics</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {siblings.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={practiceTopicPath(blueprint.id, entry.id)}
                    className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-900 hover:border-[#C2A05A]"
                  >
                    {entry.label}
                    <span className="text-xs tabular-nums text-stone-500">{bank.filter((item) => item.topic === entry.id).length} questions</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </section>

      <div className="mx-auto max-w-[90rem] px-4 pb-6 sm:px-8 lg:px-12">
        <UtahOwnersGroupCard placement="exam-topic" className="mb-8" />
        <RelatedGrid
          title="Keep going"
          links={[
            { href: UTAH_PRACTICE_EXAM_PATH, title: "Utah practice exam", text: "Timed practice exams, study by topic, missed questions." },
            { href: UTAH_HVAC_LICENSE_PATH, title: "Utah HVAC license (H100)", text: "Experience, gas certificate, exams and the S350 change." },
            { href: UTAH_CONTRACTOR_LICENSE_PATH, title: "Utah contractor license", text: "The courses, insurance, qualifier and renewal." },
          ]}
        />
      </div>
    </ToolPageShell>
  );
}
