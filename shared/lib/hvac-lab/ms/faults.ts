/**
 * The mini split's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * code and symptom). `why` is what the technician learns; `fix` is the repair.
 */
import { GOOD_MS, type MsParts } from "@/shared/lib/hvac-lab/ms/unit";

export type MsSection = "power" | "comm" | "boards" | "sensors" | "motors" | "refrigerant" | "heat" | "air";

export const MS_SECTIONS: readonly { readonly id: MsSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power", text: "The breaker, the disconnect, and 230 volts on S1 and S2." },
  { id: "comm", title: "Communication", text: "S2 and S3: how the boards talk, and the codes when they can't." },
  { id: "boards", title: "The boards", text: "The indoor board, the inverter board, their fuses and the DC bus." },
  { id: "sensors", title: "Thermistors", text: "The unit's eyes: resistance against temperature." },
  { id: "motors", title: "Motors", text: "The inverter compressor, the fans and the louvers." },
  { id: "refrigerant", title: "Refrigerant and install", text: "Service valves, flares, the LEV, the charge." },
  { id: "heat", title: "Heat mode", text: "The reversing valve and defrost." },
  { id: "air", title: "Air, water, remote", text: "Filters, the outdoor coil, the drain, and the remote." },
];

export type MsDiagnosis =
  | "breaker" | "disconnectOff" | "s1Wire"
  | "s3Wire" | "s23Swapped" | "inverterNoComm"
  | "indoorFuse" | "indoorBoard" | "inverterBus" | "inverterFuse"
  | "coilThermistor" | "roomThermistor" | "ambientThermistor" | "dischargeThermistor" | "defrostThermistor"
  | "indoorFan" | "outdoorFan" | "compressorWinding" | "compressorLocked" | "louverMotor"
  | "valvesClosed" | "flareLeak" | "levCoil" | "levStuck" | "overcharge"
  | "rvCoil" | "rvStuck"
  | "dirtyFilters" | "dirtyOutdoorCoil" | "drainClogged" | "remoteMode";

export const MS_DIAGNOSES: Readonly<Record<MsDiagnosis, { readonly label: string; readonly group: string }>> = {
  breaker: { label: "Breaker tripped", group: "Power" },
  disconnectOff: { label: "Disconnect left off", group: "Power" },
  s1Wire: { label: "S1 wire broken", group: "Power" },
  s3Wire: { label: "S3 wire broken", group: "Communication" },
  s23Swapped: { label: "S2 and S3 swapped", group: "Communication" },
  inverterNoComm: { label: "Inverter board won't talk", group: "Communication" },
  indoorFuse: { label: "Indoor board fuse", group: "Boards" },
  indoorBoard: { label: "Indoor control board", group: "Boards" },
  inverterBus: { label: "Inverter board: no DC bus", group: "Boards" },
  inverterFuse: { label: "Inverter board fuse", group: "Boards" },
  coilThermistor: { label: "Indoor coil thermistor", group: "Thermistors" },
  roomThermistor: { label: "Room thermistor", group: "Thermistors" },
  ambientThermistor: { label: "Outdoor ambient thermistor", group: "Thermistors" },
  dischargeThermistor: { label: "Discharge thermistor", group: "Thermistors" },
  defrostThermistor: { label: "Defrost thermistor", group: "Thermistors" },
  indoorFan: { label: "Indoor fan motor", group: "Motors" },
  outdoorFan: { label: "Outdoor fan motor", group: "Motors" },
  compressorWinding: { label: "Compressor winding open", group: "Motors" },
  compressorLocked: { label: "Compressor locked", group: "Motors" },
  louverMotor: { label: "Louver motor", group: "Motors" },
  valvesClosed: { label: "Service valves closed", group: "Refrigerant and install" },
  flareLeak: { label: "Flare leak, low charge", group: "Refrigerant and install" },
  levCoil: { label: "LEV coil", group: "Refrigerant and install" },
  levStuck: { label: "LEV stuck closed", group: "Refrigerant and install" },
  overcharge: { label: "Overcharged", group: "Refrigerant and install" },
  rvCoil: { label: "Reversing valve coil", group: "Heat mode" },
  rvStuck: { label: "Reversing valve stuck", group: "Heat mode" },
  dirtyFilters: { label: "Dirty filters", group: "Air, water, remote" },
  dirtyOutdoorCoil: { label: "Dirty outdoor coil", group: "Air, water, remote" },
  drainClogged: { label: "Drain clogged", group: "Air, water, remote" },
  remoteMode: { label: "Remote on Dry or Fan", group: "Air, water, remote" },
};

/** The day: the remote's mode, outside and inside, F. */
export type MsDay = { readonly mode: "cool" | "heat"; readonly outdoorF: number; readonly roomF: number };
const HOT: MsDay = { mode: "cool", outdoorF: 92, roomF: 79 };
const WARM: MsDay = { mode: "cool", outdoorF: 86, roomF: 77 };
const SCORCHER: MsDay = { mode: "cool", outdoorF: 100, roomF: 80 };
const COLD: MsDay = { mode: "heat", outdoorF: 34, roomF: 66 };

export type MsFault = {
  readonly id: string;
  readonly name: string;
  readonly section: MsSection;
  readonly answer: MsDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: MsDay;
  readonly parts: Partial<MsParts>;
  readonly fix: string;
  readonly why: string;
};

export const MS_FAULTS: readonly MsFault[] = [
  // Power
  { id: "ms-breaker", name: "The breaker is tripped", section: "power", answer: "breaker", level: 1, day: HOT, parts: { breakerTripped: true },
    fix: "Check the compressor and the wiring to ground, then reset the breaker.", why: "Nothing at the disconnect's line side, so nothing anywhere: the head is powered from the outdoor unit, through S1 and S2." },
  { id: "ms-disconnect", name: "The disconnect was left off", section: "power", answer: "disconnectOff", level: 1, day: WARM, parts: { disconnectOff: true },
    fix: "Put the disconnect back in (find out why it was pulled first).", why: "240 on the line side of the disconnect, nothing on the load side: it's off. A mini split's head gets its power from the outdoor unit, so the head is dead too." },
  { id: "ms-s1", name: "The S1 wire is broken", section: "power", answer: "s1Wire", level: 2, day: HOT, parts: { openWires: ["s1"] },
    fix: "Repair or replace the connecting cable between the units.", why: "230 between S1 and S2 at the outdoor unit and nothing at the head: S1 doesn't make it across. The head can't power up, so there's no lamp and no code." },

  // Communication
  { id: "ms-s3", name: "The S3 wire is broken", section: "comm", answer: "s3Wire", level: 2, day: HOT, parts: { openWires: ["s3"] },
    fix: "Repair or replace the connecting cable between the units.", why: "The head powers up, then blinks the serial error: it never hears the outdoor unit. S2 to S3 jumps 10 to 20 volts DC at the outdoor unit and reads nothing at the head. The signal leaves and never arrives." },
  { id: "ms-swapped", name: "S2 and S3 are swapped at the head", section: "comm", answer: "s23Swapped", level: 3, day: WARM, parts: { s23Swapped: true },
    fix: "Turn the power off and land S1, S2 and S3 to match at both ends. Miswiring can damage the boards.", why: "Serial error, but the signal is there at the head: it reads negative. Red on S3, black on S2 should read plus 10 to 20. Reversed, the wires are swapped." },
  { id: "ms-no-comm", name: "The inverter board won't talk", section: "comm", answer: "inverterNoComm", level: 3, day: HOT, parts: { inverterNoComm: true },
    fix: "Replace the inverter board (respect the bus capacitor's charge).", why: "Serial error, power everywhere, the bus is up, but there's no signal on S2 and S3 even at the outdoor unit. The manual's test: jumper S2 to S3 outside. A good board blinks its LED quickly; this one doesn't." },

  // The boards
  { id: "ms-indoor-fuse", name: "The indoor board's fuse is blown", section: "boards", answer: "indoorFuse", level: 2, day: HOT, parts: { indoorFuseBlown: true },
    fix: "Find what shorted, then replace the fuse.", why: "230 arrives at the head's S1 and S2, but the board is dead: the fuse reads open." },
  { id: "ms-indoor-board", name: "The indoor control board has failed", section: "boards", answer: "indoorBoard", level: 2, day: WARM, parts: { indoorBoardDead: true },
    fix: "Replace the indoor control board.", why: "The lamp blinks 4 times: the board can't read its own memory. Power is good at the head and the fuse is whole." },
  { id: "ms-no-bus", name: "The inverter board has no DC bus", section: "boards", answer: "inverterBus", level: 3, day: HOT, parts: { inverterNoBus: true },
    fix: "Replace the inverter board.", why: "The head runs its fan and the boards talk, but the compressor never starts. 240 reaches the inverter board and its fuse is whole, but the bus reads zero where it should be 260 to 370 volts DC." },
  { id: "ms-inverter-fuse", name: "The inverter board's fuse is blown", section: "boards", answer: "inverterFuse", level: 2, day: SCORCHER, parts: { inverterFuseBlown: true },
    fix: "Find what shorted (the compressor, the power module), then replace the fuse.", why: "Serial error, and the inverter board's LED is dark: the board has no power. 240 at the terminal block, and the fuse reads open." },

  // Thermistors
  { id: "ms-coil-therm", name: "The indoor coil thermistor is open", section: "sensors", answer: "coilThermistor", level: 2, day: HOT, parts: { coilTherm: "open" },
    fix: "Replace the coil thermistor.", why: "The lamp blinks 2 times: an indoor thermistor. Unplugged and measured, the room thermistor reads about 10 k at room temperature and the coil thermistor reads OL." },
  { id: "ms-room-therm", name: "The room thermistor is shorted", section: "sensors", answer: "roomThermistor", level: 2, day: WARM, parts: { roomTherm: "short" },
    fix: "Replace the room thermistor.", why: "2 blinks again: an indoor thermistor. This time the room thermistor reads nearly zero ohms: shorted." },
  { id: "ms-ambient-therm", name: "The outdoor ambient thermistor is open", section: "sensors", answer: "ambientThermistor", level: 2, day: HOT, parts: { ambientTherm: "open" },
    fix: "Replace the ambient thermistor.", why: "The lamp blinks 6 times and the LED flashes twice: an outdoor thermistor. The ambient thermistor reads OL." },
  { id: "ms-discharge-therm", name: "The discharge thermistor is open", section: "sensors", answer: "dischargeThermistor", level: 2, day: WARM, parts: { dischargeTherm: "open" },
    fix: "Replace the discharge thermistor.", why: "6 blinks, 2 flashes: an outdoor thermistor. The discharge thermistor reads OL; the others read their temperatures." },
  { id: "ms-defrost-therm", name: "The defrost thermistor reads warm", section: "sensors", answer: "defrostThermistor", level: 3, day: COLD, parts: { defrostReadsWarm: true, iceAtStart: 0.85 },
    fix: "Replace the defrost thermistor.", why: "The outdoor coil keeps icing and it never defrosts. The defrost thermistor reads a temperature far warmer than the frosted coil it's clipped to, so the board never sees cold enough." },

  // Motors
  { id: "ms-indoor-fan", name: "The indoor fan motor has failed", section: "motors", answer: "indoorFan", level: 2, day: HOT, parts: { indoorFanDead: true },
    fix: "Replace the indoor fan motor.", why: "The lamp blinks 3 times: the board ran the fan and never saw it turn, so it gave up on it (its speed signal now reads zero). The board itself is alive: it blinks its code and talks to the outdoor unit. A live board and a fan that never turned: the motor." },
  { id: "ms-outdoor-fan", name: "The outdoor fan motor is seized", section: "motors", answer: "outdoorFan", level: 2, day: SCORCHER, parts: { outdoorFanSeized: true },
    fix: "Replace the outdoor fan motor.", why: "The compressor runs and the outdoor fan doesn't. The board drives it, but the motor won't turn: the head pressure climbs and the board throttles back, then stops on high pressure." },
  { id: "ms-comp-winding", name: "A compressor winding is open", section: "motors", answer: "compressorWinding", level: 3, day: HOT, parts: { compWindingOpen: true },
    fix: "Replace the compressor.", why: "Three start failures in a minute: the lamp blinks 5 times, the LED flashes once. Power off, compressor leads off the board: U to V reads OL where it should be 1.6 to 2.2 ohms." },
  { id: "ms-comp-locked", name: "The compressor is locked", section: "motors", answer: "compressorLocked", level: 3, day: WARM, parts: { compLocked: true },
    fix: "Replace the compressor.", why: "Same codes: 5 blinks, 1 flash. But the windings all read about 2 ohms, the bus is up and the board drives it: the compressor won't turn." },
  { id: "ms-louver", name: "The louver motor has failed", section: "motors", answer: "louverMotor", level: 1, day: WARM, parts: { louverDead: true },
    fix: "Replace the louver motor.", why: "Everything works except the vane: it stays shut, so the air goes straight down. No code: the board can't tell." },

  // Refrigerant and install
  { id: "ms-valves", name: "The service valves were never opened", section: "refrigerant", answer: "valvesClosed", level: 2, day: HOT, parts: { valvesClosed: true },
    fix: "Open both service valves all the way (hex key, counterclockwise), then cap them.", why: "A new install that runs a minute and quits: the LED flashes 11 times, closed valve. The board sees it on the compressor's current. The valve caps are on and the stems are still seated." },
  { id: "ms-leak", name: "A flare is leaking: low charge", section: "refrigerant", answer: "flareLeak", level: 2, day: HOT, parts: { charge: 0.7 },
    fix: "Find the leak (start at the flares), remake the flare, evacuate, weigh in the charge.", why: "It runs, but weak, and the LED flashes 17 times: refrigerant system abnormality. Low suction, high superheat, a hot discharge line." },
  { id: "ms-lev-coil", name: "The LEV coil is open", section: "refrigerant", answer: "levCoil", level: 3, day: WARM, parts: { levCoilOpen: true },
    fix: "Replace the LEV coil (it slides off the valve body).", why: "Starved: low suction, high superheat, a hot discharge. The LEV coil reads OL from its red common, where each phase should be 37 to 54 ohms." },
  { id: "ms-lev-stuck", name: "The LEV is stuck closed", section: "refrigerant", answer: "levStuck", level: 3, day: HOT, parts: { levStuckClosed: true },
    fix: "Recover, replace the LEV, evacuate, weigh in the charge.", why: "Starved like a leak, but the charge is there and the LEV coil reads right: the valve itself doesn't open." },
  { id: "ms-overcharge", name: "The system is overcharged", section: "refrigerant", answer: "overcharge", level: 2, day: HOT, parts: { charge: 1.25 },
    fix: "Recover to the weight on the nameplate.", why: "The LED flashes once while it runs: it's cutting back on current. High head, almost no superheat: too much refrigerant." },

  // Heat mode
  { id: "ms-rv-coil", name: "The reversing valve coil is open", section: "heat", answer: "rvCoil", level: 2, day: COLD, parts: { rvCoilOpen: true },
    fix: "Replace the reversing valve coil.", why: "Set to heat, it blows cold: the valve never shifts. The board sends the coil its 230 volts and the coil reads open. The LED flashes 16 times." },
  { id: "ms-rv-stuck", name: "The reversing valve is stuck", section: "heat", answer: "rvStuck", level: 3, day: COLD, parts: { rvStuck: true },
    fix: "Try shifting it under full pressure; if it stays stuck, replace the valve.", why: "Cold air in heat, 16 flashes, but the coil gets its 230 volts and reads about a thousand ohms: the valve itself won't move." },

  // Air, water, remote
  { id: "ms-filters", name: "The filters are plugged", section: "air", answer: "dirtyFilters", level: 1, day: HOT, parts: { filterOpen: 0.3 },
    fix: "Wash the filters (and show the customer how).", why: "Weak air and the LED flashes once while it runs: the board is cutting back on current. Low suction with normal superheat: not enough air across the coil." },
  { id: "ms-outdoor-coil", name: "The outdoor coil is dirty", section: "air", answer: "dirtyOutdoorCoil", level: 2, day: SCORCHER, parts: { outdoorCoilOpen: 0.35 },
    fix: "Clean the outdoor coil.", why: "The LED flashes 3 times while it runs: it's cutting back on high pressure. The fan runs; the coil can't shed the heat." },
  { id: "ms-drain", name: "The drain is clogged", section: "air", answer: "drainClogged", level: 1, day: HOT, parts: { drainClogged: true },
    fix: "Clear the drain line and the pan.", why: "Water dripping out of the head: the pan is full and the drain isn't taking it. The unit itself runs fine." },
  { id: "ms-remote", name: "The remote is on Dry mode", section: "air", answer: "remoteMode", level: 1, day: HOT, parts: { remoteMode: "dry" },
    fix: "Set the remote to Cool and explain the modes.", why: "Nothing is broken. The fan runs, the boards talk, no codes, but the compressor isn't asked to run: the remote is on Dry." },
];

export function msPartsFor(fault: MsFault | null): MsParts {
  return fault ? { ...GOOD_MS, ...fault.parts } : GOOD_MS;
}
export const msCallNumber = (id: string) => MS_FAULTS.findIndex((f) => f.id === id) + 1;
export const msFaultById = (id: string) => MS_FAULTS.find((f) => f.id === id);
