import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWebsiteFormByKey, getWebsiteFormCompanyFace, isWebsiteForms232Installed } from "@/lib/website-forms/forms";
import { HostedRequestForm } from "@/shared/components/website-form/HostedRequestForm";
import { isWebsiteFormKey } from "@/shared/types/website-form";

/**
 * A shop's hosted request page (Website Form, migration 232):
 * altair-op.com/request/<key>. A shop links to it, or shows it inside its own
 * website (this path alone may be framed: next.config.ts and FrameGuard).
 * `?embed=1` drops the outer page so it sits cleanly in a frame.
 *
 * Shows only the shop's name and phone. Never indexed: it is the shop's page,
 * not ours.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Request service",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ embed?: string }>;
};

export default async function WebsiteFormRequestPage({ params, searchParams }: Props) {
  const { key } = await params;
  const { embed } = await searchParams;
  if (!isWebsiteFormKey(key) || !(await isWebsiteForms232Installed())) notFound();
  const form = await getWebsiteFormByKey(key);
  if (!form || !form.enabled) notFound();
  const face = await getWebsiteFormCompanyFace(form.companyId);
  if (!face) notFound();
  const embedded = embed === "1";

  return (
    <main className={embedded ? "min-h-full bg-white" : "min-h-full bg-stone-100 px-4 py-10 sm:py-16"}>
      <div className={embedded ? "mx-auto max-w-xl p-4 sm:p-6" : "mx-auto max-w-xl rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8"}>
        <HostedRequestForm formKey={key} companyName={face.name} companyPhone={face.phone} />
      </div>
    </main>
  );
}
