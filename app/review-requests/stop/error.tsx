"use client";

import { PublicDocumentMessage } from "@/shared/components/public/PublicDocumentMessage";

/** Never a raw error for a customer who followed a link from an email. */
export default function StopReviewRequestsError() {
  return (
    <PublicDocumentMessage
      title="That did not go through"
      body="Something went wrong on our end. Please open the link from your email again in a few minutes."
    />
  );
}
