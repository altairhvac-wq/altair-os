import type { Metadata } from "next";
import { stopReviewRequestsAction } from "@/app/actions/review-requests";
import { verifyReviewStopLink } from "@/lib/review-requests/links";
import { loadStopLinkCompany } from "@/lib/review-requests/settings";
import { PublicDocumentMessage } from "@/shared/components/public/PublicDocumentMessage";
import { REVIEW_EMAIL_COPY } from "@/shared/lib/review-requests";

/**
 * Behind "Don't send me review requests" in a Google review request email.
 *
 * The customer has no account; the signed link (customer id + HMAC, see
 * lib/review-requests/links.ts) is all they bring, and all it allows is this
 * one stop. Opening the page changes nothing, because mail scanners open
 * links: the button posts to stopReviewRequestsAction, which checks the link
 * again. Every state is a plain sentence; a bad or edited link reads "This
 * link is not valid", never an error page.
 */

/** A personal link from an email: never indexed, never cached. */
export const metadata: Metadata = {
  title: "Review requests",
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2";

export default async function StopReviewRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const state = first(params.state);

  if (first(params.test) === "1") {
    return (
      <PublicDocumentMessage
        title="This was a test"
        body="Nothing was changed. When a customer presses this link in a real review request, they stop getting review requests from you."
      />
    );
  }

  if (state === "busy") {
    return (
      <PublicDocumentMessage
        title="That did not go through"
        body="Please open the link from your email again in a few minutes."
      />
    );
  }

  const customerId = first(params.c);
  const token = first(params.t);
  const valid = state !== "invalid" && verifyReviewStopLink(customerId, token);
  const company = valid ? await loadStopLinkCompany(customerId.toLowerCase()) : null;

  if (!valid || !company || !token) {
    return (
      <PublicDocumentMessage
        title="This link is not valid"
        body="It may be incomplete or changed. Open it again from the email. If it still does not work, reply to that email and ask the company not to send review requests."
      />
    );
  }

  if (state === "done" || company.optedOut) {
    return (
      <PublicDocumentMessage
        title="You will not get review requests"
        body={`${company.companyName} will not email you asking for a review again. Invoices and other messages from them still come as usual.`}
      />
    );
  }

  return (
    <PublicDocumentMessage
      title="Stop review requests"
      body={`Press the button and ${company.companyName} will not email you asking for a review again. Invoices and other messages from them still come as usual.`}
    >
      <form action={stopReviewRequestsAction}>
        <input type="hidden" name="c" value={customerId.toLowerCase()} />
        <input type="hidden" name="t" value={token} />
        <button type="submit" className={buttonClass}>
          {REVIEW_EMAIL_COPY.stopLink}
        </button>
      </form>
    </PublicDocumentMessage>
  );
}
