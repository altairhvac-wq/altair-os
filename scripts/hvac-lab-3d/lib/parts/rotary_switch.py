"""
Rotary load-break switch, 3 pole, 63 A, 690 V, base mounted, operated through the door: the disconnecting means in a
unit-mounted fused disconnect (the air handler's drive feed), with a fuse block below it. Built as the common ABB OT63F3
style (about 76 mm wide, 90 mm tall, 62 mm deep to the front of its mechanism: an ASSUMPTION, the reference pack has no
drawing for it): a light grey moulded body with ribbed pole barriers, the line terminals along the top (1 3 5) and the
load terminals along the bottom (2 4 6), each a box clamp with its screw reached from the front, the dark mechanism boss
in the middle with the square shaft socket and the I / 0 marks, and the 6 mm square shaft extension running out to the
door-mounted handle (the handle itself is the door's, built with the enclosure).

Terminals (meter spots): L1 L2 L3 (line, top), T1 T2 T3 (load, bottom), SHAFT (the mechanism's centre).

  build(frame, pid, shaft_mm=0.0, amps=63) -> kit.Part      frame origin: bottom centre of the base, on the plate
"""
from mathutils import Vector

from . import kit
from .kit import mat

W, H, D = 76.0, 90.0, 52.0      # the body; the mechanism boss stands another 10 mm proud
PITCH = 22.0                    # pole to pole


def build(frame, pid="QS1", collection=None, shaft_mm=0.0, amps=63):
    p = kit.Part(pid, "rotary_switch_ot3p", frame, collection)
    grey = mat("abs_grey")
    dark = mat("abs_charcoal")
    us = [-PITCH, 0.0, PITCH]
    # ---------------------------------------------------------------- the body: base, front, the pole barriers
    p.box("base", -W / 2, 0, 0, W, H, 8.0, grey, round=1.0)
    p.box("body", -W / 2 + 2.0, 14.0, 8.0, W - 4.0, H - 28.0, D - 8.0, grey, round=2.0)
    for k in range(4):
        u = -W / 2 + 2.0 + k * (W - 4.0) / 3.0
        for v0 in (0.0, H - 14.0):
            p.box(f"barrier_{k}_{v0:.0f}", u - 1.0, v0, 8.0, 2.0, 14.0, 22.0, grey, round=0.4)
    # ---------------------------------------------------------------- the terminals: box clamps, top (line) and bottom (load)
    for k, u in enumerate(us):
        n = k + 1
        for lab, iec, v, side in ((f"L{n}", str(2 * k + 1), H - 7.0, 1), (f"T{n}", str(2 * k + 2), 7.0, -1)):
            p.box(f"clamp_{lab}", u - 6.0, v - 5.5, 8.0, 12.0, 11.0, 12.0, mat("tin"), round=0.6)
            p.box(f"bore_{lab}", u - 3.5, v + side * 5.45 - 0.1, 10.0, 7.0, 0.2, 6.0, mat("hole"))
            p.screw(f"screw_{lab}", (u, v, 20.0), r=3.0, head="pan", drive="combo", material="zinc")
            p.term(lab, (u, v, 22.0))
            p.text(f"iec_{lab}", iec, (u, v - side * 9.5, D + 0.05), 3.0, mat("ink_black"), extrude=0.02, font=kit.font("bold"))
    # ---------------------------------------------------------------- the mechanism: the boss, its shaft socket, the marks
    c = Vector((0.0, H / 2, D))
    p.cyl("boss", c, "w", 15.0, 10.0, dark, segments=48)
    p.cyl("boss_ring", c + Vector((0, 0, 9.6)), "w", 15.6, 0.6, mat("abs_black"), segments=48)
    p.box("socket", -3.6, H / 2 - 3.6, D + 9.0, 7.2, 7.2, 1.2, mat("hole"))
    # the position pointer, at I (12 o'clock: on)
    p.box("pointer", -1.0, H / 2 + 6.0, D + 10.0, 2.0, 7.0, 0.4, mat("ink_white"))
    p.text("mark_on", "I", (0.0, H / 2 + 19.0, D + 0.05), 4.0, mat("ink_black"), extrude=0.02, font=kit.font("bold"))
    p.text("mark_off", "0", (-20.0, H / 2, D + 0.05), 4.0, mat("ink_black"), extrude=0.02, font=kit.font("bold"))
    p.term("SHAFT", (0.0, H / 2, D + 10.0), kind="button")
    # the rating label, lower right of the front
    p.box("label", 10.0, 17.0, D + 0.02, 24.0, 10.0, 0.1, mat("label_white"))
    p.text("label_type", "OT63F3", (22.0, 23.6, D + 0.15), 2.4, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    p.text("label_rating", f"{amps} A  690 V", (22.0, 19.4, D + 0.15), 1.8, mat("ink_black"), extrude=0.01, font=kit.font("narrow"))
    # ---------------------------------------------------------------- the shaft extension out to the door's handle
    if shaft_mm > D + 10.0:
        L = shaft_mm - (D + 10.0)
        p.box("shaft", -3.0, H / 2 - 3.0, D + 9.0, 6.0, 6.0, L + 1.0, mat("zinc"))
        p.cyl("shaft_collar", c + Vector((0, 0, 10.0)), "w", 6.0, 6.0, mat("zinc"), segments=24)
    return p
