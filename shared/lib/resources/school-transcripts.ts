/**
 * Lesson videos written out in full: the script each narration was recorded from, split at the
 * video's own chapters. Every script was checked word by word against what is heard in the published
 * video (2026-12-15): anything cut from the video is left out, and the sponsor line and sign-off are
 * not repeated here. An empty title means the video has no chapters. Pure data, no imports.
 */
export type TranscriptPart = { readonly title: string; readonly paragraphs: readonly string[] };

export const SCHOOL_TRANSCRIPTS: Readonly<Record<string, readonly TranscriptPart[]>> = {
  "ai-data-center-cooling": [
    { title: "A liquid-cooled AI data center, working", paragraphs: [
      "This is a liquid-cooled AI data center. Here's how the heat from one chip gets all the way outside.",
    ] },
    { title: "Follow the heat: chip to the night air", paragraphs: [
      "It starts on the chip. A cold plate sits right on top, with coolant running through it. The warm coolant runs down the back of the rack, and along the row to this box. Inside, the heat jumps across thin steel plates into a second loop of water, and the two never mix. That water runs out to the yard, through these coolers, and the fans throw the heat into the night. Then everything comes back, cool, and does it again.",
    ] },
    { title: "Why air runs out: one rack = 80 space heaters", paragraphs: [
      "Here's an ordinary server rack, like the ones in most data centers. It puts out about as much heat as five space heaters. Now drop in one AI rack. It puts out as much as eighty. Fans can't push enough air through a cabinet that size. Water can. By volume, water holds about three and a half thousand times more heat than air. So the water goes straight to the chips.",
    ] },
    { title: "Inside a cold plate", paragraphs: [
      "This is one compute tray. The big chips are GPUs, and every one of them wears a cold plate. Lift one off and cut it open. Inside is solid copper, sliced into fins so thin and so close together that the gaps between them are tiny channels. Cool liquid comes in over the middle of the chip, where it's hottest, and splits both ways through the fins. The chip never touches the liquid.",
      "Its heat soaks through the copper, the way a pan heats up on a stove.",
    ] },
    { title: "Why the water can be warmer than a hot tub", paragraphs: [
      "You'd think the water going into a chip like this has to be ice cold. It doesn't. The coolant going into these cold plates can be warmer than a hot tub. The chip runs so much hotter that warm water still pulls the heat right out, and that warm water is the secret that makes everything outside cheaper.",
    ] },
    { title: "Hoses and quick disconnects", paragraphs: [
      "Small hoses feed every plate in parallel, and collect the warm coolant on the way out. At the back of the tray, two quick disconnects plug the whole tray into the rack. Pull the tray, and both halves seal themselves, so nothing drips.",
    ] },
    { title: "Rack manifolds and the leak sensor", paragraphs: [
      "Up the back of the rack run two tall pipes called manifolds. One hands cool coolant to every tray. The other collects it warm. Under the rack, along the floor, runs a yellow cable. It's a leak sensor, and one drop on it raises an alarm.",
    ] },
    { title: "The CDU (coolant distribution unit)", paragraphs: [
      "Every rack in this row feeds one cabinet at the end: the coolant distribution unit, or CDU. A pump pushes the coolant around the whole row. A fine filter keeps those little fin channels clean. A small tank takes up the extra volume as the coolant warms and grows. And this stack of thin steel plates is a heat exchanger. Warm coolant flows on one side of each plate, cool building water on the other.",
      "The heat crosses the steel, and the two liquids never touch.",
    ] },
    { title: "Two loops: TCS and facility water", paragraphs: [
      "So there are two loops. The small one through the racks is called the technology cooling system. The big one from the building is the facility water system. The CDU is the wall between them.",
    ] },
    { title: "Why the loops stay apart", paragraphs: [
      "Why not just run building water straight through the chips? Because those channels are tiny, and building water isn't clean enough. The rack loop stays small, sealed and filtered. Its coolant is usually water with a little propylene glycol, which keeps bacteria from growing, plus additives that stop corrosion.",
    ] },
    { title: "Controls, dew point and the second pump", paragraphs: [
      "The CDU holds the coolant going to the racks at one steady temperature, by opening or closing this valve on the building side. Pump speed holds the pressure. And here's a trick it does for you. It never lets that supply get colder than the room's dew point, so no pipe ever sweats inside a server. If coolant flow ever stops, these chips overheat within seconds, not minutes. That's why there's a second pump, ready to take over.",
    ] },
    { title: "Out to the yard", paragraphs: [
      "From every CDU, the warm building water runs along the ceiling, out through the wall, and into the yard.",
    ] },
    { title: "Dry coolers: no water used", paragraphs: [
      "These are dry coolers. Think of the radiator in your car. The water runs through finned coils, and big fans pull outside air across them. Nothing is sprayed, and nothing evaporates. The water stays sealed in its pipes, so the cooling uses no water.",
    ] },
    { title: "Why warm water cuts the chillers back", paragraphs: [
      "Here's where the warm water pays off. A dry cooler can only cool the water down toward the outside air. The warmer that water is, the bigger the gap, and the more days the outside air does the whole job by itself. In a lot of climates, that cuts the chillers way back.",
    ] },
    { title: "The trim chiller", paragraphs: [
      "On the hottest afternoons, the outside air isn't cool enough. So the water passes through one more machine, a chiller, which only runs to trim off what the dry coolers couldn't.",
    ] },
    { title: "The heat left in the air: rear-door coils", paragraphs: [
      "Here's a catch. Even a liquid-cooled rack still blows out some warm air, from power supplies and network gear that don't have cold plates. In this example, that's more than a tenth of the heat. So some racks get a back door that's a coil of its own. The warm air passes through it and comes out cool, and big air units on the wall handle the rest.",
    ] },
    { title: "Immersion cooling", paragraphs: [
      "There's a second way to do all this. Lower the whole server into a tank of liquid that doesn't conduct electricity. The liquid flows over every part and carries the heat to a heat exchanger. No cold plates, and no fans at all.",
    ] },
    { title: "One watt of heat, start to finish", paragraphs: [
      "One watt of heat, start to finish. From the chip into the copper, into the coolant, down the rack to the CDU, across the plates into the building water, out to the yard, and up into the night. Every step hands the heat to the next fluid, and none of them ever mix.",
    ] },
  ],
  "air-handler": [
    { title: "What an air handling unit does", paragraphs: [
      "The chilled water we've been following ends up here, in the air handling unit. This is where a building's air is actually cleaned, cooled and moved. Let's walk through it section by section, the way the air does.",
    ] },
    { title: "The sections, in order", paragraphs: [
      "An air handling unit is a factory-built box that conditions air, and sends it through ducts to the rooms. On a chiller plant, its cooling coil gets chilled water from the central chillers, and sends the warmer water back. In this unit, the air passes through four sections in order: the mixing box, the filters, the coil, and then the supply fan. The fan pulls the air through everything ahead of it. That's called draw-through.",
    ] },
    { title: "The mixing box and dampers", paragraphs: [
      "First, the mixing box. Return air comes back from the rooms, and outdoor air comes in from outside. Here, the two mix. Outdoor air is brought in for ventilation, to dilute what builds up indoors. The controls always keep at least a minimum amount coming in.",
      "The outdoor-air and return-air dampers are linked, so they move in opposite directions. As one opens, the other closes. Just upstream, a relief damper lets part of the return air leave the building, to make room for the outdoor air coming in.",
    ] },
    { title: "The economizer", paragraphs: [
      "When the outdoor air is cooler than the return air, the outdoor-air damper opens much further. That's the economizer: cooling with outside air, without running the refrigeration.",
    ] },
    { title: "Filters", paragraphs: [
      "Next, the filters. A common arrangement is a thin prefilter, right in front of a higher-efficiency final filter. Filters are rated by MERV. A higher MERV number catches more of the small particles. As filters load with dirt, their resistance to airflow rises. A differential pressure gauge across the filter bank shows when they need changing.",
    ] },
    { title: "The chilled-water coil", paragraphs: [
      "Now the cooling coil. The coil is a heat exchanger: copper tubes carrying chilled water, with thin aluminum fins that give the air more surface to touch. The tubes run in rows across the airflow, several rows deep. The water is piped counterflow. The water enters at the bottom of the supply header, on the side where the air leaves, and works its way back toward the entering air.",
      "That way, the coldest water meets the coldest air, and the coil gets the best heat exchange. Heat flows from the warmer air into the colder water. The air leaves cooler, and the water leaves warmer, on its way back to the chiller. For example, the water might come in at forty-four degrees and leave at fifty-four.",
      "A control valve on the coil's water sets how much cooling the coil does.",
    ] },
    { title: "Sensible and latent cooling", paragraphs: [
      "The coil also dries the air. Water vapor condenses on the cold fins, and drips into a drain pan below. Cooling the air is the sensible part of the load. Removing that moisture is the latent part. And much of that moisture comes in with the outdoor air.",
      "So the air leaving a wet coil is close to saturated, at around fifty-five degrees in a typical example.",
    ] },
    { title: "The drain pan and trap", paragraphs: [
      "The drain pan reaches past the coil's leaving side, to catch drops the air carries off the fins. The pan is sloped, so no water stands in it. In a draw-through unit, this section is under suction from the fan. So the drain needs a trap, with a water seal that holds against that suction. Trapped wrong, the pan can't drain, and it overflows.",
    ] },
    { title: "Freeze protection", paragraphs: [
      "Where a heating coil is fitted, the unit also has a low-limit thermostat, often called a freeze stat. If air near freezing reaches the coils, the freeze stat stops the fan and closes the outdoor-air damper.",
    ] },
    { title: "The supply fan, belts and VFD", paragraphs: [
      "Last comes the supply fan. This one is a plenum fan: a centrifugal wheel with no housing around it. Air enters the center of the wheel, and is flung outward, pressurizing the whole fan section. A motor drives the wheel through belts and pulleys, called sheaves. The fan shaft runs in greased bearings, and the whole assembly sits on springs, to keep vibration out of the building.",
      "A variable-frequency drive changes the fan's speed. In a variable air volume system, the drive holds a set pressure in the supply duct, while boxes at each zone open and close.",
    ] },
    { title: "What technicians check", paragraphs: [
      "For a technician, most problems come down to a few things. Dirty filters cut the airflow. Dirty coils cut the heat transfer. A plugged drain or trap overflows the pan. Belts that are loose or out of line wear out the belts and the bearings. And dampers can stick, so they're checked by stroking them through their travel.",
    ] },
    { title: "Recap", paragraphs: [
      "So the air mixes, gets filtered, gets cooled and dried by the coil, and is pushed out by the fan, while the chilled water carries the heat back to the chiller.",
    ] },
  ],
  "boiler-relief-valve": [
    { title: "The dripping relief valve", paragraphs: [
      "There's a small pipe coming off the side of a home boiler, and it's dripping water into a bucket. That pipe drains the boiler's relief valve, and most people's first move is to replace the valve. But the valve is usually just the messenger. Let's find out what it's really telling you.",
    ] },
    { title: "How a closed hot water loop works", paragraphs: [
      "A hot water heating system is a closed loop. The boiler heats the water, the circulator pump moves it out to the radiators or baseboard, and it comes back cooler to be heated again. The same water goes around over and over. A typical home system is filled to about twelve psi when it's cold, and the relief valve on the boiler is set at thirty.",
    ] },
    { title: "Why the pressure rises: water expands", paragraphs: [
      "So why would the pressure ever reach thirty? Because water grows when it's heated. From a cold fill up to about a hundred and eighty degrees, it takes up about three percent more room. And water can't be squeezed. In a sealed loop with nowhere for that extra water to go, the pressure would climb fast.",
    ] },
    { title: "The expansion tank and its air cushion", paragraphs: [
      "That's the expansion tank's job. Inside the steel tank, a rubber diaphragm splits it in two: system water on one side, a cushion of air on the other. The air is pre-charged to match the cold fill pressure, about twelve psi. As the boiler heats, the extra water pushes into the tank and squeezes the air, so the pressure only rises a few psi. When the water cools, the air pushes it back into the system.",
    ] },
    { title: "How the relief valve works", paragraphs: [
      "The relief valve is the last line of defense, not a control. A spring holds a disc down on its seat. When the system pressure pushing up on that disc beats the spring, the disc lifts and water escapes. Once the pressure falls back, the spring closes it again. And it can start to dribble a few psi before it reaches its rating.",
    ] },
    { title: "Cause 1: a waterlogged expansion tank", paragraphs: [
      "Cause number one: a waterlogged expansion tank. If the diaphragm leaks, or the air charge slowly escapes, the tank fills with water and the cushion is gone. Now every time the boiler heats, the pressure shoots up to thirty and the relief valve dribbles. To check, tap the bottom of the tank. A hollow ping is good. A dull thud means it's full of water.",
      "The air charge can only be checked with the tank isolated and the water side at zero pressure, and a failed tank is replaced, not repaired.",
    ] },
    { title: "Cause 2: the fill valve", paragraphs: [
      "Cause number two: the fill valve. It drops the house water pressure down to the fill pressure, and it's supposed to close once the system gets there. If it doesn't shut tight, it keeps feeding water in, and the pressure creeps up even when the boiler is cold. That can take days. Close the shutoff ahead of the fill valve and watch the gauge. There's also a quieter mismatch: many fill valves come set at fifteen psi, while the tank is charged to twelve.",
      "Then cold water pushes into the tank before the boiler ever fires, and some of its room is gone.",
    ] },
    { title: "How to tell which one it is", paragraphs: [
      "So read the gauge before you touch the valve. If the pressure climbs with every burn, look at the tank. If it climbs even when the boiler is cold, look at the fill valve. Only when the pressure stays well below thirty and the valve still drips is the valve itself the suspect, usually debris on its seat. And never plug or cap that drain pipe. It's there for the day something really goes wrong.",
    ] },
    { title: "Recap", paragraphs: [
      "So the next time a relief valve drips, remember: the valve is doing its job. The real question is why the pressure got that high.",
    ] },
  ],
  "boiler-unit": [
    { title: "A boiler, firing", paragraphs: [
      "This box heats the whole house with hot water, and it starts up the exact same way, every single time. So what's inside it, what happens first, and what are all those valves on the wall for?",
    ] },
    { title: "The whole idea, simple", paragraphs: [
      "Before we open it up, here's the whole idea. Gas burns under a block of cast iron full of water. The hot gases rise between the sections, and the water inside soaks up the heat. A pump pushes that hot water out to the radiators, and the cooler water comes back to be heated again. A control decides when to fire, and a row of safety switches can stop it any time.",
      "And the pipes on the wall keep the water at the right pressure, with no air in it. So in this lesson, we'll open the boiler, walk through its start-up one step at a time, look inside a modern condensing boiler, and then every valve on the wall, and what goes wrong. Let's open it up.",
    ] },
    { title: "Inside the cast-iron boiler", paragraphs: [
      "Gas comes in through the gas valve. Inside are two valves in a row, and gas only gets through when both are open. Here's the part people get wrong: the gas valve doesn't light anything, and it doesn't decide anything. The control tells it when to open.",
      "Below the block sits a row of burners, fed by a pipe with a tiny brass orifice for each one. At one end is the pilot: a small burner, a spark electrode, and a flame rod. On most boilers like this, the pilot isn't lit all the time. It's sparked fresh on every start. Above the burners are the cast-iron sections, bolted together like slices of bread, each one full of water.",
      "The flames never touch the water. The hot gases rise between the sections, and the iron passes the heat through. At the top, the gases gather in the flue collector and go up through the draft hood. Many boilers add a vent damper that closes when the boiler is off, so the house heat doesn't go up the chimney. It has a little switch that proves it's open. No proof, no fire.",
      "Two more heat switches watch for trouble: one at the draft hood, for blocked venting, and one by the burners, for flames rolling out where they shouldn't. The control reads the water temperature from a sensor sitting in a well in the water. It's the thermostat for the water, and it holds a high limit that shuts the burner off if the water gets too hot. And if the boiler sits above its radiators, a low-water cutoff makes sure it can never fire dry.",
    ] },
    { title: "Start-up, step by step (sequence of operation)", paragraphs: [
      "Now the order of operations. This is the part every tech should know cold. Step one: the thermostat calls. It closes the boiler's T-T circuit. Step two: the pump starts first. If the boiler is still warm from the last call, this one runs the pump for a couple of minutes before it lights, to use up that leftover heat. Step three: the vent damper swings open, and its switch has to prove it, within a minute on this boiler. Step four: a short purge.",
      "Step five: the pilot valve opens and the spark starts, at the same time. Step six: the flame rod proves the pilot. It doesn't measure heat. It sends a tiny electric current through the flame itself, and only a real flame lets it through. Only then does the main gas valve open, and the burners light off the pilot. Step seven: it runs until the water hits its setting, then the burner stops while the pump keeps moving heat.",
      "When the thermostat is satisfied, everything shuts down, and the damper closes. And if it doesn't light? It shuts the gas, waits, and tries again. Lose the flame too many times, and it locks out. Every control counts differently, so the number is in that boiler's manual, not in your head.",
    ] },
    { title: "Inside a modern condensing boiler", paragraphs: [
      "Now a modern condensing boiler. Same job, very different inside. The heat exchanger is a stainless steel coil, because the water it squeezes out of the exhaust is acidic. Watch the blower. It pulls air through a narrow throat, called a venturi. And here's the clever part: the gas valve feels that suction and lets gas follow the air, one to one. No airflow, no gas. Slow the fan down, and the flame shrinks with it.",
      "That's modulation: it turns itself down instead of just switching on and off. A spark lights the burner directly, and a separate rod proves the flame. It watches the water going out, the water coming back, the outdoor temperature, and even its own exhaust, so the plastic vent never gets too hot. The magic number is about one hundred thirty degrees. When the water coming back is cooler than that, steam in the exhaust condenses on the coil and gives up extra heat.",
      "That's the condensing part. That water drains through a trap. The water sitting in the trap is a seal that keeps exhaust gas from coming out the drain. Here's the catch: that trap has to be filled with water before the very first fire, or exhaust can come right out the drain. Then it runs through a neutralizer, in plastic pipe only. Two plastic pipes: one brings outside air in, one sends the exhaust out.",
      "Its start-up is a little different: pumps first, then the switches prove airflow and a clear drain, a fifteen second fan purge, a four second spark, and it holds the flame steady before it starts to modulate. And it holds very little water. Under two gallons in this one, against several gallons in cast iron. That's why steady flow matters so much.",
    ] },
    { title: "The pipes and every valve", paragraphs: [
      "Now the wall of pipes. We'll follow the water around. Water comes back on the return, and on a condensing boiler it passes a dirt separator first, because that little heat exchanger clogs easily. Full-port ball valves on both sides let you isolate the boiler. A reduced valve here can starve the flow and trip the high limit.",
      "Hot water leaves on the supply. The gauge shows temperature and pressure: about twelve psi cold, on a typical house. The relief valve is the last line of defense, usually thirty psi. Nothing can ever go between it and the boiler, and its discharge pipe runs full size, down, with an open end you can see. Most people think thirty psi is the pressure the system runs at. It isn't. That's the rating.",
      "Then the air separator, at the hottest spot, and the expansion tank, where the pump starts pumping away. The fill line: a shutoff, a backflow preventer so boiler water can't get back into your drinking water, and a feed valve that adds water whenever the pressure drops below its setting. The circulator, with a valve on each side so you can swap it without draining the system.",
      "Here's one most people miss. Hot water rises on its own, even with the pump off, and it can creep up into a zone and heat a room nobody asked for. A spring-loaded check valve stops it. Then the zones. With zone valves, the thermostat heats a little wax motor that opens the valve. When it's fully open, an end switch closes and tells the boiler to fire.",
      "The other way is one pump per zone, run by a relay box, and every one of those needs its own check valve. A radiant floor gets a mixing valve, to bring the water down to a temperature the floor can take. Purge valves on each return let you push the air out, zone by zone, with a hose to a bucket, until it runs bubble-free.",
      "And a condensing boiler usually gets its own pump and a pair of closely spaced tees, as close together as the manual says. That separates the boiler's flow from the house, so its tiny heat exchanger always gets the flow it needs.",
    ] },
    { title: "What goes wrong", paragraphs: [
      "So why does a boiler light, then drop out a few seconds later? Usually a weak flame signal: a dirty rod or a bad ground. Relief valve dripping? Check the expansion tank first, then the feed valve, and only then the relief valve. Condensing boiler shuts down? Look for a plugged condensate line. A room heats with its thermostat off? A missing check valve. Boiler clicks on and off all day?",
      "It's short cycling, and the usual cause is a boiler that's too big for the house. And if it locks out, find out why before you hit reset.",
    ] },
    { title: "Recap", paragraphs: [
      "So the next time you're standing in front of one, you'll know exactly what it's doing, and why.",
    ] },
  ],
  "building-automation": [
    { title: "A building's brain", paragraphs: [
      "Every big building has a brain. It starts the chillers, speeds up the pumps, and fixes its own problems in seconds, with nobody touching a thing. Today we're going to build that brain from the ground up. And you'll see exactly what a controls technician does that a regular HVAC tech doesn't.",
    ] },
    { title: "What controls are for", paragraphs: [
      "Controls have four jobs. Keep the building at the right temperature. Protect the equipment so nothing runs itself to death. Use as little energy as it can. And tell a person the moment something goes wrong.",
    ] },
    { title: "Sensor, controller, actuator", paragraphs: [
      "Let's build one control loop and learn the lingo as we go. First, a sensor. This one is a temperature sensor in a thermowell, a little metal pocket in the pipe. Most are thermistors or RT Ds, parts whose resistance changes with temperature. Next, the controller. It's a small computer. The industry calls this DDC, direct digital control: it reads the sensor, does the math, and decides what to do.",
      "And the actuator. That's the motor that actually moves something, here a valve. Many have a spring inside, so if the power fails, the valve goes to a safe position on its own.",
    ] },
    { title: "Points: AI, BI, AO, BO", paragraphs: [
      "Every wire landing on that controller is called a point, and there are four kinds. An analog input is a reading that varies, like a temperature. A binary input is on or off, like \"is the pump running\". An analog output is a command that varies, like \"open the valve 40 percent\". And a binary output is on or off, like \"start the pump\". You'll hear them as AI, BI, AO and BO.",
      "Those signals travel a few standard ways: four to twenty milliamps, or zero to ten volts, and most field devices run on twenty-four volts AC.",
    ] },
    { title: "Setpoint, PID loop, deadband, sequence", paragraphs: [
      "Now the logic. The number the loop is aiming for is the setpoint. The math that gets it there is a PID loop: it reacts to how far off you are, how long you've been off, and how fast it's changing. A deadband is a small window where the controller does nothing, so equipment doesn't flip back and forth over half a degree. And the written rules for the whole system, what runs when and why, are the sequence of operations.",
      "Every controls job starts there.",
    ] },
    { title: "Supervisory controller, front end, BAS", paragraphs: [
      "One loop is easy. A building has hundreds. So the field controllers talk to a supervisory controller, sometimes called a building controller, that runs the plant-wide strategy. Above that sits the front end: the graphics screens operators use. All of it together is the BAS, the building automation system. Some people call it a BMS. Same idea.",
    ] },
    { title: "BACnet, MS/TP and Modbus", paragraphs: [
      "They talk over a network, most often a protocol called BACnet. On the controller level it's often a twisted-pair cable called MS/TP, daisy-chained from controller to controller and terminated at the ends. Up top it runs over regular IP networking. You'll also run into Modbus, especially on chillers and drives.",
    ] },
    { title: "Trends, alarms and overrides", paragraphs: [
      "Three last words you'll hear every day. A trend is a recorded history of a point, like a graph of the temperature all week. An alarm is the system raising its hand. And an override is a person forcing a point by hand. On the equipment itself, that's the hand-off-auto switch.",
    ] },
    { title: "How a controls system gets installed", paragraphs: [
      "So how does all this get into a building? It starts on paper. The engineer writes the sequence of operations and lists every point the system needs. The controls contractor answers with submittals: shop drawings, wiring diagrams and product data, reviewed before anything is installed. Sensor locations get walked and marked up with the mechanical contractor first.",
      "Then the rough-in. Panels go on the wall, sized and rated for the room they're in. Sensors go in: temperature wells in the out at the far end of the system. Low-voltage wire gets pulled, often in conduit. Power comes from a dedicated one-twenty volt circuit down to twenty-four volt transformers in the controls panels. The network trunk gets run from controller to controller and terminated at each end.",
      "Every wire lands on a terminal, and the as-built drawings get marked as you go.",
    ] },
    { title: "Programming", paragraphs: [
      "Then the part that makes it a controls job: programming. The sequence of operations becomes logic in the controllers, every point gets a proper name, and the graphics get built with live values.",
    ] },
    { title: "Point-to-point checkout", paragraphs: [
      "And then the most important step of all: point-to-point checkout. A tech goes to every single point and proves it. Does this sensor read the real temperature? When I command this valve open, does it actually open? Is this wire landed on the right terminal? Point by point, until every one checks out.",
    ] },
    { title: "Functional testing and commissioning", paragraphs: [
      "After that, functional testing: running the whole system through its modes and proving the sequence does what the engineer wrote. The controls tech works with the TAB contractor, the people who balance the air and water, and with a commissioning agent who checks it all independently. Then the owner's staff get trained, and the final drawings and passwords get handed over.",
      "One note: who's allowed to do the low-voltage wiring depends on your state and even your city. Some places need nothing, some need a full electrical license.",
    ] },
    { title: "How a chiller plant runs on controls", paragraphs: [
      "Now let's turn it on. Four loops do most of the work in a chiller plant. The chiller holds its own leaving water temperature. The BAS sends the setpoint, and the chiller's own panel loads and unloads the compressor to hit it. The pumps speed up or slow down to hold the pressure difference out at the far end of the loop. Valves open, pressure drops, the pump speeds up.",
      "A bypass valve keeps enough water moving through the chillers when the building barely needs any. And the cooling tower fans hold the condenser water temperature, without making it so cold the chiller can't run right. That minimum comes from the chiller maker, not a rule of thumb.",
      "The good plants don't use fixed setpoints. They reset them with the load: a little warmer chilled water, a little less pump pressure, whenever the building allows.",
    ] },
    { title: "Adding a chiller", paragraphs: [
      "When the load climbs, the plant adds a chiller. And starting one is a sequence, not a switch: pump on, prove flow, open the valve slowly, then start the chiller. Which one goes first? Usually the one with the fewest run hours. The chiller also protects itself: high pressure, low temperature, loss of water flow. Most of those trips lock it out until someone resets it at the panel.",
    ] },
    { title: "A chiller trips in a data center", paragraphs: [
      "Remember that red tile from the start? Here's what happened. In a data center, everything is built to never stop. There's a spare chiller ready, controllers often run in pairs, and the critical signals are hardwired, not left to the network. A chiller trips. The plant doesn't wait. It calls the next chiller right away, moves the tripped one to the back of the line, and starts the new one with the same careful sequence.",
      "If the power drops instead, a chiller can take ten to fifteen minutes to restart, so the fans and pumps ride on battery backup, and many sites keep a tank of chilled water to cover the gap.",
    ] },
    { title: "HVAC tech vs controls tech", paragraphs: [
      "So what's the difference between an HVAC technician and a controls technician? An HVAC service tech keeps the equipment itself running: refrigeration, airflow, electrical, combustion. They install, test, repair and replace parts, and they carry gauges, recovery machines, torches and meters. Anyone who handles refrigerant needs EPA six oh eight certification.",
      "A controls tech makes the system think. They wire and start up controllers, calibrate sensors, tune control loops, check out every point, and work alongside the balancer and the commissioning agent. Their main tool is a laptop, plus a multimeter and software that can find and read every device on the network.",
      "The skills overlap more than people think. Both work on low-voltage wiring, sensors and thermostats. And a controls tech has to know HVAC, because you can't tune a valve loop if you don't know what the coil is doing. On top of that, controls adds networking and logic: IP addresses, switches, and reading or writing sequences.",
      "A lot of controls techs start out in HVAC service. Training comes from the controls manufacturers, union programs, and on the job. One more thing: the government's job data doesn't even track controls techs separately. They're counted inside HVAC technicians, so if you're an HVAC tech already, you're closer than you think.",
    ] },
    { title: "Controls problems you'll find in the field", paragraphs: [
      "Here's what controls problems usually look like. A switch left in hand, so the system can't control that pump anymore. A loop hunting back and forth all day, usually bad tuning or two loops fighting. Low delta-T, water coming back barely warmer than it left. And sensors that lie: out of calibration or in the wrong spot. Before you chase a control problem, make sure the sensor is telling the truth.",
      "Sensors measure, controllers decide, actuators move, and a controls tech makes sure every piece does what the sequence says.",
    ] },
  ],
  "capacitors-fail": [
    { title: "It hums but won't start", paragraphs: [
      "So it's the first hot day of the year. The thermostat calls for cooling, and out at the outdoor unit you hear the contactor pull in. Clunk. And then... a hum. A low, angry hum. The fan's not turning. Nothing's moving. A few seconds later it goes quiet. Then a while after that, it tries again. Same hum. And one of the first things a good tech checks is this. A little metal can, right next to the contactor. The capacitor. And here's the thing.",
      "That can looks exactly the same on the day it's good and the day it's bad. Often it wears out from the inside, slowly, where you can't see it. So today we're cutting one open. Why the motor can't start without it, what it's made of, how it wears itself out a little at a time, and how to prove it's bad with a meter, safely.",
    ] },
    { title: "Why the motor needs it", paragraphs: [
      "Let's start with why that motor needs a capacitor at all. The compressor and the fan both run on single-phase power. And one winding on single-phase power doesn't make a field that turns. It just pulses, back and forth. No direction, so the motor just sits there and hums. So these motors get a second winding, the start winding. And the capacitor sits in series with it.",
      "What the capacitor does is shift the timing of the current in that winding, so it's out of step with the main winding. About a quarter of a cycle apart. Now the two windings take turns. And when they take turns, the field actually rotates. And the rotor follows it around. That's what starts the motor, and what keeps it running. This kind of motor is called a PSC, permanent split capacitor. And permanent is the key word.",
      "The capacitor stays in the circuit the whole time the motor runs, not just at start-up. So it's not a little battery that gives the motor a kick. It's shaping that current the whole time. So what's inside that can that can do all that?",
    ] },
    { title: "One can, two capacitors", paragraphs: [
      "First, look at the top. Most outdoor units use a dual capacitor. That's two capacitors in one can, with three terminals. C is common. It's shared by both sides. And just so you know, C doesn't stand for compressor. People wire it wrong because of that. Herm goes to the compressor. That's the big side, the bigger number on the label. And FAN goes to the condenser fan motor. That's the small side. So a label might say forty-five plus five.",
      "Forty-five microfarads for the compressor, five for the fan. That's an example, yours might be different. And you might run into one more part here, a start capacitor, usually as part of a hard-start kit. That's a different animal. A start capacitor is high microfarad, it's only in the circuit while the compressor starts, and a relay switches it back out. Today's part is the run capacitor. The one that's in there the whole time. So let's open it up.",
    ] },
    { title: "Inside the can", paragraphs: [
      "Here it is cut in half. An aluminum can, a cover with the terminals on top, and two wound sections inside. One for HERM, one for FAN. And all around them, oil. The can's filled with it. It surrounds the windings, it doesn't soak into them. It keeps air and moisture out. Now let's unroll one of those sections. This is blown up way, way bigger than real, by the way. The real film is incredibly thin. It's a plastic film. Polypropylene.",
      "And on top of it, a coating of metal so thin it's put on as a vapor. There are two of these films wound together. The metal coatings are the two plates of the capacitor, and the plastic between them is what keeps them apart. That's called the dielectric. See this strip along the edge with no metal? Each film has one, on opposite sides. So each metal layer only reaches one end of the roll, where it's sprayed with metal to make the connection.",
      "And up here, under the cover, there's one more part. A pressure interrupter. Think of it like a fuse, but one that works on pressure. Hang on to that, because it matters in a minute. So, metal on plastic, rolled up in oil. How does that wear out?",
    ] },
    { title: "How it wears itself out", paragraphs: [
      "Somewhere in that film there's a weak spot. A tiny flaw, or a voltage spike hits it. And the plastic breaks down right there. Here's the clever part. The arc burns away the thin metal around that spot and isolates it, in microseconds. The capacitor heals itself and keeps working. But every time it heals, a little bit of the metal plate is gone. And less plate means less capacitance. Fewer microfarads. Over years, that happens again and again.",
      "So the capacitor gets weaker, slowly, and it still looks perfect from the outside. So what speeds it up? The manufacturers say wear-out is mainly set by two things. How hot it runs, and how much voltage it sees, compared to what it's rated for. That's why you never put in a capacitor with a lower voltage rating than the one specified. Same or higher is fine. And at the very end of its life, gas builds up inside the can.",
      "The cover pushes up into a dome. And when the cover lifts, that pressure interrupter pulls the connection apart. Now it's open. No current goes through it at all. That's the bulged top you've probably seen. It's the capacitor taking itself out of the circuit on purpose. Not every failure goes that way, though. Early in life, a flaw can make one short out instead. But most worn-out ones fail open. So whether it's weak, open, or shorted, how do you actually know?",
    ] },
    { title: "How to test it, safely", paragraphs: [
      "Do it in this order, every time. Power off at the disconnect, then check with your meter that it's really off. Next, and this is the one people skip. A capacitor can hold a charge after the power's gone. So discharge it, across the terminals, through a resistor or a discharge tool, the way your meter or the equipment maker tells you to. Then take the wires off. Note where each one goes first. And if it's bulging or leaking, you're done. Replace it.",
      "Don't ever put power on a damaged capacitor. They can rupture, and the oil inside can burn. Now set your meter to capacitance. Microfarads. Put the leads on C and HERM. Look at the label. Our example says forty-five, plus or minus six percent. So anything from about forty-two point three to forty-seven point seven is good. Our reading? Thirty-eight point two. That's below the band. That side's weak. Replace it. Then C and FAN.",
      "Five, plus or minus six percent, so about four point seven to five point three. We read four point nine. That side's fine. Check each side on its own. And use the tolerance printed on that capacitor. It's not the same for every brand. If the meter shows OL, or nothing at all, on a capacitor that should read in range, it's open. When you replace it, match the microfarads on the label, and use the same voltage rating or higher.",
    ] },
    { title: "Back to the hum", paragraphs: [
      "So, back to our outdoor unit. The HERM side had worn down too far. No shifted current, no turning field. The compressor just hummed, and its protector shut it off. Then it tried again. If it's the FAN side that goes, it's the fan that sits there and doesn't start. And one honest note. A hum with no start points at the capacitor first, not every time. The compressor or other parts can do it too. That's why you measure it instead of guessing.",
      "So here's the whole story. Metal-coated plastic, rolled up in oil. Every flaw it survives costs it a little metal. Heat and voltage speed that up. And one day it's too weak, or it opens on purpose. And now you know how to see that, with a meter, before you ever touch the compressor.",
    ] },
  ],
  "case-file-cracked-heat-exchanger": [
    { title: "Everybody has the same headache", paragraphs: [
      "So picture this. It's January, and every single morning, this whole family wakes up with the same headache. Mom, dad, both kids. Nobody's running a fever. And by lunchtime, out at school and at work, they're all fine. Then they come home, and it starts right back up. Meanwhile, down in the basement, the furnace is running great. Warm air out of every register, no weird noises, no error codes. So what's making these people sick? Here's the thing.",
      "It's coming out of those registers, riding in the warm air. And you can't see it, you can't smell it, you can't taste it. This is case file number one, the cracked heat exchanger. And stick with me to the end, because that's where the real house is. The real reading at the front door, and the second thing the investigators found that nobody was looking for.",
    ] },
    { title: "The pattern, and the rule", paragraphs: [
      "Now look at that pattern for a second. It feels like the flu, but there's no fever. It hits everybody at once. And it's worse at home and better when they leave. Furnace manufacturers and federal safety agencies warn about that exact pattern, because that's what carbon monoxide poisoning can look like. CO has no color and no smell. The Consumer Product Safety Commission puts it like this: below about seventy parts per million, most people won't feel it, though some heart patients can.",
      "Get above seventy and you start seeing headaches, fatigue and nausea. And if it sits above one fifty to two hundred, people get confused, pass out, and they can die. How bad it gets depends on how much you're breathing, and for how long. So real quick, before we go any further. If you ever feel like this at home, or your CO alarm goes off, don't go hunting for the cause.",
      "Get everybody outside into fresh air, and then call 911 or your gas company's emergency line from out there. And don't go back in until the responders tell you it's safe. And that's exactly what this family did, the night the alarm outside the kids' rooms finally went off. Now, I'll be straight with you. This family is made up.",
      "But everything you're about to see happen inside that furnace, and the real case at the end, comes right out of investigation reports and manufacturer manuals.",
    ] },
    { title: "But it was working fine", paragraphs: [
      "Next morning, a technician shows up. And the first thing everybody says is, but it was working fine. And they're right, it was. That's exactly what makes this one so dangerous. So let's open it up. Down here, the burners fire right into the heat exchanger. The flame and all those hot combustion gases go inside these tubes. The inducer pulls those gases through every pass, and shoves them up the vent and outside.",
      "Then the blower pushes your house air across the outside of those same tubes. That air grabs the heat and carries it up the ducts to every room. So you've got two streams sharing one box. Combustion gases on the inside, the air your family breathes on the outside, and the only thing keeping them apart is a thin wall of metal. So what happens when that metal opens up?",
    ] },
    { title: "How steel cracks", paragraphs: [
      "And how does steel even crack in the first place? Well, every time this furnace lights, the heat exchanger heats up and grows a little. Every time it shuts off, it cools down and shrinks back. That happens every cycle, all winter long, year after year. And Lennox says it pretty plainly: after years of that, the metal can weaken and eventually crack. Anything that makes it run hotter makes it worse.",
      "A clogged filter, a blower that can't move enough air, and that metal overheats, and it can warp or split. Now here's the sneaky part. Some cracks barely show at all when the furnace is cold. They only open up once the metal's hot. So you can stare right at a cold heat exchanger and see nothing. And in a minute, I'm going to show you the one reading that gives it away anyway.",
    ] },
    { title: "Which way does it leak?", paragraphs: [
      "Okay, so you'd think: crack's open, blower comes on, poison pours out into the air. But that's usually not how it works, and this is the part almost everybody gets backwards. When the blower runs, it pressurizes the air side. The pressure around the outside of those tubes is higher, so air actually tends to get shoved in through the crack, right into the fire side. That blast of air can knock the flame around and cut down the air it needs to burn clean.",
      "The burn goes incomplete, and incomplete combustion is exactly how carbon monoxide gets made. Then the blower shuts off, and now nothing's pushing back. If the vent isn't drafting, flue gas can leak the other way, out through the crack and into the house-air side. And the next time that blower kicks on, the furnace's own ductwork carries it through the house, right up into the bedrooms. Oh, and a crack isn't the only way in.",
      "A vent pipe that's come apart at a joint can leak combustion products straight into the house, too. Remember that one. It comes back at the end.",
    ] },
    { title: "Why didn't it shut off?", paragraphs: [
      "But hang on. Furnaces have safety switches. So why didn't one of them shut it down? When Technical Safety BC investigated failed heat exchangers, they found the flame rollout switch and the pressure switch just couldn't control the carbon monoxide hazard. The furnace kept right on making heat. And in another case, somebody had jumpered out a safety switch so the furnace would quit tripping. So it kept running, and the CO came into the house. Never, ever bypass a safety.",
      "So in a house like this, the warning has to come from somewhere else. Your CO alarm. Put one on every level of your home and outside every sleeping area. Interconnected is best, so when one goes off, they all go off. And look for one that meets the UL twenty thirty-four standard. Now, how does a tech actually catch this crack? Watch the screen.",
    ] },
    { title: "The investigation", paragraphs: [
      "Quick note first: this part is for trained techs with the right instrument. It's not something to try at home. First, you switch the combustion analyzer on outside, in fresh air, so it zeroes itself. Zero CO, oxygen at twenty point nine percent. Then the probe goes in the flue, ahead of any opening where room air could sneak in and water down the sample. Fire the furnace, give it a few minutes, and let the readings settle down.",
      "Now, watch the screen right when the blower starts. On a sealed heat exchanger, the oxygen and the CO stay pretty steady. But here? The oxygen jumps. Air's getting into the flue gas from somewhere it shouldn't, and the CO starts climbing. Now, that's a clue, not proof. A leaky return duct pulling on the furnace room can move those numbers too. So the tech goes looking, and there it is, right on the bend of the tube. A crack.",
      "A crack you can see, plus CO climbing when the blower starts. That's a dangerous heat exchanger. That furnace gets red-tagged and taken out of service. One more thing for the techs. The limit for CO in the flue isn't one universal number, it's in the manual for that furnace. On one Lennox model, the service literature says it shouldn't go over a hundred parts per million. Use the manual for the furnace in front of you.",
    ] },
    { title: "The real case", paragraphs: [
      "Alright. Our family was made up. This next part is not. February, 2017, in British Columbia. A gas furnace in the basement of a two-storey home. A gas company technician shows up and reads five hundred parts per million of carbon monoxide, at the front door. They air the house out, all the way down to zero. Then the technician goes down to the furnace, cycles it on, and the reading at the vent jumps right back to five hundred.",
      "The furnace gets red-tagged, and one person goes to the hospital. So what did they find? A hole in the heat exchanger. And remember that vent joint? The vent pipe had come loose from its fitting at the wall. Two separate failures, in one house. So, here's the case file, closed. Get your furnace inspected every year, heat exchanger, burners, vent, all of it. Put CO alarms on every level, outside the bedrooms.",
      "And if one ever goes off, or your family feels sick at home and better when you're away, don't investigate. Get out, and call for help from outside. Because a furnace can work perfectly, and still be the problem.",
    ] },
  ],
  "central-air-conditioner": [
    { title: "The split system: every part in place", paragraphs: [
      "This is a split air conditioning system, the kind most homes have. Every part is in the place it really goes. Outside is the condensing unit. The unit holds the compressor, the condenser coil, and the fan. Inside, the air handler holds the evaporator coil and the blower, with the supply duct going up into the attic. The two copper lines between them are the line set. They climb the outside wall, cross the attic, and drop down to the evaporator.",
      "The small line carries liquid refrigerant in. The large, insulated line carries cool vapor back out to the compressor. We'll follow the power through the outdoor unit first. Then, follow the refrigerant from the condenser to the evaporator, one part at a time.",
    ] },
    { title: "The contactor: command and power", paragraphs: [
      "Start outside in the control box. When the thermostat calls for cooling, it sends a low voltage signal down a thin pair of wires to the coil of this part, the contactor. The contactor is the switch for the outdoor unit. Line voltage comes in through the conduit and lands on the bottom terminals. The top terminals feed the loads: the outdoor fan motor and the compressor. Inside, the coil sits around an iron core.",
      "When the signal arrives, the coil becomes a magnet and pulls the armature in. The moving contacts close onto the stationary contacts, and power flows to the loads. When the thermostat is satisfied, the signal stops. The magnet lets go, springs pull the contacts open, and the outdoor unit shuts off.",
    ] },
    { title: "The dual run capacitor and the condenser fan", paragraphs: [
      "Right next to the contactor, held in a strap, is the run capacitor. The fan motor and the compressor both run on single-phase power, and a single winding on its own can't start a motor turning. The capacitor feeds each motor's second winding a shifted supply, so the two windings make a rotating field and the motor turns. This one is a dual capacitor, two capacitors in one can. C is common.",
      "HERM goes to the compressor's start terminal, and FAN goes to the fan motor. When the contactor closes, the compressor starts, and the fan motor turns the blade. The fan pulls outside air in through the condenser coil and pushes it up and out the top, carrying the heat away.",
    ] },
    { title: "From the condenser to the filter drier", paragraphs: [
      "Now follow the refrigerant. The compressor pumps hot, high-pressure vapor into the condenser coil. The fan's air carries the heat away, and the vapor condenses into a warm liquid. That liquid leaves the unit through the liquid service valve, and the first part it meets is the filter drier. The drier is a sealed steel shell with copper connections, and the arrow on the shell shows the flow direction, so a drier only goes in one way.",
      "Inside, a solid desiccant core soaks up moisture and acid, and a filter pad at the outlet catches fine dirt, so none of it reaches the valves downstream.",
    ] },
    { title: "The sight glass and moisture indicator", paragraphs: [
      "Right after the drier is the sight glass, a small window into the liquid line. With a solid column of liquid flowing past, the glass looks clear. Bubbles would mean the refrigerant isn't all liquid at this point, so something upstream needs a look before anyone adds refrigerant. The spot in the middle is a moisture indicator. The indicator changes color when there's too much water in the system.",
    ] },
    { title: "Through the attic to the liquid line solenoid valve", paragraphs: [
      "From here, the liquid line climbs the outside wall, crosses the attic over the ceiling joists, and drops down beside the air handler. Some systems, like this one, add a liquid-line solenoid valve just before the evaporator. This is a shut-off valve worked by an electric coil. With the system off, the coil is de-energized. A spring holds the plunger down on the seat, and the liquid waits behind it.",
      "When the system calls for cooling, the coil is energized, the magnetic pull lifts the plunger off the seat, and liquid flows on to the expansion valve.",
    ] },
    { title: "The TXV: how it meters by superheat", paragraphs: [
      "This brass valve meters liquid refrigerant into the evaporator, and it does that by watching superheat. Its sensing bulb is mounted on the pipe at the evaporator outlet, and a capillary tube connects that bulb to the top of the valve. Inside, bulb pressure pushes down on the diaphragm in the opening direction. Evaporator pressure and a spring push back, closing it. When superheat rises, the opening force wins, and the pin moves away from the seat, so more refrigerant flows.",
      "When superheat falls, it closes down again. That gap between the pin and the seat is where the pressure drops. Liquid comes in, and it leaves as a lower pressure mix of liquid and vapor.",
    ] },
    { title: "The evaporator, the suction line and the full loop", paragraphs: [
      "After the expansion valve, the cold mix of liquid and vapor spreads through the distributor into the evaporator coil. The blower pushes warm house air across the coil. The refrigerant boils as it soaks up that heat, and the cooled air goes up the supply duct into the house. The vapor leaves the coil through the large suction line, past the sensing bulb, up through the attic, down the outside wall, and back to the compressor, where the cycle starts again.",
      "So, the contactor switches the power, the capacitor helps the motors run, the drier protects the system, the sight glass lets you check it, and the expansion valve meters the refrigerant into the evaporator. That's a split system, one part at a time.",
    ] },
  ],
  "chiller-plant-room": [
    { title: "The whole plant in one minute", paragraphs: [
      "This is a chiller plant. Everything in this room has one job: take heat out of a building and get rid of it outside. Water carries the heat down here. A refrigerant inside these chillers lifts it to a higher temperature. And a second water loop carries it up to the roof, where a cooling tower lets it go into the air. Three loops, one direction, and almost every machine in this room belongs to one of them. Start with a map.",
      "In this plant, the insulated pipes with the blue bands carry chilled water. That loop runs between this room and the air handlers all over the building. The green pipes carry condenser water. That loop runs between this room and the cooling tower on the roof. Those colours are this building's choice, not a law, so on a real job you read the label and the arrow on the pipe. The third loop is the refrigerant, and it never leaves the chiller.",
      "It lives inside these two big shells and the compressor on top. Heat moves from the building water, into the refrigerant, into the tower water. Each hand-off happens inside a shell where the two fluids never touch. They only share a metal tube wall.",
    ] },
    { title: "The chilled water loop", paragraphs: [
      "Follow the chilled water first. In this example it comes back from the building at about fifty-four degrees, down this riser and into the pump header. These are the chilled-water pumps, each a centrifugal pump on its own concrete base. Many plants keep a spare, so another pump can take over when one is down. The pumps push the water into the evaporator.",
      "On this chiller it comes in at the lower connection and leaves at the upper one; on a real machine, follow the nameplate. Every connection has the same kit. A flexible connector keeps the chiller's vibration out of the piping. A shut-off valve lets the crew close off the chiller for service. And a gauge and a thermometer read the water going in and coming out.",
      "The water leaves the chiller about ten degrees colder, at around forty-four, goes up the supply riser, and runs through the coils of every air handler in the building. The air blowing across those cold coils is what actually cools the rooms. Then it comes back down here, warm again, and does it all over.",
    ] },
    { title: "Expansion tank and air separator", paragraphs: [
      "Two more things live on this loop, right by the pumps. This tank is an expansion tank. Water grows a little when it warms up, and in a closed loop it has nowhere to go, so the tank gives it room. And this is an air separator. It catches air bubbles riding around the loop and vents them out the top, because air in a water loop makes noise, blocks coils and rusts the steel.",
    ] },
    { title: "Inside the chiller", paragraphs: [
      "Now the chiller itself. It's really three machines bolted together. The shell in front is the evaporator. The shell behind it is the condenser. And the machine on top is the compressor. Inside the evaporator, the chilled water runs through a big bundle of straight tubes. Around those tubes, liquid refrigerant is boiling at low pressure, which lets it boil colder than the water. Boiling soaks up heat, and that's where the building's heat goes into the refrigerant.",
      "The vapour rises out of the top of the shell, up this elbow, and into the compressor. This is a centrifugal compressor. Inlet guide vanes meter the gas in. A spinning impeller flings it outward, and then a diffuser and a scroll-shaped volute slow it back down. Slowing the gas down is what turns its speed into pressure. This machine has two impellers in a row. Many have just one. Squeezing the gas also heats it, so it drops into the condenser hot.",
      "In the condenser it's the same trick backwards. Tower water runs through the tubes, the hot gas condenses on the outside, and its heat goes into that water. In this example the refrigerant condenses at about ninety-seven degrees. The liquid drains out of the bottom, through a metering device that drops its pressure, and a little of it flashes to gas on the way. That cold mix goes back into the evaporator, and the circle starts again.",
    ] },
    { title: "Condenser water and the cooling tower", paragraphs: [
      "Now the green loop. The condenser-water pumps send water into the condenser. In a common design it goes in around eighty-five degrees and comes out around ninety-five. From there it goes up to the roof. This is the cooling tower. The warm water is spread over plastic fill, and this fan pulls air up through it. A small part of the water evaporates, and evaporating is what cools the rest. The cooled water collects in the basin and runs back down to the pumps.",
      "Here's a number worth knowing. The tower doesn't only get rid of the building's heat. It also gets rid of the heat the compressor added. In the classic rating, that's about a quarter more than the cooling the building gets. And a tower can only cool the water toward the wet-bulb temperature of the outside air. It never gets below it. So on a humid day the water coming back is warmer, and the whole plant works harder.",
    ] },
    { title: "How the plant follows the load", paragraphs: [
      "A building only needs full cooling on the hottest days. Most of the year this plant runs well below its maximum. So it's built to follow the load. The chiller watches the temperature of the water it sends out, and it loads or unloads to hold that setpoint. To make less cooling, this one closes the vanes at the compressor inlet, and on many chillers a drive slows the impeller as well. When one chiller can't keep up, the controls start the second.",
      "Plants usually have two or more for exactly that reason, and it also means one can be serviced while the other keeps the building cool. The pumps follow too. Many plants put variable-speed drives on their pumps, so they only move as much water as the building needs.",
    ] },
    { title: "Reading the room: the two approaches", paragraphs: [
      "Here's how a technician reads this room on a walk-through. Two numbers tell you most of what you need: the approaches. Start with the evaporator. The panel shows the temperature the refrigerant is boiling at. Compare it with the water leaving the evaporator. In this example the water leaves at forty-four and the refrigerant boils at forty-two. That gap is the evaporator approach. On a newer chiller near full load, it's often only a degree or two. Now the condenser.",
      "Compare the temperature the refrigerant condenses at with the water leaving the condenser. That gap is the condenser approach, and it's often just a couple of degrees too. Small gaps mean heat is moving easily through clean tubes. Write them down every visit. When an approach creeps up over weeks, something is getting in the way of the heat.",
    ] },
    { title: "Gauges and thermometers", paragraphs: [
      "Then the water side. A gauge before and after each pump shows how much push the pump adds, and you can use that to estimate the flow on the pump's curve. And the thermometers give you the temperature change across each shell. At full load, if water goes in at fifty-four and comes out at forty-four, that's the ten-degree drop this example plant was designed around. If it's only four, the load is light, or too much water is going through.",
      "Same flow, same load, the numbers should look the same every week. Your log is the baseline.",
    ] },
    { title: "What the numbers are telling you", paragraphs: [
      "Most plant problems show up in those numbers first. Condenser approach climbing? Look for dirty tubes, or air that has got into the machine. Scale and sludge inside the tubes act like insulation, so the compressor has to push harder and uses more power to do it. The fix is to take the waterbox cover off and run a brush through each tube.",
      "That's what this long, clear space at the end of the chiller is for: it's about the length of the machine, so a tube can be cleaned or pulled straight out. On low-pressure chillers like this one, part of the machine runs below atmospheric pressure, so a leak lets air in. This box is the purge unit, and it pulls that air back out. Higher-pressure chillers don't need one. Condenser water coming back too warm?",
      "Look up at the tower: a fan that's off, fill that's clogged, or simply a hot, humid afternoon. Chilled water coming back colder than it should? Then the chillers can't load up fully, and the plant runs extra pumps and extra chillers to make up for it. Engineers call that low delta T. Three-way valves, dirty coils and setpoints that are off are the usual causes.",
      "And on a centrifugal, if it's pushing against too much pressure with too little gas, the gas can briefly rush backwards through the impeller. That's surge. It's loud, and it can damage the compressor if it keeps happening.",
    ] },
    { title: "Refrigerant safety", paragraphs: [
      "One last thing to look at on every round: the wall by the door. That box is a refrigerant detector. If it senses a leak, it sounds an alarm and turns on fans that pull the room's air outside. Chiller refrigerant vapour is heavier than air. A big leak can pool in low spots and push out the oxygen, so you never walk into an alarming plant room. You wait for it to clear.",
      "And that pipe running up from the top of the chiller is for its relief device. If the pressure inside ever got too high, the refrigerant goes outside through that pipe, not into this room.",
    ] },
    { title: "Recap", paragraphs: [
      "So that's the plant. Building water brings the heat down here. The refrigerant lifts it. Tower water carries it out. Every pipe, valve and gauge in this room keeps those three loops moving, and tells you how they're doing. If you want to see the compressor on top of this chiller taken apart, wheel by wheel, that lesson is next.",
    ] },
  ],
  "commercial-boiler": [
    { title: "What a commercial boiler does", paragraphs: [
      "When a big building needs heat, the hot water usually comes from a boiler room like this one. Let's open up a commercial boiler, follow the fire and the water, and see why some boilers are built to condense, and others must never do it.",
    ] },
    { title: "Firetube, watertube and cast iron", paragraphs: [
      "A commercial hot-water boiler has one job. It burns gas, and moves that heat into water. Pumps then carry the hot water out to coils and heat exchangers all through the building. There are a few ways to build one. Some are made of cast-iron sections. In a watertube boiler, the water flows through the tubes and the fire stays outside them. The one we'll open is a firetube boiler, where it's the other way around.",
    ] },
    { title: "The burner and excess air", paragraphs: [
      "A firetube boiler is a big steel shell full of water. Running through that water is one large tube called the furnace, and many smaller fire tubes. At the front is the burner. In this one, a fan pushes in all the air the fire needs, and the gas joins that air at the burner.",
      "Burning needs fuel and air in the right ratio. In practice, a little more air is supplied than the exact amount, so the gas burns completely. That extra is called excess air. Too little air leaves unburned fuel and carbon monoxide. Too much carries extra heat up the stack.",
    ] },
    { title: "Through the furnace and fire tubes", paragraphs: [
      "The flame burns inside the furnace. The hot gases then travel back and forth through the fire tubes before they leave through the flue. All along the way, heat passes through the steel walls into the water around them. By the time the gases reach the flue, most of their heat is in the water.",
      "Cooler water comes back from the building, picks up that heat, and leaves as hot supply water.",
    ] },
    { title: "The gas train", paragraphs: [
      "Because it burns gas right beside a vessel of hot water, a boiler is surrounded by safety devices. The gas comes in through the gas train. Two automatic safety shutoff valves sit in series, and open together. A switch on the second valve proves it's closed before the burner is allowed to start.",
      "Low and high gas pressure switches stop the burner if the gas pressure is wrong.",
    ] },
    { title: "Purge, ignition and flame proving", paragraphs: [
      "Every start follows the same sequence. First, the fan purges the furnace with air. An air switch must prove the fan is moving air before any gas valve can open. Then comes ignition, and a flame detector proves there's a flame. If the flame is ever lost, the gas valves close.",
    ] },
    { title: "Water-side safety", paragraphs: [
      "On the water side, a low-water cutoff shuts the burner off if the water drops too low. A high-limit control stops it if the water gets too hot. And a relief valve on the outlet opens if the pressure climbs above its setting. Water flow also has to be proven whenever the burner fires.",
    ] },
    { title: "The dew point", paragraphs: [
      "Now the big question: condensing or non-condensing. When natural gas burns, one of the products is water vapor. If the flue gas cools far enough, that vapor condenses into liquid water, like dew on a cold glass. For natural gas, the line is roughly a hundred and thirty degrees. When the return water cooling the boiler is colder than about that, the flue gas starts to condense. The exact point depends on the excess air.",
      "Condensing gives back the heat that made that vapor. That's about a thousand BTUs for every pound of water that condenses, with no extra fuel.",
    ] },
    { title: "Keeping a non-condensing boiler warm", paragraphs: [
      "But in a boiler that isn't built for it, that condensate is a problem. It's acidic, and it attacks the steel. So a non-condensing boiler is kept warm. The controls mix hot supply water into the return, so the water entering the boiler stays above the maker's minimum.",
      "That also protects it from thermal shock. A rush of cold water into a hot vessel stresses the metal, and over many cycles, the metal fatigues.",
    ] },
    { title: "How a condensing boiler works", paragraphs: [
      "A condensing boiler is built the other way. Its heat exchanger is made of materials meant to stay wet, like stainless steel. Its burner is usually a premix burner. Air and gas are mixed before the burner surface, and the firing rate turns down and up with the load.",
      "Droplets form on the coolest surfaces, where the return water enters, and run down to a drain at the bottom. A trap lets the water out, but keeps the flue gas in. Because the condensate is acidic, it passes through a neutralizer on its way to the drain, where the code requires it.",
      "And its flue gas leaves so cool and wet that it needs a sealed vent, rated for positive pressure and condensate.",
    ] },
    { title: "Efficiency and return water", paragraphs: [
      "How much does it matter? A non-condensing boiler typically runs around eighty to eighty-five percent efficient. A condensing boiler can reach the mid-nineties, but only when its return water is cold. If the return water comes back hot, it stops condensing, and loses most of that advantage. So condensing boilers are paired with low return temperatures.",
      "Outdoor reset helps. It lowers the supply temperature in mild weather, and raises it as it gets colder outside.",
    ] },
    { title: "Primary-secondary piping", paragraphs: [
      "Finally, how the boiler connects to the building. A common arrangement is primary-secondary piping. The boiler has its own loop, with its own boiler pump. The building has a separate loop, with its own system pump. The two loops share one short common pipe. That keeps the two flows independent, and gives the boiler steady flow whenever it fires.",
      "An expansion tank gives the water room to grow as it heats. And an air separator on the supply pulls air out of the water before it reaches the building. Larger plants use several boilers. A controller lights the first, and brings on the next only as the load grows.",
    ] },
    { title: "What technicians check", paragraphs: [
      "For a technician, a few checks matter most. Combustion is checked with a flue-gas analyzer, and the excess air is tuned. The safety devices are tested on a schedule. And on a condensing boiler, the trap and the neutralizer are kept clean, so the condensate keeps flowing.",
    ] },
    { title: "Recap", paragraphs: [
      "So a commercial boiler burns gas in a furnace, sends the hot gases through tubes surrounded by water, and is guarded by safety controls at every step. A non-condensing boiler must stay above the dew point. A condensing boiler is built to go below it, and get that hidden heat back, as long as the return water is cold.",
    ] },
  ],
  "commercial-building": [
    { title: "How do you keep a tower at 72 degrees?", paragraphs: [
      "This twenty-story office tower makes heat all day long, from people, lights, computers, and the sun. So how do you keep every room at about seventy-two degrees?",
    ] },
    { title: "The whole system on one simple floor", paragraphs: [
      "Before we build it, here's the whole idea on one simple floor. Heat starts in the room. An air handler pulls the warm air back, and blows it across a cold coil. Ducts and a VAV box send the cool air back into the room. That coil is cold because a chiller sends it chilled water.",
      "The chiller hands the heat to a second loop of water, and a cooling tower on the roof throws it into the sky. In winter, a boiler sends hot water instead. That's the whole system. A tower does the same thing, twenty floors high.",
      "So in this lesson, we'll build one from the ground up, one piece at a time: the chillers, the cooling towers, the pumps and pipes, the air handlers and ducts, the VAV boxes, the boilers, and the controls that run it all. Let's build it.",
    ] },
    { title: "Building the tower", paragraphs: [
      "We start with a hole. The basement will hold the central plant: the big machines that make the cold water and the hot water. Then the core: a concrete tube right up the middle of the tower, with the elevators, the stairs, and something just as important for us: the shafts. Those are vertical highways for pipes and air, top to bottom.",
      "The floors go up around the core, about thirteen feet apart, and then the glass goes on. Each floor gets a hung ceiling, and the space above that ceiling, between it and the slab, is called the plenum. That's where most of the HVAC on each floor lives: the ducts, the VAV boxes, and the flexible runs that feed every vent.",
    ] },
    { title: "The chillers", paragraphs: [
      "Now the machines: down in the basement, two chillers. Heat pours into a tower like this from everywhere: sun through the glass, lights, computers, and people. On a hot afternoon, it needs somewhere around a thousand tons of cooling, so in our building, each chiller is about five hundred tons. A ton of cooling is twelve thousand BTU an hour. The name goes back to ice: it's the heat it takes to melt one ton of ice over a full day.",
      "A chiller makes cold water. Inside, it's the same refrigeration cycle as the air conditioner on a house, just much bigger. Building water flows through the tubes in this lower barrel, the evaporator. Refrigerant boils around those tubes and pulls the heat out of the water. The compressor squeezes that refrigerant vapour, and sends it to the second barrel, the condenser. There, the refrigerant gives up its heat to a second loop of water, and turns back into a liquid.",
      "In the classic setup, the water leaves the chiller at about forty-four degrees, and comes back from the building at about fifty-four. That ten-degree rise is the heat it picked up on its trip through the building. Newer designs often let it come back even warmer, which saves pumping. New chillers in the US also run newer refrigerants, like R twelve thirty-three ZD, with a much lower global-warming impact than the old ones.",
      "And here's the key idea: a chiller doesn't make cold. It moves heat. It takes the heat out of the building's water and hands it to a second loop of water, in the condenser.",
    ] },
    { title: "Cooling towers", paragraphs: [
      "That second loop is the condenser water, and it has to dump its heat somewhere. So it rides a pipe all the way up the shaft to the roof, to the cooling towers. It leaves the chiller at about ninety-five degrees. In the tower, that warm water sprays down over plastic fill, while a big fan pulls outside air up through it. A little of the water evaporates, and evaporation carries off a lot of heat.",
      "The water that's left falls into the basin at about eighty-five, and heads back down to the chiller. Two things people get wrong about towers. That white cloud isn't smoke. It's water vapour. And the tower never touches the building's air. It only cools the condenser water. It also has to get rid of more heat than the building makes, because the compressor's own work turns into heat too. Designers usually figure about fifteen thousand BTU an hour for every ton of cooling.",
      "And a tower can never cool the water below the outdoor wet-bulb temperature, so on a hot, muggy day, it has to work a lot harder. All that evaporation costs water: a little under one percent of the flow for every ten degrees of cooling. In our building that's around twenty-five gallons a minute on a hot afternoon, so the tower keeps topping itself up with fresh make-up water.",
    ] },
    { title: "Pumps and risers", paragraphs: [
      "Now we've got cold water in the basement, and people on the twentieth floor. Getting it up there is a job for pumps. Chilled-water pumps push the cold water out to the building, and condenser-water pumps push the other loop up to the towers. Most new pumps run on variable frequency drives, so they slow down when the building needs less.",
      "How much water? Here's the rule every chiller tech knows: tons equals gallons per minute, times the temperature difference, divided by twenty-four. For our thousand tons at a ten-degree rise, that's about twenty-four hundred gallons a minute. The pumps send it up the risers, big insulated pipes in the shaft, with a branch at every floor. A supply riser goes up, and a return riser comes back down.",
      "Why water, and not just giant air ducts? Air is a terrible way to carry heat over long distances. Water holds about thirty-five hundred times more heat than the same volume of air. So big buildings carry the heat with water, and only use air for the last short trip into each room.",
      "But pushing water up a tall building brings a new problem: pressure. A column of water twenty floors tall presses down on the bottom of the pipe with over a hundred PSI, just from its own weight, before the pump adds anything. That's why much taller towers split the water into stacked zones, with heat exchangers between them.",
    ] },
    { title: "The air handler", paragraphs: [
      "Now every floor has cold water, but people need cool air. So on every floor, right next to the core, there's a mechanical room with an air handler. That's a big metal box with a fan in it. In our tower, every floor gets its own.",
      "Air comes in the back: return air from the floor, mixed with some fresh outside air. It goes through filters, then through the cooling coil, where the forty-four degree water is flowing in the tubes. The fan pushes the air out at about fifty-five degrees. Why fifty-five? Because cold coils pull water out of the air. The moisture condenses on the coil and drips into a drain pan. Cooling the air that far keeps the floor dry and comfortable, not just cool.",
    ] },
    { title: "The duct run", paragraphs: [
      "From the fan, a big supply duct climbs into the plenum and runs a loop all the way around the core. Off that loop come branches, and every branch feeds a small box. From the box, flexible ducts run to the diffusers, the square vents you see in the ceiling.",
      "And the air coming back? Most office towers don't even use return ducts. The air goes up through grilles in the ceiling, into the plenum, and drifts back over the ceiling to the mechanical room. The plenum itself is the return.",
    ] },
    { title: "VAV boxes", paragraphs: [
      "But a sunny corner office and a shaded meeting room don't need the same amount of air. That's what those small boxes are for. They're called VAV boxes: variable air volume. The air coming in is always about fifty-five degrees. What changes is how much air gets through. Inside each box there's a damper, an airflow sensor, and a little controller wired to a thermostat in the room it serves. If the room gets warm, the damper opens and more cold air goes in.",
      "When the room cools off, the damper closes down, but never all the way, because the people in there still need fresh air. Our floor has twenty of these boxes, each one running its own zone.",
    ] },
    { title: "Heating: middle vs edges, boilers and reheat", paragraphs: [
      "Now heating. And here's the part most people never think about: the middle of the building, far from the windows, needs cooling all year, even in January, because people, lights, and computers never stop making heat. But the rooms along the glass lose heat to the cold outside. So on a winter morning, this building needs cooling in the middle and heating at the edges, at the same time.",
      "That's the job of the boilers. Down in the basement, next to the chillers, they heat water, and pumps send it up its own pair of risers. On every floor, a hot-water loop runs around the plenum, and it feeds a small coil on each VAV box along the glass. That's called a reheat coil.",
      "So on a winter morning, the middle of the floor gets the same fifty-five degree air it always gets. The boxes along the windows take that same air, warm it up through their coils, and blow it out warm. Cooling and heating, on the same floor, at the same time.",
      "And because those boxes never close all the way, a room that doesn't need much cooling can get too cold, even in July. So in a lot of buildings, the boilers run a little all summer long, just to feed those reheat coils. Most new boilers are condensing boilers. When the water coming back to them is cool enough, below about a hundred and thirty degrees, they pull extra heat out of their own exhaust and run above ninety percent efficient.",
      "That's why a lot of new buildings run cooler heating water than the old hundred-and-eighty-degree systems.",
    ] },
    { title: "Fresh air, exhaust and the stack effect", paragraphs: [
      "People need fresh air, not just cool air, and codes set a minimum. For an office, ASHRAE says about five cubic feet per minute for each person, plus a little more for every square foot of floor. In our tower, outside air comes in through a louvre on the roof and down a shaft, to every air handler. At the same time, exhaust fans pull air out of the restrooms and send it up another shaft and out the roof.",
      "The trick is to bring in a little more air than you exhaust. That keeps the building at a slight positive pressure, so outside air doesn't sneak in through every door and crack. And on a cool day, the air handlers can do something even better. It's called an economizer. When the air outside is cool enough, the dampers open up and pull in mostly outside air, and the chillers get to rest. That's free cooling.",
      "Tall buildings have one more problem: the stack effect. In winter, warm air inside rises like it's in a chimney. It pushes out at the top, and pulls cold air in at the bottom. That's why lobby doors in tall towers are revolving doors or vestibules.",
    ] },
    { title: "The building automation system", paragraphs: [
      "Everything is installed, but none of it knows when to run. Two chillers, two towers, two boilers, twenty air handlers, and hundreds of VAV boxes all need one brain: the building automation system. Every box, every air handler, and every machine in the plant gets its own small controller. They all talk over a network, most often using a standard called BACnet, back to a front-end screen in the engineer's office.",
      "The system doesn't just turn things on and off: on a mild day, it lets the chilled water run a little warmer, slows the pumps, and lowers the fan speed. That matters, because a pump or a fan at half speed uses only about an eighth of the power. It starts the building early on Monday morning, trends every temperature, and calls the engineer when something drifts.",
    ] },
    { title: "Everything running", paragraphs: [
      "Now switch it all on at once. Heat from every desk on twenty floors rides the air to the coils, the water down to the chillers, and the condenser water up to the towers, and out into the sky. Heating, cooling, and ventilation use about half of all the energy in American commercial buildings. That's why every one of these pieces matters.",
      "So the next time you walk into an office tower, remember: there's a whole plant in the basement, a set of towers on the roof, and a few miles of pipe and duct in between, all working so that room stays at seventy-two.",
    ] },
  ],
  "complete-chiller-plant": [
    { title: "Where does a building's heat go?", paragraphs: [
      "On a hot afternoon, a big building is soaking up heat from the sun, the lights, the computers and the people inside it. All of that heat has to go somewhere. Let's follow it, one step at a time, from a room in the building all the way out of the top of the cooling tower. Then we'll see how the whole plant changes as the load changes, what an air-cooled plant does differently, and where the boilers fit in.",
    ] },
    { title: "The plant and its three loops", paragraphs: [
      "Here's the whole plant. Air handlers serve the building. Chilled water pumps and the chiller sit in the mechanical room. Condenser water pumps carry water up to the cooling tower on the roof. There are three loops, and they never mix. Chilled water runs between the chiller and the air handlers. Refrigerant stays inside the chiller. And condenser water runs between the chiller and the tower.",
    ] },
    { title: "Room air to the cooling coil", paragraphs: [
      "Our heat starts in a room. Warm room air is drawn back to the air handling unit as return air. In the mixing box, it meets some outdoor air, brought in for ventilation. The mix passes through the filters, and then through the cooling coil. The filters catch dust before it reaches the coil. As they load with dirt, their resistance rises, and a gauge across them shows when they need changing.",
      "The coil is full of chilled water. Heat flows from the warmer air into the colder water. The coil also dries the air, as water vapor condenses on the cold fins and drips into the drain pan. Cooling the air is the sensible part of the load. Removing the moisture is the latent part, and much of that moisture comes in with the outdoor air.",
      "The drain pan's trap holds a water seal against the fan's suction, so the condensate can drain away. The supply fan sends the cool, dry air back out to the rooms. The heat is now in the chilled water.",
    ] },
    { title: "The chilled water loop", paragraphs: [
      "The chilled water leaves the coil warmer, around fifty-four degrees in a common design, and heads back to the plant. A chilled water pump keeps it moving. Its impeller flings the water outward, and its volute turns that speed into pressure. The water enters the eye of the impeller, pushed in by the pressure the system holds on the suction side.",
      "The water enters the chiller's evaporator, and flows through a bundle of copper tubes. In this barrel, the water makes two passes. It travels the length of the shell through the lower tubes, turns around in the far waterbox, and comes back through the upper tubes.",
    ] },
    { title: "Into the refrigerant", paragraphs: [
      "Around those tubes, refrigerant boils. The evaporator is held at a low pressure, so the refrigerant boils at around forty degrees. The water inside the tubes is warmer than that, so heat flows through the copper wall into the refrigerant. Boiling soaks up a lot of heat, without the refrigerant getting any warmer.",
      "The water leaves at around forty-four degrees, back out to the air handlers. The heat has now moved into the refrigerant, which leaves the evaporator as vapor. The chiller also proves that water is flowing through these tubes. If the flow stops, the water sitting in them could freeze, so the chiller shuts itself down.",
    ] },
    { title: "The compressor and lift", paragraphs: [
      "The compressor draws that vapor away. In a centrifugal chiller, the vapor enters the center of a spinning impeller, and is flung outward at high speed. In the diffuser around it, the gas slows down, and its speed turns into pressure. The work the motor puts in becomes more heat in the refrigerant.",
      "This machine has two stages. The gas leaving the first impeller is led into a second impeller on the same shaft, and its pressure rises again. The shaft runs in oil-lubricated bearings, fed by an oil pump. The pressure difference the compressor has to make is called the lift. More lift takes more energy. Keep that word in mind, because the rest of the plant decides how much lift the chiller needs.",
    ] },
    { title: "The condenser and metering device", paragraphs: [
      "The hot, high-pressure gas goes to the condenser. It wraps around another bundle of tubes, gives its heat to the condenser water inside them, and condenses back into a liquid. The condenser sits on an open loop through the tower, so it fouls more than the evaporator, and its tubes need regular cleaning.",
      "The liquid passes through a metering device that drops its pressure. Part of it flashes into vapor, which cools the rest down to evaporator temperature. Then it boils again, and the cycle repeats. The heat is now in the condenser water. And there's more of it than the building made, about a quarter more, because the compressor's work has been added.",
    ] },
    { title: "Out through the cooling tower", paragraphs: [
      "A condenser water pump carries that water up to the cooling tower. In a typical design, it arrives at about ninety-five degrees. Spray nozzles spread the water across the fill, where it runs down in a thin film. A fan pulls outdoor air up through it, against the falling water.",
      "That's counterflow: the coolest air meets the coolest water, right at the bottom of the fill. A small part of the water evaporates, and evaporation carries the heat away into the air. That's the white plume you see on a cool day. The cooled water, about eighty-five degrees, falls into the basin, and goes back down to the condenser.",
      "And that's the end of our heat's journey: from the room, into the air, into the chilled water, into the refrigerant, into the condenser water, and out into the sky. How cold the tower can make its water depends on the wet-bulb temperature of the outdoor air, which accounts for how dry the air is.",
      "The drop from ninety-five to eighty-five is called the range. The difference between the cold water and the wet-bulb is called the approach. The tower is always losing some water to evaporation, so a make-up valve keeps the basin topped up. And because evaporation leaves the minerals behind, the tower bleeds off a little water on purpose. That's called blowdown.",
      "Drift eliminators at the top catch the tiny droplets carried up by the air, and drain them back down.",
    ] },
    { title: "What sets the lift", paragraphs: [
      "Cooler condenser water means the refrigerant condenses at a lower pressure. That means less lift, and less energy for the compressor. Colder chilled water does the opposite. It needs a lower evaporator pressure, so it raises the lift.",
    ] },
    { title: "How the plant follows the load", paragraphs: [
      "Now, the load is never constant. As the afternoon cools off, the rooms need less cooling. At each air handler, the control valve on the coil closes down, letting less chilled water through. In a variable-flow plant, the chilled water pump slows down on its variable-frequency drive, holding a set pressure difference measured out near the farthest coil.",
      "Slowing a pump saves a lot of power, because the power falls much faster than the speed. A pump always runs where its own curve crosses the system's curve. Throttling a valve to cut the flow wastes energy, because the pump still makes the extra pressure. Changing the pump's speed gives it a whole new curve instead.",
      "The chiller follows the load too. Its inlet guide vanes close, cutting the flow through the compressor, and a drive may slow the motor as far as the lift allows. But there's a limit. With very little flow and a lot of lift, a centrifugal compressor can surge: the gas reverses through the impeller, over and over. The controls watch for it, and correct it or shut the compressor down.",
      "And at the tower, the fans cycle, change speed, or slow down on a drive, to hold the condenser water temperature. Even the air handler's supply fan slows down, holding a set pressure in the supply duct, as the zone boxes close. And in cool weather, the air handlers can take load off the plant. When the outdoor air is cooler than the return air, the outdoor-air dampers open much further, and the economizer cools with outside air, without running the refrigeration.",
    ] },
    { title: "The air-cooled alternative", paragraphs: [
      "Not every plant has a cooling tower. In an air-cooled plant, the chiller sits outdoors, and its condenser is a set of finned coils with fans on top. In the one from our earlier episode, they're microchannel coils, and inside them the refrigerant cools, condenses, and then subcools on its way through.",
      "Everything on the chilled water side stays the same. Only the condenser changes. The heat goes straight from the refrigerant into the outdoor air, with no condenser water, no tower, and no make-up water. But an air-cooled condenser is limited by the dry-bulb temperature, which is higher than the wet-bulb. So the refrigerant condenses warmer, the lift is higher, and at full load an air-cooled chiller uses more power to make the same cooling.",
      "In cold weather, the opposite problem appears. The coil can reject heat too well, so the fans stage off one at a time, and the lead fan slows down, to hold the condenser pressure up. On the other hand, it needs far less equipment, and no water. Neither type wins everywhere. The choice comes from a life-cycle cost analysis for each building.",
    ] },
    { title: "Where the boilers fit", paragraphs: [
      "Finally, the boilers. In winter, the building needs heat instead. A boiler plant burns gas and heats water. The hot water runs in its own separate loop, to heating coils in the air handlers, and often to reheat coils at the zone boxes. Inside a firetube boiler, the burner fires into a furnace, and the hot gases travel back and forth through fire tubes surrounded by water.",
      "Safety devices guard every step: two gas valves in series, an air switch proving the fan is moving air, a flame detector, a low-water cutoff, and a relief valve. The boilers usually have their own primary loop and boiler pumps, joined to the building's heating loop by a short common pipe.",
      "A non-condensing boiler has to be kept warm, above the dew point of its flue gas. A condensing boiler is built to go below it, and get back the heat hidden in that water vapor. Condensing boilers do best with cool return water. That's why heating systems use outdoor reset, lowering the hot water temperature in mild weather.",
      "Many buildings run both plants at once in the shoulder seasons, with some zones cooling and others heating. Winter brings one more job for the air handlers. A freeze stat watches for near-freezing air reaching the coils. If it trips, it stops the fan and closes the outdoor-air damper.",
    ] },
    { title: "Reading the plant", paragraphs: [
      "For a technician, the plant tells its story in numbers. The temperatures in and out of every coil, barrel and tower. The pressures in the evaporator and condenser. The pressure difference across the pumps. A rising condensing pressure, for example, can point to a fouled condenser or a problem at the tower, and that means more lift, and more energy, for the whole plant.",
      "And the small things add up. Dirty filters, fouled coils, plugged drains and loose belts at the air handlers. Scale in the condenser tubes. Fouled fill and clogged strainers at the tower. Each one quietly costs capacity, or energy.",
    ] },
    { title: "Recap", paragraphs: [
      "So that's a chiller plant. Air carries the heat to the coil. Chilled water carries it to the evaporator. Refrigerant carries it through the compressor to the condenser. Condenser water carries it to the tower. And evaporation carries it into the sky. Every part of the plant follows the load, and every degree of lift costs energy.",
      "Thanks for following the whole series. Each part of this plant has its own episode, if you want to go deeper.",
    ] },
  ],
  "compressor-wont-start": [
    { title: "208 V across a closed contact", paragraphs: [
      "This contactor just pulled in. The compressor still won't start. So I measure across one of its contacts. Two hundred and eight volts. Across a contact that's supposed to be closed. So what's going on? Four suspects. Pick one. Hold onto that number. Because before we're done, you'll see three more faults that look exactly like this one from the roof... and the one reading that tells each of them apart.",
    ] },
    { title: "The symptom and the map", paragraphs: [
      "Here's the unit. A rooftop package unit with two compressors. There's a call for cooling, and compressor A won't start. From the outside, nothing tells you why. So let's go to the drawing. Power comes in up here. Three lines: L1, L2 and L3. Red means the drawing says that wire has power right now.",
      "Two of those lines run through this contactor. That's the switch that hands the compressor its power. A small coil inside pulls it closed, and the coil is fed from the control board, over here. And look at this. The third line skips the contactor completely. It runs straight to the compressor. Keep that in mind. It's going to matter.",
      "So we'll ask four questions, in order. Is the board telling the contactor to close? Did it close? Did power reach the compressor? And is anything actually flowing?",
    ] },
    { title: "Case 1: Nobody's asking", paragraphs: [
      "Question one. Is the board telling the contactor to close? Meter across the coil. These two terminals. Zero volts. Now, zero only means something if power is around. So check the line side of the contactor. Two hundred and forty. Power is sitting right there, waiting.",
      "Across each contact... two forty. And two forty. Both open. That's exactly what an open contactor should read. And down at the compressor, between its terminals? Zero, zero and zero. Remember those zeros. So the contactor isn't broken. Nobody asked it to close. That sends you backward, not forward. Toward the board, and whatever the board is waiting for: a thermostat call, a time delay, or a safety switch that's open. This board even shows a code when a safety stops it.",
      "Case one: no signal. The contactor is innocent.",
    ] },
    { title: "Case 2: The reading that lies", paragraphs: [
      "Same unit. Same complaint. Different day. Across the coil... twenty-four volts. The board is asking. And the contactor... hasn't moved. Look at it. Still open. Across the contacts: two forty and two forty. Open and open. At the compressor: zero, zero, zero. The same as Case one, except for that coil.",
      "Pause it here for a second. Twenty-four volts on the coil. And the contactor won't budge. What would you check next? Then let's see if you're right. Now here's the weird part. Your meter just told you the coil has its twenty-four volts. Sounds healthy. But a coil with a broken wire inside reads twenty-four volts too.",
      "Think about why. A meter measures the push between two points. It doesn't see whether anything is flowing. A good coil and a broken coil get the same push from the board. So they read the same. That's our first Reading That Lies. Voltage at a load proves the supply. It doesn't prove the load.",
      "So kill the power. Lift one coil wire, so the board can't give the meter a path. Switch to ohms. O-L. Open. No path through that coil at all. A good coil reads some resistance here. Usually a few ohms to a few dozen, depending on the coil. This one reads nothing, because there's nothing there.",
      "Case two: the board did its job. The coil didn't.",
    ] },
    { title: "Case 3: Pulled in, not closed", paragraphs: [
      "Different day again. This time you hear it. The contactor pulls in. Twenty-four volts on the coil. And the compressor still won't start. It just hums. Line side first. Power's there, right where it should be. So, the trick. Measure across each contact, line side to load side.",
      "This one... zero. Zero means closed. And it means something, because we already proved the line side is live. Now this one. Two hundred and eight volts. Across a contact that's supposed to be closed. The coil pulled the armature in, but this contact never touched. Burned, pitted contacts can do that.",
      "So why two oh eight, and not two forty? Because the far side of that contact isn't really dead. It's tied through the compressor's windings to the other two lines, and it settles halfway between them. And halfway between two phases sits exactly two hundred and eight volts away from the third.",
      "Go down to the compressor and you'll see the fingerprint. One pair of terminals: two hundred and forty. The other two pairs: one hundred and twenty each. Exactly half. That half-voltage is a phase the compressor isn't getting, leaking back through its own windings. Two phases out of three. It can't start like that. It just sits and hums.",
      "Pulled in doesn't mean closed. Measure across the contacts.",
    ] },
    { title: "Case 4: Everything perfect, zero amps", paragraphs: [
      "Last one. And this is the one that fools people. Coil: twenty-four. Contactor: pulled in. Across both contacts: zero, and zero. Both closed. For real, this time. Down at the compressor: two forty. Two forty. Two forty. All three phases, perfectly balanced. Every voltage on this drawing is exactly right. And the compressor... won't run. No hum. Nothing.",
      "Pause again. Every voltage is perfect. What's your next move? So stop looking at volts. Clamp an amp meter around each compressor lead. Zero amps. Zero. Zero. Full voltage, and no current. That only happens one way: the circuit is open somewhere you can't see. Inside the compressor.",
      "Put your hand near the shell. It's hot. A lot of three-phase compressors carry an overload protector buried inside, right where the three windings meet. When the motor gets too hot, it snaps open. And from the outside, the compressor looks completely dead. Power off. Ohms between the terminals. O-L. O-L. O-L. Every pair is open, because the break sits right in the middle, where all three windings join.",
      "That looks like a dead compressor. Usually, it isn't. Give it time to cool. That can take an hour or more. Then measure again. And then find out why it got hot. A low charge. A dirty condenser coil. Or a contact like the one in Case three, starving it of a phase.",
    ] },
    { title: "Four cases, side by side", paragraphs: [
      "Put all four side by side. Same complaint every time. Compressor won't start. From the roof, you can't tell them apart. The meter can. No volts on the coil: nobody's asking. Look upstream. Volts on the coil, and the contactor never moved: it's the coil. Pulled in, with volts across a contact: that contact never closed.",
      "Everything perfect, and zero amps: something is open inside the compressor. Four questions. Is it being told? Did it obey? Did power arrive? Is anything flowing? Walk the power from the source toward the load. The fault lives where the reading changes.",
    ] },
    { title: "The next mystery: it won't shut off", paragraphs: [
      "The thermostat's off. The board's off. And the compressor... keeps running. Across the contactor: zero, and zero. And this time, that zero is the clue.",
    ] },
  ],
  "condenser-fan-not-spinning": [
    { title: "Humming, but the fan won't spin", paragraphs: [
      "The compressor is running, but the fan on top isn't. How long can this unit keep going? Not long. By the end, you'll know the safe order to test it.",
    ] },
    { title: "Why a dead fan shuts the system down", paragraphs: [
      "The condenser fan pulls outdoor air across the coil. That air carries away the heat the refrigerant picked up inside the house. With no air moving, that heat has nowhere to go. Head pressure climbs, the compressor runs hotter, and a safety will usually shut it down. Then it restarts, and the cycle repeats.",
    ] },
    { title: "Power off, prove it dead, discharge the capacitor", paragraphs: [
      "Before you touch anything, turn off the power at the disconnect, and lock it out. Then prove it's dead with your meter, right at the unit. And treat the capacitor as charged. Discharge it safely before your hands go near its terminals. Then just look. A bulged or leaking capacitor, a burned wire, a blade jammed by a stick or a nest. A quick look can save you a lot of testing.",
    ] },
    { title: "How the capacitor starts the motor", paragraphs: [
      "Now, how this motor starts. Most residential condenser fans use a permanent split capacitor motor, a PSC motor. It has two windings. One goes straight to power. The other goes through the run capacitor. The capacitor shifts the timing of the current in that second winding, so the magnetic field starts to rotate, and the rotor follows it.",
      "Without that push, the motor just hums. It has power, but no rotating field to get it started. On many units, one dual capacitor serves both motors. The terminal marked HERM goes to the compressor, FAN goes to the fan motor, and C is common to both. So a capacitor can fail on the fan side while the compressor keeps running.",
    ] },
    { title: "Is there voltage at the motor?", paragraphs: [
      "So here's the order. First, power back on. Check that the contactor is pulled in. Then, with safety glasses on and a meter rated for the job, measure across the two terminals where the fan's power leads land, usually on the contactor. Keep your hands off bare metal, and clear of the blade.",
      "On most residential condensers, one contactor powers both the compressor and the fan. So if the compressor is running, the contactor is closed, and the search narrows to the fan's own wiring and parts. One exception. On a heat pump in heating, the outdoor fan stops on purpose during defrost, while the compressor keeps running. So rule out defrost before you go any further.",
      "If the compressor's running but there's no voltage for the fan, the problem is between the contactor and the motor. Look for a loose or burned wire, a bad terminal, or on a heat pump, the defrost board. The motor isn't the problem yet.",
    ] },
    { title: "Testing the run capacitor", paragraphs: [
      "If voltage is there, power down again, lock it out, and prove it dead. Then discharge the capacitor, take the lead off its FAN terminal, and read its capacitance in microfarads. Compare that to the rating printed on the can. Say the label reads five microfarads, plus or minus six percent. Anything from about four point seven to five point three is fine. Three point two is not.",
      "Outside the tolerance means replace it, with the same microfarads and an equal or higher voltage rating. Then restore power and watch: a good fix starts the fan on its own, right away.",
    ] },
    { title: "Bearings: the free-spin test", paragraphs: [
      "If the capacitor is good, check the blade with the power off. It should spin freely by hand and coast. If it's stiff or it grinds, the bearings are worn, and the motor needs replacing. And never push a fan with a stick while it's powered to see if it starts. Your hands end up too close to a moving blade.",
    ] },
    { title: "Winding resistance and the thermal protector", paragraphs: [
      "Free spin, good capacitor, voltage present, and still no start? Check the windings with your ohmmeter. Disconnect the motor leads first, so you're not reading through other parts of the circuit. Common to run, and common to start, should each read a resistance, and run to start should be about their total. An open winding reads OL.",
      "One catch. Many of these motors have an internal thermal protector. If the motor is hot, an open reading can just mean it's tripped. Let it cool, and test again before you condemn it. If the motor has to go, match the replacement's horsepower, voltage, speed, rotation and shaft size, and fit the capacitor value the new motor calls for.",
    ] },
    { title: "After the repair: check the amps", paragraphs: [
      "After the repair, don't just walk away. Clamp your meter around one of the fan's power leads at the contactor, not the capacitor lead. Compare the running amps to the motor's nameplate. At or a little under the rating is good. Well over it means a problem is still there.",
    ] },
    { title: "The test order", paragraphs: [
      "So: power off, locked out, and proven dead. A quick look. Voltage at the motor. Then the capacitor. Then a free spin. Then the windings. That order finds the problem with the fewest wasted parts.",
    ] },
  ],
  "duct-sizing-install": [
    { title: "Why 4 tons was wrong", paragraphs: [
      "This house is 2,000 square feet. The old rule of thumb says it needs 4 tons. It needs 2.5. And that changes every duct in the building. A 4-ton moves about 1,600 cubic feet of air a minute. These ducts are built for 1,000. Put in the 4-ton and it's about 170 percent of what this house needs. It short-cycles, the air stays sticky, and it costs more to run.",
      "So this house gets real numbers instead of a rule of thumb.",
    ] },
    { title: "The heat load", paragraphs: [
      "On the hottest normal day, this house picks up 27,000 Btu an hour of heat. That's the cooling load. A ton of cooling is 12,000, so that's 2.25 tons, and 2.5 is the size that covers it. It comes from a Manual J, a room-by-room heat load calculation.",
      "You don't design for the worst day in a hundred years. Cooling here designs to 92 degrees outside, and heating to 18. Inside, it's 75 for cooling and 70 for heating, unless your local code says otherwise. Heat moves through walls, ceilings and windows by one formula. The letter U, times the area, times the temperature difference. U is just how easily heat gets through that surface.",
      "Manual J runs that on every wall, the ceiling and each window, and figures the slab edge by the foot, one room at a time. Windows are the big summer heat source, and direction matters. A west window takes direct sun in the late afternoon. A north window barely sees any.",
      "Then there's outside air leaking in, and it brings moisture along with the heat. Fresh air from the ventilation system gets counted the same way. People count too. Manual J uses the number of bedrooms plus 1, so 4 bedrooms means 5 people. Lights, appliances and cooking go on top.",
      "So do the ducts. A duct in a hot attic picks up heat. In this house every duct is inside, so that piece stays small. Add it all up and you get 27,000. Of that, 22,500 is sensible heat, the part a thermometer sees. The other 4,500 is latent heat, the moisture the coil has to pull out of the air.",
      "In winter, with 18 degrees outside, the same house loses 38,000 Btu an hour. Those 2.25 tons work out to about 890 square feet per ton, not 500. There's no fixed number, because the load depends on the windows, the insulation and the air sealing. A tight new house needs far less than an old leaky one.",
      "Padding is how a load like this grows on paper. Nudge the design temperatures, add extra people, throw a safety factor on top. ACCA's position is that those practices are not supported. So run it on the house you're really building, because each room's heat load becomes that room's airflow.",
    ] },
    { title: "Picking the equipment", paragraphs: [
      "The capacity on the box doesn't count. The number that picks this unit is 107 percent of the load. The rating on the box is measured at 95 degrees outside and 80 inside, and this house is designed to 92 and 75. So you open the manufacturer's expanded tables and read the capacity at your conditions. If you land between two rows, you work out the value in between.",
      "At design, this unit puts out 28,800 Btu an hour. Divide that by the 27,000 load and you get 107 percent. For a single-stage air conditioner, ENERGY STAR recommends 90 to 115. Both halves have to fit too. It covers the sensible side and the moisture side.",
      "The 3-ton is 128 percent. ENERGY STAR allows it, but it's over the recommended 115. The 4-ton, at 170, fails every limit. Bigger isn't safer. An oversized unit cools the air fast, satisfies the thermostat, and shuts off before the coil has pulled much water out. The house ends up cold and damp.",
      "A two-stage or variable-speed unit gets wider limits, because it can slow down instead of cycling off. This one is single-stage, so we stay at or under the recommended 115. The furnace gets sized against the heat loss, and ENERGY STAR recommends 100 to 140 percent. This one lands at 101: about 38,400 out against a 38,000 loss. It's tight, but the next common size up would be 152.",
      "The coil gets a TXV, a valve that feeds refrigerant into the coil to hold a steady superheat. That choice decides how you charge the system at startup. The pieces have to match. This condenser runs on R-454B, one of the new A2L refrigerants, with lower toxicity and low flammability. It pairs only with a coil approved for R-454B, and that coil carries a refrigerant leak sensor, called the RDS.",
      "On an A2L system, nothing that can make a spark or a hot surface goes inside the duct unless the equipment maker approves it. Then you pull the AHRI certificate. It shows that exact outdoor unit, coil and furnace are certified together, with their rated capacity and efficiency.",
      "Here's what lands on the truck. The condenser, the coil, and the furnace with a multi-speed blower. A line set sized from the manufacturer's table: three-eighths liquid, three-quarter vapor, 30 feet long. Then the sheet metal, the sealants, the condensate pump, the pad and disconnect, the vent kit, and a thermostat the manual approves. If the manual calls for a field filter drier, it changes the charge.",
    ] },
    { title: "Designing the ducts", paragraphs: [
      "The equipment is picked. Now we have to distribute 1,000 CFM throughout the house, and that's where the duct design comes in. Get one number wrong and every duct in this house comes out too small. Here that number is 0.102, the friction rate. Start with airflow. This blower moves 1,000 cubic feet a minute, 1,000 CFM. That's 400 CFM per ton on 2.5 tons.",
      "That 400 per ton is a starting point, not a law. A humid climate may call for closer to 350, so the coil runs colder and pulls out more water. Dry climates often run 450 or more. Check it against the load. That airflow covers the sensible load, about 22,700 against 22,500.",
      "Now the pressure budget. Think of the blower's push as money. At 1,000 CFM on the speed we picked, it can push against 0.60 inches of water column. That comes right off the furnace's blower table. An inch of water column is tiny. It's the push it takes to lift water one inch up a tube.",
      "Every part the air goes through spends some of that. The wet coil takes 0.20. The filter takes 0.08. A register, a return grille and a damper take 0.03 each. What's left is 0.23. That's the available static pressure, and it's all the ducts get to use.",
      "Next, find the longest path the air takes, from the blower to the farthest register and back. That length, with the fittings counted in, is the total effective length. Here's the trick. Straight duct is the small part. Every elbow, takeoff and boot adds equivalent feet. On this path, 55 feet of real duct turns into 225 once the fittings are counted.",
      "Three quarters of that length is fittings. A flex duct 90 can count as 20 feet on its own. One bad fitting choice can cost more pressure than a long straight run. Now the formula. Friction rate is the available pressure times 100, divided by the total effective length. Take 0.23 times 100, divide by 225, and you get 0.102.",
      "So every 100 feet of duct gets to use 0.102 inches of pressure. More length or more fittings means a lower friction rate, and that means bigger ducts. That's why you can't look at a duct and guess its size. Two ducts carrying the same air can need different sizes, depending on how far the air travels and how many fittings are in the way.",
      "That's what the ducts get to spend. Now split up the air. Each room gets airflow in proportion to its own sensible load. The master has 14 percent of the sensible load, so it gets 14 percent of the air: 140 CFM. Do that for all 11 rooms and the total has to equal the blower. Here it's exactly 1,000. If your rooms don't add up to the blower, the design isn't done.",
      "Then the sizes. You read them off a friction chart or a duct slide rule. Find the CFM, find the 0.102 line, and take the smallest standard size that stays at or under it. The master lands between 6 and 7 inches, so you take the 7. You never round down.",
      "On round metal, the 85 CFM bedrooms take 6-inch, and the 35 CFM hall bath takes 4-inch. Those sizes are for round metal. Flex gets sized from the flex maker's own friction data. Use a friction rate that's too high and every duct comes out too small. The blower can't move the design airflow, and the static pressure climbs.",
      "The air splits right at the plenum. About 750 CFM heads down the bedroom hall, and the trunk steps down as the branches peel air off. About 250 heads the other way. The registers are high sidewall, mounted on the room side of the hall wall, just under the ceiling. They throw air across the ceiling toward the outside wall. Pick them from the maker's data so the air reaches most of the way there without whistling.",
      "When the maker gives no noise data, a common rule of thumb keeps face velocity under about 700 feet a minute. That's the air going out. All of it has to come back. The return brings all 1,000 CFM back through one 20 by 25 filter grille on the hall wall, right next to the closet door, into a sealed metal return box. The filter face speed stays under the 300 feet a minute our example manufacturer allows.",
      "A 14-inch return would pass the chart, but we run a 16-inch, because the blower is right behind this grille and the bigger duct is quieter. A bedroom with the door shut still needs a way to get its air back. Without one, the room gets pressurized and its airflow drops, so it runs warm. Meanwhile the hallway pulls air in through every crack.",
      "So each bedroom gets a transfer sleeve: a short sealed metal sleeve through the wall above the door, with a grille on each side. With the blower on, the room stays within 3 pascals of the hall. That's the ENERGY STAR target. Size each sleeve for all the air that room gets, so the master, which also carries the master bath, gets two. Offset the two grilles so sound doesn't walk straight through, and keep the room's grille away from the supply register.",
      "Now every duct has a size.",
    ] },
    { title: "Where the ducts go", paragraphs: [
      "It still needs somewhere to go. The best duct system is inside the house. On a one-story slab, that takes planning, because the only thing above the ceiling is the attic. So this house gets one long soffit down its spine, over the hall. The furnace closet sits at the end of the bedroom hall. The trunk runs inside the soffit, and every branch is a short stub out the side to a register.",
      "The one room that can't reach it is the master bath. Its branch runs through a dropped ceiling over the hall bath. A soffit only counts as inside if it's sealed from the attic. So the air barrier goes across the top and sides first, before the trunk goes in. The dropped ceiling gets the same treatment. Skip that, and it's just an attic duct with a nicer view.",
      "Now a small leak at a joint blows into the house you're already cooling, not into a 130-degree attic. Attic ducts are still allowed in most places with insulation. But any leak goes outside, and a cooling duct out there needs a vapor retarder so it doesn't sweat.",
      "Walk this path with the framer before the walls go up, so the soffit gets built where the trunk needs it. And the framing itself can't be a duct. The 2021 energy code says it plainly: building framing cavities shall not be used as ducts or plenums.",
      "Older codes were looser, so check what your area adopted. On this house, the return is a real, sealed duct. Where the return goes matters too. The model code doesn't allow return air from bathrooms, closets, the garage or the mechanical room. A kitchen is out too, with one narrow exception.",
      "A return in a bathroom pulls moisture and odor into the system. A return in a garage can pull exhaust and carbon monoxide into the house. Any duct in the garage, or through the wall between the garage and the house, has to be at least 26-gauge steel with no openings into the garage.",
      "Where a duct or a line set goes through a fire-blocked wall, the blocking stays intact, and duct wrap doesn't run through it. A soffit counts too. Wherever its hidden space meets a stud bay, that connection gets fire-blocked. And leave room to work. Our example air-handler manual wants 24 inches for service. Check your furnace manual for its number.",
    ] },
    { title: "Rough-in, done right", paragraphs: [
      "That's the plan. This is where it gets built, and where good designs get ruined. Every duct joint gets fastened and sealed. Tape doesn't hold a joint together, screws do. And cloth duct tape is the worst choice there is. Wear gloves, because cut sheet metal is sharp, and eye protection for cutting and drilling.",
      "Start at the equipment. The supply plenum sets on the coil cabinet, gets screwed to the flange, and gets sealed. The return gets the same treatment. Those joints sit right at the blower, where the duct pressure is strongest: pushing out on the supply, pulling in on the return.",
      "Next, the takeoffs. Cut the hole with your snips. Red snips cut curves to the left, green cut to the right, yellow cut straight. A crimper tapers the male end of round duct, hand seamers bend the tabs, and a line laser keeps each run straight and level.",
      "Set the collar, screw it, seal it, and give each branch a balancing damper. That handle has to be reachable after the drywall is up. An access panel in the soffit works, but with this many in one hall, remote cables are the cleaner way. Those dampers are how the airflow gets balanced at startup.",
      "Round metal joints follow a simple rule. Crimp the male end. Overlap at least 1 inch, put in at least 3 screws, and point the crimped end downstream, the way the air goes. Then seal every seam. Mastic goes on with a brush, thick enough that you can't see the metal through it. Read the label. Mastic should say UL 181B-M, and foil tape should say UL 181B-FX.",
      "The label matters. Lawrence Berkeley National Lab aged duct sealants under heat and cold. Foil tape and mastic held. Plain cloth duct tape was the only one that failed. Snap-lock seams look tight from the factory. Outside conditioned space they still have to be sealed. We seal them here anyway, because it's one pass with the brush.",
      "Each boot gets screwed to the framing, and the gap around it gets sealed once the drywall is on. That gap is a common air leak, and the rough-in test can't see it. This house is all metal, but most jobs you walk onto have flex. Flex isn't the problem. Bad flex installs are. Here's what to look for. Pull it all the way out. Squash it 30 percent and the pressure drop goes up about 4 times.",
      "Support it at least every 4 feet, keep the sag small, and never let a bend kink. Seal and clamp the core, then tape the jacket. The return gets the same care as the supply. Seal the return box, the duct and the filter grille. The filter lives at that one grille only, with no second filter at the furnace.",
      "Now the refrigerant lines. The line set goes up the closet wall, through a boxed chase along the top of the wall in the room behind it, and out the back wall to the pad, all in one piece. No joints in the walls, so the only brazed joints end up out in the open at the coil and the condenser. Before drywall, cap both ends and put nitrogen on it, with nail plates anywhere the copper runs close to the face of a stud.",
      "The vapor line is insulated its full length, at least half an inch of closed-cell in this manufacturer's instructions. Then the water. The coil makes water every hour it cools, and an interior closet on a slab has no drain to fall to. So the coil drain and the furnace drain each get a trap, and both go to a condensate pump rated for furnace condensate. It sends the water to the laundry standpipe, where your code and the equipment manuals allow it.",
      "This closet is surrounded by finished floors and walls. A dead pump floods that floor long before water backs up to the coil. So the pump gets its own overflow switch that shuts the system down, and a float switch at the coil's overflow port shuts the cooling down if the drain backs up.",
      "The trap sits close to the unit, 3 inches deep in this manufacturer's example, and any gravity run falls at least an eighth of an inch per foot. The pump's discharge line drops into the standpipe with an air gap and is never sealed to it.",
      "The furnace vent and combustion-air pipes go in now too, along with the gas stub and the thermostat wire. Everything that hides behind drywall goes in at rough-in. Everything's in, and it all looks tight.",
    ] },
    { title: "The duct test and inspection", paragraphs: [
      "Looking tight doesn't count. The duct test reads 45 CFM at 25 pascals, against a limit of 80. It passes with room to spare. Here's the test. Tape over every boot and the return opening, and hook a calibrated fan to the duct system. Pressurize it to 25 pascals. However much air the fan has to push to hold that pressure, that's your leakage.",
      "The 2021 model code's standard limit at rough-in, with the air handler installed, is 4 CFM per 100 square feet of floor. This house is 2,000 square feet, so that's 80. Test without the air handler and the limit drops to 3 per 100. ACCA's quality standard uses a percent of airflow, so don't compare it to this number.",
      "The code gives you two times to test: at rough-in, or after construction. Test now, because a leak today is a brush of mastic. The same leak after drywall means cutting a hole in a finished soffit. If it reads high, keep the fan running and find the leak by feel or with a smoke puffer. Check the plenum seams, the takeoffs and the boots. Seal it and test again.",
      "Then the rough inspection, with everything still exposed. What gets checked varies by area. On this house, the inspector sees the design reports, sealed joints, intact fire blocking, a real return duct and the duct test result. Now the duct system disappears, and that's exactly why we tested it first.",
    ] },
    { title: "Insulation, drywall and trim-out", paragraphs: [
      "Once the drywall is up, each boot gets sealed to the finished surface and checked by eye. The rough-in test couldn't catch that gap. Then the registers go on, and the outdoor unit gets set on its pad behind the house. Then the brazing, out in the open, with nitrogen flowing through the lines. That keeps black scale from forming inside the copper, where it can flake off and travel through the system. The lines aren't pressurized while you braze.",
      "A wet rag or heat-sink paste protects the TXV and the service valves. Next, a pressure test with dry nitrogen, never oxygen. In our example manual, it holds for about an hour. Field joints on the indoor side of an A2L system also get a tightness test from the manufacturer's instructions, once there's refrigerant or a tracer gas in the lines. Your gauges have to read R-454B, your leak detector has to be rated for A2L, and a halide torch stays off the job.",
      "Then the vacuum. Pull it to 500 microns or lower, isolate the pump, and watch the gauge. In this manufacturer's instructions, it has to stay at 500 or below for at least 15 minutes. If it climbs, there's a leak or moisture in the system. Open the service valves to release the factory charge, then weigh in what the manual calls for on this line length. R-454B is a blend, so it goes in as a liquid. That weigh-in is only a starting point.",
      "The final charge happens at startup. Total static 0.62, airflow 980 CFM, subcooling right on the chart.",
    ] },
    { title: "Startup and the final test", paragraphs: [
      "This system passes. On paper, this house was always going to work. The ducts are in, the joints are sealed, and the equipment is running. Now you find out if it's really getting the air we designed for. Airflow comes first. The charge reads wrong when the airflow is wrong, so you don't touch the refrigerant until the air side checks out.",
      "Start with total external static pressure, measured with a digital manometer. Drill two test ports. The return port goes between the filter and the blower, so the filter's drop gets counted. The supply port goes between the furnace and the coil. On a furnace, the coil sits outside the cabinet, so its pressure drop counts as external, and that port catches it.",
      "The return reads minus 0.19. The supply reads plus 0.43. Add them, ignoring the signs, and you get 0.62. The design was 0.60. ACCA's spec, in the edition we checked, allows 25 percent over or 0.10, whichever is greater. That puts the ceiling at 0.75, and it also has to fit the furnace's rating plate. At 0.62, it passes.",
      "If the return side alone reads 0.4 or more, look for a dirty filter or a return that's too small. If the supply side is high, look for an undersized or restricted supply duct. So the ducts aren't choking the blower. Now see how much air it's really moving. Total airflow reads 980 at the filter grille, on a flow grid. The target is 1,000 within 15 percent, so 850 to 1,150 passes.",
      "A low reading points to the wrong speed tap, a dirty filter or high static. A watt meter on the blower shows what it's drawing. So the blower is doing its job. That doesn't automatically mean every bedroom is getting its share. The master reads 131 with a flow hood, and it was designed for 140. Every register gets the same check. The tolerance is 20 percent or 25 CFM, whichever is wider, so the range is 112 to 168.",
      "A low room usually means a closed damper or a crushed boot. Fix it, and measure again. With the bedroom doors shut and the blower on, each bedroom stays inside its pressure limit. The transfer sleeves are doing their job. The air side checks out, so now the charge means something. A good charge on bad airflow is still a bad charge.",
      "In this manufacturer's instructions, it has to be 55 degrees or warmer outside to charge in cooling, and the system runs 15 minutes first. Check the indoor air too. The charging chart assumes the return air is inside its range, and a house still hot and damp from construction can throw the readings off.",
      "This system has a TXV, so you charge by subcooling. That's how far the liquid line sits below its condensing temperature. The chart target here is 10 degrees, within 3 either way, and it reads 10. A temperature split across the coil is a quick look, but it isn't what this job is accepted on. Measured airflow, static pressure and subcooling are.",
      "A fixed-orifice system gets charged by superheat instead, within 5 degrees of the chart. Any refrigerant you add goes in as liquid, slowly, until the reading hits the chart. Cooling's proven. Now the same house has to heat. Before first fire, the furnace's own condensate trap gets primed with water. Then, on the gas side, check the pressure at the furnace with the other gas appliances running. On our example furnace, the inlet has to land inside its range. The manifold is set to 3.5.",
      "A low inlet pressure with every appliance running usually points to undersized gas piping. That gets fixed before the furnace gets fired for good. Then shut off every other gas appliance and clock the gas meter with a stopwatch. The firing rate has to be within 5 percent of the nameplate. Over-firing usually means the wrong orifice or the wrong manifold pressure.",
      "The gas is right. Now see what the air does with it. The temperature rise reads about 44 degrees at the heating blower speed, return air to supply air. It has to sit inside the range on the rating plate. A rise that's too high usually means too little airflow. The heat exchanger runs hot and the limit switch starts shutting the burners off. With the firing rate already checked, the fix is more blower speed, not less gas.",
      "Run the combustion analyzer and compare the readings with the manufacturer's limits. The readings are done. Now make sure this system shuts itself down when something goes wrong. Trip the float switch, then the pump's overflow switch, and the system shuts off both times. Then pour water into the drain pan and watch it run through the trap to the pump.",
      "Last, the leak sensor. If it detects refrigerant, any call for heating or cooling shuts off and the blower runs to clear it. Check that sequence against the manual and note it on the startup sheet.",
    ] },
    { title: "The handoff", paragraphs: [
      "One page that proves this system was installed right. It has every number we measured on this job, plus the filter size, 20 by 25, and how often to change it. The load, equipment and duct design reports, Manual J, S and D, go in the same folder, so the next technician can see what this system was designed to do.",
      "Tell the homeowner one more thing. The indoor unit stays powered all the time, because the leak sensor needs power to protect them. The rule of thumb said 4 tons. This house got 2.5, and every number on that page backs it up. That page is the difference between a system that should work and one that's been measured to work.",
      "That subcooling reading tells you a lot more than pass or fail. This one shows you what it means.",
    ] },
  ],
  "electric-motor": [
    { title: "What turns the shaft?", paragraphs: [
      "Every fan and compressor in an HVAC system runs on a motor. So what makes this shaft turn? By the end, you'll know what's happening inside, and why a motor sometimes just hums.",
    ] },
    { title: "Current makes magnetism", paragraphs: [
      "Start with one idea. When current flows through a wire, it creates a magnetic field around that wire. Wind that wire into a coil around a piece of steel, and the field gets much stronger. You've made an electromagnet, with a north end and a south end.",
      "And just like any magnets, opposite poles pull toward each other, and like poles push apart. Reverse the current, and the poles swap ends.",
    ] },
    { title: "Stator, rotor and the air gap", paragraphs: [
      "Now look inside the motor. The outer part is the stator. It doesn't move. It's made of thin steel plates, with copper windings set into slots. The thin plates, called laminations, cut down the stray currents that would heat the steel. Inside it is the rotor, on the shaft. In most HVAC motors it's a squirrel-cage rotor: metal bars running the length of a steel core, all tied together by rings at each end.",
      "There's no electrical connection to the rotor at all. Just a thin air gap between it and the stator. The shaft rides on a bearing at each end. On fan motors these are usually sleeve bearings or sealed ball bearings, and they're the part that wears out most often.",
    ] },
    { title: "How the field rotates and drags the rotor", paragraphs: [
      "The stator windings are fed alternating current. In North America, it goes back and forth sixty times every second, so the magnetic poles in the stator keep flipping. Arrange the windings right, and time their currents right, and those flipping poles add up to something better. They make a magnetic field that sweeps around the stator, like a magnet spinning without anything moving.",
      "As that field sweeps past the rotor bars, it induces current in them. Those currents make the rotor a magnet of its own, and the sweeping field drags it around.",
    ] },
    { title: "Slip, load and motor speed", paragraphs: [
      "Here's the clever part. The rotor always runs a little slower than the field. If it ever caught up, the field wouldn't be sweeping past the bars anymore, and there'd be no current to pull it along. That small difference is called slip. Load the motor harder, and the slip increases. The rotor falls further behind, more current is induced, and the motor makes more torque, and draws more amps.",
      "That's why motor speeds look the way they do. On sixty hertz, a four-pole motor's field turns at eighteen hundred RPM, so the nameplate might say about seventeen twenty-five. A six-pole field turns at twelve hundred, and many condenser fan motors are rated around ten seventy-five.",
      "Many blower motors have several speed taps. Each tap changes how strong the field is, which changes how much the rotor slips under the fan's load, and so how fast it runs.",
    ] },
    { title: "Three-phase motors", paragraphs: [
      "Big commercial motors, like compressor and pump motors, often run on three-phase power. Three currents, each a third of a cycle apart, make the field rotate all by themselves, with no capacitor needed.",
    ] },
    { title: "Single phase and the run capacitor", paragraphs: [
      "Most homes only have single-phase power, and one winding on single phase can't make a field that rotates. It just pulses back and forth. So a second winding is added, fed through a run capacitor. The capacitor shifts the timing of its current, and together the two windings make the field rotate.",
    ] },
    { title: "Why a motor hums, and the amp check", paragraphs: [
      "And that's why a motor with a failed capacitor just hums. It has power, and a field that pulses, but nothing that rotates. The rotor sits there, drawing high current and heating up, until its protector trips. So when you hear that hum, the first suspects are the capacitor, or a shaft that's seized and can't turn.",
      "That's also why amp draw is such a useful check. A motor that's working too hard, or stalled, often shows it in the amps first.",
    ] },
    { title: "ECM motors", paragraphs: [
      "You'll also meet ECM motors on many newer blowers and fans. They use permanent magnets and onboard electronics to switch the windings, which lets them run efficiently at many speeds. You'll usually recognize one by the electronics module on the end of the motor.",
    ] },
    { title: "Recap", paragraphs: [
      "So: current makes magnetism. The stator's windings make a field that rotates. That field induces current in the rotor and drags it around, always a little behind.",
    ] },
  ],
  "five-home-systems": [
    { title: "The five systems and three questions", paragraphs: [
      "These are the five common home HVAC systems. If you plan to go into the HVAC industry, these are the units you need to fully understand. Let's go through them one at a time, learn the role of each one, and how to tell which one you're working with.",
      "It starts with three questions. One. Is there a unit on the wall inside, with no ducts? That's a mini-split. Two. Do big ducts plug straight into a box outside? That's a packaged unit. Three. If it's neither, you've got a split system, one box outside and one inside. So what makes your heat?",
      "Gas is a furnace. The outdoor unit is a heat pump. Both is dual fuel.",
    ] },
    { title: "Split AC with a gas furnace", paragraphs: [
      "This is the classic. Two boxes, one outside, one inside, joined by two copper lines. Heat comes from the furnace. Burners fire into a heat exchanger, and a blower pushes your house air across the outside of it. The flame and your air never touch. The burned gases stay inside that metal and leave through the vent.",
      "Cooling is a whole separate job. The coil sitting on top of the furnace gets cold, and your air gives up its heat to it. Refrigerant carries that heat outside, and the condenser dumps it into the yard. And that coil comes after the furnace in the airflow for a reason. Put it before, and cold, wet air runs straight into the heat exchanger and rusts it out.",
      "How to spot it: a vent pipe on the furnace, and an outdoor unit that only runs when you're cooling. Now take the gas out of that house completely.",
    ] },
    { title: "Split heat pump", paragraphs: [
      "Outside, this looks almost exactly the same. Inside, there's no flame anywhere. A heat pump is an air conditioner that can run the other way. It doesn't make heat. It moves heat. Even in cold air, there's heat to grab. The outdoor coil pulls it in, and the indoor coil lets it go.",
      "Here's the part most people get wrong. The compressor never runs backward. This valve just swaps which coil gets the hot gas. Same compressor, same direction, opposite result. Moving heat instead of making it can deliver up to about three times the energy you pay for. That drops off as it gets colder outside.",
      "And when it can't keep up, electric heat strips in the air handler fill the gap. How to spot it: no gas vent, and the outdoor unit runs when the heat is on. To be sure, look up its model number.",
    ] },
    { title: "Dual fuel", paragraphs: [
      "Now take that heat pump, and give it a gas furnace instead of electric strips. That's dual fuel. And the two take turns. When it's mild out, the heat pump runs. When it gets cold enough, the heat pump locks out and the furnace takes over.",
      "On a typical setup, the controls won't let them heat at the same time. Furnace heat blowing across a running heat pump coil can overheat it and trip it out on high pressure. Where it switches isn't one magic temperature. It gets set for that house, based on what the heat pump can do and what gas and power cost there.",
      "How to spot it: a furnace with a vent, and a heat pump outside. Both, on one house. Now lose the ducts completely.",
    ] },
    { title: "Ductless mini-split", paragraphs: [
      "Just a head on the wall, and a hole about three inches across. Through that hole go two small copper lines, a drain, and the wiring. Room air comes in the top, passes through a folded coil, and gets thrown back out by this long spinning drum.",
      "No return duct. It just recirculates the air in that room. The outdoor unit blows out the front instead of the top. And inside, the compressor speeds up and slows down to match what the room needs, instead of slamming on and off. Most are heat pumps, though cooling-only models exist too.",
      "It's a great fit for an addition, a garage, or a house that never had ducts. One outdoor unit can feed one room, or on multi-zone systems, several. How to spot it: you've already seen it. It's the thing on the wall.",
    ] },
    { title: "Packaged unit", paragraphs: [
      "Last one, and this is the one people mistake for a regular condenser. Everything is in one box. Compressor, both coils, the blower, and on gas models, the burners too. So there are no copper lines to the house at all. The refrigerant circuit is sealed at the factory.",
      "Instead, two big ducts carry your house air out to the box and back. House air and outdoor air stay on opposite sides of a partition. And on a gas unit, you'll see the flue on the side panel, not out the top. Packaged also doesn't mean rooftop. Plenty of them sit on a slab right beside the house.",
      "It makes sense when there's no room inside for equipment. How to spot it: ducts going into the outdoor unit, and no line set.",
    ] },
    { title: "All five side by side", paragraphs: [
      "Five systems, and the same job: move heat to where you want it. Go look at yours.",
    ] },
  ],
  "furnace-overheating": [
    { title: "Burners off, blower still running", paragraphs: [
      "Burners off. The thermostat still calling for heat. And the blower still running. What does that tell you?",
    ] },
    { title: "The customer's complaint", paragraphs: [
      "Here's a service call that can fool you. The customer says the furnace starts up, heats the house for a little while, and then shuts itself off. A few minutes later, it tries again. And again. By the time we arrive, the house is getting cold, even though the furnace has been running on and off all morning.",
    ] },
    { title: "Who is ending the call?", paragraphs: [
      "The first thing we need to figure out is whether the thermostat is ending the heating call, or the furnace is shutting itself down. Those are two very different situations. We check the thermostat. It's still calling for heat. So the furnace is the one ending it. Let's watch. The inducer starts. The pressure switch proves. The igniter heats up, and the burners light. Everything looks good. The blower starts moving air through the ductwork. But after a few minutes, the burners suddenly shut off.",
      "And the blower keeps running.",
    ] },
    { title: "The limit circuit", paragraphs: [
      "Now that's a clue. Why would the control turn off the burners while the thermostat is still asking for heat? One possibility is that something told it to. The control board's flash code points to the limit circuit being open. A high limit is a temperature switch on the heat exchanger side of the furnace. When things get too hot, it opens. When they cool off, it closes again. It doesn't care why.",
    ] },
    { title: "The heat balance", paragraphs: [
      "To understand that, think of a balance. On one side, the burners add heat to the heat exchanger. On the other side, the blower carries that heat away, into the house. When the two are balanced, the metal stays in its safe range. But what if the blower can't move enough air? Then heat goes in faster than it's carried away. The metal climbs. Eventually, the high limit opens.",
      "The control closes the gas valve, and on this furnace, the blower keeps running to bleed off the heat. When things cool down, the limit closes, the call resumes, and the whole thing starts over. Many furnaces even count the trips, and lock out. Heat, trip, cool, close, repeat. That's the pattern the customer was hearing all morning.",
    ] },
    { title: "Don't blame the switch", paragraphs: [
      "Now here's where technicians can get into trouble. They see a limit fault, and replace the limit switch. But the limit may be doing exactly what it's supposed to do. It's a safety. Not a part to swap, and never a part to jump. Never replace one with a higher rating either. It's the last thing between the heat exchanger and a fire. And a loose wire in the limit circuit can look the same. So we test. We don't guess.",
      "A technician checks the limit circuit with the power off and a meter.",
    ] },
    { title: "The airflow path", paragraphs: [
      "Before we condemn anything, we find out why the furnace is getting too hot. We start with the airflow path. The return grille. The filter. The blower. The cooling coil, if there is one. The supply ducts and registers. Anything that restricts the air can cause this. A closed damper. An undersized duct. A dirty blower wheel. The wrong blower speed.",
    ] },
    { title: "The finding: a packed filter", paragraphs: [
      "On this call, we don't have to look far. We pull out the filter. It's packed with dirt. Air can barely get through it. So the blower is pulling hard, and moving almost nothing. Think of trying to breathe through a pillow. You can pull as hard as you like, but you won't move much air.",
    ] },
    { title: "Verify: temperature rise", paragraphs: [
      "That's a strong suspect. But we still verify. We put in the correct filter, check the rest of the airflow path, and run the furnace again. This time, we measure the temperature rise. Air going in, and air coming out, at the same moment, after the furnace has run a few minutes. And we place the probe where it can't see the heat exchanger, or it will read the radiant heat. The difference is the rise.",
      "We compare it with the range on the rating plate. A rise inside the range is encouraging. But rise alone doesn't prove the airflow. The real answer comes from static pressure, and the blower table. Don't stop at one cycle. Run it through a few and watch.",
    ] },
    { title: "And if it wasn't the filter?", paragraphs: [
      "So what if the filter had been clean? Then we keep going. Blower speed. The blower wheel. Ducts and registers. The cooling coil. And finally, the furnace itself. A furnace that's over-fired makes more heat than the air can carry. A technician checks the manifold pressure, and the heat exchanger. This time, the furnace runs within its specification. The limit isn't opening. The thermostat is satisfied, the burners shut down normally, and the blower finishes its off-delay. That's what we wanted to see.",
    ] },
    { title: "The lesson", paragraphs: [
      "Here's the lesson. The limit switch wasn't the problem. It was telling us about the problem. A furnace can have perfect burners, a working gas valve, and a good control board, and still fail to heat the house, because it can't move enough air. So when a furnace runs for a while, and then shuts its burners off, pay attention to what stays running, what the thermostat is asking for, and what the diagnostic light says. And a note for homeowners. Change the filter.",
      "Open the registers. Keep the return clear. Leave the rest to a technician. Don't just replace the part that's connected to the fault. Figure out why that part responded. Because sometimes, the part that shuts the system down is the part that's protecting it.",
    ] },
  ],
  "furnace-sequence": [
    { title: "No heat: why a furnace isn't random", paragraphs: [
      "No heat. A customer waiting. A furnace that's completely dead. Where do you even start? Open the door on a furnace, and it can look intimidating. Motors, switches, sensors, a control board, wires everywhere. But after enough service calls, you start to notice something. It's not random. Every part has a job, and the control follows a sequence. Learn that sequence, and a furnace becomes predictable. The trick isn't memorizing every failure. It's finding the last step that worked. So let's put that into practice.",
    ] },
    { title: "The service call", paragraphs: [
      "It's the start of heating season, and the phone rings. \"I switched my thermostat to heat, and my house is freezing. The furnace isn't doing anything.\" Alright. Let's see what we've got. We walk up to the furnace, and it's silent. No blower. No inducer. No flame. Nothing. Now, a new tech might start thinking, bad control board, bad blower motor. But we don't even know if this furnace has power yet. So we start with what we can verify.",
      "The thermostat is set to heat, and the room is below the setpoint. But a thermostat showing a call doesn't prove the furnace is receiving it. On a dead furnace, the thermostat might even be blank, because the furnace transformer often powers it.",
    ] },
    { title: "Check power first", paragraphs: [
      "So first, power. We follow proper electrical safety procedures, prove our meter on a known live source, and check the furnace supply. No line voltage. Well, that explains it. So we trace it back. The service switch. The breaker. The blower door switch, the interlock that cuts power when the panel isn't seated. This one's simpler. The furnace has been disconnected. You'd be surprised how often that happens when equipment is brought back into service.",
      "But before we restore anything, we find out why it was disconnected. We never energize equipment without knowing it's safe. Everything checks out. We restore power. Now the control board wakes up, and we can check the low-voltage side. On a conventional heating circuit, with a call for heat, we should read about twenty-four volts between W and common.",
    ] },
    { title: "The call for heat: 24 volts", paragraphs: [
      "And there it is. The call for heat is reaching the furnace. So, problem solved? Not yet. Finding why it wouldn't start is one thing. Proving it can actually heat the house is another. We're not leaving until we've watched it run a full cycle.",
    ] },
    { title: "Inducer and pressure switch", paragraphs: [
      "Here's what the furnace does. First, the control board checks its own safety circuits. The limit string has to be closed, and the pressure switch has to be open. Then the inducer starts. Why the inducer first? We're about to burn natural gas inside a heat exchanger, and those combustion gases need a clear path out of the vent. The inducer clears the flue, pulls combustion air through, and proves that path before any gas flows.",
      "But a spinning motor doesn't prove anything on its own. What if the vent is blocked? What if the pressure switch tubing is cracked or plugged? So the control waits for proof. As the inducer pulls a vacuum, the pressure switch, normally open, closes. That's the input the control was waiting for. And here's why that matters. If you find a furnace with the inducer running, but no igniter, don't assume a bad igniter. The control may never have received permission to move on.",
      "If that switch never closes, the board just waits. No igniter.",
    ] },
    { title: "Igniter, gas valve and flame", paragraphs: [
      "No gas. A short pre-purge clears the combustion chamber. Then the igniter starts to glow. It's a hot-surface igniter, and it needs a moment to reach ignition temperature. Notice the gas valve is still closed. Fuel only enters once the igniter is ready. Now the valve opens. Gas travels through the manifold to the orifices. It mixes with air at each burner, and reaches the glowing igniter. There's flame. And it rolls across the burners, burner to burner, through the carry-over slots.",
    ] },
    { title: "Proving the flame", paragraphs: [
      "But flame alone isn't enough. The control has to know it's really there. This furnace uses flame rectification. The flame conducts a tiny electrical current between the flame sensor and the burner, and the board reads that signal. We're talking about one to four microamps. Once the board sees it, the igniter shuts off, and the burners keep running. If the board doesn't see an acceptable flame signal, it closes the gas valve. It tries again, and after three failed tries, it locks out.",
      "So picture a different call. The inducer starts. The igniter glows. The burners light. And a few seconds later, the flame disappears. Same complaint. No heat. Completely different point in the sequence. That's exactly why we learn this. The flame is proven, and the burners are steady.",
    ] },
    { title: "Blower on-delay", paragraphs: [
      "So why isn't the blower on? Look at the heat exchanger. The burners heat the inside of those tubes. That heat conducts through the metal, and the house air passes over the outside. The two streams never mix. But the metal has to warm up first. Otherwise the blower would just push cold air into the house. So the board waits out the blower on-delay. On this furnace, thirty seconds. And there it goes.",
      "Return air comes through the filter, passes over the heat exchanger, picks up the heat, and leaves through the supply plenum into the ducts. Now we're delivering heat.",
    ] },
    { title: "Safety limits", paragraphs: [
      "Burners running doesn't mean we stop paying attention. The furnace is watching itself. If airflow gets restricted, a dirty filter, a blocked return, the heat exchanger overheats, and the high limit opens. The board closes the gas valve, and keeps the blower running to cool things down. Rollout switches in the burner box do a similar job if flame ever leaves the burner compartment. Those are manual reset. Never just reset one. Find out why it tripped.",
    ] },
    { title: "Verify, then the shutdown sequence", paragraphs: [
      "Back to our service call. Steady flame. Air moving. Heat going out. We check the operation against the manufacturer's data. We measure the temperature rise across the furnace, supply minus return, and compare it with the rating plate. We run the other applicable checks. Everything looks good. But we haven't seen the end of the cycle yet. The room reaches its setpoint, and the call ends. The gas valve closes. The flame goes out.",
      "The inducer runs a short post-purge to clear out the last of the combustion gases. And listen. The blower is still running. That's the off-delay. There's still heat in the heat exchanger, and the blower moves it into the house. About ninety seconds on this furnace, though it's adjustable. Then the blower stops, and the furnace waits for its next call.",
    ] },
    { title: "Recap: find the last step that worked", paragraphs: [
      "That's a complete cycle. We arrived to a dead furnace. We checked power first, restored it safely, and followed the system all the way through. Inducer. Pressure switch. Pre-purge. Igniter. Gas valve. Flame, proven. Blower. And a clean shutdown. Now picture the next furnace you work on, and it stops partway. Maybe the inducer never starts. Maybe it starts, but the pressure switch never closes. Maybe the igniter glows, but nothing lights. Maybe the flame appears, and then disappears. Each of those is a clue.",
      "It tells you what the furnace was trying to do when it stopped. That doesn't tell you which part is bad. It tells you where to start testing. And that's the real skill. Not guessing at parts. Know what the system should do, check what it actually did, and work out why those two don't match. One last thing. Don't leave a service call just because you found one problem. Make sure the furnace runs the way it should.",
      "So next time a furnace won't heat: find the last step that worked. Decide what should have happened next. And let the sequence guide your diagnosis. I'll see you in the next lesson.",
    ] },
  ],
  "geothermal": [
    { title: "The whole system, working", paragraphs: [
      "This is a geothermal heat pump system. It heats and cools this whole house with the ground under the back yard. Three holes, two hundred feet deep. No outdoor unit, and no flame. Let's follow the heat through it, and then build the whole thing from the ground up.",
    ] },
    { title: "How it works: follow the heat", paragraphs: [
      "Here's how it works on a winter day. The air outside is eight degrees. Over a year, it swings from below zero to the nineties. But two hundred feet down, the ground stays in the forties, all year long. A loop of plastic pipe runs down each hole and back up, filled with water and a little antifreeze. The fluid goes down cold, and it comes back up a few degrees warmer, carrying the earth's heat.",
      "Two pipes carry it under the yard and up into the house, to the flow center. Those are the pumps that keep it moving. Then the heat pump. The loop fluid hands its heat to the refrigerant, and the compressor squeezes that refrigerant until it's hot enough to heat the house. The blower pushes warm air through the ducts, out to every room. And the cooled fluid goes back down to the ground to pick up more.",
      "In summer, it all runs backwards. Heat comes out of the house and goes into the ground. It doesn't make heat out of the dirt. It just moves heat.",
    ] },
    { title: "Now let's build it: the job", paragraphs: [
      "Now let's build it. Here's the job: a new house, about two thousand square feet, in a cold climate. It needs about three tons of heating and cooling, that's thirty-six thousand BTUs an hour. With a lot of land, you can lay the pipe flat in long trenches; we'll see that version later. This lot is small, so we're going down: three holes, each about two hundred feet deep, spaced about twenty feet apart, so they don't steal heat from each other.",
      "How much hole a house really needs depends on the soil, the rock and the house, so a loop designer works it out for every job.",
    ] },
    { title: "Drilling the boreholes", paragraphs: [
      "First, the drill rig: a tracked machine with a tall mast. A rotary head rides up and down the mast and spins a string of steel drill pipe, with a bit on the end. When one length of pipe is down, the crew screws on the next.",
      "While it drills, a pump pushes drilling fluid down the inside of the pipe. That's mostly water with bentonite clay mixed in. It cools the bit, it helps hold the walls of the hole open, and it carries the cuttings back up around the outside of the pipe, to the surface, where they're caught and hauled away.",
      "Near the top, the ground is loose: soil, clay, sand and gravel. So the crew drives steel casing through that loose ground, down to the rock, to keep the hole from caving in. Then the bit keeps going, down into the rock. The finished hole is only about six inches wide, and two hundred feet deep.",
    ] },
    { title: "The U-bend loop goes in", paragraphs: [
      "Now the loop. It's high-density polyethylene pipe, the tough black plastic that's also used for buried gas and water lines. Each loop is one pipe folded in half, with a U-bend at the bottom that's fused on at the factory. So there are two pipes in every hole: one going down, and one coming back up.",
      "Before it goes in, the crew fills the loop with water and pressure tests it. A loop full of water sinks instead of floating, and a steel bar is often taped to the U-bend so it reaches the bottom first. Then it unrolls off the reel and slides down the hole.",
    ] },
    { title: "Grouting the hole", paragraphs: [
      "Then the hole gets grouted. A small pipe called a tremie goes all the way to the bottom, and the crew pumps grout down it, filling the hole from the bottom up, and pulling the tremie up as it fills. The grout is usually bentonite clay, often mixed with silica sand so it carries heat better.",
      "Grout does two jobs. It packs the pipe tight against the ground, so heat can move between the earth and the fluid. And it seals the hole, so surface water can't run straight down it, and water from one underground layer can't leak into another. That's why so many states require the whole hole to be grouted. Then the loop gets another pressure test. And the rig moves twenty feet over and does it all again. Three holes, three loops.",
    ] },
    { title: "Header trench, heat fusion, into the house", paragraphs: [
      "Now we tie the loops together. An excavator digs a trench from the house out past the holes, about five feet deep, below the frost line. In the trench, every loop connects to two bigger pipes called headers. The supply header feeds fluid out to all three loops at once, and the return header collects it back. Each loop gets the same share of the flow.",
      "Every joint is heat-fused. The crew heats both ends of the plastic and presses them together, so they melt into one piece. No clamps and no glue. Nothing under that yard can work loose. The headers run under the footing, through a sleeve, and up through the slab into the mechanical closet. One more pressure test, and the trench gets backfilled. From here on, all you'll ever see are two pipes coming out of the floor.",
    ] },
    { title: "The horizontal (slinky) loop", paragraphs: [
      "Here's the other way, the horizontal loop, on a bigger piece of land. An excavator or a trencher digs long trenches, about six to eight feet deep in cold country, below the frost, and the pipe is laid flat. Some crews lay straight pipe. Others lay it in overlapping coils, called a slinky, to fit more pipe into less trench. Digging trenches costs less than drilling.",
      "But it takes a lot more yard: for a house like ours, something like a thousand to fifteen hundred feet of pipe, and at least a third of an acre of ground to put it in. And nearer the surface, the ground temperature swings more with the seasons, so a horizontal loop needs more pipe for the same house.",
      "And where there's a pond, or a good supply of well water, some systems use that instead. But for homes, the closed loop is the common choice.",
    ] },
    { title: "Flow center, flushing and antifreeze", paragraphs: [
      "Back inside the house, the two pipes from the yard come up into the flow center. That's a box with the circulating pumps, usually two of them, and the ports to fill and flush the loop. For three tons, it moves roughly nine gallons a minute, about three gallons per ton.",
      "Before anything starts, the loop gets flushed and purged. A flush cart, basically a tank with a big pump, pushes water through every loop fast, at least two feet per second, until every bubble of air is out. Air in a loop blocks flow and hurts heat transfer. Then the antifreeze goes in. In a cold climate, the loop fluid can drop below freezing in late winter, so it gets antifreeze, like propylene glycol, enough to protect it down to about fifteen degrees.",
    ] },
    { title: "Inside the water-to-air heat pump", paragraphs: [
      "Next to it, the heat pump. And here's the big difference from an air-source system: there's no outdoor unit. No condenser in the yard, no outdoor fan, no defrost cycle. Everything is in this one cabinet, and the ground loop does the outdoor unit's job. Inside, it's a regular refrigerant heat pump. A scroll compressor. A reversing valve, the same kind as in any heat pump. An expansion valve. An air coil with a blower. And a water coil.",
      "It's a coaxial heat exchanger: a tube inside a tube, wound into a coil. The loop fluid runs through one side and the refrigerant runs through the other, in opposite directions. They never touch, but heat moves through the metal between them.",
    ] },
    { title: "Heating mode, then cooling", paragraphs: [
      "Follow it in heating mode. Loop fluid comes in from the yard at around forty degrees. In the water coil, cold liquid refrigerant boils, and it pulls heat out of that fluid. The fluid leaves a few degrees colder and goes back out to the ground to pick up more.",
      "The refrigerant, now a gas, goes to the compressor. The scroll squeezes it, and it leaves hot. That hot gas goes to the air coil. The blower pushes house air across it, the refrigerant gives up its heat and condenses back to a liquid, and warm air goes up into the ducts. Then the liquid goes through the expansion valve, its pressure drops, and it goes back to the water coil to boil again.",
      "In summer, the reversing valve flips the flow. The air coil becomes the cold side, pulling heat and moisture out of the house. The water coil becomes the hot side, and it dumps that heat into the loop. The ground soaks it up. One more piece of equipment.",
    ] },
    { title: "The desuperheater (hot water)", paragraphs: [
      "Right after the compressor, the hot gas can pass through a small extra heat exchanger, called a desuperheater. A little pump moves water from the water heater through it. Whenever the compressor runs, it heats some of the house's hot water, often a quarter to half of it over a year. In summer, that's heat the system was going to put in the ground anyway.",
    ] },
    { title: "Ducts, thermostat, backup heat", paragraphs: [
      "From there, it's a normal forced-air house. The plenum on top of the heat pump feeds the same kind of duct system as a furnace or an air handler, out to every room, with returns back to the unit. A two-stage unit runs on low most of the time and steps up on the coldest days. Many also have an electric heat strip as backup, for the coldest hours, or for an emergency. And a thermostat runs it all.",
    ] },
    { title: "First start-up and common loop problems", paragraphs: [
      "Now, first start-up. The tech checks the loop: the fluid temperature going into the unit and coming out, and the pressure drop across the water coil, which shows how much fluid is flowing. In heating, the fluid should leave a few degrees colder than it came in. They check the airflow and the temperature rise across the air coil. And they write it all down, so next winter there's a baseline to compare against.",
      "When a geothermal system has problems, a lot of them trace back to the loop. A loop that's too short gets a little colder every winter. Air left in the loop chokes the flow. And not enough antifreeze can let the water coil freeze. That's why the loop design, the flush and the fluid mix matter so much.",
    ] },
    { title: "The numbers: efficiency and lifespan", paragraphs: [
      "Here are the numbers. Geothermal heat pumps are rated at about three to six units of heat for every unit of electricity, and real homes often measure around three. The indoor unit lasts about twenty-four years, and the ground loop is commonly expected to last fifty years or more. It costs more up front than most systems, mostly because of the drilling. It pays back best where winters are long and cold, or summers are long and hot.",
      "So here's the whole system on a winter night. No flame, and no outdoor unit. Just the steady temperature of the ground, every day of the year.",
    ] },
  ],
  "heat-pump-whole-house": [
    { title: "The whole system, working", paragraphs: [
      "One machine, two jobs. This is a heat pump, heating this whole house in the snow, and cooling the very same house in July. Let's follow the heat through it, and then build the whole system, part by part.",
    ] },
    { title: "How it works: follow the heat", paragraphs: [
      "Start in winter. Cold air still holds heat. The outdoor coil is kept even colder than that air, so heat flows into it, and the refrigerant inside boils into a gas. The compressor squeezes that gas, and squeezing it makes it hot. The reversing valve sends the hot gas into the house, through the big copper line, to the coil in the air handler. The blower pushes air across that hot coil, and warm air goes out to every room.",
      "The refrigerant cools back into a liquid and goes back outside through the small line, and through a metering device that makes it cold again. In winter it has two helpers: a defrost, to melt frost off the outdoor coil, and backup heat, for the coldest days.",
      "In summer, the reversing valve flips, and the same machine runs backwards, pulling heat out of the house and dumping it outside.",
    ] },
    { title: "Now let's build it: the job", paragraphs: [
      "Now let's build it. Here's the house: two floors and a basement, somewhere with cold winters and hot summers. In winter, heat leaks out through the walls, the roof and the windows. In summer, heat soaks in. The heat pump's job is to move that heat back the right way, all year long.",
      "It's a split system: an outdoor unit, an indoor air handler, two copper lines between them, and the ducts, starting inside.",
    ] },
    { title: "The air handler", paragraphs: [
      "The air handler goes in the basement. It's an insulated steel cabinet with a coil, a blower, and controls. In this position, house air comes in at the bottom, through a filter. Then the coil, right at the bottom. The blower sits above it and pulls the air through the coil. That's called draw-through. It's the opposite of a furnace, where the coil sits on top.",
      "Up at the blower's outlet, there's room for an electric heat kit: coils of resistance wire on ceramic supports. That's the backup heat. It mounts inside the air handler, not out in the ducts, and the blower has to run whenever it's on. Under the coil sits a drain pan. In summer, the coil pulls water out of the air. Because the blower pulls on that coil, the drain needs a trap, and then a line to a floor drain.",
    ] },
    { title: "Ducts and registers", paragraphs: [
      "Next come the ducts. A supply trunk comes off the top of the air handler and runs under the first floor. Branches split off to a register in every room, and risers go up inside the walls to the bedrooms. Then the return. A big grille pulls room air back down to the bottom of the air handler. Supply out, return back. The same air goes around and around, and every trip through, the coil heats it or cools it.",
      "In this house, the ducts all stay inside, so a small leak just stays in the house. Ducts out in an attic need insulation.",
    ] },
    { title: "The outdoor unit", paragraphs: [
      "Now outside. The outdoor unit sits on a pad, raised up off the ground, so in winter the melt water can drain out the bottom before it freezes again. Around the sides is the coil: copper tubes with thin aluminum fins. On top, a fan pulls air in through the coil and blows it straight up.",
      "Inside is the compressor, a scroll on this unit, on rubber mounts, and a control box with the contactor that starts it. Then the two parts that make this a heat pump instead of an air conditioner: the reversing valve, and a defrost control board. Some heat pumps also have an accumulator, a tank in front of the compressor that catches liquid refrigerant before it can get in. This one has one, but not all of them do.",
    ] },
    { title: "Line set and metering devices", paragraphs: [
      "Two copper lines join the units: the line set. The small one is the liquid line, three-eighths of an inch on typical units. The big one is the vapor line, and it's insulated the whole way. They're brazed onto the service valves outside and onto the coil inside. The outdoor unit ships with its refrigerant already in it, held behind those valves until the installer opens them.",
      "In heating, that big line carries hot gas into the house. In cooling, it carries cool gas back out. Same pipe, both jobs. Now the metering devices: a heat pump has one at each coil. Whichever coil is the cold one, the evaporator, gets its liquid forced through a small opening. That pressure drop is what makes it cold. The device at the other coil just gets bypassed.",
      "On this system it's a check piston outside, and a valve called a TXV, with a check built in, at the indoor coil.",
    ] },
    { title: "The reversing valve", paragraphs: [
      "Now the part that makes it all work: the reversing valve. The compressor only ever pumps one way. Its hot discharge gas always goes into the valve at the same port. Inside, a slide decides where it goes next. In heating, the slide sends the hot gas to the indoor coil, and brings the cold gas from the outdoor coil back to the compressor. Energize the little pilot solenoid on top, and the slide shifts, pushed by the system's own pressure.",
      "Now the hot gas goes to the outdoor coil, and the coil in the house becomes the cold one. One valve swaps which coil is hot and which is cold, and that's the whole trick. When it shifts, a whoosh from the unit is normal.",
    ] },
    { title: "Heating on a cold morning", paragraphs: [
      "Let's start it up on a cold morning. The thermostat calls for heat, the compressor and the outdoor fan start, and the valve is in heating. At the registers, the air feels warm, not hot. A gas furnace blows air at about a hundred and twenty to a hundred and forty degrees. A heat pump is more like eighty-five to a hundred, and it moves more of it. So if the register feels lukewarm, that's normal.",
      "A heat pump doesn't burn anything to make heat. It moves heat that's already out there. ENERGY STAR says it can deliver up to three times more heat than the electricity it uses. Plain electric heat gives you exactly one. The catch is the cold: the colder it gets outside, the less heat it can deliver, and the less efficiently it does it, as on this example unit.",
    ] },
    { title: "Defrost: why it steams", paragraphs: [
      "Cold weather causes the next problem. To pull heat out of cold air, the outdoor coil has to run below freezing. So the moisture in the air freezes on the fins. Frost acts like insulation, and the coil can't pick up heat. So the control board runs a defrost. It shifts the reversing valve to the cooling position, so the hot gas goes to the outdoor coil and melts the frost. The outdoor fan stops, so the coil warms up faster.",
      "That's when steam pours off the unit. People think it's smoke. It's steam, and it's normal. Inside, the house coil just went cold, so the backup heat normally comes on, so the house doesn't get a blast of cool air. Defrost ends when the coil warms up to a set temperature, or when a time limit runs out, usually after a few minutes. Then the valve shifts back, the fan starts, and it's heating again.",
      "Older boards start a defrost on a timer: every thirty, sixty or ninety minutes of run time with a cold coil. Demand defrost watches the temperatures and only defrosts when it's needed. What's not normal is defrosting all the time, or ice building up over the whole unit.",
    ] },
    { title: "Backup heat and the balance point", paragraphs: [
      "Now the backup heat. The colder it gets outside, the more heat the house loses, and the less the heat pump puts out. The outdoor temperature where those two lines cross is the balance point. Above it, the heat pump carries the house alone. Below it, it can't keep up, so the heat strips come on as a second stage and add to it. For a code-built house, the Department of Energy says the balance point is usually well below forty degrees.",
      "Emergency heat is different. That's a setting you pick on the thermostat. It locks the heat pump out and runs only the backup heat. It's for when the outdoor unit has a problem, not for a cold night, because it costs a lot more to run. Some houses use a gas furnace as the backup instead. That's called dual fuel, and the two take turns instead of running together.",
    ] },
    { title: "Thermostat and the O/B wire", paragraphs: [
      "The thermostat runs all of it through a few small wires. Y runs the compressor. W, or aux, brings on the backup heat. And one wire runs the reversing valve: O or B. Most heat pumps energize the valve in cooling: that's O. Rheem and Ruud heat pumps energize it in heating: that's B. So the thermostat has a setting for it, and it has to match the unit. Get it backwards, and you get cold air when you asked for heat.",
      "And if the screen says aux during a defrost, that's normal too.",
    ] },
    { title: "Summer: cooling", paragraphs: [
      "Now summer. The thermostat goes to cool, and the valve shifts. Now the indoor coil is the cold one. As the house air goes through it, the coil pulls out heat, and it pulls out moisture. That water drips into the pan and runs down the drain. The hot gas goes outside, and the outdoor fan blows that heat up and away. In summer, a heat pump is simply an air conditioner.",
    ] },
    { title: "One year in this house", paragraphs: [
      "So here's one whole year in this house. Winter: heat pulled out of the cold air and carried inside, a defrost on the frosty mornings, and backup heat on the coldest nights. Spring, it barely runs. Summer, the valve flips, and the heat goes out. Fall, back to heat. One outdoor unit, two copper lines, an air handler and the ducts. It never makes heat. It just moves it, whichever way the house needs it.",
    ] },
  ],
  "hydronic-system": [
    { title: "This is a hot-water heating system, working", paragraphs: [
      "This is a hot-water heating system, with every part running. One flame in the basement heats every room in this house, and water carries the heat up to them. First, a quick trip around the loop. Then we'll build it, from the ground up.",
    ] },
    { title: "A quick trip around the loop", paragraphs: [
      "Follow the heat. It starts in the boiler, down in the basement. Gas burners heat the water inside it. Next to it, a tank and a few valves keep the pressure safe. Then a small pump, the circulator, pushes the hot water out the supply pipe, and up to the rooms. On the first floor, it runs through baseboard, under the windows. Upstairs, through cast-iron radiators. And down in the basement, through tubing buried in the floor. Each one hands its heat to the room.",
      "Then the cooler water comes back down the return, to the boiler, to be heated again. The same water, around and around, for years. Now let's take it all out, and build it from the ground up, one part at a time.",
    ] },
    { title: "The boiler (it doesn't boil the water)", paragraphs: [
      "We start with the boiler. And here's the first surprise: a hot-water boiler doesn't boil the water. It just heats it. Gas burners fire in the base. The flames heat cast-iron sections stacked above them, each one hollow and full of water, and the hot gases rise up between the sections, handing their heat to the water. A control turns the burner on and off to hold the temperature, and a separate high limit shuts it down if the water ever gets too hot.",
    ] },
    { title: "The vent and chimney", paragraphs: [
      "The gases that are left go up through a draft hood, into the vent pipe, and out the chimney. In this older style of boiler, they rise on their own, because hot gas floats.",
    ] },
    { title: "Why water: supply, return and the closed loop", paragraphs: [
      "Now the water needs a road. Why water? Because water holds far more heat than air. A pipe about as thick as your thumb can carry as much heat as an air duct the size of a shoebox. Hot water leaves the top of the boiler. That's the supply. It runs up to the rooms, gives away its heat, and comes back down cooler to the bottom of the boiler. That's the return. And it's a closed loop.",
      "The same water goes around and around, for years.",
    ] },
    { title: "The circulator (it doesn't lift the water)", paragraphs: [
      "On its own, hot water would barely drift through these pipes. So a circulator goes in: a small pump with its motor built right onto the pipe. And here's something people get wrong. This pump doesn't lift the water up to the second floor. In a closed loop full of water, the water going up is balanced by the water coming back down, so the pump only fights the friction of the pipes. For our house, that's about four gallons a minute.",
    ] },
    { title: "Water expands: the expansion tank", paragraphs: [
      "Now we fire it up, and we hit a problem. Heat water and it grows, about three percent on its way to a hundred and eighty degrees. In a closed, full loop, that extra water has nowhere to go, so the pressure shoots up. The fix is the expansion tank. Inside, a rubber diaphragm holds back a cushion of air. As the water grows, it pushes into the tank and squeezes that air a little, so the pressure only rises a little.",
    ] },
    { title: "The pressure relief valve", paragraphs: [
      "If the pressure ever does climb too far, the relief valve opens at thirty PSI and dumps water, so the boiler can't build up dangerous pressure. Nothing ever goes between the boiler and this valve, and its discharge pipe runs down toward the floor with no cap on the end. And if you ever see it dripping, check the expansion tank first. A tank that's lost its air cushion is the usual cause, not a bad valve.",
    ] },
    { title: "Fill valve and backflow preventer", paragraphs: [
      "Over the years, the loop loses a little water, so a fill line comes in from the house's cold water. The fill valve keeps the system topped up at a set pressure, and the backflow preventer right before it makes sure boiler water can never flow back into the drinking water.",
    ] },
    { title: "Air, the air separator and pumping away", paragraphs: [
      "Next problem: air. Fresh water carries dissolved air, and when it heats up, that air comes out as tiny bubbles. Bubbles mean gurgling, cold radiators, and a pump that can't move water. So right after the boiler, where the water is hottest, an air separator slows the water down, the bubbles rise, and an automatic vent lets them out. Now watch the order: boiler, separator, then the tank's tee, then the pump.",
      "Where the tank connects, the pressure doesn't change when the pump starts, because the pump can't push water into that air cushion. So the pump goes right after the tank, pumping away from it, and it raises the pressure everywhere else. Put the pump on the other side, and the pressure near it can drop so low that the air vents suck air back in.",
    ] },
    { title: "Finned baseboard", paragraphs: [
      "Up on the first floor, baseboard goes along the outside walls, under the windows, where the house loses the most heat. Inside the cover, hot water runs through a copper tube packed with thin aluminum fins. The fins heat the air, warm air rises out the top, and cool air from the floor slides in at the bottom, so the room's air keeps turning over on its own. And the cooler the water, the less heat each foot gives off.",
    ] },
    { title: "Cast-iron radiators (and steam)", paragraphs: [
      "Upstairs are cast-iron radiators. They warm the air moving over them, and they also send heat straight out to you, like the sun does. They're heavy and full of water, so they warm up slowly and keep giving gentle heat long after the boiler stops. Many radiators like these were first built for steam. A steam boiler actually boils its water. The steam rises to the radiators at very low pressure, gives up its heat, turns back into water, and drains home.",
      "And if one of these ever stays cold, think air first.",
    ] },
    { title: "Zones: zone valves and thermostats", paragraphs: [
      "One thermostat can't keep every room happy, so we split the house into zones. Each floor gets its own thermostat and its own zone valve. When a thermostat calls, its valve opens, and when it's fully open, a small switch inside tells the boiler and the pump to start. When every zone is satisfied, everything stops.",
    ] },
    { title: "Radiant floor heat in a concrete slab", paragraphs: [
      "Down in the basement, we're building the most comfortable heat of all: a radiant floor. Foam insulation goes down first, so the heat goes up instead of into the dirt. Then pex tubing in long loops. This pex has an oxygen barrier, so oxygen can't sneak through the plastic and rust the iron parts. The loops come back to a manifold, and the concrete gets poured right over them.",
      "Now the whole floor is the radiator, and it only needs warm water, because a floor should never feel hot under your feet. The boiler makes much hotter water, so this zone gets a mixing valve that blends it down. With a cast-iron boiler like ours, that also keeps the water going back to the boiler hot enough that its flue gases don't condense and eat away at the iron.",
    ] },
    { title: "Indirect water heater", paragraphs: [
      "The same boiler can heat the house's hot water, too. This is an indirect water heater. Boiler water runs through a coil inside it and heats the drinking water around it, but the two never touch. When someone takes a long shower, the tank gets the boiler's heat first, for a while. And a mixing valve on the outlet keeps the tap from running scalding hot.",
    ] },
    { title: "Outdoor reset", paragraphs: [
      "A small sensor on the outside wall tells the boiler how cold it is outside. On the coldest night, the boiler makes its hottest water. On a mild day, it makes cooler water and lets the rooms heat longer and gentler. That's outdoor reset: less heat wasted up the chimney, and steadier comfort.",
    ] },
    { title: "The modern boiler: mod-con", paragraphs: [
      "Many new homes use a modulating, condensing boiler, a mod con. Modulating means it can turn its flame down low instead of only on or off. Condensing is the clever part. Burning gas makes water vapor. If the water coming back to the boiler is cool enough, that vapor turns to liquid inside the boiler and hands over extra heat. If the water comes back too hot, it doesn't condense, and a field study found many mod cons missing that bonus for exactly that reason.",
      "That's why they love radiant floors and outdoor reset. Their exhaust is cool enough for plastic pipe, and the acidic condensate runs through a neutralizer on its way to the drain. So that's the whole system on a winter night. The pump sends the hot water away from the tank, to every zone that calls, and every part is there because of the one before it.",
    ] },
    { title: "The same idea in a commercial building", paragraphs: [
      "A big building runs on the same idea. Several large boilers share the load, big pumps push the hot water out to the coils in the air handlers, and the expansion tank, the air separator, the fill line and the relief valves are all still there, just bigger. That's how one flame in a basement heats a whole house.",
    ] },
  ],
  "ice-rink": [
    { title: "The whole ice rink, running", paragraphs: [
      "This is an ice rink, running. And every part of it is working to keep one inch of ice frozen. The ice. About ten miles of pipe under it. And a whole refrigeration plant next door. In the next minute, you'll see how it all works. Then we'll build one, from the dirt up.",
    ] },
    { title: "Follow the heat: how the system works", paragraphs: [
      "Follow the heat. Lights, warm air, and a few thousand fans all pour heat into the ice. It soaks down into the floor. Cold brine, salty water at about twenty degrees, runs through the pipes and picks that heat up. Pumps carry the brine to the machine room, through the chiller. In there, ammonia boils and pulls the heat back out. And the brine heads back to the floor, cold again.",
      "Compressors squeeze that ammonia into a hot gas, and the condenser on the roof throws the heat outside. Some of it gets saved, to keep the ground under the floor from freezing. That's the whole loop. Now, let's build it.",
    ] },
    { title: "Building it: the job and the ground", paragraphs: [
      "Here's the job. A sheet two hundred feet by eighty-five, about seventeen thousand square feet of ice, held around twenty-two degrees all season. And it starts with a floor that can live under frozen ice for years. We start with dirt. The crew digs out the pad and lays down compacted gravel and sand: a solid base that drains.",
    ] },
    { title: "Frost heave and the heated sub-floor", paragraphs: [
      "Here's the catch. Keep a floor frozen long enough, and the cold soaks down into the ground. Water in the soil freezes into layers of ice that keep growing, and they push the whole floor up. That's frost heave. One rink in Vancouver heaved three to eight inches, broke its pipes, and had to close.",
      "So the first pipes in this floor are heating pipes. Warm fluid runs through them in a layer of sand, about a foot below the ice floor, and keeps the ground underneath from ever freezing. And the heat for it? We'll get that for free later on.",
    ] },
    { title: "Insulation and vapour barrier", paragraphs: [
      "Hang on to that. On top of that goes rigid foam insulation: two layers, two inches each, with the joints staggered so the cold can't sneak through the seams. It keeps the cold up top and the warmth down below. Then a plastic vapour barrier, so moisture can't soak into that insulation.",
    ] },
    { title: "Ten miles of pipe: the grid and headers", paragraphs: [
      "Now the heart of the floor. One-inch plastic pipe, laid three to four inches apart, running the whole length of the rink. Each pipe goes out two hundred feet, turns around, and comes right back. In our floor that's a hundred and twenty-five loops. Add it all up and you get about ten miles of pipe.",
      "Every loop starts and ends at the same end of the rink, on two big headers in a trench. The supply header feeds the cold fluid out, and the return header collects it back. Then a steel mesh goes over the top of the pipes, so the concrete is strong.",
    ] },
    { title: "The concrete slab", paragraphs: [
      "Then the concrete: a slab about five to six inches thick, poured flat to within about three-sixteenths of an inch, with every one of those pipes cast inside it. Once it sets, those pipes are there for the life of the building. That's the rink floor. Everything above it is just water.",
    ] },
    { title: "Brine: what flows in the pipes", paragraphs: [
      "So what flows through those pipes? Not refrigerant. It's brine: salt water, usually calcium chloride, or in some rinks, glycol. Brine stays liquid far below thirty-two degrees, down to around minus five to minus ten. The pumps send it out at about fifteen to twenty-two degrees, depending on the ice you want. It soaks up heat from the slab and comes back a few degrees warmer. There's about nine thousand gallons of it, going around and around, all day.",
    ] },
    { title: "The ammonia machine room", paragraphs: [
      "Something has to pull that heat back out of the brine. That's the machine room. This rink runs on ammonia, the most common refrigerant in big rinks. And here's the key idea: the ammonia never leaves this room. It cools the brine, and the brine goes out to the floor.",
      "Follow one trip around. The warm brine flows through the chiller, a steel shell packed with tubes. Liquid ammonia boils around those tubes at about five degrees and pulls the heat out of the brine. The compressors suck that ammonia vapour away and squeeze it, and it leaves hot, over two hundred degrees. That hot gas goes up to the condenser on the roof, gives up its heat, and turns back into a liquid. Then it comes back down and does it all again.",
      "For a sheet this size, that's about a hundred and fifty to two hundred tons of refrigeration.",
    ] },
    { title: "Ammonia safety", paragraphs: [
      "Ammonia is excellent at moving heat, but it's toxic. So the machine room has ammonia detectors that sound an alarm and start a dedicated ventilation system. It matters. In 2017, in Fernie, British Columbia, ammonia leaked into the brine side of a rink's system and then into the room. Three workers died. That's why the rules for these rooms are strict.",
    ] },
    { title: "Where the heat goes (and how rinks reuse it)", paragraphs: [
      "Now remember all that heat we pulled out of the ice? It doesn't just disappear. The condenser on the roof sprays water over a coil full of hot gas, and the fans carry that heat away. But a smart rink keeps a lot of it. That hot gas can warm the fluid for those heating pipes under the floor. It can melt the snow the resurfacer scrapes up. It can preheat the resurfacer's water.",
      "One rink in Minnesota reuses about ninety-five percent of its waste heat. So the cold for the ice and the warmth for the building come out of the same machine.",
    ] },
    { title: "The building closes in, then the ice goes on", paragraphs: [
      "Before we can make ice, we need a roof over it. You can't hold a flat sheet of ice in the sun and rain, so the building goes up around the floor. Now the fun part. The crew starts the plant and pulls the slab down slowly, to about fourteen to sixteen degrees. Go too fast and the concrete can crack. Then water goes on in fine mists, about a thirty-second of an inch at a time, and each layer freezes almost instantly.",
      "And here's something most people don't know: ice isn't white. It's clear. The white is paint, a white powder mixed into water and sprayed on in three or four coats. It has to stay thin, so the cold from below still reaches the top. More fine mists seal the paint in. Then the lines get painted by hand, with a string for the straight lines and a cable for the circles.",
      "Seal again, and keep building, layer after layer, until the ice is about an inch to an inch and a half thick. The whole job takes two to four days and about twelve to fifteen thousand gallons of water.",
    ] },
    { title: "Why the ice is so thin", paragraphs: [
      "Why not just make it thicker? Because ice is an insulator. Every extra inch makes the compressors work harder, using roughly eight to fifteen percent more energy.",
    ] },
    { title: "The arena and everything that heats the ice", paragraphs: [
      "Then the boards go in, forty-two inches tall with the yellow kick plate along the bottom, and glass on top: eight feet at the ends, at least six along the sides. Then seats, lights and a scoreboard. And every one of those things is trying to melt the ice. The lights add heat. Thousands of fans add heat. Warm, damp air rolls across the surface.",
      "And the biggest one is often the roof itself: heat radiating down from the ceiling can be a quarter to a third of the whole load. So rinks hang a low-emissivity ceiling, a shiny aluminum fabric that barely radiates heat at all, so the ice doesn't feel the warm roof. One rink's energy bills dropped about thirty percent after putting one in. And newer LED lights put much less heat on the ice than the old lamps did.",
    ] },
    { title: "Humidity and the desiccant dehumidifier", paragraphs: [
      "Then there's the air. Cold ice plus humid air means fog over the ice, water dripping from the ceiling and freezing into bumps, and rusting steel. Moisture condensing on the ice also dumps more heat into it. So rinks keep the air dry, with a dew point around thirty-five to forty-five degrees.",
      "Many rinks use a desiccant dehumidifier. Inside, a wheel turns slowly. It's a honeycomb coated with silica gel. Arena air passes through one side and comes out dry. A heater dries out the other side of the wheel, like a clothes dryer, and that moisture gets blown outside. Big arenas often do the same job with very cold coils and a lot of air.",
    ] },
    { title: "How the ice resurfacer works", paragraphs: [
      "Now the machine everyone watches between periods. Most people call it a Zamboni, but that's a brand name. It's an ice resurfacer, and it does three jobs in one pass. At the back, a sharp blade shaves a thin layer off the top, and an auger carries the shavings up into the snow tank. Wash water can rinse the grooves, and it gets squeegeed back up.",
      "Then hot water, about a hundred and forty to a hundred and sixty degrees, goes down through a towel dragged behind, filling every scratch. That's about a hundred to a hundred and fifty gallons per flood, and it freezes into a brand-new skin of ice. Hot water flows out more evenly and bonds to the old ice. Some rinks do use cold, but hot is the norm.",
      "And the snow it scraped up gets dumped in a melt pit, warmed by that same waste heat from the plant.",
    ] },
    { title: "Game night: the whole system", paragraphs: [
      "So here's the whole rink on game night. Under the ice, brine at around twenty degrees runs through ten miles of pipe. In the machine room, ammonia pulls the heat out of that brine. On the roof, the condenser throws the heat outside, while recovered heat warms the ground under the floor and melts the snow. The ceiling keeps the roof's heat off the ice, the dehumidifier keeps the air dry, and between periods the resurfacer lays down a fresh layer.",
      "Every piece is there because of the one before it. And all of it is there so that an inch of ice stays hard.",
    ] },
    { title: "What a rink tech watches + the numbers", paragraphs: [
      "If you work on rinks, here's what you watch every day: brine supply and return temperatures, the ice surface temperature, which big arenas now scan with a thermal camera, and the ice thickness, because too thick wastes energy and too thin lets skates cut through. Then the compressors, the condenser, the ammonia detectors, and the daily logs.",
      "Here are the numbers to know for a hockey rink. Brine going out at around fifteen to twenty-two degrees. An ice surface around twenty to twenty-three degrees for the pros, and warmer for community hockey and figure skating. Air around fifty-five to sixty-three, with a dew point around thirty-five to forty-five.",
    ] },
    { title: "Ammonia vs CO2", paragraphs: [
      "And where rinks are going: most rinks today run ammonia and brine, and more and more new ones use CO2. Columbus got the NHL's first CO2 plant in 2023, and Washington followed in 2024. Different refrigerant, same idea: pull the heat out of the floor, and put it to work somewhere else.",
    ] },
    { title: "Concert night: the ice stays", paragraphs: [
      "One more thing you might not expect. When the arena hosts a concert or a basketball game, the ice usually doesn't come out. Crews cover it with insulated floor panels and keep the plant running underneath, holding the ice around twenty-four degrees. Some arenas only take the ice out once a season. So next time you watch a game, remember there's a whole refrigeration plant working under that ice the entire time.",
    ] },
  ],
  "inducer-runs-no-heat": [
    { title: "The inducer runs. The furnace is trying.", paragraphs: [
      "The inducer is running. So the furnace is trying. Then why won't it light? We've got another no-heat call. The customer says, \"I can hear something running in the furnace, but there's no warm air coming out.\" We walk into the mechanical room, and sure enough, there's a motor running. But the burners aren't lit.",
    ] },
    { title: "Don't blame the igniter yet", paragraphs: [
      "Now, if you're new to HVAC, it's tempting to think, \"The igniter must be bad.\" Maybe. But let's find out whether the furnace is even trying to ignite. We confirm the thermostat is calling for heat, and the control has power. Then we watch the sequence. The inducer starts. And that's where things stop. No glowing igniter. No gas valve opening. No flame.",
      "The igniter is cold. That could mean a bad igniter. Or it could mean the control never told it to glow. Those are two very different problems.",
    ] },
    { title: "The pressure switch is the report card", paragraphs: [
      "So what happens between the inducer starting, and the igniter coming on? Here's something that's easy to get backwards. The pressure switch does not start the inducer. The control starts the inducer. The pressure switch is the inducer's report card. Here's how it works. Before the call, the control checks that the switch is open. Then it starts the inducer. The inducer pulls a vacuum through the heat exchanger and out the vent. When that vacuum is strong enough, the normally open switch closes.",
      "Inside the switch, there's a flexible diaphragm. When the vacuum pulls on it hard enough, it bends, and a contact closes. Too little vacuum, and nothing moves. That closing is the proof. Only then does the control move on to pre-purge, and the igniter.",
    ] },
    { title: "Why the control waits", paragraphs: [
      "And that's why a spinning motor doesn't prove anything. A motor can spin with a blocked vent. It can spin with a weak wheel. The control wants proof that the exhaust has a clear path out. Because the next step is to light gas. If the proof never comes, the control holds everything. Some controls flash a code. Some give up after a while. Either way, no gas. And that's a good thing. We never want gas burning in a furnace that can't vent.",
    ] },
    { title: "Two families of causes", paragraphs: [
      "So why might the switch never close? The causes fall into two families. Something blocks the air path. Or something lies about the pressure. Blocking the air path means a restricted flue or intake, a plugged inducer port, or a weak or dirty inducer wheel. Lying about the pressure means the tube that carries the vacuum to the switch is cracked, loose, kinked, or holding water. Or, rarely, the switch itself has failed.",
      "And on a ninety percent condensing furnace, a plugged drain or trap can stop the switch too.",
    ] },
    { title: "Where we start", paragraphs: [
      "So where do we start? With the control's diagnostic light. Many controls flash a code, and the manual tells you what it means. Here, it points to the pressure switch circuit. That code points the investigation. It doesn't replace it. Then we look at the vent and the intake. Then the tube. And then we measure. A manometer reads that vacuum in inches of water column. And every switch has its own closing point, printed right on it.",
      "If the inducer is making more vacuum than that, but the switch still won't close, then the problem is somewhere between the two.",
    ] },
    { title: "The finding: a cracked tube", paragraphs: [
      "The vent and intake are clear. But the tube from the inducer to the switch has a crack. That means the vacuum is leaking out before it ever reaches the switch. At the inducer, the manometer reads strong vacuum. At the switch, hardly anything. The difference is the leak. Think of a drinking straw with a hole in it. The inducer is doing its job. The switch simply isn't being told. We turn the power off, and replace the tube with the correct material.",
      "Then we measure again. This time the vacuum at the switch matches what the inducer is making.",
    ] },
    { title: "The retest", paragraphs: [
      "Now we run the call again, and watch each step. The inducer starts. The vacuum builds. The switch closes. Pre-purge. The igniter glows. The gas valve opens. The burners light, and the flame is proven. And the vacuum reading? Well past the closing point printed on the switch. Same furnace, same inducer, same switch. The only thing we changed was the tube. A little later, the indoor blower starts delivering heat. We're still not finished. We check the vent, the readings, and the whole heating cycle.",
      "And a qualified technician checks combustion with an analyzer. Because fixing one tube doesn't prove everything else is right.",
    ] },
    { title: "Safety and a homeowner note", paragraphs: [
      "One thing, and it matters. Never jumper or tape a pressure switch to make a furnace run. That removes the proof that exhaust is leaving the building, and the result can be carbon monoxide in the home. And a note for homeowners. From the ground, look at the vent outside. Check for ice, a nest, or leaves. Don't open the furnace.",
    ] },
    { title: "The lesson", paragraphs: [
      "Look at what we didn't do. We didn't replace the igniter. We didn't replace the control board. And we didn't bypass the switch. We followed the sequence to the step where it stopped, and tested what that step depends on. So when the inducer runs, and ignition never starts, don't assume the igniter is bad. Find out what the control is waiting for. The sequence tells you where to look. The measurements tell you what's wrong. And the pressure switch?",
      "It's the lock on the gas valve. We repair what it's telling us.",
    ] },
  ],
  "inside-40-ton-rtu": [
    { title: "Forty tons in one box", paragraphs: [
      "Forty tons of cooling. Close to three tons of steel. And every part that cools the building below it sits inside this one box on the roof. So let's open it up. We'll follow the air through it first, then the refrigerant, then the control panel that runs the whole thing. This is a packaged rooftop unit. Packaged means everything is built into one cabinet at the factory: the fans, the coils, the compressors and the controls.",
      "And every service door is on this one side, so a technician can reach the whole unit from here.",
    ] },
    { title: "Air in: hoods and economizer", paragraphs: [
      "Start at this end. One set of hoods is where outside air comes in. The other is where stale building air gets pushed out. Both are shaped to keep the rain out. Air from the building comes back up through the roof curb, into this first section. Right beside it is the outside air damper. The two dampers are linked. As the outside air damper opens, the return air damper closes. That lets the unit blend fresh air with building air.",
      "And when it's cool enough outside, that damper can open all the way and cool the building with outdoor air alone. That's free cooling, and the part doing it is called the economizer. Pulling in that much outside air would pressurize the building. So two exhaust fans switch on to let air back out. By default, they start once the outside air damper is a quarter of the way open.",
    ] },
    { title: "Filters, coil and drain pan", paragraphs: [
      "Next come the filters. Seventeen of them on this unit, each one four inches deep. All of the air passes through them before it reaches the coil. Behind the filters is the evaporator coil: five rows of copper tubes, threaded through thin aluminum fins. Cold refrigerant inside those tubes pulls heat and moisture out of the air. The water that condenses on the fins drips into a sloped pan and drains away.",
      "That drain needs a trap, because the fan just past the coil is pulling on this section. Without a trap, air gets sucked in through the drain, and the pan can't empty properly. Feeding the coil is the expansion valve. It meters liquid refrigerant into the tubes, holding the flow back just enough that only vapor leaves the coil on its way to the compressors.",
    ] },
    { title: "Supply fan and drive", paragraphs: [
      "Then the supply fan: a belt-driven centrifugal fan on a twenty horsepower motor. On this job it's set up to move fifteen thousand cubic feet of air a minute. It pulls air through the filters and the coil, then pushes it on toward the building. Its speed comes from this drive, a variable frequency drive. This unit feeds VAV boxes: the dampers that open and close for each zone of the building.",
      "As they move, the drive speeds the fan up or slows it down to hold a steady pressure in the duct. And if the drive ever fails, a pair of bypass contactors can run the fan straight off the line at full speed, so the building still gets air.",
    ] },
    { title: "Air out", paragraphs: [
      "This next section would hold a heater on other versions of this unit. This one is cooling only, so the space is empty. The cool air turns down here, through an opening in the base, into the supply duct.",
    ] },
    { title: "Three compressors, five steps", paragraphs: [
      "That's the air. Now the refrigerant, starting at the compressors. There are three scroll compressors here, all on one refrigerant circuit: one eight-ton and two thirteen-tons. Running them in different combinations gives the unit five steps of cooling, from about a quarter of its capacity, all the way up to full. Because the three share one oil system but aren't the same size, the small compressor has a restrictor in its suction line. It keeps the oil level even between all three.",
      "If that compressor is ever replaced, the restrictor has to be checked against the new one. Each compressor also has two safety switches on its discharge line: a high pressure switch and a discharge temperature switch. If either one opens, it breaks the circuit to that compressor's contactor, and the compressor stops.",
    ] },
    { title: "Condenser coil and fans", paragraphs: [
      "The compressors pump hot, high pressure refrigerant gas to the condenser coil, an all-aluminum microchannel coil. Four fans on the roof pull outdoor air through it and blow the heat straight up. As the gas gives up its heat, it condenses back into a liquid. That liquid runs through a filter drier, back to the expansion valve, and the loop starts again. The fans don't all run at once, either.",
      "The controller switches them on in steps, based on how many compressors are running and how warm it is outside.",
    ] },
    { title: "Refrigerant leak sensor", paragraphs: [
      "One more thing about the refrigerant. This unit uses R-454B, which is mildly flammable. So there's a leak sensor in the air section. If it picks up refrigerant, the controller shuts the compressors off and runs the supply fan to dilute it.",
    ] },
    { title: "The control panel", paragraphs: [
      "Last stop: the control panel, right above the compressors. Power comes in through the disconnect. The handle on the outside of the door shuts off power to the unit, and it can be locked off before anyone works inside. But remember, the wires feeding the disconnect are still live. Next to it is a phase monitor. It checks the incoming three-phase power. If the phases are in the wrong order, or the voltage is out of range, it stops the unit from running.",
      "That matters, because a scroll compressor turning backwards won't pump. These transformers step the line voltage down to low voltage control power for the boards and the control circuits. Here are the contactors. Each one is a heavy-duty switch. When the controller energizes its coil, the contacts pull in and power flows to a motor. Three of these are for the compressors, and three are for the condenser fans. And this is the brain: the unit controller.",
      "It reads the sensors, decides what the unit should do, and switches the outputs. It talks to the fan drive over a data link, and on this unit, to the building's automation system as well.",
    ] },
    { title: "How the controller decides", paragraphs: [
      "So here's how it all works together on a mild day. The supply fan runs to hold duct pressure. If the outside air is cool enough, the economizer goes first. Only when the outside air damper is wide open, and the fan has been at full capacity for five minutes, does the controller add a compressor. Then one step at a time, and every compressor has to stay off for at least three minutes before it can start again.",
      "Air in one end, heat out the top, and one controller deciding every step.",
    ] },
  ],
  "lights-then-shuts-off": [
    { title: "Lights, then quits: the answer", paragraphs: [
      "Your furnace lights. A few seconds later, the flame goes out. That's a furnace with a flame it can't prove. And the part that proves it is this thin metal rod sitting in the flame. The flame sensor.",
    ] },
    { title: "How a flame proves itself", paragraphs: [
      "The flame sensor has one job: to tell the control board the burners really are lit. It doesn't measure heat. It uses the flame itself. A flame isn't just hot. It conducts electricity. Think of it as a very thin, very temporary wire made of burning gas. When the flame wraps around the rod, a tiny direct current can flow through it, from the rod to the burner.",
      "And because the burner is so much bigger than the rod, more current flows one way than the other. The control reads that as a signal. A few microamps. On a Goodman-style control like this one, about one to four. No flame, no current. And no current means the control has no proof, even if the burners are blazing right in front of it. So within a couple of seconds, it closes the gas valve. Then it waits, clears the chamber, and tries again.",
      "On this control, three tries, and it locks out. That's the blinking light on the board. And the blower never starts, because on this furnace it waits thirty seconds, and the flame never lasts that long.",
    ] },
    { title: "Check this before you replace anything", paragraphs: [
      "So, new flame sensor? Not yet. That's the common mistake. The other one is going straight for the gas valve. But the valve opened. Gas got to the burners, enough to light them. So the valve is probably not where this starts. And notice what's already ruled out. It lit, so it has power. The board ran every step up to the flame. And the vent isn't blocked, or the pressure switch would have stopped it before the igniter ever glowed.",
      "A weak flame signal has three possible causes. One, the flame itself, if low gas pressure or a draft problem leaves it lazy. Two, the path the current takes back, which means a poor ground, or the hundred-and-twenty-volt supply wired backwards. Three, the sensor itself, coated or out of position. So you look at the flame first. Then you measure. A technician measures flame current with a meter in series with the sensor lead, with line voltage present.",
      "That's work for a qualified person, and it starts by proving the meter on something known. On this call, the flame looks normal, and the ground and the polarity check out. But the signal is below what this control calls for. Now the sensor is the best suspect.",
    ] },
    { title: "Clean the flame sensor", paragraphs: [
      "Power off, and out it comes, carefully. That igniter next to it is fragile. And look at that. A film on the rod, right where the flame touches it. It builds up over seasons of running, and a coating like that is an insulator. It gets in the way of the current. Clean it the way the manufacturer says, with a fine abrasive, not a file, and put it back with the connection snug.",
    ] },
    { title: "The retest, step by step", paragraphs: [
      "Now run the call again, and watch every step. The inducer starts. That's the small fan that pulls air through the heat exchanger and out the flue. The pressure switch feels that pull and closes, which is the furnace proving the exhaust has somewhere to go. A short purge. The igniter glows. The gas valve opens, and the burners light. And this time, the flame stays. The signal is inside the range.",
      "Thirty seconds, and the blower starts, and the air at the register comes up warm. Let the call end. Watch the flame go out, and the blower finish its off-delay. Now it's fixed.",
    ] },
    { title: "One honest note", paragraphs: [
      "One honest note. A clean sensor fixes the common case, not every case. That's why the ground, the polarity and the flame itself stay on the list, and why you measure before you touch anything, and again after. If you're the homeowner, your lane is the filter, the breaker, the furnace switch and the thermostat batteries. Measuring a flame signal belongs to a technician, and nobody should ever bypass a safety to make a furnace run.",
      "And a furnace that never lights at all is a different problem, earlier in that same sequence. That's the next lesson.",
    ] },
  ],
  "mini-split": [
    { title: "A mini split, working", paragraphs: [
      "This quiet white box on the wall is cooling this whole room, with no ductwork at all. Just two small copper pipes through a hole in the wall. So what's actually inside it?",
    ] },
    { title: "The whole idea, simple", paragraphs: [
      "Before we open it up, here's the whole idea. There are two halves: the head on the wall, and the outdoor unit. The head pulls in warm room air and blows it across a cold coil. That coil is cold because refrigerant is boiling inside it, soaking up the room's heat.",
      "The refrigerant carries that heat out through the wall, in a little copper line. Outside, a compressor squeezes it hot, and a fan blows the heat away. Then the refrigerant comes back in, cold again, and does it all over. In winter, the whole thing runs backwards, and it carries heat from the outside air into your room.",
      "That's the whole system. So in this lesson, we'll take apart the head, the pipes through the wall, and the outdoor unit, and follow the refrigerant through every part. Let's open it up.",
    ] },
    { title: "Inside the wall head", paragraphs: [
      "The front panel lifts right up, and the first thing you see is the filters. They're just fine mesh, and they slide out so you can rinse them in the sink. Here's the trick most people miss: the air goes in the top, not the front.",
      "It comes through the filters, then through the coil, and only then does it reach the fan. The coil is copper tubing, threaded through hundreds of thin aluminum fins. And it's folded in sections, like a tent over the fan, so it fits a lot of surface into a small box. Now the fan. It isn't a propeller, and it isn't a squirrel cage. It's a cross-flow fan, a long drum almost the whole width of the head.",
      "Air goes in one side of the drum, across the blades, and out the other side, in one wide, gentle sheet. So why are these heads so quiet? Because the air leaves in that wide, slow sheet instead of a fast, noisy jet. A small motor turns it from one end, and a bearing holds the other end. At the outlet, a long louver aims the air up and down, driven by its own little stepping motor.",
      "Behind it, a row of small vanes aims it left and right. In cooling, that coil runs colder than the air's dew point, so water condenses right on the fins. It drips into a drain pan, and flows out a drain hose, downhill, by gravity. There's no pump in a typical head, so that hose has to slope down the whole way. In the corner is the brain of the head, a small control board.",
      "It reads two temperature sensors: one in the air coming in, and one clipped right onto the coil. And here's what's not in the head: no compressor, and no expansion valve. On most of these, it's just a coil, a fan, and two pipe connections.",
    ] },
    { title: "The pipes through the wall", paragraphs: [
      "The head hangs on a metal plate screwed to the wall. Behind it, everything goes outside through one hole, about three inches across. The hole slopes down toward the outside, so water can never run back into the wall. Through it runs one taped bundle. The small copper line is the liquid line. The bigger one is the gas line. Each one has its own foam insulation, because both run cold at times. The drain hose rides on the bottom of the bundle, always.",
      "And a cable carries power and signals between the two units. The power usually comes from the outdoor unit. At each end, the copper is flared into a cone and clamped with a flare nut. There's no solder and no flame. Installers tighten them with a torque wrench, to the number in the manual, holding the fitting with a second wrench. Before the refrigerant goes in, the lines are pressure tested, and then a vacuum pump pulls out the air and moisture.",
      "A typical target is about five hundred microns, and it has to hold there before the valves open. Why so deep? Moisture left inside can freeze in the valve, or turn the oil acidic and eat the compressor from the inside. That's work for a certified tech, because it means opening the refrigerant system.",
    ] },
    { title: "Inside the outdoor unit: compressor, inverter, expansion valve", paragraphs: [
      "Outside, the box looks simple: one big fan, blowing out the front. The coil wraps around the back and the side, so the fan pulls air through it and pushes it out the front. A metal wall splits the box in two. The fan lives on one side. On the other side is the part that does the real work. This is the compressor, and in a small mini split it's usually a rotary.",
      "Inside the shell, an electric motor spins a shaft, and at the bottom of that shaft is the pump. It's a round chamber, with a steel ring rolling around inside it. Think of a coin rolling around the inside of a cup. The shaft spins in the center, and an off-center lobe on it pushes the ring around the wall. A flat blade, called the vane, presses against the ring and splits the space in two.",
      "Watch both sides of the vane at the same time. On one side, the pocket grows and pulls cool gas in. On the other side, the last pocket shrinks and squeezes. When it's squeezed hot enough, it pops open a little valve and blows out into the shell.",
      "So the whole shell is full of hot gas, and it runs hot to the touch. That's normal, not a sign of trouble. And this can beside it is the accumulator. It catches any liquid coming back, because a rotary can't pump liquid without getting damaged. Fewer moving parts than a piston compressor, smooth, and quiet. That's why small systems love them. Now the part that makes a mini split different from an old air conditioner: the inverter.",
      "An old compressor is either full speed or off. An inverter can run it fast, slow, or anywhere in between. First, the board turns the power from your wall into direct current, and stores it in these big capacitors. Then a power module chops that back into a brand new signal, at whatever speed the compressor needs. So when the room is almost at temperature, the compressor just slows way down, instead of slamming off and back on.",
      "That's the biggest reason these things are so efficient, and so quiet. Those capacitors can hold a dangerous charge even after the power's off, so service manuals tell you to let them drain first. The power module gets hot, so it's bolted to this aluminum heat sink, cooled by the same outdoor fan. Next, the liquid line runs through this little valve: the electronic expansion valve. Most people would look for it in the head, but on a mini split it's out here.",
      "The black coil on top is a tiny stepping motor. It turns a screw that moves a needle in and out of a hole, in hundreds of tiny steps. Squeeze the refrigerant through that small hole, and its pressure drops so fast it starts boiling ice cold. The board moves that needle all day long, to feed the coil just the right amount.",
      "And when the unit first gets power, it drives the needle all the way shut to find its starting point. That faint clicking you hear is the valve. This is the reversing valve. It swaps which coil gets the hot gas, so the system can heat instead of cool. The compressor never runs backwards. Only the path changes.",
      "In winter, the outdoor coil can frost up, so the unit stops the fans, flips this valve, and sends hot gas outside for a few minutes to melt it. We go deep on reversing valves and defrost in our heat pump video. Finally, the sensors. You'd think a box this simple runs on one thermostat, but little temperature sensors called thermistors are clipped all over it.",
      "One reads the outdoor air, one the outdoor coil, one the hot gas leaving the compressor, and one the heat sink. The board uses all of them, plus the two in the head, to decide compressor speed, valve position, fan speed, and when to defrost.",
    ] },
    { title: "Follow the refrigerant: cooling and heating", paragraphs: [
      "Now watch the whole loop at once, in cooling. It starts at the compressor, leaving as hot, high-pressure gas. It goes through the reversing valve, to the outdoor coil. The fan blows across the coil, the gas gives up its heat outside, and it turns into a warm liquid. That liquid goes through the expansion valve, drops in pressure, and comes out ice cold. It runs in the small line, through the wall, to the head.",
      "In the head's coil, it boils, pulling heat out of the room air. Now it's a cool gas, and it travels back out the big line, through the reversing valve, to the compressor. Around and around. Now winter. The reversing valve slides over. The hot gas goes up the big line to the head first, and the head's coil heats the room. The outdoor coil becomes the cold one, and pulls heat out of the outside air, even when it feels freezing out there.",
      "Same parts, same pipes, just running the other way.",
    ] },
    { title: "Why they're efficient + multi-zone", paragraphs: [
      "So why do people love these? First, no ducts. Ducts running through a hot attic leak air and pick up heat. A mini split puts the cold right where you need it. Second, the inverter. Instead of blasting on and off, it runs slow and steady most of the day. And you're not stuck with one room. A multi-zone system runs several heads from one outdoor unit, and each room gets its own temperature.",
    ] },
    { title: "What goes wrong", paragraphs: [
      "The most common problem is just dirt. Skip the filters, and the coil and that fan drum get coated. On a damp coil, that turns into mold, and you can smell it the moment the unit kicks on. A drain hose that's kinked, plugged, or not sloped downhill sends water right down the wall. If a light on the head starts blinking a pattern, that's the board reporting a fault, often a sensor, and the code is in the service manual.",
      "And a slow leak at a flare shows up as poor cooling, frost in odd places, and an oily spot on the fitting.",
    ] },
    { title: "Recap", paragraphs: [
      "So the next time you see that little box on the wall, you'll know what's inside. A rolling compressor, an inverter that changes its speed, a needle valve moving in tiny steps, and a fan shaped like a drum, all working so this room stays cool.",
    ] },
  ],
  "read-any-schematic": [
    { title: "The diagram looks like a mess", paragraphs: [
      "Pull the panel off almost any air conditioner, and you'll find one of these. A wiring diagram. And yeah, it looks like a mess. But watch this. Same parts. Same wires. I just straightened them out. That's called a ladder diagram, and it's how the wiring in almost every HVAC unit gets drawn. A ladder only has three rules. Learn them, and you can read this one, and pretty much any one you open after it.",
    ] },
    { title: "Rule 1: power has two sides", paragraphs: [
      "So let's wipe the page and build it from nothing. Rule one. Power always has two sides. Here they're called L1 and L2. That's the 240 volts coming into the unit. I'll make one side red, and the other side blue. Now put something between them. This circle is the compressor. It's touching red on one side and blue on the other, so it runs. That's the rule. Nothing runs unless it's connected to both sides.",
      "Now, this is alternating current, so it's really pushing back and forth sixty times a second. But tracing it one way, red to blue, is how techs read a drawing.",
    ] },
    { title: "Rule 2: one load, the rest are switches", paragraphs: [
      "Rule two. Every rung of the ladder has one load, and everything else on it is a switch. The load is the part that does the work. A motor. A coil. A light. So let's cut a switch into this rung. With it open, red stops right there. And blue fills in from the other side, so the compressor has blue on both sides. No difference, no work. Close it, red gets through, and it runs. Open it, and it stops.",
      "So on any rung, you ask two things. What's the load? And what switches are in its way? That's all reading a rung is.",
    ] },
    { title: "The second ladder: 24 volts", paragraphs: [
      "Most units have a second, smaller ladder. This is a transformer. It takes the 240 and steps it down to twenty-four volts. Same rule. Two sides. This one's called R, and this one's C, for common. Twenty-four volts is the control side. It's what the thermostat uses to tell the unit what to do.",
    ] },
    { title: "The control rung, and why it is drawn open", paragraphs: [
      "Here's a rung on that ladder. Start with the load. This circle is a coil. It's a small pressure switch, there to protect the compressor. Notice the thermostat is drawn open, and the pressure switch is drawn closed. That's how each one sits with the power off, like a part sitting on a shelf. Every schematic is drawn that way. Everything off.",
    ] },
    { title: "Rule 3: same name, same part", paragraphs: [
      "Rule three. Same name, same part. That coil is labeled CC. Now look up top. That switch was never a hand switch. It's a set of contacts, and it's labeled CC too. So is this one, on the other side. They're all one part. A contactor. With no power on the coil, the contacts sit open, and the compressor's off. On the drawing, they're on different rungs. Even different voltages. The name is what ties them together.",
      "And the legend on the diagram tells you what each name stands for.",
    ] },
    { title: "Watch it all run", paragraphs: [
      "Now watch it all work. The house warms up, and the thermostat closes. Red goes through the thermostat, through the pressure switch, and reaches the coil. Blue's already waiting on the other side. So the coil pulls in. Up top, both contacts close, and the compressor runs. A small ladder, switching a big one.",
    ] },
    { title: "Your turn: find the open switch", paragraphs: [
      "Now you try. One thing first. A real drawing is paper. It can't move. So I'm putting every switch back the way it's printed. From here, only the colors tell the truth. The thermostat's calling for cooling. But the compressor isn't running. Which switch is actually open?",
      "Red goes straight through the thermostat. So it's closed, even though it's printed open. And red stops at the high pressure switch. That's your open switch, even though it's printed closed. And see how blue reaches all the way back to it, right through the coil? Nothing's flowing, so that whole side sits at blue.",
    ] },
    { title: "What a meter shows you", paragraphs: [
      "That's exactly what a meter shows you. It reads the difference between two points. Across the thermostat. Red and red. Zero volts. Across the pressure switch. Red and blue. Twenty-four volts. So with a meter, you're just hunting for the switch with red on one side and blue on the other. Why it opened is your next question. But now you know right where to look.",
    ] },
    { title: "Back to the diagram", paragraphs: [
      "So here's that mess from the start. Same parts. Same wires. Only now you can see the two sides, the load, and the one open switch. A real drawing adds more rungs. A fan motor. A capacitor. More safety switches. They all follow the same three rules. And when you're ready to try them on a full rooftop unit, that lesson's next.",
    ] },
  ],
  "reciprocating-compressor": [
    { title: "The answer: a piston pump for refrigerant", paragraphs: [
      "A reciprocating compressor works like a car engine run backwards. A piston slides down a cylinder and pulls refrigerant vapor in. Then it slides back up and squeezes it, until the pressure pushes it out the top. One trip down and back, every turn of the crankshaft.",
    ] },
    { title: "The parts that do it", paragraphs: [
      "The crankshaft turns. A connecting rod links it to the piston, so the spinning shaft becomes the piston sliding up and down. On top of the cylinder sits the valve plate, with two kinds of thin steel flaps called reeds. One lets gas in. One lets gas out.",
      "Here's the part people get wrong. Nothing opens those valves on a timer. There's no cam. Pressure does it.",
    ] },
    { title: "One stroke, slowly", paragraphs: [
      "Watch one stroke. The piston moves down. Pressure inside the cylinder drops below the suction line, and the suction reed is pushed open. Vapor pours in. At the bottom, the piston turns around. Now the pressure in the cylinder climbs, the suction reed slaps shut, and for a moment both valves are closed. That's the squeeze.",
      "When the pressure in the cylinder climbs past the pressure in the discharge line, the discharge reed is pushed open and the hot gas goes out. One small thing it never gets rid of: a little gas stays trapped between the piston and the plate at the very top. On the way back down, that gas has to expand before new vapor can come in.",
    ] },
    { title: "What kills them on a service call", paragraphs: [
      "Now the part that matters on a service call. A piston can squeeze gas. It cannot squeeze liquid. If liquid refrigerant or oil gets into the cylinder, the piston slams into something that won't give. That breaks valves, blows gaskets, and strains the rods. That's called slugging.",
      "Liquid gets there two ways. While it's off, refrigerant drifts into the cold compressor and soaks into the oil. On start-up it boils out, the oil foams, and the compressor pumps its own oil away. That's a flooded start. While it's running, liquid can come back down the suction line: a dead fan, dirty filters, or a bad expansion valve setting. That washes the oil off the cylinder walls.",
      "The fixes go together. A crankcase heater fights the drift while it's off. A suction accumulator catches liquid while it runs. One without the other is half the job. And if a compressor runs but barely cools, with pressures that won't pull apart, broken or leaking valves are on the list.",
    ] },
    { title: "Two ways they're built", paragraphs: [
      "Small ones are welded shut. Motor and pistons sealed in one steel shell. The returning suction gas flows around the motor to cool it before it reaches the cylinders. You can't open it in the field. Bigger ones are bolted together. These are semi-hermetic. You can pull the heads and replace a valve plate or a piston right on the job.",
      "Some of those can even shut off a pair of cylinders when the load is light. A solenoid on the head blocks the suction to that bank, and those cylinders just stop pumping.",
    ] },
    { title: "Next lesson", paragraphs: [
      "A reciprocating compressor pushes gas one bite at a time. A scroll does it in one smooth, continuous squeeze, and that lesson is next.",
    ] },
  ],
  "rtu-cooling-to-heating": [
    { title: "Can this unit heat?", paragraphs: [
      "How do you switch a big rooftop unit from cooling to heating? On many units, a signal from the building tells the controller to change over. But this forty-ton unit has nothing to change over to. This unit cools only. So let's find where the heat would go, see how a heating model changes over, and then watch what this unit's controls decide instead.",
    ] },
    { title: "Reading the model number", paragraphs: [
      "Start with the model number. On this family of units, the first two letters tell you the heat. TC means cooling with no heat. TE adds electric heat. And YC adds natural gas heat. The ninth digit is the heating capacity. On this unit it's a zero. No heat.",
    ] },
    { title: "The empty heat section", paragraphs: [
      "Inside, the cabinet still has a section for a heater, right here, between the supply fan and the compressors. On a gas or electric model, the heater sits in this space. On this unit the section is empty. Air from the supply fan simply passes straight through it on the way to the supply duct.",
    ] },
    { title: "How heating models change over", paragraphs: [
      "So how would a heating model change over? Units like this control discharge air, the temperature of the air leaving the unit. And the controller has a changeover input. When that input is open, it asks for cooling. When it's closed, it asks for heating. The building automation system can send its own heat or cool request, and the controller weighs the two to pick the mode. One rule never bends: the main heat never runs at the same time as the compressors.",
      "Some heaters need full airflow. For those, the controller switches on a relay output that tells the VAV boxes, the dampers that feed air to each room, to open up while it heats. A heating model can even heat in the middle of a cooling day. If a critical room drops three degrees below its daytime warm-up setpoint, the unit switches to heat until that room recovers, then goes back to cooling. On this unit, there's no heat for any of that to run.",
      "Heating modes like morning warm-up only exist when heat is set up in the controller.",
    ] },
    { title: "What this unit does instead", paragraphs: [
      "Here's what it does instead. In cooling, the controller holds the air leaving the unit at a discharge air cooling setpoint. To get there, it uses outside air through the economizer, and the three compressors. To do that, the controller has to sense two temperatures. The discharge air sensor, which this kind of control requires. And for the decisions that depend on the room, a valid space temperature reading. Down in the building, VAV boxes open and close to keep each room comfortable.",
      "As they do, the pressure in the duct rises and falls, and the supply fan speeds up or slows down to hold the duct static pressure setpoint. That setpoint for the air leaving the unit can move, too. With discharge air reset turned on, the controller can raise it as the weather cools off. In the manual's own example, a fifty degree setpoint becomes fifty-two and a half when it's eighty degrees outside.",
    ] },
    { title: "The schedule: unoccupied, override, pre-cool, night purge", paragraphs: [
      "The other big decision is the schedule. Usually a building controller sends the unit an occupied or unoccupied request on a time-of-day schedule. A contact closure wired to the controller can also put it into unoccupied control. When the building is unoccupied, this unit normally sits off. But if the space warms up past the unoccupied cooling setpoint, it starts unoccupied cooling, with no outside air for ventilation, until the space is four degrees below that setpoint. Then it cycles off again.",
      "If people come in after hours, a timed override can put it back in occupied mode for a set length of time. That request can come from the building system, or from a button on some room sensors. And when the schedule switches to occupied on a warm morning, it can pre-cool.",
      "If pre-cool is turned on and the space is more than a degree and a half above the pre-cool setpoint, it cools with the outside air damper at zero until the space reaches that setpoint. And there's night purge. When the building system commands it, the unit flushes the building with outside air alone. The compressors stay off, and the controller moves the outside air damper to hold the discharge air cooling setpoint.",
    ] },
    { title: "Recap", paragraphs: [
      "So on this unit, changing modes is never cooling versus heating. It's occupied or unoccupied, outside air or compressors, and how hard the supply fan has to work. Any heat this building needs has to come from somewhere else. If you haven't seen everything inside this unit yet, the full tour is the lesson to watch next.",
    ] },
  ],
  "rtu-fails-at-3pm": [
    { title: "The three o'clock trip", paragraphs: [
      "Here's one that catches a lot of technicians off guard. A forty-ton rooftop unit, and every afternoon, right around three, it shuts its compressors down. Facilities resets it, it runs fine all night, runs fine all morning, and the next day at three it does it again. Twelve days in a row. Facilities has gotten very good at pressing reset. The screen says comp one tripped on high pressure. So naturally, everyone's looking at compressor one.",
      "But a compressor doesn't decide to make too much pressure at three o'clock. Something else on this roof is making that pressure, and it only shows up when it's hot out and the building is full. So let's put gauges on it and watch what actually happens. Because the part that's broken isn't anywhere near that compressor.",
    ] },
    { title: "What the screen is really telling you", paragraphs: [
      "Doors off. Three scroll compressors, all on one refrigerant circuit, and the controller brings them on in stages as the building asks for more cooling. Each one has its own high-pressure switch up on its discharge line, and that switch is wired in series with the compressor's own contactor coil. So when the pressure gets too high, whichever switch opens first drops its compressor, the controller sees that compressor stop, and it names it on the screen. Comp one.",
      "They all see the same pressure, so which one wins that race is basically a coin toss. Then the controller takes the whole circuit down for fifteen minutes, lets the pressure fall, and tries again. Four of those in one call for cooling and it locks out and waits for a human. That's the twelve days. Not a bad compressor.",
      "A unit that keeps hitting the same pressure wall at the same time of day, when the sun is on the coil and the building is full. Now, the first thing a lot of people would say is overcharge. Somebody topped it off in the spring, and on a hot afternoon that extra refrigerant has nowhere to go. Fair theory. But you can't check charge with the circuit down, so that has to wait fifteen minutes.",
      "In the meantime, let's look at the things we can look at.",
    ] },
    { title: "The two easy answers", paragraphs: [
      "My own first guess was the coil. Sun side of a condenser coil bakes dirt on, the fins stop breathing, and you only find out when the coil is working its hardest. Except this one's spotless. Clean fins, end to end. Not it. Second easy answer: the economizer. If that outdoor-air damper were stuck open, it'd be pulling hundred-degree air into the building and the unit would be chasing it all afternoon.",
      "It's sitting at minimum, right where it should be when it's this hot out. So the coil's clean, the outside air is shut, and it still trips. Fifteen minutes is nearly up. Gauges on.",
    ] },
    { title: "What the gauges say", paragraphs: [
      "There it comes back. Suction one thirty-five, head three eighty. That's right on the curve for this outdoor temperature, so at this moment there's nothing wrong with this unit at all. But the building is warm from the shutdown, so it's going to ask for everything. Second compressor. Third compressor. And the head pressure starts walking up. Four forty. Now's the time to check charge, with all three running. Liquid pressure says the condensing temperature is one twenty-eight. The liquid line itself reads one sixteen.",
      "Twelve degrees of subcooling, and Trane wants eight to sixteen. The charge is right. Cross that one off. And keep watching the suction gauge, because it's the whole clue. Four eighty on the head. Five hundred. And suction hasn't moved. Still one thirty-five. Think about what that means. The low side of this system is perfectly happy. The compressors are making heat exactly the way they should. Everything that's wrong is on the high side. This unit isn't making too much heat.",
      "It's failing to get rid of it. And there's trip number two. Two more and it locks out, and somebody comes up here with a reset.",
    ] },
    { title: "Into the coil", paragraphs: [
      "So where does the heat go? Through the coil, and out the top, through four condenser fans. Let's follow it. Four fans. Three of them are a blur. One of them is standing still. And it's worse than a fan that isn't helping. Put your hand over it and you'd feel the air going down.",
      "The three live fans push hot air up, and some of it gets pulled straight back down through the hole where this one should be, and runs through the coil a second time. So why has nobody noticed a dead fan for weeks? Because this unit doesn't run all four fans most of the day. Fan one runs whenever the circuit runs. Fan two comes in early.",
      "Fans three and four only come on once it's past eighty degrees out and the unit is loaded up past stage two. The controller doesn't watch pressure to decide that. It reads outdoor temperature and counts stages, from a table. So this fan could have died a month ago, maybe two, and it didn't matter. Until the first hundred-degree afternoon with every compressor running. Here's the whole chain. Lose a quarter of your condenser air, the coil runs hotter. Hotter coil, higher condensing temperature.",
      "Higher condensing temperature, higher pressure. The pressure finds a switch, the switch drops the circuit, the controller waits fifteen minutes and tries again. Four times, and it gives up. And the screen says comp one.",
    ] },
    { title: "Motor, contactor, or wire", paragraphs: [
      "Finding the dead fan is the easy part. Now you have to find out why it's dead, and that's a short list: the motor, the contactor feeding it, or the wiring in between. Fans three and four run off the same contactor. If that contactor were dead, you'd have two still fans, not one. And it's pulled in. Twenty-four volts on the coil, line voltage out the bottom. The contactor's doing its job. Down at the motor plug: two-oh-eight, all three pairs.",
      "Power's getting all the way to the motor. Clamp it: zero amps, all three legs. Power's arriving and nothing is drawing it. Kill it at the disconnect, pull the plug, and spin the blade. It spins free, so it's not seized. Ohm the windings. Open on one. That's an open winding. It's the motor. Twelve days of resets, and a building with no cooling after three every afternoon, for a one-horsepower fan motor. That's the part that actually cost something.",
      "New motor in the fourth position, four blurs instead of three.",
    ] },
    { title: "Three eighty, every compressor on", paragraphs: [
      "Head's back at three eighty with every compressor running, right where the curve says it should be, and the lockout gets reset for the last time. So, was the screen lying for twelve days? No. It told the truth. Comp one was the first one to quit. It just wasn't the problem. That's the thing to carry down the ladder. When a unit trips on high pressure, the compressor is the one that stopped, not the reason it stopped.",
      "Before you blame the thing that makes the heat, go look at everything that's supposed to get rid of it. On a hot afternoon, that's where the answer usually is.",
    ] },
  ],
  "screw-compressor": [
    { title: "The answer: two meshing rotors", paragraphs: [
      "A screw compressor squeezes refrigerant between two meshing rotors. Gas gets trapped in the grooves between them, and as they turn, that pocket slides along the rotors and gets smaller. Smaller space, higher pressure. It's not pushing gas like an auger. The pocket is sealed, and it shrinks. That shrinking is the compression.",
    ] },
    { title: "Where it lives: chillers", paragraphs: [
      "You'll find screw compressors in chillers, the big machines that cool water for office buildings, hospitals and factories, both water-cooled and air-cooled. They're bigger than the scrolls you'll find in a house, and smaller than the giant centrifugals in the biggest plants.",
    ] },
    { title: "Cut open: the male and female rotors", paragraphs: [
      "Cut the housing open. Gas comes in at the motor end, flows right through the motor to cool it, and reaches the rotors. There are two of them. The male rotor has fat, rounded lobes. The female rotor has hollow grooves for those lobes to roll into, and it has more of them.",
      "The motor turns the male rotor directly. The male turns the female. They spin in opposite directions, with no gearbox.",
    ] },
    { title: "Follow one pocket", paragraphs: [
      "Follow one pocket. At the suction end, the rotors pull apart and vapor rushes into the opening groove. The lobe rolls past the edge of the inlet, and that vapor is sealed in. Now the rotors keep turning, and the pocket travels down their length toward the far end. The rotors mesh tighter and tighter behind it, so the space keeps shrinking. Same vapor, less room, higher pressure.",
      "At the far end, the pocket reaches the discharge port and the hot gas pushes out. There are no valves anywhere in that path. The rotors themselves open and close the ports. And there's always another pocket behind it, so the flow is smooth and steady, and the machine runs with very little vibration.",
    ] },
    { title: "Oil: sealing first", paragraphs: [
      "Oil is sprayed right into the rotors while they run. Its main job isn't lubrication. It's sealing. The rotors never quite touch the housing, and the oil fills those tiny gaps so the gas can't leak backward. It also carries away heat, and it lubricates. So the gas leaving the compressor is full of oil. That's why every screw system has an oil separator after it, catching the oil and sending it back.",
    ] },
    { title: "The slide valve and capacity", paragraphs: [
      "Most screws change capacity with a slide valve. It's a block that forms part of the wall right along the rotors. At full load, it covers the rotors. Slide it back toward the discharge end, and it opens a path, so part of the trapped gas spills back to suction before it gets squeezed. Less gas squeezed, less capacity.",
      "On shutdown it moves back to minimum, so the compressor always starts unloaded and pulls less current.",
    ] },
    { title: "What it means on a service call", paragraphs: [
      "If a screw won't load up, or won't unload, look at what moves the slide valve: a stuck piston, a bad solenoid, a clogged filter, or not enough pressure difference to push it. Most screw oil systems have no pump. The pressure difference between the high side and the low side pushes the oil around. That's one reason low pressure difference shows up in so many faults.",
      "Watch the oil. Oil lost out to the system, a low level, or a clogged filter all starve the bearings and the rotors. The oil heater keeps that oil warm while it's off, so refrigerant doesn't soak into it. And if you see water dripping off the motor terminals on a humid day, that can be normal. The motor sits in cold suction gas.",
    ] },
    { title: "Next lesson", paragraphs: [
      "The screw is one of five kinds of compressor you'll meet in this trade. The next lesson lines up all five.",
    ] },
  ],
  "scroll-compressor": [
    { title: "The answer: two spirals", paragraphs: [
      "A scroll compressor squeezes refrigerant between two spirals. One spiral never moves. The other one wobbles in a small circle, and that wobble is the whole machine. Gas gets caught in the gaps between them at the outside edge, and every wobble walks it toward the middle, into a smaller and smaller space. Smaller space, higher pressure.",
    ] },
    { title: "Where it lives", paragraphs: [
      "You'll find one in the outdoor unit of a lot of home air conditioners and heat pumps, sealed inside a steel shell. Cool vapor comes back from the house through the big line. The compressor raises its pressure and sends it out hot, on its way to the outdoor coil.",
    ] },
    { title: "Cut open: fixed and orbiting scroll", paragraphs: [
      "Cut the shell open. The scrolls sit at the top, the motor right under them, and the oil at the bottom. The top spiral is the fixed scroll. It's bolted in place. The one under it is the orbiting scroll. Now watch how it moves. It doesn't spin. Every point on it travels in the same small circle, so it always faces the same way. Like sliding a plate around on a table without turning it.",
      "That motion keeps the two spirals touching along a few lines. And between those lines are sealed pockets of gas, always in pairs, one on each side.",
    ] },
    { title: "Follow one pocket", paragraphs: [
      "Follow one pocket. It opens at the outer edge and vapor fills it. The orbit carries on, the opening closes, and now that vapor is trapped. Each orbit pushes the pocket further in. The walls close around it. The same vapor, in less and less room. That is the compression.",
      "At the center there's a port. The pocket reaches it and the hot, high pressure gas goes out the top. And here's what makes a scroll different from a piston. A new pocket is filling at the edge while another is squeezing in the middle and another is emptying at the center. All at the same time. The flow never stops and starts.",
    ] },
    { title: "What it means on a service call", paragraphs: [
      "Here's what that design tells you in the field. The top of the shell is the high side. The squeezed gas collects right under the top cap, so the top runs hot. That's normal. Everything below it, the motor included, sits in the cool suction gas coming back from the house.",
      "That returning gas is also what keeps the motor cool. Lose the charge, and the motor runs hot until its protector opens. Listen to it. A short click when it starts and another when it stops is normal: that's the spirals settling in, and a quick backspin at shutdown. Running, it should be a low, steady hum.",
      "A hum with no rotation, then silence, means it tried to start and couldn't, and the protector shut it off. A run capacitor is one of the first things to check. And if the shell is hot and two of the three terminals read open, give it time. The protector inside resets on its own as it cools, and on a hot compressor that can take an hour or more. Don't condemn it early.",
      "One safety rule: never run a compressor with its terminal cover off.",
    ] },
    { title: "What makes it orbit", paragraphs: [
      "The motor sits below, turning a shaft. On the end of the shaft is an off-center pin. The pin sits in the back of the orbiting scroll and drags it around in that small circle. Left alone, the scroll would just spin with the shaft. So there's a part whose only job is to stop it turning, and let it orbit. On this compressor it's a ring with keys, sitting right under the scroll.",
    ] },
    { title: "Next lesson", paragraphs: [
      "Scrolls are one of five kinds of compressor you'll meet in this trade. The next lesson lines up all five.",
    ] },
  ],
  "sensible-latent-heat": [
    { title: "Why does an air conditioner drip water?", paragraphs: [
      "Why does an air conditioner drip water, when all it's supposed to do is cool the air? It's moving two kinds of heat. By the end, you'll be able to tell them apart.",
    ] },
    { title: "Sensible heat: a thermometer shows it", paragraphs: [
      "Start with a pot of cold water. Turn on the burner, and the thermometer climbs. Heat that changes the temperature, heat you can measure with a thermometer, is called sensible heat. Look inside the water. It's made of tiny particles, always moving. Even in cold water they move, just slowly. Add heat, and they move faster. Faster particles mean a higher temperature. That's what the thermometer is reading.",
    ] },
    { title: "Latent heat: it changes the state", paragraphs: [
      "Now start fresh. Fill the pot with ice and a little water, and keep the burner on. Stir it, and the thermometer sits at thirty-two degrees. It stays there, flame and all, until the ice is gone. So where's the heat going? Into the ice. In ice, the particles are locked together in a grid. The heat breaks them loose, and the ice turns to water. The flame never stopped. The heat just went into the change.",
      "Heat that changes the state of something, from solid to liquid or liquid to vapor, without changing its temperature, is called latent heat. The same thing happens when water boils. It climbs to two hundred twelve degrees at sea level and starts to boil. Then the thermometer stops again. Now the heat is pulling particles free of the water, and they escape as vapor.",
    ] },
    { title: "Changing state takes a lot of heat", paragraphs: [
      "And changing state takes a lot of heat. Warming a pound of water by one degree takes about one BTU, a unit of heat. Melting a pound of ice takes about one hundred forty-four. Boiling a pound of water away takes about nine hundred seventy. That's more than five times what it takes to heat it from freezing all the way to boiling.",
    ] },
    { title: "The cold glass and your AC coil", paragraphs: [
      "It works in reverse, too. When vapor turns back into liquid, it gives that heat back. You've seen it on a cold glass on a summer day. Invisible water vapor in the air touches the cold glass, turns to liquid, and the glass sweats. The indoor coil in your air conditioner is that cold glass. Warm air blows across it, and the air comes out colder. That's sensible heat. Water vapor in the air turns to liquid on the coil and drips into a pan.",
      "That's latent heat leaving the air. That's why the drain line matters. That water has to go somewhere. If the drain clogs, the pan can overflow.",
    ] },
    { title: "Recap", paragraphs: [
      "So, sensible heat changes temperature, and a thermometer shows it. Latent heat changes state, and the temperature holds still while it happens. Your air conditioner does both. It cools the air, and it pulls water out of it.",
    ] },
  ],
  "superheat-subcooling": [
    { title: "Superheat and subcooling: the answer", paragraphs: [
      "Superheat is how far the vapor has warmed past its boiling point, after the last drop of liquid boils off. Subcooling is how far the liquid has cooled below its condensing point. Both are differences, measured in degrees. And you can watch both of them happen inside the coil.",
    ] },
    { title: "How you measure them", paragraphs: [
      "You measure both at the outdoor unit, with the system running. The big copper line is the suction line. It carries vapor back to the compressor. The small one is the liquid line. It carries liquid out to the indoor coil. Connect the hoses with the unit off, then run it ten to twenty minutes before you read. For superheat, you pair the suction pressure with the suction line. The low-side gauge goes on the suction service port.",
      "That pressure tells you the boiling temperature, called the saturation temperature. You read it off a PT chart, or the digital gauge does it for you. For example, R four ten A at about a hundred and eighteen on the low side is boiling at about forty degrees. Then clamp a thermometer on the suction line. On bare copper, close to the service valve, with good contact, and insulated over. Say the suction line reads fifty. Fifty minus forty is ten degrees of superheat.",
      "For subcooling, you pair the high-side pressure with the liquid line. Say the high-side pressure reads about three hundred and forty. That's a saturation temperature of about a hundred and five. Clamp the small line right where it leaves the unit. Say the liquid line reads ninety-five. A hundred and five minus ninety-five is ten degrees of subcooling. Those are example readings, not targets. The targets come from the unit's own literature. And set the chart or the gauge to the refrigerant in the system.",
      "The wrong refrigerant makes every number after it wrong.",
    ] },
    { title: "What each number tells you", paragraphs: [
      "Before either number means anything, three things have to be true. The system has run long enough to settle, makers say about ten to twenty minutes. It's warm enough outside, makers say around fifty-five to sixty degrees. And the indoor airflow is right. Superheat tells you how well the evaporator is being fed. Subcooling tells you how much liquid is backed up in the condenser. Which one you charge by depends on the metering device. A fixed orifice, like a piston, can't adjust its feed.",
      "So superheat moves with the charge, and you charge it to a target superheat from the maker's table, using the indoor wet bulb and the outdoor dry bulb. A TXV adjusts its feed to hold superheat steady. So on a TXV, superheat can't judge the charge. You charge by subcooling, to the maker's design number. Unless the unit's own manual says otherwise. Some makers spell out their own method, and theirs wins.",
    ] },
    { title: "Inside the evaporator", paragraphs: [
      "Here's where superheat comes from. This is the evaporator, the indoor coil. Refrigerant comes out of the metering device as mostly liquid, with some flash gas already mixed in. That white is the flash gas. Warm house air blows across the coil. The liquid soaks up that heat and boils. While it's boiling, its temperature stays locked at saturation. Forty degrees at the inlet, forty degrees halfway through, in our example. Then, near the end of the coil, the last drop boils off.",
      "From there on it's all vapor, and the same heat warms it above its boiling point. That orange is superheat. And it's your proof that only vapor is going back to the compressor. Liquid coming back can damage it. Starve the coil, and the last drop boils off early. Long orange section, high superheat. Overfeed it, and the liquid runs almost to the outlet. Superheat drops.",
    ] },
    { title: "Inside the condenser", paragraphs: [
      "Subcooling happens on the other side, in the condenser, out in the outdoor unit. Hot vapor comes in from the compressor. That red is the hot vapor. The outdoor fan carries the heat away. The vapor cools to its condensing temperature and turns back into liquid. Droplets form on the tube wall and run down. While it's condensing, the temperature holds at saturation. In the last passes at the bottom, the tube runs full of liquid.",
      "That liquid keeps giving up heat and gets colder than its condensing temperature. That deep blue is subcooling. It makes sure the metering device gets solid liquid, with no bubbles in it. Add refrigerant, and more liquid stacks up in those bottom passes. Subcooling goes up. Less charge, it goes down.",
    ] },
    { title: "The mistakes that cost the most", paragraphs: [
      "The most common mistake is low pressures, so it must be low on refrigerant. Not always. An undercharge shows high superheat with low subcooling. But low pressures with low superheat point at airflow. A dirty filter, the blower, a dirty indoor coil. There isn't enough warm air across the coil to boil the liquid off. Add refrigerant to that, and now it's overcharged too, which is hard on the compressor. Second, high subcooling doesn't prove an overcharge. A dirty condenser can push it up too.",
      "Rule that out first. Third, low pressures that look like an undercharge, but subcooling is normal or even high. That's often a restriction, not low charge. And on a TXV, an overcharge shows up as high subcooling and high head pressure, while superheat stays about normal. In the U.S., hooking up gauges and adding or removing refrigerant is EPA six oh eight certified work. Never vent refrigerant, recover it. And liquid refrigerant can give you frostbite.",
      "To see every part these numbers come from, the compressor, both coils and the fan, watch how a central air conditioner works. That's the next lesson.",
    ] },
  ],
  "supermarket-refrigeration": [
    { title: "A supermarket's refrigeration system, working", paragraphs: [
      "This is a supermarket's refrigeration system. Every cold case in this store runs off one machine in a back room.",
    ] },
    { title: "Follow the heat: ice cream to the roof and back", paragraphs: [
      "Follow the heat. It starts in the ice cream. Cold CO2 boils in this coil and carries the heat away. Back in this room, a rack of compressors squeezes that gas. Up on the roof, this coil throws the heat into the night air. And cold liquid runs back out to every case, to do it again.",
    ] },
    { title: "The building", paragraphs: [
      "It all starts with a building. In the back, a block room for the machine, and a row of walk-in boxes.",
    ] },
    { title: "How an open dairy case stays cold", paragraphs: [
      "Here's the case you know best, the open dairy case. There's no door, so how does it stay cold? Watch the air. Fans push air through a cold coil in the base. It rises up the back, pours out of a slot at the top, and falls straight down across the open front, like an invisible curtain. Your hand goes right through it, but the cold stays on the shelves. Meat, produce and deli cases work the same way, each a little colder or warmer.",
    ] },
    { title: "Frozen food and walk-ins", paragraphs: [
      "Frozen food is a different problem. An open front would pull in far too much warm air, so these cases get glass doors. Even the door frames are heated, so they don't fog up or freeze shut. Behind the wall, the walk-ins, each with a fan coil hung from the ceiling.",
    ] },
    { title: "The rack: why so many compressors", paragraphs: [
      "Every one of those coils needs cold refrigerant, and something has to pull the warm vapor back out. That's this rack. Why so many compressors? Because the load never holds still. Doors open, the afternoon warms up, cases defrost. So the rack runs one compressor or all of them, whatever the store needs right now. Every case's return line ends at these two headers: one for the medium-temperature cases, one for the freezers.",
    ] },
    { title: "Why CO2, and the catch: pressure", paragraphs: [
      "This store runs on carbon dioxide, the same CO2 that's in soda. If it leaks, it warms the planet about four thousand times less than the refrigerant older stores use. The catch is pressure. On a summer day the hot side runs around thirteen hundred psi, so everything up here is built for it. And because CO2 is heavier than air, the leak detectors sit low, and an alarm turns on the fans.",
    ] },
    { title: "The booster trick", paragraphs: [
      "Here's the trick that gives this system its name. The freezer compressors don't send their gas to the roof. They only lift it up to the medium-temperature side, and dump it right in here. Then the big compressors take everything and lift it all the way. That's why it's called a booster, and why the compressors are so different in size.",
    ] },
    { title: "Oil", paragraphs: [
      "Some oil always leaves with the hot gas. This separator catches it and sends it back to each compressor.",
    ] },
    { title: "The gas cooler: why CO2 can't condense above 88 F", paragraphs: [
      "Up on the roof, it goes into this. On a normal system you'd call it a condenser. Here it's called a gas cooler, and here's why. Above about eighty-eight degrees, CO2 can't turn into a liquid, no matter how hard you squeeze it. So on a hot afternoon this coil doesn't condense anything. It just cools a very hot, very dense gas. On a cool night, the same coil condenses like any other. Same coil, two jobs, depending on the weather.",
    ] },
    { title: "The flash tank: four of every ten pounds", paragraphs: [
      "Above that point, the controller picks the best pressure, and this valve holds it. Then the pressure drops into the flash tank. Some of the CO2 turns to liquid. The rest flashes into gas. On a hot day, that's about four out of every ten pounds. That gas never goes near a case. A second valve sends it straight back to the compressors. Only the cold liquid goes out to the store.",
    ] },
    { title: "Lines out to every case", paragraphs: [
      "One liquid line goes out to every case, and two suction lines come back. Even the liquid line is insulated, because every bit of heat it picks up makes more flash gas.",
    ] },
    { title: "The electronic expansion valve", paragraphs: [
      "At every case, an electronic expansion valve opens just enough to let liquid into the coil, where it boils and soaks up the heat. The case controller watches the coil and keeps every bit of it working. The rack runs cold enough for the coldest case, and the warmer cases simply let in less.",
    ] },
    { title: "Defrost", paragraphs: [
      "Damp store air freezes onto the fins, and frost blocks the air. So every case defrosts on a schedule. A dairy case just stops the refrigerant and lets the store air melt it. A freezer coil is too cold for that, so heater rods melt it off.",
    ] },
    { title: "Controls", paragraphs: [
      "Every case controller reports to the rack controller, which runs the compressors, the valve and the roof fans. And the whole store can be watched from anywhere, around the clock.",
    ] },
    { title: "The power-cut problem only CO2 has", paragraphs: [
      "Here's a problem other refrigerants don't have. Say the power goes out. The CO2 in that tank warms up, and its pressure climbs past what the relief valves allow. If nothing stops it, the whole charge vents out through the roof. So stores add a small backup cooler, on the generator, to keep that tank cold.",
    ] },
    { title: "Heat reclaim: the ice cream heats the shoppers", paragraphs: [
      "In winter, that hot gas does one more job. On its way to the roof, it warms a loop of water that heats the store. So the heat you pulled out of the ice cream is what keeps the shoppers warm.",
    ] },
    { title: "Hot climates", paragraphs: [
      "One honest weak spot: in very hot weather, a plain CO2 system loses efficiency. So stores in hot places add wet pads in front of the gas cooler, an extra compressor for the flash gas, or an ejector.",
    ] },
    { title: "One full trip around the system", paragraphs: [
      "So here's one trip. Heat from the ice cream boils CO2 in the freezer coil. The little compressors boost it, the big ones lift it all, and the roof throws the heat away. The tank drops it back to a cold liquid, and it heads out to every case to do it again. One machine in the back, a coil on the roof, and a pipe to every case.",
    ] },
  ],
  "thermostat-calls-no-heat": [
    { title: "The screen says HEAT. The furnace says nothing.", paragraphs: [
      "The screen says HEAT. The furnace says nothing. Somebody's lying. Who?",
    ] },
    { title: "The customer's diagnosis", paragraphs: [
      "The customer says the thermostat is working. The screen is on. It's set to heat. They've turned the temperature up five degrees. But the furnace doesn't do anything. No inducer. No blower. Nothing. And they've already decided the furnace must have a bad control board. Well, maybe. But let's not order a board just yet. A silent furnace can be silent for a lot of reasons. So we start with the basics.",
    ] },
    { title: "Start with the basics", paragraphs: [
      "First, does the equipment have power? We check the service switch. The breaker. The blower door, because a furnace won't energize unless that panel is seated and its interlock switch is closed. And the control board's status light. We check the incoming supply, using proper electrical safety procedures. We prove the meter on a known source first. Line voltage is present, and the control has power. Good. That rules out the easy ones.",
      "Other quiet culprits are a blown fuse on the control board, a tripped limit or rollout switch, which the board's light would report, or a thermostat that's set to the wrong mode, or has dead batteries.",
    ] },
    { title: "Two questions: power and request", paragraphs: [
      "Now there are two different questions. Is the power there? And is the request there? The thermostat says it's calling for heat. But a display isn't a switch. The screen is powered one way. The heat request travels on a different wire. So there's a difference between what the thermostat shows, and what the control board receives.",
    ] },
    { title: "The 24-volt circuit", paragraphs: [
      "Let's pull up the wiring diagram. On this conventional 24-volt system, a transformer steps one-twenty volts down to about twenty-four. Its two wires land on the board at R and C. R is the hot side. C is the common. And the thermostat has one job. When it wants heat, it connects R to W. That's it. A switch, closing. Think of the circuit as a river.",
      "Power flows out of R, through the thermostat, down the W wire, through the board, and back to C. Break the river anywhere, and nothing flows. So instead of guessing, we measure.",
    ] },
    { title: "Predict, then measure", paragraphs: [
      "But first, make a prediction. If the power is there, but the request isn't, where does the break have to be? Somewhere between the thermostat's switch, and the board. First, R to C, at the furnace. About twenty-four volts. Power is there. Now, W to C, while the thermostat is calling. If the call is arriving, we should read about twenty-four volts here too, because the closed switch ties W to R.",
      "By the way, if you measured R to W instead, you'd read close to zero. A closed switch drops nothing.",
    ] },
    { title: "The finding", paragraphs: [
      "And there's our problem. W to C reads nothing. The thermostat is showing a call for heat, but the signal isn't arriving where it should. Same furnace. Same power. The only thing missing is the request.",
    ] },
    { title: "Follow the wire", paragraphs: [
      "Now we have somewhere to investigate. We check at the thermostat end, and at the furnace end. A wire can be good at one end, and open in between. We shut off power before touching any terminal, and follow the manufacturer's procedures. And look at this. One of the heating conductors has a loose termination at the thermostat. It makes contact, then loses it. Give it a gentle tug, and it slides right out of the terminal. That explains everything.",
      "The display is powered separately from the heat wire, so it looks perfectly normal, while the furnace never gets a reliable request. We re-terminate the wire, and secure it. And one caution. Don't let R touch C. A short there can blow the board's fuse.",
    ] },
    { title: "The retest", paragraphs: [
      "Now we restore power, and check again. R to C, about twenty-four volts. The thermostat calls for heat. And this time, W to C reads about twenty-four volts too. Listen. The inducer starts. The pressure switch proves. The igniter heats up. The gas valve opens, and the burners light. But we don't walk away just because it fired. We stay, and watch the blower start. We verify the heating operation against the manufacturer's requirements.",
      "And when the thermostat is satisfied, we confirm the furnace shuts down normally.",
    ] },
    { title: "The manual's momentary test", paragraphs: [
      "Many manuals have a test for exactly this. Take the thermostat wires off the board, and briefly jumper R to W. If the furnace runs, the trouble is the thermostat, or its wiring. That's a quick test. Never a fix. And never something you do to a safety.",
    ] },
    { title: "The lesson", paragraphs: [
      "Now think about what would have happened if we'd trusted the customer's diagnosis. We might have replaced a perfectly good control board. And the furnace still wouldn't have worked. That's what electrical troubleshooting really is. It's not replacing the part that seems most suspicious. It's understanding the circuit. Where should voltage be? What signal is the control expecting? And where does the measured condition stop matching the expected one? Once you ask that, a wiring diagram stops being a page full of wires.",
      "You start seeing the path that power and control signals have to follow. And remember, voltage tells you where the break is. Not what the part is. A note for homeowners. Check the thermostat mode and batteries, the breaker, the furnace switch, and that the panel door is seated. Then stop, and call a technician. So the next time a thermostat says it's calling for heat, but the furnace stays silent, don't assume the control board is bad. Verify the power. Verify the call.",
      "Follow the circuit. And let your meter tell you what the system is actually doing.",
    ] },
  ],
  "vfd-how-it-works": [
    { title: "The pump that slowed down by itself", paragraphs: [
      "It's two in the morning, and something just happened to this pump. It slowed down. Nobody walked into the room. Nobody touched a switch. And the power coming into the building hasn't changed at all. So how did this motor know to slow down? This box is a variable frequency drive. A VFD. And it doesn't just turn the power down. It takes the electricity apart, and rebuilds it into something the motor runs at a completely different speed. How? Let's open it up.",
    ] },
    { title: "Frequency sets the motor's speed", paragraphs: [
      "But first, there's one thing you need to know about this motor. Inside a three-phase motor, the power creates a magnetic field that rotates around the inside. That field is what drags the rotor around. And how fast the field turns depends on one thing: the frequency of the electricity. Take a four-pole motor on sixty-hertz power. The field turns at eighteen hundred RPM. The rotor follows it, just a little slower. That gap is called slip, and it's what lets the motor make torque.",
      "Cut the frequency in half, to thirty hertz, and the field slows to nine hundred. That's the trick. Control the frequency, and you control the speed. Except the power company sends sixty hertz, all day, every day. It doesn't care that the building needs less water tonight. So how does this box make a different frequency out of the power coming in?",
    ] },
    { title: "Stage 1: the rectifier", paragraphs: [
      "The power comes in through a disconnect and fuses, and on a lot of installs, a line reactor that cuts down the electrical noise the drive puts back onto the building's wiring. All important. But none of them changes the speed. Inside the drive, there are three stages. A rectifier, a DC bus, and an inverter. Let's follow the electricity. First, the rectifier. On a drive like this one, it's a bridge of diodes. Think of them as one-way valves for current.",
      "The incoming AC keeps reversing direction. The diodes steer it so it only comes out one way. That's DC.",
    ] },
    { title: "Stage 2: the DC bus", paragraphs: [
      "But it's bumpy. That's where the DC bus comes in. These capacitors smooth out the bumps and store the energy, and on a lot of drives a choke helps too. And here's the part that catches people off guard. On a typical four-eighty supply, this bus sits at about six hundred fifty volts DC. Higher than the four-eighty you'd read coming in. Your meter reads the AC as an RMS value, its effective value.",
      "The peaks of that wave go higher, and the DC charges up toward the peaks. When the drive first powers up, it doesn't just slam those capacitors on. A charging circuit brings them up. And those capacitors can hold that energy after the power is shut off. Hang on to that. It's the whole reason for part two. But notice something. So far, this box hasn't changed the speed at all. All it's done is turn our AC into DC.",
      "And you can't run a three-phase AC motor on DC.",
    ] },
    { title: "Stage 3: the inverter and PWM", paragraphs: [
      "This is where the inverter takes over. Six high-speed electronic switches. On most drives like this, they're IGBTs. Two for each wire going out to the motor. The control board turns them on and off, incredibly fast. For each motor wire, one switch connects it to the positive side of the bus, the other to the negative. Flip between them, and that wire swings positive, then negative. That's AC again. But there's a catch. Flip slowly, and you get a rough, square waveform.",
      "So the drive flips these switches thousands of times every second. Some pulses narrow. Some wide. And the pattern keeps changing. That's pulse width modulation. PWM. The voltage leaving the drive is still made of pulses. But the motor's windings smooth the current out, and the motor follows the underlying three-phase pattern. Now here's the clever part. Change how fast that pattern repeats, and you change the output frequency. Change the pulse widths, and you change the voltage.",
      "The simplest way to run it is volts per hertz: voltage and frequency move together. More advanced drives use other control methods too. And all that switching makes heat. That's why those switches sit on a big aluminum heatsink, with a fan pushing air through it. The drive even keeps an eye on that fan. So: fixed-frequency power in, DC in the middle, and a brand-new, variable-frequency output to the motor.",
    ] },
    { title: "From 60 hertz to 30", paragraphs: [
      "Now watch what happens when we put it all together. At sixty hertz, the field in this motor turns at eighteen hundred RPM. Now let's ask for thirty. The field slows down, and the rotor follows it. Half the frequency, about half the speed. We didn't change the motor. We didn't swap a pulley or choke down a valve. We just changed the electricity feeding it.",
    ] },
    { title: "Who told it to slow down?", paragraphs: [
      "Which brings us back to our mystery. Who actually told the drive to slow down? Remember, nobody walked into the room. But this did. This little pressure sensor. Late at night the building isn't using much chilled water. So the pressure in the pipe climbs above where the controller wants it. The sensor reports that pressure to the building controller. The controller compares it with its setpoint, and sends the drive a lower speed signal.",
      "That signal can arrive on a pair of wires, usually zero to ten volts or four to twenty milliamps, right here on these terminals. Or over the building's network, with protocols like BACnet or Modbus. The drive lowers its frequency. The motor slows. The pump moves less water. And the pressure settles back to its setpoint. That's what Auto means on this keypad: the speed comes from outside the drive. In Hand, the person standing here is in charge.",
      "And some drives can run that pressure loop themselves, with the sensor wired straight in. So that pump slowing down at two in the morning wasn't random. It was doing exactly what the building needed.",
    ] },
    { title: "Why it saves so much energy", paragraphs: [
      "And here's why building owners love these things. Slowing a pump down doesn't just control flow. On the right kind of system, it saves a huge amount of energy. For centrifugal fans and pumps, in the ideal case with no static lift, flow follows speed. Eighty percent speed, about eighty percent flow. But the power doesn't drop by twenty percent. In that same ideal case, the shaft power follows the cube of speed. Point eight, times point eight, times point eight. About fifty-one percent.",
      "Twenty percent slower. Nearly half the power at the pump shaft. Half speed? About an eighth. Now, real buildings aren't that tidy. Static head, the piping system itself, and motor and drive losses all change the real savings, and in the end it comes down to how many hours the system spends at each speed. And this cube rule doesn't fit every kind of load.",
      "But on the right centrifugal fan or pump, running slower instead of running flat out and throttling it back can make a huge difference. Which is why you find VFDs all through commercial HVAC. Chilled-water pumps. Air-handler fans. Cooling towers. Anything that doesn't need full speed all day.",
    ] },
    { title: "Recap, and the danger that stays inside", paragraphs: [
      "So the next time you see a VFD on the wall, you'll know what's happening inside it. The rectifier turns AC into DC. The DC bus smooths it and stores it. And the inverter rebuilds it into a three-phase output at whatever speed the building asks for. But there's another side to these drives. What happens when you walk in here and the pump isn't running at all? Is it the motor? The power coming in? The drive itself?",
      "Or is something just telling it not to run? And before you even think about opening one, remember those capacitors. A drive can hold dangerous voltage after the power's been turned off. That's why a qualified technician follows the manufacturer's instructions, locks it out, waits, and proves the voltage is gone before touching anything inside. That's part two. How to troubleshoot a VFD, step by step.",
    ] },
  ],
  "vfd-troubleshooting": [
    { title: "Three in the morning", paragraphs: [
      "Three in the morning. Same mechanical room. But this time the pump isn't running at all. The building's warming up, the phone's ringing, and the drive on the wall says it's faulted. And this is the moment people get hurt. They kill the breaker, and they go straight for the cover. Remember those capacitors from part one? About six hundred fifty volts DC, on a four-eighty drive. They don't care that the breaker's off.",
      "So tonight, we're going to find out what took this pump down. In the right order. Starting with the one step that doesn't need a single tool.",
    ] },
    { title: "Read it before you touch it", paragraphs: [
      "Read the keypad. When a drive trips, it shuts the motor off and tells you why, right on the display. Tonight it's saying overcurrent. Write it down. Take a picture. That's your best clue. Then look it up in the manual for that exact drive. Manufacturers number their faults differently, so a code from one brand doesn't carry over to another. And don't just hit reset to see what happens.",
      "If the start command is still on, some drives fire the motor back up the instant the fault clears. So, overcurrent. The drive saw more current than it can allow. That could be the load. It could be the motor or its wiring. It could even be the power coming in. We're going to rule them out one at a time.",
    ] },
    { title: "The live checks", paragraphs: [
      "The first readings are live. That's work for a qualified electrical technician, with the right protective gear and your site's live-work procedure. If that's not you, this is where you hand it over. First, the power coming in. Does the voltage match what the drive is rated for? And read all three pairs of phases. They should be close to each other. A missing phase, or one leg way off, can trip a drive.",
      "So can a blown fuse, because it causes the same problem: the DC bus can't hold up. And sometimes the trouble is inside the drive, at the rectifier. Tonight, all three are good. That rules out the supply. Next, the DC bus, at the test points that drive's manual gives you. About one point three five times the line voltage. Around six-fifty here. It's an about, not a pass-fail number.",
      "If it read low, we'd be looking at the supply again, or the charging circuit that brings those capacitors up. And if this drive had tripped on overvoltage instead, the bus is where you'd see it. That one usually shows up on the way down. Slow a big fan faster than it would coast on its own, and the motor acts like a generator. It pushes energy back into the drive, the bus climbs, and the drive trips.",
      "The fixes: a longer decel ramp, the drive's overvoltage control turned on, a check that the supply isn't running high, and on loads that really have to stop fast, a brake chopper and resistor, if the drive supports one. Our bus is fine. So it's not the supply, and it's not the bus. Time to go inside.",
    ] },
    { title: "Make it safe", paragraphs: [
      "Lock out the disconnect ahead of the drive. Not the keypad. Not the drive's own switch. The real disconnect, locked and tagged. The Off key is just a control. On some drives it won't even stop the motor unless you're in Hand. This one has a bypass. Two contactors: one feeds the motor from the drive, the other feeds it straight from the line. They're interlocked so they can never both close, and in bypass an overload protects the motor instead of the drive.",
      "With a bypass on the line, the motor terminals can be live even when the motor's sitting still. So the bypass gets locked out too. Some systems have other ways to keep a DC bus alive: a battery backup or UPS, a DC link shared with another drive, or a permanent-magnet motor. Those get disconnected too. Now wait. The drive's label or manual tells you how long. On one drive it's five minutes. Another family runs four to fifteen, depending on size.",
      "And a dark keypad doesn't mean it's done. Then prove it, the way that drive's manual shows. Input terminals to ground. DC terminals to ground. Close to zero volts, or you don't touch it. And check your meter on a known live source before and after, the way your lockout procedure requires. The clock is a guess. The meter is proof. Watch the heatsink, too. It stays hot for a while.",
    ] },
    { title: "The load", paragraphs: [
      "Overcurrent, remember. So, the load. A sudden shock load, or a heavy load being sped up too fast, will trip a drive on current. With everything locked out, does the pump turn freely? It does. Nothing's seized. And nobody's changed the acceleration ramp. So it's not the pump, and it's not the setup. If the keypad had said overload instead, that's a different story: current too high for too long, not one big spike. You'd be looking at what the pump's being asked to do.",
      "So, not the supply. Not the bus. Not the load. That leaves the motor, and the cable between it and the drive.",
    ] },
    { title: "The megger", paragraphs: [
      "Here's the trap a lot of people fall into. To test the motor's insulation, you use a megohmmeter, a megger. But you never megger through the drive. Lift the motor leads off the drive's output terminals first. Drive makers like ABB say it plainly: no insulation tests on any part of the drive. The test can damage it. With the leads off, you're testing the cable and the motor together. Phase to phase. And each phase to ground.",
      "The test voltage and the passing reading come from the motor and drive manufacturers' instructions. And there it is. One phase to ground reads way low. That's a ground fault. Current is finding its way from the output wiring to ground, somewhere in the cable or in the motor itself. And that's why the drive called it overcurrent. A ground fault is one of the things that trips a drive on current.",
      "Lift the leads at the motor too, and test the cable and the motor separately. Now you know which one to fix. And while you're in there, three things don't belong in that drive-to-motor cable: power-factor capacitors, surge absorbers, and a contactor opening and closing while the drive runs. And no, you don't throw it in bypass to get through the night. Bypass feeds the same motor, through the same cable, straight from the line.",
    ] },
    { title: "Back up and running", paragraphs: [
      "New cable in, the readings even, everything landed back where it was. Lock off. Power on. Now that you know why it tripped, clear the fault. And the pump comes back up. Not the supply. Not the bus. Not the load. The cable. Found in order, and nobody got hurt. But while the cover was off, did you notice this?",
    ] },
    { title: "The one that wasn't tonight", paragraphs: [
      "Dust. Packed into the heatsink. Not tonight's problem. But it will be. An overtemperature trip means the heatsink got too hot. So you check four things. Is the room too hot? Is there clearance above and below the drive? Is the cooling fan running? And are the fins packed with dust? A drive that's been breathing mechanical-room dust for years will find you eventually.",
    ] },
    { title: "The next call: stuck at minimum", paragraphs: [
      "A week later, a different call. The pump's running this time. But it's stuck at minimum speed, and the building's getting warm. No fault on the keypad. So this time, follow the signal. Remember the pressure sensor and the building controller from part one? A four to twenty milliamp signal has a trick built in. The bottom of its range isn't zero, it's four.",
      "So if that wire breaks, the signal falls below four, and the drive can tell the difference between run at minimum and the wire's cut. A zero to ten volt signal can't do that. A broken wire just looks like zero. If the drive's been programmed to watch for a lost signal, you get an alarm, or a trip, or whatever it was set to do. This one wasn't. So check the wiring. Check the transmitter.",
      "And make sure the drive is set up for the kind of signal it's being sent. A drive set up for volts won't read a milliamp signal right. And if the drive takes its commands over the network instead, the last suspect is communication. The drive stops hearing the building system. Check the cable and its connections, check the equipment on the other end, and know what the drive was set to do when the network goes quiet, because that's programmable too.",
    ] },
    { title: "The order", paragraphs: [
      "So, three in the morning. Read the fault, and look it up. If you're qualified, check the supply and the bus. Lock it out, wait, and prove it dead. Then the load, the motor and the cable, with the leads off the drive. Heat. And the signals. The safety steps never change. After that, let the fault tell you where to look first. The codes change from brand to brand. The physics doesn't.",
      "",
    ] },
  ],
  "water-vs-air-cooled-chiller": [
    { title: "Two ways to reject a chiller's heat", paragraphs: [
      "Every chiller has to get rid of the heat it pulls out of a building. There are two very different ways to do it. One sends the heat up to a cooling tower in water. The other blows it straight into the outside air. Let's look at both, side by side.",
    ] },
    { title: "What both chillers share", paragraphs: [
      "Both kinds of chiller start the same way. In the evaporator, refrigerant boils and takes heat out of the building's chilled water. A compressor raises the refrigerant's pressure. The difference is all in the condenser: where that heat goes next.",
    ] },
    { title: "The water-cooled plant", paragraphs: [
      "On the left is a water-cooled plant. The chiller sits indoors, in a mechanical room. Its condenser is a barrel full of tubes. Hot refrigerant gas condenses on the outside of those tubes, and hands its heat to condenser water flowing inside them. A pump carries that water up to a cooling tower on the roof. There, a small part of the water evaporates, and evaporation carries the heat away into the air.",
    ] },
    { title: "The air-cooled chiller", paragraphs: [
      "On the right is an air-cooled chiller. The whole machine sits outdoors, on the roof or on a pad, with no tower and no condenser water at all. Its condenser is a set of finned coils. In this one, they're microchannel coils: flat aluminum tubes, each with many tiny passages, with thin fins between them.",
      "Propeller fans on top pull outdoor air in through the coil faces, and blow it straight up.",
    ] },
    { title: "Inside the air-cooled coil", paragraphs: [
      "Inside the coil, the refrigerant does three things. First, the hot gas cools down to its condensing temperature. Then it condenses into a liquid. And near the bottom, a subcooling section cools that liquid a little further. That extra subcooling means less of the liquid flashes to vapor later, so each pound of refrigerant does more cooling.",
    ] },
    { title: "Dry-bulb vs wet-bulb", paragraphs: [
      "Here's the key difference. Each method has a limit on how cold it can get the refrigerant to condense. The air-cooled condenser can only heat up the air passing through it. So it's limited by the outdoor dry-bulb temperature, the ordinary air temperature. The refrigerant typically condenses ten to thirty degrees above it.",
      "The cooling tower cools water mostly by evaporation. So it's limited by the wet-bulb temperature, which accounts for how dry the air is. And the wet-bulb is lower than the dry-bulb, except when the air is completely saturated. For example, at the standard rating conditions, a water-cooled chiller might see eighty-five degree water from the tower and condense at about ninety-seven. An air-cooled chiller is rated with ninety-five degree air entering its coil, and has to condense well above that.",
    ] },
    { title: "Lift and efficiency, compared fairly", paragraphs: [
      "That matters, because the compressor's job is to lift the refrigerant from the evaporator's pressure up to the condenser's. A cooler condenser means less lift, and less work. That's the main reason air-cooled chillers use more power to make the same cooling. At full-load rating conditions, they're substantially less efficient than water-cooled machines.",
      "But compare them fairly. An air-cooled chiller's rating already includes its condenser fans. A water-cooled chiller's rating doesn't include the cooling tower fans or the condenser water pumps. Those have to be added in. And the gap changes with the weather. It's largest on hot design days, it narrows in spring and fall, and in cold weather both kinds run with plenty of relief.",
    ] },
    { title: "Cold weather and fan control", paragraphs: [
      "Cold weather brings its own problem for air-cooled units. The coil can reject heat too well, and the pressure on the high side falls too low to push refrigerant through the expansion valve. So the controls cut the airflow. The lead fan slows down on a variable-speed drive, and the other fans switch off one at a time, all based on the condenser pressure.",
    ] },
    { title: "Equipment, water and maintenance", paragraphs: [
      "Now the equipment. The water-cooled plant needs a cooling tower, condenser water pumps and piping, water treatment, and usually a mechanical room. It also uses make-up water, to replace what the tower evaporates and bleeds off. The air-cooled chiller needs none of that. It usually costs less to buy and install, and it uses no condenser water.",
      "For maintenance, the water-cooled side means continuous water treatment and regular condenser tube cleaning. The air-cooled side means keeping the coils clean. Leaves and dust in the fins starve the coil of air, and raise the head pressure. Water-cooled chillers generally last longer, especially near the ocean, where salt air can shorten the life of an air-cooled coil.",
    ] },
    { title: "Where each one is used", paragraphs: [
      "So where do you find each one? Air-cooled chillers are used mostly in small and medium plants, usually with scroll or screw compressors. Large plants are mostly water-cooled, often with centrifugal chillers. Designers also choose air-cooled where water is scarce or poor, or where there's no room for a mechanical room.",
      "Neither type wins everywhere. Water-cooled plants usually use less energy, but the extra equipment and maintenance cost money too, and the payback can be very long. The right choice comes from a life-cycle cost analysis for that building.",
    ] },
    { title: "Recap", paragraphs: [
      "So both chillers do the same job inside. The water-cooled plant sends its heat to a tower in water, and rides the lower wet-bulb temperature. The air-cooled chiller blows its heat straight into the air, with simpler equipment and no water. Each has its place.",
    ] },
  ],
};
