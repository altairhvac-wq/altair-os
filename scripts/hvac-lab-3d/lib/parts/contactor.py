"""
Definite-purpose contactor, 1, 2 or 3 pole, 24 V coil: the contactor in every condensing unit, heat pump, package unit,
rooftop and walk-in. Built to the Siemens Class 45 / Class 42 drawings and catalog photos [REFERENCES S10 p.3, p.7, p.9]:

  poles  model      A x B x C (in)          looks
  1      45EG10AJA  3.19 x 1.97 x 2.46      one pole and the shunt bar beside it
  2      45EG20AJ   3.19 x 1.97 x 2.46      two indicator windows, the side bracket with two oval holes
  3      42BF35AJ   3.69 x 2.38 x 2.87      one indicator window, the back plate with four slots

What the photos show and this builds: the all-black moulded body; the white rating label across the front (brand,
model, coil, UL mark, the VAC / FLA / LRA / RES table, screw torque) with the black contact-position windows let into
it and the cover screw; tall barriers between the poles; each terminal a brass saddle clamp under a yellow-zinc
combination screw with two brass 1/4 in quick-connect tabs standing on edge at its outer end ("quad quick connects";
30 A: screws) [S10 p.5]; the zinc mounting plate; the coil's quick-connect tabs (on the side of the Class 45, at the
lower right of the Class 42).

Terminals (meter spots): L1 .. Ln (line screws), T1 .. Tn (load screws), A1 A2 (coil tabs).

  build(frame, pid, wired=False, poles=2, volts=230) -> kit.Part     frame origin: bottom centre of the back
  wired: phase conductors on line and load, in their colours (208-240 V: black, red, blue; 480 V: brown, orange,
  yellow; single phase: black, red), each stripped under its saddle; the coil on red insulated disconnects.
"""
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
SIZES = {1: (3.19, 1.97, 2.46, "45EG10AJA"), 2: (3.19, 1.97, 2.46, "45EG20AJ"), 3: (3.69, 2.38, 2.87, "42BF35AJ")}


def phase_colours(poles, volts):
    if poles < 3:
        return ("black", "red")[:max(poles, 1)] if poles > 1 else ("black",)
    return ("brown", "orange", "yellow") if volts >= 400 else ("black", "red", "blue")


def build(frame, pid="K1", wired=False, collection=None, poles=2, volts=230, coil="24V"):
    a, b, c, model = SIZES[poles]
    H, W, D = a * IN, b * IN, c * IN
    p = kit.Part(pid, f"contactor_dp{poles}p", frame, collection)
    black = mat("phenolic_black")
    brass = mat("brass")
    screwm = "zinc_yellow"
    hw = W / 2
    pitch = {1: 0.0, 2: 23.0, 3: 19.5}[poles]
    us = [(k - (poles - 1) / 2) * pitch for k in range(poles)]
    zone = 21.0 if poles < 3 else 24.0           # the terminal zones at the top and bottom
    FACE = D - 4.0                                 # the label's face
    DECK = FACE - 7.0                              # the saddles' top: just under the barriers' edges
    # ---------------------------------------------------------------- mounting plate
    zinc = mat("zinc")
    if poles < 3:
        # Class 45: a bracket behind the right half, out past the side, two oval holes
        p.box("plate", -hw + 6.0, 9.0, 0, W - 6.0 + 15.0, H - 18.0, 1.6, zinc, round=0.6)
        for v in (H * 0.3, H * 0.7):
            p.box(f"plate_hole_{v:.0f}", hw + 3.5, v - 5.5, 1.55, 6.0, 11.0, 0.2, mat("hole"), round=2.9)
    else:
        p.box("plate", -hw - 2.0, 4.0, 0, W + 20.0, H - 8.0, 1.6, zinc, round=0.6)
        for (u, v) in ((-hw + 6.0, H - 10.0), (hw + 10.0, H - 10.0), (hw + 10.0, 10.0), (-hw + 6.0, 10.0)):
            p.box(f"plate_slot_{u:.0f}_{v:.0f}", u - 5.5, v - 2.5, 1.55, 11.0, 5.0, 0.2, mat("hole"), round=2.4)
    # ---------------------------------------------------------------- the moulded body
    p.box("body", -hw, zone - 3.0, 1.6, W, H - 2 * zone + 6.0, FACE - 1.6, black, round=1.4, segments=3)
    p.box("base", -hw, 2.0, 1.6, W, H - 4.0, DECK - 1.6 - 4.0, black, round=1.2, segments=2)
    # barriers: outside walls and between poles, standing past the saddles in both terminal zones
    walls = [-hw, hw - 2.2] + [(us[k] + us[k + 1]) / 2 - 1.1 for k in range(poles - 1)]
    for zn, v0 in (("line", H - zone - 2.0), ("load", 0.0)):
        for k, bu in enumerate(walls):
            p.box(f"barrier_{zn}_{k}", bu, v0, 1.6, 2.2, zone + 2.0, FACE + 1.5 - 1.6, black, round=0.5)
        # the deck under the saddles
        p.box(f"deck_{zn}", -hw + 1.0, v0 + (0 if zn == "load" else 2.0), 1.6, W - 2.0, zone, DECK - 4.0 - 1.6, black, round=0.6)
    # ---------------------------------------------------------------- terminals
    terms = {}
    for zn, sign, prefix in (("line", 1, "L"), ("load", -1, "T")):
        vc = H - zone / 2 - 1.0 if sign > 0 else zone / 2 + 1.0
        for k, u in enumerate(us):
            lab = f"{prefix}{k + 1}"
            # the saddle: a brass clamp box, the wire passing through it under the screw
            p.box(f"saddle_{lab}", u - 5.0, vc - 4.5, DECK - 4.0, 10.0, 9.0, 4.0, brass, round=0.5)
            p.box(f"saddle_slot_{lab}", u - 4.0, vc - 4.6, DECK - 3.2, 8.0, 9.2, 1.6, mat("hole"))
            p.screw(f"screw_{lab}", (u, vc, DECK), r=4.4, head="binding", drive="combo", material=screwm)
            p.cyl(f"washer_{lab}", (u, vc, DECK - 0.05), "w", 5.0, 0.5, mat(screwm), segments=28)
            terms[lab] = Vector((u, vc, DECK + 2.4))
            p.term(lab, tuple(terms[lab]))
            # the two quick-connect tabs, on edge, at the terminal's outer end, out past the body
            for j, du in enumerate((-6.0, 6.0)):
                root = Vector((u + du, vc + sign * 4.5, DECK - 3.5))
                p.qc_tab(f"qc_{lab}_{j}", root, (0, sign, 0), (1, 0, 0), length=9.0, material="brass")
    # ---------------------------------------------------------------- the rating label and the indicator windows
    lv0, lv1 = zone + 1.0, H - zone - 1.0
    lw = W - 6.0
    p.box("label", -lw / 2, lv0, FACE, lw, lv1 - lv0, 0.15, mat("label_white"), round=0.6)
    ink, f_b, f_n = mat("ink_black"), kit.font("bold"), kit.font("narrow")
    top = lv1 - 4.2
    p.text("lbl_brand", "SIEMENS", (-lw / 2 + 2.0, top, FACE + 0.16), 3.2, mat("ink_teal"), align="LEFT", extrude=0.02, font=f_b)
    p.text("lbl_kind", "Definite Purpose", (lw / 2 - 2.0, top + 1.2, FACE + 0.16), 1.25, ink, align="RIGHT", extrude=0.02, font=f_n)
    p.text("lbl_kind2", "Contactor", (lw / 2 - 2.0, top - 1.2, FACE + 0.16), 1.25, ink, align="RIGHT", extrude=0.02, font=f_n)
    p.text("lbl_model", model, (-lw / 2 + 2.0, top - 5.0, FACE + 0.16), 2.4, ink, align="LEFT", extrude=0.02, font=f_b)
    p.text("lbl_coil", f"Coil {coil}AC 50/60Hz", (-lw / 2 + 2.0, top - 8.6, FACE + 0.16), 1.25, ink, align="LEFT", extrude=0.02, font=f_n)
    p.text("lbl_ul", "c UL us  LISTED", (lw / 2 - 2.0, top - 6.4, FACE + 0.16), 1.2, ink, align="RIGHT", extrude=0.02, font=f_b)
    # the windows: one per pole on the Class 45, one in the middle of the Class 42
    wins = us if poles < 3 else [0.0]
    wv = (lv0 + lv1) / 2 - 1.5
    for k, u in enumerate(wins):
        ww = 12.0 if poles < 3 else 14.0
        p.box(f"window_{k}", u - ww / 2, wv - 4.0, FACE - 1.6, ww, 8.0, 1.3, mat("abs_charcoal"), round=0.6)
        p.box(f"window_frame_{k}", u - ww / 2 - 0.8, wv - 4.8, FACE - 0.2, ww + 1.6, 9.6, 0.45, black, round=0.5)
    rows = (("VAC", "FLA", "LRA", "RES"), ("240", "30", "180", "40"), ("480", "30", "150", "40"), ("600", "30", "120", "40"))
    tv = wv - 7.0
    for r, row in enumerate(rows):
        for ci, cell in enumerate(row):
            cu = -lw / 2 + 3.0 + ci * (lw - 18.0) / 4
            p.text(f"lbl_t_{r}_{ci}", cell, (cu, tv - r * 2.1, FACE + 0.16), 1.05, ink, align="LEFT", extrude=0.02, font=f_b if r == 0 else f_n)
    p.text("lbl_note", "Above 30A", (lw / 2 - 2.0, tv, FACE + 0.16), 1.0, ink, align="RIGHT", extrude=0.02, font=f_n)
    p.text("lbl_note2", "Break All Lines", (lw / 2 - 2.0, tv - 2.1, FACE + 0.16), 1.0, ink, align="RIGHT", extrude=0.02, font=f_n)
    p.text("lbl_note3", "Cu 75\u00b0C wire", (lw / 2 - 2.0, tv - 4.2, FACE + 0.16), 1.0, ink, align="RIGHT", extrude=0.02, font=f_n)
    p.text("lbl_torque", "Torque for screws 20 LB-IN (2.3 N-m)", (0, lv0 + 1.6, FACE + 0.16), 0.95, ink, extrude=0.02, font=f_n)
    # the cover screw at the top of the label
    p.screw("cover_screw", (0.0 if poles < 3 else hw - 6.0, lv1 - 1.5 if poles < 3 else lv1 + 1.0, FACE + 0.1), r=2.6, head="pan", drive="phillips", material="zinc")
    if poles == 1:
        # the shunt bar beside the single pole
        p.box("shunt", hw - 12.0, zone, FACE - 10.0, 6.0, H - 2 * zone, 2.0, brass, round=0.6)
    # ---------------------------------------------------------------- coil tabs
    if poles < 3:
        boss_u = hw
        p.box("coil_boss", boss_u - 0.5, H / 2 - 9.0, 14.0, 4.5, 18.0, 16.0, black, round=0.8)
        tips = []
        for j, dv in enumerate((-4.2, 4.2)):
            tips.append(p.qc_tab(f"qc_coil_{j}", Vector((boss_u + 4.0, H / 2 + dv, 22.0)), (1, 0, 0), (0, 1, 0), length=8.0, material="brass"))
        coil_dir = Vector((1, 0, 0)); coil_flat = Vector((0, 1, 0))
    else:
        boss_v = 3.0
        tips = []
        for j, dw in enumerate((14.0, 24.0)):
            tips.append(p.qc_tab(f"qc_coil_{j}", Vector((hw - 8.0, boss_v, dw)), (0, -1, 0), (0, 0, 1), length=8.0, material="brass"))
        coil_dir = Vector((0, -1, 0)); coil_flat = Vector((0, 0, 1))
    p.term("A1", tuple(tips[0]), kind="tab")
    p.term("A2", tuple(tips[1]), kind="tab")
    # ---------------------------------------------------------------- wiring
    if wired:
        cols = phase_colours(poles, volts)
        for zn, sign, prefix in (("line", 1, "L"), ("load", -1, "T")):
            for k, u in enumerate(us):
                lab = f"{prefix}{k + 1}"
                t = terms[lab]
                g = 5.0 if poles < 3 else 5.6
                # stripped copper through the saddle, the insulation from its outer end on out of the panel
                p.cyl(f"bare_{lab}", (u, t.y - sign * 3.5, DECK - 2.4), (0, sign, 0), 1.6, 10.0, mat("copper"), segments=14)
                s0 = Vector((u, t.y + sign * 6.5, DECK - 2.4))
                spread = (k - (poles - 1) / 2) * 6.0
                p.wire(f"w_{lab}", [s0, s0 + Vector((0, sign * 10, 1)), s0 + Vector((spread, sign * 34, 4)), s0 + Vector((spread * 1.6, sign * 75, 2))], g, cols[k])
        for j, colour in enumerate(("red", "blue")):
            tip = Vector(tips[j])
            end = tip + coil_dir * 10.2
            p.female_disconnect(f"fd_coil_{j}", tip, coil_dir, coil_flat, colour="red", wire_colour=colour, gauge=1.9,
                                lead=[end + coil_dir * 10 + Vector((0, 0, 3)), end + coil_dir * 16 + Vector((0, -30, 6)), end + coil_dir * 12 + Vector((0, -70, 4))])
    return p
