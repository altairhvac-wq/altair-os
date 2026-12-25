/**
 * The Utah pages: a set of public pages written for Utah HVAC shops.
 *
 * Owner decision 2026-11-25: build Utah on top of the national site, one page
 * at a time, without changing the existing pages. Each page is added to this
 * list when it ships, and the middleware, robots.txt and the sitemap all read
 * the list, so a page is public, crawlable and listed in one step.
 *
 * Pure (no imports), so the middleware can read the paths at the edge.
 */

/** The page above the set: what is here for Utah, in one list. It was a "page not found" until 2026-12-25. */
export const UTAH_HUB_PATH = "/utah";
export const UTAH_LABOR_RATES_PATH = "/utah/hvac-labor-rates";
export const UTAH_HVAC_LICENSE_PATH = "/utah/hvac-license";
export const UTAH_CONTRACTOR_LICENSE_PATH = "/utah/contractor-license";
export const UTAH_PRACTICE_EXAM_PATH = "/utah/practice-exam";

export const UTAH_PAGE_PATHS: readonly string[] = [UTAH_HUB_PATH, UTAH_LABOR_RATES_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_CONTRACTOR_LICENSE_PATH, UTAH_PRACTICE_EXAM_PATH];

/**
 * The Utah HVAC owners Facebook group (created 2026-12-17, run by the founder from his own profile):
 * "Utah HVAC Contractors - Business Owners". Private and visible; owners join on Facebook.
 */
export const UTAH_OWNERS_GROUP_URL = "https://www.facebook.com/groups/2376538259767146";
