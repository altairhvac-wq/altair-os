"""
Definite-purpose contactor, 2 pole, 30 A, 24 V coil: the contactor in every condensing unit, heat pump, package unit
and rooftop. Built to the Siemens Class 45 drawing (45EG20AJ: 3.19 x 1.97 x 2.46 in, A x B x C) [REFERENCES S10 p.9]:

- a zinc-plated steel mounting plate with its slotted ears;
- the black moulded coil housing, ribbed, with the coil's two 1/4 in quick-connect tabs on each side (A1 left, A2
  right; coil tabs are unlabeled on the part, "COIL" is moulded beside them);
- the contact block on top: a stepped deck at each end for the line (L1 L2, top) and load (T1 T2, bottom) terminals,
  a barrier between the poles, each terminal a tinned saddle clamp under a #10 combination binding-head screw with two
  1/4 in quick-connect tabs ("quad quick connects", 30 A screws) [S10 p.5];
- the contact cover with the carrier showing through its window (pressed in by hand to test: "push to test"), and the
  rating label.

Terminals (meter spots): L1 L2 T1 T2 (the screw heads), A1 A2 (the coil tabs' tips).

  build(frame, pid, wired=False) -> kit.Part
  wired=True lands demo conductors: line L1 black / L2 red 10 AWG under the screws, load T1 black / T2 yellow, and
  red insulated female disconnects on the coil tabs with 18 AWG yellow (Y) and blue (C) thermostat conductors.
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
H, W, D = 3.19 * IN, 1.97 * IN, 2.46 * IN   # 81.0 x 50.0 x 62.5 mm


def build(frame, pid="K1", wired=False, collection=None, coil="24V"):
    p = kit.Part(pid, "contactor_dp2p30", frame, collection)
    black = mat("abs_black")
    deck = mat("abs_black")
    zinc = mat("zinc_yellow")
    tin = mat("tin")
    hw = W / 2                       # 25.0
    # ---------------------------------------------------------------- mounting plate, its ears and slots
    p.box("plate", -hw + 2.5, 0, 0, W - 5, H, 1.6, zinc, round=0.5)
    for v0 in (0.0, H - 7.0):
        for sx in (-1, 1):
            p.box(f"plate_slot_{v0:.0f}_{sx}", sx * 15.5 - 2.6, v0 + 2.0, 1.55, 5.2, 3.6, 0.2, mat("hole"), round=1.6)
    # ---------------------------------------------------------------- coil housing (lower body)
    p.box("coil_housing", -hw + 3, 7.5, 1.6, W - 6, H - 15, 31.0, black, round=1.6, segments=3)
    # the moulding's parting line around the housing, and a shallow recessed panel on each side
    p.box("parting_line", -hw + 2.9, 7.4, 16.0, W - 5.8, H - 14.8, 0.5, mat("hole"), round=0.2)
    for sx in (-1, 1):
        p.box(f"side_panel_{sx}", sx * (hw - 3) - (0.15 if sx > 0 else -0.15) - 0.15, 12, 5, 0.3, H - 24, 7, mat("abs_charcoal"), round=0.1)
    # ---------------------------------------------------------------- contact block on top
    W2 = W - 8                        # 42
    # centre: taller, carries the cover
    p.box("block_mid", -W2 / 2, 22, 32.0, W2, 37, 19.0, deck, round=1.4, segments=3)
    # end decks, lower, for the terminals
    for nm, v0 in (("line", H - 21.5), ("load", 8.5)):
        p.box(f"deck_{nm}", -W2 / 2, v0, 32.0, W2, 13.0, 12.0, deck, round=1.0, segments=2)
        # barriers: the outside walls and the one between the poles, standing above the saddles
        for bu in (-W2 / 2, -0.9, W2 / 2 - 1.8):
            p.box(f"barrier_{nm}_{bu:.0f}", bu, v0, 32.0, 1.8, 13.0, 17.5, deck, round=0.5)
    # ---------------------------------------------------------------- terminals
    terms = {}
    for nm, v0, labels, outward in (("line", H - 21.5, ("L1", "L2"), 1), ("load", 8.5, ("T1", "T2"), -1)):
        for k, lab in enumerate(labels):
            u = -10.4 if k == 0 else 10.4
            vc = v0 + 6.5
            # the saddle: a tinned plate with turned-up ears that hold the wire under the screw
            p.box(f"saddle_{lab}", u - 5.2, vc - 4.8, 44.0, 10.4, 9.6, 1.1, tin, round=0.3)
            for su in (-1, 1):
                p.box(f"saddle_ear_{lab}_{su}", u + su * 4.6 - 0.5, vc - 4.8, 44.0, 1.0, 9.6, 3.0, tin, round=0.25)
            # the #10 combination binding-head screw
            p.cyl(f"screw_shank_{lab}", (u, vc, 44.5), "w", 2.4, 2.6, mat("zinc"), segments=20)
            p.screw(f"screw_{lab}", (u, vc, 47.0), r=4.3, head="binding", drive="combo", material="zinc")
            p.term(lab, (u, vc, 50.0))
            terms[lab] = Vector((u, vc, 50.0))
            # the two quick-connect tabs out of the terminal's outer end, side by side, flat face toward the viewer
            for j, du in enumerate((-3.3, 3.3)):
                root = Vector((u + du, vc + outward * 4.8, 44.6))
                p.qc_tab(f"qc_{lab}_{j}", root, (0, outward, 0), (0, 0, 1), length=8.5)
            # moulded legend on the cover, beside the terminal's end
            p.text(f"lbl_{lab}", lab, (-15.0 if k == 0 else 15.0, 54.0 if outward > 0 else 27.4, 52.62), 2.0, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
    # ---------------------------------------------------------------- contact cover, carrier, push to test
    p.box("cover", -W2 / 2 + 3, 24.5, 50.6, W2 - 6, 32, 2.0, mat("abs_charcoal"), round=1.0, segments=3)
    # the slot in the cover and the carrier (the moving armature's top) in it, pressed in by hand to test
    p.box("carrier_slot", -4.6, 41.5, 52.55, 9.2, 9.6, 0.12, mat("hole"), round=0.6)
    p.box("carrier", -3.6, 42.5, 51.6, 7.2, 7.6, 1.4, mat("abs_grey"), round=0.6)
    p.box("carrier_ridge", -0.5, 43.4, 52.9, 1.0, 5.8, 0.35, mat("abs_grey"), round=0.25)
    p.text("lbl_test", "PUSH TO TEST", (0, 38.3, 52.62), 1.2, mat("ink_white"), extrude=0.02, font=kit.font("narrow_bold"))
    # the rating label on the cover
    p.box("label", -11.5, 25.4, 52.6, 23, 11.2, 0.15, mat("label_silver"), round=0.4)
    lines = (("DEFINITE PURPOSE CONTACTOR", 1.25, "narrow_bold"), (f"COIL {coil} 50/60 Hz", 1.75, "narrow_bold"),
             ("2 POLE  30 FLA  40 RES", 1.45, "narrow"))
    for k, (body, sz, f) in enumerate(lines):
        p.text(f"lbl_rating_{k}", body, (0, 34.0 - k * 3.2, 52.77), sz, mat("ink_black"), extrude=0.02, font=kit.font(f))
    # ---------------------------------------------------------------- the coil terminals on both sides
    for name, sx in (("A1", -1), ("A2", 1)):
        boss_u = sx * (hw - 3)
        p.box(f"coil_boss_{name}", boss_u - (0 if sx > 0 else 5.0) - (0 if sx < 0 else 0), 33.0, 13.5, 5.0, 14.0, 14.0, black, round=1.0)
        tips = []
        for j, dv in enumerate((-3.6, 3.6)):
            root = Vector((boss_u + sx * 5.0 if sx > 0 else boss_u - 5.0, 40.0 + dv, 20.5))
            tips.append(p.qc_tab(f"qc_{name}_{j}", root, (sx, 0, 0), (0, 1, 0), length=8.0))
        p.term(name, tuple(tips[1]), kind="tab")
        terms[name] = Vector(tips[1])
        p.text(f"lbl_coil_{name}", "COIL", (boss_u + sx * 2.5, 40.0, 27.52), 1.5, mat("ink_white"), rot_deg=90, extrude=0.03, font=kit.font("bold"))
    # ---------------------------------------------------------------- demo conductors
    if wired:
        for lab, colour, up in (("L1", "black", 1), ("L2", "red", 1), ("T1", "black", -1), ("T2", "yellow", -1)):
            t = Vector(terms[lab])
            u, vc = t.x, t.y
            g = 5.0   # 10 AWG THHN outside diameter, about
            # the bare copper under the saddle, then the insulation out past the deck and away
            p.cyl(f"bare_{lab}", (u, vc - up * 3.0, 45.7), (0, up, 0), 1.3, 9.0, mat("copper"), segments=16)
            start = Vector((u, vc + up * 6.0, 47.9))
            p.wire(f"w_{lab}", [start, start + Vector((0, up * 10, 3)), start + Vector((up * 0 + (-4 if u < 0 else 4), up * 34, 10)), start + Vector(((-8 if u < 0 else 8), up * 70, 4))], g, colour)
        for name, sx, colour in (("A1", -1, "yellow"), ("A2", 1, "blue")):
            boss_u = sx * (hw - 3)
            root = Vector((boss_u + sx * 5.0 if sx > 0 else boss_u - 5.0, 43.6, 20.5))
            tip = root + Vector((sx * 7.4, 0, 0))
            end = tip + Vector((sx * 10.2, 0, 0))
            p.female_disconnect(f"fd_{name}", tip, (sx, 0, 0), (0, 1, 0), colour="red", wire_colour=colour, gauge=1.9,
                                lead=[end + Vector((sx * 14, -8, 2)), end + Vector((sx * 18, -40, 6)), end + Vector((sx * 14, -70, 4))])
    return p
