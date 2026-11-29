"use client";

import { trackEngagement } from "@/shared/lib/analytics/client";

/**
 * A link out to a School lesson on YouTube that records `video_play` with the
 * lesson's own slug ("school-superheat-subcooling"). The lesson plays on
 * YouTube, not here, so pressing "watch" is the play we can count; the
 * engagement client already skips opted-out and automated browsers.
 */
export function TrackedLessonLink({
  href,
  label,
  ariaLabel,
  className,
  children,
}: {
  readonly href: string;
  readonly label: string;
  readonly ariaLabel: string;
  readonly className: string;
  readonly children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={className}
      onClick={() => trackEngagement("video_play", label)}
      // A middle-click or "open in new tab" from the keyboard is a play too.
      onAuxClick={(event) => {
        if (event.button === 1) trackEngagement("video_play", label);
      }}
    >
      {children}
    </a>
  );
}
