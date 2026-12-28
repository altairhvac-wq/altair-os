/**
 * The two line icons the owner's design draws that the icon set does not have: three rank chevrons for
 * "Veteran-Owned", and a screwdriver crossed with a wrench for the technician.
 */

type IconProps = { readonly className?: string; readonly strokeWidth?: number };

export function RankChevrons({ className, strokeWidth = 1.6 }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" className={className}>
      <path d="M4 9.4 12 2.5l8 6.9v3.2L12 5.9l-8 6.7z" />
      <path d="M4 14.6 12 7.9l8 6.7v3.2L12 11.1l-8 6.7z" />
      <path d="M4 19.8 12 13.1l8 6.7v1.9l-8-5.4-8 5.4z" />
    </svg>
  );
}

export function CrossedTools({ className, strokeWidth = 1.7 }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3.2 6.2 6.2 3.2l3 1.2 1 3-1.3 1.3-3-1z" />
      <path d="m9.4 9.4 7 7" />
      <path d="m15.3 17.7 2.4-2.4 3.2 3.2a1.7 1.7 0 0 1-2.4 2.4z" />
      <path d="M20.6 5.7a4 4 0 0 1-5.3 4.9L7 18.9a2 2 0 0 1-2.9-2.9l8.3-8.3a4 4 0 0 1 4.9-5.3l-2.4 2.4.6 2.7 2.7.6z" />
    </svg>
  );
}
