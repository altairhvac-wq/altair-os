import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/database/platform-admin";
import { readStoreOverrides } from "@/lib/store/overrides";
import { StoreAdminView } from "@/shared/components/platform-admin/store/StoreAdminView";

export const metadata: Metadata = { title: "Tool store" };

/** The owner's side of /tools: the Amazon tracking ID, shop links, and which tools show. Platform admins only. */
export default async function PlatformStorePage() {
  await requirePlatformAdmin();
  return <StoreAdminView data={await readStoreOverrides()} />;
}
