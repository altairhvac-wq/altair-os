import type { Metadata } from "next";
import Link from "next/link";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { ExamPractice } from "@/shared/components/resources/exam-prep/ExamPractice";
import { BulletList, Callout, DataTable, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SUPERHEAT_PATH, epa608SectionPath } from "@/shared/lib/resources/catalog";
import type { Epa608ExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { EPA608_BANK_BASE, EPA608_BLUEPRINTS, EPA608_PATH, EPA608_SECTION_SLUG } from "@/shared/lib/resources/exam-prep/epa608";
import { EPA608_QUESTIONS, epa608QuestionsFor } from "@/shared/lib/resources/exam-prep/epa608-questions";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/epa-608-practice-test: free practice for the four sections of
 * the EPA Section 608 technician certification test.
 *
 * The questions are our own (the real test bank is confidential), written
 * from 40 CFR part 82 subpart F with the proving passage quoted, or settled
 * refrigeration facts; see shared/lib/resources/exam-prep/epa608.ts. The
 * engine is a client island that fetches a section's bank on demand; the
 * guide and the section pages (every question, crawlable) are server-rendered.
 */

const TITLE = "EPA 608 Practice Test: Free Questions, Rule Cited";
const H1 = "Free EPA 608 practice test";
const DESCRIPTION =
  "Free EPA Section 608 practice questions for Core, Type I, Type II and Type III. Timed 25-question tests, and each rule answer quotes 40 CFR part 82.";
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const SOURCES_CHECKED = "December 8, 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: EPA608_PATH, title: TITLE, description: DESCRIPTION }),
};

const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";
const total = EPA608_QUESTIONS.length;
const quoted = EPA608_QUESTIONS.filter((item) => item.basis === "law").length;
const banks = EPA608_BLUEPRINTS.map((blueprint) => ({ blueprint, bank: epa608QuestionsFor(blueprint.id as Epa608ExamId) })).filter((entry) => entry.bank.length > 0);

const FAQ: readonly FaqItem[] = [
  {
    question: "Are these the real EPA 608 test questions?",
    answer:
      "No. EPA releases its test bank only to approved certifying programs, and they must keep the questions confidential. These are our own questions. The ones about what the rule requires are written from the text of 40 CFR part 82 subpart F and quote the passage that proves the answer.",
  },
  {
    question: "How many questions are on the EPA 608 test?",
    answer:
      "Each test has 25 Core questions plus 25 questions for each type you are testing for. The Universal test is 100 questions: 25 Core and 25 each for Type I, Type II and Type III.",
  },
  {
    question: "What score do you need to pass the EPA 608?",
    answer:
      "The regulation sets the passing score for the closed-book test at 70 percent. A Type I test taken in the mail-in format needs 84 percent. Ask your testing organization how it scores each section.",
  },
  {
    question: "What is the difference between Type I, Type II and Type III?",
    answer:
      "Type I covers small appliances. Type II covers medium-, high- and very-high-pressure appliances other than small appliances and motor vehicle air conditioners. Type III covers low-pressure appliances. Universal covers all three.",
  },
  {
    question: "Does EPA 608 certification expire?",
    answer: "No. EPA states that Section 608 technician certification credentials do not expire.",
  },
  {
    question: "Is my progress saved?",
    answer: "On this device, yes: which questions you answered, which you missed and your last practice scores are kept in your browser. Nothing is sent to us and there is no account.",
  },
];

const NAV = [
  { id: "how", label: "How to use it" },
  { id: "test", label: "What the test is" },
  { id: "written", label: "How the questions are written" },
  { id: "faq", label: "Questions people ask" },
  { id: "sources", label: "Sources" },
];

export default function Epa608PracticePage() {
  const url = `${PUBLIC_SITE_ORIGIN}${EPA608_PATH}`;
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
              dateModified: MODIFIED.iso,
              isAccessibleForFree: true,
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_PATH}` },
                { "@type": "ListItem", position: 2, name: "EPA 608 practice test", item: url },
              ],
            },
          ],
        }}
      />
      <JsonLdScript data={buildFaqPageStructuredData(FAQ)} />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        crumb="EPA 608 practice test"
        eyebrow="Free tool · EPA Section 608"
        title={H1}
        question="A timed 25-question practice test for each section, with the rule quoted under every answer."
        lead={
          <p>
            Practice for the EPA Section 608 technician certification test: <strong>Core</strong>, <strong>Type I</strong>, <strong>Type II</strong> and{" "}
            <strong>Type III</strong>. Take a timed 25-question test for a section, study by topic, or go back over what you missed. {total} questions, and{" "}
            {quoted} of them quote the passage of the rule that proves the answer.
          </p>
        }
        updated={MODIFIED}
        facts={["Free, no sign-up", "Rule answers quoted", "Progress saved on your device"]}
        jumpLinks={[
          { href: "#practice", label: "Start practicing" },
          { href: "#test", label: "What the test is" },
          { href: "#faq", label: "FAQ" },
        ]}
      />

      <section id="practice" aria-label="Practice test" className="mx-auto max-w-5xl scroll-mt-24 px-4 sm:px-8">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-8">
          <ExamPractice
            questionIndex={Object.fromEntries(banks.map(({ blueprint, bank }) => [blueprint.id, bank.map(({ id, topic }) => ({ id, topic }))]))}
            blueprints={banks.map((entry) => entry.blueprint)}
            bankBase={EPA608_BANK_BASE}
            storageKey="altair_epa608_prep_v1"
            trackPrefix="epa608"
          />
        </div>
        <nav aria-label="Every question by section" className="mt-10">
          <h2 className="text-base font-semibold text-[#0A0A0A]">Every question, by section</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {banks.map(({ blueprint, bank }) => (
              <li key={blueprint.id}>
                <Link
                  href={epa608SectionPath(EPA608_SECTION_SLUG[blueprint.id as Epa608ExamId])}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-900 hover:border-[#C2A05A]"
                >
                  {blueprint.name}
                  <span className="text-xs tabular-nums text-stone-500">{bank.length} questions</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <GuideLayout eyebrow="Studying for the EPA 608" title="How to use it, and what the test covers" nav={NAV}>
        <GuideSection id="how" n={1} title="How to use it">
          <BulletList
            items={[
              "Pick a section. Everyone takes Core; add the type or types you need.",
              "Practice test: 25 questions, drawn at random from that section's questions, scored at the end against the 70 percent pass line.",
              "Study by topic: no clock. After each question you see the answer, why, and the passage of the rule it comes from.",
              "Missed questions: everything you got wrong last time, until you get it right.",
            ]}
          />
          <Callout title="The clock is our own">
            The rule sets no time limit for the test, so the 30 minutes on a practice test is a study pace we chose. Your testing organization sets the real
            time limit.
          </Callout>
        </GuideSection>

        <GuideSection id="test" n={2} title="What the test is">
          <p>
            Anyone who maintains, services, repairs or disposes of appliances in a way that could release refrigerant has to be certified. The test is given by
            EPA-approved certifying organizations, not by EPA itself.
          </p>
          <DataTable
            caption="The sections of the Section 608 test"
            head={["Section", "Covers", "Questions"]}
            rows={[
              ["Core", "Rules and basics every technician needs", "25"],
              ["Type I", "Small appliances", "25"],
              ["Type II", "Medium-, high- and very-high-pressure appliances", "25"],
              ["Type III", "Low-pressure appliances", "25"],
              ["Universal", "All of the above", "100"],
            ]}
          />
          <BulletList
            items={[
              "The passing score for the closed-book test is 70 percent.",
              "A Type I test may be given in a mail-in format, where the passing score is 84 percent.",
              "Type II, Type III and Universal tests are closed-book and proctored.",
              "The certification does not expire.",
            ]}
          />
        </GuideSection>

        <GuideSection id="written" n={3} title="How the questions are written">
          <BulletList
            items={[
              <>
                <strong>From the rule itself.</strong> A question about what the rule requires, allows or defines is written from the text of 40 CFR part 82
                subpart F. The passage that proves the answer is quoted under it, with its section number.
              </>,
              <>
                <strong>Vacuum levels cite the table.</strong> Questions on the required level of evacuation name Table 1 of 40 CFR 82.156(a) so you can
                look the row up. Leak rate questions show the working.
              </>,
              <>
                <strong>Checked twice.</strong> A second checker answered every question without seeing the key, then compared. Anything that could be argued
                was fixed or removed.
              </>,
              <>
                <strong>General questions are settled facts.</strong> Questions on the refrigeration cycle and safe practice are limited to facts every
                textbook states the same way. They are marked with their topic instead of a quote.
              </>,
              <>
                <strong>What is left out.</strong> Phaseout dates, penalty amounts, cylinder colors, shipping rules and the rules for flammable refrigerants
                are not in the text we write from, so there are no questions on them here. Study those from your certifying organization&apos;s material.
              </>,
            ]}
          />
          <Callout title="Use your certifying organization's material too">
            This page is extra practice. It is not approved or reviewed by EPA, and it does not replace the study material from the organization giving your
            test. Test content changes; check with them for what your test covers.
          </Callout>
          <p>
            Working with refrigerant on the job? The <Link href={RESOURCES_LEAK_RATE_PATH} className={link}>leak rate calculator</Link> and the{" "}
            <Link href={RESOURCES_SUPERHEAT_PATH} className={link}>superheat and subcooling calculator</Link> are free too, and the{" "}
            <Link href={SCHOOL_PATH} className={link}>HVAC School</Link> has video lessons.
          </p>
        </GuideSection>

        <GuideSection id="faq" n={4} title="Questions people ask">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={5} title="Sources">
          <p>Read on {SOURCES_CHECKED}.</p>
          <SourceList
            sources={[
              {
                label: "40 CFR part 82, subpart F: Recycling and Emissions Reduction",
                detail: "The rule the questions are written from and quote.",
                href: "https://www.govinfo.gov/link/cfr/40/82?sectionnum=154&year=mostrecent&link-type=pdf",
              },
              {
                label: "40 CFR part 82, subpart F, Appendix D: Standards for Becoming a Certifying Program for Technicians",
                detail: "The number of questions on each test and the passing scores.",
                href: "https://www.govinfo.gov/content/pkg/CFR-2024-title40-vol21/xml/CFR-2024-title40-vol21-part82-subpartF-appD.xml",
              },
              {
                label: "EPA: Section 608 Technician Certification Requirements",
                detail: "The certification types, and that the credential does not expire.",
                href: "https://www.epa.gov/section608/section-608-technician-certification-requirements",
              },
              {
                label: "EPA: Section 608 Technician Certification Test Topics",
                detail: "EPA's outline of what each section of the test covers.",
                href: "https://www.epa.gov/section608/section-608-technician-certification-test-topics",
              },
            ]}
          />
        </GuideSection>
      </GuideLayout>

      <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
        <SchoolLinks slugs={["refrigeration-cycle", "pressure-and-boiling", "pt-chart"]} />

        <RelatedGrid
          title="More for the job"
          links={[
            { href: RESOURCES_LEAK_RATE_PATH, title: "Refrigerant leak rate calculator", text: "Both EPA methods, the rate that applies, and every step shown." },
            { href: RESOURCES_SUPERHEAT_PATH, title: "Superheat and subcooling calculator", text: "R-410A, R-454B and R-32, from your gauge and clamp readings." },
            { href: "/tools?for=school", title: "Tools for HVAC students", text: "What to bring to class, what to buy after you pass, and what to skip." },
            { href: "/resources/forms/refrigerant-recovery-log", title: "Refrigerant recovery log", text: "The monthly record of refrigerant recovered from equipment you remove." },
          ]}
        />
      </div>
    </ToolPageShell>
  );
}
