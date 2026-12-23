"""
Dual run capacitor, 40 + 5 uF, 440 / 370 VAC, round: the capacitor beside the contactor in every condensing unit and
heat pump. Built to the Packard Titan PRO TRCFD405: 2.36 in diameter x 3.54 in tall, plus 1/2 in for the terminals
[REFERENCES S15 p.9]. Three terminal posts on the moulded top, C, FAN and HERM, each a riveted post carrying four 1/4 in
quick-connect blades (0.250 x 0.031 in, 4 per terminal [S16 p.10-11]); an aluminium can with its rolled top seam, the
crimp groove under it and the rolled bottom; the printed label round the can.

Terminals (meter spots): C, FAN, HERM (the top of each post's front blade).

  build(frame, pid, wired=False, uf=(40, 5)) -> kit.Part     frame's origin: the centre of the can's base
  wired=True: C black, HERM red (to the compressor), FAN brown (to the fan motor), on red 22-18 / blue 16-14 disconnects.
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
R = 2.36 * IN / 2          # 30.0 mm
HC = 3.54 * IN             # 89.9 mm, the can


def build(frame, pid="CAP1", wired=False, collection=None, uf=(40, 5), volts="440/370"):
    p = kit.Part(pid, "capacitor_dual_round", frame, collection)
    can = mat("can_aluminium")
    # ---------------------------------------------------------------- the can: rolled bottom, body, groove, seam
    p.cyl("can_bottom_roll", (0, 0, 0), "v", R + 0.5, 2.4, can, segments=64, chamfer=0.6)
    p.cyl("can_body", (0, 2.2, 0), "v", R, HC - 10.5, can, segments=64)
    p.cyl("can_groove", (0, HC - 8.4, 0), "v", R - 0.7, 2.4, can, segments=64)
    p.cyl("can_upper", (0, HC - 6.0, 0), "v", R, 3.8, can, segments=64)
    p.cyl("can_seam", (0, HC - 2.2, 0), "v", R + 0.55, 2.2, can, segments=64, chamfer=0.7)
    # ---------------------------------------------------------------- the moulded top (terminal insulator)
    top_v = HC
    p.cyl("top_insulator", (0, top_v - 1.6, 0), "v", R - 1.2, 3.2, mat("abs_charcoal"), segments=64, r2=R - 2.4)
    p.cyl("top_insulator_dome", (0, top_v + 1.6, 0), "v", R - 2.4, 1.0, mat("abs_charcoal"), segments=64, r2=R - 6.0)
    # the three posts in a triangle: C at the back, HERM left, FAN right (as the label reads)
    posts = {"C": (0.0, -11.5), "HERM": (-13.0, 6.5), "FAN": (13.0, 6.5)}
    tips = {}
    for name, (u, w) in posts.items():
        base_v = top_v + 2.4
        p.cyl(f"boss_{name}", (u, top_v + 1.0, w), "v", 6.2, 2.6, mat("abs_charcoal"), segments=32, r2=5.6)
        p.cyl(f"rivet_{name}", (u, base_v, w), "v", 2.1, 1.6, mat("tin"), segments=20, r2=1.7)
        # four blades in a cross round the rivet, each standing up, its width radial
        for k, ang in enumerate((0, 90, 180, 270)):
            a = math.radians(ang + 45)
            radial = Vector((math.sin(a), 0, math.cos(a)))
            tangent = Vector((math.cos(a), 0, -math.sin(a)))
            root = Vector((u, base_v, w)) + radial * 4.0
            t = p.qc_tab(f"blade_{name}_{k}", root, (0, 1, 0), tangent, length=7.9, width=6.35, thick=0.79)
            if k == 0:
                tips[name] = t
        p.term(name, tuple(tips[name]))
        # the moulded legend beside the post
        lab_at = (u + (0 if name == "C" else (-0.5 if u < 0 else 0.5)), top_v + 2.56, w + (8.6 if name != "C" else -8.2))
        if name == "C":
            lab_at = (u + 9.0, top_v + 2.56, w)
        p.text(f"lbl_{name}", name, lab_at, 3.0 if name == "C" else 2.6, mat("ink_white"), extrude=0.05, font=kit.font("bold"), face="v")
    # ---------------------------------------------------------------- the label round the can
    p.cyl("label_band", (0, 9.0, 0), "v", R + 0.12, 64.0, mat("label_white"), segments=96)
    p.cyl("label_head", (0, 61.0, 0), "v", R + 0.2, 10.5, mat("band_black"), segments=96)
    rr = R + 0.22
    p.text_wrapped("lbl_head", "DUAL RUN CAPACITOR", 66.2, rr, 2.6, mat("ink_white"), angle_deg=-30, font=kit.font("bold"))
    rows = (
        (f"{uf[0]} + {uf[1]} MFD   \u00b16%", 4.3, "bold", 54.0),
        (f"{volts} VAC   50/60 Hz", 2.7, "bold", 47.0),
        ("HERM  " + str(uf[0]) + " \u00b5F        FAN  " + str(uf[1]) + " \u00b5F", 2.1, "regular", 41.5),
        ("PROTECTED  P2   -40\u00b0C / +70\u00b0C", 1.7, "regular", 36.5),
        ("CAUTION: DISCHARGE BEFORE SERVICING", 1.55, "bold", 30.5),
        ("TERMINALS: C = COMMON", 1.5, "regular", 26.5),
        ("REPLACE WITH SAME RATING ONLY", 1.45, "regular", 22.5),
    )
    for k, (body, sz, f, vv) in enumerate(rows):
        p.text_wrapped(f"lbl_row_{k}", body, vv, rr, sz, mat("ink_black"), angle_deg=-30, font=kit.font(f))
    p.text_wrapped("lbl_code", "TYPE SF  CASE D  E219356", 13.5, rr, 1.3, mat("ink_black"), angle_deg=-30, font=kit.font("regular"))
    # ---------------------------------------------------------------- demo conductors on insulated disconnects
    if wired:
        for name, colour, sleeve, g, out in (("C", "black", "blue", 2.4, (0.1, 0.3, -1.0)), ("HERM", "red", "blue", 2.4, (-1.0, 0.25, 0.2)),
                                             ("FAN", "brown", "red", 1.9, (1.0, 0.25, 0.2))):
            u, w = posts[name]
            a = math.radians(45)
            radial = Vector((math.sin(a), 0, math.cos(a)))
            tangent = Vector((math.cos(a), 0, -math.sin(a)))
            root = Vector((u, top_v + 2.4, w)) + radial * 4.0
            tip = root + Vector((0, 7.3, 0))
            end = tip + Vector((0, 10.2, 0))
            o = Vector(out).normalized()
            p.female_disconnect(f"fd_{name}", tip, (0, 1, 0), tangent, colour=sleeve, wire_colour=colour, gauge=g,
                                lead=[end + Vector((0, 12, 0)) + o * 8, end + Vector((0, 18, 0)) + o * 40, end + Vector((0, 8, 0)) + o * 90])
    return p
