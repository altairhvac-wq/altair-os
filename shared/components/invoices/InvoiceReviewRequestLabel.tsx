/**
 * "Review request sent Nov 28" on the invoice screen, for people who handle
 * billing, once a Google review request went out for this invoice
 * (migration 224). Nothing is drawn otherwise.
 */
export function InvoiceReviewRequestLabel({ sentAtLabel }: { readonly sentAtLabel: string }) {
  return (
    <p
      data-testid="invoice-review-request-label"
      className="mb-3 mr-2 inline-flex items-center gap-1.5 rounded-lg bg-altair-paper-subtle px-2.5 py-1 text-xs font-semibold text-altair-ink-secondary"
    >
      <span aria-hidden="true">★</span> Review request sent {sentAtLabel}
    </p>
  );
}
