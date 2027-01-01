/**
 * Google wants a video's uploadDate with a time and a time zone. Where we only
 * have the day YouTube shows, noon Mountain stands in for the time: it keeps that
 * same day in every US time zone. Full timestamps pass through untouched.
 */
export function videoUploadDateTime(day: string): string {
  return day.includes("T") ? day : `${day}T12:00:00-07:00`;
}
