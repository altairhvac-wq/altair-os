import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { TechnicianToolsView } from "@/shared/components/technician/TechnicianToolsView";

export const metadata: Metadata = {
  title: "Tools",
};

/**
 * /tech/tools: field calculators for the technician (and for an owner who
 * runs calls). Reads and writes nothing: the layout has already checked the
 * sign-in, the company and the billing gate, and the page itself holds only
 * calculators.
 */
export default async function TechnicianToolsPage() {
  const context = await getActiveCompanyContext();

  if (!context) {
    redirect("/setup");
  }

  return <TechnicianToolsView />;
}
