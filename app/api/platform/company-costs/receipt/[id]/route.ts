import { getCurrentUser } from "@/lib/database/auth";
import { canAccessPlatformAdmin } from "@/lib/database/platform-admin";
import { createCompanyCostReceiptReadUrl } from "@/lib/company-costs/receipts";
import { getCostReceiptPath } from "@/lib/company-costs/store";

/**
 * Opens one company cost's receipt (Platform > Company costs, and the links
 * in the accountant CSV).
 *
 * Platform admins only: anyone else gets a bare 404. For an admin it
 * redirects to a signed read URL that lives one minute and is never stored,
 * so the link in a downloaded CSV keeps working for the founder and never
 * works for anybody else.
 */

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !canAccessPlatformAdmin(user)) return notFound();

  const { id } = await params;
  if (!UUID.test(id)) return notFound();
  const path = await getCostReceiptPath(id);
  if (!path) return notFound();
  const signed = await createCompanyCostReceiptReadUrl(path);
  if (!signed) return notFound();

  return new Response(null, {
    status: 302,
    headers: { Location: signed, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
