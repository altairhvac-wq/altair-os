import {
  canFollowHelpNote,
  HELP_NOTES,
  type HelpPermissionMap,
} from "@/shared/lib/help/catalog";
import type { HelpNote } from "@/shared/lib/help/types";

/**
 * The how-to notes inside the technician app (/tech/help).
 *
 * The office Help page (/help) is behind the office shell, which sends a
 * technician back to the technician home, so the notes written for the phone
 * view were out of reach of the people they were written for (bug hunt
 * 2026-12-09). This is the same catalog, narrowed to what a technician can
 * act on: the notes written for the technician view, and the ones written for
 * a page outside both shells (installing the app on a phone).
 */

/** The technician Help screen, and one note inside it. */
export const TECHNICIAN_HELP_PATH = "/tech/help";

export function technicianHelpNotePath(slug: string): string {
  return `${TECHNICIAN_HELP_PATH}/${slug}`;
}

/** True for a note whose steps can be followed from the technician app. */
export function isTechnicianHelpNote(note: HelpNote): boolean {
  return note.surface === "technician" || note.surface === "any";
}

/** The technician-app notes this person can follow, in catalog order. */
export function listTechnicianHelpNotesFor(permissions: HelpPermissionMap): HelpNote[] {
  return HELP_NOTES.filter(
    (note) => isTechnicianHelpNote(note) && canFollowHelpNote(note, permissions),
  );
}
