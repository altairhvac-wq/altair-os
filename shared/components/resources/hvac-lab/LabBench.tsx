"use client";

import { ArrowLeft, ArrowRight, Check, Fan, Lightbulb, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WIRES, type NodeId } from "@/shared/lib/hvac-lab/circuit";
import type { Grade } from "@/shared/lib/hvac-lab/evidence";
import { callNumber, DIAGNOSES, type Diagnosis, type Fault, FAULTS, SECTIONS } from "@/shared/lib/hvac-lab/faults";
import { displayText } from "@/shared/lib/hvac-lab/furnace";
import { POINTS, type ViewId, VIEWS } from "@/shared/lib/hvac-lab/points";
import { markSolved, markToured } from "@/shared/lib/hvac-lab/progress";
import { TOUR } from "@/shared/lib/hvac-lab/tour";
import styles from "./lab.module.css";
import { groupsOf, Stage } from "./Stage";
import { type LogEntry, type MeterMode, pointName, type Screen, type Hint, useBench } from "./useBench";
import { DIAGRAM_SIZE, WiringDiagram } from "./WiringDiagram";
import { ZoomBox } from "./ZoomBox";

export type LabMode = "help" | "solo" | "live" | "tour";
type Sheet = "none" | "answer" | "result";
type PhoneTab = "picture" | "wiring" | "readings";

const TOOLS: readonly { readonly mode: MeterMode; readonly mark: string; readonly name: string }[] = [
  { mode: "volts", mark: "V", name: "Volts" },
  { mode: "ohms", mark: "Ω", name: "Ohms" },
  { mode: "microamps", mark: "µA", name: "Flame" },
  { mode: "amps", mark: "A", name: "Clamp" },
  { mode: "pressure", mark: "in.", name: "Pressure" },
  { mode: "temperature", mark: "°F", name: "Temp" },
  { mode: "look", mark: "Look", name: "Closer" },
];

export function formatValue(mode: MeterMode, v: number | string | null): string {
  if (v === null) return "– –";
  if (typeof v === "string") return v;
  if (v === Infinity) return "OL";
  if (mode === "ohms") return v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1000 ? `${(v / 1000).toFixed(2)}k` : v.toFixed(1);
  if (mode === "temperature") return v.toFixed(0);
  if (mode === "volts") return (v < 0.05 ? 0 : v).toFixed(1);
  return (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
}

/** The terminal first: it is the part that must never be cut off. */
const leadName = (p: { readonly label: string; readonly group: string }) => `${p.label}, ${p.group}`;
const entryValue = (e: LogEntry) => (e.test.tool === "look" ? "" : `${formatValue(e.test.tool, e.value)}${e.value === Infinity ? "" : ` ${e.unit}`}`);

/** Leads left on long enough to see a change show the whole range they saw. */
function entryRange(e: LogEntry): string | null {
  if (!e.span || e.span.to - e.span.from < 6 || e.test.tool === "look") return null;
  const low = formatValue(e.test.tool, e.span.min);
  const high = formatValue(e.test.tool, e.span.max);
  const held = `${Math.round(e.span.to - e.span.from)} s`;
  return low === high ? `held ${held}, never changed` : `held ${held}, ${low} to ${high}`;
}

export function LabBench({ fault, mode, onClose, onAnother }: { readonly fault: Fault | null; readonly mode: LabMode; readonly onClose: () => void; readonly onAnother: () => void }) {
  const { screen, actions, grade, hint } = useBench(fault, mode === "tour" ? 1 : 4);
  const [view, setView] = useState<ViewId>(mode === "tour" ? TOUR[0].view : "system");
  const [sheet, setSheet] = useState<Sheet>("none");
  const [pick, setPick] = useState<Diagnosis | null>(null);
  const [result, setResult] = useState<Grade | null>(null);
  const [shown, setShown] = useState(false);
  const [tip, setTip] = useState<Hint | null>(null);
  const [suspects, setSuspects] = useState<{ readonly left: number; readonly cut: number } | null>(null);
  const [showSuspects, setShowSuspects] = useState(mode === "help");
  const [showCodes, setShowCodes] = useState(true);
  const [showPower, setShowPower] = useState(mode === "tour");
  const [tab, setTab] = useState<PhoneTab>("picture");
  const [step, setStep] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const f = screen.f;
  const stop = mode === "tour" ? TOUR[step] : null;

  useEffect(() => {
    root.current?.focus();
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);

  useEffect(() => {
    if (!stop) return;
    const id = window.setTimeout(() => {
      actions.goTo(stop.phase, stop.seconds, stop.call);
      actions.placeTest(stop.test);
      setView(stop.view);
    }, 0);
    return () => window.clearTimeout(id);
  }, [actions, stop]);

  // Counting suspects takes a moment, so it waits until the leads have settled.
  const visible = screen.log.filter((e) => !e.quiet);
  const newest = visible[0]?.id ?? 0;
  useEffect(() => {
    if (!showSuspects || mode === "tour" || screen.fixed) return;
    const id = window.setTimeout(() => {
      const g = grade();
      const cut = [...g.steps].reverse().find((s) => s.ruledOut > 0 && (s.reading as LogEntry).id >= newest)?.ruledOut ?? 0;
      setSuspects({ left: g.suspects.length, cut });
    }, newest ? 500 : 2500);
    return () => window.clearTimeout(id);
  }, [grade, mode, newest, screen.fixed, showSuspects, f.phase]);

  const pickNode = useCallback(
    (node: NodeId) => {
      const here = POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node && p.view === view);
      const any = here ?? POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
      if (any) actions.place(any.id);
    },
    [actions, view],
  );
  const pickPoint = useCallback((id: string) => actions.place(id), [actions]);

  /** Says what to test next, turns to the picture that shows it and lights up the points. */
  const askHint = () => {
    const next = hint();
    setTip(next);
    const first = next.points[0];
    if (!first) return;
    if (!next.points.some((p) => p.view === view)) setView(first.view);
    setTab("picture");
  };
  // On a phone the buttons sit below the picture, so bring the suggested one up.
  useEffect(() => {
    if (tip?.points.length) root.current?.querySelector("[data-hint]")?.scrollIntoView({ block: "nearest" });
  }, [tip, view]);
  const marked = useMemo(() => new Set(stop ? [] : tip?.points.filter((p) => p.id !== screen.red?.id && p.id !== screen.black?.id).map((p) => p.id)), [screen.black?.id, screen.red?.id, stop, tip]);
  const hintNodes = tip?.points.flatMap((p) => (p.spot.kind === "terminal" ? [p.spot.node] : []));

  const close = () => setSheet("none");
  const openAnswer = () => {
    actions.pause(true);
    setSheet("answer");
  };
  const backToWork = () => {
    actions.pause(false);
    close();
  };
  const submit = () => {
    const g = grade();
    setResult(g);
    setShown(false);
    if (fault && pick === fault.answer) markSolved(fault.id, g.proven);
    setSheet("result");
  };

  const redNode = screen.red?.spot.kind === "terminal" ? screen.red.spot.node : null;
  const blackNode = screen.black?.spot.kind === "terminal" ? screen.black.spot.node : null;
  const groups = useMemo(() => groupsOf(view), [view]);
  const code = displayText(f);
  const looseWire = Boolean(fault && !screen.fixed && fault.parts.openWires?.includes("statW"));
  const done = screen.fixed && f.phase === "heat" && f.phaseTime > 25;

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label="HVAC Lab bench" tabIndex={-1} className={`${styles.bench} ${mode === "live" ? styles.live : ""} ${styles[`tab_${tab}`]}`}>
      <header className={styles.top} inert={sheet !== "none"}>
        <button type="button" className={styles.leave} onClick={onClose} aria-label="Leave the lab">
          <X aria-hidden="true" size={19} />
        </button>
        <p className={styles.brand}>
          Altair <i>HVAC Lab</i>
        </p>
        <p className={styles.call}>
          {mode === "tour" ? (
            <>
              <b>See how it works.</b> A healthy furnace, one step at a time.
            </>
          ) : screen.fixed ? (
            <>
              <b>Repaired.</b> Watch it run a full cycle.
            </>
          ) : (
            <>
              <b>{fault ? `Call ${callNumber(fault.id)}. ` : ""}No heat.</b> House is at 62{"°"}F, thermostat is set to 70{"°"}F.
            </>
          )}
        </p>
        {mode === "live" ? <p className={styles.sealed}>The fault was picked at random. Nobody knows it yet.</p> : null}
        {mode !== "tour" && !screen.fixed ? (
          <button type="button" className={styles.gold} onClick={openAnswer}>
            I found it
          </button>
        ) : null}
      </header>

      <nav className={styles.phoneTabs} aria-label="Lab panels" inert={sheet !== "none"}>
        {(["picture", "wiring", "readings"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === "picture" ? "Furnace" : t === "wiring" ? "Wiring" : mode === "tour" ? "Lesson" : "Readings"}
          </button>
        ))}
      </nav>

      <div className={styles.columns} inert={sheet !== "none"}>
        <section className={styles.work} aria-label="The furnace">
          <div className={styles.views} role="group" aria-label="Choose a view">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} className={view !== v.id && tip?.points.some((p) => p.view === v.id && marked.has(p.id)) ? styles.marked : undefined} onClick={() => setView(v.id)}>
                <span className={styles.long}>{v.label}</span>
                <span className={styles.short}>{v.short}</span>
              </button>
            ))}
          </div>
          <div className={styles.stage}>
            <Stage view={view} f={f} looseWire={looseWire} red={screen.red} black={screen.black} showCodes={showCodes} glow={stop ? (screen.red?.view === view ? screen.red.id : null) : null} marked={marked} onPick={pickPoint} />
          </div>
          <ul className={styles.signs} aria-label="What you can see and hear">
            <Sign name="Display" on={Boolean(code) && code !== "IdL"} value={!code ? "Dark" : showCodes ? code : "Lit"} mono={Boolean(code) && showCodes} />
            <Sign name="Inducer" on={f.inducerSpeed > 0.4} value={f.inducerSpeed > 0.4 ? "Running" : f.circuit.relayInducer && f.circuit.inducerTurning === false && !f.circuit.inducerOpen && f.phaseTime > 2 ? "Humming" : "Off"} spin={f.inducerSpeed} />
            <Sign name="Igniter" on={f.igniterHeat > 0.5} value={f.igniterHeat > 0.5 ? "Glowing" : "Dark"} />
            <Sign name="Flame" on={f.flame > 0.3} value={f.flame > 0.3 ? "Burning" : "None"} />
            <Sign name="Blower" on={f.blowerSpeed > 0.4} value={f.blowerSpeed > 0.4 ? "Running" : "Off"} spin={f.blowerSpeed} />
          </ul>
          <div className={styles.points}>
            {groups.map((g, i) => (
              <div key={g.name} className={styles.group}>
                <h3>
                  {g.name === "Look" || g.name === "Amps" ? null : <b aria-hidden="true">{i + 1}</b>}
                  {g.name === "Look" ? "Look closer" : g.name === "Amps" ? "Clamp a wire" : g.name}
                </h3>
                <div>
                  {g.points.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`${styles.point} ${p.id === screen.red?.id ? styles.red : p.id === screen.black?.id ? styles.black : marked.has(p.id) ? styles.marked : ""}`}
                      aria-label={pointName(p)}
                      data-hint={marked.has(p.id) || undefined}
                      aria-pressed={p.id === screen.red?.id || p.id === screen.black?.id}
                      onClick={() => pickPoint(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className={styles.controls}>
            <Toggle on={screen.controls.serviceSwitch} onClick={() => actions.setPower(!screen.controls.serviceSwitch)} label={screen.controls.serviceSwitch ? "Power on" : "Power off"} />
            <Toggle on={screen.controls.callForHeat} onClick={() => actions.setCall(!screen.controls.callForHeat)} label={screen.controls.callForHeat ? "Calling for heat" : "No heat call"} />
            <Toggle on={screen.hold} onClick={() => actions.setHold(!screen.hold)} label="Hold time here" />
            <div className={styles.speed} role="group" aria-label="Speed">
              {[1, 4, 12].map((s) => (
                <button key={s} type="button" aria-pressed={screen.speed === s} onClick={() => actions.setSpeed(s)}>
                  {s === 1 ? "Real time" : `${s}x`}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.paper} aria-label="Wiring diagram">
          <h2>
            Wiring diagram
            <Toggle small on={showPower} onClick={() => setShowPower(!showPower)} label="Show power" />
          </h2>
          <ZoomBox width={DIAGRAM_SIZE.width} height={DIAGRAM_SIZE.height} label="Wiring diagram" max={4}>
            <WiringDiagram red={redNode} black={blackNode} onPick={pickNode} volts={showPower ? screen.volts : null} circuit={f.circuit} glow={stop && (stop.test.tool === "volts" || stop.test.tool === "ohms") ? [stop.test.a, stop.test.b] : hintNodes} />
          </ZoomBox>
          {showPower ? (
            <p className={styles.key}>
              <i className={styles.keyHot} /> 120 V <i className={styles.keyLow} /> 24 V <i className={styles.keyWeak} /> partial <i className={styles.keyDead} /> none
            </p>
          ) : null}
        </section>

        <aside className={styles.side}>
          {mode === "live" ? <div className={styles.camera}>Your camera goes here</div> : null}
          <Meter screen={screen} actions={actions} />
          {stop ? (
            <Lesson
              step={step}
              onStep={(n) => {
                setStep(n);
                if (n === TOUR.length - 1) markToured();
              }}
              onClose={onAnother}
            />
          ) : (
            <>
              {done ? (
                <div className={styles.good}>
                  <b>It is heating.</b>
                  <span>Flame signal {f.flameUa.toFixed(1)} {"µ"}A, supply air {f.supplyTemp.toFixed(0)}{"°"}F, no code on the board.</span>
                  <button type="button" className={styles.gold} onClick={onAnother}>
                    Take another call
                  </button>
                </div>
              ) : null}
              {!screen.fixed && showSuspects && suspects ? (
                <p className={styles.suspects} aria-live="polite">
                  <b>{suspects.left}</b>
                  <span>
                    {suspects.left === 1 ? "problem still fits everything you've found" : "problems still fit everything you've found"}
                    {suspects.cut > 0 ? <em> That last test ruled out {suspects.cut}.</em> : null}
                  </span>
                </p>
              ) : null}
              {tip && !screen.fixed ? <p className={styles.tip} role="status">{tip.text}</p> : null}
              <div className={styles.log}>
                <h2>
                  Your readings <span>{visible.length || ""}</span>
                </h2>
                {visible.length ? null : <p>Every reading is kept here. Leave the leads on while the furnace runs and the lab keeps the low and the high, like MIN/MAX on your meter.</p>}
                <ol>
                  {visible.slice(0, 60).map((e) => (
                    <li key={e.id}>
                      <span>{e.label}</span>
                      <b>{entryValue(e)}</b>
                      <small>{e.test.tool === "look" ? String(e.value) : `${e.when}${entryRange(e) ? `, ${entryRange(e)}` : ""}${e.controls.lifted.length ? ", wires lifted" : ""}`}</small>
                    </li>
                  ))}
                </ol>
              </div>
              {screen.fixed ? null : (
                <div className={styles.options}>
                  {mode === "help" ? (
                    <button type="button" className={styles.plain} onClick={askHint}>
                      <Lightbulb aria-hidden="true" size={16} /> What should I test next?
                    </button>
                  ) : null}
                  <Toggle small on={showSuspects} onClick={() => setShowSuspects(!showSuspects)} label="Count suspects" />
                  <Toggle small on={showCodes} onClick={() => setShowCodes(!showCodes)} label="Fault codes" />
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {sheet === "answer" ? (
        <AnswerSheet pick={pick} onPick={setPick} onSubmit={submit} onBack={backToWork} readings={visible.length} />
      ) : null}
      {sheet === "result" && result && pick && fault ? (
        <ResultSheet
          fault={fault}
          pick={pick}
          grade={result}
          shown={shown}
          unsafe={screen.unsafe}
          onShow={() => setShown(true)}
          onBack={backToWork}
          onRepair={() => {
            actions.repair();
            setTab("picture");
            actions.pause(false);
            setTip(null);
            setView("system");
            close();
          }}
          onAnother={onAnother}
        />
      ) : null}
    </div>
  );
}

function Sign({ name, value, on, spin = 0, mono = false }: { readonly name: string; readonly value: string; readonly on: boolean; readonly spin?: number; readonly mono?: boolean }) {
  return (
    <li className={on ? styles.on : undefined}>
      <span>{name}</span>
      <b className={mono ? styles.mono : undefined}>
        {value}
        {spin > 0.05 ? <Fan aria-hidden="true" size={14} className={styles.spin} style={{ animationDuration: `${(0.55 / Math.max(0.2, spin)).toFixed(2)}s` }} /> : null}
      </b>
    </li>
  );
}

function Toggle({ on, onClick, label, small = false }: { readonly on: boolean; readonly onClick: () => void; readonly label: string; readonly small?: boolean }) {
  return (
    <button type="button" className={`${styles.toggle} ${small ? styles.small : ""}`} aria-pressed={on} onClick={onClick}>
      <i aria-hidden="true" />
      {label}
    </button>
  );
}

function Meter({ screen, actions }: { readonly screen: Screen; readonly actions: ReturnType<typeof useBench>["actions"] }) {
  const twoLead = screen.mode === "volts" || screen.mode === "ohms";
  const words = screen.mode === "look" && typeof screen.value === "string";
  const name = TOOLS.find((t) => t.mode === screen.mode)?.name ?? "";
  const title: Record<MeterMode, string> = { volts: "AC volts", ohms: "Ohms", microamps: "DC microamps", amps: "Clamp meter", pressure: "Pressure gauge", temperature: "Thermometer", look: "Look closer" };
  const lifted = screen.controls.lifted;
  const under = screen.note || (screen.value === Infinity ? "Open. No path through it." : lifted.length ? `${lifted.length} wire${lifted.length === 1 ? "" : "s"} lifted: the part by itself` : screen.mode === "ohms" ? "Still wired in. Other paths can change this." : "");
  return (
    <section className={styles.meter} aria-label={`Meter, ${name}`}>
      <div>
        <div className={`${styles.lcd} ${screen.danger ? styles.danger : ""}`}>
          <p>
            <span>{title[screen.mode]}</span>
            <span>{screen.hold ? "Time held" : ""}</span>
          </p>
          <output aria-live={words ? "polite" : "off"} className={words ? styles.words : undefined}>
            {screen.danger ? "STOP" : formatValue(screen.mode, screen.value)}
            {screen.value !== null && screen.value !== Infinity && !words ? <small>{screen.unit}</small> : null}
          </output>
          <p className={styles.under} aria-live="polite">{under}</p>
        </div>
        <div className={styles.tools}>
          {TOOLS.map((t) => (
            <button key={t.mode} type="button" aria-label={t.name} aria-pressed={screen.mode === t.mode} onClick={() => actions.setMode(t.mode)}>
              <b>{t.mark}</b>
              <span>{t.name}</span>
            </button>
          ))}
          <button type="button" aria-label="Clear the leads" onClick={() => actions.clearLeads()}>
            <b>
              <Undo2 aria-hidden="true" size={15} />
            </b>
            <span>Clear</span>
          </button>
        </div>
        <div className={styles.leads}>
          <button type="button" className={styles.redLead} aria-pressed={twoLead && screen.nextLead === "red"} onClick={() => actions.setLead("red")}>
            <span>{twoLead ? "Red lead" : name}</span>
            <b>{screen.red ? leadName(screen.red) : "Not placed"}</b>
          </button>
          {twoLead ? (
            <button type="button" className={styles.blackLead} aria-pressed={screen.nextLead === "black"} onClick={() => actions.setLead("black")}>
              <span>Black lead</span>
              <b>{screen.black ? leadName(screen.black) : "Not placed"}</b>
            </button>
          ) : null}
        </div>
        {screen.mode === "ohms" ? (
          <Toggle small on={screen.liftWires} onClick={() => actions.setLift(!screen.liftWires)} label={lifted.length ? `Lifted: ${lifted.map((w) => WIRES[w].colour).join(", ")}` : "Lift the wires off this part"} />
        ) : null}
      </div>
    </section>
  );
}

function Lesson({ step, onStep, onClose }: { readonly step: number; readonly onStep: (n: number) => void; readonly onClose: () => void }) {
  const stop = TOUR[step];
  const last = step === TOUR.length - 1;
  return (
    <section className={styles.lesson} aria-live="polite">
      <p>
        Step {step + 1} of {TOUR.length}, {SECTIONS.find((s) => s.id === stop.section)?.title.toLowerCase()}
      </p>
      <h2>{stop.title}</h2>
      <p>{stop.what}</p>
      <p className={styles.rule}>
        <b>Remember:</b> {stop.rule}
      </p>
      <div className={styles.steps}>
        <button type="button" className={styles.plain} disabled={step === 0} onClick={() => onStep(step - 1)}>
          <ArrowLeft aria-hidden="true" size={16} /> Back
        </button>
        {last ? (
          <button type="button" className={styles.gold} onClick={onClose}>
            Take a service call
          </button>
        ) : (
          <button type="button" className={styles.gold} onClick={() => onStep(step + 1)}>
            Next <ArrowRight aria-hidden="true" size={16} />
          </button>
        )}
      </div>
      <div className={styles.bar} aria-hidden="true">
        <i style={{ width: `${((step + 1) / TOUR.length) * 100}%` }} />
      </div>
    </section>
  );
}

const GROUPS = [...new Set(Object.values(DIAGNOSES).map((d) => d.group))];

function AnswerSheet({ pick, onPick, onSubmit, onBack, readings }: { readonly pick: Diagnosis | null; readonly onPick: (d: Diagnosis) => void; readonly onSubmit: () => void; readonly onBack: () => void; readonly readings: number }) {
  return (
    <div className={styles.sheet} role="group" aria-label="Name the problem">
      <div className={styles.inner}>
        <h1>What{"’"}s wrong with it?</h1>
        <p className={styles.lede}>
          {readings ? `You have ${readings} reading${readings === 1 ? "" : "s"}. The lab will check which problems they rule out.` : "You haven’t taken any readings yet, so you can name it but you can’t prove it."}
        </p>
        <div className={styles.answers}>
          {GROUPS.map((g) => (
            <fieldset key={g}>
              <legend>{g}</legend>
              {(Object.keys(DIAGNOSES) as Diagnosis[])
                .filter((d) => DIAGNOSES[d].group === g)
                .map((d) => (
                  <button key={d} type="button" aria-pressed={pick === d} onClick={() => onPick(d)}>
                    {DIAGNOSES[d].label}
                  </button>
                ))}
            </fieldset>
          ))}
        </div>
        <div className={styles.foot}>
          <button type="button" className={styles.gold} disabled={!pick} onClick={onSubmit}>
            Check my answer
          </button>
          <button type="button" className={styles.plain} onClick={onBack}>
            Keep testing
          </button>
        </div>
      </div>
    </div>
  );
}

function ResultSheet({
  fault, pick, grade, shown, unsafe, onShow, onBack, onRepair, onAnother,
}: {
  readonly fault: Fault;
  readonly pick: Diagnosis;
  readonly grade: Grade;
  readonly shown: boolean;
  readonly unsafe: number;
  readonly onShow: () => void;
  readonly onBack: () => void;
  readonly onRepair: () => void;
  readonly onAnother: () => void;
}) {
  const right = pick === fault.answer;
  const fuse = fault.answer === "cableShort" && pick === "fuse";
  const reveal = right || shown;
  const useful = grade.steps.filter((s) => s.ruledOut > 0);
  const visible = grade.steps.filter((s) => !(s.reading as LogEntry).quiet);
  const others = [...new Set(grade.suspects.filter((s) => s.answer !== fault.answer).map((s) => DIAGNOSES[s.answer].label.toLowerCase()))];
  const lower = DIAGNOSES[pick].label.replace(/^./, (c) => c.toLowerCase());
  const title = shown && !right ? "Here’s what it was." : fuse ? "The fuse is blown. What blew it?" : !right ? `It’s not the ${lower}.` : grade.proven ? "You found it, and you proved it." : "Right. Now prove it.";
  return (
    <div className={styles.sheet} role="group" aria-label="Your result" aria-live="polite">
      <div className={styles.inner}>
        <h1>{title}</h1>
        {reveal ? (
          <p className={styles.lede}>
            <b>{fault.name}.</b> {fault.why}
          </p>
        ) : (
          <p className={styles.lede}>{fuse ? "A new fuse would blow the moment you turned it on. Something in the 24 volt wiring is shorted. Find it." : "Something else is keeping this furnace from heating. Find the last thing that worked, then measure what should have happened next."}</p>
        )}
        <div className={styles.results}>
          <section>
            <h2>What your testing ruled out</h2>
            <ul>
              <li className={styles.mark}>
                <b>{FAULTS.length - grade.afterSymptoms} of {FAULTS.length}</b> problems were ruled out just by watching where it stopped.
              </li>
              {useful.map((s) => {
                const e = s.reading as LogEntry;
                return (
                  <li key={e.id} className={styles.mark}>
                    <b>{e.label}</b> {entryValue(e) || String(e.value)}
                    <em>
                      ruled out {s.ruledOut} more
                    </em>
                  </li>
                );
              })}
              {reveal && others.length ? (
                <li className={styles.miss}>
                  Your readings would also fit: <b>{others.slice(0, 4).join(", ")}</b>. Keep testing to settle it.
                </li>
              ) : null}
              {right && !grade.measured ? <li className={styles.miss}>Nothing you measured narrowed it down. Measure the part that failed.</li> : null}
              {!reveal ? (
                <li>
                  <b>{grade.suspects.length}</b> {grade.suspects.length === 1 ? "problem still fits" : "problems still fit"} everything you found.
                </li>
              ) : null}
            </ul>
          </section>
          <section>
            <h2>How you worked</h2>
            <ul>
              <li className={unsafe ? styles.miss : styles.mark}>
                {unsafe ? (
                  <>
                    <b>Watch this.</b> You put an ohmmeter where there was voltage. On a real furnace that can ruin the meter or hurt you.
                  </>
                ) : (
                  <>
                    <b>Safe.</b> You never put an ohmmeter on a live circuit.
                  </>
                )}
              </li>
              <li className={styles.mark}>
                <b>{visible.length}</b> reading{visible.length === 1 ? "" : "s"} taken, and <b>{useful.length}</b> narrowed it down.
              </li>
              {reveal ? (
                <li>
                  <b>The repair:</b> {fault.fix}
                </li>
              ) : null}
            </ul>
          </section>
        </div>
        <div className={styles.foot}>
          {reveal ? (
            <button type="button" className={styles.gold} onClick={onRepair}>
              <Check aria-hidden="true" size={17} /> Make the repair and run it
            </button>
          ) : null}
          {reveal && right && grade.proven ? null : (
            <button type="button" className={reveal ? styles.plain : styles.gold} onClick={onBack}>
              Keep testing
            </button>
          )}
          {reveal ? null : (
            <button type="button" className={styles.plain} onClick={onShow}>
              Show me the answer
            </button>
          )}
          <button type="button" className={styles.plain} onClick={onAnother}>
            Take another call
          </button>
        </div>
      </div>
    </div>
  );
}
