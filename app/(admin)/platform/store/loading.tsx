import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";

/** Skeleton for the tool store settings while they load. */
export default function PlatformStoreLoading() {
  return (
    <div className={`${pt.workspaceStack} pt-4`} aria-busy="true" aria-label="Loading the tool store">
      <div className="h-10 w-full max-w-xl animate-pulse rounded-lg bg-[#EFE4CB] motion-reduce:animate-none" />
      <div className="h-48 animate-pulse rounded-2xl border border-[rgba(119,89,27,0.12)] bg-white motion-reduce:animate-none" />
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-2xl border border-[rgba(119,89,27,0.12)] bg-white motion-reduce:animate-none" />
      ))}
    </div>
  );
}
