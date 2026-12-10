import { formatDateInTimeZone } from "@/shared/lib/datetime";

export type CustomerStatus = "active" | "inactive";

/** Legacy DB/app value retained for activity metadata and row normalization. */
export type LegacyCustomerStatus = CustomerStatus | "lead";

export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  status: CustomerStatus;
  address: string;
  city: string;
  state: string;
  zip: string;
  totalJobs: number;
  totalRevenue: number;
  lastServiceDate?: string;
  /** List enrichment from ops-stats; true when ≥1 invoice status === "overdue". */
  hasOverdueInvoice?: boolean;
  tags: string[];
  notes?: string;
  createdAt: string;
  /**
   * The moment the record was made. `createdAt` is that moment's UTC day,
   * which is tomorrow for anything made in the evening in North America, so
   * screens show this one, in the company's time zone.
   */
  createdAtTimestamp?: string;
  archivedAt?: string;
  deletedAt?: string;
  deleteAfter?: string;
};

export type CustomerLifecycleState = "active" | "archived" | "deleted";

export type CustomerFormData = {
  name: string;
  email: string;
  phone: string;
  company: string;
  status: CustomerStatus;
  address: string;
  city: string;
  state: string;
  zip: string;
  notes: string;
};

export const CUSTOMER_STATUS_OPTIONS: { value: CustomerStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function normalizeCustomerStatus(
  status: LegacyCustomerStatus | string,
): CustomerStatus {
  return status === "inactive" ? "inactive" : "active";
}

export function formatCustomerStatusLabel(
  status: LegacyCustomerStatus | string,
): string {
  const normalized = normalizeCustomerStatus(status);
  return normalized === "active" ? "Active" : "Inactive";
}

export const CUSTOMER_LIFECYCLE_FILTER_OPTIONS: {
  value: CustomerLifecycleState;
  label: string;
}[] = [
  { value: "active", label: "Active customers" },
  { value: "archived", label: "Archived" },
  { value: "deleted", label: "Recently Deleted" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeCustomerFormData(
  data: CustomerFormData,
): CustomerFormData {
  return {
    name: data.name.trim(),
    email: data.email.trim(),
    phone: data.phone.trim(),
    company: data.company.trim(),
    status: normalizeCustomerStatus(data.status),
    address: data.address.trim(),
    city: data.city.trim(),
    state: data.state.trim(),
    zip: data.zip.trim(),
    notes: data.notes.trim(),
  };
}

export function validateCustomerFormData(
  data: CustomerFormData,
  options?: {
    requireContact?: boolean;
    requireAddress?: boolean;
  },
): string | null {
  const normalized = normalizeCustomerFormData(data);
  const requireContact = options?.requireContact ?? true;
  const requireAddress = options?.requireAddress ?? true;

  if (!normalized.name) {
    return "Customer name is required.";
  }

  if (normalized.email && !EMAIL_PATTERN.test(normalized.email)) {
    return "Enter a valid email address.";
  }

  if (requireContact) {
    if (!normalized.email) {
      return "Email is required.";
    }
    if (!normalized.phone) {
      return "Phone is required.";
    }
  }

  if (requireAddress) {
    if (!normalized.address) {
      return "Street address is required.";
    }
    if (!normalized.city) {
      return "City is required.";
    }
    if (!normalized.state) {
      return "State is required.";
    }
    if (!normalized.zip) {
      return "ZIP code is required.";
    }
  }

  return null;
}

export const CUSTOMER_CONTACT_REQUIRED_MESSAGE =
  "Add a phone number or an email address.";

/**
 * What it takes to SAVE a customer (new customer, lead conversion, import):
 * a name and one way to reach them — phone OR email. The service address is
 * optional.
 *
 * Saving used to require email AND phone AND a full address. A homeowner with
 * no email could not be added without inventing one, and that invented address
 * then received their estimates and invoices (retention audit 2026-11-12).
 * Records missing details still land in the "Needs info" queue, which is
 * where completeness is asked for, not at the door.
 *
 * `validateCustomerFormData(..., { requireContact, requireAddress })` keeps
 * its old meaning: it is the "complete profile" test the queues use.
 */
export function validateCustomerRecord(data: CustomerFormData): string | null {
  const validationError = validateCustomerFormData(data, {
    requireContact: false,
    requireAddress: false,
  });
  if (validationError) {
    return validationError;
  }

  const normalized = normalizeCustomerFormData(data);
  if (!normalized.phone && !normalized.email) {
    return CUSTOMER_CONTACT_REQUIRED_MESSAGE;
  }

  return null;
}

export function mapCustomerToFormData(customer: Customer): CustomerFormData {
  return {
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    company: customer.company ?? "",
    status: customer.status,
    address: customer.address,
    city: customer.city,
    state: customer.state,
    zip: customer.zip,
    notes: customer.notes ?? "",
  };
}

export function getCustomerInitials(name: string): string {
  // Initials must match the *displayed* name: strip any leading
  // "[Demo]"-style tag and ignore non-alphanumeric tokens so
  // "[Demo] Sarah Nguyen" yields "SN", not "[S".
  const cleaned = name.replace(/^\s*\[[^\]]*\]\s*/, "").trim();
  const initials = cleaned
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return initials || cleaned.slice(0, 1).toUpperCase() || "?";
}

/**
 * Whole-dollar currency for GLANCE surfaces only — dashboard KPIs, stat
 * strips, chart axes, report headline numbers. Rounds: $1,234.56 renders as
 * "$1,235".
 *
 * Never use this where money changes hands or where figures must reconcile.
 * Rounded line items visibly fail to sum against a rounded total, and a
 * rounded "Pay now" amount does not match what the card is actually charged.
 * Those surfaces use `formatCurrencyExact`.
 */
export function formatCurrency(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

/**
 * Exact currency, always two decimals — the required formatter for every
 * surface where an amount is transacted, reconciled, or read as a figure of
 * record: invoice and estimate documents (line items, subtotal, tax, total,
 * balance), payment capture and history, and billing emails.
 *
 * Stripe charges the exact balance in cents, so the amount shown above a
 * "Pay now" control must be the exact amount too.
 */
export function formatCurrencyExact(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatDate(
  date: string,
  timeZone?: string,
): string {
  return formatDateInTimeZone(date, timeZone);
}
