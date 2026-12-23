"""
DIN-rail terminal strip: the field-wiring strip in every commercial control panel (rooftop, air handler, chiller,
IntelliPak, walk-in). Feed-through screw blocks to the Phoenix Contact UT 2,5 (3044076): 5.2 mm wide, 47.7 mm long,
47.5 mm tall on NS 35/7.5 rail, M3 screws, gray polyamide [REFERENCES S25 p.1, p.4]; a blue block for a neutral and a
green-yellow one for ground; the end cover, end clamps, and the ZB 5 marker strip printed with each block's number
[S25 p.11-19]. With its wiring, every conductor in its NFPA 79 colour [S27] with a DIN 46228 ferrule [S26] and a white
wire-number sleeve.

Terminals (meter spots): for each block its two screws, "<label>A" (top end) and "<label>B" (bottom end).

  build(frame, pid, labels=("1", ..., "8", "N", "PE"), wired=False) -> kit.Part
  frame origin: the rail's left end, on the panel, at the rail's centre line; the strip runs along u.
"""
from mathutils import Vector

from . import kit
from .kit import mat

PITCH = 5.2
L, HT, RAIL_H = 47.7, 47.5, 7.5


def build(frame, pid="X1", wired=False, collection=None, labels=("1", "2", "3", "4", "5", "6", "7", "8", "N", "PE"), field=None):
    p = kit.Part(pid, "terminal_strip_ut2_5", frame, collection)
    n = len(labels)
    run = 14.0 + n * PITCH + 2.2 + 14.0
    # ---------------------------------------------------------------- the rail: top hat 35 x 7.5, with its slots
    zinc = mat("zinc")
    R = run + 12.0
    p.box("rail_back", 0, -13.5, 0, R, 27.0, 1.0, zinc, round=0.2)
    for sv in (-1, 1):
        p.box(f"rail_wall_{sv}", 0, -13.5 if sv < 0 else 12.5, 0, R, 1.0, RAIL_H, zinc, round=0.2)
        p.box(f"rail_lip_{sv}", 0, -17.5 if sv < 0 else 13.5, RAIL_H - 1.0, R, 4.0, 1.0, zinc, round=0.2)
    for k in range(int((run + 12.0) / 25.0)):
        p.box(f"rail_slot_{k}", 6.0 + k * 25.0, -2.6, 0.95, 15.0, 5.2, 0.2, mat("hole"), round=2.5)
    # ---------------------------------------------------------------- end clamps
    for nm, u0 in (("left", 6.0), ("right", 14.0 + n * PITCH + 2.2 + 2.0)):
        p.box(f"clamp_{nm}", u0, -18.0, RAIL_H, 6.0, 36.0, 26.0, mat("abs_grey"), round=0.8)
        p.screw(f"clamp_screw_{nm}", (u0 + 3.0, 10.0, RAIL_H + 26.0), r=2.4, head="pan", drive="combo", material="zinc")
    # ---------------------------------------------------------------- the blocks
    body = {"N": mat("din_blue"), "PE": mat("din_green_yellow")}
    screws = {}
    for k, lab in enumerate(labels):
        u0 = 14.0 + k * PITCH
        m = body.get(lab, mat("din_grey"))
        # base on the rail, the two screw towers at the ends, the marker ridge in the middle
        p.box(f"blk_{lab}_base", u0 + 0.1, -L / 2, RAIL_H, PITCH - 0.2, L, 26.0, m, round=0.5)
        for sv in (-1, 1):
            # the screw tower: solid either side of the screw's well, thin walls beside it, the well's dark floor
            sc = sv * 15.5
            th = HT - RAIL_H - 26.0
            p.box(f"blk_{lab}_tower_{sv}_a", u0 + 0.1, sc - 5.5, RAIL_H + 26.0, PITCH - 0.2, 3.3, th, m, round=0.4)
            p.box(f"blk_{lab}_tower_{sv}_b", u0 + 0.1, sc + 2.2, RAIL_H + 26.0, PITCH - 0.2, 3.3, th, m, round=0.4)
            for su in (0.1, PITCH - 0.6):
                p.box(f"blk_{lab}_wall_{sv}_{su:.1f}", u0 + su, sc - 2.3, RAIL_H + 26.0, 0.5, 4.6, th, m)
            p.box(f"blk_{lab}_well_{sv}", u0 + 0.6, sc - 2.2, RAIL_H + 26.0, PITCH - 1.2, 4.4, th - 5.0, mat("hole"))
            p.screw(f"blk_{lab}_screw_{sv}", (u0 + PITCH / 2, sc, HT - 5.0), r=1.75, head="pan", drive="combo", material="zinc")
            p.box(f"blk_{lab}_entry_{sv}", u0 + 0.9, sv * (L / 2) - 0.2, RAIL_H + 14.0, PITCH - 1.8, 0.4, 5.0, mat("hole"))
            name = f"{lab}{'A' if sv > 0 else 'B'}"
            screws[name] = Vector((u0 + PITCH / 2, sv * 15.5, HT - 3.6))
            p.term(name, tuple(screws[name]))
        p.box(f"blk_{lab}_ridge", u0 + 0.1, -5.6, RAIL_H + 26.0, PITCH - 0.2, 11.2, 4.0, m, round=0.4)
        # the ZB 5 marker, snapped into the ridge, printed with the block's number
        p.box(f"blk_{lab}_marker", u0 + 0.25, -5.2, RAIL_H + 30.0, PITCH - 0.5, 10.4, 1.4, mat("abs_white"), round=0.3)
        p.text(f"blk_{lab}_num", lab, (u0 + PITCH / 2, 0.0, RAIL_H + 31.42), 2.6 if len(lab) < 2 else 2.0, mat("ink_black"), rot_deg=0 if len(lab) < 3 else 90, extrude=0.02, font=kit.font("bold"))
    # the end cover on the last block
    ue = 14.0 + n * PITCH
    p.box("end_cover", ue, -L / 2, RAIL_H, 2.2, L, HT - RAIL_H - 1.0, mat("din_grey"), round=0.5)
    # ---------------------------------------------------------------- wiring: NFPA 79 colours, ferrules, wire numbers
    if wired:
        default = {"N": ("white", 1.5), "PE": ("green", 1.5)}
        for k, lab in enumerate(labels):
            colour, mm2 = (field or {}).get(lab, default.get(lab, ("red", 0.75)))
            fer = {0.75: "grey", 1.0: "red", 1.5: "black", 2.5: "blue"}.get(mm2, "grey")
            g = {0.75: 2.0, 1.0: 2.3, 1.5: 2.8, 2.5: 3.4}.get(mm2, 2.0)
            for sv in (-1, 1):
                u = 14.0 + k * PITCH + PITCH / 2
                entry = Vector((u, sv * (L / 2), RAIL_H + 16.5))
                out = "v" if sv > 0 else "-v"
                p.ferrule(f"fer_{lab}_{sv}", entry + Vector((0, sv * 9.8, 0)), "-v" if sv > 0 else "v", g, colour=fer)
                start = entry + Vector((0, sv * 10.0, 0))
                p.sleeve(f"num_{lab}_{sv}", start + Vector((0, sv * 3.0, 0)), out, g, f"{100 + k + 1}")
                p.wire(f"wire_{lab}_{sv}", [start, start + Vector((0, sv * 22, 2)), start + Vector((0, sv * 40, -4)), start + Vector(((k - n / 2) * 0.8, sv * 70, -10))], g, colour)
    return p
