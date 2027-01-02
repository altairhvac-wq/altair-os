"use client";

/**
 * The air handler's two screens, up close (owner 2027-01-02: "The VFD screen would be cool to if we could look into that
 * like we do with the laptop ... Looking into the monitor for the entire system ... All screens give us an accurate look
 * into what they would be in real life"). Reading either screen with the Screens tool opens it here, live, over the
 * bench; the reading goes in the log as before.
 *   - The drive's keypad: an ABB ACH580 with its hand-off-auto panel (ACH-AP-H). Its home view: the mode and the
 *     direction on the top line, three values (output frequency, motor current, motor torque), the two softkeys; a
 *     fault or a warning takes the screen the way the drive's does. Dark with no line power.
 *   - The unit's operator display on the control panel door: our own layout of what the controller reads and commands
 *     (not a copy of any maker's screens), the same values its serial screen and the service laptop give.
 */
import { X } from "lucide-react";
import { type AhState, CODE_TEXT, DRIVE_FAULT_TEXT, FLA, SAT_SP, STATIC_SP, sensed } from "@/shared/lib/hvac-lab/ah/unit";
import styles from "./lab.module.css";

export type ScreenItem = "display" | "keypad";

type Props = { readonly s: AhState; readonly item: ScreenItem; readonly onClose: () => void };

export function AhScreens({ s, item, onClose }: Props) {
  return (
    <div className={styles.toolBackdrop} role="dialog" aria-label={item === "keypad" ? "The drive's keypad, up close" : "The operator display, up close"} onClick={onClose}>
      <div className={styles.scrWrap} onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.scrClose} aria-label="Close" onClick={onClose}>
          <X aria-hidden="true" size={18} />
        </button>
        {item === "keypad" ? <Keypad s={s} /> : <Display s={s} />}
      </div>
    </div>
  );
}

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** [ABB] The ACH580's hand-off-auto panel: a monochrome screen over its keys, in the drive's grey bezel. */
function Keypad({ s }: { readonly s: AhState }) {
  const lit = s.line;
  const off = s.parts.driveOff;
  const mode = off ? "Off" : "Auto";
  const fault = s.driveFault !== "" ? DRIVE_FAULT_TEXT[s.driveFault] : "";
  const interlock = lit && !fault && !off && s.fanCmd && !s.interlock;
  // Motor torque, roughly as the drive shows it: the load current as a share of the motor's full-load current.
  const torque = s.driveRun ? Math.min(150, (s.amps / FLA) * 100) : 0;
  return (
    <figure className={styles.kpBody}>
      <figcaption className={styles.kpBrand}>
        <b>ABB</b> <span>ACH580</span>
      </figcaption>
      <div className={`${styles.kpLcd} ${lit ? "" : styles.kpDark}`} aria-live="polite">
        {!lit ? null : fault ? (
          <>
            <div className={styles.kpTop}>
              <span>{mode}</span>
              <span className={styles.kpWarn}>Fault</span>
            </div>
            <div className={styles.kpFault}>
              <b>{s.driveFault}</b>
              <span>{fault.replace(/^Fault \w+ /, "")}</span>
            </div>
            <div className={styles.kpSoft}>
              <span>Reset</span>
              <span>Menu</span>
            </div>
          </>
        ) : (
          <>
            <div className={styles.kpTop}>
              <span>{mode}</span>
              <span>{s.driveRun ? "\u21bb" : ""}</span>
              <span>{f1(s.driveRun ? s.hz : 0)} Hz</span>
            </div>
            {interlock ? (
              <div className={styles.kpFault}>
                <b>Warning</b>
                <span>Start interlock 1 (DI4) open</span>
              </div>
            ) : (
              <dl className={styles.kpRows}>
                <div><dt>Output frequency</dt><dd>{f1(s.driveRun ? s.hz : 0)} Hz</dd></div>
                <div><dt>Motor current</dt><dd>{(s.driveRun ? s.amps : 0).toFixed(2)} A</dd></div>
                <div><dt>Motor torque</dt><dd>{torque.toFixed(1)} %</dd></div>
              </dl>
            )}
            <div className={styles.kpSoft}>
              <span>Options</span>
              <span>Menu</span>
            </div>
          </>
        )}
      </div>
      <div className={styles.kpKeys} aria-hidden="true">
        <span className={styles.kpKey}>&#9664;</span>
        <span className={styles.kpKey}>&#9650;</span>
        <span className={styles.kpKey}>&#9660;</span>
        <span className={styles.kpKey}>&#9654;</span>
        <span className={`${styles.kpKey} ${styles.kpHoa}`}>Hand</span>
        <span className={`${styles.kpKey} ${styles.kpHoa} ${off ? styles.kpOn : ""}`}>Off</span>
        <span className={`${styles.kpKey} ${styles.kpHoa} ${!off ? styles.kpOn : ""}`}>Auto</span>
        <span className={styles.kpKey}>?</span>
      </div>
      <p className={styles.kpNote}>{!lit ? "The keypad is dark: no line power at the drive." : off ? "Stopped at the keypad (Off): it won't run from the controller until it's put back in Auto." : "In Auto the drive starts and runs at the speed the controller sends."}</p>
    </figure>
  );
}

/** The operator display on the control panel door: the controller's own picture of the unit. */
function Display({ s }: { readonly s: AhState }) {
  if (!s.control) {
    return (
      <figure className={styles.dsBody}>
        <div className={`${styles.dsScreen} ${styles.dsDark}`} />
        <p className={styles.kpNote}>The screen is dark: the controller has no 24 V power.</p>
      </figure>
    );
  }
  const r = sensed(s, s.ctl.oatF ?? 92);
  const staticSensed = s.parts.staticPegged ? 5 : s.parts.staticTubeOff ? 0 : s.static;
  const fan = !s.fanCmd ? "Off" : s.proven ? "On, proven" : "Commanded on, not proven";
  const deg = (x: number) => `${Math.round(x)}\u00b0F`;
  const tiles: readonly (readonly [string, string, string?])[] = [
    ["Supply air", deg(r.sat), `Setpoint ${SAT_SP}\u00b0F`],
    ["Duct static", `${staticSensed.toFixed(2)} in.`, `Setpoint ${STATIC_SP.toFixed(2)} in.`],
    ["Supply fan", fan, `Speed ${Math.round(s.speedCmd)}%`],
    ["Mixed air", deg(r.mat)],
    ["Return air", deg(s.rat)],
    ["Outdoor air", deg(r.oat)],
    ["Outdoor air damper", `${Math.round(s.oaCmd)}%`],
    ["Cooling valve", `${Math.round(s.chwCmd)}%`],
    ["Heating valve", `${Math.round(s.hwCmd)}%`],
  ];
  const alarms = s.alarms.map((a) => CODE_TEXT[a]);
  const alerts = s.alerts.map((a) => CODE_TEXT[a]);
  return (
    <figure className={styles.dsBody}>
      <div className={styles.dsScreen}>
        <header className={styles.dsHead}>
          <b>AHU-1</b>
          <span>Science wing</span>
          <span className={styles.dsMode}>{s.ctl.run ? "Occupied" : "Unoccupied"}</span>
        </header>
        {alarms.length ? (
          <p className={styles.dsAlarm}>
            <b>Alarm</b> {alarms.join(" \u00b7 ")}
          </p>
        ) : null}
        {alerts.length ? (
          <p className={styles.dsAlert}>
            <b>Alert</b> {alerts.join(" \u00b7 ")}
          </p>
        ) : null}
        <div className={styles.dsTiles}>
          {tiles.map(([k, v, sub]) => (
            <div key={k} className={styles.dsTile}>
              <span>{k}</span>
              <b>{v}</b>
              {sub ? <small>{sub}</small> : null}
            </div>
          ))}
        </div>
      </div>
      <p className={styles.kpNote}>The controller&rsquo;s own sensors: a bad sensor shows its bad number here, so check it against your thermometer.</p>
    </figure>
  );
}
