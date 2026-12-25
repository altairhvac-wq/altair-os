/**
 * The exact Amazon page for a tool, so a buyer lands on the tool and not on a search full of look-alikes. (Searching some
 * of these brings up unbranded "Replacement for Fieldpiece" listings.)
 *
 * A page is here only when Amazon's own title names this maker and this model, alone and new: no bundles, no
 * reconditioned units, no replacements. Titles were read from search results on 2026-12-24. Stock and seller were not
 * checked. A link saved at Platform > Tool store wins over these. A tool with no entry opens an Amazon search.
 *
 * Left on search on purpose: Testo 550s and Master Lock 1457E410KA (several kits share the name), Fluke PRV240 (its
 * listings are mostly bundles), DEWALT DCF850B (its page said unavailable), and the Fieldpiece tools with no clear page.
 */
export const AMAZON_PAGES: Readonly<Record<string, string>> = {
  "klein-cl320kit": "B08ZJSN5X3",
  "klein-ncvt3p": "B08DQMX7YF",
  "klein-32527": "B004RIDKHQ",
  "klein-646m": "B000936QV0",
  "klein-69140": "B07B2PPBRB",
  "klein-tradesman-tote": "B00MS16CU6",
  "klein-33736ins": "B09GPZPMTD",
  "fluke-902-fc": "B01BENTS7M",
  "knipex-cobra-set": "B092CLFTNS",
  "ridgid-150": "B0009W6T8G",
  "veto-tech-mct": "B01CENNFYS",
  "navac-nef6lm": "B093X5Z4SP",
  "navac-ntw1": "B0973RPNZJ",
  "fieldpiece-sc680": "B0839M1W9X",
  "fieldpiece-sdmn6": "B00IJI0T6U",
  "fieldpiece-mg44": "B099F3CNQW",
  // Added 2026-12-25, same rule. Left on search: Klein 11055, MM420 and 935R (only reseller or unconfirmed listings
  // turned up) and Channellock 430 (its page was reported unavailable). Books search by ISBN.
  "klein-56064": "B08V5KZCM6",
  "klein-et05": "B071JRZB49",
  "klein-70591": "B0002RI8RS",
  "klein-1202s": "B07D5HLBRQ",
  "klein-69410": "B0G25TW68Y",
};
