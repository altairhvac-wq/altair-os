import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/database/platform-admin";
import { readOwnPhotos } from "@/lib/store/own-photos";
import { readStoreOverrides } from "@/lib/store/overrides";
import { StoreAdminView } from "@/shared/components/platform-admin/store/StoreAdminView";

export const metadata: Metadata = { title: "Tool store" };

/** The owner's side of /tools: our own photos, the Amazon tracking ID, shop links, and which tools show. Platform admins only. */
export default async function PlatformStorePage() {
  await requirePlatformAdmin();
  const [data, photos] = await Promise.all([readStoreOverrides(), readOwnPhotos()]);
  return <StoreAdminView data={data} photos={photos} />;
}
