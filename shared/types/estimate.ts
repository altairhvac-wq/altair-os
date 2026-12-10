import {
  addDaysToDateOnly,
  getCompanyTimeZone,
  getDateOnlyInTimeZone,
} from "@/shared/lib/datetime";
import type { JobStatus } from "@/shared/types/job";

export type EstimateStatus =
  | "draft"
  | "sent"
  | "approved"
  | "declined"
  | "converted"
  | "cancelled";

export type EstimateLineItem = {
  id: string;
  serviceItemId?: string;
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
};

export type Estimate = {
  id: string;
  estimateNumber: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  jobId?: string;
  jobNumber?: string;
  status: EstimateStatus;
  lineItems: EstimateLineItem[];
  lineItemCount?: number;
  subtotal: number;
  taxRate: number;
  tax?: number;
  total: number;
  validUntil?: string;
  notes?: string;
  createdAt: string;
  /**
   * The moment the record was made. `createdAt` is that moment's UTC day,
   * which is tomorrow for anything made in the evening in North America, so
   * screens show this one, in the company's time zone.
   */
  createdAtTimestamp?: string;
  updatedAt?: string;
  sentAt?: string;
  approvedAt?: string;
  archivedAt?: string;
  deletedAt?: string;
  deleteAfter?: string;
};

export type EstimateLifecycleState = "active" | "archived" | "deleted";

export const ESTIMATE_LIFECYCLE_FILTER_OPTIONS: {
  value: EstimateLifecycleState;
  label: string;
}[] = [
  { value: "active", label: "Active estimates" },
  { value: "archived", label: "Archived" },
  { value: "deleted", label: "Recently Deleted" },
];

export type EstimateDetail = Estimate & {
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerAddressLine2?: string;
  customerCity?: string;
  customerState?: string;
  customerZip?: string;
};

export type EstimateLineItemFormData = {
  serviceItemId?: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
};

export type FieldEstimateFormData = {
  lineItems: EstimateLineItemFormData[];
  notes?: string;
};

export type EstimateFormData = {
  customerId: string;
  jobId?: string;
  status: EstimateStatus;
  validUntil: string;
  notes: string;
  taxRate: number;
  lineItems: EstimateLineItemFormData[];
};

export const ESTIMATE_STATUS_OPTIONS: {
  value: EstimateStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "approved", label: "Approved" },
  { value: "declined", label: "Declined" },
  { value: "converted", label: "Converted" },
  { value: "cancelled", label: "Cancelled" },
];

export const ESTIMATE_VALIDITY_DAYS = 30;

export function calculateLineItemTotal(
  quantity: number,
  unitPrice: number,
): number {
  // A quantity and a price are each kept to two decimals, so they multiply
  // exactly as whole hundredths: 0.5 x $64.35 is 3,217.5 cents, which is
  // $32.18. Multiplied as they are, the same product is 32.17499... in
  // floating point and comes out a cent short. Whole quantities never hit
  // this; part-hours of labor do. The database multiplies exactly too, so
  // this keeps the screen and the saved total the same.
  const hundredths = Math.round(quantity * 100);
  const cents = Math.round(unitPrice * 100);
  if (
    Math.abs(quantity * 100 - hundredths) < 1e-6 &&
    Math.abs(unitPrice * 100 - cents) < 1e-6
  ) {
    return Math.round((hundredths * cents) / 100) / 100;
  }
  return roundCurrency(quantity * unitPrice);
}

export function calculateEstimateSubtotal(
  lineItems: Pick<EstimateLineItem, "quantity" | "unitPrice">[],
): number {
  return roundCurrency(
    lineItems.reduce(
      (sum, item) => sum + calculateLineItemTotal(item.quantity, item.unitPrice),
      0,
    ),
  );
}

export function calculateTaxableSubtotal(
  lineItems: Pick<EstimateLineItem, "quantity" | "unitPrice" | "taxable">[],
): number {
  return roundCurrency(
    lineItems.reduce((sum, item) => {
      if (!item.taxable) return sum;
      return sum + calculateLineItemTotal(item.quantity, item.unitPrice);
    }, 0),
  );
}

export function calculateTaxAmount(
  taxableSubtotal: number,
  taxRate: number,
): number {
  const normalizedRate = Math.max(taxRate, 0);
  return roundCurrency(taxableSubtotal * (normalizedRate / 100));
}

export function calculateEstimateTotals(
  lineItems: Pick<EstimateLineItem, "quantity" | "unitPrice" | "taxable">[],
  taxRate: number,
): { subtotal: number; taxableSubtotal: number; tax: number; total: number } {
  const subtotal = calculateEstimateSubtotal(lineItems);
  const taxableSubtotal = calculateTaxableSubtotal(lineItems);
  const tax = calculateTaxAmount(taxableSubtotal, taxRate);
  const total = roundCurrency(subtotal + tax);

  return { subtotal, taxableSubtotal, tax, total };
}

export function calculateEstimateTotal(
  lineItems: Pick<EstimateLineItem, "quantity" | "unitPrice" | "taxable">[],
  taxRate = 0,
): number {
  return calculateEstimateTotals(lineItems, taxRate).total;
}

export function getDefaultValidUntilDate(
  fromDate: Date = new Date(),
  timeZone: string = getCompanyTimeZone(),
): string {
  const startDateOnly = getDateOnlyInTimeZone(fromDate, timeZone);
  return addDaysToDateOnly(startDateOnly, ESTIMATE_VALIDITY_DAYS, timeZone);
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatEstimateStatus(status: EstimateStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

/** Sent estimates can be emailed again without changing status. */
export function canResendEstimateEmail(status: EstimateStatus): boolean {
  return status === "sent";
}

const ALLOWED_ESTIMATE_STATUS_TRANSITIONS: Readonly<
  Partial<Record<EstimateStatus, readonly EstimateStatus[]>>
> = {
  draft: ["sent", "cancelled"],
  sent: ["approved", "declined", "cancelled"],
  approved: ["cancelled"],
  declined: ["cancelled"],
};

/** Server-side guard mirroring EstimateStatusActions UI transitions. */
export function isAllowedEstimateStatusTransition(
  fromStatus: EstimateStatus,
  toStatus: EstimateStatus,
): boolean {
  if (fromStatus === toStatus) {
    return false;
  }

  if (toStatus === "converted") {
    return false;
  }

  const allowed = ALLOWED_ESTIMATE_STATUS_TRANSITIONS[fromStatus];
  return allowed?.includes(toStatus) ?? false;
}

export function getCreateEstimateJobBlockReason(
  jobStatus: JobStatus,
): string | null {
  if (jobStatus === "cancelled") {
    return "Estimates cannot be created for cancelled jobs.";
  }

  return null;
}

export function getSendEstimateJobBlockReason(
  jobStatus: JobStatus,
): string | null {
  if (jobStatus === "cancelled") {
    return "Estimates cannot be sent for cancelled jobs.";
  }

  return null;
}

export function formatTaxRate(taxRate: number): string {
  const normalized = roundCurrency(Math.max(taxRate, 0));
  return Number.isInteger(normalized)
    ? String(normalized)
    : normalized.toFixed(2).replace(/\.?0+$/, "");
}
