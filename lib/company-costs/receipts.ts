import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { COMPANY_FILES_BUCKET, sanitizeStorageFileName } from "@/lib/storage/company-files";
import {
  COMPANY_COST_RECEIPT_MAX_BYTES,
  isCompanyCostReceiptMimeType,
  type CompanyCostReceiptInput,
} from "@/shared/types/company-costs";

/**
 * Company cost receipts: files in the existing private company-files bucket,
 * under a prefix that belongs to no company.
 *
 *   platform/company-costs/<upload id>/<file name>
 *
 * ======================== WHO CAN REACH THEM ========================
 * Every company-files storage policy (migrations 021, 153, 154) requires the
 * first folder to be "company", so no signed-in session, customer or not,
 * can read, write or delete anything under "platform/". The only way in is
 * the service role, and this module is the only code that uses it here.
 * Each caller has already checked for a platform admin.
 *
 * The browser never gets storage credentials. To upload, it gets a signed
 * upload URL for ONE object key this module chose (it lives two hours and
 * is never stored). To view, the founder opens
 * /api/platform/company-costs/receipt/<cost id>, which checks for a platform
 * admin and then redirects to a signed read URL that lives one minute.
 * Nothing durable (no signed URL, no public URL) is ever saved anywhere.
 *
 * The bucket stays private and keeps its own type and size limits (PDF,
 * JPEG, PNG, WEBP, HEIC; 10 MB), the same as expense receipts.
 */

export const COMPANY_COST_RECEIPT_PREFIX = "platform/company-costs";
export const COMPANY_COST_RECEIPT_READ_TTL_SECONDS = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The one key a receipt upload may write. */
export function buildCompanyCostReceiptPath(uploadId: string, fileName: string): string {
  return [COMPANY_COST_RECEIPT_PREFIX, uploadId, sanitizeStorageFileName(fileName)].join("/");
}

/** True only for a key this module could have built: our prefix, a uuid, a clean file name. */
export function isCompanyCostReceiptPath(path: unknown): path is string {
  if (typeof path !== "string" || path.length > 300) return false;
  const segments = path.split("/");
  return (
    segments.length === 4 &&
    `${segments[0]}/${segments[1]}` === COMPANY_COST_RECEIPT_PREFIX &&
    UUID.test(segments[2]) &&
    segments[3].length > 0 &&
    segments[3] === sanitizeStorageFileName(segments[3])
  );
}

export async function createCompanyCostReceiptUpload(fileName: string): Promise<
  { path: string; token: string } | { error: string }
> {
  const path = buildCompanyCostReceiptPath(crypto.randomUUID(), fileName);
  const { data, error } = await createServiceRoleClient()
    .storage.from(COMPANY_FILES_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data?.token) {
    console.error("[company-costs] receipt upload grant failed:", { code: error?.name });
    return { error: "The receipt could not be uploaded just now. Try again, or save without it." };
  }
  return { path, token: data.token };
}

/**
 * Confirms an uploaded receipt really is in storage and within the limits,
 * using what storage recorded rather than what the browser said.
 */
export async function confirmCompanyCostReceipt(input: CompanyCostReceiptInput | null | undefined): Promise<
  { receipt: CompanyCostReceiptInput } | { error: string }
> {
  if (!input || !isCompanyCostReceiptPath(input.path)) return { error: "That receipt upload is not valid. Try adding it again." };
  const { data, error } = await createServiceRoleClient().storage.from(COMPANY_FILES_BUCKET).info(input.path);
  if (error || !data) return { error: "The receipt did not finish uploading. Try adding it again." };
  const size = typeof data.size === "number" ? data.size : Number(input.sizeBytes);
  const mimeType = (data.contentType ?? input.mimeType ?? "").toLowerCase();
  if (!isCompanyCostReceiptMimeType(mimeType)) {
    await removeCompanyCostReceipts([input.path]);
    return { error: "Receipts can be a PDF or a photo (JPG, PNG, WEBP or HEIC)." };
  }
  if (!(size > 0) || size > COMPANY_COST_RECEIPT_MAX_BYTES) {
    await removeCompanyCostReceipts([input.path]);
    return { error: "Receipts can be up to 10 MB." };
  }
  const name = (typeof input.name === "string" ? input.name.trim() : "").slice(0, 200) || input.path.split("/").pop() || "receipt";
  return { receipt: { path: input.path, name, mimeType, sizeBytes: size } };
}

/** A one-minute read link for one receipt. Never stored. */
export async function createCompanyCostReceiptReadUrl(path: string): Promise<string | null> {
  if (!isCompanyCostReceiptPath(path)) return null;
  const { data, error } = await createServiceRoleClient()
    .storage.from(COMPANY_FILES_BUCKET)
    .createSignedUrl(path, COMPANY_COST_RECEIPT_READ_TTL_SECONDS);
  if (error || !data?.signedUrl) {
    console.error("[company-costs] receipt read link failed:", { code: error?.name });
    return null;
  }
  return data.signedUrl;
}

/** Removes receipt files (best effort; a leftover file is private and harmless). */
export async function removeCompanyCostReceipts(paths: readonly (string | null | undefined)[]): Promise<void> {
  const keys = paths.filter(isCompanyCostReceiptPath);
  if (keys.length === 0) return;
  for (let index = 0; index < keys.length; index += 100) {
    const { error } = await createServiceRoleClient()
      .storage.from(COMPANY_FILES_BUCKET)
      .remove(keys.slice(index, index + 100));
    if (error) console.error("[company-costs] receipt removal failed:", { code: error.name });
  }
}
