import Image from "next/image";

/**
 * A phone-shaped frame around one real capture of the technician view
 * (public/marketing/screenshots/technician/, 1179 x 2097; see
 * shared/lib/site/for-techs.ts for how they were taken).
 */
export function PhoneShot({ src, alt, priority }: { readonly src: string; readonly alt: string; readonly priority?: boolean }) {
  return (
    <div className="rounded-[2.1rem] border border-[rgba(230,227,220,0.16)] bg-[#141712] p-2 shadow-[0_30px_70px_-35px_rgba(0,0,0,0.95)]">
      <div className="overflow-hidden rounded-[1.6rem] bg-[#f4f1ea]">
        <Image src={src} alt={alt} width={1179} height={2097} sizes="(min-width: 768px) 260px, 220px" priority={priority} className="block h-auto w-full" />
      </div>
    </div>
  );
}
