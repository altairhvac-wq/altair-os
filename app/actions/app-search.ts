"use server";

import { getActiveCompanyContext } from "@/lib/database/company-context";
import { getAdminNavItems } from "@/shared/components/admin/nav-items";
import { APP_SCREEN_WORDS, type AppSearchIndex, type AppSearchItem } from "@/shared/lib/app-search";
import { listHelpNotesFor } from "@/shared/lib/help/catalog";
import { helpNotePath } from "@/shared/lib/help/paths";
import { HUB_TOOLS } from "@/shared/lib/resources/tool-hub";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

/**
 * What the top bar's search box can find, for the person asking.
 *
 * Fetched when the box is first opened, not on every page. It holds only
 * fixed lists: the screens this person's role may open, the how-to notes
 * their permissions can follow, and the public free tools. No customer, job
 * or invoice is read here, so there is no company data in the answer beyond
 * which screens the role has.
 */

/** "New ..." shortcuts, each offered only when the screen it opens is one the person has. */
const SHORTCUTS: readonly { readonly needs: string; readonly label: string; readonly href: string; readonly words: string }[] = [
  { needs: "/work", label: "New job", href: "/work?create=1", words: "add create book schedule job" },
  { needs: "/customers", label: "New customer", href: "/customers?create=1", words: "add create customer client" },
  { needs: "/sales", label: "New invoice", href: "/sales?tab=invoices&create=1", words: "add create invoice bill" },
  { needs: "/sales", label: "New estimate", href: "/sales?create=1", words: "add create estimate quote" },
  { needs: "/sales", label: "Invoices", href: "/sales?tab=invoices", words: "invoices bills unpaid owed" },
  { needs: "/sales", label: "Estimates", href: "/sales", words: "estimates quotes" },
  { needs: "/sales", label: "Payments", href: "/sales?tab=payments", words: "payments collected paid" },
  { needs: "/customers", label: "Leads", href: "/customers?tab=pipeline", words: "leads prospects pipeline" },
  { needs: "/work", label: "All jobs", href: "/work?view=all", words: "all jobs upcoming past" },
  // Calculators only, open to every role that has Help.
  { needs: "/help", label: "Field tools", href: "/tech/tools", words: "tools superheat subcooling leak rate pt chart calculator refrigerant" },
];

export async function loadAppSearchIndexAction(): Promise<{ index?: AppSearchIndex; error?: string }> {
  const context = await getActiveCompanyContext();
  if (!context) {
    return { error: "Sign in again to search." };
  }

  const nav = getAdminNavItems(context);
  const allowed = new Set(nav.map((item) => item.href));

  const screens: AppSearchItem[] = [
    ...nav.map((item) => ({ kind: "screen" as const, label: item.label, href: item.href, words: APP_SCREEN_WORDS[item.href] })),
    ...SHORTCUTS.filter((shortcut) => allowed.has(shortcut.needs)).map((shortcut) => ({
      kind: "screen" as const,
      label: shortcut.label,
      href: shortcut.href,
      words: shortcut.words,
    })),
  ];

  const notes: AppSearchItem[] = listHelpNotesFor(context.permissions).map((note) => ({
    kind: "note" as const,
    label: note.title,
    href: helpNotePath(note.slug),
    detail: note.summary,
    words: (note.alsoAsked ?? []).join(" "),
  }));

  // The free tools live on the public site; the full address opens them from the app's own host.
  const tools: AppSearchItem[] = HUB_TOOLS.map((tool) => ({
    kind: "tool" as const,
    label: tool.title,
    href: `${PUBLIC_SITE_ORIGIN}${tool.href}`,
    detail: tool.solves,
    words: tool.shortTitle,
  }));

  return { index: { items: [...screens, ...notes, ...tools] } };
}
