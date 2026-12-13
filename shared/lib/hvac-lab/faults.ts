/**
 * The service calls. Each one is a change to the furnace's parts and nothing
 * else: no readings, no codes, no symptoms are written here, because the
 * furnace works those out (circuit.ts, furnace.ts).
 *
 * `why` is what the technician learns after the call. `fix` is the repair.
 * `section` groups the calls by the part of the sequence they teach, so a
 * learner can see which parts of the system they have proven they understand.
 */
import { GOOD_PARTS, type Parts } from "@/shared/lib/hvac-lab/furnace";

export type Section = "power" | "lowVoltage" | "call" | "safeties" | "draft" | "ignition" | "gas" | "flame" | "airflow";

export const SECTIONS: readonly { readonly id: Section; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "120 volts in", text: "Breaker, switch, neutral, ground, door switch: the furnace needs all of them before it does anything." },
  { id: "lowVoltage", title: "Making 24 volts", text: "The transformer, the fuse and the board that runs everything else." },
  { id: "call", title: "The call for heat", text: "The thermostat is a switch. R goes out, W comes back." },
  { id: "safeties", title: "The safeties", text: "Rollout switches and limits: 24 volts has to get through every one." },
  { id: "draft", title: "Proving the draft", text: "The inducer pulls, the hose carries the vacuum, the pressure switch closes." },
  { id: "ignition", title: "The igniter", text: "120 volts for about 17 seconds, and it has to glow." },
  { id: "gas", title: "The gas", text: "24 volts opens the valve. Pressure in, pressure out." },
  { id: "flame", title: "Proving the flame", text: "A few millionths of an amp, through the flame, back to the board." },
  { id: "airflow", title: "Moving the heat", text: "The blower carries the heat away. If it can't, the limit steps in." },
];

/** What a technician can blame. Several faults can share a part. */
export type Diagnosis =
  | "switch" | "doorSwitch" | "polarity" | "neutral" | "ground"
  | "transformer" | "cableShort" | "board"
  | "thermostat" | "thermostatWire"
  | "rollout" | "limit" | "auxLimit" | "limitWire"
  | "inducer" | "inducerWire" | "hose" | "inducerPort" | "flue" | "pressureSwitch" | "pressureSwitchWire"
  | "igniter" | "igniterWire"
  | "gasSupply" | "gasPressure" | "gasValve" | "gasValveSwitch" | "gasValveWire"
  | "flameSensor" | "flameSensorWire" | "flameSensorGrounded"
  | "filter" | "blower" | "blowerWire" | "fuse";

export const DIAGNOSES: Readonly<Record<Diagnosis, { readonly label: string; readonly group: string }>> = {
  switch: { label: "Furnace power switch", group: "Power" },
  doorSwitch: { label: "Door switch", group: "Power" },
  neutral: { label: "Loose neutral", group: "Power" },
  polarity: { label: "Hot and neutral swapped", group: "Power" },
  ground: { label: "Missing ground", group: "Power" },
  transformer: { label: "Transformer", group: "24 volts" },
  fuse: { label: "Board fuse", group: "24 volts" },
  cableShort: { label: "Short in the thermostat cable", group: "24 volts" },
  board: { label: "Control board", group: "24 volts" },
  thermostat: { label: "Thermostat", group: "24 volts" },
  thermostatWire: { label: "Thermostat wire", group: "24 volts" },
  rollout: { label: "Rollout switch", group: "Safeties" },
  limit: { label: "High limit", group: "Safeties" },
  auxLimit: { label: "Auxiliary limit", group: "Safeties" },
  limitWire: { label: "Limit wiring", group: "Safeties" },
  pressureSwitch: { label: "Pressure switch", group: "Draft" },
  pressureSwitchWire: { label: "Pressure switch wiring", group: "Draft" },
  hose: { label: "Pressure switch hose", group: "Draft" },
  inducerPort: { label: "Plugged inducer port", group: "Draft" },
  inducer: { label: "Inducer motor", group: "Draft" },
  inducerWire: { label: "Inducer wiring or plug", group: "Draft" },
  flue: { label: "Blocked flue", group: "Draft" },
  igniter: { label: "Igniter", group: "Ignition and flame" },
  igniterWire: { label: "Igniter wiring or plug", group: "Ignition and flame" },
  flameSensor: { label: "Dirty flame sensor", group: "Ignition and flame" },
  flameSensorWire: { label: "Flame sensor wire", group: "Ignition and flame" },
  flameSensorGrounded: { label: "Flame sensor grounded out", group: "Ignition and flame" },
  gasSupply: { label: "Gas shut off", group: "Gas" },
  gasPressure: { label: "Low gas supply pressure", group: "Gas" },
  gasValve: { label: "Gas valve", group: "Gas" },
  gasValveSwitch: { label: "Gas valve switched off", group: "Gas" },
  gasValveWire: { label: "Gas valve wiring", group: "Gas" },
  filter: { label: "Plugged filter", group: "Airflow" },
  blower: { label: "Blower motor", group: "Airflow" },
  blowerWire: { label: "Blower wiring", group: "Airflow" },
};

export type Fault = {
  readonly id: string;
  readonly name: string;
  readonly section: Section;
  readonly answer: Diagnosis;
  readonly parts: Partial<Parts>;
  readonly fix: string;
  readonly why: string;
  /** 1 easy, 3 hard: how far the symptom sits from the cause. */
  readonly level: 1 | 2 | 3;
};

export const FAULTS: readonly Fault[] = [
  // ---------------------------------------------------------------- 120 volts in
  { id: "switch", name: "The furnace power switch failed open", section: "power", answer: "switch", level: 1, parts: { switchFailed: true },
    fix: "Replace the power switch.", why: "120 volts reached the switch and stopped there. Nothing after it had a chance. Always find out where the power stops before you blame what it feeds." },
  { id: "door-switch", name: "The door switch isn't closing", section: "power", answer: "doorSwitch", level: 1, parts: { doorSwitchFailed: true },
    fix: "Replace the door switch, and check that the door presses it fully.", why: "The door switch cuts 120 volts to the board when the blower door is off. Power came in on one side and never came out the other." },
  { id: "neutral", name: "A loose neutral in the junction box", section: "power", answer: "neutral", level: 3, parts: { openWires: ["neutral"] },
    fix: "Remake the neutral splice in the junction box.", why: "The hot leg was fine, so a quick check to ground read 120. But current needs a way back. With the neutral open, the white wires inside the furnace float up to 120 volts too, and there is no voltage across anything." },
  { id: "polarity", name: "Hot and neutral are swapped", section: "power", answer: "polarity", level: 2, parts: { reversed: true },
    fix: "Correct the swap ahead of the furnace switch, at the switch box or the panel.", why: "The board reads 120 volts, so it lights up. But its neutral sits at 120 to the cabinet, and proving a flame needs the correct polarity. Worse, the furnace switch now opens the neutral, so parts stay hot with the switch off." },
  { id: "ground", name: "The furnace has lost its ground", section: "power", answer: "ground", level: 3, parts: { openWires: ["ground"] },
    fix: "Reconnect the equipment ground all the way back to the panel.", why: "The flame signal returns to the board through the burners, the cabinet and the ground. Without a ground the cabinet floats, and the board can't trust the flame. It is also a shock hazard. On a real furnace the gas pipe or vent can hide this by grounding it a little." },
  // ---------------------------------------------------------------- 24 volts
  { id: "transformer-secondary", name: "The transformer's 24 volt winding is open", section: "lowVoltage", answer: "transformer", level: 1, parts: { secondaryOpen: true },
    fix: "Replace the transformer, and look for the short that may have killed it.", why: "120 volts in, nothing out. With no 24 volts the board has no power, so the display is dark and nothing can be called." },
  { id: "transformer-primary", name: "The transformer's 120 volt winding is open", section: "lowVoltage", answer: "transformer", level: 1, parts: { primaryOpen: true },
    fix: "Replace the transformer.", why: "120 volts was on the primary, but the winding was broken, so nothing was made on the other side. Power off, the ohmmeter shows which winding is open." },
  { id: "cable-short", name: "The thermostat cable is shorted and blew the fuse", section: "lowVoltage", answer: "cableShort", level: 3, parts: { fuseBlown: true, cableShort: true },
    fix: "Repair the thermostat cable, then replace the 3 amp fuse.", why: "The fuse did its job. R was touching C inside the cable, so a new fuse would blow right away. A blown fuse is a symptom. Find what blew it." },
  { id: "board-dead", name: "The control board is dead", section: "lowVoltage", answer: "board", level: 2, parts: { boardDead: true },
    fix: "Replace the control board.", why: "The board had 120 volts and 24 volts, and still did nothing. That is the only honest way to condemn a board: prove everything it needs is there, and what it should send out is not." },
  // ---------------------------------------------------------------- the call
  { id: "thermostat", name: "The thermostat never closes R to W", section: "call", answer: "thermostat", level: 1, parts: { statContactFailed: true },
    fix: "Replace the thermostat.", why: "The screen said heat, but the switch inside never closed. With R and W still on the thermostat you read 24 volts between them, and a closed switch would read zero." },
  { id: "w-wire", name: "The W wire is loose at the thermostat", section: "call", answer: "thermostatWire", level: 2, parts: { openWires: ["statW"] },
    fix: "Strip the W wire back and land it under the terminal.", why: "The thermostat closed, but the W wire had worked loose, so the request never got to the furnace. The display proves nothing. It gets its power from other wires." },
  { id: "r-wire", name: "The R wire is broken inside the cable", section: "call", answer: "thermostatWire", level: 2, parts: { openWires: ["statR"] },
    fix: "Move R to a spare conductor, or replace the cable.", why: "24 volts left the board on R and never arrived at the thermostat. With nothing coming in, the thermostat had nothing to send back." },
  // ---------------------------------------------------------------- safeties
  { id: "rollout", name: "A flame rollout switch tripped", section: "safeties", answer: "rollout", level: 2, parts: { rolloutTripped: true },
    fix: "Find out why flame came out of the burner box, then press the reset.", why: "The rollout switches feed R. When one opens, the whole 24 volt side loses its power. A tripped rollout is a warning: check the heat exchanger, the burners and the flue before you reset it." },
  { id: "limit", name: "The high limit is stuck open", section: "safeties", answer: "limit", level: 1, parts: { primaryLimitFailed: true },
    fix: "Replace the limit, after you check the filter and airflow.", why: "24 volts went into the limit and didn't come out, and the furnace was stone cold. A limit that's open on a hot furnace is doing its job. One that's open on a cold furnace has failed." },
  { id: "aux-limit", name: "The auxiliary limit on the blower housing is open", section: "safeties", answer: "auxLimit", level: 2, parts: { auxLimitFailed: true },
    fix: "Find out what overheated the blower compartment, then replace or reset the limit.", why: "It gives the same code as the high limit, because the two are in series. Walk the 24 volts from pin 1 and it stops at the auxiliary limit, down in the blower section." },
  { id: "limit-wire", name: "A wire came off between the limits", section: "safeties", answer: "limitWire", level: 3, parts: { openWires: ["limitLink"] },
    fix: "Reconnect the wire between the two limits.", why: "Both limits were closed. The wire between them wasn't connected. Checking only across each limit would have sent you looking for a part that was never bad." },
  // ---------------------------------------------------------------- draft
  { id: "switch-stuck", name: "The pressure switch is stuck closed", section: "draft", answer: "pressureSwitch", level: 2, parts: { pressureSwitchStuckClosed: true },
    fix: "Replace the pressure switch. Never leave one jumped.", why: "Before every start the board checks that the pressure switch is open. A switch that's closed with the inducer off can't prove anything, so the board refuses to go." },
  { id: "inducer-open", name: "The inducer motor winding is open", section: "draft", answer: "inducer", level: 1, parts: { inducerOpen: true },
    fix: "Replace the inducer.", why: "120 volts was at the plug and the motor didn't even hum. Power off, the winding read open. If the motor is hot, let it cool and read it again, because its built-in protector can open too." },
  { id: "inducer-seized", name: "The inducer motor is seized", section: "draft", answer: "inducer", level: 2, parts: { inducerSeized: true },
    fix: "Replace the inducer, and find what got into the wheel.", why: "The winding was good and it had 120 volts, but it couldn't turn. A stalled motor draws far more current than a running one, so the clamp meter gives it away. After a few minutes its built-in protector opens and it reads zero until it cools." },
  { id: "inducer-relay", name: "The board's inducer relay doesn't close", section: "draft", answer: "board", level: 2, parts: { inducerRelayFailed: true },
    fix: "Replace the control board.", why: "The board had the call and every safety, and still sent no voltage to the inducer." },
  { id: "inducer-plug", name: "The inducer plug is loose", section: "draft", answer: "inducerWire", level: 3, parts: { openWires: ["indHot"] },
    fix: "Reseat the inducer plug and check its pins.", why: "120 volts left the board and never reached the motor. The motor was good all along. Measure at both ends of the wire before you order the part." },
  { id: "hose", name: "The pressure switch hose is cracked", section: "draft", answer: "hose", level: 2, parts: { hoseSeal: 0.1 },
    fix: "Replace the hose.", why: "The inducer pulled a good vacuum, but it leaked away before it reached the switch. The switch was telling the truth about what it could feel." },
  { id: "port", name: "The inducer's pressure port is plugged", section: "draft", answer: "inducerPort", level: 3, parts: { portPlugged: true },
    fix: "Clear the port with a small drill bit turned by hand.", why: "The inducer ran, but soot and rust had sealed the little hole the hose reads from. No vacuum at the port, and the flue was clear." },
  { id: "flue", name: "The flue is blocked", section: "draft", answer: "flue", level: 3, parts: { flueOpen: 0.15 },
    fix: "Clear the vent and check it from the furnace to the cap. Then run a combustion and carbon monoxide test, and check anything else that shares the vent.", why: "With nowhere for the exhaust to go, pressure built in the vent and the vacuum fell short. The pressure switch stopped exhaust from coming into the house. That's why you never jump one." },
  { id: "inducer-weak", name: "The inducer wheel is loose on its shaft", section: "draft", answer: "inducer", level: 3, parts: { inducerStrength: 0.55 },
    fix: "Replace the inducer assembly.", why: "It ran and sounded close to normal, but couldn't pull enough. Low vacuum and a vent that isn't backed up point at the inducer itself." },
  { id: "switch-open", name: "The pressure switch won't close", section: "draft", answer: "pressureSwitch", level: 2, parts: { pressureSwitchFailedOpen: true },
    fix: "Replace the pressure switch with one of the same set point.", why: "There was plenty of vacuum at the switch, more than its label asks for, and the contacts stayed open. These rarely fail, so prove the vacuum first." },
  { id: "switch-wire", name: "The pressure switch wire is broken", section: "draft", answer: "pressureSwitchWire", level: 3, parts: { openWires: ["psNO"] },
    fix: "Repair the yellow wire between the pressure switch and pin 5.", why: "The switch closed and 24 volts came out of it, but pin 5 on the board never saw it. The code says pressure switch. The meter says wire." },
  // ---------------------------------------------------------------- ignition
  { id: "igniter", name: "The igniter is cracked", section: "ignition", answer: "igniter", level: 1, parts: { igniterOpen: true },
    fix: "Replace the igniter. Don't touch the element with bare fingers.", why: "It had 120 volts during warm-up and didn't glow. Power off and unplugged, it read open. A good one on this furnace reads 37 to 68 ohms." },
  { id: "igniter-relay", name: "The board's igniter relay doesn't close", section: "ignition", answer: "board", level: 2, parts: { igniterRelayFailed: true },
    fix: "Replace the control board.", why: "Draft was proven and pre-purge finished, but the board sent nothing to the igniter. A cold igniter isn't always a bad igniter." },
  { id: "igniter-plug", name: "The igniter plug isn't making contact", section: "ignition", answer: "igniterWire", level: 3, parts: { openWires: ["ignHot"] },
    fix: "Repair the plug and reseat it.", why: "The code says the igniter is open, and that's a trap. The board only knows no current is flowing. The igniter's resistance was good, and the voltage stopped at the plug." },
  // ---------------------------------------------------------------- gas
  { id: "gas-off", name: "The gas is shut off at the valve outside the furnace", section: "gas", answer: "gasSupply", level: 1, parts: { gasCockClosed: true },
    fix: "Find out who closed it and why, then open it and check for leaks.", why: "The igniter glowed and the gas valve had 24 volts, but there was no pressure coming in. The furnace was fine." },
  { id: "gas-low", name: "The gas supply pressure is too low", section: "gas", answer: "gasPressure", level: 3, parts: { gasSupply: 0.9 },
    fix: "Check the regulator and pipe size, and call the gas company.", why: "At rest the supply looked normal. The moment the valve opened, it fell away. The inlet needs at least 4.5 inches with gas flowing, so always watch it while the valve is open." },
  { id: "valve-coil", name: "The gas valve coil is open", section: "gas", answer: "gasValve", level: 2, parts: { valveCoilOpen: true },
    fix: "Replace the gas valve.", why: "24 volts was right at its terminals, and the coil was open, so it never pulled in. No current with voltage present means an open load." },
  { id: "valve-stuck", name: "The gas valve is stuck shut", section: "gas", answer: "gasValve", level: 2, parts: { valveStuck: true },
    fix: "Replace the gas valve.", why: "It had 24 volts, gas pressure in and a good coil, and no gas came out. Voltage, pressure in, pressure out: those three readings condemn a gas valve." },
  { id: "valve-switch", name: "The switch on the gas valve is off", section: "gas", answer: "gasValveSwitch", level: 1, parts: { valveSwitchOff: true },
    fix: "Turn the gas valve's switch to ON.", why: "24 volts at the valve, no current, and the coil reads open. That looks just like a bad valve. The switch on it was off, and off opens the coil. Turn it on and read it again." },
  { id: "valve-wire", name: "A wire to the gas valve is broken", section: "gas", answer: "gasValveWire", level: 3, parts: { openWires: ["valveHot"] },
    fix: "Repair the brown wire from pin 10 to the gas valve.", why: "The board put 24 volts on pin 10 and none of it reached the valve. Measure at the valve itself, not only at the board. Some boards catch this one and show a gas valve code." },
  { id: "valve-relay", name: "The board's gas valve relay doesn't close", section: "gas", answer: "board", level: 2, parts: { valveRelayFailed: true },
    fix: "Replace the control board.", why: "The igniter glowed and the limits were closed, but the board never put 24 volts on pin 10." },
  // ---------------------------------------------------------------- flame
  { id: "sensor-dirty", name: "The flame sensor is dirty", section: "flame", answer: "flameSensor", level: 1, parts: { rodClean: 0.06 },
    fix: "Clean the rod with steel wool and read the signal again.", why: "The burners lit and the board couldn't see it, so it shut the gas off. A thin coating you can barely see blocks the signal. Clean it first. They rarely need replacing." },
  { id: "sensor-wire", name: "The flame sensor wire is off", section: "flame", answer: "flameSensorWire", level: 2, parts: { openWires: ["flameWire"] },
    fix: "Reconnect or replace the orange wire.", why: "The flame was good and the rod was clean, but the signal never got out to the rod. A dirty rod gives a weak signal. An open wire gives none at all." },
  { id: "sensor-grounded", name: "The flame sensor is touching the burner", section: "flame", answer: "flameSensorGrounded", level: 3, parts: { rodGrounded: true },
    fix: "Replace the sensor if the porcelain is cracked, or bend it clear of the burner.", why: "The rod has to stand clear of metal. Grounded out, this board sees a flame circuit that makes no sense and runs both blowers to be safe. Some boards just fail to see the flame and lock out." },
  // ---------------------------------------------------------------- airflow
  { id: "filter", name: "The filter is plugged", section: "airflow", answer: "filter", level: 2, parts: { filterOpen: 0.18 },
    fix: "Replace the filter, then check the temperature rise.", why: "It lit and ran, then the limit opened. Too little air was carrying the heat away. The limit is the messenger. Replacing it would fix nothing." },
  { id: "blower-motor", name: "The blower motor has failed", section: "airflow", answer: "blower", level: 2, parts: { blowerDead: true },
    fix: "Replace the blower motor or its module.", why: "It had 120 volts, and 24 volts on its speed tap, and it didn't turn. Those are the two things this motor needs. With no air, the limit had to shut the burners down." },
  { id: "blower-tap", name: "The blower's speed tap wire is off", section: "airflow", answer: "blowerWire", level: 3, parts: { openWires: ["tapWire"] },
    fix: "Reconnect the yellow wire on the heat speed tap.", why: "This motor has 120 volts on it all the time. A 24 volt signal on one tap tells it to run. The board sent the signal, and it never got to the motor." },
  { id: "blower-power", name: "The blower motor has lost its 120 volts", section: "airflow", answer: "blowerWire", level: 3, parts: { openWires: ["blowerHot"] },
    fix: "Repair the black wire from CIRC-H to the blower.", why: "The 24 volt speed signal arrived, but the motor had no 120 volts behind it. Check both before you condemn the motor." },
];

export function partsFor(fault: Fault | null): Parts {
  return fault ? { ...GOOD_PARTS, ...fault.parts } : GOOD_PARTS;
}

/**
 * Some problems come in degrees: a hose can be split a little or a lot. The
 * furnace on the bench has one amount, and a technician can't know which, so
 * a number that only says "weak draft" must not tell a split hose from a
 * blocked flue. Each amount is judged as a possibility of its own.
 */
const DEGREES: Readonly<Record<string, readonly Partial<Parts>[]>> = {
  hose: [0, 0.2, 0.3, 0.4, 0.5].map((hoseSeal) => ({ hoseSeal })),
  flue: [0, 0.08, 0.25, 0.35, 0.45].map((flueOpen) => ({ flueOpen })),
  "inducer-weak": [0.15, 0.25, 0.35, 0.45, 0.62].map((inducerStrength) => ({ inducerStrength })),
  "gas-low": [0.3, 0.6, 1.15].map((gasSupply) => ({ gasSupply })),
  "sensor-dirty": [0, 0.03, 0.09, 0.12].map((rodClean) => ({ rodClean })),
  filter: [0, 0.06, 0.12, 0.24].map((filterOpen) => ({ filterOpen })),
};

/** One amount of one problem. `of` is the problem itself. */
export type Case = Fault & { readonly of: Fault };
export const CASES: readonly Case[] = FAULTS.flatMap((of) => [
  { ...of, of },
  ...(DEGREES[of.id] ?? []).map((parts, i) => ({ ...of, id: `${of.id}~${i + 1}`, parts: { ...of.parts, ...parts }, of })),
]);

export function faultById(id: string): Fault | undefined {
  return FAULTS.find((f) => f.id === id);
}

/**
 * Call numbers, so an instructor can assign "Call 12" without giving the
 * problem away. They are shuffled against the list above, and must keep their
 * meaning once published: add new faults at the end and extend the shuffle,
 * never renumber.
 */
const SHUFFLE = 17; // shares no factor with the number of faults
export function callNumber(id: string): number {
  return ((FAULTS.findIndex((f) => f.id === id) * SHUFFLE + 5) % FAULTS.length) + 1;
}
export function faultForCall(call: number): Fault | undefined {
  return FAULTS.find((f) => callNumber(f.id) === call);
}
