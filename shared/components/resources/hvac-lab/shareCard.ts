/**
 * The picture a learner shares after a call: 1080x1350 (fits a phone feed and a
 * story), drawn in the browser, never uploaded by us. It shows the score, never
 * the fault, so a friend who opens the same call still has something to find.
 */
import type { CallScore } from "@/shared/lib/hvac-lab/score";

const W = 1080;
const H = 1350;
const GOLD = "#d9b56c";
const INK = "#f4ecd8";
const MUTE = "#b9b09c";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, filled: boolean) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = GOLD;
    ctx.fill();
  } else {
    ctx.strokeStyle = "rgba(217,181,108,0.45)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

export type CardFacts = {
  readonly call: number;
  /** The unit worked (2026-12-21: the card said "Gas furnace" for every unit). */
  readonly unit: { readonly id: string; readonly name: string; readonly missing: string };
  /** The Call of the Day, with the streak it made. */
  readonly daily?: { readonly streak: number };
  readonly score: CallScore;
  readonly readings: number;
  readonly wrong: number;
  readonly hints: number;
};

/** Lines under the score: what a tech would brag about, all from the call itself. */
export function cardLines(f: CardFacts): string[] {
  return [
    ...(f.daily && f.daily.streak > 1 ? [`${f.daily.streak} days in a row`] : []),
    `Solved in ${f.score.time}`,
    `Proved with ${f.readings} meter reading${f.readings === 1 ? "" : "s"}`,
    f.wrong === 0 ? "No parts replaced for nothing" : `${f.wrong} wrong part${f.wrong === 1 ? "" : "s"} along the way`,
    f.hints === 0 ? "No hints" : `${f.hints} hint${f.hints === 1 ? "" : "s"}`,
  ];
}

export async function drawShareCard(f: CardFacts): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const display = getComputedStyle(document.documentElement).getPropertyValue("--font-altair-display").trim() || "Georgia, serif";
  const sans = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  if (document.fonts?.ready) await document.fonts.ready;

  // Background: the Lab's own dark bench with a warm glow behind the furnace.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#10150f");
  bg.addColorStop(1, "#070806");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(800, 640, 40, 800, 640, 620);
  glow.addColorStop(0, "rgba(194,160,90,0.30)");
  glow.addColorStop(1, "rgba(194,160,90,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const furnace = f.unit.id === "furnace" ? await loadImage("/marketing/hvac-lab/furnace-open.webp") : null;
  const card = f.unit.id === "furnace" ? null : await loadImage(`/marketing/hvac-lab/unit-${f.unit.id}.webp`);
  if (card) {
    // The unit's own picture (640 x 524), large on the right, under the fade like the furnace.
    // Clear of the score and its "/100" (they reach about x 500).
    const w = 520;
    const h = (w * card.naturalHeight) / card.naturalWidth;
    ctx.globalAlpha = 0.97;
    ctx.drawImage(card, W - w - 24, 330, w, h);
    ctx.globalAlpha = 1;
  }
  if (furnace) {
    // Only the cabinet (x 380-806 and y 0-1265 of the 1100x1380 picture): the gas pipe that
    // sticks out to the left would run through the words. Tall, on the right, uncropped.
    const sx = 380, sw = 426, sh = 1265;
    const h = 930;
    const w = (sw / sh) * h;
    ctx.globalAlpha = 0.97;
    ctx.drawImage(furnace, sx, 0, sw, sh, W - w - 50, 215, w, h);
    ctx.globalAlpha = 1;
  }
  // Keep the words readable over the furnace's left edge.
  const fade = ctx.createLinearGradient(0, 0, 640, 0);
  fade.addColorStop(0, "rgba(8,9,7,0.92)");
  fade.addColorStop(0.75, "rgba(8,9,7,0.55)");
  fade.addColorStop(1, "rgba(8,9,7,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 700, H);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GOLD;
  ctx.font = `600 30px ${sans}`;
  ctx.fillText(f.daily ? "ALTAIR  HVAC LAB  \u00b7  CALL OF THE DAY" : "ALTAIR  HVAC LAB", 72, 110);

  ctx.fillStyle = INK;
  ctx.font = `400 78px ${display}`;
  ctx.fillText(`Call ${f.call}: no ${f.unit.missing}`, 72, 220);
  ctx.fillStyle = MUTE;
  ctx.font = `400 34px ${sans}`;
  ctx.fillText(f.unit.id === "furnace" ? "Gas furnace, 80,000 BTU" : f.unit.name, 72, 272);

  const pts = f.score.points;
  ctx.fillStyle = INK;
  ctx.font = `400 250px ${display}`;
  ctx.fillText(pts === null ? "—" : String(pts), 60, 560);
  if (pts !== null) {
    const wNum = ctx.measureText(String(pts)).width;
    ctx.fillStyle = MUTE;
    ctx.font = `400 46px ${sans}`;
    ctx.fillText("/100", 72 + wNum, 560);
  }
  for (let i = 0; i < 3; i++) star(ctx, 112 + i * 92, 640, 38, i < f.score.stars);
  ctx.fillStyle = GOLD;
  ctx.font = `600 40px ${sans}`;
  ctx.fillText(f.score.verdict, 72, 742);

  ctx.font = `500 36px ${sans}`;
  cardLines(f).forEach((line, i) => {
    const y = 840 + i * 66;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(84, y - 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(line, 110, y);
  });

  ctx.fillStyle = "rgba(217,181,108,0.16)";
  ctx.fillRect(0, H - 150, W, 150);
  ctx.fillStyle = INK;
  ctx.font = `600 44px ${sans}`;
  ctx.fillText("Can you beat it?", 72, H - 82);
  ctx.fillStyle = GOLD;
  ctx.font = `500 34px ${sans}`;
  ctx.fillText(`altair-op.com/hvac-lab  ·  Call ${f.call}`, 72, H - 36);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
