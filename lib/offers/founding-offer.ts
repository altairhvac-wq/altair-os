import "server-only";

import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/supabase/env";
import { offerIsOpen, parseFoundingOffer, type FoundingOffer } from "@/shared/lib/site/founding-offer";

/**
 * Reads the open sign-up offer for a public page (migration 228).
 *
 * `signup_offer_status()` is a STABLE function granted to signed-out visitors,
 * so it is read with the public key over REST and needs no cookies: the home
 * and pricing pages stay prerendered and are refreshed at most every five
 * minutes. The sign-up page asks with `fresh: true`, because a visitor about
 * to create an account should see the count as it is, not as it was.
 *
 * Returns null for every way this can be "no offer": the migration has not
 * been run (the function does not exist), the deadline has passed, the seats
 * are gone, Supabase is unreachable, or the answer is not shaped as expected.
 * A page must never promise free months because a request failed.
 */
const PUBLIC_PAGE_REFRESH_SECONDS = 300;
const READ_TIMEOUT_MS = 4000;

export async function getFoundingOffer(options: { fresh?: boolean } = {}): Promise<FoundingOffer | null> {
  if (!hasSupabaseEnv()) return null;
  const { url, anonKey } = getSupabaseEnv();

  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/signup_offer_status`, {
      method: "GET",
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
      ...(options.fresh ? { cache: "no-store" as const } : { next: { revalidate: PUBLIC_PAGE_REFRESH_SECONDS } }),
    });
    if (!response.ok) return null;

    const body: unknown = await response.json();
    const offer = parseFoundingOffer(Array.isArray(body) ? body[0] : body);
    return offerIsOpen(offer, Date.now()) ? offer : null;
  } catch {
    return null;
  }
}
