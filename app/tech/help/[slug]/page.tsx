import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { TechnicianHelpNoteView } from "@/shared/components/technician/TechnicianHelpNoteView";
import { canFollowHelpNote, getHelpNote } from "@/shared/lib/help/catalog";
import { isTechnicianHelpNote, TECHNICIAN_HELP_PATH } from "@/shared/lib/help/technician-help";
import type { HelpNote } from "@/shared/lib/help/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = getHelpNote(slug);
  return { title: note && isTechnicianHelpNote(note) ? note.title : "Help" };
}

/**
 * One how-to note inside the technician app. Only notes written for this
 * view that this sign-in can follow are shown: an office note's steps name
 * screens a technician cannot open, so its address (and a mistyped one) goes
 * back to the list, inside the app, not to the public site's "not found".
 */
export default async function TechnicianHelpNotePage({ params }: Props) {
  const context = await getActiveCompanyContext();

  if (!context) {
    redirect("/setup");
  }

  const { slug } = await params;
  const note = getHelpNote(slug);

  if (!note || !isTechnicianHelpNote(note) || !canFollowHelpNote(note, context.permissions)) {
    redirect(TECHNICIAN_HELP_PATH);
  }

  const related = (note.related ?? [])
    .map((relatedSlug) => getHelpNote(relatedSlug))
    .filter(
      (candidate): candidate is HelpNote =>
        candidate !== null &&
        isTechnicianHelpNote(candidate) &&
        canFollowHelpNote(candidate, context.permissions),
    );

  return <TechnicianHelpNoteView note={note} related={related} />;
}
