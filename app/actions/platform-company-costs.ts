"use server";

import { revalidatePath } from "next/cache";
import type { User } from "@supabase/supabase-js";
import { getCurrentUser } from "@/lib/database/auth";
import { canAccessPlatformAdmin } from "@/lib/database/platform-admin";
import {
  confirmCompanyCostReceipt,
  createCompanyCostReceiptUpload,
  removeCompanyCostReceipts,
} from "@/lib/company-costs/receipts";
import {
  cancelBill,
  companyCostsToday,
  createCost,
  deleteBill,
  deleteCost,
  fillRepeatingBills,
  getCostWithBill,
  updateCost,
} from "@/lib/company-costs/store";
import {
  COMPANY_COSTS_PATH,
  COMPANY_COST_RECEIPT_MAX_BYTES,
  isCompanyCostReceiptMimeType,
  validateCompanyCostInput,
  type CompanyCostInput,
  type CompanyCostReceiptInput,
} from "@/shared/types/company-costs";

/**
 * Company costs (Platform > Company costs): the founder's own running costs.
 *
 * Platform admins only. Every action below checks the session itself with
 * requireCostsAdmin() before it reads or writes anything; the page being
 * behind the platform layout is not the authorisation. A caller who is not
 * a platform admin gets the same answer as a cost that does not exist.
 *
 * The tables have no access at all for signed-in sessions (migration 225),
 * so everything goes through the service role in lib/company-costs/ after
 * this check.
 */

export type CompanyCostActionResult = { error?: string; success?: string };

const NOT_ALLOWED = "This page is not available.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The platform-admin gate every action here starts with. */
async function requireCostsAdmin(): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user || !canAccessPlatformAdmin(user)) return null;
  return user;
}

function done(success: string): CompanyCostActionResult {
  revalidatePath(COMPANY_COSTS_PATH);
  return { success };
}

const FAILED = "That didn't save just now. Please try again.";
const MISSING = "Company costs need database update 225 before they can be saved.";

/**
 * Step one of adding a receipt: a one-object upload grant. The browser
 * uploads straight to private storage with it; nothing is recorded until the
 * cost is saved.
 */
export async function prepareCompanyCostReceiptUploadAction(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<{ error?: string; path?: string; token?: string }> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  if (typeof input?.fileName !== "string" || !input.fileName.trim()) return { error: "Choose a file." };
  if (!isCompanyCostReceiptMimeType(input.mimeType)) {
    return { error: "Receipts can be a PDF or a photo (JPG, PNG, WEBP or HEIC)." };
  }
  if (!(Number(input.sizeBytes) > 0) || Number(input.sizeBytes) > COMPANY_COST_RECEIPT_MAX_BYTES) {
    return { error: "Receipts can be up to 10 MB." };
  }
  const grant = await createCompanyCostReceiptUpload(input.fileName);
  return "error" in grant ? { error: grant.error } : grant;
}

async function resolveReceipt(
  receipt: CompanyCostReceiptInput | null | undefined,
): Promise<{ receipt: CompanyCostReceiptInput | null } | { error: string }> {
  if (!receipt) return { receipt: null };
  return confirmCompanyCostReceipt(receipt);
}

export async function createCompanyCostAction(input: {
  cost: CompanyCostInput;
  receipt?: CompanyCostReceiptInput | null;
}): Promise<CompanyCostActionResult> {
  const user = await requireCostsAdmin();
  if (!user) return { error: NOT_ALLOWED };
  const today = companyCostsToday();
  const checked = validateCompanyCostInput(input?.cost, today);
  if ("error" in checked) return { error: checked.error };
  const receipt = await resolveReceipt(input?.receipt);
  if ("error" in receipt) return { error: receipt.error };

  const outcome = await createCost({ value: checked.value, receipt: receipt.receipt, userId: user.id, today });
  if (!outcome.ok) {
    await removeCompanyCostReceipts([receipt.receipt?.path]);
    return { error: outcome.reason === "missing" ? MISSING : FAILED };
  }
  return done(
    checked.value.repeats === "once"
      ? "Cost saved."
      : `Saved. Altair adds it again every ${checked.value.repeats === "monthly" ? "month" : "year"} on the same day.`,
  );
}

export async function updateCompanyCostAction(input: {
  costId: string;
  cost: CompanyCostInput;
  /** For a month of a repeating bill: just this month, or this month and every one after. */
  scope?: "this" | "onward";
  /** keep: leave the receipt as it is; otherwise the new receipt, or null to remove it. */
  receipt: { keep: true } | { replace: CompanyCostReceiptInput | null };
}): Promise<CompanyCostActionResult> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  if (typeof input?.costId !== "string" || !UUID.test(input.costId)) return { error: "That cost no longer exists." };
  const today = companyCostsToday();
  const current = await getCostWithBill(input.costId);
  if (!current) return { error: "That cost no longer exists." };
  // A cost keeps how it repeats; to change that, delete it and add it again.
  const repeats = current.bill?.cadence ?? "once";
  const checked = validateCompanyCostInput({ ...input.cost, repeats }, today);
  if ("error" in checked) return { error: checked.error };

  let receipt: { keep: true } | { replace: CompanyCostReceiptInput | null } = { keep: true };
  if (input.receipt && "replace" in input.receipt) {
    const resolved = await resolveReceipt(input.receipt.replace);
    if ("error" in resolved) return { error: resolved.error };
    receipt = { replace: resolved.receipt };
  }

  const scope = current.bill && input.scope === "onward" ? "onward" : "this";
  const outcome = await updateCost({ current, value: checked.value, scope, receipt });
  if (!outcome.ok) {
    if ("replace" in receipt) await removeCompanyCostReceipts([receipt.replace?.path]);
    switch (outcome.reason) {
      case "other_period":
        return { error: "A repeating bill's date has to stay in the same month. To move it, delete this month and add a one-time cost." };
      case "date_onward":
        return { error: "The date can only change for just this month." };
      default:
        return { error: FAILED };
    }
  }
  return done(scope === "onward" ? "Saved for this month and the months after." : "Saved.");
}

export async function deleteCompanyCostAction(input: { costId: string }): Promise<CompanyCostActionResult> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  if (typeof input?.costId !== "string" || !UUID.test(input.costId)) return { error: "That cost no longer exists." };
  const current = await getCostWithBill(input.costId);
  if (!current) return { error: "That cost no longer exists." };
  const outcome = await deleteCost(current);
  if (!outcome.ok) return { error: FAILED };
  return done(current.bill ? "Deleted this month. Altair won't add it back." : "Cost deleted.");
}

export async function cancelCompanyCostBillAction(input: { costId: string }): Promise<CompanyCostActionResult> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  if (typeof input?.costId !== "string" || !UUID.test(input.costId)) return { error: "That bill no longer exists." };
  const current = await getCostWithBill(input.costId);
  if (!current?.bill) return { error: "That bill no longer exists." };
  if (current.bill.cancelled_on) return { error: "This subscription is already cancelled." };
  // Months already due are added first, so cancelling never loses one.
  const today = companyCostsToday();
  await fillRepeatingBills(today);
  const outcome = await cancelBill(current.bill.id, today);
  if (!outcome.ok) return { error: outcome.reason === "not_found" ? "This subscription is already cancelled." : FAILED };
  return done("Cancelled. Nothing more will be added; the months so far stay.");
}

export async function deleteCompanyCostBillAction(input: { costId: string }): Promise<CompanyCostActionResult> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  if (typeof input?.costId !== "string" || !UUID.test(input.costId)) return { error: "That bill no longer exists." };
  const current = await getCostWithBill(input.costId);
  if (!current?.bill) return { error: "That bill no longer exists." };
  const outcome = await deleteBill(current.bill.id);
  if (!outcome.ok) return { error: FAILED };
  return done("The bill and all its months were deleted.");
}

/** Adds any repeating months that have come due now, instead of waiting for the morning run. */
export async function fillCompanyCostsNowAction(): Promise<CompanyCostActionResult> {
  if (!(await requireCostsAdmin())) return { error: NOT_ALLOWED };
  const result = await fillRepeatingBills(companyCostsToday());
  if (!result.installed) return { error: MISSING };
  if (result.errors.length > 0) return { error: FAILED };
  return done(result.monthsAdded === 1 ? "Added 1 month." : `Added ${result.monthsAdded} months.`);
}
