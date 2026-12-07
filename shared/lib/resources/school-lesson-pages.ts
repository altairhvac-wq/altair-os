/**
 * The written lesson pages of the HVAC School (/school/<slug>).
 *
 * ============ WHERE THE WORDS COME FROM ============
 * `chapters[].paragraphs` is the lesson video's own narration, chapter by
 * chapter, with spoken numbers written as figures ("fifty-four degrees" ->
 * "54°F"). Nothing is added to it. Chapter start times are the ones the
 * video's YouTube description lists (read 2026-12-06) and were checked against
 * the production timing to within three seconds.
 *
 * `answer`, `terms` and `quiz` were written for the page. Each one restates
 * something the narration says; none adds a fact the video does not teach.
 *
 * A lesson gets a page only when it is live in school.ts. To add one, export
 * the script and extend the generator kept with the production notes, or
 * write the entry by hand in this shape.
 *
 * Pure data, no imports.
 */

export type SchoolLessonChapter = {
  /** Anchor on the page. */
  readonly id: string;
  /** Seconds into the video. */
  readonly start: number;
  readonly title: string;
  readonly paragraphs: readonly string[];
};

export type SchoolLessonPage = {
  /** The lesson's slug in school.ts. */
  readonly slug: string;
  readonly pageTitle: string;
  /** The whole lesson in a few sentences: the first thing on the page. */
  readonly answer: string;
  /** The caveat the video's own description carries. */
  readonly note: string;
  /** The lesson to go to next (a slug in school.ts). */
  readonly nextSlug: string;
  readonly chapters: readonly SchoolLessonChapter[];
  readonly terms: readonly { readonly term: string; readonly meaning: string }[];
  readonly quiz: readonly { readonly question: string; readonly answer: string }[];
};

/** The day these pages were written and their times checked. */
export const SCHOOL_LESSON_PAGES_WRITTEN = { iso: "2026-12-06", label: "December 6, 2026" } as const;

export const SCHOOL_LESSON_PAGES: readonly SchoolLessonPage[] = [
  {
    "slug": "chiller-evaporator",
    "pageTitle": "How a Chiller Evaporator Works",
    "answer": "A chiller evaporator is a shell full of copper tubes. Warm water from the building flows through the tubes while low-pressure refrigerant boils around them at about 40°F. The boiling refrigerant pulls heat through the tube walls, so the water leaves about 10 degrees colder. The two fluids never touch.",
    "note": "Temperatures (about 54°F in, 44°F out, refrigerant boiling around 40°F) are typical design values. Real chillers vary by design and load.",
    "nextSlug": "centrifugal-chiller",
    "chapters": [
      {
        "id": "intro",
        "start": 0,
        "title": "What the evaporator does",
        "paragraphs": [
          "Every chilled-water system in a big building depends on one barrel most people never see inside. It's called the evaporator. Water comes in carrying the building's heat, and it leaves cold enough to cool the whole place again. Let's open it up and watch how that happens. This is a water-cooled chiller. The long barrel along the bottom is the evaporator.",
          "It's one of two barrels in the machine. The other one, the condenser, works the same way in reverse, and it gets its own lesson. The evaporator has one job: take heat out of the building's water."
        ]
      },
      {
        "id": "enters",
        "start": 39,
        "title": "Warm water enters",
        "paragraphs": [
          "Water comes back from the building at around 54°F in a common design. It picked that heat up in the air handlers, from the rooms. It enters here, through the lower nozzle on this end of the barrel."
        ]
      },
      {
        "id": "construction",
        "start": 54,
        "title": "Inside: the tube bundle and tube sheets",
        "paragraphs": [
          "Let's open the shell. Inside is a dense bundle of copper tubes. They run straight from one end of the barrel to the other. Each end is closed by a thick steel plate called a tube sheet. Every tube is expanded into its hole in that plate, so the joint seals tight."
        ]
      },
      {
        "id": "passes",
        "start": 73,
        "title": "The two water passes",
        "paragraphs": [
          "The water goes inside the tubes. In this barrel, it makes two passes. First, it travels the length of the shell through the lower tubes. In the far waterbox, it turns around. Then it comes back through the upper tubes, toward the outlet."
        ]
      },
      {
        "id": "boiling",
        "start": 93,
        "title": "Refrigerant boiling, and heat through the tube wall",
        "paragraphs": [
          "Now the other side. Around the outside of the tubes is refrigerant. It arrives as a cold liquid at low pressure, and it's spread along the whole length of the shell, so every tube stays wet. Here's the key idea. Pressure sets the temperature at which a liquid boils. At this low pressure, the refrigerant boils at around 40°F.",
          "The water inside the tubes is warmer than that. So heat flows out of the water, through the copper wall, and into the refrigerant. And boiling soaks up a lot of heat without the refrigerant getting any warmer. It's the same reason sweat cools your skin: a liquid turning into vapor carries heat away with it. The two fluids never touch.",
          "The thin tube wall is the only thing between them."
        ]
      },
      {
        "id": "leaves",
        "start": 145,
        "title": "What leaves: cold water and vapor",
        "paragraphs": [
          "By the end of its second pass, the water has given up about 10 degrees. It leaves at around 44°F, headed back out to the building's air handlers. The refrigerant leaves the top of the shell as vapor, carrying the heat with it, and the compressor draws it away. So the evaporator is a trade.",
          "Warm water in, cold water out, and the building's heat handed to the refrigerant as it boils."
        ]
      },
      {
        "id": "flow",
        "start": 174,
        "title": "Service: proving flow and freeze protection",
        "paragraphs": [
          "For a technician, two things matter most here. The first is flow. The chiller has a flow switch, or a pressure-difference switch, proving that water is moving through these tubes. If the flow stops, the water sitting in the tubes could freeze, so the chiller shuts itself down."
        ]
      },
      {
        "id": "tubes",
        "start": 194,
        "title": "Service: fouling, cleaning and eddy-current testing",
        "paragraphs": [
          "The second is the tubes themselves. Scale and sludge build up on the inside, on the water side, and act like insulation. The evaporator usually sits on a closed loop, so it fouls far less than the condenser.",
          "Its tubes can still be cleaned with brushes from the waterbox end, and they're checked with eddy-current testing every few years, to find thin walls before a tube leaks."
        ]
      },
      {
        "id": "recap",
        "start": 222,
        "title": "Recap",
        "paragraphs": [
          "Warm water in through the lower nozzle. Two passes through copper tubes. Refrigerant boiling around them at low pressure. Cold water out the top, and vapor off to the compressor. Next time, we'll follow that vapor into the compressor."
        ]
      }
    ],
    "terms": [
      {
        "term": "Evaporator",
        "meaning": "The barrel of a chiller where the building's water gives up its heat to boiling refrigerant."
      },
      {
        "term": "Tube sheet",
        "meaning": "The thick steel plate that closes each end of the shell. Every tube is expanded into a hole in it so the joint seals."
      },
      {
        "term": "Pass",
        "meaning": "One trip of the water down the length of the shell. In a two-pass barrel the water goes down through the lower tubes, turns in the far waterbox, and comes back through the upper tubes."
      },
      {
        "term": "Flow switch",
        "meaning": "A switch that proves water is moving through the tubes. If flow stops, the chiller shuts down so the water in the tubes cannot freeze."
      },
      {
        "term": "Eddy-current testing",
        "meaning": "A test run through each tube every few years to find thin walls before a tube leaks."
      }
    ],
    "quiz": [
      {
        "question": "Where does the water go: inside the tubes, or around them?",
        "answer": "Inside the tubes. The refrigerant is around the outside of the tubes, in the shell."
      },
      {
        "question": "Why does the refrigerant boil at only about 40°F?",
        "answer": "Because it is held at low pressure. Pressure sets the temperature at which a liquid boils, and the compressor keeps the evaporator's pressure low."
      },
      {
        "question": "About how much colder does the water leave than it came in, in a common design?",
        "answer": "About 10 degrees: in at around 54°F, out at around 44°F."
      },
      {
        "question": "Why does a chiller shut down if water flow through the evaporator stops?",
        "answer": "Water sitting still in the tubes could freeze. A flow switch or pressure-difference switch proves flow, and the chiller stops without it."
      },
      {
        "question": "Why do evaporator tubes usually foul less than condenser tubes?",
        "answer": "The evaporator usually sits on a closed loop. Its tubes can still be brushed from the waterbox end and are checked with eddy-current testing."
      }
    ]
  },
  {
    "slug": "cooling-tower",
    "pageTitle": "How a Cooling Tower Works",
    "answer": "A cooling tower cools the chiller's condenser water by evaporating a small part of it. Warm water is sprayed over plastic fill while a fan pulls outside air up through it. Each pound of water that evaporates carries away roughly 1,000 BTU, so the rest of the water falls into the basin about 10 degrees cooler.",
    "note": "Temperatures (95°F in, 85°F out, 78°F wet-bulb) are the common rating condition. Real towers vary with load and weather.",
    "nextSlug": "water-vs-air-cooled-chiller",
    "chapters": [
      {
        "id": "intro",
        "start": 0,
        "title": "What a cooling tower does",
        "paragraphs": [
          "That white cloud rising off the roof of a big building isn't smoke. It's warm, damp air leaving a cooling tower, and it's carrying the building's heat away. Let's follow the water through a cooling tower and see exactly how it gets rid of that heat."
        ]
      },
      {
        "id": "loop",
        "start": 17,
        "title": "The condenser water loop",
        "paragraphs": [
          "The tower sits on the condenser water loop. Inside the chiller, refrigerant hands its heat to this water in the condenser. The refrigerant itself never comes up here. Only the condenser water does, and its job is to carry that heat to the roof. In a typical design, the water arrives at about 95°F and leaves at about 85°F.",
          "And the tower has more heat to get rid of than the building made, about a quarter more, because the chiller's compressor adds its own work to that heat."
        ]
      },
      {
        "id": "distribution",
        "start": 53,
        "title": "Water distribution and spray nozzles",
        "paragraphs": [
          "The warm water comes up the riser and into the distribution system: a header, branch pipes, and a row of spray nozzles. The nozzles spread the water evenly across the whole tower."
        ]
      },
      {
        "id": "fill-air",
        "start": 67,
        "title": "The fill and the induced-draft fan",
        "paragraphs": [
          "Below them is the fill, a stack of thin, corrugated plastic sheets. The water runs down over the sheets as a thin film. Spreading the water this thin gives it as much contact with the air as possible. At the top, a large fan pulls air through the tower. This is called induced draft.",
          "Outside air comes in through the louvers near the bottom, and turns upward through the fill, against the falling water. That's counterflow. The coolest air meets the coolest water, right at the bottom of the fill."
        ]
      },
      {
        "id": "evaporation",
        "start": 106,
        "title": "Evaporation: where the cooling comes from",
        "paragraphs": [
          "Here's the key idea. As the air passes over the film, a small part of the water evaporates. Evaporation takes a lot of heat with it, roughly 1,000 BTU for every pound of water that evaporates. That's where most of the cooling comes from. The rest of the water is left cooler.",
          "Only about 1 percent of the water evaporates for every 10 degrees of cooling. The air leaves the top warm and saturated with moisture. On a cool day, you see that moisture as the white plume."
        ]
      },
      {
        "id": "wetbulb",
        "start": 143,
        "title": "Wet-bulb temperature, range and approach",
        "paragraphs": [
          "How cold can the water get? A cooling tower can't cool water below the wet-bulb temperature of the outside air. The wet-bulb temperature reflects both the air's temperature and how dry it is. Drier air lets more water evaporate. The drop from 95°F to 85°F is called the range.",
          "It's set by how much heat the water carries and how fast it flows. The difference between the cold water and the wet-bulb is called the approach. In the common rating, the water leaves at 85°F with a 78°F wet-bulb, so the approach is 7 degrees."
        ]
      },
      {
        "id": "drift",
        "start": 184,
        "title": "Drift eliminators",
        "paragraphs": [
          "The rising air also picks up tiny droplets of water. That's called drift, and it's different from the vapor. Drift eliminators above the nozzles force the air to change direction sharply. The droplets hit the blades and drain back down, while the air goes on. The eliminators lift out, which is also how a technician gets to the nozzles to inspect them."
        ]
      },
      {
        "id": "basin",
        "start": 209,
        "title": "The basin, make-up water and blowdown",
        "paragraphs": [
          "The cooled water falls into the basin at the bottom. It flows through a strainer and out to the condenser water pump, and back to the chiller. The tower is always losing some water, mostly to evaporation. A make-up valve with a float tops the basin back up. But evaporation only takes pure water.",
          "The minerals stay behind, and they get more concentrated. So the tower bleeds off a small amount of water on purpose. That's called blowdown, and it keeps scale and corrosion under control."
        ]
      },
      {
        "id": "control",
        "start": 246,
        "title": "Controlling the water temperature",
        "paragraphs": [
          "To control the leaving water temperature, the system changes the airflow: cycling the fan, switching speeds, or using a variable-frequency drive. Even with the fan off, the tower still does a little cooling on its own."
        ]
      },
      {
        "id": "service",
        "start": 262,
        "title": "Service: what a technician watches",
        "paragraphs": [
          "For a technician, a few things matter most. The fill fouls with scale, dirt and biological growth, and fouled fill cools poorly. Open towers can grow bacteria, including Legionella, so water treatment, cleaning, and good drift eliminators really matter. And keep the strainer clean, the basin level right, and the fan belt properly tensioned."
        ]
      },
      {
        "id": "recap",
        "start": 289,
        "title": "Recap",
        "paragraphs": [
          "Warm condenser water in at the top. Spread across the fill. Air pulled up through it. A little water evaporates and carries the heat away. Cooler water collects in the basin, and heads back to the chiller. Next time, we'll compare this to an air-cooled chiller, which does the same job with no water at all."
        ]
      }
    ],
    "terms": [
      {
        "term": "Fill",
        "meaning": "The stack of thin, corrugated plastic sheets the water runs down as a film, so it has as much contact with the air as possible."
      },
      {
        "term": "Induced draft",
        "meaning": "A fan at the top pulls air through the tower, instead of a fan at the bottom pushing it."
      },
      {
        "term": "Counterflow",
        "meaning": "Air travels up while the water falls, so the coolest air meets the coolest water at the bottom of the fill."
      },
      {
        "term": "Range",
        "meaning": "How many degrees the water is cooled: 95°F to 85°F is a 10-degree range."
      },
      {
        "term": "Approach",
        "meaning": "The gap between the cold water leaving the tower and the wet-bulb temperature of the outside air. 85°F water with a 78°F wet-bulb is a 7-degree approach."
      },
      {
        "term": "Drift",
        "meaning": "Tiny droplets of water carried off by the air. It is liquid, not vapor, and drift eliminators catch most of it."
      },
      {
        "term": "Blowdown",
        "meaning": "Water bled off on purpose to carry away the minerals that evaporation leaves behind."
      }
    ],
    "quiz": [
      {
        "question": "Where does most of a cooling tower's cooling come from?",
        "answer": "Evaporation. A small part of the water evaporates and takes roughly 1,000 BTU with it for every pound."
      },
      {
        "question": "What is the coldest a cooling tower can make the water?",
        "answer": "It cannot cool water below the wet-bulb temperature of the outside air."
      },
      {
        "question": "Water leaves at 85°F and the wet-bulb is 78°F. What is the approach?",
        "answer": "Seven degrees."
      },
      {
        "question": "Why does a tower bleed off water on purpose?",
        "answer": "Evaporation takes only pure water, so the minerals left behind get more concentrated. Blowdown keeps scale and corrosion under control."
      },
      {
        "question": "Why does the tower reject more heat than the building made?",
        "answer": "The chiller's compressor adds its own work to the heat, about a quarter more."
      }
    ]
  },
  {
    "slug": "centrifugal-chiller",
    "pageTitle": "How a Centrifugal Chiller Works",
    "answer": "A centrifugal chiller boils refrigerant at low pressure to take heat out of the building's water, then uses a fast-spinning impeller to speed the vapor up and a diffuser to turn that speed into pressure. At high pressure the refrigerant condenses and gives its heat to the cooling tower water. A metering device drops the pressure and the cycle repeats.",
    "note": "The compressor shown is one documented design (two-stage, direct drive, hermetic motor). Many chillers use a single geared impeller, an open motor, or magnetic bearings.",
    "nextSlug": "cooling-tower",
    "chapters": [
      {
        "id": "intro",
        "start": 0,
        "title": "What a centrifugal chiller is",
        "paragraphs": [
          "In the basement of a big building, there's a machine that can make enough cold water to cool an entire tower. At its heart is a compressor that works like a jet engine running in reverse. Let's open up a centrifugal chiller and follow the refrigerant all the way around."
        ]
      },
      {
        "id": "overview",
        "start": 18,
        "title": "Four main parts and three fluids",
        "paragraphs": [
          "A water-cooled centrifugal chiller has four main parts. The evaporator, where the building's water gets cold. The compressor. The condenser, where the heat goes into the cooling tower water. And a metering device that lets the refrigerant back into the evaporator.",
          "Three separate fluids pass through it, and they never mix: chilled water from the building, refrigerant inside the machine, and condenser water headed for the tower."
        ]
      },
      {
        "id": "pressure",
        "start": 47,
        "title": "Pressure sets the boiling temperature",
        "paragraphs": [
          "Everything here depends on one idea. The temperature at which a liquid boils depends on its pressure. Lower the pressure, and it boils colder. Raise the pressure, and it condenses at a higher temperature.",
          "So the chiller keeps the evaporator at low pressure, where the refrigerant boils cold, and the condenser at high pressure, where it condenses warm enough to give its heat to the tower water."
        ]
      },
      {
        "id": "evaporator",
        "start": 76,
        "title": "The evaporator",
        "paragraphs": [
          "In the evaporator, liquid refrigerant boils around the tubes, soaking up heat from the building's water. The water leaves colder, and the refrigerant turns to vapor. The compressor draws that vapor out continuously, keeping the evaporator's pressure low."
        ]
      },
      {
        "id": "impeller",
        "start": 94,
        "title": "Inside the compressor: the impeller",
        "paragraphs": [
          "Now let's open the compressor. The vapor comes in through the suction connection and passes a ring of adjustable vanes, called inlet guide vanes. Then it enters the center of the impeller, a wheel with curved blades, spinning at thousands of revolutions per minute. Here's how it works. The spinning blades fling the vapor outward, from the center to the rim.",
          "By the time it reaches the tip, it's moving very fast. That speed is energy the impeller gave it. This is a dynamic compressor: it doesn't squeeze the gas in a cylinder. It speeds the gas up first."
        ]
      },
      {
        "id": "diffuser",
        "start": 135,
        "title": "The diffuser: speed into pressure",
        "paragraphs": [
          "Around the impeller is the diffuser, a stationary passage that widens out. As the fast-moving gas slows down there, its speed turns into pressure. The diffuser adds no energy of its own. It just trades velocity for pressure. The volute, a spiral housing, collects the gas all the way around and leads it to the discharge."
        ]
      },
      {
        "id": "stages",
        "start": 161,
        "title": "Two stages, or one geared impeller",
        "paragraphs": [
          "This machine has two stages. The gas leaving the first impeller is led back to the center of a second impeller on the same shaft, and the process repeats, raising the pressure again. That's one design. Other chillers use a single impeller, driven faster through a gearbox. Both are built today."
        ]
      },
      {
        "id": "motor",
        "start": 184,
        "title": "Hot gas, the motor and the bearings",
        "paragraphs": [
          "The gas leaves the compressor hot, and at high pressure. The work the motor put in has become heat in the refrigerant. On this machine, the motor is sealed inside the refrigerant circuit, and cooled by liquid refrigerant. The shaft runs in oil-lubricated bearings, fed by an oil pump through a filter and a cooler.",
          "Some chillers use an open motor outside the casing instead, and some use magnetic bearings that need no oil at all."
        ]
      },
      {
        "id": "condenser",
        "start": 215,
        "title": "The condenser",
        "paragraphs": [
          "In the condenser, the hot gas wraps around another bundle of tubes. It gives its heat to the condenser water inside them, and condenses back into a liquid. That water carries the heat up to the cooling tower."
        ]
      },
      {
        "id": "metering",
        "start": 230,
        "title": "The metering device",
        "paragraphs": [
          "The liquid then passes through a metering device, a restriction that drops its pressure. Depending on the chiller, that might be a fixed orifice, a float valve, or an electronic expansion valve. As the pressure drops, part of the liquid flashes into vapor, and that cools the rest down to evaporator temperature. Then it boils again, and the cycle repeats."
        ]
      },
      {
        "id": "lift",
        "start": 258,
        "title": "Lift",
        "paragraphs": [
          "The pressure difference the compressor has to make is called the lift. It runs from the evaporator's pressure up to the condenser's. More lift takes more energy. Warmer condenser water, or colder chilled water, both raise the lift. And the lift a centrifugal stage can make depends on how fast the tips of its impeller are moving."
        ]
      },
      {
        "id": "capacity",
        "start": 283,
        "title": "Capacity control: inlet guide vanes and speed",
        "paragraphs": [
          "When the building needs less cooling, the controls close the inlet guide vanes. That changes the angle at which the gas enters the impeller, and cuts the flow. Many chillers also slow the motor with a variable-frequency drive. But slowing the impeller also lowers the lift it can make, so the speed can only come down as far as the lift allows."
        ]
      },
      {
        "id": "surge",
        "start": 307,
        "title": "Surge",
        "paragraphs": [
          "Push too far, with low flow and high lift, and the compressor can't push gas into the condenser anymore. The gas reverses, and flows backward through the impeller, then forward again, over and over. That's surge. Surge is noisy and damaging. It hammers the thrust bearing, so the controls watch for it, and correct it or shut the compressor down."
        ]
      },
      {
        "id": "service",
        "start": 335,
        "title": "Service: the numbers a technician watches",
        "paragraphs": [
          "For a technician, the numbers that tell the story are the evaporator and condenser pressures, the temperatures in and out of both barrels, and the oil pressure and temperature. Rising condensing pressure often means a fouled condenser or a problem at the cooling tower, and that means more lift, and more energy."
        ]
      },
      {
        "id": "recap",
        "start": 358,
        "title": "Recap",
        "paragraphs": [
          "So that's a centrifugal chiller. Boil the refrigerant at low pressure to take heat from the building's water. Spin it up, slow it down, and turn that speed into pressure. Condense it at high pressure to give the heat to the tower water. Then drop the pressure, and start again.",
          "Next time, we'll look at the pumps that keep all that water moving."
        ]
      }
    ],
    "terms": [
      {
        "term": "Impeller",
        "meaning": "A wheel with curved blades that spins at thousands of revolutions per minute and flings the vapor from its center to its rim."
      },
      {
        "term": "Dynamic compressor",
        "meaning": "A compressor that speeds the gas up first, instead of squeezing it in a cylinder."
      },
      {
        "term": "Diffuser",
        "meaning": "The stationary, widening passage around the impeller. As the gas slows down there, its speed turns into pressure."
      },
      {
        "term": "Inlet guide vanes",
        "meaning": "A ring of adjustable vanes ahead of the impeller. Closing them changes the angle the gas enters at and cuts the flow."
      },
      {
        "term": "Lift",
        "meaning": "The pressure difference the compressor has to make, from the evaporator's pressure up to the condenser's."
      },
      {
        "term": "Surge",
        "meaning": "When flow is low and lift is high, the gas reverses and flows backward through the impeller, then forward again, over and over."
      }
    ],
    "quiz": [
      {
        "question": "Name the four main parts of a water-cooled centrifugal chiller.",
        "answer": "The evaporator, the compressor, the condenser and a metering device."
      },
      {
        "question": "Which part adds the energy to the gas, and which part turns it into pressure?",
        "answer": "The impeller adds the energy as speed. The diffuser adds no energy of its own; it trades that speed for pressure."
      },
      {
        "question": "What two things raise the lift?",
        "answer": "Warmer condenser water or colder chilled water. More lift takes more energy."
      },
      {
        "question": "Why can a variable-frequency drive only slow the compressor so far?",
        "answer": "Slowing the impeller also lowers the lift it can make, so the speed can only come down as far as the lift allows."
      },
      {
        "question": "What does rising condensing pressure often point to?",
        "answer": "A fouled condenser or a problem at the cooling tower. That means more lift and more energy."
      }
    ]
  },
  {
    "slug": "centrifugal-pump",
    "pageTitle": "How a Centrifugal Pump Works",
    "answer": "A centrifugal pump is a spinning wheel, the impeller, inside a spiral casing, the volute. Water enters at the center of the impeller, the vanes fling it outward and give it speed, and the widening volute slows it down so that speed becomes pressure. The pump runs where its own curve crosses the piping system's curve.",
    "note": "The pump curve in the video is drawn without units on purpose: every pump has its own curve. Savings from variable-speed drives depend on the system.",
    "nextSlug": "complete-chiller-plant",
    "chapters": [
      {
        "id": "intro",
        "start": 0,
        "title": "What a centrifugal pump does",
        "paragraphs": [
          "Every gallon of chilled water and condenser water in a big building's plant is pushed around by a pump like this one. Let's open it up and see how a spinning wheel moves water, and what limits how much it can move."
        ]
      },
      {
        "id": "plant",
        "start": 15,
        "title": "Pumps in a chiller plant",
        "paragraphs": [
          "In a chiller plant, centrifugal pumps circulate both loops. The chilled water pumps push water through the evaporator and out to the building. The condenser water pumps push water through the condenser and up to the cooling tower. This one is a common type in commercial buildings: a single-stage, end-suction pump, on a base with its motor."
        ]
      },
      {
        "id": "parts",
        "start": 39,
        "title": "The main parts",
        "paragraphs": [
          "Here are the main parts. The motor turns a shaft through a flexible coupling. The shaft runs in two bearings in the bearing frame. And at the end of the shaft, inside the casing, is the impeller."
        ]
      },
      {
        "id": "eye",
        "start": 53,
        "title": "The eye: where water enters",
        "paragraphs": [
          "Water comes in through the suction connection, straight along the line of the shaft, into the center of the impeller. That center is called the eye. The pump doesn't really suck the water in. The pressure the system holds on the suction side pushes water into the eye."
        ]
      },
      {
        "id": "impeller",
        "start": 73,
        "title": "The impeller: giving the water speed",
        "paragraphs": [
          "The impeller is a closed wheel, with curved vanes between two plates. As it spins, the vanes fling the water outward, from the eye to the rim. The water leaves the impeller turning and moving fast. Most of the energy the impeller gives it is speed."
        ]
      },
      {
        "id": "volute",
        "start": 92,
        "title": "The volute: speed into pressure",
        "paragraphs": [
          "Around the impeller is the volute, a spiral passage that gets wider as it wraps around the casing. As the water slows down in it, that speed turns into pressure. The water leaves through the discharge at the top, at a higher pressure than it came in."
        ]
      },
      {
        "id": "seal",
        "start": 111,
        "title": "The mechanical seal",
        "paragraphs": [
          "Where the shaft passes into the casing, a mechanical seal keeps the water in. Two very flat faces run against each other, one turning with the shaft and one held still, with a thin film of water between them. That's why a pump must never run dry: without water, the seal faces are damaged."
        ]
      },
      {
        "id": "curve",
        "start": 134,
        "title": "The pump curve: head against flow",
        "paragraphs": [
          "What a pump really makes is a pressure difference between its suction and its discharge. We call that head. At a fixed speed, head and flow trade off. The pump curve shows it: the highest head at zero flow, and less and less head as the flow goes up.",
          "Somewhere along that curve is the best efficiency point, where the water meets the vanes at the angle they were designed for. That's where a pump should run most of the time. The piping has its own curve. The more water you push through it, the more friction it has to overcome. In a closed chilled water loop, that's almost all friction.",
          "The pump runs exactly where the two curves cross. That's the operating point."
        ]
      },
      {
        "id": "vfd",
        "start": 182,
        "title": "Variable-frequency drives and the affinity laws",
        "paragraphs": [
          "To get less flow, you could close a valve. That works, but it's the most wasteful way to do it, because the pump still makes the extra head and you just burn it off. Most modern plants use a variable-frequency drive instead. It changes the motor's speed, and a new speed gives the pump a whole new curve.",
          "The relationships are called the affinity laws. Flow changes with the speed. Head changes with the speed squared. And power changes with the speed cubed. In a real system, the savings are smaller than that cube suggests, because the controls still have to hold a minimum pressure. But they can still be large.",
          "In a variable-flow chilled water system, the drive usually holds a differential pressure measured out near the farthest coil in the building."
        ]
      },
      {
        "id": "cavitation",
        "start": 237,
        "title": "Cavitation and net positive suction head",
        "paragraphs": [
          "One of the most damaging problems a pump can have is cavitation. The lowest pressure in the whole pump is right at the eye of the impeller. If it drops below the water's vapor pressure, bubbles of vapor form there. Then they're swept out along the vanes into higher pressure, and they collapse.",
          "Those collapses sound like gravel in the pump, and over time they pit the impeller. This isn't boiling from heat, and it isn't air. It's the pressure dropping. To avoid it, the system has to supply enough pressure at the suction, more than the pump requires. That margin is called net positive suction head."
        ]
      },
      {
        "id": "service",
        "start": 281,
        "title": "Service: the checks that matter",
        "paragraphs": [
          "For a technician, a few checks matter most. Read both the suction and the discharge gauges, and use the difference, not the discharge alone. Check the rotation against the arrow on the casing, because a three-phase motor wired backwards runs the wrong way. Watch the seal for leaks, and never run the pump dry or against a closed valve."
        ]
      },
      {
        "id": "recap",
        "start": 306,
        "title": "Recap",
        "paragraphs": [
          "So a centrifugal pump is a spinning wheel that flings water outward, and a spiral casing that turns that speed into pressure. It runs where its curve meets the system's. Change its speed, and you change its curve. And keep enough pressure at the eye, or it cavitates. Next time, we'll switch from cooling to heating, and open up a commercial boiler."
        ]
      }
    ],
    "terms": [
      {
        "term": "Eye",
        "meaning": "The center of the impeller, where the water enters. It is the lowest-pressure point in the pump."
      },
      {
        "term": "Volute",
        "meaning": "The spiral passage around the impeller that widens as it wraps around the casing."
      },
      {
        "term": "Head",
        "meaning": "The pressure difference a pump makes between its suction and its discharge."
      },
      {
        "term": "Best efficiency point",
        "meaning": "The spot on the pump curve where the water meets the vanes at the angle they were designed for."
      },
      {
        "term": "Operating point",
        "meaning": "Where the pump curve and the system curve cross. The pump runs exactly there."
      },
      {
        "term": "Affinity laws",
        "meaning": "Flow changes with the speed, head with the speed squared, and power with the speed cubed."
      },
      {
        "term": "Net positive suction head",
        "meaning": "The margin of pressure at the suction above what the pump requires, which keeps it from cavitating."
      }
    ],
    "quiz": [
      {
        "question": "Does a centrifugal pump suck water in?",
        "answer": "Not really. The pressure the system holds on the suction side pushes water into the eye."
      },
      {
        "question": "Where on the pump curve is head highest?",
        "answer": "At zero flow. Head falls as flow goes up."
      },
      {
        "question": "If a drive slows a pump to half speed, what do the affinity laws say happens to head and power?",
        "answer": "Head falls to a quarter (speed squared) and power to an eighth (speed cubed). Real savings are smaller, because the controls still hold a minimum pressure."
      },
      {
        "question": "What causes cavitation?",
        "answer": "Pressure at the eye dropping below the water's vapor pressure. Vapor bubbles form, then collapse in the higher pressure along the vanes. It is not boiling from heat and it is not air."
      },
      {
        "question": "Why read both the suction and the discharge gauge?",
        "answer": "What the pump makes is the difference between them. The discharge reading alone does not tell you the head."
      }
    ]
  },
  {
    "slug": "five-compressor-types",
    "pageTitle": "The 5 Types of HVAC Compressors",
    "answer": "There are five types of HVAC compressor: reciprocating, rotary, scroll, screw and centrifugal. All five pull in low-pressure gas from the evaporator and push hot, high-pressure gas to the condenser. Four of them trap a pocket of gas and make it smaller. The centrifugal traps nothing: it speeds the gas up with a spinning wheel, then slows it down to turn that speed into pressure.",
    "note": "The models are generic and unbranded, built from published manufacturer documentation and HVAC textbooks. Internal sizes are estimated where they are not published. Always follow the manufacturer's documentation for the equipment in front of you.",
    "nextSlug": "scroll-compressor",
    "chapters": [
      {
        "id": "c1-hook",
        "start": 0,
        "title": "Five machines, one job",
        "paragraphs": [
          "Every air conditioner, heat pump and chiller has a compressor. So why does one look like a small black can, and another like a jet engine bolted to a chiller? Because there are five different machines doing the same job. We'll open every one, from the smallest to the biggest: reciprocating, rotary, scroll, screw and centrifugal."
        ]
      },
      {
        "id": "c2-job",
        "start": 19,
        "title": "What every compressor does",
        "paragraphs": [
          "Every one of them does the same job. It pulls in low-pressure gas coming from the evaporator, squeezes it, and pushes hot, high-pressure gas out to the condenser. Four of them do it the same basic way. They trap a pocket of gas and make that pocket smaller. The fifth one doesn't trap anything at all. We'll get to that one last."
        ]
      },
      {
        "id": "c3-recip",
        "start": 38,
        "title": "Reciprocating",
        "paragraphs": [
          "First, the reciprocating compressor. Reciprocating just means back and forth. Inside this sealed shell, a motor turns a crankshaft, and the crankshaft pushes pistons back and forth in their cylinders. As the piston pulls back, a thin steel valve opens and lets gas in. As it pushes forward, the gas is squeezed until it forces the discharge valve open and leaves.",
          "Nothing opens those valves on a schedule. The pressure difference does. That's also its weak spot. Liquid can't be squeezed, so if liquid refrigerant gets into a cylinder, it can break those valves. Sealed reciprocating compressors run small equipment, like refrigerators and air conditioners.",
          "This bigger one is semi-hermetic: it's bolted together, so a technician can take the heads off and service the valves and pistons in the field. The gas comes in at the motor end and cools the motor on its way to the cylinders. And a heater under the crankcase keeps refrigerant from soaking into the oil while it's off."
        ]
      },
      {
        "id": "c4-rotary",
        "start": 95,
        "title": "Rotary",
        "paragraphs": [
          "Next, the rotary compressor. You'll find it in window units, through-the-wall units and ductless systems, up to about 5 tons, and most new ones run on an inverter that changes their speed. Inside, a steel ring rides on an off-center part of the shaft and rolls around the inside of the cylinder. A spring pushes a flat blade against the ring.",
          "That blade splits the space in two. On one side, gas is pulled in. On the other side, the last pocket is squeezed, all in the same turn. There's no suction valve at all. And the can on the side is the accumulator. It catches liquid before it can reach the pump.",
          "One more thing: the whole shell is full of hot discharge gas, so a hot rotary shell is normal. Bigger rotaries use two cylinders, set half a turn apart, because a single cylinder pulses and shakes once every turn."
        ]
      },
      {
        "id": "c5-scroll",
        "start": 144,
        "title": "Scroll",
        "paragraphs": [
          "Now the scroll compressor, the one in most home central air conditioners and heat pumps. It uses two spirals. The top one never moves. The bottom one doesn't spin. It orbits in a small circle. Gas is trapped in pockets at the outside of the spirals.",
          "As the bottom spiral orbits, those pockets move toward the center and get smaller, and the gas leaves through a port in the middle. Pockets are filling, squeezing and emptying all at once, so the flow is smooth and steady. A plate near the top keeps the high-pressure gas up in the top cap.",
          "The rest of the shell stays at suction pressure. And inside the shell, a protector cuts the motor off if it overheats. On a hot compressor, it can take an hour or more to reset, so let it cool before you condemn it."
        ]
      },
      {
        "id": "c6-screw",
        "start": 188,
        "title": "Screw",
        "paragraphs": [
          "The screw compressor steps up to commercial chillers, roughly 70 to 550 tons. Inside are two rotors that mesh together. One has five lobes, the other has six, and they turn in opposite directions.",
          "Gas fills the space between them at one end, gets trapped, and is pushed along the rotors into a smaller and smaller space until it reaches the discharge end. No pistons, and no valves in the gas path. Oil is sprayed in to seal the tiny gaps between the rotors.",
          "And a slide valve under the rotors moves back and forth to control how much gas the compressor actually pumps. Because that oil travels out with the gas, every screw system needs an oil separator to catch it and send it back."
        ]
      },
      {
        "id": "c7-cent",
        "start": 230,
        "title": "Centrifugal",
        "paragraphs": [
          "Last, the one that traps nothing: the centrifugal compressor. It moves huge amounts of gas, so it's built for the big water-cooled chillers in large buildings. A wheel called an impeller spins very fast and flings the gas outward. Then the gas slows down in the passage around the wheel, and slowing it down turns that speed into pressure.",
          "Vanes at the inlet open and close to control how much gas gets in. Its danger is surge. When the flow gets too low and the pressure it has to push against gets too high, the gas can flow backward through the wheel. The controls watch for that and protect the compressor.",
          "The bigger the pressure gap between the evaporator and the condenser, the harder this compressor has to work."
        ]
      },
      {
        "id": "c8-recap",
        "start": 272,
        "title": "Recap",
        "paragraphs": [
          "So: pistons push it, a rolling ring sweeps it, spirals squeeze it, screws push it along, and a spinning wheel throws it. Five machines, one job."
        ]
      }
    ],
    "terms": [
      {
        "term": "Reciprocating",
        "meaning": "Back and forth. A crankshaft pushes pistons in cylinders, and thin steel valves open on pressure difference alone."
      },
      {
        "term": "Semi-hermetic",
        "meaning": "A compressor that is bolted together, so a technician can take the heads off and service the valves and pistons in the field."
      },
      {
        "term": "Accumulator",
        "meaning": "The can on the side of a rotary compressor. It catches liquid before it can reach the pump."
      },
      {
        "term": "Orbiting scroll",
        "meaning": "The lower spiral of a scroll compressor. It does not spin; it moves in a small circle against the fixed spiral."
      },
      {
        "term": "Slide valve",
        "meaning": "The valve under a screw compressor's rotors that moves back and forth to control how much gas it pumps."
      },
      {
        "term": "Oil separator",
        "meaning": "Catches the oil that leaves a screw compressor with the gas and sends it back."
      }
    ],
    "quiz": [
      {
        "question": "Which of the five compressors does not trap a pocket of gas?",
        "answer": "The centrifugal. It flings the gas outward with an impeller and turns the speed into pressure."
      },
      {
        "question": "What opens the valves in a reciprocating compressor?",
        "answer": "The pressure difference. Nothing opens them on a schedule."
      },
      {
        "question": "Which compressor is in most home central air conditioners and heat pumps?",
        "answer": "The scroll."
      },
      {
        "question": "Is a hot shell on a rotary compressor a fault?",
        "answer": "No. The whole shell is full of hot discharge gas, so a hot rotary shell is normal."
      },
      {
        "question": "Why does every screw compressor system need an oil separator?",
        "answer": "Oil is sprayed in to seal the gaps between the rotors, and it travels out with the gas. The separator catches it and sends it back."
      }
    ]
  }
];

export function schoolLessonPage(slug: string): SchoolLessonPage | undefined {
  return SCHOOL_LESSON_PAGES.find((lesson) => lesson.slug === slug);
}

export function schoolLessonPath(slug: string): string {
  return `/school/${slug}`;
}
