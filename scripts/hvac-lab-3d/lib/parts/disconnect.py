"""
60 A pull-out disconnect, non-fused, 240 V, 2 pole, NEMA 3R: the box on the wall beside every condensing unit, heat
pump, mini-split and gas pack. Built as the common Square D / Eaton / GE pull-out (about 7.5 x 4.7 x 3.6 in: an
ASSUMPTION, the reference pack has no drawing for it): the gray painted steel box with its hinged rain cover, and with
the cover open, the black base with the LINE lugs at the top (L1 L2, from the house panel), the LOAD lugs at the bottom
(T1 T2, out to the unit), the green ground bar, and the pull-out block seated across them (its handle printed ON; pulled
and turned over it reads OFF and opens both legs).

Terminals (meter spots): L1 L2 (line lugs), T1 T2 (load lugs), GND.

  build(frame, pid, wired=False, pulled=False) -> kit.Part      frame origin: bottom centre of the back, on the wall
  wired: line in black / red 6 AWG from the top knockout, load out black / red to the whip at the bottom, bare ground.
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
H, W, D = 7.5 * IN, 4.7 * IN, 3.6 * IN


def build(frame, pid="DS1", wired=False, collection=None, pulled=False):
    p = kit.Part(pid, "disconnect_60a_pullout", frame, collection)
    paint = mat("steel_painted_grey")
    t = 1.0
    hw = W / 2
    # ---------------------------------------------------------------- the box: back, sides, top, bottom (open front)
    p.box("back", -hw, 0, 0, W, H, t, paint, round=0.4)
    p.box("side_l", -hw, 0, 0, t, H, D, paint, round=0.4)
    p.box("side_r", hw - t, 0, 0, t, H, D, paint, round=0.4)
    p.box("top", -hw, H - t, 0, W, t, D, paint, round=0.4)
    p.box("bottom", -hw, 0, 0, W, t, D, paint, round=0.4)
    p.box("top_hood", -hw - 2.0, H - 1.0, 0, W + 4.0, 3.0, D + 4.0, paint, round=1.0)
    # the knockouts: top (line in, through a hub) and bottom (the whip out to the unit)
    p.cyl("ko_bottom", (0, 0.5, D * 0.45), "v", 11.0, 1.2, mat("hole"), segments=32)
    # ---------------------------------------------------------------- the rain cover, hinged at the left, swung open
    hinge = Vector((-hw - 1.0, 0, D + 1.0))
    ang = math.radians(162)
    cx, cz = math.cos(ang), math.sin(ang)
    cover_c = hinge + Vector((cx * W / 2, H / 2, cz * W / 2))
    p.obox("cover", cover_c, (cx, 0, cz), (0, 1, 0), (W + 2.0, H - 2.0, 1.2), paint, round=0.6)
    lab_c = cover_c + Vector((-cz * 0.7, 0, cx * 0.7)) * -1
    p.obox("cover_label", cover_c + Vector((0, H * 0.18, 0)) + Vector((-math.sin(ang), 0, math.cos(ang))) * 0.0 + Vector((cz, 0, -cx)) * -0.7,
           (cx, 0, cz), (0, 1, 0), (W * 0.6, 22.0, 0.12), mat("label_white"), round=0.5)
    # the hinge knuckles on the left edge, the padlock hasp on the right, concentric knockouts on the sides and back
    for k in range(3):
        p.cyl(f"hinge_{k}", (-hw - 1.0, 20.0 + k * (H - 40.0) / 2, D + 1.0), "v", 1.8, 14.0, paint, segments=16)
    p.box("hasp", hw - 0.5, H / 2 - 9.0, D - 8.0, 6.0, 18.0, 1.6, paint, round=0.6)
    p.cyl("hasp_hole", (hw + 3.0, H / 2, D - 7.95), "w", 2.6, 1.8, mat("hole"), segments=20)
    for nm, c_, ax in (("side_l", (-hw - 0.05, H * 0.3, D * 0.5), "-u"), ("side_r", (hw + 0.05, H * 0.3, D * 0.5), "u"), ("back", (0, H * 0.3, -0.05), "-w")):
        a = {"-u": (-1, 0, 0), "u": (1, 0, 0), "-w": (0, 0, -1)}[ax]
        for r_ in (11.0, 14.5):
            p.cyl(f"ko_{nm}_{r_:.0f}", c_, a, r_, 0.25, mat("steel_dark"), segments=40)
            p.cyl(f"ko_{nm}_{r_:.0f}_in", tuple(Vector(c_) + Vector(a) * 0.05), a, r_ - 0.6, 0.25, paint, segments=40)
    # ---------------------------------------------------------------- the base inside, lugs, ground bar
    base = mat("phenolic_black")
    p.box("base", -hw + 8.0, 14.0, t, W - 16.0, H - 28.0, 14.0, base, round=1.0)
    lugs = {}
    for row, vv, labels in (("line", H - 38.0, ("L1", "L2")), ("load", 40.0, ("T1", "T2"))):
        for k, lab in enumerate(labels):
            u = (-1 if k == 0 else 1) * 17.0
            p.box(f"lug_{lab}", u - 6.5, vv - 6.0, 15.0, 13.0, 12.0, 11.0, mat("aluminium"), round=0.8)
            p.cyl(f"lug_bore_{lab}", (u, vv + (6.5 if row == "line" else -6.5), 20.5), (0, 1 if row == "line" else -1, 0), 3.4, 0.4, mat("hole"), segments=20)
            # the set screw on the lug's face (hex socket)
            p.cyl(f"lug_screw_{lab}", (u, vv, 26.0), "w", 3.6, 1.2, mat("zinc"), segments=24)
            p.cyl(f"lug_hex_{lab}", (u, vv, 27.2), "w", 1.5, 0.15, mat("hole"), segments=6)
            lugs[lab] = Vector((u, vv, 27.4))
            p.term(lab, tuple(lugs[lab]))
            p.text(f"lbl_{lab}", lab, (u, vv + (-10.0 if row == "line" else 10.0), 15.05), 3.2, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
        p.text(f"lbl_{row}", row.upper(), (0, vv, 15.05), 2.8, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
    p.box("gnd_bar", -hw + 3.0, 14.0, t, 6.0, 30.0, 4.0, mat("tin"), round=0.4)
    for k in range(3):
        p.cyl(f"gnd_screw_{k}", (-hw + 6.0, 20.0 + k * 9.0, t + 4.0), "w", 2.4, 1.4, mat("wire_green"), segments=20)
    p.term("GND", (-hw + 6.0, 20.0, t + 5.6))
    # ---------------------------------------------------------------- the pull-out
    po = Vector((0, H / 2, 15.0))
    if pulled:
        po = po + Vector((0, -H * 0.15, 40.0))
    p.obox("pullout", po + Vector((0, 0, 9.0)), (1, 0, 0), (0, 1, 0), (W - 28.0, H * 0.42, 18.0), base, round=2.0)
    p.obox("pullout_handle", po + Vector((0, 0, 21.0)), (1, 0, 0), (0, 1, 0), (W - 44.0, 14.0, 8.0), base, round=3.0)
    p.text("pullout_on", "OFF" if pulled else "ON", tuple(po + Vector((0, -16.0, 18.05))), 5.0, mat("ink_white"), extrude=0.04, font=kit.font("bold"))
    p.text("pullout_rating", "60A  240VAC", tuple(po + Vector((0, 16.0, 18.05))), 2.2, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
    # its two blades into the line and load jaws (seen at the block's edges when seated)
    for u in (-17.0, 17.0):
        for vv in (-H * 0.21 - 2.0, H * 0.21 + 2.0):
            p.box(f"blade_{u:.0f}_{vv:.0f}", u - 3.0, po.y + vv - 2.0, 12.0, 6.0, 4.0, 4.0, mat("copper"), round=0.3)
    if wired:
        for lab, colour in (("L1", "black"), ("L2", "red"), ("T1", "black"), ("T2", "red")):
            l = lugs[lab]
            sv = 1 if lab.startswith("L") else -1
            start = Vector((l.x, l.y + sv * 6.5, 20.5))
            p.cyl(f"bare_{lab}", start - Vector((0, sv * 5.0, 0)), (0, sv, 0), 2.1, 6.0, mat("copper"), segments=14)
            out = Vector((l.x * 0.4, (H - 2.0) if sv > 0 else 2.0, D * 0.45))
            p.wire(f"w_{lab}", [start + Vector((0, sv * 1.0, 0)), start + Vector((0, sv * 12, 2)), out - Vector((0, sv * 10, 0)), out + Vector((0, sv * 30, 0))], 6.2, colour)
        g0 = Vector((-hw + 6.0, 20.0, t + 5.0))
        p.wire("w_gnd", [g0, g0 + Vector((8, -6, 6)), Vector((-6, 2.0, D * 0.45)), Vector((-6, -30.0, D * 0.45))], 2.6, "copper")
    return p
