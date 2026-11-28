import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";

/** Skeleton for Company costs while the costs and subscription revenue load. */
export default function CompanyCostsLoading() {
  return (
    <div className={`${pt.workspaceStack} pt-4`} aria-busy="true" aria-label="Loading company costs">
      <div className="h-10 w-full max-w-xl animate-pulse rounded-lg bg-[#EFE4CB] motion-reduce:animate-none" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-[6.5rem] animate-pulse rounded-2xl border border-[rgba(119,89,27,0.12)] bg-white motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl border border-[rgba(119,89,27,0.12)] bg-white motion-reduce:animate-none lg:col-span-7" />
        <div className="h-72 animate-pulse rounded-2xl border border-[rgba(119,89,27,0.12)] bg-white motion-reduce:animate-none lg:col-span-5" />
      </div>
    </div>
  );
}
