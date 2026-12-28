import { SITE_MENU, type SiteMenuGroup } from "./site-menu";

/**
 * What the home page shows that is not counted from another list: the Lab's units, and the pictures.
 *
 * ============ WHY (owner's brief, 2026-12-27) ============
 * "Showcase everything Altair has on one homepage without turning it into a link dump. One front door, four rooms,
 * proof in numbers, real screens instead of icon cards." And: "Every number on homepage must match its landing page."
 *
 * So every count on the page is taken from the list its own page is built from (lessons from the School's levels,
 * tools from the store's catalog, questions from the exam's own bank). The one list that could not be imported is the
 * Lab's units, which live inside the Lab's own screen: it is repeated here, and scripts/verify-home-page.mjs fails
 * the build if the two ever differ.
 *
 * ============ THE PICTURES ARE REAL SCREENS ============
 * Every picture under /marketing/home was taken from the live site on 2026-12-27 with nothing drawn on it: the Lab's
 * furnace with the meter across R and C (26.1 V AC), the School's front page, the labor rate workspace on its own
 * example shop ($121 an hour), and the superheat calculator with one set of readings typed in. The software's
 * pictures are the product tour's. Retake them when those screens change.
 *
 * Pure module.
 */

/** The units a visitor can open in the Lab today, in the Lab's own order. Checked against LabHome.tsx by the verifier. */
export const HOME_LAB_UNITS: readonly { readonly id: string; readonly name: string; readonly image: string }[] = [
  { id: "furnace", name: "Gas furnace", image: "/marketing/hvac-lab/furnace-open.webp" },
  { id: "ac", name: "Air conditioner", image: "/marketing/hvac-lab/unit-ac.webp" },
  { id: "hp", name: "Heat pump", image: "/marketing/hvac-lab/unit-hp.webp" },
  { id: "ms", name: "Mini split", image: "/marketing/hvac-lab/unit-ms.webp" },
  { id: "gp", name: "Gas pack", image: "/marketing/hvac-lab/unit-gp.webp" },
  { id: "bo", name: "Boiler", image: "/marketing/hvac-lab/unit-bo.webp" },
  { id: "rt", name: "Rooftop unit", image: "/marketing/hvac-lab/unit-rt.webp" },
  { id: "wi", name: "Walk-in cooler", image: "/marketing/hvac-lab/unit-wi.webp" },
  { id: "ch", name: "Chiller plant", image: "/marketing/hvac-lab/unit-ch.webp" },
  { id: "ah", name: "Air handler", image: "/marketing/hvac-lab/unit-ah.webp" },
];

export type HomePicture = { readonly src: string; readonly width: number; readonly height: number; readonly alt: string };

export const HOME_PICTURES = {
  lab: { src: "/marketing/home/lab-bench.webp", width: 2400, height: 1500, alt: "The HVAC Lab: a gas furnace control board with meter leads on R and C, the meter reading 26.1 volts AC, and the wiring schematic beside it" },
  school: { src: "/marketing/home/school.webp", width: 2400, height: 1200, alt: "The HVAC School front page: the first lesson's video, The 5 Types of HVAC Systems, with three places to start" },
  labor: { src: "/marketing/home/labor-rate.webp", width: 1280, height: 916, alt: "The labor rate workspace on its example shop: charge 121 dollars an hour, with 50 dollars paying the technician, 46.15 keeping the shop open and 24.04 profit" },
  superheat: { src: "/marketing/home/superheat.webp", width: 2120, height: 616, alt: "The superheat and subcooling calculator on R-410A: 118 psig and 52 degrees gives 12.2 degrees of superheat, 340 psig and 95 degrees gives 9.6 degrees of subcooling" },
  dispatch: { src: "/marketing/screenshots/tour/dispatch-board.webp", width: 3840, height: 2160, alt: "Altair Operating System dispatch board: a map of today's jobs above a timeline with one row per technician" },
  /** One of the Lab’s own views of its rooftop unit: the three scroll compressors with the service ports. Our own render. */
  rooftop: { src: "/marketing/hvac-lab/rt/compressors.webp", width: 1760, height: 1600, alt: "The HVAC Lab’s rooftop unit with its compressor section open: three scroll compressors and the refrigerant service ports" },
  /** The Lab’s own view of its chiller plant room. Our own render. */
  chiller: { src: "/marketing/hvac-lab/ch/plant.webp", width: 1760, height: 1600, alt: "The HVAC Lab’s chiller plant room: two water-cooled chillers with their pumps, piping and control panels" },
  techPhone: { src: "/marketing/screenshots/technician/tech-home.webp", width: 1179, height: 2097, alt: "The technician's phone: today's jobs in order" },
} as const satisfies Record<string, HomePicture>;

/** One job through the software, in the order it happens. The pictures are the product tour's. */
export const HOME_JOB_STOPS: readonly { readonly step: string; readonly text: string; readonly picture: HomePicture; readonly tall?: boolean }[] = [
  { step: "Lead", text: "The call comes in. The customer and the job are saved once.", picture: { src: "/marketing/screenshots/tour/customer-record-phone.webp", width: 1800, height: 1350, alt: "A customer record with its jobs, estimates and invoices" } },
  { step: "Estimate", text: "The customer reads it and approves it on their phone.", picture: { src: "/marketing/screenshots/tour/estimate-approved-phone.webp", width: 1800, height: 1350, alt: "An estimate marked approved by the customer" } },
  { step: "Dispatch", text: "The job goes on the board and onto the tech's phone.", picture: { src: "/marketing/screenshots/tour/dispatch-board-phone.webp", width: 1800, height: 1350, alt: "The dispatch board with today's jobs on a map and a timeline" } },
  { step: "Work", text: "The tech finishes the work and its notes from the truck.", picture: { src: "/marketing/screenshots/technician/tech-complete-work.webp", width: 1179, height: 2097, alt: "The technician's phone on the screen that completes a job" }, tall: true },
  { step: "Paid", text: "The invoice goes out with a payment link and comes back paid.", picture: { src: "/marketing/screenshots/tour/invoice-paid-phone.webp", width: 1800, height: 1350, alt: "An invoice marked paid, with the payment recorded on it" } },
];

/** A menu group's links, for the page's index: the first few shown, the rest behind "View all". */
export function homeIndexColumn(id: SiteMenuGroup["id"], shown = 5): { readonly group: SiteMenuGroup; readonly top: SiteMenuGroup["links"]; readonly rest: readonly { readonly href: string; readonly label: string }[] } {
  const group = SITE_MENU.find((g) => g.id === id);
  if (!group) throw new Error(`No menu group ${id}`);
  return { group, top: group.links.slice(0, shown), rest: [...group.links.slice(shown), ...(group.more ?? [])] };
}

/** The owner tools by the job they do, three to a group, from the menu's own sections. */
export function homeOwnerGroups(names: readonly string[], each = 3): readonly { readonly name: string; readonly links: readonly { readonly href: string; readonly label: string }[] }[] {
  const shop = SITE_MENU.find((g) => g.id === "shop");
  if (!shop) throw new Error("No shop menu group");
  return names.map((name) => {
    const links = shop.links.filter((l) => l.section === name).slice(0, each);
    if (links.length === 0) throw new Error(`No shop links in section ${name}`);
    return { name, links };
  });
}
