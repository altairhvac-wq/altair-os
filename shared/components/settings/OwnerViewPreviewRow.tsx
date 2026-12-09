"use client";

import { Eye } from "lucide-react";
import { useStartOwnerViewPreview } from "@/shared/components/view-mode/useOwnerViewMode";
import { adminPanelActionClass } from "@/shared/design-system/shell";

/**
 * The owner's way to open the app as a technician or the dispatcher sees it.
 *
 * This used to be a permanent "View as" control in the top bar. It sits here,
 * beside the people it is about, and the top bar shows the control only while
 * a preview is on (as the way back). Owner permissions never change.
 */
export function OwnerViewPreviewRow({ companyId }: { companyId: string }) {
  const startPreview = useStartOwnerViewPreview(companyId);

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-altair-border px-3 py-2.5 sm:px-4">
      <Eye
        className="h-4 w-4 shrink-0 text-altair-ink-on-paper-muted"
        aria-hidden="true"
      />
      <p className="min-w-0 flex-1 basis-56 text-xs leading-snug text-altair-ink-on-paper-muted">
        See what your crew sees. This changes the menus only, and you keep
        your owner access.
      </p>
      <button
        type="button"
        onClick={() => startPreview("technician")}
        className={adminPanelActionClass}
      >
        Technician view
      </button>
      <button
        type="button"
        onClick={() => startPreview("dispatch")}
        className={adminPanelActionClass}
      >
        Dispatch view
      </button>
    </div>
  );
}
