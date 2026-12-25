/**
 * The 10-minute call: the pages it is on, the choices and the phone-number
 * rules, shared by the form (shared/components/marketing/CallRequestForm.tsx)
 * and the action that emails the request (app/actions/call-request.ts).
 */

/**
 * The pages the form is on. The page's name rides along with the request so
 * the owner knows what the caller was reading, and names the form in the
 * analytics ("call-form-pricing"). Anything not listed is treated as "home".
 */
export const CALL_SOURCES = {
  home: "the home page",
  pricing: "the pricing page",
  "how-it-works": "the how-it-works page",
  // The five software pages (2026-12-05). Keys stay under 20 characters: the action cuts `from` there.
  software: "the main software page",
  invoicing: "the invoicing software page",
  estimating: "the estimating software page",
  dispatch: "the dispatch software page",
  quickbooks: "the QuickBooks page",
  // The page of its own the header links to (2026-12-17).
  talk: "the talk-to-the-tech page",
} as const;

export type CallSource = keyof typeof CALL_SOURCES;

/** Where the software page's form is, for "request a call" links on other pages. It moved with that page from `/` to /software on 2026-12-25. */
export const CALL_FORM_HREF = "/software#call";

export type CallTime = {
  readonly value: string;
  /** On the button. */
  readonly label: string;
  /** In "Jeremiah will call you ...". */
  readonly sentence: string;
};

export const CALL_TIMES: readonly CallTime[] = [
  { value: "morning", label: "Morning", sentence: "in the morning" },
  { value: "midday", label: "Midday", sentence: "around midday" },
  { value: "after-5", label: "After 5", sentence: "after 5" },
];

/**
 * The digits of a phone number someone could be called on, or null.
 * Ten digits, or eleven starting with 1 (the US country code), which is
 * dropped. The site is for US and Canadian shops; a number in any other shape
 * is asked for again instead of being guessed at.
 */
export function callPhoneDigits(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  // An area code and an exchange never start with 0 or 1.
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(national) ? national : null;
}

/** "(801) 555-0142" from ten digits. */
export function formatCallPhone(digits: string): string {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}
