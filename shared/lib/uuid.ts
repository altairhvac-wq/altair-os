const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when the text has the shape of a record id.
 *
 * Record pages check this before asking the database. A link that was cut
 * short in a text message or mistyped is not a uuid, and Postgres answers
 * that with an error, which the page showed as "Something went wrong" when
 * the honest answer is "not found".
 */
export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
