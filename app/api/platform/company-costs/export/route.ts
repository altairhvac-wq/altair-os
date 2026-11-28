import { getCurrentUser } from "@/lib/database/auth";
import { canAccessPlatformAdmin } from "@/lib/database/platform-admin";
import { getAppBaseUrl } from "@/lib/email/env";
import { listCostsForExport } from "@/lib/company-costs/store";
import { buildCompanyCostsCsv } from "@/shared/lib/company-costs/csv";
import { COMPANY_COSTS_RECEIPT_PATH, resolveCompanyCostPeriod } from "@/shared/types/company-costs";

/**
 * "Download for your accountant (CSV)" on Platform > Company costs.
 *
 * Platform admins only: anyone else, signed in or not, gets a bare 404, the
 * same answer the page gives. The only input is ?period=month|quarter|year,
 * read against a fixed list.
 *
 * Each receipt is a link to /api/platform/company-costs/receipt/<id>, which
 * asks for a platform admin's sign-in before it shows the file. The file
 * never holds a storage address, signed or public. Cells are written by
 * shared/lib/company-costs/csv.ts, which neutralises anything a spreadsheet
 * could read as a formula.
 */

export const dynamic = "force-dynamic";

function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !canAccessPlatformAdmin(user)) return notFound();

  const url = new URL(request.url);
  const period = resolveCompanyCostPeriod(url.searchParams.get("period"));
  const result = await listCostsForExport(period);
  if ("error" in result) {
    return new Response("The costs could not be read. Please try again.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const origin = getAppBaseUrl() ?? url.origin;
  const csv = buildCompanyCostsCsv(result.rows, (id) => `${origin}${COMPANY_COSTS_RECEIPT_PATH}/${id}`);
  const label = period === "year" ? result.today.slice(0, 4) : period === "quarter" ? `last-3-months-${result.today.slice(0, 7)}` : result.today.slice(0, 7);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="altair-company-costs-${label}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
