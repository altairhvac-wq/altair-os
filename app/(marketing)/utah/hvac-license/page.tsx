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
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { ExamTopicLinks } from "@/shared/components/resources/exam-prep/ExamTopicLinks";
import { UTAH_CONTRACTOR_LICENSE_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_LABOR_RATES_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /utah/hvac-license: how to get the Utah H100 HVAC Contractor license, and
 * how to study for its exam. Second page of the Utah set (owner 2026-11-25
 * plan; owner 2026-11-29: "continue autonomously").
 *
 * ============ PRIMARY SOURCES ONLY ============
 * Every fact is from Utah DOPL, the Utah Code / Administrative Code, the
 * enrolled bills on le.utah.gov, DOPL's named exam vendor (Prov) or the EPA,
 * read on 2026-11-29 and listed in SOURCES. Where two official documents
 * disagree (the renewal fee, the S350 cut-off date, retake waits), the page
 * says so rather than picking one. Practice questions are our own, written
 * from the rule text, not taken from any exam.
 *
 * ============ WHAT TO RECHECK ============
 * HB 40 (2026) rewrites the licensing act on January 1, 2027; the S350
 * grandfather period ends November 30, 2027; Prov revises its bulletin;
 * DOPL fees change each July 1. Update READ_ON when rechecked.
 */

const PATH = UTAH_HVAC_LICENSE_PATH;
const TITLE = "Utah HVAC License (H100): How to Get It, 2026";
const H1 = "How to get a Utah HVAC license: the H100, step by step";
const DESCRIPTION =
  "Utah's HVAC license is now the H100 HVAC Contractor. The 4,000 hours of experience, the gas certificate, the 110-question open-book exam, fees, and what changed from S350.";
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
    question: "What license do you need to do HVAC work in Utah?",
    answer:
      "A contractor doing HVAC work in Utah needs the H100 HVAC Contractor license from the Division of Professional Licensing (DOPL). It replaced the S350 HVAC Contractor license: DOPL's rule took effect March 30, 2026, and its new requirements apply to applications submitted or postmarked on or after April 20, 2026. A B100 general building contractor may also do HVAC work on a single-family home or a building of up to four units.",
  },
  {
    question: "Does Utah have an HVAC journeyman license for technicians?",
    answer:
      "No. Utah licenses electricians and plumbers as journeymen and masters, but HVAC is licensed at the company level: the H100 contractor and its qualifier. A technician who works on gas piping, venting, combustion air or altitude derating must be a Certified Natural Gas Technician or work under the direct supervision of one, and anyone handling ozone-depleting refrigerants needs federal EPA Section 608 certification.",
  },
  {
    question: "How many hours of experience do you need for the Utah H100?",
    answer:
      "4,000 hours over no more than five years as an employee of licensed H100, B100, S350, P200 or P201 contractors, with at least 90% of the work directly related to HVAC and supervised by an H100 qualifier. A licensed journeyman, master, residential journeyman or residential master plumber qualifies instead. The law states it as two years of full-time paid HVAC employment.",
  },
  {
    question: "Is the Utah HVAC exam open book?",
    answer:
      "Yes. Prov's Utah HVAC exam is open book: 110 questions (10 of them unscored), 270 minutes, 70% to pass, $85. The H100 also requires the Utah Contractor Business and Law exam: 60 questions, 120 minutes, 70% to pass, open book, $85. Both are given by Prov, DOPL's exam administrator, and no pre-approval is needed to schedule.",
  },
  {
    question: "I have an S350. Do I need to do anything?",
    answer:
      "An active S350 in good standing is treated as an H100 until the licensing period ends on November 30, 2027. Its qualifier is an Interim H100 Qualifier until then and can become a regular H100 qualifier by sending DOPL proof of Certified Natural Gas Technician status or a license to do gas work. An interim qualifier who has not done that by 11:59 pm on November 30, 2027 has to apply as a new H100 qualifier. Note that the rule uses January 1, 2026 for an active S350 in one place and April 1, 2026 in another; ask DOPL if your license was issued between those dates.",
  },
  {
    question: "How much does a Utah HVAC license cost?",
    answer:
      "On DOPL's fee schedule an HVAC contractor application is $175 and renewal is $128 (DOPL's renewal form shows $129). Each exam is $85, paid to Prov. The 25-hour pre-licensure course, the 5-hour business and law course and the general liability and workers' compensation insurance are priced by their providers. DOPL fees can change each July 1.",
  },
];

const PRACTICE: readonly PracticeQuestion[] = [
  {
    question: "Which Utah license replaced the S350 HVAC Contractor license?",
    choices: ["B100 General Building", "H100 HVAC Contractor", "S354 Radon Mitigation", "E200 General Electrical"],
    answer: 1,
    explain: "R156-55a-301g, the H100 HVAC Contractor License. S354 still exists, and radon mitigation is also inside the H100 scope.",
  },
  {
    question: "How many hours of supervised HVAC employment does an H100 qualifier applicant need?",
    choices: ["2,000 hours in 3 years", "4,000 hours in no more than 5 years", "6,000 hours in 4 years", "8,000 hours in 5 years"],
    answer: 1,
    explain: "R156-55a-302g(2)(a)(i), with at least 90% of the work directly related to HVAC.",
  },
  {
    question: "Without a Certified Natural Gas Technician, which of these is outside the H100 scope?",
    choices: ["Installing a condensate drain", "Refrigerated rooms", "Gas line work", "Ventilating systems"],
    answer: 2,
    explain: "R156-55a-301g(2)(b): electrical, plumbing and gas line work are excluded unless the qualifier and technician are Certified Natural Gas Technicians.",
  },
  {
    question: "Which contractors may an H100 subcontract work outside its scope to?",
    choices: ["Any licensed contractor", "Only B100 contractors", "E200, E201, P200 or P201 contractors", "No one"],
    answer: 2,
    explain: "R156-55a-301g(3)(b).",
  },
  {
    question: "What score passes the Utah HVAC written exam?",
    choices: ["60%", "70%", "75%", "80%"],
    answer: 1,
    explain: "R156-55a-302g(3) and Prov's bulletin: 70%. (The gas technician certification exam needs 80%.)",
  },
  {
    question: "What general liability coverage must a Utah contractor carry for licensure?",
    choices: ["$500,000 / $1,000,000", "$1,000,000 per incident / $2,000,000 total", "$2,000,000 / $4,000,000", "None if under 5 employees"],
    answer: 1,
    explain: "R156-55a-302d(1)(a), with DOPL named as certificate holder; required for applications from April 20, 2026.",
  },
  {
    question: "How many continuing education hours does an HVAC contractor need each two-year term, and how many on HVAC?",
    choices: ["4, with 2 on HVAC", "6, with 3 on HVAC", "8, with 4 on HVAC", "12, with 6 on HVAC"],
    answer: 1,
    explain: "R156-55a-303b(1): six hours a term, at least three of them on HVAC installation, repair or replacement (the rule still names the S350).",
  },
  {
    question: "When does a Utah contractor license expire?",
    choices: ["Every December 31", "June 30 of even years", "November 30 of odd years", "On the license holder's birthday"],
    answer: 2,
    explain: "DOPL's renewal page: November 30 of odd years, on a two-year cycle.",
  },
];

const SOURCES: readonly Source[] = [
  {
    label: "Utah Administrative Code R156-55a, Construction Trades Licensing Act Rule (effective 08/07/2026)",
    detail: "301g (H100 scope and S350 transition), 302g (qualifier experience, gas certification, exams), 302d (insurance), 303b (continuing education), 304 (qualifier), 308b (natural gas technicians).",
    href: RULE_URL,
  },
  {
    label: "Utah Code 58-55-302, Qualifications for licensure",
    detail: "Two years of full-time paid HVAC employment and a commission exam for the HVAC contractor license. In effect from May 7, 2025; superseded January 1, 2027.",
    href: "https://le.utah.gov/xcode/Title58/Chapter55/C58-55-S302_2025050720250507.html",
  },
  {
    label: "H.B. 442 (2025), Construction Trades Licensing Amendments",
    detail: "Created the HVAC contractor license and its definitions; took effect May 7, 2025.",
    href: "https://le.utah.gov/Session/2025/bills/enrolled/HB0442.pdf",
  },
  {
    label: "H.B. 40 (2026)",
    detail: "Rewrites the Construction Trades Licensing Act, including HVAC continuing education; takes effect January 1, 2027.",
    href: "https://le.utah.gov/Session/2026/bills/enrolled/HB0040.pdf",
  },
  {
    label: "Utah DOPL, Contracting: H100 announcement",
    detail: "Rule effective March 30, 2026; new requirements for applications submitted or postmarked on or after April 20, 2026; fingerprint background checks from January 1, 2027.",
    href: "https://commerce.utah.gov/?p=17859",
  },
  {
    label: "Utah DOPL, Contractor Application, All Classifications (v.20260930)",
    detail: "H-100 requirements: W-2s, K-1s or tax returns for 4,000 hours in the past 5 years; Certified Natural Gas Technician (RMGA or equivalent) or master plumber.",
    href: "https://commerce.utah.gov/wp-content/uploads/2026/03/contractor-all-classifications.pdf",
  },
  {
    label: "Utah DOPL, Contractor exam information",
    detail: "Prov is DOPL's contractor exam administrator; H100 takes the Utah HVAC written and Utah Business and Law exams; no pre-approval required.",
    href: "https://commerce.utah.gov/dopl/contracting/exam-information/",
  },
  {
    label: "Prov, Utah HVAC Candidate Information Bulletin (v1.6, effective Oct 31, 2026, revised Nov 19, 2026)",
    detail: "Exam length, question counts, passing score, fees, content outline and open-book references for the HVAC and Business and Law exams.",
    href: "https://provexam.com/CIBs/Utah/UtahHVAC",
  },
  {
    label: "Utah DOPL, Fee schedule and Contractor renewal",
    detail: "Application $175 and renewal $128 for an HVAC contractor (the renewal form shows $129); licenses expire November 30 of odd years.",
    href: "https://commerce.utah.gov/dopl/dopl-fee-schedule/",
  },
  {
    label: "U.S. EPA, Section 608 Technician Certification",
    detail: "Certification for technicians who maintain, service, repair or dispose of equipment that could release ozone-depleting refrigerants: Core plus Types I, II and III.",
    href: "https://www.epa.gov/section608/section-608-technician-certification-0",
  },
];

const NAV = [
  { id: "which", label: "Which license: the H100" },
  { id: "qualify", label: "Who can qualify" },
  { id: "steps", label: "Steps to the license" },
  { id: "exam", label: "The exams" },
  { id: "study", label: "How to study" },
  { id: "practice", label: "Practice questions" },
  { id: "s350", label: "If you hold an S350" },
  { id: "keep", label: "Fees and renewal" },
  { id: "faq", label: "Questions" },
  { id: "sources", label: "Sources" },
];

const linkClass = "font-medium text-[#77591B] underline-offset-4 hover:underline";

export default function UtahHvacLicensePage() {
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
                { "@type": "ListItem", position: 2, name: "Utah HVAC license", item: url },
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
        crumb="Utah HVAC license"
        eyebrow="Utah · DOPL rules as of November 2026"
        title={H1}
        lead={
          <p>
            In 2026 Utah replaced the S350 with a new license for HVAC contractors, the <strong>H100</strong>. Here is
            who can get it, the experience and gas certificate it takes, the two open-book exams and how to study for
            them, and what an S350 holder has to do by November 30, 2027. Every fact links to DOPL, Utah law or the
            exam provider.
          </p>
        }
        updated={{ iso: PUBLISHED, label: UPDATED_LABEL }}
        facts={["From DOPL, Utah law and Prov", "Free practice questions", "No sign-up"]}
        jumpLinks={[
          { href: "#qualify", label: "Who qualifies" },
          { href: "#exam", label: "The exam" },
          { href: "#practice", label: "Practice questions" },
          { href: "#s350", label: "S350 holders" },
        ]}
      />

      <section aria-label="The H100 at a glance" className="mx-auto max-w-[90rem] px-4 sm:px-8 lg:px-12">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "License", value: "H100", note: "HVAC Contractor, replaced S350" },
            { label: "Experience", value: "4,000 hrs", note: "within 5 years, 90% HVAC" },
            { label: "HVAC exam", value: "110 Qs", note: "270 min, open book, 70% to pass" },
            { label: "S350 grace period ends", value: "Nov 30, 2027", note: "interim qualifiers must convert" },
          ].map((tile, index) => (
            <li
              key={tile.label}
              className={`rounded-2xl border p-4 sm:p-5 ${index === 3 ? "border-[#C2A05A]/50 bg-amber-50/60" : "border-stone-200 bg-white"}`}
            >
              <p className="text-[12px] font-medium leading-snug text-stone-600">{tile.label}</p>
              <p className="mt-1.5 text-[1.5rem] font-semibold tabular-nums tracking-tight text-[#0A0A0A] sm:text-[1.9rem]">{tile.value}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-stone-500">{tile.note}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-stone-500">
          Read from DOPL, the Utah Code and Prov on {READ_ON}. This is a guide, not legal advice: confirm anything that
          affects your license with{" "}
          <a href={DOPL_CONTRACTING} target="_blank" rel="noopener noreferrer" className={linkClass}>
            DOPL
          </a>
          .
        </p>
      </section>

      <GuideLayout eyebrow="Utah HVAC licensing" title="The H100 HVAC Contractor license" nav={NAV}>
        <GuideSection id="which" n={1} title="Which license: the H100 HVAC Contractor">
          <p>
            Utah licenses HVAC work at the <strong>company</strong> level. The license is the{" "}
            <strong>H100 HVAC Contractor</strong>, created by H.B. 442 in 2025 and set out in DOPL&apos;s rule
            R156-55a-301g. It replaced the S350 HVAC Contractor license: the rule took effect March 30, 2026, and its new
            requirements apply to applications submitted online or postmarked on or after April 20, 2026.
          </p>
          <DataTable
            caption="What the H100 covers (R156-55a-301g)"
            head={["Included", "Not included"]}
            rows={[
              ["Fabricating and installing complete warm-air heating, air conditioning and ventilating systems", "Electrical work"],
              ["Refrigeration equipment, including built-in refrigerators and refrigerated rooms", "Plumbing work"],
              ["Attaching a condensate drain", "Gas line work, unless the qualifier and technician are Certified Natural Gas Technicians"],
              ["Radon mitigation (the S354 scope)", "Work outside the scope may be subcontracted only to E200, E201, P200 or P201 contractors"],
            ]}
          />
          <p>
            Two other paths touch HVAC. A <strong>B100 general building contractor</strong> may do HVAC work itself on a
            single-family home or a building of up to four units, with gas work still done by a Certified Natural Gas
            Technician. And a <strong>plumber</strong> holding a journeyman, master or residential license meets the H100
            experience requirement (below).
          </p>
          <Callout title="There is no individual HVAC license in Utah" tone="brass">
            <p>
              Utah has journeyman and master licenses for electricians and plumbers, not for HVAC. What applies to an
              individual technician: gas piping, venting, combustion air and altitude derating need a{" "}
              <strong>Certified Natural Gas Technician</strong> or direct supervision by one (R156-55a-308b), and work on
              equipment that could release ozone-depleting refrigerants needs federal{" "}
              <a href="https://www.epa.gov/section608/section-608-technician-certification-0" target="_blank" rel="noopener noreferrer" className={linkClass}>
                EPA Section 608 certification
              </a>
              .
            </p>
          </Callout>
        </GuideSection>

        <GuideSection id="qualify" n={2} title="Who can qualify for an H100">
          <p>
            Every contractor license has a <strong>qualifier</strong>: the person whose experience and exams earn it. An
            H100 can be qualified only by a <strong>Certified H100 Qualifier</strong>, who may hold up to two additional
            licenses. To become one you need, from R156-55a-302g and DOPL&apos;s application:
          </p>
          <BulletList
            items={[
              <>
                <strong>Experience:</strong> 4,000 hours within no more than five years as an employee of licensed H100,
                B100, S350, P200 or P201 contractors, with at least 90% of the work directly HVAC and supervised by an H100
                qualifier. Proof is W-2s, K-1s or tax returns, plus affidavits. <em>Or</em> a Utah journeyman, master,
                residential journeyman or residential master plumber license.
              </>,
              <>
                <strong>Gas:</strong> be a Certified Natural Gas Technician (an RMGA certificate or equivalent), or hold a
                master or residential master plumber license with a P200 or P201.
              </>,
              <>
                <strong>Exams:</strong> the Utah HVAC written exam and the Utah Contractor Business and Law exam, each at
                70% or better.
              </>,
              <>
                <strong>Courses:</strong> the 25-hour pre-licensure course and the 5-hour business and law course, both
                required of every HVAC contractor (see the{" "}
                <Link href={UTAH_CONTRACTOR_LICENSE_PATH} className={linkClass}>
                  Utah contractor license guide
                </Link>
                ).
              </>,
            ]}
          />
          <p>
            The qualifier must work for the company at least 12 hours a week, paid as wages or, for an owner of at least
            20%, through profit distributions (R156-55a-304).
          </p>
        </GuideSection>

        <GuideSection id="steps" n={3} title="Steps to the license">
          <StepList
            steps={[
              { title: "Log the hours", text: "4,000 hours of supervised HVAC work in five years, or hold a plumbing license. Keep W-2s and get affidavits from your supervisors." },
              { title: "Get gas-certified", text: "Become a Certified Natural Gas Technician (RMGA or equivalent; 80% on the certification exam), unless you are a master plumber with a P200 or P201." },
              { title: "Take the courses", text: "The 25-hour pre-licensure course (in person, from an approved provider) and the 5-hour business and law course." },
              { title: "Pass both exams", text: "Schedule the Utah HVAC exam and the Business and Law exam with Prov; DOPL needs no pre-approval." },
              { title: "Set up the business", text: "Register the business, get an EIN, $1,000,000 / $2,000,000 general liability insurance naming DOPL, and workers' compensation or a Labor Commission waiver." },
              { title: "Apply to DOPL", text: "Online or on the Contractor Application, with the qualifier's documents and the $175 fee." },
            ]}
          />
          <p className="text-sm text-stone-500">
            The business steps are the same for every Utah contractor and are explained in the{" "}
            <Link href={UTAH_CONTRACTOR_LICENSE_PATH} className={linkClass}>
              Utah contractor license guide
            </Link>
            .
          </p>
        </GuideSection>

        <GuideSection
          id="exam"
          n={4}
          title="The two exams"
          aside={
            <Callout title="Book it with Prov" tone="brass">
              <p>
                DOPL&apos;s exam administrator is Prov. Register at provexam.com/scheduler or call or text (801) 733-4455.
                You can reschedule or cancel free up to 3 days before. DOPL also lists online testing through Examroom AI;
                Prov&apos;s bulletin describes its testing centers.
              </p>
            </Callout>
          }
        >
          <DataTable
            caption="H100 exams (Prov bulletin v1.6, effective October 31, 2026)"
            head={["Exam", "Questions", "Time", "To pass", "Book", "Fee"]}
            rows={[
              ["Utah HVAC written", "110 (10 unscored)", "270 minutes", "70%", "Open", "$85"],
              ["Utah Contractor Business and Law", "60", "120 minutes", "70%", "Open", "$85"],
            ]}
          />
          <DataTable
            caption="What the HVAC exam covers"
            head={["Area", "Share of the exam"]}
            rows={[
              ["Rules and law", "25%"],
              ["General knowledge", "17%"],
              ["Systems and sizing", "16%"],
              ["Plan reading", "8%"],
              ["Piping", "7%"],
              ["Refrigeration", "7%"],
              ["Maintenance", "7%"],
              ["Math", "7%"],
              ["Electrical", "6%"],
            ]}
          />
          <p>
            <strong>Books you can bring</strong> to the HVAC exam, per Prov: the 2024 International Mechanical Code and
            International Fuel Gas Code with Utah&apos;s amendments, the 2024 International Residential Code, ACCA Manual
            J, Manual D, Manual S and the ACCA duct slide rule, <em>Modern Refrigeration and Air Conditioning</em> (22nd
            edition), and the Utah licensing rules and statutes it lists. Check the current bulletin for exact editions
            before you buy.
          </p>
          <p>
            <strong>Retakes:</strong> the rule allows a retake 30 days after each failure, and a six-month wait after the
            third. Prov&apos;s HVAC bulletin and DOPL&apos;s exam page each state the limits a little differently, so
            check with Prov when you book.
          </p>
        </GuideSection>

        <GuideSection id="study" n={5} title="How to study for it">
          <p>
            A quarter of the HVAC exam is <strong>rules and law</strong>, and it is open book, so the biggest win is
            knowing where things are in R156-55a and Title 58, Chapter 55 before the clock starts. Tab the H100 sections
            (301g, 302g, 304, 308b) and the insurance and continuing education rules.
          </p>
          <BulletList
            items={[
              <>
                <strong>Systems and sizing (16%) and plan reading (8%):</strong> work a load and a duct design with Manual
                J and Manual D until the tables feel familiar. Our{" "}
                <Link href={`${SCHOOL_PATH}/duct-sizing-install`} className={linkClass}>
                  duct sizing and install lesson
                </Link>{" "}
                walks a real house.
              </>,
              <>
                <strong>Refrigeration (7%):</strong> pressure-temperature, superheat and subcooling, and the compressors,
                in the{" "}
                <Link href={`${SCHOOL_PATH}#foundations`} className={linkClass}>
                  foundations
                </Link>{" "}
                and{" "}
                <Link href={`${SCHOOL_PATH}#cooling-and-controls`} className={linkClass}>
                  cooling and controls
                </Link>{" "}
                levels.
              </>,
              <>
                <strong>Electrical (6%) and gas heat:</strong> reading schematics, motors and capacitors, starting with the{" "}
                <Link href={`${SCHOOL_PATH}/volts-amps-ohms`} className={linkClass}>
                  first electrical lesson
                </Link>
                , and the furnace sequence of operations in the{" "}
                <Link href={`${SCHOOL_PATH}/furnace-sequence`} className={linkClass}>
                  furnace lesson
                </Link>
                .
              </>,
              <>
                <strong>Practice under time:</strong> 270 minutes for 110 questions is about two and a half minutes a
                question. Prov sells its own practice exams; ours below are a free self-check on the rules.
              </>,
            ]}
          />
          <p className="text-sm text-stone-500">
            The lessons are free 3D videos in the{" "}
            <Link href={SCHOOL_PATH} className={linkClass}>
              Altair HVAC School
            </Link>
            . They teach how the equipment works; they are not exam prep from Prov or DOPL.
          </p>
        </GuideSection>

        <GuideSection id="practice" n={6} title="Practice questions: Utah rules for HVAC">
          <p>
            Eight questions on the Utah rules every H100 applicant should know. We wrote them from the rule text; they
            are not from any real exam. Each answer names where it is written.
          </p>
          <PracticeQuestions items={PRACTICE} />
          <Callout title="Want more? Take the free practice exam" tone="brass">
            <p>
              Timed practice exams mixed like the real HVAC exam, study by topic, and a list of everything you
              missed, saved on your device.{" "}
              <Link href={UTAH_PRACTICE_EXAM_PATH} className={linkClass}>
                Open the Utah practice exam
              </Link>
            </p>
            <ExamTopicLinks exam="hvac" className="mt-3 text-[15px]" />
          </Callout>
        </GuideSection>

        <GuideSection id="s350" n={7} title="If you already hold an S350">
          <BulletList
            items={[
              <>
                An S350 that was active and in good standing is treated as an <strong>H100 until November 30, 2027</strong>
                , the end of the current licensing period (R156-55a-301g(4)).
              </>,
              <>
                Its qualifier is an <strong>Interim H100 Qualifier</strong> until then. To become a regular H100 qualifier,
                send DOPL proof that you are a Certified Natural Gas Technician or are otherwise licensed for gas work
                (R156-55a-302g(1)(a)).
              </>,
              <>
                After 11:59 pm on November 30, 2027, an interim qualifier who has not sent that proof must apply as a new
                H100 qualifier, and a company still operating under one is engaged in unprofessional conduct.
              </>,
              <>
                The rule gives January 1, 2026 as the date an S350 had to be active in one place and April 1, 2026 in
                another. If your S350 was issued between those dates, ask DOPL which applies.
              </>,
            ]}
          />
        </GuideSection>

        <GuideSection id="keep" n={8} title="Fees, renewal and what changes next">
          <DataTable
            caption="H100 costs paid to DOPL and Prov"
            head={["Item", "Amount", "Source"]}
            rows={[
              ["DOPL application, HVAC contractor", "$175", "DOPL fee schedule"],
              ["DOPL renewal, every two years", "$128 ($129 on the renewal form)", "DOPL fee schedule and renewal form"],
              ["Utah HVAC exam", "$85", "Prov bulletin"],
              ["Business and Law exam", "$85", "Prov bulletin"],
            ]}
          />
          <p>
            Licenses expire <strong>November 30 of odd years</strong>; the next is November 30, 2027. Each two-year term
            needs six hours of continuing education, at least three of them on HVAC installation, repair or replacement,
            and at least one on energy conservation. DOPL fees can change every July 1.
          </p>
          <Callout title="Coming January 1, 2027">
            <p>
              H.B. 40 (2026) rewrites Utah&apos;s Construction Trades Licensing Act on January 1, 2027, moving the
              requirements into new sections (the HVAC continuing education rule becomes 58-55-204), and DOPL starts
              fingerprint-based background checks the same day. We will update this page when the new sections apply.
            </p>
          </Callout>
        </GuideSection>

        <GuideSection id="faq" n={9} title="Questions Utah techs and owners ask">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={10} title="Sources">
          <p className="text-sm text-stone-600">
            Read on {READ_ON}. Where official documents disagree, this page says so. Nothing here is legal advice.
          </p>
          <SourceList sources={SOURCES} />
        </GuideSection>

        <UtahOwnersGroupCard placement="hvac-license" className="mb-8" />

        <RelatedGrid
          title="Keep going"
          links={[
            { href: UTAH_CONTRACTOR_LICENSE_PATH, title: "Utah contractor license", text: "The 25-hour course, insurance, the qualifier and every business step." },
            { href: SCHOOL_PATH, title: "Free HVAC School", text: "3D lessons on refrigeration, electrical, furnaces and more." },
            { href: UTAH_LABOR_RATES_PATH, title: "Utah HVAC labor rates", text: "What Utah techs earn, and what a shop has to charge." },
          ]}
        />

        <ProductBand
          headline="Licensed? Now run the shop."
          text="Altair Operating System is HVAC software built in Utah: jobs, dispatch, estimates and invoices in one place, with your technicians on their phones."
          softwareHref="/hvac-software"
          softwareLabel="HVAC software"
        />
      </GuideLayout>
    </ToolPageShell>
  );
}
