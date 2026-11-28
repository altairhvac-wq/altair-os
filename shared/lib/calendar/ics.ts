/**
 * A small iCalendar (RFC 5545) writer for read-only calendar links.
 *
 * Only what a subscribed calendar needs: one VCALENDAR of VEVENTs with UTC
 * times. Pure and dependency-free so scripts/verify-calendar-feed.mjs runs it
 * as shipped.
 *
 *   - Lines end in CRLF (3.1).
 *   - Lines longer than 75 octets are folded: CRLF then one space (3.1),
 *     never inside a multi-byte UTF-8 character.
 *   - TEXT values escape backslash, semicolon, comma and newline (3.3.11).
 *   - Times are written in UTC "Z" form (3.3.5, form #2), so no VTIMEZONE is
 *     needed and every calendar app shows the same moment.
 */

export type IcsEvent = {
  /** Stable across fetches, so a calendar updates the event instead of adding a copy. */
  readonly uid: string;
  readonly start: Date;
  readonly end: Date;
  readonly summary: string;
  readonly location?: string | null;
  readonly description?: string | null;
  readonly url?: string | null;
  readonly lastModified?: Date | null;
};

export type IcsCalendar = {
  readonly name: string;
  readonly description?: string | null;
  /** IANA zone the company works in; a display hint only (all times are UTC). */
  readonly timeZone?: string | null;
  readonly events: readonly IcsEvent[];
  /** The moment the file was written (DTSTAMP). */
  readonly generatedAt: Date;
};

const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;

const encoder = new TextEncoder();

function octets(value: string): number {
  return encoder.encode(value).length;
}

/** TEXT escaping (RFC 5545 3.3.11), with other control characters removed. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** A URI or other non-TEXT value: one line, no control characters. */
function cleanValue(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, "");
}

/**
 * Folds one content line to at most 75 octets per physical line. Each
 * continuation starts with a single space, which counts toward its 75.
 */
export function foldIcsLine(line: string): string {
  if (octets(line) <= MAX_LINE_OCTETS) return line;

  const parts: string[] = [];
  let current = "";
  let currentOctets = 0;
  let limit = MAX_LINE_OCTETS;

  for (const char of line) {
    const size = octets(char);
    if (currentOctets + size > limit) {
      parts.push(current);
      current = "";
      currentOctets = 0;
      limit = MAX_LINE_OCTETS - 1;
    }
    current += char;
    currentOctets += size;
  }
  parts.push(current);

  return parts.join(`${CRLF} `);
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

/** 2026-11-28T15:04:05.000Z -> 20261128T150405Z */
export function formatIcsUtc(date: Date): string {
  return (
    `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function textLine(name: string, value: string): string {
  return `${name}:${escapeIcsText(value)}`;
}

export function buildIcsCalendar(calendar: IcsCalendar): string {
  const stamp = formatIcsUtc(calendar.generatedAt);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Altair Operating System//Calendar link//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    textLine("X-WR-CALNAME", calendar.name),
  ];
  if (calendar.description) {
    lines.push(textLine("X-WR-CALDESC", calendar.description));
  }
  if (calendar.timeZone && /^[A-Za-z0-9_+\-/]+$/.test(calendar.timeZone)) {
    lines.push(`X-WR-TIMEZONE:${calendar.timeZone}`);
  }
  // Hints only: Apple and Outlook may honour them; Google keeps its own pace.
  lines.push("REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H");

  for (const event of calendar.events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${cleanValue(event.uid)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${formatIcsUtc(event.start)}`,
      `DTEND:${formatIcsUtc(event.end)}`,
    );
    if (event.lastModified) {
      lines.push(`LAST-MODIFIED:${formatIcsUtc(event.lastModified)}`);
    }
    lines.push(textLine("SUMMARY", event.summary));
    if (event.location) lines.push(textLine("LOCATION", event.location));
    if (event.description) lines.push(textLine("DESCRIPTION", event.description));
    if (event.url) lines.push(`URL:${cleanValue(event.url)}`);
    lines.push("STATUS:CONFIRMED", "TRANSP:OPAQUE", "END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}
