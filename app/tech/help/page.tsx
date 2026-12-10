import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { TechnicianHelpView } from "@/shared/components/technician/TechnicianHelpView";
import { listTechnicianHelpNotesFor } from "@/shared/lib/help/technician-help";

export const metadata: Metadata = {
  title: "Help",
};

/**
 * /tech/help: the how-to notes for the technician view. The layout has
 * already checked the sign-in, the company and the billing gate; the page
 * reads only the fixed note catalog, narrowed to this person's permissions.
 */
export default async function TechnicianHelpPage() {
  const context = await getActiveCompanyContext();

  if (!context) {
    redirect("/setup");
  }

  // Only what the list needs crosses to the browser: the source-file anchors
  // the verifier reads stay on the server.
  const notes = listTechnicianHelpNotesFor(context.permissions).map((note) => ({
    slug: note.slug,
    title: note.title,
    summary: note.summary,
    steps: note.steps,
    goodToKnow: note.goodToKnow,
    alsoAsked: note.alsoAsked,
  }));

  return <TechnicianHelpView notes={notes} />;
}
