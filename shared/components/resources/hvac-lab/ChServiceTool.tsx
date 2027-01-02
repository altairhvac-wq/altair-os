"use client";

/**
 * The chiller's touchscreen: what the controller on the drive cabinet door shows and lets a technician do. The start
 * sequence and where it stopped, the refrigerant, oil and water readings as the controller has them, Start and Stop,
 * Reset, the leaving water setpoint, a controls test that runs the pumps and the tower fan by hand with the chiller off,
 * the alarm history and live trends. Our own layout, in the spirit of the makers' screens.
 */
import { useState } from "react";
import { chAlarmLog, chHome, chReadings, chSequence, chWater, type ChRow } from "@/shared/lib/hvac-lab/ch/service";
import { type ChControls, type ChState, type ChTestOutputs, chCanTest, chSetpoint } from "@/shared/lib/hvac-lab/ch/unit";
import styles from "./lab.module.css";

type Props = {
  readonly s: ChState;
  readonly controls: ChControls;
  readonly setControls: (c: ChControls) => void;
  readonly onClose: () => void;
};

type Sample = { readonly t: number; readonly lcw: number; readonly ecw: number; readonly evap: number; readonly cond: number; readonly amps: number; readonly vanes: number };
const TREND_SECONDS = 900;
const TABS = [["home", "Home"], ["readings", "Refrigerant and oil"], ["water", "Water and pumps"], ["alarms", "Alarms"], ["trends", "Trends"]] as const;
const TESTS: readonly (readonly [keyof ChTestOutputs, string])[] = [
  ["chwPump", "Chilled water pump"], ["cwPump", "Condenser water pump"], ["oilPump", "Oil pump"], ["towerFan", "Tower fan, low speed"],
];
const STEP_WORD = { done: "Done", now: "Now", stopped: "Stopped here", waiting: "" } as const;

export function ChServiceTool({ s, controls, setControls, onClose }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("home");
  const [trend, setTrend] = useState<readonly Sample[]>([]);
  const powered = s.control;
  const home = chHome(s);
  const readings = chReadings(s);
  const water = chWater(s);
  const log = chAlarmLog(s);

  // Trends: a sample every three seconds of the plant's own time, kept while the screen is open (state adjusted while
  // rendering when the clock has moved on, React's pattern for state that follows a prop).
  const [seen, setSeen] = useState(-1);
  if (s.time !== seen) {
    setSeen(s.time);
    const last = trend[trend.length - 1];
    if (!last || s.time < last.t || s.time - last.t >= 3) {
      const sample: Sample = { t: s.time, lcw: s.lcw, ecw: s.ecw, evap: s.evapSatF, cond: s.condSatF, amps: s.amps, vanes: s.vanes };
      setTrend(!last || s.time < last.t ? [sample] : [...trend, sample].filter((x) => s.time - x.t <= TREND_SECONDS));
    }
  }

  // From the controls, not the plant's last step: a second quick press must count from the first.
  const setpoint = chSetpoint(controls);
  const setSetpoint = (v: number) => setControls({ ...controls, lcwSp: Math.min(50, Math.max(40, v)) });
  const start = () => setControls({ ...controls, run: true, test: undefined });
  const stop = () => setControls({ ...controls, run: false });
  const reset = () => setControls({ ...controls, alarmResets: (controls.alarmResets ?? 0) + 1 });
  const canTest = chCanTest(s);
  const toggleTest = (k: keyof ChTestOutputs) => setControls({ ...controls, test: { ...controls.test, [k]: !controls.test?.[k] } });

  const table = (caption: string, rows: readonly ChRow[]) => (
    <table className={styles.toolTable}>
      <caption>{caption}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <td>{r.name}</td>
            <td className={`${styles.toolValue} ${r.fault ? styles.toolFault : ""}`}>{powered ? r.value : "\u2014"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const tile = (name: string, value: string, note: string, bad = false) => (
    <section className={`${styles.toolCard} ${powered && bad ? styles.toolCardBad : ""}`}>
      <h3>{name}</h3>
      <p>{powered ? value : "\u2014"}</p>
      <small>{powered ? note : "No power"}</small>
    </section>
  );

  return (
    <div className={styles.toolBackdrop} role="dialog" aria-label="The chiller's touchscreen">
      <div className={styles.toolLaptop}>
        <header className={styles.toolHead}>
          <div>
            <strong>CH-1 chiller controller</strong>
            <span>{powered ? `${home.mode} \u00b7 Local ${home.local ? "ON" : "OFF"}` : "The screen is dark: the controller has no power"}</span>
          </div>
          <button type="button" onClick={onClose} className={styles.toolClose}>Close</button>
        </header>
        <nav className={styles.toolTabs} aria-label="Screen pages">
          {TABS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {id === "alarms" && powered && home.alarms.length ? `${name} (${home.alarms.length})` : name}
            </button>
          ))}
        </nav>
        <div className={styles.toolBody}>
          {tab === "home" ? (
            <div className={styles.toolSummary}>
              {powered && (home.alarms.length || home.alerts.length || home.override) ? (
                <ul className={styles.chBanner}>
                  {home.alarms.map((a) => <li key={a.code} className={styles.chBannerAlarm}><b>ALARM {a.code.slice(1)}</b> {a.text}</li>)}
                  {home.alerts.map((a) => <li key={a.code}><b>ALERT {a.code.slice(1)}</b> {a.text}</li>)}
                  {home.override ? <li>{home.override}</li> : null}
                </ul>
              ) : null}
              <div className={styles.chTiles}>
                {tile("Leaving chilled water", home.lcw, `Setpoint ${home.setpoint} \u00b0F`, home.lcwHigh || home.lcwFault)}
                {tile("Entering chilled water", home.ecw, "From the building")}
                {tile("Motor current", home.amps, "Percent of full load")}
                {tile("Guide vanes", home.vanes, "Position")}
              </div>
              <div className={styles.chButtons}>
                <span className={styles.toolSeg} role="group" aria-label="Local control">
                  <button type="button" aria-pressed={controls.run} disabled={!powered} onClick={start}>Start (Local ON)</button>
                  <button type="button" aria-pressed={!controls.run} disabled={!powered} onClick={stop}>Stop</button>
                </span>
                <span className={styles.toolSeg} role="group" aria-label="Leaving chilled water setpoint">
                  <span>Setpoint</span>
                  <button type="button" disabled={!powered || setpoint <= 40} aria-label="Setpoint down" onClick={() => setSetpoint(setpoint - 1)}>&minus;</button>
                  <strong className={styles.toolSet}>{setpoint} &deg;F</strong>
                  <button type="button" disabled={!powered || setpoint >= 50} aria-label="Setpoint up" onClick={() => setSetpoint(setpoint + 1)}>+</button>
                </span>
                <span className={styles.toolSeg}>
                  <button type="button" disabled={!powered || !home.alarms.length} onClick={reset}>Reset alarms</button>
                </span>
              </div>
              <h3 className={styles.chHeading}>Start sequence</h3>
              <ol className={styles.chSteps}>
                {chSequence(s).map((step) => (
                  <li key={step.id} data-state={powered ? step.state : "waiting"}>
                    <strong>{step.name}</strong>
                    <span>{powered ? step.detail : ""}</span>
                    <em>{powered ? STEP_WORD[step.state] : ""}</em>
                  </li>
                ))}
              </ol>
            </div>
          ) : tab === "readings" ? (
            <div className={styles.chColumns}>
              {table("Evaporator", readings.evap)}
              {table("Condenser", readings.cond)}
              {table("Oil and motor", readings.oil)}
            </div>
          ) : tab === "water" ? (
            <>
              <div className={styles.chColumns}>
                {table("Flow switches", water.switches)}
                {table("Water temperatures", water.temps)}
                {table("What the controller has switched on", water.outputs)}
              </div>
              <h3 className={styles.chHeading}>Controls test: run an output by hand</h3>
              <p className={styles.toolEmpty}>{canTest ? "The chiller is off. Switch one on, then go put your meter and your eyes on it." : !powered ? "No power at the controller." : s.ctl.run ? "Press Stop on the Home page first. The test only answers with the chiller off." : "The chiller is shutting down. The test answers once it reads Ready to start."}</p>
              <div className={styles.chButtons}>
                {TESTS.map(([k, name]) => (
                  <span key={k} className={styles.toolSeg} role="group" aria-label={`${name}: off or on`}>
                    <span>{name}</span>
                    <button type="button" aria-pressed={!controls.test?.[k]} disabled={!canTest} onClick={() => (controls.test?.[k] ? toggleTest(k) : undefined)}>Off</button>
                    <button type="button" aria-pressed={Boolean(controls.test?.[k])} disabled={!canTest} onClick={() => (controls.test?.[k] ? undefined : toggleTest(k))}>On</button>
                  </span>
                ))}
              </div>
            </>
          ) : tab === "alarms" ? (
            <>
              <p className={styles.toolActions}>
                <button type="button" disabled={!powered || !home.alarms.length} onClick={reset}>Reset alarms</button>
                <span>Clears latched alarms. A problem that is still there trips it again.</span>
              </p>
              <table className={styles.toolTable}>
                <thead><tr><th>State</th><th>Code</th><th>What it says</th></tr></thead>
                <tbody>
                  {!powered || log.length === 0 ? (
                    <tr><td colSpan={3}>{powered ? "No alarms since you arrived." : "No power at the controller."}</td></tr>
                  ) : (
                    log.map((a, k) => (
                      <tr key={`${a.code}-${k}`}>
                        <td className={a.active ? styles.toolFault : ""}>{a.active ? (a.kind === "alarm" ? "Active" : "Alert") : "Cleared"}</td>
                        <td className={styles.toolTerm}>{a.code.slice(1)}</td>
                        <td>{a.text}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          ) : (
            <Trends samples={trend} />
          )}
        </div>
        <footer className={styles.toolFoot}>The screen shows what the controller&apos;s own sensors tell it. Prove it with your meter.</footer>
      </div>
    </div>
  );
}

function Trends({ samples }: { readonly samples: readonly Sample[] }) {
  if (samples.length < 2) return <p className={styles.toolEmpty}>Collecting: the trends fill in while this screen is open and the plant runs.</p>;
  const t1 = samples[samples.length - 1].t;
  const t0 = Math.max(samples[0].t, t1 - TREND_SECONDS);
  const W = 640;
  const H = 150;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const line = (get: (p: Sample) => number, lo: number, hi: number) =>
    samples.map((p, k) => `${k ? "L" : "M"}${x(p.t).toFixed(1)} ${(H - ((Math.min(hi, Math.max(lo, get(p))) - lo) / (hi - lo)) * H).toFixed(1)}`).join(" ");
  const span = Math.round((t1 - t0) / 60);
  const chart = (title: string, label: string, lines: readonly (readonly [string, string, (p: Sample) => number])[], lo: number, hi: number) => (
    <figure>
      <figcaption>{title} (last {span} min)</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        {lines.map(([name, cls, get]) => <path key={name} d={line(get, lo, hi)} className={cls} />)}
      </svg>
      <p>{lines.map(([name, cls]) => <span key={name} className={cls === styles.toolLineA ? styles.toolKeyA : cls === styles.toolLineB ? styles.toolKeyB : styles.toolKeyC}>{name}</span>)}</p>
    </figure>
  );
  return (
    <div className={styles.toolTrends}>
      {chart("Chilled water, 35-75 \u00b0F", "Leaving and entering chilled water", [["Leaving", styles.toolLineA, (p) => p.lcw], ["Entering", styles.toolLineB, (p) => p.ecw]], 35, 75)}
      {chart("Refrigerant saturation, 20-140 \u00b0F", "Evaporator and condenser saturation temperatures", [["Evaporator", styles.toolLineA, (p) => p.evap], ["Condenser", styles.toolLineB, (p) => p.cond]], 20, 140)}
      {chart("Motor current and guide vanes, 0-120 %", "Motor current and guide vane position", [["Motor current", styles.toolLineA, (p) => p.amps], ["Guide vanes", styles.toolLineC, (p) => p.vanes]], 0, 120)}
    </div>
  );
}
