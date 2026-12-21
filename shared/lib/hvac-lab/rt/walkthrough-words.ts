import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the rooftop unit: one entry per service call, one line per step the planner takes
 * (walkthrough.ts with the rooftop kit's routine). Text only until the owner approves the unit. `sig` is the plan these
 * words were written against; the rooftop checker fails when the plan changes.
 *
 * The diagnostics are the training unit's controller's, after the manufacturer's controller guide (its diagnostic
 * table); the drive's alarm numbers are the drive maker's.
 */

const ON_ARRIVAL = "On the roof, open the control panel and read the controller before you touch anything.";

export const RT_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "rt-phase": {
    sig: "vj0hbu",
    intro: "No air anywhere in the wing. The utility worked on the lines this week.",
    steps: [
      "Stopped, with Phase Monitor Status: the phase monitor won't let it run. Its light is red.",
      "208 between L2 and L3, and the same on the other pairs: all three legs are there and the voltage is right. So it's the order of the phases.",
      "The history shows only the phase monitor. Swap two legs at the unit's line side, then confirm the scrolls pump: suction drops, discharge rises.",
    ],
  },
  "rt-leg": {
    sig: "7t9sxs",
    intro: "No air from the unit at all.",
    steps: [
      "Stopped, Phase Monitor Status. But the controller is up: its transformer is on L1 and L2.",
      "L2 to L3: about 112, where it should be 208. L3 isn't a leg anymore, just what leaks back through the windings. A fuse is out upstream, in the building's switch for this unit.",
    ],
  },
  "rt-24v-short": {
    sig: "udil8k",
    intro: "No air, and the controller is dark.",
    steps: [
      "The controller's display is dark: no 24 volts. The transformer's breaker is out.",
      "The drive has power and sits ready: the 208 is fine, it's only the 24 volt side. Reset the breaker and it trips again at once: something on the 24 volts is shorted.",
      "The economizer harness has rubbed through on the damper's edge. Lift it and the breaker holds. Repair and protect it.",
    ],
  },
  "rt-estop": {
    sig: "53bck9",
    intro: "No air. The roofers were up there this week.",
    steps: [
      "Stopped, Emergency Stop: the controller's shutdown input is open.",
      "Only Emergency Stop in the history. Put the meter on ES1 and ES2: 24 volts across them means the loop from the fire alarm panel's relay is open. Trace it: the loop wire is cut where the roofers worked.",
    ],
  },
  "rt-belt": {
    sig: "9i9ms5",
    intro: "No air from the unit.",
    steps: [
      "Stopped, Broken Belt and Supply Fan Failure: the drive ran the motor and found it carrying no load.",
      "The belt is in pieces on the fan section's floor. Replace it, check the sheaves line up, and reset the diagnostic (it's a manual reset).",
    ],
  },
  "rt-ground": {
    sig: "1dd5obd",
    intro: "No air from the unit.",
    steps: [
      "Stopped, VFD Supply Fan Ground Fault: the drive trips the moment it starts the motor. Its keypad shows Alarm 14, earth fault.",
      "Every start ends the same way. Power off, lift the motor leads at the drive and read each one to ground: a few hundred ohms where it should be open. The motor's insulation has broken down: replace it.",
    ],
  },
  "rt-fire-damper": {
    sig: "26wmf8",
    intro: "Weak air, and the far end of the building is warm.",
    steps: [
      "Cooling, no alarms. But the drive is crawling at about 36 Hz while it holds its static setpoint.",
      "The history shows one Duct Static Pressure Limit Trip: the static spiked, then the drive came back slow. Something shut in the duct while it was running.",
      "Through the duct's access door, a fire damper's curtain has dropped: its fusible link let go. Replace the link and reopen it.",
    ],
  },
  "rt-tube": {
    sig: "2dxl8i",
    intro: "The ceiling is roaring and the boxes whistle.",
    steps: [
      "Cooling, no alarms, and the controller says the duct static is almost nothing.",
      "The drive is at 60 Hz, flat out, chasing a setpoint it thinks it can't reach. A manometer in the duct says the opposite: far too much static.",
      "The sensor's tube is kinked flat behind the panel: the sensor sees a fraction of the real pressure. Replace the tube.",
    ],
  },
  "rt-actuator": {
    sig: "bouxwd",
    intro: "58 degrees out, and the energy dashboard says the compressors are running.",
    steps: [
      "Economizing, with compressors: the controller wants outdoor air, and still had to start compressors.",
      "The mixed air is 71: almost all return air. With the damper wide open on a 58 degree day it would be near 58.",
      "The damper blades sit at their minimum whatever the command. Check the actuator: 24 volts and a full 10 volt command, and the feedback stays at minimum. The actuator has failed.",
    ],
  },
  "rt-oat": {
    sig: "1smdzs7",
    intro: "58 degrees out, and the compressors are running.",
    steps: [
      "Cooling, with an Outdoor Air Temperature sensor alarm. With no outdoor temperature, the controller can't economize.",
      "The mixed air is 71: the damper is at its minimum, as the controller set it.",
      "Only the sensor alarm in the history. Power off, the outdoor air sensor reads open. Replace it.",
    ],
  },
  "rt-dat": {
    sig: "1f0ehrj",
    intro: "Air blows, but it's warm.",
    steps: [
      "Fan only, with a Discharge Air Temperature sensor alarm. On a VAV unit, losing that sensor means no cooling: it can't control what it can't measure.",
      "Only that alarm in the history. Power off, the sensor reads open at the controller's input. Replace it.",
    ],
  },
  "rt-coil": {
    sig: "15ill73",
    intro: "Air blows, but it's warm.",
    steps: [
      "Fan only, Compressor 2 Proving Lockout: the controller started compressor 2 and its contactor never proved closed.",
      "Power off, compressor 2's contactor coil reads open. That's why it never pulled in. Replace the contactor and reset the diagnostic.",
    ],
  },
  "rt-welded": {
    sig: "1fpe8n4",
    intro: "There's an alarm on the BAS, and the unit is still cooling.",
    steps: [
      "Compressor 3 Contactor Failure: its proving says closed while the controller has it off. The controller locked the circuit out, and compressor 3 is still running.",
      "Power off, compressor 3's contactor plunger stays in: the contacts are welded shut. It would run until someone pulls the disconnect. Replace the contactor.",
    ],
  },
  "rt-hpc": {
    sig: "1dc6fqg",
    intro: "Air blows, but it's warm.",
    steps: [
      "Fan only, Compressor 2 Proving Lockout, the same as a bad coil.",
      "But compressor 2's coil reads 14 ohms: it's good. Then the 24 volts never reached it. Ohm the high pressure switch in front of it: open, with the head pressure nowhere near its setting. Replace the switch.",
    ],
  },
  "rt-locked": {
    sig: "1qlv7i3",
    intro: "It cools, but it can't keep up on a hot afternoon.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 126: high for how hard it's trying.",
      "Discharge 358: low. Something isn't pumping.",
      "Compressor 2's lead: zero amps, with its contactor closed. Watch it: it tries, draws locked-rotor amps on all three legs, and its internal overload opens. Its windings read balanced: it's seized.",
    ],
  },
  "rt-lead": {
    sig: "otsij",
    intro: "It's 100 out, and the building can't keep up.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 129: high.",
      "Discharge 398: low for a 100 degree day. Part of the compressor capacity is missing.",
      "At compressor 3's terminals, T1 to T2 reads about 104, not 208: T1 isn't getting a leg. Its contactor's T1 has 208.",
      "In the terminal box, the T1 lead is burned through at its terminal. Replace the lead and the terminal, and check the contactor.",
    ],
  },
  "rt-charge": {
    sig: "c566zt",
    intro: "It cools for a while, then quits, over and over.",
    steps: [
      "Cooling right now, no active alarms.",
      "The history has Circuit 1 LPC Trip: the low pressure switch has been shutting the circuit off.",
      "Suction 62: very low, with high superheat and no subcooling. It's short of refrigerant. Find the leak.",
    ],
  },
  "rt-drier": {
    sig: "1uwmd01",
    intro: "It cools, but it can't keep up.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 68: low, like a leak.",
      "Discharge 332, and the subcooling is high, not low: the refrigerant is backed up, not missing. The liquid line is colder after the drier than before it: the drier is the restriction.",
    ],
  },
  "rt-condenser": {
    sig: "qzv1cd",
    intro: "It cools for a while, then quits.",
    steps: [
      "Fan only, Comp 1 and Comp 2 Proving Trips: their contactors dropped out while running. The circuit sits out 15 minutes after a trip.",
      "Only proving trips in the history. That's the high pressure switches opening in the coil circuits on a 100 degree day.",
      "The condenser coil is packed with cottonwood. Clean it from the inside out.",
    ],
  },
  "rt-fan": {
    sig: "z7a96g",
    intro: "It can't keep up on a hot afternoon.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 116: about right.",
      "Discharge 480: high for 100 outside.",
      "Condenser fan 1 sits still with its contactor closed. It has 208 on its leads and draws nothing: its winding is open.",
    ],
  },
  "rt-overcharge": {
    sig: "nrc9sc",
    intro: "It cools, but it can't keep up.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 114: about right.",
      "Discharge 454: high, with high subcooling and low superheat. Too much refrigerant: recover to the nameplate charge.",
    ],
  },
  "rt-filters": {
    sig: "wojohz",
    intro: "Weak air, and the far rooms are warm.",
    steps: [
      "Cooling, no alarms.",
      "Nothing in the history either.",
      "The drive is at 60 Hz and still short of its static setpoint: something in front of the fan is choking it.",
      "The filters are gray and bowed in. The drop across them is several times normal. Replace them.",
    ],
  },
  "rt-evap": {
    sig: "pvxaj2",
    intro: "It cools, but it can't keep up.",
    steps: [
      ON_ARRIVAL + " Cooling, no alarms.",
      "Suction 101: low.",
      "Discharge 321: low too. Not enough heat is getting into the coil.",
      "The filters' drop is normal, but the drop across the coil is high, and its face is matted with dirt. Clean the coil.",
    ],
  },
  "rt-drain": {
    sig: "awb858",
    intro: "No air from the unit.",
    steps: [
      "Stopped, High Condensate Level Detected: the pan's float switch shut everything off.",
      "The trap is plugged with algae and the pan is full. Clear the drain and the trap.",
    ],
  },
  "rt-leak": {
    sig: "modgn9",
    intro: "Air blows, but it's warm.",
    steps: [
      "Fan only, Refrigerant Concentration: the leak sensor sees refrigerant, so the compressors are held off and the fan runs to clear it.",
      "An oily, dusty spot on a coil header joint: a real leak. The sensor did its job. Repair the leak, evacuate and recharge.",
    ],
  },
  "rt-leak-sensor": {
    sig: "1s21c33",
    intro: "Air blows, but it's warm.",
    steps: [
      "Fan only, Refrigerant Leak Sensor Failure: the controller holds the compressors off when it can't trust the sensor, the same as a leak.",
      "Only the sensor failure in the history, no concentration alarm, and the charge is right. Replace the sensor.",
    ],
  },
};
