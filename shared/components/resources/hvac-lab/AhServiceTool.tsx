"use client";

/**
 * The air handler's service tool: a laptop on the controller's USB service port. The controller's points (its inputs
 * as it reads them, its outputs and their overrides), its alarms, and live trends; overrides go back into the
 * simulation through the bench's controls, so the unit answers them (a valve driven open, a fan started by hand) and
 * the meter agrees with what the tool says. Our own layout, in the spirit of the makers' service tools.
 */
import { useState } from "react";
import { type AhSetpointKey, type ServiceRow, activeOverrides, ahServiceAlarms, ahServiceRows, ahServiceSummary } from "@/shared/lib/hvac-lab/ah/service";
import { type AhControls, type AhOverrides, type AhState, ahSetpoints, sensed } from "@/shared/lib/hvac-lab/ah/unit";
import styles from "./lab.module.css";

type Props = {
  readonly s: AhState;
  readonly controls: AhControls;
  readonly setControls: (c: AhControls) => void;
  readonly onClose: () => void;
};

type Sample = { readonly t: number; readonly dat: number; readonly mat: number; readonly chwCmd: number; readonly chwFb: number; readonly speed: number; readonly stat: number };
const TREND_SECONDS = 600;

export function AhServiceTool({ s, controls, setControls, onClose }: Props) {
  const [tab, setTab] = useState<"summary" | "points" | "alarms" | "trends">("summary");
  const [trend, setTrend] = useState<readonly Sample[]>([]);
  const rows = ahServiceRows(s);
  const alarms = ahServiceAlarms(s);
  const ov = activeOverrides(s);
  const summary = ahServiceSummary(s);
  const powered = s.control;

  // Trends: a sample every two seconds of the unit's own time, the last ten minutes (kept as the unit runs: state
  // adjusted while rendering when the unit's clock has moved on, React's pattern for state that follows a prop).
  const [seen, setSeen] = useState(-1);
  if (s.time !== seen) {
    setSeen(s.time);
    const last = trend[trend.length - 1];
    if (!last || s.time < last.t || s.time - last.t >= 2) {
      const r = sensed(s, s.ctl.oatF ?? 92);
      const sample: Sample = { t: s.time, dat: r.sat, mat: r.mat, chwCmd: s.chwCmd, chwFb: s.chwPos, speed: s.speedCmd, stat: s.static };
      setTrend(!last || s.time < last.t ? [sample] : [...trend, sample].filter((x) => s.time - x.t <= TREND_SECONDS));
    }
  }

  // An override written at the operator's priority (8), held until released or for a time limit.
  const setOverride = (key: keyof AhOverrides, value: AhOverrides[typeof key] | undefined, minutes?: number | null) => {
    const next: Record<string, unknown> = { ...(controls.overrides ?? {}) };
    const until: Record<string, number> = { ...(controls.overrideUntil ?? {}) };
    if (value === undefined) { delete next[key]; delete until[key]; }
    else {
      next[key] = value;
      if (minutes === null) delete until[key];
      else if (minutes !== undefined) until[key] = s.time + minutes * 60;
    }
    setControls({ ...controls, overrides: Object.keys(next).length ? (next as AhOverrides) : undefined, overrideUntil: Object.keys(until).length ? until : undefined });
  };
  const releaseAll = () => setControls({ ...controls, overrides: undefined, overrideUntil: undefined });
  const alarmReset = () => setControls({ ...controls, alarmResets: (controls.alarmResets ?? 0) + 1 });
  const limitOf = (k: keyof AhOverrides) => {
    const u = controls.overrideUntil?.[k];
    return u === undefined ? "none" : String(Math.round((u - s.time) / 60) > 60 ? 480 : Math.round((u - s.time) / 60) > 15 ? 60 : 15);
  };
  const limitControl = (k: keyof AhOverrides, name: string) =>
    ov[k] !== undefined ? (
      <label className={styles.toolLimit}>
        <span>Priority 8, until</span>
        <select value={limitOf(k)} aria-label={`${name}: how long the override holds`} onChange={(e) => setOverride(k, ov[k], e.target.value === "none" ? null : Number(e.target.value))}>
          <option value="none">released</option>
          <option value="15">15 min</option>
          <option value="60">1 hour</option>
          <option value="480">8 hours</option>
        </select>
      </label>
    ) : null;
  const held = Object.keys(ov).length;

  // Setpoints: a step at a time between sensible ends; Default puts the design number back.
  // From the controls, not the unit's last step: a second quick press must count from the first.
  const sp = ahSetpoints(controls);
  const SETPOINTS: Record<AhSetpointKey, { name: string; now: number; step: number; lo: number; hi: number; say: (v: number) => string }> = {
    satSp: { name: "Discharge air setpoint", now: sp.sat, step: 1, lo: 50, hi: 65, say: (v) => `${v} \u00b0F` },
    staticSp: { name: "Duct static setpoint", now: sp.static, step: 0.1, lo: 0.5, hi: 2.5, say: (v) => `${v.toFixed(2)} in.` },
    minOa: { name: "Minimum outdoor air", now: Math.round(sp.minOa * 100), step: 5, lo: 0, hi: 100, say: (v) => `${v} %` },
  };
  const setSetpoint = (key: AhSetpointKey, shown: number | undefined) => {
    const value = shown === undefined ? undefined : key === "minOa" ? shown / 100 : shown;
    setControls({ ...controls, [key]: value });
  };
  const setpointControl = (key: AhSetpointKey) => {
    const p = SETPOINTS[key];
    const to = (v: number) => setSetpoint(key, Math.round(Math.min(p.hi, Math.max(p.lo, v)) * 100) / 100);
    return (
      <span className={styles.toolSeg} role="group" aria-label={p.name}>
        <button type="button" disabled={!powered || p.now <= p.lo} aria-label={`${p.name} down`} onClick={() => to(p.now - p.step)}>&minus;</button>
        <strong className={styles.toolSet}>{p.say(p.now)}</strong>
        <button type="button" disabled={!powered || p.now >= p.hi} aria-label={`${p.name} up`} onClick={() => to(p.now + p.step)}>+</button>
        {controls[key] !== undefined ? <button type="button" onClick={() => setSetpoint(key, undefined)}>Default</button> : null}
      </span>
    );
  };

  // An output: the program's (Auto), or held by hand.
  const handControl = (key: keyof AhOverrides, name: string, now: number) =>
    key === "fan" ? (
      <span className={styles.toolSeg} role="group" aria-label={`${name}: auto, hand on or hand off`}>
        <button type="button" aria-pressed={ov.fan === undefined} onClick={() => setOverride("fan", undefined)}>Auto</button>
        <button type="button" aria-pressed={ov.fan === true} disabled={!powered} onClick={() => setOverride("fan", true)}>Hand on</button>
        <button type="button" aria-pressed={ov.fan === false} disabled={!powered} onClick={() => setOverride("fan", false)}>Hand off</button>
        {limitControl("fan", name)}
      </span>
    ) : (
      <span className={styles.toolSeg} role="group" aria-label={`${name}: auto or hand`}>
        <button type="button" aria-pressed={ov[key] === undefined} onClick={() => setOverride(key, undefined)}>Auto</button>
        <button type="button" aria-pressed={ov[key] !== undefined} disabled={!powered} onClick={() => setOverride(key, Math.round(now))}>Hand</button>
        {ov[key] !== undefined ? (
          <>
            <input type="range" min={0} max={100} step={5} value={Number(ov[key])} aria-label={`${name}, by hand, %`} onChange={(e) => setOverride(key, Number(e.target.value))} />
            <strong className={styles.toolSet}>{Number(ov[key])} %</strong>
          </>
        ) : null}
        {limitControl(key, name)}
      </span>
    );
  const NOW: Record<keyof AhOverrides, number> = { fan: s.fanCmd ? 1 : 0, speed: s.speedCmd, chw: s.chwCmd, hw: s.hwCmd, oa: s.oaCmd };

  const valueCell = (r: ServiceRow) => <td className={`${styles.toolValue} ${r.fault ? styles.toolFault : ""} ${r.overridden ? styles.toolHeld : ""}`}>{powered ? r.value : "\u2014"}</td>;

  return (
    <div className={styles.toolBackdrop} role="dialog" aria-label="Service tool: the air handler's controller">
      <div className={styles.toolLaptop}>
        <header className={styles.toolHead}>
          <div>
            <strong>AHU-1 controller</strong>
            <span>{powered ? "Connected on the USB service port \u00b7 Tracer UC600" : "No connection: the controller has no power"}</span>
          </div>
          <button type="button" onClick={onClose} className={styles.toolClose}>Unplug</button>
        </header>
        <nav className={styles.toolTabs} aria-label="Service tool">
          {(["summary", "points", "alarms", "trends"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === "summary" ? "Summary" : t === "points" ? "Points" : t === "alarms" ? `Alarms${alarms.some((a) => a.active) ? ` (${alarms.filter((a) => a.active).length})` : ""}` : "Trends"}
            </button>
          ))}
          {held ? (
            <button type="button" className={styles.toolRelease} onClick={releaseAll}>
              Release {held === 1 ? "the override" : `all ${held} overrides`}
            </button>
          ) : null}
        </nav>
        <div className={styles.toolBody}>
          {tab === "summary" ? (
            <div className={styles.toolSummary}>
              <div className={styles.toolCards}>
                <section className={styles.toolCard}>
                  <h3>Mode</h3>
                  <p>{powered ? summary.mode : "\u2014"}</p>
                  <small>{powered ? summary.status : "No power at the controller"}</small>
                </section>
                <section className={`${styles.toolCard} ${summary.alarms.length ? styles.toolCardBad : ""}`}>
                  <h3>Active alarms</h3>
                  <p>{powered ? summary.alarms.length : "\u2014"}</p>
                  <small>{summary.alarms[0] ? summary.alarms[0].text : "None"}</small>
                </section>
                <section className={`${styles.toolCard} ${summary.overrides.length ? styles.toolCardHeld : ""}`}>
                  <h3>Overrides in force</h3>
                  <p>{summary.overrides.length}</p>
                  <small>{summary.overrides.length ? summary.overrides.map((o) => `${o.terminal} ${o.value}${o.left !== null ? ` (${Math.ceil(o.left / 60)} min left)` : ""}`).join(", ") : "All outputs in auto"}</small>
                </section>
              </div>
              <table className={`${styles.toolTable} ${styles.toolCompare}`}>
                <caption>Command and result: put anything in hand, or change a setpoint</caption>
                <thead><tr><th>What</th><th>Commanded / setpoint</th><th>Actual</th><th>Points</th><th>Change it</th></tr></thead>
                <tbody>
                  {summary.compare.map((c) => (
                    <tr key={c.name}>
                      <td>{c.name}</td>
                      <td className={styles.toolValue}>{powered ? c.cmd : "\u2014"}</td>
                      <td className={styles.toolValue}>{powered ? c.fb : "\u2014"}</td>
                      <td className={styles.toolSignal}>{c.what}</td>
                      <td>{"output" in c && c.output ? handControl(c.output, c.name, NOW[c.output]) : "setpoint" in c && c.setpoint ? setpointControl(c.setpoint) : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "points" ? (
            <>
              <table className={`${styles.toolTable} ${styles.toolOutputs}`}>
                <caption>Outputs</caption>
                <thead><tr><th>Terminal</th><th>Point</th><th>Value</th><th>Signal</th><th>Control</th></tr></thead>
                <tbody>
                  {rows.outputs.map((r) => (
                    <tr key={r.id}>
                      <td className={styles.toolTerm}>{r.terminal}</td>
                      <td>{r.name}</td>
                      {valueCell(r)}
                      <td className={styles.toolSignal}>{powered ? r.signal : ""}</td>
                      <td>{r.override ? handControl(r.override, r.name, NOW[r.override]) : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className={styles.toolTable}>
                <caption>Inputs (what the controller reads)</caption>
                <thead><tr><th>Terminal</th><th>Point</th><th>Value</th><th>Signal</th><th /></tr></thead>
                <tbody>
                  {rows.inputs.map((r) => (
                    <tr key={r.id}>
                      <td className={styles.toolTerm}>{r.terminal}</td>
                      <td>{r.name}</td>
                      {valueCell(r)}
                      <td className={styles.toolSignal}>{powered ? r.signal ?? "" : ""}</td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className={styles.toolTable}>
                <caption>Status and setpoints</caption>
                <tbody>
                  {rows.values.map((r) => (
                    <tr key={r.id}>
                      <td colSpan={2}>{r.name}</td>
                      {valueCell(r)}
                      <td colSpan={2}>{r.setpoint ? setpointControl(r.setpoint) : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : tab === "alarms" ? (
            <>
            <p className={styles.toolActions}>
              <button type="button" disabled={!powered} onClick={alarmReset}>Alarm reset</button>
              <span>Clears the controller&apos;s latched alarms. A freezestat still tripped or a drive still faulted raises its alarm again.</span>
            </p>
            <table className={styles.toolTable}>
              <thead><tr><th>State</th><th>Code</th><th>Alarm</th></tr></thead>
              <tbody>
                {alarms.length === 0 ? (
                  <tr><td colSpan={3}>{powered ? "No alarms." : "No connection."}</td></tr>
                ) : (
                  alarms.map((a, k) => (
                    <tr key={`${a.code}-${k}`}>
                      <td className={a.active ? styles.toolFault : ""}>{a.active ? (a.kind === "alarm" ? "Active" : "Alert") : "Cleared"}</td>
                      <td className={styles.toolTerm}>{a.code}</td>
                      <td>{a.text}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </>
          ) : (
            <Trends samples={trend} setpoint={sp.sat} />
          )}
        </div>
        <footer className={styles.toolFoot}>
          {held ? `${held} output${held === 1 ? "" : "s"} held by override: the program is not in control of ${held === 1 ? "it" : "them"}.` : "All outputs in auto: the program is in control."}
        </footer>
      </div>
    </div>
  );
}

function Trends({ samples, setpoint }: { readonly samples: readonly Sample[]; readonly setpoint: number }) {
  if (samples.length < 2) return <p className={styles.toolEmpty}>Collecting: the trends fill in as the unit runs.</p>;
  const t1 = samples[samples.length - 1].t;
  const t0 = Math.max(samples[0].t, t1 - TREND_SECONDS);
  const W = 640;
  const H = 150;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const line = (get: (p: Sample) => number, lo: number, hi: number) =>
    samples.map((p, k) => `${k ? "L" : "M"}${x(p.t).toFixed(1)} ${(H - ((Math.min(hi, Math.max(lo, get(p))) - lo) / (hi - lo)) * H).toFixed(1)}`).join(" ");
  const span = Math.round((t1 - t0) / 60);
  return (
    <div className={styles.toolTrends}>
      <figure>
        <figcaption>Air temperatures, 30-90 °F (last {span} min)</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Discharge and mixed air temperatures">
          <line x1={0} x2={W} y1={H - ((setpoint - 30) / 60) * H} y2={H - ((setpoint - 30) / 60) * H} className={styles.toolSp} />
          <path d={line((p) => p.mat, 30, 90)} className={styles.toolLineB} />
          <path d={line((p) => p.dat, 30, 90)} className={styles.toolLineA} />
        </svg>
        <p><span className={styles.toolKeyA}>Discharge air</span> <span className={styles.toolKeyB}>Mixed air</span> <span className={styles.toolKeySp}>Setpoint {setpoint} °F</span></p>
      </figure>
      <figure>
        <figcaption>Chilled water valve and fan, 0-100 %</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Chilled water valve command and feedback, fan speed">
          <path d={line((p) => p.speed, 0, 100)} className={styles.toolLineC} />
          <path d={line((p) => p.chwFb, 0, 100)} className={styles.toolLineB} />
          <path d={line((p) => p.chwCmd, 0, 100)} className={styles.toolLineA} />
        </svg>
        <p><span className={styles.toolKeyA}>CHW command (AO2)</span> <span className={styles.toolKeyB}>CHW feedback (UI5)</span> <span className={styles.toolKeyC}>Fan speed (AO1)</span></p>
      </figure>
      <figure>
        <figcaption>Duct static, 0-3 in. w.c.</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Duct static pressure">
          <path d={line((p) => p.stat, 0, 3)} className={styles.toolLineA} />
        </svg>
      </figure>
    </div>
  );
}
