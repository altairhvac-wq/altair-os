"""
Fuse block, Class CC, 1 to 3 poles, 30 A, 600 V, panel mount: the branch fuses ahead of every compressor and fan
contactor in the rooftop, walk-in and chiller panels. Built as the common Bussmann BC6031 / BC6032 / BC6033 style
(each pole about 20 mm wide and 76 mm long: an ASSUMPTION, the reference pack has no drawing for it): a black moulded
base with barriers between poles, at each end of each pole a box lug with its set screw (line at the top, load at the
bottom), the spring clips, and the 10 x 38 mm Class CC fuse in them (rejection ferrule at the top end, the
manufacturer's label on the barrel: FNQ-R, the amp rating).

Terminals (meter spots): L1 .. Ln (line lugs), T1 .. Tn (load lugs), and each fuse's two caps F1A F1B .. (to meter
across a fuse in place).

  build(frame, pid, wired=False, poles=3, amps=20, volts=460) -> kit.Part      frame origin: bottom centre of the base
"""
from mathutils import Vector

from . import kit
from .kit import mat
from .contactor import phase_colours

PW, PL = 20.6, 76.0


def build(frame, pid="FB1", wired=False, collection=None, poles=3, amps=20, volts=460):
    p = kit.Part(pid, f"fuse_block_cc{poles}p", frame, collection)
    black = mat("phenolic_black")
    W = poles * PW
    us = [(-W / 2 + PW / 2 + k * PW) for k in range(poles)]
    p.box("base", -W / 2, 0, 0, W, PL, 9.0, black, round=1.0)
    for k in range(poles + 1):
        p.box(f"barrier_{k}", -W / 2 + k * PW - (1.0 if 0 < k < poles else (0 if k == 0 else 2.0)), 0, 9.0, 2.0, PL, 18.0, black, round=0.5)
    # mounting feet with their holes at the top and bottom of the outer barriers
    for vv in (-4.0, PL):
        p.box(f"foot_{vv:.0f}", -W / 2 + 2.0, vv, 0, W - 4.0, 4.0, 3.0, black, round=0.8)
    lugs = {}
    for k, u in enumerate(us):
        n = k + 1
        for row, vv, lab in (("line", PL - 9.0, f"L{n}"), ("load", 9.0, f"T{n}")):
            p.box(f"lug_{lab}", u - 6.0, vv - 6.0, 9.0, 12.0, 12.0, 10.0, mat("tin"), round=0.6)
            p.box(f"lug_bore_{lab}", u - 3.5, vv + (5.9 if row == "line" else -6.1), 11.0, 7.0, 0.2, 5.0, mat("hole"))
            p.screw(f"lug_screw_{lab}", (u, vv, 19.0), r=3.2, head="pan", drive="combo", material="zinc")
            lugs[lab] = Vector((u, vv, 21.0))
            p.term(lab, tuple(lugs[lab]))
            p.text(f"lbl_{lab}", lab, (u, vv + (-9.0 if row == "line" else 9.0), 9.05), 2.2, mat("ink_white"), extrude=0.02, font=kit.font("bold"))
        # the clips and the fuse: barrel across the middle, a cap at each end
        fv0, fv1 = 19.0, 57.0
        for vv in (fv0 + 3.0, fv1 - 3.0):
            p.box(f"clip_{n}_{vv:.0f}", u - 5.5, vv - 3.0, 9.0, 11.0, 6.0, 7.5, mat("tin"), round=0.5)
        p.cyl(f"fuse_cap_a_{n}", (u, fv0, 15.0), "v", 5.15, 8.0, mat("tin"), segments=32)
        p.cyl(f"fuse_cap_b_{n}", (u, fv1 - 8.0, 15.0), "v", 5.15, 8.0, mat("tin"), segments=32)
        p.cyl(f"fuse_rej_{n}", (u, fv1 - 0.1, 15.0), "v", 3.0, 1.6, mat("tin"), segments=24)
        p.cyl(f"fuse_barrel_{n}", (u, fv0 + 8.0, 15.0), "v", 5.0, fv1 - fv0 - 16.0, mat("label_white"), segments=40)
        p.text(f"fuse_brand_{n}", "BUSS", (u, fv0 + 19.0, 20.1), 1.5, mat("ink_red"), rot_deg=90, extrude=0.02, font=kit.font("bold"))
        p.text(f"fuse_type_{n}", f"FNQ-R-{amps}", (u - 2.2, fv0 + 19.0, 19.7), 1.25, mat("ink_black"), rot_deg=90, extrude=0.02, font=kit.font("bold"))
        p.text(f"fuse_v_{n}", "600V CC", (u + 2.2, fv0 + 19.0, 19.7), 1.05, mat("ink_black"), rot_deg=90, extrude=0.02, font=kit.font("narrow"))
        p.term(f"F{n}A", (u, fv1 - 4.0, 20.2))
        p.term(f"F{n}B", (u, fv0 + 4.0, 20.2))
    p.box("label", -W / 2 + 1.0, PL - 3.4, 9.05, W - 2.0, 2.6, 0.1, mat("label_white"))
    p.text("label_txt", f"CLASS CC  {poles}P  30A 600V", (0, PL - 2.1, 9.2), 1.2, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    if wired:
        cols = phase_colours(poles, volts)
        for k, u in enumerate(us):
            for lab, sv in ((f"L{k + 1}", 1), (f"T{k + 1}", -1)):
                l = lugs[lab]
                s0 = Vector((u, l.y + sv * 6.0, 14.0))
                p.cyl(f"bare_{lab}", s0 - Vector((0, sv * 6.0, 0)), (0, sv, 0), 1.3, 6.5, mat("copper"), segments=12)
                p.wire(f"w_{lab}", [s0, s0 + Vector((0, sv * 14, 2)), s0 + Vector(((k - 1) * 4.0, sv * 50, 4))], 4.0, cols[k])
    return p
