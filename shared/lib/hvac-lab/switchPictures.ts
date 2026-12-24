/**
 * What a unit's disconnect looks like when it is off (2026-12-24): a small picture laid over the published one, so the
 * pull-out is out, the toggle is down and the rotary points at O whenever that switch really is. Cut by
 * scripts/hvac-lab-3d/off/publish_off.py, which prints each box (fractions of the picture).
 *
 * Pure module.
 */
export type SwitchPicture = { readonly view: string; /** The toggle it follows. */ readonly toggle: string; /** Shown while the toggle is on (the default is off). */ readonly on?: boolean; readonly src: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

const OFF = "/marketing/hvac-lab/off";
const pullOut = (unit: string): SwitchPicture => ({ view: "disconnect", toggle: "disconnect", src: `${OFF}/${unit}-disconnect.webp`, x: 0.2801, y: 0.15, w: 0.4898, h: 0.7 });
/** The rooftop's outside handle, both ways: the wide picture is too far away to show it when the Lab zooms in. */
const roof = { view: "roof", toggle: "disconnect", x: 0.66, y: 0.43, w: 0.13, h: 0.14 };

export const SWITCH_PICTURES: Readonly<Record<string, readonly SwitchPicture[]>> = {
  furnace: [{ view: "power", toggle: "power", src: `${OFF}/furnace-power.webp`, x: 0.2778, y: 0.4522, w: 0.054, h: 0.0991 }],
  ac: [pullOut("ac")],
  hp: [pullOut("hp")],
  ms: [pullOut("ms")],
  gp: [pullOut("gp")],
  bo: [{ view: "switch", toggle: "serviceSwitch", src: `${OFF}/bo-switch.webp`, x: 0.4642, y: 0.4231, w: 0.0688, h: 0.175 }],
  rt: [{ ...roof, src: `${OFF}/rt-roof-off.webp` }, { ...roof, on: true, src: `${OFF}/rt-roof-on.webp` }],
  wi: [{ view: "panel", toggle: "breaker", src: `${OFF}/wi-panel.webp`, x: 0.6119, y: 0.3488, w: 0.0403, h: 0.0525 }],
  ch: [{ view: "drive", toggle: "disconnect", src: `${OFF}/ch-drive.webp`, x: 0.4051, y: 0.2894, w: 0.033, h: 0.0656 }],
  ah: [{ view: "disc", toggle: "disconnect", src: `${OFF}/ah-disc.webp`, x: 0.4415, y: 0.2406, w: 0.1091, h: 0.12 }],
};
