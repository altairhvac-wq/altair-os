"use client";

/**
 * The air handler's service tool: a laptop on the controller's USB service port. The controller's points (its inputs
 * as it reads them, its outputs and their overrides), its alarms, and live trends; overrides go back into the
 * simulation through the bench's controls, so the unit answers them (a valve driven open, a fan started by hand) and
 * the meter agrees with what the tool says. Our own layout, in the spirit of the makers' service tools.
 */
import { useState } from "react";
import { type ServiceRow, ahServiceAlarms, ahServiceRows } from "@/shared/lib/hvac-lab/ah/service";
import { type AhControls, type AhOverrides, type AhState, SAT_SP, sensed } from "@/shared/lib/hvac-lab/ah/unit";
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
  const [tab, setTab] = useState<"points" | "alarms" | "trends">("points");
  const [trend, setTrend] = useState<readonly Sample[]>([]);
  const rows = ahServiceRows(s);
  const alarms = ahServiceAlarms(s);
  const ov = controls.overrides ?? {};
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

  const setOverride = (key: keyof AhOverrides, value: AhOverrides[typeof key] | undefined) => {
    const next: Record<string, unknown> = { ...(controls.overrides ?? {}) };
    if (value === undefined) delete next[key];
    else next[key] = value;
    setControls({ ...controls, overrides: Object.keys(next).length ? (next as AhOverrides) : undefined });
  };
  const releaseAll = () => setControls({ ...controls, overrides: undefined });
  const held = Object.keys(ov).length;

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
          {(["points", "alarms", "trends"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === "points" ? "Points" : t === "alarms" ? `Alarms${alarms.some((a) => a.active) ? ` (${alarms.filter((a) => a.active).length})` : ""}` : "Trends"}
            </button>
          ))}
          {held ? (
            <button type="button" className={styles.toolRelease} onClick={releaseAll}>
              Release {held === 1 ? "the override" : `all ${held} overrides`}
            </button>
          ) : null}
        </nav>
        <div className={styles.toolBody}>
          {tab === "points" ? (
            <>
              <table className={styles.toolTable}>
                <caption>Outputs</caption>
                <thead><tr><th>Terminal</th><th>Point</th><th>Value</th><th>Signal</th><th>Control</th></tr></thead>
                <tbody>
                  {rows.outputs.map((r) => (
                    <tr key={r.id}>
                      <td className={styles.toolTerm}>{r.terminal}</td>
                      <td>{r.name}</td>
                      {valueCell(r)}
                      <td className={styles.toolSignal}>{powered ? r.signal : ""}</td>
                      <td>
                        {r.override === "fan" ? (
                          <span className={styles.toolSeg} role="group" aria-label={`${r.name}: auto, on or off`}>
                            <button type="button" aria-pressed={ov.fan === undefined} onClick={() => setOverride("fan", undefined)}>Auto</button>
                            <button type="button" aria-pressed={ov.fan === true} disabled={!powered} onClick={() => setOverride("fan", true)}>On</button>
                            <button type="button" aria-pressed={ov.fan === false} disabled={!powered} onClick={() => setOverride("fan", false)}>Off</button>
                          </span>
                        ) : r.override ? (
                          <span className={styles.toolSeg}>
                            <button type="button" aria-pressed={ov[r.override] === undefined} onClick={() => setOverride(r.override!, undefined)}>Auto</button>
                            <button type="button" aria-pressed={ov[r.override] !== undefined} disabled={!powered} onClick={() => setOverride(r.override!, Math.round(Number(r.value.replace(/[^\d.]/g, "")) || 0))}>Manual</button>
                            {ov[r.override] !== undefined ? (
                              <input
                                type="range" min={0} max={100} step={5} value={Number(ov[r.override])} aria-label={`${r.name}, manual %`}
                                onChange={(e) => setOverride(r.override!, Number(e.target.value))}
                              />
                            ) : null}
                          </span>
                        ) : null}
                      </td>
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
                      <td colSpan={2} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : tab === "alarms" ? (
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
          ) : (
            <Trends samples={trend} />
          )}
        </div>
        <footer className={styles.toolFoot}>
          {held ? `${held} output${held === 1 ? "" : "s"} held by override: the program is not in control of ${held === 1 ? "it" : "them"}.` : "All outputs in auto: the program is in control."}
        </footer>
      </div>
    </div>
  );
}

function Trends({ samples }: { readonly samples: readonly Sample[] }) {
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
          <line x1={0} x2={W} y1={H - ((SAT_SP - 30) / 60) * H} y2={H - ((SAT_SP - 30) / 60) * H} className={styles.toolSp} />
          <path d={line((p) => p.mat, 30, 90)} className={styles.toolLineB} />
          <path d={line((p) => p.dat, 30, 90)} className={styles.toolLineA} />
        </svg>
        <p><span className={styles.toolKeyA}>Discharge air</span> <span className={styles.toolKeyB}>Mixed air</span> <span className={styles.toolKeySp}>Setpoint {SAT_SP} °F</span></p>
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
