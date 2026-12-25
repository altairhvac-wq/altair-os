"""
Dual run capacitor, 40 + 5 uF, 440 / 370 VAC, round: the capacitor beside the contactor in every condensing unit and
heat pump. Built to the Bluefin CPDRR1-405 whose label it wears: 1.965 in across the rolled rim x 3.930 in from the
bottom to the rim, terminals above that [REFERENCES S14 p.2 drawing and table]. Three terminal posts through the plain
metal lid, C, FAN and HERM, each in its moulded cup [S14 p.1 photo] with four 1/4 in quick-connect blades (0.250 x
0.031 in, 4 per terminal [S16 p.10-11]); an aluminium can with its rolled top seam, the crimp groove under it and the
rolled bottom; the printed label round the can. (Until 2026-12-24 it had the Packard TRCFD405's size, 2.36 x 3.54 in,
under the Bluefin label.)

Terminals (meter spots): C, FAN, HERM (the top of each post's front blade).

  build(frame, pid, wired=False, uf=(40, 5)) -> kit.Part     frame's origin: the centre of the can's base
  wired=True: C black, HERM red (to the compressor), FAN brown (to the fan motor), on red 22-18 / blue 16-14 disconnects.
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
R = 1.965 * IN / 2 - 0.55  # 24.4 mm, the body; the rolled seam is 0.55 proud: 1.965 in over the rim
HC = 3.930 * IN            # 99.8 mm, the can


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
    p.cyl("top_insulator", (0, top_v - 1.6, 0), "v", R - 1.2, 3.2, mat("tin"), segments=64, r2=R - 2.4)
    p.cyl("top_insulator_dome", (0, top_v + 1.6, 0), "v", R - 2.4, 1.0, mat("tin"), segments=64, r2=R - 6.0)
    # the three posts in a triangle: C at the back, HERM left, FAN right (as the label reads)
    posts = {"C": (0.0, -10.0), "HERM": (-10.6, 5.4), "FAN": (10.6, 5.4)}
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
        p.text(f"lbl_{name}", name, lab_at, 3.0 if name == "C" else 2.6, mat("ink_black"), extrude=0.05, font=kit.font("bold"), face="v")
    # ---------------------------------------------------------------- the label: printed on the bare can, a blue-bordered panel
    A, SPAN = -30.0, 118.0
    p.wrapped_panel("label_border", 21.0, 79.0, R, A, SPAN, mat("print_blue"), thick=0.06)
    p.wrapped_panel("label_field", 23.0, 77.0, R + 0.06, A, SPAN - 7.0, mat("label_white"), thick=0.04)
    rr = R + 0.12
    rows = (
        ("Bluefin", 4.6, "bold", 64.5, "print_blue"),
        ("CPDRR1-405", 3.0, "bold", 57.5, "ink_black"),
        ("MOTOR RUN CAPACITOR", 1.5, "bold", 53.2, "ink_black"),
        (f"{uf[0]}+{uf[1]} MFD   {volts} VAC", 2.6, "bold", 48.6, "ink_black"),
        ("±6% Tolerance  50/60Hz", 1.5, "regular", 44.2, "ink_black"),
        ("10,000 AFC Protected", 1.5, "regular", 40.6, "ink_black"),
        ("NON-PCB'S", 1.7, "bold", 36.8, "ink_black"),
        ("Operating temp. -40°C to 85°C", 1.35, "regular", 33.0, "ink_black"),
        ("Tested Per EIA-456-A Standards", 1.35, "regular", 29.6, "ink_black"),
        ("C = COMMON   HERM   FAN", 1.6, "bold", 25.2, "ink_black"),
        ("CE    c UL us    Made in China", 1.4, "regular", 20.8, "ink_black"),
    )
    for k, (body, sz, f, vv, ink) in enumerate(rows):
        p.text_wrapped(f"lbl_row_{k}", body, vv + 5.0, rr, sz * 0.84, mat(ink), angle_deg=A, font=kit.font(f))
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
