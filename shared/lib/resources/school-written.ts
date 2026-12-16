/**
 * Lessons taught on the page while their video is made (status "written" in
 * school.ts): a short answer, the lesson in sections, something to try, and
 * the terms. The questions are in school-checks.ts.
 *
 * ============ WHAT GOES IN ============
 * Plain physics and circuit rules that any textbook states, in the order a
 * beginner needs them. Numbers for R-410A come from the pressure-temperature
 * rows in pt-charts.ts (published charts). Nothing here tells a reader to open
 * live equipment: hands-on safety is its own lesson, with its own video.
 *
 * Pure data, no imports.
 */

export type TryIt = "heat" | "ohms" | "circuit" | "boiling" | "cycle" | "pt-chart";

export type WrittenContent = {
  readonly tryIt: TryIt;
  /** The whole lesson in a few sentences: the first thing on the page. */
  readonly answer: string;
  readonly minutes: number;
  readonly sections: readonly { readonly title: string; readonly paragraphs: readonly string[] }[];
  readonly terms: readonly { readonly term: string; readonly meaning: string }[];
};

export const SCHOOL_WRITTEN: Readonly<Record<string, WrittenContent>> = {
  "what-heat-is": {
    tryIt: "heat",
    minutes: 4,
    answer:
      "Heat is energy on the move, and it always moves from the warmer thing to the cooler thing. It travels three ways: by touch (conduction), by moving air or water (convection), and by rays (radiation). An air conditioner does not make cold. It picks heat up in one place and drops it in another.",
    sections: [
      {
        title: "There is no such thing as adding cold",
        paragraphs: [
          "Hold an ice cube and your hand feels cold. Nothing cold went into your hand. Heat left your hand and went into the ice. Cold is just the word for less heat.",
          "That sounds like a small point, but the whole trade rests on it. Cooling a house means taking heat out of it. Once you think that way, the question on every job becomes: where is the heat, and where is it supposed to go?",
        ],
      },
      {
        title: "Heat runs downhill",
        paragraphs: [
          "Put a hot thing next to a cool thing and heat moves from hot to cool until the two match. It never goes the other way by itself. The bigger the difference in temperature, the faster it moves.",
          "That is why a house heats up quicker on a 100°F day than on an 80°F day, and why a coil has to be colder than the air blowing over it to cool that air.",
        ],
      },
      {
        title: "Three ways it travels",
        paragraphs: [
          "Conduction is heat moving through something by touch. The handle of a pan in the oven. The copper wall of a coil.",
          "Convection is heat riding along with moving air or water. A blower pushing warm air through a duct. Hot water going to a radiator.",
          "Radiation is heat traveling as rays, with nothing needed in between. The sun on a roof. The warmth you feel standing near a flame.",
          "Most equipment uses more than one. In a furnace, the flame heats the metal of the heat exchanger, the metal conducts that heat through its wall, and the moving house air carries it away.",
        ],
      },
      {
        title: "How heat is counted",
        paragraphs: [
          "In the US, heat is counted in BTUs. One BTU is about the heat it takes to warm one pound of water by 1°F. Equipment is rated in BTUs per hour, because what matters is how fast it can move heat.",
          "One ton of cooling is 12,000 BTUs an hour. So a 3-ton air conditioner is rated to take about 36,000 BTUs of heat out of a house every hour.",
        ],
      },
    ],
    terms: [
      { term: "Conduction", meaning: "Heat moving through a material, or between two things that touch." },
      { term: "Convection", meaning: "Heat carried by moving air or water." },
      { term: "Radiation", meaning: "Heat traveling as rays, like sunlight." },
      { term: "BTU", meaning: "About the heat it takes to warm one pound of water by 1°F." },
      { term: "Ton of cooling", meaning: "12,000 BTUs an hour." },
    ],
  },

  "volts-amps-ohms": {
    tryIt: "ohms",
    minutes: 5,
    answer:
      "Volts push, amps flow, and ohms resist. The three are tied together by one rule: amps = volts ÷ ohms. Push harder and more current flows. Add resistance and less flows. Almost every electrical test you will ever do is measuring one of these three.",
    sections: [
      {
        title: "Volts are the push",
        paragraphs: [
          "Voltage is electrical pressure. It is always measured between two points, the same way water pressure only moves water when one side is higher than the other. That is why a meter has two leads.",
          "You will meet a few voltages over and over: 24 volts for the controls in a house, 120 volts at a wall outlet and for most furnaces, and 240 volts at a home's outdoor unit.",
        ],
      },
      {
        title: "Amps are the flow",
        paragraphs: [
          "Current is how much electricity is actually moving, counted in amps. Voltage can be there with nothing moving at all. An outlet with nothing plugged in has 120 volts and zero amps.",
          "Amps tell you what a motor is doing. A fan motor that is working harder than it should pulls more amps than its nameplate says.",
        ],
      },
      {
        title: "Ohms are the resistance",
        paragraphs: [
          "Resistance is how hard it is for current to get through, counted in ohms. A good wire is close to zero. A break in a wire is so high the meter shows OL, which means no path at all.",
          "Ohms are measured with the power off and the part disconnected. The meter sends out its own tiny current to take the reading.",
        ],
      },
      {
        title: "One rule ties them together",
        paragraphs: [
          "Amps = volts ÷ ohms. It is called Ohm's law. Take a heater with 12 ohms of resistance on 240 volts. 240 ÷ 12 = 20 amps.",
          "The rule works exactly like that for plain resistance, such as a heat strip. Motors and other coils on AC power act differently while they run, so you do not work out a motor's running amps from an ohm reading. You measure them.",
        ],
      },
      {
        title: "Watts: what it adds up to",
        paragraphs: [
          "Power is the push times the flow: watts = volts × amps. That 20-amp heater on 240 volts uses 4,800 watts. One watt of electric heat makes about 3.4 BTUs an hour, so it puts out about 16,400 BTUs an hour.",
        ],
      },
    ],
    terms: [
      { term: "Volt", meaning: "Electrical push, measured between two points." },
      { term: "Amp", meaning: "How much current is flowing." },
      { term: "Ohm", meaning: "How much something resists current." },
      { term: "OL", meaning: "What most meters show for an open path: no complete circuit between the leads." },
      { term: "Watt", meaning: "Power: volts times amps, for a plain resistance load." },
    ],
  },

  "switches-and-loads": {
    tryIt: "circuit",
    minutes: 4,
    answer:
      "Every circuit has a source that pushes, a path to follow, a load that does the work, and usually a switch that opens or closes the path. Current only flows when the loop is complete. Open it anywhere and everything on that loop stops.",
    sections: [
      {
        title: "Four parts, every time",
        paragraphs: [
          "The source supplies the voltage. In the controls of a house system that is a small transformer that turns 120 or 240 volts into 24.",
          "The load is the part that uses the electricity to do something: spin, heat up, light up, or pull in a magnet. A fan motor is a load. So is the coil of a relay.",
          "The switch does no work. It only opens or closes the path. A thermostat is a switch. So are a pressure switch and a limit.",
          "And the path is the wire that makes it a loop: out from the source, through the switch, through the load, and back.",
        ],
      },
      {
        title: "Open and closed mean the opposite of a door",
        paragraphs: [
          "A closed switch lets current through. An open switch stops it. New techs mix this up because an open door lets you through. Think of a drawbridge instead: it has to be closed for traffic to cross.",
        ],
      },
      {
        title: "In a row, or side by side",
        paragraphs: [
          "Switches in a row are in series, and every one has to be closed. That is how safeties are wired: if any one of them opens, the equipment stops.",
          "Loads are usually side by side, in parallel, so each one gets the full voltage and can run without the others.",
        ],
      },
      {
        title: "Why this finds faults",
        paragraphs: [
          "Here is the idea the whole troubleshooting level is built on. With the power on, a closed switch reads about 0 volts across it, because both sides are the same point. The open switch that is stopping a circuit reads the full voltage across it, because the push is all stacked up there.",
          "So when something will not run, you are looking for the place where the voltage stops. Try it below.",
        ],
      },
    ],
    terms: [
      { term: "Source", meaning: "What supplies the voltage, such as a transformer." },
      { term: "Load", meaning: "The part that does the work: a motor, a heater, a light, a coil." },
      { term: "Switch", meaning: "A part that opens or closes the path and uses almost no power itself." },
      { term: "Series", meaning: "One after another on a single path. Open one and all of it stops." },
      { term: "Parallel", meaning: "Side by side, each on its own path across the same voltage." },
    ],
  },

  "pressure-and-boiling": {
    tryIt: "boiling",
    minutes: 4,
    answer:
      "A liquid's boiling point is not fixed. Raise the pressure and it boils hotter. Lower the pressure and it boils colder. Refrigeration uses that on purpose: drop the pressure and refrigerant boils cold enough to cool a room, raise it and the same refrigerant turns back to liquid while it is hot.",
    sections: [
      {
        title: "Water does it too",
        paragraphs: [
          "At sea level, water boils at 212°F. Up in the mountains the air presses down less, so water boils at a lower temperature, which is why food takes longer to cook there. In a pressure cooker the pressure is higher, so water gets well past 212°F before it boils.",
          "Same water. The only thing that changed is the pressure.",
        ],
      },
      {
        title: "Boiling takes in a lot of heat",
        paragraphs: [
          "You saw in the last theory lesson that water stays at 212°F while it boils, however high you turn the burner. All of that extra heat goes into turning liquid into vapor.",
          "So a boiling liquid is a sponge for heat. If you could make something boil at 40°F, it would soak heat out of a 75°F room all day long.",
        ],
      },
      {
        title: "That something is a refrigerant",
        paragraphs: [
          "R-410A boils at about 40°F when its pressure is about 118 psig. That is roughly what happens inside the indoor coil of an air conditioner. Warm house air blows over the coil, the refrigerant boils, and the heat leaves the air.",
          "Squeeze the same refrigerant up to about 366 psig and it boils, or turns back to liquid, at about 110°F. Now it is hotter than a 95°F day, so heat will run out of it into the outdoor air.",
        ],
      },
      {
        title: "The big idea",
        paragraphs: [
          "Pressure sets the boiling temperature. So if you control the pressure, you decide where the refrigerant picks heat up and where it lets heat go. That is the whole trick, and the next theory lesson puts it in a loop.",
        ],
      },
    ],
    terms: [
      { term: "Boiling point", meaning: "The temperature where a liquid turns to vapor at a given pressure." },
      { term: "Psig", meaning: "Pounds per square inch, as a gauge reads it: zero means the same as the air around you." },
      { term: "Saturation", meaning: "Liquid and vapor together at the boiling point. Pressure and temperature are locked to each other." },
      { term: "Condensing", meaning: "Vapor turning back into liquid and letting its heat go." },
    ],
  },

  "refrigeration-cycle": {
    tryIt: "cycle",
    minutes: 5,
    answer:
      "The refrigeration cycle is one loop with four main parts. The evaporator boils refrigerant to pick heat up. The compressor raises its pressure. The condenser turns it back to liquid and lets the heat go. The metering device drops the pressure so it can boil cold again. Then it goes around again.",
    sections: [
      {
        title: "Evaporator: pick the heat up",
        paragraphs: [
          "Cold refrigerant at low pressure runs through the indoor coil. House air blows over it. The air is warmer, so its heat goes into the refrigerant and boils it. The air leaves cooler and the refrigerant leaves as a cool vapor.",
        ],
      },
      {
        title: "Compressor: raise the pressure",
        paragraphs: [
          "The compressor pulls that vapor in and squeezes it. Its pressure and its temperature both jump. That matters because heat only runs downhill: the refrigerant has to be hotter than the outdoor air, or the heat would never leave.",
        ],
      },
      {
        title: "Condenser: let the heat go",
        paragraphs: [
          "The hot vapor goes to the outdoor coil. Outdoor air blows over it and takes the heat away. The refrigerant cools down, turns back into liquid, and leaves as warm liquid, still at high pressure.",
        ],
      },
      {
        title: "Metering device: drop the pressure",
        paragraphs: [
          "The liquid is forced through a small opening. On the other side the pressure is low, and lower pressure means a lower boiling point. Some of it boils right away and chills the rest, and it goes into the evaporator cold, ready to pick up heat again.",
        ],
      },
      {
        title: "Two lines to remember",
        paragraphs: [
          "The compressor and the metering device split the loop into a high side and a low side. Between the outdoor and indoor units you will see two copper lines. The big insulated one is the suction line, carrying cool vapor back to the compressor. The small one is the liquid line, carrying warm liquid to the metering device.",
          "Every air conditioner, refrigerator, heat pump and chiller in this school is this same loop. The parts get bigger. The idea does not change.",
        ],
      },
    ],
    terms: [
      { term: "Evaporator", meaning: "The coil where refrigerant boils and picks heat up." },
      { term: "Compressor", meaning: "The pump that raises the refrigerant vapor's pressure and temperature." },
      { term: "Condenser", meaning: "The coil where refrigerant turns back to liquid and lets heat go." },
      { term: "Metering device", meaning: "The small opening, such as a piston or a TXV, that drops the pressure." },
      { term: "Suction line", meaning: "The larger, insulated line carrying cool vapor to the compressor." },
      { term: "Liquid line", meaning: "The smaller line carrying warm liquid to the metering device." },
    ],
  },

  "pt-chart": {
    tryIt: "pt-chart",
    minutes: 4,
    answer:
      "A PT chart turns a pressure into a temperature. Find your refrigerant, find the pressure your gauge shows, and read across to the temperature where that refrigerant boils or condenses. It only works where liquid and vapor are together, and every refrigerant has its own chart.",
    sections: [
      {
        title: "Why a chart works at all",
        paragraphs: [
          "From the last theory lessons: pressure sets the boiling point. For one refrigerant, each pressure goes with one boiling temperature. Write all of those pairs down and you have a pressure-temperature chart.",
          "That means a gauge on the low side tells you how cold the refrigerant is boiling inside the indoor coil, without ever seeing it.",
        ],
      },
      {
        title: "How to read it",
        paragraphs: [
          "First, find the refrigerant on the unit's nameplate. This is the step people skip. The same 118 psig means about 40°F for R-410A, and a different temperature for anything else.",
          "Second, find your gauge pressure in that refrigerant's column. Third, read the temperature beside it. If your number falls between two rows, the temperature falls between them too.",
          "Many gauges print the temperature right on the face, and digital gauges look it up for you once you pick the refrigerant. It is the same chart either way.",
        ],
      },
      {
        title: "What the two readings tell you",
        paragraphs: [
          "The low-side reading gives you the temperature in the evaporator. The high-side reading gives you the temperature in the condenser. With R-410A, 118 psig on the low side is a coil at about 40°F, and 318 psig on the high side is a condenser at about 100°F.",
        ],
      },
      {
        title: "Where it stops working",
        paragraphs: [
          "The chart is only true where liquid and vapor are together. After the last drop boils away, the vapor can keep warming up while its pressure stays the same. The gap between the chart temperature and the real pipe temperature is called superheat, and it gets its own lesson later in this level.",
          "Some refrigerants, such as R-454B, are blends with a liquid column and a vapor column that differ a little. The full charts show both.",
        ],
      },
    ],
    terms: [
      { term: "PT chart", meaning: "A table of the boiling temperature that goes with each pressure, for one refrigerant." },
      { term: "Low side", meaning: "The part of the loop from the metering device to the compressor." },
      { term: "High side", meaning: "The part of the loop from the compressor to the metering device." },
      { term: "Saturation temperature", meaning: "The temperature the chart gives you: where liquid and vapor exist together at that pressure." },
    ],
  },
};
