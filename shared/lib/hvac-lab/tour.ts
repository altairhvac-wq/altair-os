/**
 * "See how it works": a healthy furnace, stopped at each step of one heat
 * cycle, with the leads already in place. The number on the meter is not
 * written here; it comes from the same furnace the service calls use.
 *
 * Each stop ends with the rule a technician carries to the next call.
 */
import type { Test } from "@/shared/lib/hvac-lab/evidence";
import type { Section } from "@/shared/lib/hvac-lab/faults";
import type { Phase } from "@/shared/lib/hvac-lab/furnace";
import type { ViewId } from "@/shared/lib/hvac-lab/points";

export type Stop = {
  readonly id: string;
  readonly title: string;
  readonly section: Section;
  /** Where the furnace is held. */
  readonly phase: Phase;
  readonly seconds: number;
  readonly call: boolean;
  readonly view: ViewId;
  readonly test: Test;
  readonly what: string;
  readonly rule: string;
};

export const TOUR: readonly Stop[] = [
  { id: "line", title: "120 volts comes in", section: "power", phase: "idle", seconds: 1, call: false, view: "board", test: { tool: "volts", a: "LINEH", b: "LINEN" },
    what: "Power comes through the furnace switch, the junction box and the door switch, then lands on the board at Line H. The white wire, Line N, is the way back. With both, the meter reads about 120.",
    rule: "Measure hot to neutral, not only hot to ground. Hot to ground can read 120 with a broken neutral." },
  { id: "24v", title: "The transformer makes 24 volts", section: "lowVoltage", phase: "idle", seconds: 1, call: false, view: "board", test: { tool: "volts", a: "TS1", b: "TS2" },
    what: "120 volts goes in one side and about 24 to 27 comes out the other. This is the power every control runs on. The blue side, C, is tied to the cabinet.",
    rule: "Dark board? Check 120 in, then 24 out. If it has 120 in and nothing out, the transformer is bad." },
  { id: "r", title: "Through the fuse and the rollouts to R", section: "safeties", phase: "idle", seconds: 1, call: false, view: "board", test: { tool: "volts", a: "R", b: "C" },
    what: "The 24 volts goes through a 3 amp fuse, then both rollout switches, and only then reaches R. If flame ever rolls out of the burner box, those switches take R away.",
    rule: "About 12 volts from R to C, not 24, means a blown fuse or an open rollout switch." },
  { id: "stat", title: "The thermostat is just a switch", section: "call", phase: "idle", seconds: 1, call: false, view: "wall", test: { tool: "volts", a: "STR", b: "STW" },
    what: "R is waiting at the thermostat. With no call the switch is open, so you read 24 volts across it. When it closes, that reading drops to zero.",
    rule: "Voltage across a switch means it is open. Zero across it, with power there, means it is closed." },
  { id: "call", title: "The call for heat", section: "call", phase: "check", seconds: 0.5, call: true, view: "board", test: { tool: "volts", a: "W", b: "C" },
    what: "The thermostat closed. R is now joined to W, and 24 volts arrives back at the board on the W terminal. That is the whole request.",
    rule: "No W to C at the board? The call never got there. Work back toward the thermostat." },
  { id: "limits", title: "The board checks the limits", section: "safeties", phase: "check", seconds: 0.5, call: true, view: "board", test: { tool: "volts", a: "PIN8", b: "C" },
    what: "24 volts leaves on pin 1, goes through the auxiliary limit and the high limit, and comes back on pin 8. The gas valve's power runs through here too, so an open limit always shuts the gas off.",
    rule: "Blower running with no inducer and no flame? Look for an open limit." },
  { id: "ps-open", title: "The pressure switch has to be open first", section: "draft", phase: "check", seconds: 0.5, call: true, view: "burner", test: { tool: "volts", a: "PSC", b: "PSNO" },
    what: "Before the inducer starts, the board makes sure pin 5 has no voltage. The switch is open, so all 24 volts is across it. A switch that is already closed can't prove a draft.",
    rule: "A stuck or jumped pressure switch stops the furnace before the inducer ever turns." },
  { id: "inducer", title: "The inducer starts", section: "draft", phase: "purge", seconds: 2, call: true, view: "burner", test: { tool: "pressure", port: "switchHose" },
    what: "The board sends 120 volts to the inducer. It pulls air through the heat exchanger and pushes it up the flue. That pull travels down the rubber hose to the pressure switch.",
    rule: "This switch needs -0.85 inches to close. Read it at the switch end of the hose." },
  { id: "ps-closed", title: "The draft is proven", section: "draft", phase: "purge", seconds: 5, call: true, view: "board", test: { tool: "volts", a: "PIN5", b: "C" },
    what: "The switch closed and 24 volts shows up on pin 5. Now the board knows exhaust has a way out. It runs the inducer about 15 seconds to clear the heat exchanger.",
    rule: "Inducer running and nothing else? Find out if 24 volts ever gets to pin 5." },
  { id: "igniter", title: "The igniter heats up", section: "ignition", phase: "warmup", seconds: 8, call: true, view: "board", test: { tool: "volts", a: "IGNH", b: "NEUT1" },
    what: "Now the igniter gets 120 volts and has about 17 seconds to glow bright orange. The gas is still off.",
    rule: "120 volts and no glow means a bad igniter or plug. No voltage means look at what comes before it." },
  { id: "valve", title: "The gas valve opens", section: "gas", phase: "trial", seconds: 0.8, call: true, view: "burner", test: { tool: "volts", a: "GVH", b: "GVC" },
    what: "24 volts from pin 8 passes through the board's relay to pin 10 and the gas valve. Gas reaches the burners, meets the hot igniter, and flame carries across all four.",
    rule: "Three readings judge a gas valve: 24 volts at it, gas pressure in, gas pressure out." },
  { id: "manifold", title: "Gas to the burners", section: "gas", phase: "blowerDelay", seconds: 8, call: true, view: "burner", test: { tool: "pressure", port: "gasOut" },
    what: "The valve holds the pressure to the burners at 3.5 inches. The supply coming in has to stay between 4.5 and 10 with the burners running.",
    rule: "Always read gas pressure with the burners on. A weak supply can look fine when nothing is using it." },
  { id: "flame", title: "The flame has to prove itself", section: "flame", phase: "blowerDelay", seconds: 12, call: true, view: "burner", test: { tool: "microamps" },
    what: "A tiny current goes out the sensor wire, through the flame, and back through the burners and the cabinet ground. The board has to see it within 7 seconds or it shuts the gas off.",
    rule: "Normal here is 1 to 4 microamps. Lights, then quits? Read this first." },
  { id: "blower", title: "The blower moves the heat", section: "airflow", phase: "heat", seconds: 20, call: true, view: "blower", test: { tool: "volts", a: "MT5", b: "MTC" },
    what: "30 seconds after the gas opens, the board puts 24 volts on the motor's speed tap. This motor has 120 volts on it all the time. The 24 volts is what tells it to run.",
    rule: "A dead blower needs two readings: 120 volts for power and 24 volts for the signal." },
  { id: "rise", title: "Is it moving enough air?", section: "airflow", phase: "heat", seconds: 70, call: true, view: "system", test: { tool: "temperature", probe: "supplyAir" },
    what: "Air comes in at 62 degrees and leaves about 49 degrees warmer. The plate on this furnace allows a rise of 35 to 65. Too little air and the rise climbs until the limit opens.",
    rule: "High temperature rise? Check the filter and airflow before you blame the limit." },
];
