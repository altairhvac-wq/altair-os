"use client";

import { Camera, Check, ImagePlus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { removeStorePhotoAction, saveStorePhotoAction } from "@/app/actions/platform-store";
import { BAG_NEEDS } from "@/shared/lib/store/bag";
import { TOOL_CATALOG, toolName } from "@/shared/lib/store/catalog";
import type { ToolProduct } from "@/shared/lib/store/types";

/**
 * The owner's own photos of the tools (owner, 2026-12-27). Built for a phone: tap "Take photo" beside a tool, the
 * camera opens, and the picture is on the store a moment later. No maker lets us copy its photos without asking and
 * Amazon serves pictures only after ten sales in a month, so a photo we took ourselves is the one we may always show.
 *
 * The browser crops the picture to a square and resizes it before it leaves the phone (which also drops where it was
 * taken); app/actions/platform-store.ts checks the person and the file again.
 */
const SIDE = 1000;
const MAX_BYTES = 850_000;

type Loaded = { readonly source: CanvasImageSource; readonly width: number; readonly height: number; readonly done: () => void };

/** The picture, the right way up. Tries the quick way first; an older phone browser falls back to a plain image. */
async function loadPicture(file: Blob): Promise<Loaded> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty");
      return { source: image, width: image.naturalWidth, height: image.naturalHeight, done: () => URL.revokeObjectURL(url) };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
}

/** The middle square of a picture, 1000 px, as a JPEG small enough to send. */
async function squareJpeg(file: Blob): Promise<Blob> {
  const picture = await loadPicture(file);
  const side = Math.min(picture.width, picture.height);
  const out = Math.min(SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, out, out);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture.source, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, out, out);
  picture.done();
  for (const quality of [0.86, 0.76, 0.64]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("size");
}

const DAY_ONE: ReadonlySet<string> = new Set(BAG_NEEDS.filter((n) => n.dayOne).map((n) => n.pick));
const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-[#C2A05A]/60";
const dark = `${button} bg-[#0A0A0A] text-white hover:bg-stone-800`;
const light = `${button} border border-stone-300 bg-white text-stone-800 hover:bg-stone-50`;

type Said = { readonly slug: string; readonly error?: string; readonly success?: string };

export function StorePhotos({ photos }: { /** Tool slug to the address of our own photo of it. */ readonly photos: Readonly<Record<string, string>> }) {
  // What this visit has changed, shown at once: a new picture's local address, or null for one just removed.
  const [fresh, setFresh] = useState<Readonly<Record<string, string | null>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [all, setAll] = useState(false);
  const [, start] = useTransition();
  const pictureOf = (slug: string): string | null => (slug in fresh ? fresh[slug] : (photos[slug] ?? null));
  const have = TOOL_CATALOG.filter((t) => pictureOf(t.slug)).length;
  // The order to shoot in: the day-one bag first, then the rest, with the ones already done at the end.
  const order = useMemo(() => {
    const rank = (t: ToolProduct) => (DAY_ONE.has(t.slug) ? 0 : 1);
    return [...TOOL_CATALOG].sort((a, b) => rank(a) - rank(b));
  }, []);
  const todo = order.filter((t) => !pictureOf(t.slug));
  const done = order.filter((t) => pictureOf(t.slug));
  const list = [...(all ? todo : todo.slice(0, 12)), ...done];

  const take = async (tool: ToolProduct, file: File | undefined) => {
    if (!file) return;
    setBusy(tool.slug);
    setSaid(null);
    let photo: Blob;
    try {
      photo = await squareJpeg(file);
    } catch {
      setBusy(null);
      setSaid({ slug: tool.slug, error: "That picture could not be read. Take it again with the camera." });
      return;
    }
    const form = new FormData();
    form.set("slug", tool.slug);
    form.set("photo", photo, `${tool.slug}.jpg`);
    start(async () => {
      try {
        const result = await saveStorePhotoAction(form);
        if (result.success) setFresh((now) => ({ ...now, [tool.slug]: URL.createObjectURL(photo) }));
        setSaid({ slug: tool.slug, ...result });
      } catch {
        setSaid({ slug: tool.slug, error: "That did not go through. Check your connection and try again." });
      }
      setBusy(null);
    });
  };

  const remove = (tool: ToolProduct) => {
    setBusy(tool.slug);
    setSaid(null);
    start(async () => {
      try {
        const result = await removeStorePhotoAction({ slug: tool.slug });
        if (result.success) setFresh((now) => ({ ...now, [tool.slug]: null }));
        setSaid({ slug: tool.slug, ...result });
      } catch {
        setSaid({ slug: tool.slug, error: "That did not go through. Check your connection and try again." });
      }
      setBusy(null);
    });
  };

  return (
    <section aria-labelledby="store-photos" className="rounded-2xl border border-stone-200 bg-white px-4 py-4 shadow-sm sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="store-photos" className="text-lg font-semibold text-stone-950">Photos</h2>
        <p className="text-sm font-semibold text-stone-700" data-photo-count>{have} of {TOOL_CATALOG.length} tools have a photo</p>
      </div>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-700">
        Open this page on your phone and take a picture of each tool you own. It shows on the store right away. Lay the tool on something plain, hold the phone straight above it, and keep the tool in the middle: the picture is cut to a square.
      </p>
      <ul className="mt-3 divide-y divide-stone-200 border-y border-stone-200">
        {list.map((tool) => {
          const picture = pictureOf(tool.slug);
          const working = busy === tool.slug;
          const note = said?.slug === tool.slug ? said : null;
          return (
            <li key={tool.slug} data-photo-row={tool.slug} className="py-2.5">
              <div className="flex items-center gap-3">
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#efe8da]">
                  {picture ? (
                    // The owner's own photo: a small square from our storage, or the one just taken.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picture} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Camera aria-hidden="true" className="h-5 w-5 text-[#a4823a]" strokeWidth={1.6} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-stone-950">{toolName(tool)}</span>
                  <span className="block truncate text-sm text-stone-600">
                    {picture ? <><Check aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 text-emerald-700" />On the store</> : DAY_ONE.has(tool.slug) ? `${tool.kind} \u00b7 day one bag` : tool.kind}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex gap-2 pl-[4.25rem]">
                <label className={`${dark} flex-1 sm:flex-none ${working ? "pointer-events-none opacity-60" : ""}`}>
                  <Camera aria-hidden="true" className="h-4 w-4" />
                  {working ? "Saving" : picture ? "Retake" : "Take photo"}
                  <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={working} aria-label={`Take a photo of the ${toolName(tool)}`} onChange={(e) => { void take(tool, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                <label className={`${light} flex-1 sm:flex-none ${working ? "pointer-events-none opacity-60" : ""}`}>
                  <ImagePlus aria-hidden="true" className="h-4 w-4" />
                  Choose
                  <input type="file" accept="image/*" className="sr-only" disabled={working} aria-label={`Choose a photo of the ${toolName(tool)}`} onChange={(e) => { void take(tool, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {picture ? <button type="button" disabled={working} className={`${light} disabled:opacity-60`} onClick={() => remove(tool)}>Remove</button> : null}
              </div>
              <p role="status" className={`pl-[4.25rem] text-sm font-medium ${note?.error ? "text-red-700" : "text-emerald-800"} ${note ? "mt-1.5" : ""}`}>{note?.error ?? note?.success ?? ""}</p>
            </li>
          );
        })}
      </ul>
      {!all && todo.length > 12 ? (
        <button type="button" className={`${light} mt-3`} onClick={() => setAll(true)}>Show all {todo.length} tools without a photo</button>
      ) : null}
    </section>
  );
}
