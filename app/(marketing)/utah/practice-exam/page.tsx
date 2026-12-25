import type { Metadata } from "next";
import { UtahOwnersGroupCard } from "@/shared/components/site/UtahOwnersGroupCard";
import Link from "next/link";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { ExamPractice } from "@/shared/components/resources/exam-prep/ExamPractice";
import { ExamUpdatesSignup } from "@/shared/components/resources/exam-prep/ExamUpdatesSignup";
import {
  BulletList,
  Callout,
  FaqList,
  GuideLayout,
  GuideSection,
  RelatedGrid,
  SourceList,
  ToolHero,
  ToolPageShell,
  type FaqItem,
  type Source,
} from "@/shared/components/resources/tools/ToolGuide";
import { BUSINESS_LAW_BLUEPRINT, HVAC_BLUEPRINT, practiceTopicPath, type ExamBlueprint } from "@/shared/lib/resources/exam-prep/blueprints";
import { questionsFor } from "@/shared/lib/resources/exam-prep/questions";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { UTAH_CONTRACTOR_LICENSE_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /utah/practice-exam: free practice for the two Prov exams a Utah HVAC
 * contractor takes (the Utah HVAC written exam and the UT Contractors
 * Business and Law exam). Owner 2026-11-29: "the best study guide / practice
 * exam possible"; he studies with it himself.
 *
 * The questions are our own, written from the open-book references Prov
 * lists, each citing and quoting the section it is written from (see
 * shared/lib/resources/exam-prep/blueprints.ts). Never real exam questions.
 * The engine is a client island; everything else renders on the server.
 */

const PATH = UTAH_PRACTICE_EXAM_PATH;
const TITLE = "Utah HVAC and Business & Law Practice Exam (Free)";
const H1 = "Free Utah HVAC and Business and Law practice exam";
const DESCRIPTION =
  "Free practice questions for Utah's HVAC (H100) exam and the Contractors Business and Law exam, built on Prov's published blueprint. Timed practice exams, topic study, every answer cited to the rule.";
const PUBLISHED = "2026-11-29T00:00:00.000Z";
const UPDATED_LABEL = "November 29, 2026";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: PATH, title: TITLE, description: DESCRIPTION }),
};

const hvacBank = questionsFor("hvac");
const blBank = questionsFor("business-law");
const totalQuestions = hvacBank.length + blBank.length;

const FAQ: readonly FaqItem[] = [
  {
    question: "Are these the real Utah exam questions?",
    answer:
      "No, and no honest study guide has them: Prov keeps its exam questions secure and candidates agree not to share them. These are our own questions, written from the same open-book references Prov lists for each area of the exam, in the proportions Prov publishes. Every answer names the section it comes from and quotes it, so you also learn where to find it in the book on exam day.",
  },
  {
    question: "What is on the Utah HVAC exam?",
    answer:
      "110 questions in 270 minutes, open book, 70% to pass, $85. By Prov's published outline: rules and law 25%, general knowledge 17%, systems and sizing 16%, plan reading 8%, piping, refrigeration systems, maintenance and math 7% each, and electrical 6%. Ten of the 110 are unscored pilot questions.",
  },
  {
    question: "What is on the Utah Business and Law exam?",
    answer:
      "60 questions in 120 minutes, open book, 70% to pass, $85: licensing 10, estimating and bidding 6, contract management 6, labor laws 6, financial management 6, project management 5, risk management 5, tax laws 5, business organization 4, safety 4, and lien laws 3. It is required for the B100, E100, H100, R100, E200, E201, P200 and P201 classifications.",
  },
  {
    question: "Is my progress saved?",
    answer:
      "On this device, yes: which questions you have answered, which you missed, and your last practice exam scores are kept in your browser. Nothing is sent to us and there is no account. A private window or clearing site data starts fresh.",
  },
  {
    question: "Why are some topics marked Coming?",
    answer:
      "Every question is written from a source we can check it against: Utah law and DOPL rules, federal OSHA, EPA and IRS rules, the 2024 International Mechanical and Fuel Gas Codes, or a standard formula. Areas that come from books we cannot check against yet, such as the ACCA Manuals J, S and D and plan reading, stay marked Coming until we can. Code-book answers cite the section to look up instead of quoting it, because the code text is copyrighted.",
  },
];

const SOURCES: readonly Source[] = [
  {
    label: "Prov, Utah HVAC Candidate Information Bulletin (v1.6, effective Oct 31, 2026, revised Nov 19, 2026)",
    detail: "The content outlines, lengths, passing scores and open-book references for the Utah HVAC and UT Contractors Business and Law exams.",
    href: "https://provexam.com/CIBs/Utah/UtahHVAC",
  },
  {
    label: "Utah Administrative Code R156-55a and R156-1",
    detail: "The Construction Trades Licensing Act Rule (effective 08/07/2026) and DOPL's general rule (effective 12/24/2024).",
    href: "https://adminrules.utah.gov/Rule/284",
  },
  {
    label: "Utah Code Title 58 Chapters 1 and 55, Title 38 Chapter 1a, Title 34A Chapter 2, Title 35A Chapter 7",
    detail: "Licensing, construction liens, workers' compensation and new hire reporting, as in force on November 29, 2026.",
    href: "https://le.utah.gov/xcode/Title58/Chapter55/58-55.html",
  },
];

export default function UtahPracticeExamPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${PATH}`;
  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: H1,
              description: DESCRIPTION,
              url,
              datePublished: PUBLISHED,
              isAccessibleForFree: true,
              about: { "@type": "State", name: "Utah" },
              author: { "@type": "Person", name: ARTICLE_AUTHOR.name, url: `${PUBLIC_SITE_ORIGIN}${ARTICLE_AUTHOR.href}` },
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}/resources` },
                { "@type": "ListItem", position: 2, name: "Utah practice exam", item: url },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: FAQ.map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: { "@type": "Answer", text: item.answer },
              })),
            },
          ],
        }}
      />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        trail={[{ label: "Free tools", href: "/resources" }]}
        crumb="Utah practice exam"
        eyebrow="Utah · Prov exam blueprint, November 2026"
        title={H1}
        question="Timed practice exams for the Utah HVAC written exam and the Business and Law exam, every answer cited."
        lead={
          <p>
            Practice for the two exams a Utah HVAC contractor takes: the <strong>Utah HVAC written exam</strong> and the{" "}
            <strong>Contractors Business and Law exam</strong>. Timed practice exams mixed like the real ones, study by
            topic, and a list of everything you missed. Every answer quotes the rule it comes from. {totalQuestions}{" "}
            questions so far, and growing.
          </p>
        }
        updated={{ iso: PUBLISHED, label: UPDATED_LABEL }}
        facts={["Built on Prov's blueprint", "Every answer cited", "Free, progress saved on your device"]}
        jumpLinks={[
          { href: "#practice", label: "Start practicing" },
          { href: "#how", label: "How it works" },
          { href: "#faq", label: "FAQ" },
        ]}
      />

      <section id="practice" aria-label="Practice exam" className="mx-auto max-w-5xl scroll-mt-24 px-4 sm:px-8">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-8">
          <ExamPractice questionIndex={{ hvac: hvacBank.map(({ id, topic }) => ({ id, topic })), "business-law": blBank.map(({ id, topic }) => ({ id, topic })) }} />
        </div>
        <div className="mt-6">
          <ExamUpdatesSignup />
        </div>
        <nav aria-label="Every question by topic" className="mt-10 grid gap-6 md:grid-cols-2">
          {[
            { blueprint: HVAC_BLUEPRINT, bank: hvacBank },
            { blueprint: BUSINESS_LAW_BLUEPRINT, bank: blBank },
          ].map(({ blueprint, bank }: { blueprint: ExamBlueprint; bank: typeof hvacBank }) => (
            <div key={blueprint.id}>
              <h2 className="text-base font-semibold text-[#0A0A0A]">{blueprint.name}: every question by topic</h2>
              <ul className="mt-3 space-y-2">
                {blueprint.topics
                  .filter((topic) => bank.some((item) => item.topic === topic.id))
                  .map((topic) => (
                    <li key={topic.id}>
                      <Link
                        href={practiceTopicPath(blueprint.id, topic.id)}
                        className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-900 hover:border-[#C2A05A]"
                      >
                        {topic.label}
                        <span className="text-xs tabular-nums text-stone-500">{bank.filter((item) => item.topic === topic.id).length} questions</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </nav>
      </section>

      <GuideLayout
        eyebrow="Studying for the Utah exams"
        title="How to use it, and what the exams cover"
        nav={[
          { id: "how", label: "How it works" },
          { id: "open-book", label: "Studying an open-book exam" },
          { id: "faq", label: "Questions" },
          { id: "sources", label: "Sources" },
        ]}
      >
        <GuideSection id="how" n={1} title="How it works">
          <BulletList
            items={[
              <>
                <strong>Practice exam:</strong> questions drawn in each area&apos;s real share of the exam, from every
                area we have questions for, with the real exam&apos;s time per question ({HVAC_BLUEPRINT.minutes} minutes
                for {HVAC_BLUEPRINT.questions} HVAC questions; {BUSINESS_LAW_BLUEPRINT.minutes} for{" "}
                {BUSINESS_LAW_BLUEPRINT.questions} Business and Law). Scored at the end against the 70% pass line, with
                every question reviewed.
              </>,
              <>
                <strong>Study by topic:</strong> no clock; after each answer you see why, and the words of the rule it
                comes from.
              </>,
              <>
                <strong>Missed questions:</strong> everything you last got wrong, until you get it right. Your progress
                stays in this browser.
              </>,
            ]}
          />
          <Callout title="Not the real questions, on purpose" tone="brass">
            <p>
              Prov&apos;s questions are secure, and studying from leaked ones can cost you the license. These are written
              from the same references Prov names, in Prov&apos;s proportions, so they test the same knowledge.
            </p>
          </Callout>
        </GuideSection>

        <GuideSection id="open-book" n={2} title="Studying an open-book exam">
          <p>
            Both exams are open book, so the skill that passes them is finding the answer fast: about two and a half
            minutes a question on the HVAC exam and two minutes on Business and Law. Use the citation under each answer
            to find that section in your own copy, and tab it. The rules and law are a quarter of the HVAC exam, and the
            sections Prov lists are short enough to tab completely.
          </p>
          <p>
            What each license requires, the experience, the courses and the fees are in our guides to the{" "}
            <Link href={UTAH_HVAC_LICENSE_PATH} className="font-medium text-[#77591B] underline-offset-4 hover:underline">
              Utah HVAC (H100) license
            </Link>{" "}
            and the{" "}
            <Link href={UTAH_CONTRACTOR_LICENSE_PATH} className="font-medium text-[#77591B] underline-offset-4 hover:underline">
              Utah contractor license
            </Link>
            . For the equipment side, the free{" "}
            <Link href={SCHOOL_PATH} className="font-medium text-[#77591B] underline-offset-4 hover:underline">
              HVAC School
            </Link>{" "}
            teaches refrigeration, electrical and furnaces in 3D.
          </p>
        </GuideSection>

        <GuideSection id="faq" n={3} title="Questions">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={4} title="Sources">
          <p className="text-sm text-stone-600">
            Read on November 29, 2026. The questions are ours; the quoted text is Utah law, which is public. This is study
            material, not legal advice.
          </p>
          <SourceList sources={SOURCES} />
        </GuideSection>

        <UtahOwnersGroupCard placement="practice-exam" className="mb-8" />

        <RelatedGrid
          title="Keep going"
          links={[
            { href: UTAH_HVAC_LICENSE_PATH, title: "Utah HVAC license (H100)", text: "Experience, gas certificate, exams and the S350 change." },
            { href: UTAH_CONTRACTOR_LICENSE_PATH, title: "Utah contractor license", text: "The courses, insurance, qualifier and renewal." },
            { href: SCHOOL_PATH, title: "Free HVAC School", text: "3D lessons on how the equipment works." },
            { href: "/tools?for=start", title: "HVAC tools: what to buy first", text: "A short list for your work, in the order to buy it, and what to skip." },
          ]}
        />
      </GuideLayout>
    </ToolPageShell>
  );
}
