import type { Metadata } from "next";
import { UtahOwnersGroupCard } from "@/shared/components/site/UtahOwnersGroupCard";
import Link from "next/link";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { buildArticleAuthorStructuredData } from "@/shared/lib/site/structured-data";
import {
  BulletList,
  Callout,
  DataTable,
  FaqList,
  GuideLayout,
  GuideSection,
  ProductBand,
  RelatedGrid,
  SourceList,
  StepList,
  ToolHero,
  ToolPageShell,
  type FaqItem,
  type Source,
} from "@/shared/components/resources/tools/ToolGuide";
import { PracticeQuestions, type PracticeQuestion } from "@/shared/components/resources/tools/PracticeQuestions";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { DIRECTORY_PATH } from "@/shared/types/directory";
import { ExamTopicLinks } from "@/shared/components/resources/exam-prep/ExamTopicLinks";
import { UTAH_CONTRACTOR_LICENSE_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_LABOR_RATES_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /utah/contractor-license: how any trade gets a Utah contractor license from
 * DOPL. Third page of the Utah set (owner 2026-11-29: "continue
 * autonomously"). The HVAC-specific H100 page links here for the business
 * steps.
 *
 * ============ PRIMARY SOURCES ONLY ============
 * Utah Code 58-55-302 (as amended by H.B. 442, 2025), R156-55a (effective
 * 08/07/2026), DOPL's application, exam, renewal, continuing education and
 * fee pages, and Prov's bulletin, read 2026-11-29. Practice questions are our
 * own, written from the rule. Not legal advice.
 *
 * ============ WHAT TO RECHECK ============
 * H.B. 40 (2026) renumbers the act on January 1, 2027; fingerprint checks
 * start the same day; fees change each July 1.
 */

const PATH = UTAH_CONTRACTOR_LICENSE_PATH;
const TITLE = "How to Get a Utah Contractor License (2026)";
const H1 = "How to get a Utah contractor license, step by step";
const DESCRIPTION =
  "Getting a Utah contractor license from DOPL in 2026: the qualifier, the 25-hour course, the Business and Law exam, experience, $1M/$2M insurance, fees, renewal and the 2027 changes.";
const PUBLISHED = "2026-11-29T00:00:00.000Z";
const UPDATED_LABEL = "November 29, 2026";
const READ_ON = "November 29, 2026";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: PATH, title: TITLE, description: DESCRIPTION }),
};

const RULE_URL = "https://adminrules.utah.gov/Rule/284/51/8118/R156-55";
const DOPL_CONTRACTING = "https://commerce.utah.gov/dopl/contracting/";

const FAQ: readonly FaqItem[] = [
  {
    question: "Do you need a license to be a contractor in Utah?",
    answer:
      "Yes. Construction contracting in Utah is licensed by the Division of Professional Licensing (DOPL) under the Construction Trades Licensing Act (Utah Code Title 58, Chapter 55). You pick a classification for the work you do: a general classification such as B100 General Building, R100 Residential and Small Commercial, E100 General Engineering, H100 HVAC, or a specialty classification.",
  },
  {
    question: "Does Utah still have the contractor Business and Law exam?",
    answer:
      "Yes, for the general classifications: B100, E100, R100, H100, E200, E201, P200 and P201. It is a 60-question, 120-minute, open-book exam given by Prov, and 70% passes. Specialty contractors take no division-administered exam. Applying by endorsement from another state, or having qualified a general classification before, can replace it.",
  },
  {
    question: "How long is the Utah contractor pre-licensure course?",
    answer:
      "25 hours, taken in person from a DOPL-approved provider: 15 hours of financial responsibility, 6 of construction business practices, 2 of regulatory requirements and 2 of mechanics lien fundamentals. General classifications and HVAC also take a 5-hour business and law course, unless the 25-hour course was finished before July 1, 2019. A construction management degree, a Utah professional engineer license, or having been a qualifier on an active license in the past five years exempts you from the 25-hour course.",
  },
  {
    question: "How much experience do you need for a Utah contractor license?",
    answer:
      "None for a specialty contractor. A general classification needs two years of full-time paid employment in construction, which DOPL's rule counts as 4,000 hours. It does not have to be supervisory and can be in any contracting classification. Some classifications set their own experience, such as the H100's 4,000 hours of HVAC work.",
  },
  {
    question: "What insurance does a Utah contractor need?",
    answer:
      "General liability of at least $1,000,000 per incident and $2,000,000 in total, with DOPL named as certificate holder, kept in force for the whole license (required for applications from April 20, 2026). Workers' compensation insurance too, or a Workers' Compensation Coverage Waiver from the Utah Labor Commission if you have no employees.",
  },
  {
    question: "How much does a Utah contractor license cost?",
    answer:
      "DOPL's fee schedule lists $175 to apply for the primary classification and $128 to renew every two years (the renewal form shows $129). The Business and Law exam is $85, paid to Prov. The courses and insurance are priced by their providers, and DOPL fees can change each July 1.",
  },
];

const PRACTICE: readonly PracticeQuestion[] = [
  {
    question: "How many hours is Utah's contractor pre-licensure course?",
    choices: ["5", "20", "25", "40"],
    answer: 2,
    explain: "Utah Code 58-55-302(1)(e)(iii) and R156-55a-302f: 25 hours, taught in person by an approved provider.",
  },
  {
    question: "Of the 25 hours, how many are financial responsibility?",
    choices: ["6", "10", "15", "20"],
    answer: 2,
    explain: "R156-55a-302f(2): 15 financial responsibility, 6 business practices, 2 regulatory, 2 mechanics lien.",
  },
  {
    question: "A specialty contractor applicant must take which division-administered exam?",
    choices: ["Business and Law", "NASCLA Commercial", "None", "The trade exam for every specialty"],
    answer: 2,
    explain: "Utah Code 58-55-302(1)(c)(i): no division-administered examination for a specialty contractor.",
  },
  {
    question: "How many hours of paid employment does DOPL count as 'two years full-time'?",
    choices: ["2,000", "3,000", "4,000", "6,000"],
    answer: 2,
    explain: "R156-55a-302b(2)(a).",
  },
  {
    question: "The qualifier must be paid for at least how many hours of work a week?",
    choices: ["8", "12", "20", "40"],
    answer: 1,
    explain: "R156-55a-304(1)(a). An owner of at least 20% may be paid through profit distributions.",
  },
  {
    question: "Minimum general liability coverage for a new Utah contractor license?",
    choices: ["$300,000 / $500,000", "$500,000 / $1,000,000", "$1,000,000 per incident / $2,000,000 total", "$2,000,000 / $5,000,000"],
    answer: 2,
    explain: "R156-55a-302d(1)(a), with DOPL as certificate holder.",
  },
  {
    question: "How many continuing education hours each two-year term, and how many must be live?",
    choices: ["6 hours, at least 3 live", "8 hours, at least 4 live", "12 hours, all live", "16 hours, at least 8 live"],
    answer: 0,
    explain: "R156-55a-303b(1): six hours, at least three core and at least three in a live class, and at least one on energy conservation.",
  },
  {
    question: "A contractor with no employees can meet the workers' compensation requirement with what?",
    choices: ["Nothing; it does not apply", "A Labor Commission Workers' Compensation Coverage Waiver", "A bond", "Proof of health insurance"],
    answer: 1,
    explain: "R156-55a-302d(1)(b).",
  },
];

const SOURCES: readonly Source[] = [
  {
    label: "Utah Code 58-55-302, Qualifications for licensure (as amended by H.B. 442, 2025)",
    detail: "Exams by classification, two years of experience for general classifications and none for specialty, the 25-hour and 5-hour courses, financial responsibility, registrations, background check.",
    href: "https://le.utah.gov/xcode/Title58/Chapter55/C58-55-S302_2025050720250507.html",
  },
  {
    label: "Utah Administrative Code R156-55a (effective 08/07/2026)",
    detail: "302a (exams), 302b (experience), 302d (insurance), 302f (pre-licensure course), 303b (continuing education), 304 (qualifier), 306 (financial responsibility).",
    href: RULE_URL,
  },
  {
    label: "H.B. 442 (2025) and H.B. 40 (2026)",
    detail: "H.B. 442 added the HVAC contractor license (effective May 7, 2025). H.B. 40 rewrites the act from January 1, 2027.",
    href: "https://le.utah.gov/Session/2026/bills/enrolled/HB0040.pdf",
  },
  {
    label: "Utah DOPL, Contracting",
    detail: "Classifications, the April 20, 2026 insurance and H100 changes, and fingerprint background checks from January 1, 2027.",
    href: DOPL_CONTRACTING,
  },
  {
    label: "Utah DOPL, Contractor Application, All Classifications (v.20260930)",
    detail: "General and specialty classifications, EIN, the courses by classification, and the self-certified experience.",
    href: "https://commerce.utah.gov/wp-content/uploads/2026/03/contractor-all-classifications.pdf",
  },
  {
    label: "Utah DOPL, Specialty contractor license",
    detail: "Registrations with the Division of Corporations, the Tax Commission, Workforce Services and the IRS; workers' compensation or waiver; online application.",
    href: "https://commerce.utah.gov/dopl/contracting/apply-for-a-license/specialty-contractor-license/",
  },
  {
    label: "Utah DOPL, Exam information, and Prov candidate bulletin",
    detail: "The Business and Law exam is for B100, E100, H100, R100, E200, E201, P200 and P201; 60 questions, 120 minutes, 70%, open book, $85.",
    href: "https://commerce.utah.gov/dopl/contracting/exam-information/",
  },
  {
    label: "Utah DOPL, Renewal, Continuing education and Fee schedule",
    detail: "Licenses expire November 30 of odd years; six hours of continuing education a term; $175 application and $128 renewal ($129 on the renewal form).",
    href: "https://commerce.utah.gov/dopl/contracting/renew-a-license/",
  },
];

const NAV = [
  { id: "classes", label: "Pick the classification" },
  { id: "steps", label: "Steps to the license" },
  { id: "course", label: "The courses" },
  { id: "exam", label: "The exam" },
  { id: "qualifier", label: "The qualifier" },
  { id: "insurance", label: "Insurance and registrations" },
  { id: "practice", label: "Practice questions" },
  { id: "keep", label: "Fees, renewal, changes" },
  { id: "faq", label: "Questions" },
  { id: "sources", label: "Sources" },
];

const linkClass = "font-medium text-[#77591B] underline-offset-4 hover:underline";

export default function UtahContractorLicensePage() {
  const url = `${PUBLIC_SITE_ORIGIN}${PATH}`;
  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: H1,
              description: DESCRIPTION,
              url,
              mainEntityOfPage: { "@type": "WebPage", "@id": url },
              datePublished: PUBLISHED,
              dateModified: PUBLISHED,
              about: { "@type": "State", name: "Utah" },
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
              citation: SOURCES.map((source) => source.href),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}/resources` },
                { "@type": "ListItem", position: 2, name: "Utah contractor license", item: url },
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
        crumb="Utah contractor license"
        eyebrow="Utah · DOPL rules as of November 2026"
        title={H1}
        lead={
          <p>
            What it takes to get a Utah contractor license from DOPL in 2026, for any trade: picking a classification,
            the qualifier, the 25-hour course, the Business and Law exam, experience, the new $1,000,000 / $2,000,000
            insurance minimum, fees, renewal and what changes on January 1, 2027. Every fact links to Utah law or DOPL.
          </p>
        }
        updated={{ iso: PUBLISHED, label: UPDATED_LABEL }}
        facts={["From Utah law and DOPL", "Free practice questions", "No sign-up"]}
        jumpLinks={[
          { href: "#steps", label: "The steps" },
          { href: "#exam", label: "The exam" },
          { href: "#insurance", label: "Insurance" },
          { href: "#practice", label: "Practice questions" },
        ]}
      />

      <section aria-label="Utah contractor license at a glance" className="mx-auto max-w-[90rem] px-4 sm:px-8 lg:px-12">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Pre-licensure course", value: "25 hrs", note: "in person, approved provider" },
            { label: "Business and Law exam", value: "60 Qs", note: "general classifications, open book" },
            { label: "Liability insurance", value: "$1M / $2M", note: "per incident / total, from Apr 20, 2026" },
            { label: "Next renewal", value: "Nov 30, 2027", note: "every two years, odd years" },
          ].map((tile, index) => (
            <li
              key={tile.label}
              className={`rounded-2xl border p-4 sm:p-5 ${index === 2 ? "border-[#C2A05A]/50 bg-amber-50/60" : "border-stone-200 bg-white"}`}
            >
              <p className="text-[12px] font-medium leading-snug text-stone-600">{tile.label}</p>
              <p className="mt-1.5 text-[1.5rem] font-semibold tabular-nums tracking-tight text-[#0A0A0A] sm:text-[1.9rem]">{tile.value}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-stone-500">{tile.note}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-stone-500">
          Read from Utah law and DOPL on {READ_ON}. This is a guide, not legal advice: confirm anything that affects your
          license with{" "}
          <a href={DOPL_CONTRACTING} target="_blank" rel="noopener noreferrer" className={linkClass}>
            DOPL
          </a>
          .
        </p>
      </section>

      <GuideLayout eyebrow="Utah contractor licensing" title="A Utah contractor license, from start to renewal" nav={NAV}>
        <GuideSection id="classes" n={1} title="Pick the classification first">
          <p>
            Everything else depends on the classification, so choose it first. DOPL splits them into two groups, and the
            group decides whether you need experience and the Business and Law exam.
          </p>
          <DataTable
            caption="General vs. specialty classifications (Utah Code 58-55-302; DOPL application)"
            head={["", "General classifications", "Specialty classifications"]}
            rows={[
              ["Examples", "B100 General Building, R100 Residential and Small Commercial, E100 General Engineering, H100 HVAC, E200/E201 Electrical, P200/P201 Plumbing", "The S-classifications and others in R156-55a-301c through 301al"],
              ["Experience", "Two years full-time in construction (4,000 hours); H100 has its own HVAC requirement", "None"],
              ["Business and Law exam", "Required", "Not required"],
              ["25-hour course", "Required", "Required"],
              ["5-hour business and law course", "Required (and for HVAC)", "Not required"],
              ["Trade license or exam", "E- and P-classifications need a master or journeyman license; H100 has its own exam", "Only where the specialty requires one, such as S370 fire sprinklers"],
            ]}
          />
          <p>
            HVAC contractors: your classification is the H100. See the{" "}
            <Link href={UTAH_HVAC_LICENSE_PATH} className={linkClass}>
              Utah HVAC license guide
            </Link>{" "}
            for its experience, gas certificate and exam.
          </p>
        </GuideSection>

        <GuideSection id="steps" n={2} title="Steps to the license">
          <StepList
            steps={[
              { title: "Choose the classification and the qualifier", text: "The qualifier is the person whose experience, courses and exams earn the license." },
              { title: "Take the courses", text: "The 25-hour pre-licensure course, plus the 5-hour business and law course for a general classification or HVAC." },
              { title: "Pass the exams that apply", text: "The Business and Law exam for a general classification, and any trade exam or license your classification needs." },
              { title: "Set up the business", text: "Register the entity with the Division of Corporations, and register with the State Tax Commission, Workforce Services (unemployment insurance) and the IRS. The application asks for an EIN." },
              { title: "Get insured", text: "General liability of $1,000,000 per incident and $2,000,000 total naming DOPL, and workers' compensation or a Labor Commission waiver." },
              { title: "Apply to DOPL", text: "Online or on the Contractor Application, with proof of financial responsibility and consent to a criminal background check by the qualifier and anyone with 10% or more of the voting interest." },
            ]}
          />
        </GuideSection>

        <GuideSection id="course" n={3} title="The 25-hour and 5-hour courses">
          <DataTable
            caption="The 25-hour pre-licensure course (R156-55a-302f)"
            head={["Topic", "Hours"]}
            rows={[
              ["Financial responsibility", "15"],
              ["Construction business practices", "6"],
              ["Regulatory requirements", "2"],
              ["Mechanics lien fundamentals, including the State Construction Registry", "2"],
            ]}
          />
          <BulletList
            items={[
              <>The qualifier takes it, from a DOPL-approved provider. It cannot be taken by distance learning, internet or home study.</>,
              <>
                <strong>Exempt:</strong> a two- or four-year Construction Management degree, a Utah professional engineer,
                anyone who has been a qualifier on an active, unrestricted Utah contractor license in the past five years,
                and applicants by endorsement.
              </>,
              <>
                The <strong>5-hour business and law course</strong> is required for general classifications and HVAC,
                unless the 25-hour course was completed before July 1, 2019.
              </>,
            ]}
          />
          <p className="text-sm text-stone-500">
            DOPL lists the approved course providers on its{" "}
            <a href={DOPL_CONTRACTING} target="_blank" rel="noopener noreferrer" className={linkClass}>
              contracting page
            </a>
            .
          </p>
        </GuideSection>

        <GuideSection id="exam" n={4} title="The Business and Law exam">
          <DataTable
            caption="Utah Contractor Business and Law exam (Prov)"
            head={["Questions", "Time", "To pass", "Book", "Fee", "Who takes it"]}
            rows={[["60", "120 minutes", "70%", "Open", "$85", "B100, E100, H100, R100, E200, E201, P200, P201"]]}
          />
          <p>
            It covers the material of the 25-hour course and, if you took that course on or after July 1, 2019, the
            5-hour business and law course. Prov, DOPL&apos;s exam administrator, schedules it; DOPL needs no
            pre-approval. Open-book references include the NASCLA Contractors Guide, the Utah contractor education
            materials, Title 58 Chapter 55 and R156-55a: check Prov&apos;s current bulletin for the list.
          </p>
          <p>
            <strong>Specialty contractors</strong> take no division-administered exam. The exam is also not required by
            endorsement, or for someone who has already qualified a general classification.
          </p>
        </GuideSection>

        <GuideSection id="qualifier" n={5} title="The qualifier">
          <BulletList
            items={[
              <>The qualifier is the individual who shows the competence for the license (R156-55a-102).</>,
              <>
                They must be paid for at least <strong>12 hours of work a week</strong>: as W-2 wages for an officer or
                manager, or as profit distributions for an owner of at least 20%. A very small firm working under 50 total
                hours a week may use 20% of those hours instead.
              </>,
              <>A qualifier may qualify up to three specialty classifications and no more than three licensees without DOPL&apos;s approval. An H100 qualifier may hold up to two additional licenses.</>,
              <>&ldquo;RMO&rdquo; is a California term; Utah&apos;s law and rule say &ldquo;qualifier&rdquo;.</>,
            ]}
          />
        </GuideSection>

        <GuideSection id="insurance" n={6} title="Insurance, financial responsibility and registrations">
          <DataTable
            caption="What DOPL needs before it licenses the business"
            head={["Requirement", "What it takes", "Source"]}
            rows={[
              ["General liability", "$1,000,000 per incident, $2,000,000 total, DOPL as certificate holder, in force for the whole license", "R156-55a-302d(1)(a); applications from April 20, 2026"],
              ["Workers' compensation", "A certificate naming DOPL, or a Labor Commission Workers' Compensation Coverage Waiver if you have no employees", "R156-55a-302d(1)(b)"],
              ["Financial responsibility", "Satisfactory evidence; DOPL may review judgments, tax liens, credit and financial statements", "58-55-302(1)(e)(i); R156-55a-306"],
              ["Registrations", "Division of Corporations (for an entity), State Tax Commission, Workforce Services unemployment insurance, IRS; an EIN on the application", "58-55-302; DOPL application"],
              ["Background check", "The qualifier and each person with 10% or more of the voting interest; fingerprint-based from January 1, 2027", "58-55-302(1)(e)(vii); DOPL"],
            ]}
          />
        </GuideSection>

        <GuideSection id="practice" n={7} title="Practice questions: Utah contractor rules">
          <p>
            Eight questions on the rules the Business and Law exam draws from. We wrote them from Utah law and DOPL&apos;s
            rule; they are not from any real exam.
          </p>
          <PracticeQuestions items={PRACTICE} />
          <Callout title="Want more? Take the free practice exam" tone="brass">
            <p>
              Timed practice exams mixed like the real Business and Law exam, study by topic, and a list of everything you
              missed, saved on your device.{" "}
              <Link href={UTAH_PRACTICE_EXAM_PATH} className={linkClass}>
                Open the Utah practice exam
              </Link>
            </p>
            <ExamTopicLinks exam="business-law" className="mt-3 text-[15px]" />
          </Callout>
        </GuideSection>

        <GuideSection id="keep" n={8} title="Fees, renewal and what changes in 2027">
          <DataTable
            caption="DOPL contractor fees (DOPL fee schedule; can change each July 1)"
            head={["Item", "Fee"]}
            rows={[
              ["Application, primary classification", "$175"],
              ["Renewal, every two years", "$128 ($129 on the renewal form)"],
              ["Change or replace the qualifier", "$50"],
              ["Late renewal", "$20"],
              ["Reinstatement", "$50"],
              ["Business and Law exam (Prov)", "$85"],
            ]}
          />
          <p>
            Licenses expire <strong>November 30 of odd years</strong>; the next is November 30, 2027. DOPL emails a notice
            at least 60 days before, renewal is online, and a license expired more than two years must be reinstated.
            Each two-year term needs <strong>six hours of continuing education</strong>: at least three core, at least
            three in a live class, and at least one on energy conservation.
          </p>
          <Callout title="Changes on January 1, 2027" tone="brass">
            <p>
              H.B. 40 (2026) rewrites the Construction Trades Licensing Act: the contractor requirements move to a new
              section 58-55-203 and continuing education to 58-55-204. DOPL starts fingerprint-based background checks the
              same day. We will update this page when the new sections apply.
            </p>
          </Callout>
        </GuideSection>

        <GuideSection id="faq" n={9} title="Questions Utah contractors ask">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={10} title="Sources">
          <p className="text-sm text-stone-600">
            Read on {READ_ON}. Where official documents disagree, this page says so. Nothing here is legal advice.
          </p>
          <SourceList sources={SOURCES} />
        </GuideSection>

        <UtahOwnersGroupCard placement="contractor-license" className="mb-8" />

        <RelatedGrid
          title="Keep going"
          links={[
            { href: UTAH_HVAC_LICENSE_PATH, title: "Utah HVAC license (H100)", text: "The HVAC classification: experience, gas certificate and the exam." },
            { href: UTAH_LABOR_RATES_PATH, title: "Utah HVAC labor rates", text: "What Utah techs earn, and what a shop has to charge." },
            { href: DIRECTORY_PATH, title: "Contractor directory", text: "List your newly licensed Utah business for free." },
          ]}
        />

        <ProductBand
          headline="Licensed. Now get the work organized."
          text="Altair Operating System is field service software built in Utah: jobs, dispatch, estimates, invoices and payments in one place."
          softwareHref="/hvac-software"
          softwareLabel="HVAC software"
        />
      </GuideLayout>
    </ToolPageShell>
  );
}
