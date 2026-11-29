import "server-only";

import { HttpGoogleCalendarApi } from "@/lib/google-calendar/api";
import { refreshGoogleTokens, revokeGoogleToken, type GoogleTokens } from "@/lib/google-calendar/oauth";
import { disconnectWith } from "@/lib/google-calendar/sync";
import { getValidAccessTokenWith, type TokenSecretsStore } from "@/lib/google-calendar/tokens";
import { resolveGoogleFetch, resolveGoogleOAuthClient } from "@/lib/google-calendar/transport";
import type { Database } from "@/lib/database/types/database";
import { decryptIntegrationSecret, encryptIntegrationSecret } from "@/lib/integrations/crypto";
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { CalendarFeedChoice } from "@/shared/types/calendar-feed";

/**
 * The one module that reads, refreshes and deletes a person's Google keys,
 * and the connection row around them. Service role throughout; every caller
 * has already been authorised (app/actions/google-calendar.ts, the callback
 * route, the sender), and every query names the company and the person.
 *
 * No returned value, thrown message or log line contains a token.
 */

export type GoogleCalendarConnectionRow = Database["public"]["Tables"]["google_calendar_connections"]["Row"];
type SecretRow = Database["public"]["Tables"]["google_calendar_connection_secrets"]["Row"];

/** Refresh a quiet connection well before Google's six months of disuse. */
export const KEEPALIVE_AFTER_DAYS = 30;

function db() {
  return createServiceRoleClient();
}

export async function getGoogleCalendarConnection(
  companyId: string,
  userId: string,
): Promise<GoogleCalendarConnectionRow | null> {
  const { data, error } = await db()
    .from("google_calendar_connections")
    .select("*")
    .eq("company_id", companyId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not read the Google Calendar connection.");
  return data;
}

export async function getGoogleCalendarConnectionById(
  companyId: string,
  connectionId: string,
): Promise<GoogleCalendarConnectionRow | null> {
  const { data, error } = await db()
    .from("google_calendar_connections")
    .select("*")
    .eq("company_id", companyId)
    .eq("id", connectionId)
    .maybeSingle();
  if (error) throw new Error("Could not read the Google Calendar connection.");
  return data;
}

async function writeTokens(
  connection: Pick<GoogleCalendarConnectionRow, "id" | "company_id">,
  tokens: { accessToken: string; accessTokenExpiresAt: Date; refreshToken: string },
): Promise<void> {
  const { error } = await db()
    .from("google_calendar_connection_secrets")
    .upsert(
      {
        connection_id: connection.id,
        company_id: connection.company_id,
        access_token_ciphertext: encryptIntegrationSecret(tokens.accessToken),
        access_token_expires_at: tokens.accessTokenExpiresAt.toISOString(),
        refresh_token_ciphertext: encryptIntegrationSecret(tokens.refreshToken),
        refresh_token_expires_at: null,
        refresh_lock_until: null,
      },
      { onConflict: "connection_id" },
    );
  if (error) throw new Error("Could not store the Google keys.");
}

/**
 * Store a fresh sign-in. The connection starts at "setup": the calendar is
 * made by the first run (lib/google-calendar/run.ts). A person connecting
 * again keeps their calendar id, so the first run can carry on in the same
 * calendar when it is still there.
 */
export async function saveGoogleCalendarSignIn(input: {
  companyId: string;
  userId: string;
  choice: CalendarFeedChoice;
  tokens: GoogleTokens & { refreshToken: string };
}): Promise<GoogleCalendarConnectionRow> {
  const client = db();
  const existing = await getGoogleCalendarConnection(input.companyId, input.userId);
  const values = {
    status: "setup" as const,
    scope: input.choice.scope,
    technician_id: input.choice.scope === "technician" ? input.choice.technicianId : null,
    connected_at: new Date().toISOString(),
    disconnected_at: null,
    sync_lock_until: null,
    last_error_code: null,
    last_error_at: null,
    calendar_recreated_at: null,
  };

  let connection: GoogleCalendarConnectionRow;
  if (existing) {
    const { data, error } = await client
      .from("google_calendar_connections")
      .update(values)
      .eq("company_id", input.companyId)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) throw new Error("Could not save the Google Calendar connection.");
    connection = data;
  } else {
    const { data, error } = await client
      .from("google_calendar_connections")
      .insert({ company_id: input.companyId, user_id: input.userId, ...values })
      .select("*")
      .single();
    if (error || !data) throw new Error("Could not save the Google Calendar connection.");
    connection = data;
  }

  await writeTokens(connection, {
    accessToken: input.tokens.accessToken,
    accessTokenExpiresAt: input.tokens.accessTokenExpiresAt,
    refreshToken: input.tokens.refreshToken,
  });
  return connection;
}

async function readSecrets(connectionId: string): Promise<SecretRow | null> {
  const { data, error } = await db()
    .from("google_calendar_connection_secrets")
    .select("*")
    .eq("connection_id", connectionId)
    .maybeSingle();
  if (error) throw new Error("Could not read the Google keys.");
  return data;
}

export async function markGoogleCalendarReauthRequired(connectionId: string): Promise<void> {
  await db()
    .from("google_calendar_connections")
    .update({ status: "reauth_required", sync_lock_until: null })
    .eq("id", connectionId)
    .in("status", ["active", "setup"]);
}

/** The Supabase side of the single-flight refresh (lib/google-calendar/tokens.ts). */
function secretsStoreFor(connection: Pick<GoogleCalendarConnectionRow, "id" | "company_id">): TokenSecretsStore {
  return {
    async read() {
      const row = await readSecrets(connection.id);
      if (!row) return null;
      return {
        accessToken: decryptIntegrationSecret(row.access_token_ciphertext),
        accessTokenExpiresAt: new Date(row.access_token_expires_at),
        refreshToken: decryptIntegrationSecret(row.refresh_token_ciphertext),
        version: row.updated_at,
        refreshLockUntil: row.refresh_lock_until ? new Date(row.refresh_lock_until) : null,
      };
    },
    async claimRefreshLock(now, until) {
      const { data } = await db()
        .from("google_calendar_connection_secrets")
        .update({ refresh_lock_until: until.toISOString() })
        .eq("connection_id", connection.id)
        .or(`refresh_lock_until.is.null,refresh_lock_until.lt.${now.toISOString()}`)
        .select("connection_id");
      return (data?.length ?? 0) > 0;
    },
    async write(tokens) {
      const current = tokens.refreshToken ? null : await readSecrets(connection.id);
      const refreshToken = tokens.refreshToken ?? (current ? decryptIntegrationSecret(current.refresh_token_ciphertext) : null);
      if (!refreshToken) throw new Error("Could not store the Google keys.");
      await writeTokens(connection, { accessToken: tokens.accessToken, accessTokenExpiresAt: tokens.accessTokenExpiresAt, refreshToken });
    },
    async releaseRefreshLock() {
      await db().from("google_calendar_connection_secrets").update({ refresh_lock_until: null }).eq("connection_id", connection.id);
    },
    async markReauthRequired() {
      await markGoogleCalendarReauthRequired(connection.id);
    },
  };
}

/**
 * A valid access token, refreshed by one caller at a time. Throws
 * GoogleCalendarError "auth" and marks the connection when Google refuses.
 */
export function getValidGoogleAccessToken(
  connection: Pick<GoogleCalendarConnectionRow, "id" | "company_id">,
  options: { force?: boolean } = {},
): Promise<string> {
  const client = resolveGoogleOAuthClient();
  const fetchImpl = resolveGoogleFetch();
  return getValidAccessTokenWith(
    secretsStoreFor(connection),
    (refreshToken) => refreshGoogleTokens({ client, fetch: fetchImpl, refreshToken }),
    options,
  );
}

/** The Calendar API for this connection, with a token that refreshes itself. */
export function googleApiForConnection(connection: Pick<GoogleCalendarConnectionRow, "id" | "company_id">): HttpGoogleCalendarApi {
  return new HttpGoogleCalendarApi({
    getAccessToken: (options) => getValidGoogleAccessToken(connection, options),
    fetch: resolveGoogleFetch(),
  });
}

/** True when the keys have not been refreshed for KEEPALIVE_AFTER_DAYS. */
export async function googleCalendarNeedsKeepalive(connectionId: string): Promise<boolean> {
  const secrets = await readSecrets(connectionId);
  if (!secrets) return false;
  return Date.now() - new Date(secrets.updated_at).getTime() > KEEPALIVE_AFTER_DAYS * 86_400_000;
}

export async function saveGoogleCalendarChoice(input: {
  companyId: string;
  userId: string;
  choice: CalendarFeedChoice;
}): Promise<GoogleCalendarConnectionRow | null> {
  const { data, error } = await db()
    .from("google_calendar_connections")
    .update({
      scope: input.choice.scope,
      technician_id: input.choice.scope === "technician" ? input.choice.technicianId : null,
      last_error_code: null,
      last_error_at: null,
    })
    .eq("company_id", input.companyId)
    .eq("user_id", input.userId)
    .neq("status", "disconnected")
    .select("*")
    .maybeSingle();
  if (error) throw new Error("Could not save the Google Calendar connection.");
  return data;
}

/**
 * Disconnect: optionally delete the Altair jobs calendar in Google (while
 * the keys still work), tell Google to forget Altair, then delete the keys,
 * which job is which event, and the queue. When the person keeps the
 * calendar, its id is kept too, so connecting again fills the same calendar
 * instead of making a second one.
 */
export async function disconnectGoogleCalendar(input: {
  companyId: string;
  userId: string;
  deleteCalendar: boolean;
}): Promise<{ calendarDeleted: boolean }> {
  const connection = await getGoogleCalendarConnection(input.companyId, input.userId);
  if (!connection || connection.status === "disconnected") return { calendarDeleted: false };

  const secrets = await readSecrets(connection.id);
  const { calendarDeleted } = await disconnectWith({
    calendarId: connection.google_calendar_id,
    deleteCalendar: input.deleteCalendar,
    // Only while the keys are thought to work; a refused key cannot delete.
    api: secrets && connection.status !== "reauth_required" ? googleApiForConnection(connection) : null,
    revoke: async () =>
      secrets
        ? revokeGoogleToken({ fetch: resolveGoogleFetch(), token: decryptIntegrationSecret(secrets.refresh_token_ciphertext) })
        : false,
    purge: async ({ forgetCalendar }) => {
      const client = db();
      const results = await Promise.all([
        client.from("google_calendar_connection_secrets").delete().eq("company_id", input.companyId).eq("connection_id", connection.id),
        client.from("google_calendar_events").delete().eq("company_id", input.companyId).eq("connection_id", connection.id),
        client.from("google_calendar_sync_queue").delete().eq("company_id", input.companyId).eq("connection_id", connection.id),
      ]);
      if (results.some((result) => result.error)) throw new Error("Could not delete the Google keys.");
      const { error } = await client
        .from("google_calendar_connections")
        .update({
          status: "disconnected",
          disconnected_at: new Date().toISOString(),
          sync_lock_until: null,
          last_error_code: null,
          last_error_at: null,
          calendar_recreated_at: null,
          ...(forgetCalendar ? { google_calendar_id: null, calendar_name: null, connected_email: null } : {}),
        })
        .eq("company_id", input.companyId)
        .eq("id", connection.id);
      if (error) throw new Error("Could not record the disconnect.");
    },
  });
  return { calendarDeleted };
}
