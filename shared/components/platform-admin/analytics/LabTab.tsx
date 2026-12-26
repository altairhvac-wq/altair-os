import type { ReactNode } from "react";
import { buildFunnel } from "@/shared/lib/analytics/platform-metrics";
import { LAB_ACTIONS, LAB_STAGES, type LabSummary, TIME_BUCKETS } from "@/shared/lib/hvac-lab/analytics";
import { labAnswerLabel, labCallName, labUnitName } from "@/shared/lib/hvac-lab/analytics-catalog";
import { AnalyticsPanel, BarList, DataTable, EmptyState, Funnel, Kpi, KpiGrid } from "./AnalyticsPrimitives";

/**
 * The HVAC Lab tab (owner, 2026-12-22): what keeps people playing, where they get stuck, and whether they solve the
 * calls. Built from the Lab's own engagement events (shared/lib/hvac-lab/analytics.ts); anonymous, consent-gated,
 * nothing typed.
 */
export function LabTab({ lab }: { lab: LabSummary | null }) {
  if (!lab) {
    return <EmptyState title="Not measured yet" description="The Lab's events come from the engagement counts (migration 209)." />;
  }
  if (lab.players === 0 && lab.calls.length === 0) {
    return <EmptyState title="No Lab calls in this period" description="Counting started with the Lab analytics update on 2026-12-22. Older visits only have the general counts on the Website tab." />;
  }
  const pct = (n: number, of: number) => (of > 0 ? `${Math.round((100 * n) / of)}%` : "\u2014");
  const total = lab.units.reduce(
    (a, u) => ({ opened: a.opened + u.opened, firstReading: a.firstReading + u.firstReading, solved: a.solved + u.solved, told: a.told + u.told, report: a.report + u.report }),
    { opened: 0, firstReading: 0, solved: 0, told: 0, report: 0 },
  );
  const funnel = buildFunnel([
    { key: "opened", label: "Opened a call", count: total.opened, source: "lab" },
    { key: "firstReading", label: "Took a reading", count: total.firstReading, source: "lab" },
    { key: "solved", label: "Found the problem", count: total.solved, source: "lab" },
    { key: "told", label: "Told the customer", count: total.told, source: "lab" },
    { key: "report", label: "Saw their score", count: total.report, source: "lab" },
  ]);
  const stuck = lab.calls.filter((c) => c.opened > 0 || c.left > 0).slice(0, 25);
  const cell = (x: ReactNode) => x;
  return (
    <div className="grid gap-3">
      <KpiGrid columns={4}>
        <Kpi label="People who played" value={String(lab.players)} counted="Different people who opened a call, added up across units (someone who played two units counts twice)." />
        <Kpi label="Calls opened" value={String(lab.callsOpened)} counted="Different people per call, added up across calls." />
        <Kpi label="Calls solved" value={String(lab.callsSolved)} hint={pct(lab.callsSolved, lab.callsOpened)} counted="Right answer picked, per person per call." />
        <Kpi label="Came back another day" value={String(lab.returning)} counted="People who had played the Lab on an earlier day and came back in this period." />
      </KpiGrid>

      <AnalyticsPanel
        title="The installed Lab app"
        counted="Only people using the HVAC Lab as its own installed app (counting started 2026-12-25). Every number above already includes them. Installs are the ones the browser reports: Chrome and Edge do, an iPhone never does, so real installs are higher."
      >
        <KpiGrid columns={4}>
          <Kpi label="Times the app was opened" value={String(lab.app.launches)} hint={`${lab.app.people} ${lab.app.people === 1 ? "person" : "people"} \u00b7 ${lab.app.started} pressed Start`} counted="Once each time the app window is opened. Pressed Start: different people who went past the app's title screen (counting started 2026-12-26)." />
          <Kpi label="Installs reported" value={String(lab.app.installs)} hint={`${lab.app.presses} one-press installs started`} counted="The browser telling us the app was installed, and the presses on an Install button that opened the browser's install box." />
          <Kpi label="Opened a call in the app" value={String(lab.app.opened)} hint={`${lab.app.firstReading} took a reading`} counted="Different people, inside the app." />
          <Kpi label="Solved a call in the app" value={String(lab.app.solved)} hint={`${pct(lab.app.solved, lab.app.opened)} of those who opened one \u00b7 ${lab.app.repaired} repaired`} counted="Different people, inside the app." />
        </KpiGrid>
        {lab.app.picks.length > 0 ? (
          <p className="mt-3 text-[12.5px] leading-snug text-[#4F4638]">
            Units picked on the app{"\u2019"}s board (different people): {lab.app.picks.map((p) => `${labUnitName(p.unit)} ${p.people}`).join(" \u00b7 ")}
          </p>
        ) : null}
      </AnalyticsPanel>

      <AnalyticsPanel
        title="The game around the calls"
        counted="What people do besides working calls: their player card, sharing, beat-my-score dares and playing a call together (counting started 2026-12-26). From the app and from a browser. A call sign or an invite key is never recorded, only that it happened."
      >
        <DataTable
          headers={[{ label: "What they did" }, { label: "Times", align: "right" }, { label: "People", align: "right" }]}
          rows={lab.actions.map((a) => ({ key: a.action, cells: [LAB_ACTIONS[a.action], a.times, a.people].map(cell) }))}
          emptyTitle="Nothing yet in this period."
        />
      </AnalyticsPanel>

      <AnalyticsPanel title="How far people get" counted="Different people at each step, all units together. The step that loses the most is where people stall.">
        <Funnel steps={funnel.steps} bottleneckKey={funnel.bottleneck?.key ?? null} />
      </AnalyticsPanel>

      <AnalyticsPanel title="By unit" counted="Different people at each step for each unit; wrong answers and hints are times, not people.">
        <DataTable
          headers={[{ label: "Unit" }, { label: "Opened", align: "right" }, { label: "Took a reading", align: "right" }, { label: "Solved", align: "right" }, { label: "Told the customer", align: "right" }, { label: "Wrong answers", align: "right" }, { label: "Hints", align: "right" }, { label: "Gave up", align: "right" }]}
          rows={lab.units.map((u) => ({
            key: u.unit,
            cells: [labUnitName(u.unit), u.opened, `${u.firstReading} (${pct(u.firstReading, u.opened)})`, `${u.solved} (${pct(u.solved, u.opened)})`, u.told, u.wrong, u.hints, u.gaveUp].map(cell),
          }))}
          emptyTitle="No units played in this period."
        />
      </AnalyticsPanel>

      <AnalyticsPanel
        title="Where people get stuck"
        counted="Calls ordered by how stuck people get: opened and not solved, wrong answers, and giving up (opening Watch it solved mid-call). The wrong answer is the part picked most often instead."
      >
        <DataTable
          headers={[{ label: "Call" }, { label: "Opened", align: "right" }, { label: "Solved", align: "right" }, { label: "Proven", align: "right" }, { label: "Wrong", align: "right" }, { label: "Most-picked wrong answer" }, { label: "Hints", align: "right" }, { label: "Gave up", align: "right" }, { label: "Left mid-call", align: "right" }, { label: "Usual time" }]}
          rows={stuck.map((c) => ({
            key: `${c.unit}-${c.call}`,
            cells: [
              `${labUnitName(c.unit)} ${c.call}: ${labCallName(c.unit, c.call)}`,
              c.opened,
              `${c.solved} (${pct(c.solved, c.opened)})`,
              c.proven,
              c.wrong,
              c.topWrong ? `${labAnswerLabel(c.unit, c.topWrong.answer)} (${c.topWrong.times})` : "\u2014",
              c.hints,
              c.gaveUp,
              c.left,
              c.usualTime ? TIME_BUCKETS[c.usualTime] : "\u2014",
            ].map(cell),
          }))}
          emptyTitle="No calls played in this period."
        />
      </AnalyticsPanel>

      <div className="grid gap-3 lg:grid-cols-3">
        <AnalyticsPanel title="Where people left a call" counted="Times someone closed the page in the middle of a call, by where they were.">
          <BarList rows={lab.left.map((x) => ({ label: LAB_STAGES[x.stage], value: x.times }))} valueLabel="Times" emptyTitle="Nobody left mid-call." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Time to the first reading" counted="How long people looked before taking their first meter reading. Long waits mean the first screen loses them.">
          <BarList rows={lab.firstReading.map((x) => ({ label: TIME_BUCKETS[x.bucket], value: x.times }))} valueLabel="Times" emptyTitle="No readings yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Time to solve" counted="From opening the call to the right answer.">
          <BarList rows={lab.solveTime.map((x) => ({ label: TIME_BUCKETS[x.bucket], value: x.times }))} valueLabel="Times" emptyTitle="Nothing solved yet." />
        </AnalyticsPanel>
      </div>
    </div>
  );
}
