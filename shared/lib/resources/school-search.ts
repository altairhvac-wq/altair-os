import { schoolLessonPage } from "./school-lesson-pages";
import { SCHOOL_TRANSCRIPTS } from "./school-transcripts";
import { SCHOOL_WRITTEN } from "./school-written";
import { openLessons, type OpenLesson } from "./school";

/**
 * What a lesson says about itself on a search results page, and which lessons
 * are offered to search engines at all.
 *
 * The first five lesson pages reached position 8 to 14 on Google and nobody
 * clicked (Dec 7-13, 2026): the titles ended in "Video Lesson, Written Out"
 * and the descriptions were cut from the middle of an explanation. Every
 * lesson now has its own words here; a new one falls back to its title and line.
 */

const OWN_WORDS: Readonly<Record<string, { readonly title: string; readonly description: string }>> = {
  "five-compressor-types": { title: "5 Types of HVAC Compressors and How Each Works", description: "Reciprocating, rotary, scroll, screw and centrifugal: see each compressor cut open in 3D, how it squeezes the gas, and where each one is used." },
  "centrifugal-chiller": { title: "How a Centrifugal Chiller Works, Step by Step", description: "Follow the refrigerant through a centrifugal chiller: evaporator, impeller, condenser and metering device, cut open in 3D and explained in plain words." },
  "chiller-evaporator": { title: "How a Chiller Evaporator Works (Cut Open in 3D)", description: "See inside a chiller evaporator: warm water in the tubes, refrigerant boiling around them at about 40°F, and why lost flow can freeze it." },
  "cooling-tower": { title: "How a Cooling Tower Works, Step by Step", description: "How a cooling tower gets rid of a building's heat: hot water in, fill, fan, evaporation and cool water out. 3D video, plain words and questions." },
  "centrifugal-pump": { title: "How a Centrifugal Pump Works: Inside the Impeller", description: "See inside a centrifugal pump: how the impeller throws water outward, how the volute turns speed into pressure, and where the pump really runs." },
  "what-heat-is": { title: "What Is Heat? Conduction, Convection and Radiation in HVAC", description: "Heat always moves from warm to cool. Learn the three ways it travels, what a BTU and a ton are, and try it yourself. Lesson 1 of a free HVAC school." },
  "volts-amps-ohms": { title: "Volts, Amps and Ohms Explained for HVAC", description: "Volts push, amps flow, ohms resist. Learn Ohm's law with a slider you can move, a heat strip example and three quick questions." },
  "switches-and-loads": { title: "HVAC Circuits for Beginners: Switches and Loads", description: "Every HVAC circuit is a source, a path, a load and a switch. Open and close a 24-volt circuit and find the open switch with a meter." },
  "pressure-and-boiling": { title: "Pressure and Boiling Point in Refrigeration", description: "Why refrigerant can boil at 40°F. Move the pressure on R-410A and watch the boiling point change, then answer three questions." },
  "refrigeration-cycle": { title: "The Refrigeration Cycle Explained: 4 Main Parts", description: "Follow refrigerant around the loop: evaporator, compressor, condenser and metering device, with typical R-410A pressures at each step." },
  "pt-chart": { title: "How to Read a PT Chart (With a Live Chart to Try)", description: "Turn a gauge reading into a temperature in three steps. Type in your pressure for R-410A, R-32 or R-454B and see the chart row it lands on." },
  "sensible-latent-heat": { title: "Sensible Heat vs Latent Heat, Explained Simply", description: "Why water stops at 212°F while it boils, and why your AC drips water. See the difference between sensible and latent heat in 3 minutes, then test yourself." },
  "five-home-systems": { title: "5 Types of Home HVAC Systems and How to Spot Each", description: "Furnace and AC, heat pump, dual fuel, mini split or packaged unit? Three questions tell you which one a house has, shown in 3D." },
  "scroll-compressor": { title: "How a Scroll Compressor Works (Cut Open in 3D)", description: "One spiral stays still and the other orbits. Watch gas get squeezed from the edge to the center, and learn what a hot top and a cool shell tell you." },
  "read-any-schematic": { title: "How to Read an HVAC Schematic: 3 Simple Rules", description: "A wiring diagram looks like a mess until you straighten it. Learn the three rules of every ladder diagram, then find the open switch yourself." },
  "electric-motor": { title: "How an Electric Motor Works in HVAC Equipment", description: "What turns the shaft, why a motor sometimes only hums, and what the run capacitor does. A fan motor opened up in 3D, in plain words." },
  "superheat-subcooling": { title: "Superheat and Subcooling Explained, Inside the Coil", description: "See what superheat and subcooling mean inside the coil, how to measure both, and what high or low numbers tell you on a service call." },
  "capacitors-fail": { title: "Why AC Capacitors Fail and How to Test One", description: "The unit hums but won't start. See a run capacitor cut open, what heat does to it, and how a tech tests the microfarads safely." },
  "central-air-conditioner": { title: "How a Central Air Conditioner Works, Part by Part", description: "Follow a split system from the contactor and capacitor to the condenser, drier, TXV and evaporator, with every part where it is really installed." },
  "furnace-sequence": { title: "Gas Furnace Sequence of Operation, Step by Step", description: "From the call for heat to the blower: inducer, pressure switch, igniter, gas valve and flame sensor, in order, and what each step has to prove." },
  "heat-pump-whole-house": { title: "How a Heat Pump Heats and Cools a House", description: "How cold air can heat a house, what the reversing valve does, and how defrost and backup heat help. One whole system, built part by part in 3D." },
  "mini-split": { title: "How a Mini Split Works: Inside Both Units", description: "Open the wall head and the outdoor unit: cross-flow fan, inverter, rotary compressor and expansion valve, and what goes wrong with each." },
  "boiler-unit": { title: "How a Boiler Works: Start-Up Sequence, Step by Step", description: "What happens first when a boiler fires, what every safety switch does, and what the valves on the wall are for. Standard and condensing boilers." },
  "hydronic-system": { title: "How a Hot Water Boiler Heating System Works", description: "Follow the water from the boiler to the radiators and back, and see why the pump, expansion tank and air separator go where they go." },
  "boiler-relief-valve": { title: "Boiler Relief Valve Dripping? Check This First", description: "A dripping relief valve is usually not a bad valve. See how a failed expansion tank pushes the pressure up, and how to tell the difference." },
  geothermal: { title: "How a Geothermal Heat Pump Is Installed", description: "Drilling, the ground loop, grout, headers and the heat pump inside: how 200-foot holes in the yard heat and cool a whole house." },
  "duct-sizing-install": { title: "HVAC Duct Sizing and Installation Guide", description: "Size and install the ductwork for a new house: the load, the airflow, the friction rate, trunks, branches, sealing and the final test." },
  "thermostat-calls-no-heat": { title: "Thermostat Calls for Heat but Furnace Won't Start", description: "The screen says HEAT and nothing happens. Check for 24 volts at R and C, then for the call at W, before you blame the control board." },
  "inducer-runs-no-heat": { title: "Furnace Inducer Runs but No Heat: What to Check", description: "The inducer spins and nothing lights. See how the pressure switch proves the draft, and how a cracked tube or blocked vent stops the furnace." },
  "lights-then-shuts-off": { title: "Furnace Lights Then Shuts Off? Check This First", description: "The burners light and quit after a few seconds. See how the flame sensor proves the flame, how to measure the signal, and how to clean the rod." },
  "furnace-overheating": { title: "Furnace Keeps Overheating and Shutting Off", description: "Burners off, blower still running? See why the high limit keeps opening, and how to find the airflow problem behind it." },
  "condenser-fan-not-spinning": { title: "AC Condenser Fan Not Spinning: Test in This Order", description: "Power, capacitor, free spin, windings. A safe order for finding out why the outdoor fan hums and won't turn, before you buy a motor." },
  "compressor-wont-start": { title: "AC Compressor Won't Start: 4 Faults That Look Alike", description: "Four faults that look identical from the outside, and the meter readings that tell them apart." },
  "case-file-cracked-heat-exchanger": { title: "Cracked Heat Exchanger: A Carbon Monoxide Case", description: "The furnace ran fine and the family got sick. Follow the clues to a cracked heat exchanger, and learn how a tech proves it." },
  "vfd-how-it-works": { title: "How a VFD Works: Rectifier, DC Bus and Inverter", description: "How a variable frequency drive turns AC into DC and back to run a motor at any speed, and why the box stays dangerous after the power is off." },
  "vfd-troubleshooting": { title: "How to Troubleshoot a VFD, Step by Step", description: "Is it the drive, the motor or the command? A step-by-step way to find out, from the first look at the screen to the last meter reading." },
  "air-handler": { title: "How an Air Handler Works: Every Main Part", description: "Dampers, filters, coils, fan and drain pan: what each part of a commercial air handling unit does to the air, in the order the air meets it." },
  "inside-40-ton-rtu": { title: "Inside a 40-Ton Rooftop Unit: Every Main Part", description: "Walk through a 40-ton rooftop unit: the air side, the refrigerant side and the control panel, and what each section does." },
  "rtu-cooling-to-heating": { title: "Can a Rooftop Unit Heat? Cooling to Heating Explained", description: "Can this rooftop unit even heat? Read the model number, see how heating models change over, and what a cooling-only unit does instead." },
  "rtu-fails-at-3pm": { title: "Why a Rooftop Unit Trips Only in the Afternoon", description: "It runs all morning and trips at 3 PM. Follow the heat, the pressure and the wiring to the real fault." },
  "reciprocating-compressor": { title: "How a Reciprocating Compressor Works (Cut Open)", description: "A piston, two thin valves and no cam: see how pressure opens the valves, and why liquid refrigerant breaks a piston compressor." },
  "screw-compressor": { title: "How a Screw Compressor Works (Cut Open in 3D)", description: "Two meshing rotors trap gas and squeeze it along their length. See inside a screw compressor, what the slide valve changes, and what the oil does." },
  "water-vs-air-cooled-chiller": { title: "Water-Cooled vs Air-Cooled Chillers, Side by Side", description: "How each chiller gets rid of heat, why water-cooled uses less power, and when air-cooled is the better choice." },
  "chiller-plant-room": { title: "Inside a Chiller Plant Room: What Everything Does", description: "A tour of a working chiller plant: chillers, pumps, towers, valves and gauges, and how to tell what each pipe is carrying." },
  "complete-chiller-plant": { title: "How a Chiller Plant Works, From Room to Tower", description: "Follow one building's heat through the air handler, the chilled water loop, the chiller, the condenser water loop and the cooling tower." },
  "commercial-boiler": { title: "Condensing vs Non-Condensing Commercial Boilers", description: "How a commercial boiler fires, proves its flame and makes hot water, and why return water temperature decides whether it condenses." },
  "building-automation": { title: "How Building Automation Systems Work (BAS)", description: "Sensors, controllers, setpoints and PID in plain words: how a building automation system runs a chiller plant, shown live." },
  "commercial-building": { title: "How HVAC Works in a Commercial Building", description: "Chillers in the basement, towers on the roof, and VAV boxes on every floor: how a 20-story building keeps each room near 72°F." },
  "supermarket-refrigeration": { title: "How Supermarket Refrigeration Works", description: "One rack of compressors in a back room keeps every case in the store cold. Follow the CO2 from the ice cream to the roof." },
  "ice-rink": { title: "How an Ice Rink Works: The Plant Under the Ice", description: "Ten miles of pipe, cold brine and an ammonia plant next door: how an arena keeps one inch of ice frozen all season." },
  "data-center": { title: "How a Data Center Works: Power and Cooling", description: "Power and cooling for a building that can never go down, from the substation and the generators to the rack." },
  "ai-data-center-cooling": { title: "How AI Data Centers Are Cooled With Liquid", description: "Cold plates, a CDU and dry coolers: follow the heat of one AI chip from the rack to the night air." },
};

/** True when the lesson is there in words, not only as a video. */
export function lessonIsWrittenOut(slug: string): boolean {
  return Boolean(schoolLessonPage(slug) || SCHOOL_WRITTEN[slug] || SCHOOL_TRANSCRIPTS[slug]);
}

export function lessonSearchText(lesson: OpenLesson): { title: string; description: string } {
  return OWN_WORDS[lesson.slug] ?? { title: lesson.title, description: `${lesson.learn} A free 3D video lesson with a clear next step, from the Altair HVAC School.` };
}

/** The lesson addresses for the sitemap. */
export function searchableLessons(): OpenLesson[] {
  return openLessons().filter((lesson) => lessonIsWrittenOut(lesson.slug));
}
