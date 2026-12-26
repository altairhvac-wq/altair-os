"use client";

import { Check, Copy, Mail, MessageSquare, QrCode, Share2 } from "lucide-react";
import { useState } from "react";
import QRCode from "react-qr-code";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { type LabAction, labActionLabel } from "@/shared/lib/hvac-lab/analytics";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { isLabAppHost, mainSiteOriginFor } from "@/shared/lib/site/lab-app-host";

/**
 * The ways to pass the Lab on (owner 2026-12-26: "a game with a lot of different ways to share it"): the phone's own
 * share sheet, a copied link, a text, an email, and a code to scan off the screen (a classroom's projector, a phone
 * held up in the shop). Nothing is posted for the player; every one of these hands the words to an app they chose.
 */

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";

/** A link to the Lab that works for anyone: the website's address, never the installed app's own. */
export function labLink(query: Readonly<Record<string, string | number>> = {}): string {
  const host = window.location.host;
  const origin = isLabAppHost(host) ? mainSiteOriginFor(host) : window.location.origin;
  const search = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  return `${origin}${HVAC_LAB_PATH}${search ? `?${search}` : ""}`;
}

/** Counts a thing done around the calls (fixed names only). */
export function countAction(action: LabAction, repeat = true) {
  trackEngagement("calculator_used", labActionLabel(action), { repeat });
}

export function ShareRow({
  text,
  url,
  file = null,
  action,
  subject = "The Altair HVAC Lab",
}: {
  /** What is said, without the link. */
  readonly text: string;
  readonly url: string;
  /** A picture to go with it, where the device can share one. */
  readonly file?: File | null;
  /** What this counts as. */
  readonly action: LabAction;
  readonly subject?: string;
}) {
  const [said, setSaid] = useState("");
  const [code, setCode] = useState(false);
  const words = `${text} ${url}`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const share = async () => {
    try {
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: words });
      else await navigator.share({ text, url });
      countAction(action);
    } catch {
      // The share sheet was closed: nothing to do.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words);
      setSaid("Copied. Paste it anywhere.");
      countAction(action);
    } catch {
      setSaid(url);
    }
  };
  const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.2)] px-3 text-[14px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] ${ring}`;
  return (
    <div className="grid gap-2.5">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {canShare ? (
          <button type="button" onClick={share} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-4 text-[14px] font-semibold text-[#14120e] hover:brightness-110 ${ring}`}>
            <Share2 aria-hidden="true" className="h-[18px] w-[18px]" /> Share
          </button>
        ) : null}
        <button type="button" onClick={copy} className={button}>
          {said.startsWith("Copied") ? <Check aria-hidden="true" className="h-[18px] w-[18px] text-[#8fd3b0]" /> : <Copy aria-hidden="true" className="h-[18px] w-[18px] text-[#c2a05a]" />} Copy link
        </button>
        <a href={`sms:?&body=${encodeURIComponent(words)}`} onClick={() => countAction(action)} className={`${button} [@media(pointer:fine)]:hidden`}>
          <MessageSquare aria-hidden="true" className="h-[18px] w-[18px] text-[#c2a05a]" /> Text it
        </a>
        <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(words)}`} onClick={() => countAction(action)} className={button}>
          <Mail aria-hidden="true" className="h-[18px] w-[18px] text-[#c2a05a]" /> Email
        </a>
        <button type="button" aria-expanded={code} onClick={() => { setCode((on) => !on); if (!code) countAction(action); }} className={button}>
          <QrCode aria-hidden="true" className="h-[18px] w-[18px] text-[#c2a05a]" /> {code ? "Hide code" : "Scan code"}
        </button>
      </div>
      {code ? (
        <div className="flex items-center gap-4 rounded-xl bg-[#f8f3e8] p-3.5 text-[#3b3527]">
          <QRCode value={url} size={132} bgColor="#f8f3e8" fgColor="#14120e" className="h-[132px] w-[132px] shrink-0" />
          <p className="text-[14px] leading-snug">Point a phone{"\u2019"}s camera at this and it opens right there. Good for a classroom screen or the phone in your hand.</p>
        </div>
      ) : null}
      <p className="min-h-5 text-[13px] text-[#a89c88]" role="status">
        {said}
      </p>
    </div>
  );
}
