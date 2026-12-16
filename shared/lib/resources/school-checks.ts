/**
 * The three questions at the end of a lesson.
 *
 * Each question only asks for something its lesson teaches. `right` is written
 * first and `wrong` after it; checkChoices() mixes the order the same way every
 * time, so the server and the browser agree and the right answer moves around.
 *
 * Pure data, no imports.
 */

export type CheckQuestion = {
  readonly q: string;
  readonly right: string;
  readonly wrong: readonly [string, string];
  /** Shown after an answer: the reason, in one or two sentences. */
  readonly why: string;
};

/** The choices in a fixed, mixed order, with the index of the right one. */
export function checkChoices(question: CheckQuestion): { choices: string[]; answer: number } {
  const answer = [...question.q].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 9973, 7) % 3;
  const choices: string[] = [...question.wrong];
  choices.splice(answer, 0, question.right);
  return { choices, answer };
}

type Three = readonly [CheckQuestion, CheckQuestion, CheckQuestion];

export const SCHOOL_CHECKS: Readonly<Record<string, Three>> = {
  "what-heat-is": [
    { q: "You hold an ice cube and your hand feels cold. What moved?", right: "Heat, out of your hand and into the ice", wrong: ["Cold, out of the ice and into your hand", "Nothing moved until the ice melted"], why: "Heat always runs from the warmer thing to the cooler thing. Cold is only the word for less heat." },
    { q: "A blower pushes warm air down a duct to a bedroom. Which kind of heat travel is that?", right: "Convection", wrong: ["Conduction", "Radiation"], why: "Convection is heat riding along with moving air or water." },
    { q: "About how much heat does a 3-ton air conditioner take out of a house in an hour?", right: "36,000 BTUs", wrong: ["3,000 BTUs", "12,000 BTUs"], why: "One ton of cooling is 12,000 BTUs an hour. Three tons is 36,000." },
  ],
  "volts-amps-ohms": [
    { q: "An outlet has nothing plugged into it. What does it have?", right: "120 volts and 0 amps", wrong: ["0 volts and 0 amps", "120 volts and 15 amps"], why: "The push is there, but nothing is flowing until there is a complete path." },
    { q: "A heat strip has 12 ohms of resistance on 240 volts. How many amps does it pull?", right: "20 amps", wrong: ["12 amps", "2,880 amps"], why: "Amps = volts ÷ ohms. 240 ÷ 12 = 20." },
    { q: "Same voltage, but the resistance doubles. What happens to the current?", right: "It drops to half", wrong: ["It doubles", "It stays the same"], why: "More resistance, less flow. Double the ohms and half the amps get through." },
  ],
  "sensible-latent-heat": [
    { q: "Water is boiling at 212°F and you turn the burner up. What does the thermometer do?", right: "Stays at 212°F", wrong: ["Climbs past 212°F", "Drops a few degrees"], why: "The extra heat goes into turning water to steam, not into raising its temperature. That hidden heat is latent heat." },
    { q: "Heat you can read on a thermometer is called what?", right: "Sensible heat", wrong: ["Latent heat", "Superheat"], why: "Sensible heat changes the temperature. Latent heat changes the state, like liquid to vapor." },
    { q: "Why does an air conditioner drip water?", right: "Moisture in the air condenses on the cold coil", wrong: ["The refrigerant turns to water", "The coil melts ice it made overnight"], why: "The coil is colder than the air's dew point, so water vapor turns to liquid on it, the same way a cold glass sweats." },
  ],
  "switches-and-loads": [
    { q: "Which of these is a load?", right: "A fan motor", wrong: ["A thermostat", "A pressure switch"], why: "A load does the work. The other two only open or close the path." },
    { q: "Three safety switches are wired in a row. One opens. What happens?", right: "Everything on that path stops", wrong: ["The other two take over", "The load runs slower"], why: "In series, every switch has to be closed for current to flow." },
    { q: "Power is on and a fan will not run. You read 24 volts across one switch. What does that tell you?", right: "That switch is open", wrong: ["That switch is closed", "The transformer is dead"], why: "The full voltage shows up across the open spot. A closed switch reads about 0 volts across it." },
  ],
  "pressure-and-boiling": [
    { q: "You lower the pressure on a liquid. What happens to its boiling point?", right: "It drops", wrong: ["It rises", "It stays the same"], why: "Less pressure, lower boiling point. That is why water boils cooler in the mountains." },
    { q: "Why does refrigerant boil inside the indoor coil?", right: "Its pressure is low, so it boils colder than the room air", wrong: ["The compressor heats the coil", "The blower spins it into a vapor"], why: "At about 118 psig, R-410A boils at about 40°F, so 75°F house air is more than warm enough to boil it." },
    { q: "Why is the refrigerant squeezed to a high pressure before it goes outside?", right: "So it is hotter than the outdoor air and heat will leave it", wrong: ["So it moves through the pipe faster", "So it freezes in the outdoor coil"], why: "Heat only runs from hot to cool, so the refrigerant has to be hotter than the day." },
  ],
  "refrigeration-cycle": [
    { q: "Which part picks heat up from the house?", right: "The evaporator", wrong: ["The condenser", "The compressor"], why: "Refrigerant boils in the evaporator and takes the heat out of the air blowing over it." },
    { q: "What does the metering device do?", right: "Drops the pressure so the refrigerant can boil cold", wrong: ["Raises the pressure", "Filters the refrigerant"], why: "Lower pressure means a lower boiling point, which is what makes the indoor coil cold." },
    { q: "The big insulated copper line carries what?", right: "Cool vapor going back to the compressor", wrong: ["Hot liquid going to the house", "Water from the indoor coil"], why: "That is the suction line. The small one is the liquid line." },
  ],
  "five-home-systems": [
    { q: "A house has a head on the wall and no ducts. What is it?", right: "A mini split", wrong: ["A packaged unit", "Dual fuel"], why: "A wall unit with no ducts is the first of the three questions, and it means a mini split." },
    { q: "Big ducts plug straight into one box outside. What is it?", right: "A packaged unit", wrong: ["A split heat pump", "A mini split"], why: "Everything is in one outdoor cabinet, so the ducts connect right to it." },
    { q: "What makes a system dual fuel?", right: "A heat pump paired with a gas furnace", wrong: ["Two furnaces", "A heat pump with two compressors"], why: "The two take turns: the heat pump in mild weather, the gas furnace when it gets cold enough." },
  ],
  "pt-chart": [
    { q: "What do you need to know before you read a PT chart?", right: "Which refrigerant is in the system", wrong: ["The outdoor temperature", "The size of the unit"], why: "Each refrigerant has its own pressures. The wrong column gives you the wrong temperature." },
    { q: "Your low-side gauge reads 118 psig on R-410A. About how cold is the refrigerant boiling?", right: "40°F", wrong: ["72°F", "118°F"], why: "On the R-410A chart, about 118 psig goes with 40°F." },
    { q: "Where does the chart stop being true?", right: "Where there is only vapor and it keeps warming up", wrong: ["Inside the evaporator", "Above sea level"], why: "The chart needs liquid and vapor together. Vapor that warms past that point has superheat." },
  ],
  "five-compressor-types": [
    { q: "What does every compressor do?", right: "Pulls in low-pressure gas and pushes out high-pressure gas", wrong: ["Pushes liquid refrigerant to the house", "Cools the outdoor air"], why: "Five different machines, one job." },
    { q: "Four of the five work the same basic way. What do they do?", right: "Trap a pocket of gas and make it smaller", wrong: ["Spin the gas until it freezes", "Mix the gas with water"], why: "Reciprocating, rotary, scroll and screw all trap a pocket. Less room means higher pressure." },
    { q: "Which type traps nothing and uses a fast spinning wheel?", right: "Centrifugal", wrong: ["Scroll", "Screw"], why: "It speeds the gas up, then slows it down to turn that speed into pressure." },
  ],
  "scroll-compressor": [
    { q: "How does the moving scroll move?", right: "In a small circle, without turning", wrong: ["It spins like a fan", "It slides up and down"], why: "It orbits. Every point on it travels the same small circle, so it always faces the same way." },
    { q: "Where does the squeezed gas leave a scroll?", right: "Through a port at the center", wrong: ["Around the outside edge", "Out the bottom with the oil"], why: "Each orbit walks the pockets from the outside edge to the center, into less and less room." },
    { q: "The top of the compressor shell is hot on a scroll like the one in the lesson. Is that a problem?", right: "No, the squeezed gas collects under the top cap", wrong: ["Yes, it is out of oil", "Yes, the fan has failed"], why: "The top is the high side, so it runs hot. The shell below it sits in cool suction gas." },
  ],
  "read-any-schematic": [
    { q: "What does it take for something on a ladder diagram to run?", right: "A connection to both sides of the power", wrong: ["A connection to either side", "A ground wire"], why: "Rule 1: power has two sides, and nothing runs unless it is connected to both." },
    { q: "A rung has one motor on it. What is everything else on that rung?", right: "Switches", wrong: ["More loads", "Wires to ground"], why: "Rule 2: every rung has one load. The rest are switches." },
    { q: "A coil and a set of contacts have the same name in different places. What does that mean?", right: "They are the same part", wrong: ["One is a spare", "It is a printing mistake"], why: "Rule 3: same name, same part. The coil on one rung moves the contacts on another." },
  ],
  "electric-motor": [
    { q: "What wires connect to the rotor of a typical HVAC induction motor?", right: "None", wrong: ["Two", "One, plus ground"], why: "The spinning magnetic field from the stator makes current in the rotor bars across an air gap." },
    { q: "What does the run capacitor do for a PSC motor?", right: "Shifts the second winding so the field turns", wrong: ["Stores power for outages", "Slows the motor down when it is hot"], why: "One winding alone only pulses. The shifted second winding makes the field rotate, which gets the motor going." },
    { q: "A fan motor hums but will not turn. What do you suspect first?", right: "The capacitor or a seized shaft", wrong: ["The thermostat", "A low refrigerant charge"], why: "Humming means it has power. It is missing the push to start, or something is holding the shaft." },
  ],
  "superheat-subcooling": [
    { q: "What is superheat?", right: "How far vapor has warmed past its boiling point", wrong: ["How hot the outdoor air is", "How far liquid has cooled below its boiling point"], why: "Once the last liquid boils away, any extra heat raises the vapor's temperature. That rise is superheat." },
    { q: "What is subcooling?", right: "How far liquid has cooled below its condensing point", wrong: ["How cold the indoor coil is", "The temperature of the supply air"], why: "It is measured on the liquid line, after the refrigerant has fully turned back to liquid." },
    { q: "What two readings do you need to work out superheat?", right: "The suction pressure and the suction line temperature", wrong: ["Volts and amps at the compressor", "Indoor and outdoor air temperature"], why: "The pressure gives you the boiling temperature from the PT chart. The pipe temperature minus that is the superheat." },
  ],
  "capacitors-fail": [
    { q: "An outdoor unit hums but will not start. Which small part is a common cause?", right: "The run capacitor", wrong: ["The air filter", "The thermostat battery"], why: "Without it the motor gets power but not the shifted push it needs to start turning." },
    { q: "A capacitor is labeled in which unit?", right: "Microfarads", wrong: ["Ohms", "BTUs"], why: "The label gives the microfarads it should have. A meter tells you how much it has left." },
    { q: "The unit is switched off. Is the capacitor safe to touch?", right: "Not until it has been discharged and checked", wrong: ["Yes, power is off", "Yes, if it is cool"], why: "A capacitor can hold a charge after the power is off." },
  ],
  "central-air-conditioner": [
    { q: "Where does a split air conditioner drop off the heat from the house?", right: "At the outdoor coil", wrong: ["At the thermostat", "In the ducts"], why: "The outdoor coil is the condenser. The fan pulls outdoor air through it and carries the heat away." },
    { q: "What joins the indoor and outdoor halves?", right: "Two copper lines", wrong: ["A large duct", "A water pipe"], why: "The line set: one large insulated suction line and one small liquid line." },
    { q: "What happens to the house air at the indoor coil?", right: "It gives up heat and some of its moisture", wrong: ["It mixes with the refrigerant", "It is sent outside"], why: "The air never touches the refrigerant. Its heat passes through the coil, and water condenses on the fins." },
  ],
  "furnace-sequence": [
    { q: "The thermostat calls for heat. Which comes first?", right: "The inducer motor starts", wrong: ["The gas valve opens", "The house blower starts"], why: "The furnace clears its vent path and proves it before it allows any gas." },
    { q: "What does the pressure switch prove?", right: "That the inducer is moving vent air", wrong: ["That the gas is on", "That the house is warm"], why: "No proven draft, no ignition. It is one of the safeties in a row." },
    { q: "The burners light, then shut off after a few seconds. Which part did not prove the flame?", right: "The flame sensor", wrong: ["The thermostat", "The blower door"], why: "The board has to see a flame signal. If it does not, it closes the gas valve." },
  ],
  "heat-pump-whole-house": [
    { q: "It is cold outside. Where does a heat pump get its heat?", right: "From the outdoor air", wrong: ["From a gas flame", "From the return duct"], why: "Cold air still holds heat. The outdoor coil runs even colder than the air, so heat flows into it." },
    { q: "Which part sends the hot gas indoors in winter and outdoors in summer?", right: "The reversing valve", wrong: ["The contactor", "The drain trap"], why: "It swaps which coil gets the hot gas. The compressor never runs backward." },
    { q: "What are the two winter helpers?", right: "Defrost and backup heat", wrong: ["A second compressor and a pilot light", "A humidifier and a pump"], why: "Defrost melts frost off the outdoor coil, and backup heat covers the coldest days." },
  ],
  "mini-split": [
    { q: "Where does room air enter the wall head?", right: "Through the top", wrong: ["Through the front louver", "Through the hole in the wall"], why: "It comes in the top, through the filters and the coil, then reaches the fan." },
    { q: "Why does the drain hose have to slope down the whole way?", right: "A typical head has no pump, so water leaves by gravity", wrong: ["To keep the refrigerant moving", "To stop the fan from freezing"], why: "Water condenses on the cold coil, drips into the pan, and has to run out on its own." },
    { q: "What is NOT inside a typical wall head?", right: "The compressor", wrong: ["The coil", "The fan"], why: "The compressor is in the outdoor unit. The head is mostly a coil, a fan and a small control board." },
  ],
  "boiler-unit": [
    { q: "The thermostat calls on the boiler in the lesson. What starts first?", right: "The pump", wrong: ["The main gas valve", "The pilot flame"], why: "If the boiler is still warm, it uses that leftover heat before it lights." },
    { q: "How does the flame rod prove the pilot is lit?", right: "It sends a tiny current through the flame", wrong: ["It measures how hot the flame is", "It looks for light"], why: "Only a real flame lets that current through. It does not measure heat." },
    { q: "Why is a condensing boiler's heat exchanger stainless steel?", right: "The water it pulls out of the exhaust is acidic", wrong: ["It is cheaper than cast iron", "It makes the flame bluer"], why: "When steam in the exhaust condenses, it makes acidic water that would eat plain metal." },
  ],
  "hydronic-system": [
    { q: "Does a hot-water boiler boil the water?", right: "No, it only heats it", wrong: ["Yes, that is how it moves upstairs", "Only in winter"], why: "It heats the water and a pump moves it. Steam systems are a different thing." },
    { q: "Why does the loop need an expansion tank?", right: "Water grows when it heats, and it needs somewhere to go", wrong: ["To store extra hot water for showers", "To make the pump quieter"], why: "Without the tank's air cushion, the pressure in the closed loop would shoot up." },
    { q: "The relief valve is dripping. What do you check first?", right: "The expansion tank", wrong: ["The thermostat", "The chimney"], why: "A tank that has lost its air cushion is the usual cause, not a bad valve." },
  ],
  "boiler-relief-valve": [
    { q: "What is a relief valve for?", right: "To keep the boiler from building dangerous pressure", wrong: ["To fill the loop with water", "To let air into the system"], why: "It opens when the pressure climbs too far." },
    { q: "A relief valve drips whenever the boiler heats up. What is the usual cause?", right: "The expansion tank has lost its air cushion", wrong: ["The valve is always bad", "The pump is running backward"], why: "With no cushion, the growing water pushes the pressure up until the valve opens." },
    { q: "Is it okay to plug a dripping relief valve?", right: "Never", wrong: ["Yes, for one season", "Only if the boiler is small"], why: "It is the boiler's last protection against over-pressure. Find out why it is dripping." },
  ],
  geothermal: [
    { q: "Why go 200 feet down?", right: "The ground there stays nearly the same temperature all year", wrong: ["To reach hot lava", "To find drinking water"], why: "The air swings from below zero to the nineties. The ground in the lesson stays in the forties." },
    { q: "What runs through the pipe in the ground?", right: "Water with a little antifreeze", wrong: ["Refrigerant", "House air"], why: "It goes down cold and comes back a few degrees warmer, then hands that heat to the heat pump." },
    { q: "Why is the hole filled with grout?", right: "To carry heat to the pipe and seal the hole", wrong: ["To hold the house up", "To keep the pipe from rusting"], why: "It packs the pipe tight to the ground, and it keeps surface water from running down the hole." },
  ],
};
