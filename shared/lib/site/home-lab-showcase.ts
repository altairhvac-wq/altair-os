import "server-only";

/**
 * The home page's door to the Lab showcase's data. Server-only: the file behind it imports the Lab's units and runs
 * them, and none of that may reach a browser. Client components take the TYPES from the build file (a type import
 * is erased when the page is built) and the data as props.
 */
export { homeLabShowcase } from "@/shared/lib/site/home-lab-showcase-build";
export type { ShowcaseReading, ShowcaseSpot, ShowcaseUnit, ShowcaseView } from "@/shared/lib/site/home-lab-showcase-build";
