/**
 * The picture a player shares of their own card (2026-12-26): 1080x1350 like the call card, drawn in the browser and
 * never uploaded by us. It shows what they earned (rank, career points, calls proven), never which fault a call hides.
 */
import type { CareerStats } from "@/shared/lib/hvac-lab/player";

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
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export type PlayerCardFacts = {
  readonly name: string;
  readonly rank: string;
  /** The player's color (hex) and their badge as drawn on screen (an SVG's own markup). */
  readonly color: string;
  readonly badgeSvg: string | null;
  readonly stats: CareerStats;
  /** The unit they have proven the most calls on, for the picture; null before the first. */
  readonly topUnit: string | null;
};

/** The lines under the points: what a tech would say about their own record. */
export function playerCardLines(s: CareerStats): string[] {
  const worked = s.units.filter((u) => u.proven > 0 || u.scored > 0).length;
  return [
    `${s.proven} of ${s.total} calls proven`,
    ...(s.average === null ? [] : [`Average score ${s.average}/100`]),
    ...(s.perfect > 0 ? [`${s.perfect} perfect call${s.perfect === 1 ? "" : "s"}`] : []),
    ...(s.bestStreak > 1 ? [`Best streak: ${s.bestStreak} days`] : []),
    `${worked} of ${s.units.length} units worked`,
  ];
}

export async function drawPlayerCard(f: PlayerCardFacts): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const display = getComputedStyle(document.documentElement).getPropertyValue("--font-altair-display").trim() || "Georgia, serif";
  const sans = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  if (document.fonts?.ready) await document.fonts.ready;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#10150f");
  bg.addColorStop(1, "#070806");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(820, 620, 40, 820, 620, 640);
  glow.addColorStop(0, rgba(f.color, 0.3));
  glow.addColorStop(1, rgba(f.color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // The unit they know best, on the right, behind the words.
  const picture = f.topUnit === "furnace" || !f.topUnit ? await loadImage("/marketing/hvac-lab/furnace-open.webp") : await loadImage(`/marketing/hvac-lab/unit-${f.topUnit}.webp`);
  if (picture) {
    ctx.globalAlpha = 0.92;
    if (f.topUnit === "furnace" || !f.topUnit) {
      // Only the cabinet of the 1100x1380 picture (see shareCard.ts).
      const sx = 380, sw = 426, sh = 1265, h = 880, w = (sw / sh) * h;
      ctx.drawImage(picture, sx, 0, sw, sh, W - w - 50, 330, w, h);
    } else {
      const w = 520;
      ctx.drawImage(picture, W - w - 24, 470, w, (w * picture.naturalHeight) / picture.naturalWidth);
    }
    ctx.globalAlpha = 1;
  }
  const fade = ctx.createLinearGradient(0, 0, 700, 0);
  fade.addColorStop(0, "rgba(8,9,7,0.94)");
  fade.addColorStop(0.75, "rgba(8,9,7,0.6)");
  fade.addColorStop(1, "rgba(8,9,7,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 760, H);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GOLD;
  ctx.font = `600 30px ${sans}`;
  ctx.fillText("ALTAIR  HVAC LAB  \u00b7  PLAYER CARD", 72, 110);

  // The badge, in the player's color.
  const cx = 158, cy = 262, r = 86;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba(f.color, 0.16);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = f.color;
  ctx.stroke();
  if (f.badgeSvg) {
    const svg = f.badgeSvg.replace(/currentColor/g, f.color).replace(/<svg /, '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg" (?=[^>]*xmlns=)/, "");
    const icon = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    if (icon) ctx.drawImage(icon, cx - 50, cy - 50, 100, 100);
  }

  ctx.fillStyle = INK;
  let size = 84;
  ctx.font = `400 ${size}px ${display}`;
  while (ctx.measureText(f.name).width > 720 && size > 48) {
    size -= 4;
    ctx.font = `400 ${size}px ${display}`;
  }
  ctx.fillText(f.name, 276, 268);
  ctx.fillStyle = GOLD;
  ctx.font = `600 40px ${sans}`;
  ctx.fillText(f.rank, 278, 326);

  ctx.fillStyle = MUTE;
  ctx.font = `600 30px ${sans}`;
  ctx.fillText("CAREER POINTS", 72, 480);
  ctx.fillStyle = INK;
  ctx.font = `400 220px ${display}`;
  ctx.fillText(f.stats.points.toLocaleString("en-US"), 60, 680);

  ctx.font = `500 36px ${sans}`;
  playerCardLines(f.stats).forEach((line, i) => {
    const y = 790 + i * 66;
    ctx.fillStyle = f.color;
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
  ctx.fillText("Think you can outrank me?", 72, H - 82);
  ctx.fillStyle = GOLD;
  ctx.font = `500 34px ${sans}`;
  ctx.fillText("Free at altair-op.com/hvac-lab", 72, H - 36);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
