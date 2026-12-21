/**
 * What the voice says in "Watch it solved" (owner 2026-12-20), one entry per service call. Each step's words match
 * the step the planner takes on that call (walkthrough.ts), in order, and describe what the meter shows while it runs;
 * the Lab checker holds the two together. Written for someone in school: what we test, why there, what we see, and
 * what it means. The close is the call's own `why` from faults.ts.
 */
/** `sig`: for a unit still in testing (text only), the plan the words were written against (see walkthroughSig). */
/**
 * `sig`: for a unit still in testing (text only), the plan the words were written against (see walkthroughSig).
 * `live`: the words take their numbers from the plan ({v}, {sat}, {sh}... filled by the kit's wordTokens), so the
 * fingerprint follows the plan's shape, not its values: the same call on another day keeps its words.
 */
export type WalkWords = { readonly intro: string; readonly steps: readonly string[]; readonly sig?: string; readonly live?: boolean };

/** Fills {name} tokens from a table; an unknown token is left as it is (the checker catches it). */
export const fillWords = (text: string, tokens: Readonly<Record<string, string>>) => text.replace(/\{(\w+)\}/g, (all, k: string) => tokens[k] ?? all);

const POWER_IN =
  "First, the board itself. 120 volts lands on the board at Line H and Line N. If it's there, the problem is past this point. If it isn't, we work backward toward the panel.";
const CALL_REACHES =
  "First question on any no-heat call: is the thermostat actually asking for heat? We read W to C on the furnace's thermostat strip.";
const DRAFT_PIN5 =
  "The display says the pressure switch never closed. When it closes, 24 volts comes back to the board on pin 5. So we read pin 5 to C.";
const PIN5_GOOD =
  "Pin 5 to C first, the pressure switch's return to the board. About 26 volts. The draft is proven and the board is moving on in the sequence. Good, so the problem is later.";
const INDUCER_GOOD =
  "Now the inducer plug. 120 volts at J3 while it runs. The inducer has power and the board is running the sequence. Watch the display: it gets all the way to warm-up and tries to light.";
const GAS_OUT_ZERO =
  "So, does gas come out of the valve? We put the manometer on the outlet port and watch through the trial for ignition. Zero. The valve never opened, or there's no gas to give.";
const GAS_IN_GOOD =
  "Gas pressure in, on the supply side of the valve. About 7 inches of water column. That's a healthy natural gas supply. So gas is at the valve and not getting through it.";
const VALVE_SWITCH_ON = "Quick look at the switch on top of the gas valve. It's on. Easy to miss, always worth a look.";
const GAS_OUT_LIT =
  "Now gas out of the valve during the trial. Watch it climb, about three and a half inches, right where it should be. So the valve opens and the burners light. Then it drops back to zero within seconds. The board shut the gas off. It lit, but the board didn't believe it.";
const BLOWER_120 =
  "120 volts at the blower motor. The motor has its power. That's step one for any blower: the high voltage is always there on this kind of motor, and the signal to run comes separately.";

export const WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  switch: {
    intro: "No heat, and the furnace is completely dark. No display, no sound. When it's this dead, we start with power.",
    steps: [
      `${POWER_IN} Zero. The board has no 120.`,
      "So where does the power stop? It comes from the breaker, through the furnace power switch, into the junction box. We read the load side of the switch to ground. Zero. Power isn't making it out of the switch.",
    ],
  },
  "door-switch": {
    intro: "No heat, and the furnace is completely dark. No display, no sound. When it's this dead, we start with power.",
    steps: [
      `${POWER_IN} Zero. The board has no 120.`,
      "Work backward. The load side of the power switch to ground: 120. Power is leaving the switch.",
      "Into the junction box, black to white: 120. So 120 and its neutral both get this far. The only thing left between here and the board is the door switch. Power goes in and never comes out the other side.",
    ],
  },
  neutral: {
    intro: "No heat, and the furnace is completely dark. When it's this dead, we start with power.",
    steps: [
      `${POWER_IN} Basically zero. The board has nothing.`,
      "The load side of the power switch to ground: 120. So the hot side is alive. That's important. The hot is fine, so what about the way back?",
      "Junction box, black to white. Zero. Black to ground was 120, but black to white is nothing. The hot is there, the neutral isn't. A loose neutral looks exactly like no power, which is why you always measure hot to neutral, not only hot to ground.",
    ],
  },
  polarity: {
    intro: "No heat. The board is lit up and flashing a code, but nothing runs. A board that's awake and refusing to start is telling us something.",
    steps: [
      `${CALL_REACHES} About 26 volts. That's our 24 volt control power. It always reads a little high. The call is reaching the furnace.`,
      "So the board knows we want heat. Is it starting the inducer, the first thing it does? 120 volts at the inducer plug? Zero. The board has the call and is choosing not to start.",
      "This board checks its own power before it runs anything. We read the line side of the switch to ground. Zero. Line to ground should be 120. So the wire on the line terminal isn't the hot. Hot and neutral are swapped.",
    ],
  },
  ground: {
    intro: "No heat. The board is lit up and flashing a code, but nothing runs. A board that's awake and refusing to start is telling us something.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is reaching the furnace.`,
      "Is the board starting the inducer? 120 volts at the inducer plug? Zero. The board has the call and is choosing not to start.",
      "The board checks its power before it runs anything, including its ground. Line to ground should be a solid 120. We get about 57. A reading in between like that is a floating ground. The furnace isn't tied to ground anymore.",
    ],
  },
  "transformer-secondary": {
    intro: "No heat. The display is dark, but before we blame power, let's prove it.",
    steps: [
      `${POWER_IN} 120. Power is good, so it's not the breaker or the switch.`,
      "Next stop in the sequence: the transformer. 120 goes in and about 24 should come out. On the 24 volt side, red to blue: zero. 120 in, nothing out. The transformer is bad.",
    ],
  },
  "transformer-primary": {
    intro: "No heat. The display is dark, but before we blame power, let's prove it.",
    steps: [
      `${POWER_IN} 120. Power is good, so it's not the breaker or the switch.`,
      "Next stop in the sequence: the transformer. 120 goes in and about 24 should come out. On the 24 volt side, red to blue: zero. 120 in, nothing out. The transformer is bad.",
    ],
  },
  "cable-short": {
    intro: "No heat. The board is awake and flashing a code. Let's see how far the 24 volts gets.",
    steps: [
      `${CALL_REACHES} Zero. Nothing is coming back on W.`,
      "Up at the thermostat, R to C. Zero. The thermostat doesn't even have power. So the 24 volts isn't leaving the furnace.",
      "Back at the board, pin 6 to C. That's the 24 volts after the board's fuse. Zero. The fuse is blown. And fuses don't blow on their own. Something shorted 24 volts to ground, and the thermostat cable is the usual suspect.",
    ],
  },
  "board-dead": {
    intro: "No heat. The display is dark, but before we blame power, let's prove it.",
    steps: [
      `${POWER_IN} 120. Power is good.`,
      "The transformer, 24 volt side, red to blue. About 27. So the board has 120 and it has 24 volts, and it's still dark and doing nothing. Everything it needs is there. The board is dead.",
    ],
  },
  thermostat: {
    intro: "No heat. The furnace is sitting there idle, the display just says it's waiting. It's waiting for a call. So is the call getting here?",
    steps: [
      `${CALL_REACHES} Zero. The furnace isn't being asked for heat.`,
      "Go to the thermostat. R to C. About 26 volts. Power gets to the thermostat. Now the thermostat is just a switch. When it calls, it connects R to W.",
      "W to C right at the thermostat. Zero. It has R and it isn't sending it out on W. The thermostat isn't closing.",
    ],
  },
  "w-wire": {
    intro: "No heat. The furnace is idle, waiting for a call. So is the call getting here?",
    steps: [
      `${CALL_REACHES} Zero. The furnace isn't hearing a call.`,
      "Go to the thermostat. R to C: about 26. Power gets there.",
      "W to C right at the thermostat: about 26. The thermostat is calling. It's sending 24 volts out on W, and zero arrives at the furnace. So it's lost in the wire between them.",
    ],
  },
  "r-wire": {
    intro: "No heat. The furnace is idle, waiting for a call. So is the call getting here?",
    steps: [
      `${CALL_REACHES} Zero. The furnace isn't hearing a call.`,
      "Up at the thermostat, R to C. Zero. The thermostat has no power, so it can't call for anything.",
      "Back at the board, pin 6 to C, the 24 volts coming off the board's fuse: about 26. The furnace has its 24 volts, and it never reaches the thermostat. The R wire is broken in the cable.",
    ],
  },
  rollout: {
    intro: "No heat. The board is flashing a code, and nothing will start. This board is pointing at the safety circuit.",
    steps: [
      "The 24 volts goes through the fuse, then both rollout switches, then on to R and the limits. We read the safety circuit to C. About 12 volts. Not 24, not zero. Half voltage like that means the meter is reading through something that's open upstream. On this board, that's a tripped rollout switch.",
    ],
  },
  limit: {
    intro: "No heat. The board is flashing a limit code, and nothing runs.",
    steps: [
      "The limits are switches in a chain. 24 volts has to get through every one to get back to the board. We start at the auxiliary limit's output: about 26. Good, it's getting through that one.",
      "Next in the chain, the high limit's input: about 26. So 24 volts reaches the high limit, and the board says the chain is open. It goes in and doesn't come out. The high limit is open.",
    ],
  },
  "aux-limit": {
    intro: "No heat. The board is flashing a limit code, and nothing runs.",
    steps: [
      "The limits are switches in a chain. 24 volts goes through the auxiliary limit, on the blower housing, first. Its output to C: zero. It's not getting through. The auxiliary limit is open.",
    ],
  },
  "limit-wire": {
    intro: "No heat. The board is flashing a limit code, and nothing runs.",
    steps: [
      "The limits are switches in a chain. The auxiliary limit's output: about 26. It's passing 24 volts through.",
      "The very next thing in the chain, the high limit's input: zero. One wire connects those two terminals. 26 on one end, zero on the other. That wire is off.",
    ],
  },
  "switch-stuck": {
    intro: "No heat. The board starts its safety check and stops there with a code.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is here.`,
      "Is the inducer starting? 120 at the inducer plug? Zero. The board won't start it.",
      "Power check, line to ground: 120. Good, so it's not the power.",
      "Before it starts the inducer, the board checks that the pressure switch is open, because with no draft, it should be. Pressure switch output to C: about 26. It's closed with the inducer off. It's stuck closed, and the board won't start on a switch it can't trust.",
    ],
  },
  "inducer-open": {
    intro: "No heat. The board starts the call, then stops with a pressure switch code.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is here.`,
      "The inducer plug at the board, J3: 120. The board is sending power to the inducer. But listen: it isn't running.",
      "Right at the motor itself: 120. Power gets all the way to the motor and the motor does nothing. That's a bad motor.",
    ],
  },
  "inducer-seized": {
    intro: "No heat. The board starts the call, then stops with a pressure switch code.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is here.`,
      "The inducer plug at the board, J3: about 119. The board is powering the inducer. But it isn't spinning.",
      "Right at the motor: about 119. The power is at the motor and the motor won't turn. That's a seized motor. Spin the wheel by hand with the power off and you'll feel it.",
    ],
  },
  "inducer-relay": {
    intro: "No heat. The board takes the call and quits with a code. The inducer never starts.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is here.`,
      "The inducer plug: zero. The inducer isn't getting power.",
      "Power check, line to ground: 120. The board has good power.",
      "And the pressure switch output: zero. It's open, the way it should be with no draft. So the board has power, the call, and a good safety check, and it still won't send 120 to the inducer. That's the board's inducer relay.",
    ],
  },
  "inducer-plug": {
    intro: "No heat. The board starts the call, then stops with a pressure switch code.",
    steps: [
      `${CALL_REACHES} About 26 volts. The call is here.`,
      "The inducer plug at the board, J3: 120. The board is sending power out.",
      "Now at the motor: zero. 120 leaves the board and doesn't make it to the motor. The connection in between is bad. Check that plug.",
    ],
  },
  hose: {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. The switch isn't closing.",
      "Why not? The switch closes on vacuum. We put the manometer on the hose at the switch. Only about a third of an inch. Too weak to close it.",
      "Now at the inducer's port: about 1.1 inches. Plenty of vacuum at the inducer, very little at the switch. It's getting lost in between. That's the hose.",
    ],
  },
  port: {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. The switch isn't closing.",
      "The manometer on the hose at the switch. Zero. Not weak, nothing. The inducer is running, and no vacuum at all reaches the switch. That points at the pickup port on the inducer being plugged.",
    ],
  },
  flue: {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. The switch isn't closing.",
      "The manometer at the switch: about half an inch. Too weak to close it.",
      "At the inducer's port: also about half an inch. The same as at the switch, so the hose is fine. The inducer itself isn't pulling enough. Is it the motor, or is something fighting it?",
      "Check the vent. About plus 0.3. Positive pressure in the flue. The exhaust has nowhere to go. The flue is blocked.",
    ],
  },
  "inducer-weak": {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. The switch isn't closing.",
      "The manometer at the switch: about 0.6 inches. Too weak to close it.",
      "At the inducer's port: also about 0.6. Same as the switch, so the hose is fine. The inducer just isn't pulling.",
      "The vent: zero, no back pressure, so the flue is clear. The motor runs, nothing blocks it, and it still won't pull. The wheel is slipping on the shaft.",
    ],
  },
  "switch-open": {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. The switch isn't closing.",
      "The manometer at the switch: about 1.1 inches. That's plenty to close this switch.",
      "Pressure switch output to C: zero. It's getting all the vacuum it needs, and it won't close. The switch is bad.",
    ],
  },
  "switch-wire": {
    intro: "No heat. The inducer runs, but the board stops with a pressure switch code.",
    steps: [
      DRAFT_PIN5 + " Zero. Nothing is coming back.",
      "The manometer at the switch: about 1.1 inches. Plenty to close it.",
      "Pressure switch output to C: about 26. The switch is closed and sending 24 volts out, and zero arrives at pin 5. It's lost in the wire between the switch and the board.",
    ],
  },
  igniter: {
    intro: "No heat. The inducer runs, then the board stops and tries again. It's getting further along this time.",
    steps: [
      PIN5_GOOD,
      "Next in line is the igniter. The board sends it 120 volts to heat up. Leads on the igniter plug at the board, J2, and we watch. There: 120 during warm-up. The board does its job. But the igniter never glows, and the board quits.",
      "Let's go right to the igniter and run it again. Power off and on at the thermostat, and watch. 120 at the igniter itself, every try. Power right at the igniter and no glow. The igniter is cracked.",
    ],
  },
  "igniter-relay": {
    intro: "No heat. The inducer runs, then the board stops and tries again. It's getting further along this time.",
    steps: [
      PIN5_GOOD,
      "Next in line is the igniter. The board should send it 120 during warm-up. Leads on the igniter plug at the board, J2, and we watch. Warm-up comes, and zero. And again, zero. The board gets to the igniter step and never powers it. That's the board's igniter relay.",
    ],
  },
  "igniter-plug": {
    intro: "No heat. The inducer runs, then the board stops and tries again. It's getting further along this time.",
    steps: [
      PIN5_GOOD,
      "Next in line is the igniter. Leads on the igniter plug at the board, J2, and we watch. 120 during warm-up. The board does its job.",
      "Now the same reading at the igniter itself. Cycle the call and watch. Warm-up comes and zero, every try. 120 leaves the board and never gets to the igniter. Look at that plug.",
    ],
  },
  "gas-off": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [
      PIN5_GOOD,
      INDUCER_GOOD,
      GAS_OUT_ZERO,
      "Gas pressure in, the supply side of the valve. Zero. There's no gas coming to the furnace at all. Check the shutoff on the gas line.",
    ],
  },
  "gas-low": {
    intro: "No heat. It runs through the whole sequence and doesn't stay lit.",
    steps: [
      PIN5_GOOD,
      INDUCER_GOOD,
      "Gas out of the valve, during the trial. Watch it: it barely gets to 2 inches, then sags away. It should be about 3 and a half. The valve is opening, so the board and the valve are doing their part. It just doesn't have enough gas coming in to give. That's low supply pressure.",
    ],
  },
  "valve-coil": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_ZERO, GAS_IN_GOOD, VALVE_SWITCH_ON,
      "Last question: is the valve being told to open? Leads on the gas valve, 24 volt terminal to C, and we watch the trial. There. About 26 volts. The valve has gas, it's switched on, and it gets its 24 volts. It still won't open. The valve is bad."],
  },
  "valve-stuck": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_ZERO, GAS_IN_GOOD, VALVE_SWITCH_ON,
      "Last question: is the valve being told to open? Leads on the gas valve, 24 volt terminal to C, and we watch the trial. There. About 25 volts. Gas in, switch on, 24 volts on the coil, and nothing out. The valve is bad."],
  },
  "valve-switch": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_ZERO, GAS_IN_GOOD,
      "Gas in, nothing out. Before we go any further, the switch on top of the valve. It's off. Somebody turned it off and forgot. The easiest fix you'll ever make, and it gets missed all the time."],
  },
  "valve-wire": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_ZERO, GAS_IN_GOOD, VALVE_SWITCH_ON,
      "Is the valve being told to open? Leads on the gas valve itself, 24 volt terminal to C, and we watch the trial. Zero. The valve never gets its 24 volts. And we know the board got this far in the sequence. So the signal is lost between the board and the valve. That's the wire."],
  },
  "valve-relay": {
    intro: "No heat. It runs through the whole sequence and the burners never light.",
    steps: [
      PIN5_GOOD,
      INDUCER_GOOD,
      GAS_OUT_ZERO,
      "Quick check of the blower motor's 120 while we're here: about 119. Good. It's not a power problem.",
      "Pressure switch output: about 26. The draft stays proven through the trial.",
      GAS_IN_GOOD,
      VALVE_SWITCH_ON,
      "Is the valve being told to open? Leads on the valve, 24 volt terminal to C, and watch the trial. Zero. No signal at the valve.",
      "Back to the source. Pin 10 on the board, where the gas valve's 24 volts leaves. Cycle the call and watch the trial. Zero. The board never sends it.",
      "One more to be sure. Pin 10 to pin 11, across the board's gas valve circuit: zero, through the whole trial. The board gets to the moment it should open the gas and never does. That's the board's gas valve relay.",
    ],
  },
  "sensor-dirty": {
    intro: "The customer says it lights, then shuts right back off, over and over. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_LIT,
      "The flame sensor proves flame by sending a small AC voltage out to the rod. Flame sensor rod to ground: about 98 volts. The wire is good and the board is sending its signal. So the signal is getting to the rod and not back through the flame. That's a dirty rod. Clean it with a fine pad and it'll hold."],
  },
  "sensor-wire": {
    intro: "The customer says it lights, then shuts right back off, over and over. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD, GAS_OUT_LIT,
      "The flame sensor proves flame by sending a small AC voltage out to the rod. Flame sensor rod to ground: zero. The board's signal never reaches the rod. The wire is off."],
  },
  "sensor-grounded": {
    intro: "No heat. The board shows a flame sensing code and won't even try.",
    steps: [
      "The board sends a small AC voltage out on pin 2 to the flame sensor rod. Pin 2 to ground: zero. That voltage should be there. It's going straight to ground. The rod is touching the burner.",
    ],
  },
  filter: {
    intro: "The customer says the furnace runs but the air at the vents is cold. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD,
      "Gas out during the trial: climbs to about 3 and a half and holds. It lights, and it stays lit. So the gas, the ignition and the flame are all good. The problem is moving the heat.",
      BLOWER_120,
      "Before blaming the blower, look at the filter. Packed with dust. The blower can't move air through that, so the heat builds up and the limit shuts the burners off. Always check the filter."],
  },
  "blower-motor": {
    intro: "The customer says the furnace runs but the air at the vents is cold. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD,
      "Gas out during the trial: climbs to about 3 and a half and holds. It lights and stays lit. The problem is moving the heat.",
      BLOWER_120,
      "The filter: clean. Not an airflow restriction.",
      "The run signal. The board sends 24 volts to the motor's heat speed tap, T5 to common, once the burners have warmed up. Watch. There it is, about 26 volts. Power and the signal both at the motor, and it doesn't run. The motor is bad."],
  },
  "blower-tap": {
    intro: "The customer says the furnace runs but the air at the vents is cold. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD,
      "Gas out during the trial: climbs to about 3 and a half and holds. It lights and stays lit. The problem is moving the heat.",
      BLOWER_120,
      "The filter: clean. Not an airflow restriction.",
      "The run signal. The board should send 24 volts to the motor's heat tap, T5 to common, once the burners warm up. Watch. The heat comes on, and zero. The motor never hears the signal. Check the speed tap wire."],
  },
  "blower-power": {
    intro: "The customer says the furnace runs but the air at the vents is cold. Let's watch it run.",
    steps: [PIN5_GOOD, INDUCER_GOOD,
      "Gas out during the trial: climbs to about 3 and a half and holds. It lights and stays lit. The problem is moving the heat.",
      "On this kind of motor, 120 volts should always be at the motor. We read it: zero. The motor has no power. The wire feeding it is open."],
  },
};

/** The call's closing words: the answer, then what the tech learns (the call's own `why`). */
export const closeWords = (name: string, why: string) => `Found it. ${name}. ${why}`;

/**
 * Each line's recording in the owner's voice lives at public/marketing/hvac-lab/walk/<voiceId>.mp3, named from its
 * words (FNV-1a), so a changed line gets a new recording and an old file can never play the wrong words.
 */
export function voiceId(words: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < words.length; i += 1) {
    h ^= words.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
