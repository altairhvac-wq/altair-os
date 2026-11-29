import "server-only";

import { GoogleCalendarError, isGoogleCalendarError } from "@/lib/google-calendar/errors";
import type { GoogleTokens } from "@/lib/google-calendar/oauth";

/**
 * One valid access token, refreshed by one caller at a time.
 *
 * The QuickBooks rule (lib/accounting/connection.ts), kept for Google:
 * an access token lives an hour; when it is within five minutes of the end
 * (or a call came back 401), the caller first CLAIMS refresh_lock_until with
 * a conditional update. Only the winner refreshes. Anyone who loses the claim
 * waits for the winner's new token instead of refreshing too. Google usually
 * keeps the same refresh token, but may hand out a new one; when it does,
 * the new one is the one stored, and two refreshes racing on the old one
 * would leave one of them refused.
 *
 * The store is an interface so scripts/verify-google-calendar.mjs can run
 * this exact code against two racing callers. The Supabase store is in
 * lib/google-calendar/connection.ts.
 */

export type SecretSnapshot = {
  readonly accessToken: string;
  readonly accessTokenExpiresAt: Date;
  readonly refreshToken: string;
  /** Changes on every write; how a waiting caller sees the winner finish. */
  readonly version: string;
  readonly refreshLockUntil: Date | null;
};

export interface TokenSecretsStore {
  read(): Promise<SecretSnapshot | null>;
  /** True if this caller now holds the lock (it was free or expired). */
  claimRefreshLock(now: Date, until: Date): Promise<boolean>;
  /** Stores new tokens and frees the lock. A null refresh token keeps the old one. */
  write(tokens: { accessToken: string; accessTokenExpiresAt: Date; refreshToken: string | null }): Promise<void>;
  releaseRefreshLock(): Promise<void>;
  markReauthRequired(): Promise<void>;
}

export const ACCESS_TOKEN_MARGIN_MS = 5 * 60_000;
const REFRESH_LOCK_MS = 30_000;
const REFRESH_WAIT_STEPS_MS = [300, 600, 1000, 1500, 2500, 4000];

export async function getValidAccessTokenWith(
  store: TokenSecretsStore,
  refresh: (refreshToken: string) => Promise<GoogleTokens>,
  options: { force?: boolean; sleep?: (ms: number) => Promise<void>; now?: () => Date } = {},
): Promise<string> {
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  const secrets = await store.read();
  if (!secrets) {
    await store.markReauthRequired();
    throw new GoogleCalendarError({ kind: "auth" });
  }
  const fresh = secrets.accessTokenExpiresAt.getTime() - now().getTime() > ACCESS_TOKEN_MARGIN_MS;
  if (fresh && !options.force) return secrets.accessToken;

  const started = now();
  const claimed = await store.claimRefreshLock(started, new Date(started.getTime() + REFRESH_LOCK_MS));
  if (!claimed) {
    for (const wait of REFRESH_WAIT_STEPS_MS) {
      await sleep(wait);
      const latest = await store.read();
      if (latest && latest.version !== secrets.version && !latest.refreshLockUntil) {
        return latest.accessToken;
      }
    }
    throw new GoogleCalendarError({ kind: "server" });
  }

  try {
    const tokens = await refresh(secrets.refreshToken);
    await store.write({
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshToken: tokens.refreshToken,
    });
    return tokens.accessToken;
  } catch (error) {
    await store.releaseRefreshLock();
    if (isGoogleCalendarError(error) && error.kind === "auth") {
      await store.markReauthRequired();
    }
    throw error;
  }
}
