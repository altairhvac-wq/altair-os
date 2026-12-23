"""
Integrated furnace control (hot-surface ignition, single stage): the board in every gas furnace and gas pack. Laid out to
the Honeywell S9200U1000 drawing (board 6-1/8 x 4-1/8 x 1-1/2 in, on its plastic tray with six clips and two mounting
holes) [REFERENCES S4 p.7-9, Fig. 1 and Fig. 4], every interface where the drawing puts it:

- left edge: the thermostat strip, six #5 captive screws, Y G W R/2 C/3 D/1 top to bottom, and the 3-pin E-COM plug;
- bottom: the 12-pin main harness header (3 x 4, numbered 10 7 4 1 along the edge), the 3 A automotive fuse, the 24 VAC
  and COM spades, the FLAME spade;
- centre: the FLAME (amber), STATUS (red) and E-COM (green) lights, DIP switches S1 (4) and S2 (2), the lockout jumper;
- top: PARK, PARK, HUM spades and the 4-pin igniter/inducer plug;
- right edge: the four NEUTRALS, and L1, XFMR, CONT, HEAT, EAC, COOL.
Between them the board's own parts: the blower, inducer, igniter and gas-valve relays, the microcontroller, the
rectifier and its capacitors, the MOV, the flame-sense parts, the copper under the mask.

Terminals (meter spots): Y G W R C D (screws); P1_1 .. P1_12 (header pins, from the wire side); P2_1 .. P2_4; L1 XFMR
CONT HEAT EAC COOL PARK1 PARK2 HUM N1 N2 N3 N4 24VAC COM FLAME (spade tips); F1A F1B (the fuse's ends).

  build(frame, pid, wired=False) -> kit.Part      frame origin: the tray's lower-left corner, back face
"""
import math
import os
import sys
from mathutils import Vector

from . import kit, boardkit as bk
from .kit import mat

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import pcb  # noqa: E402

BW, BH = 156.0, 105.0          # the board, mm
OX, OY, BZ = 5.0, 5.0, 7.6     # where the board sits on the tray, and its front face's height


def build(frame, pid="IFC", wired=False, collection=None):
    p = kit.Part(pid, "furnace_ifc_hsi", frame, collection)
    f = frame

    def B(u, v, w=0.0):
        """Board coordinates (mm from the board's lower-left, w above its face) to part coordinates."""
        return (OX + u, OY + v, BZ + w)

    # ---------------------------------------------------------------- the plastic tray, its clips and mounting ears
    tray = mat("abs_white")
    p.box("tray", 0, 0, 0, BW + 2 * OX, BH + 2 * OY, 6.0, tray, round=1.2, segments=2)
    p.box("tray_lip", 1.2, 1.2, 6.0, BW + 2 * OX - 2.4, BH + 2 * OY - 2.4, 0.4, tray, round=0.6)
    for (u, v) in ((OX + 34, 1.0), (OX + 34, BH + 2 * OY - 4.0), (OX + 118, 1.0), (OX + 118, BH + 2 * OY - 4.0)):
        p.box(f"clip_{u:.0f}_{v:.0f}", u - 4, v, 6.0, 8, 3.0, BZ - 4.6, tray, round=0.4)
    for sx, vv in ((0, BH + 2 * OY), (0, -9.0)):
        p.box(f"ear_{vv:.0f}", OX + 74, vv, 0, 18, 9.0, 3.0, tray, round=2.0)
        p.cyl(f"ear_hole_{vv:.0f}", (OX + 83, vv + 4.5, 2.9), "w", 2.4, 0.2, mat("hole"), segments=20)
    for (u, v) in ((-3.2, OY + 48), (BW + 2 * OX, OY + 48)):
        p.box(f"side_clip_{u:.0f}", u, v, 0, 3.2, 8.0, BZ + 1.0, tray, round=0.5)

    # ---------------------------------------------------------------- the board and its populated field (lib/pcb.py)
    o = f.P(*B(0, 0))
    board = pcb.Board(f"{pid}_brd", origin=tuple(o), normal=tuple(f.w), width=BW * kit.MM, height=BH * kit.MM, collection=p.coll, seed=7, up=tuple(f.v))
    board.traces(70)
    m = kit.MM
    board.qfp(40 * m, 52 * m, size=11 * m, pins_side=12, ref="U1", part="MCU")
    board.ic(28 * m, 36 * m, pins=8, ref="U2", part="EEPROM")
    board.ic(58 * m, 32 * m, pins=8, ref="U3", part="LM2903")
    board.elcap(32 * m, 24 * m, 4.2 * m, 9 * m, ref="C12", rating="470uF 35V")
    board.elcap(43 * m, 24 * m, 3.2 * m, 7 * m, ref="C14", rating="100uF 25V")
    board.elcap(62 * m, 46 * m, 2.6 * m, 6 * m, ref="C9", rating="47uF")
    board.varistor(118 * m, 21 * m, ref="MOV1")
    board.x2cap(100 * m, 24 * m, w=17 * m, d=7 * m, h=13 * m, ref="CX1")
    board.block(24 * m, 30 * m, 8 * m, 6 * m, 4 * m, m="black", ref="BR1", marking="DB107")
    board.crystal(54 * m, 66 * m, ref="Y1")
    board.label("INTEGRATED FURNACE CONTROL", 58 * m, 99 * m, 2.6 * m)
    board.label("HSI  1-STAGE  UNIVERSAL", 58 * m, 95.2 * m, 1.8 * m)

    silk = mat("ink_white")
    # ---------------------------------------------------------------- relays (sugar-cube 10 A, and the blower's 30 A)
    relays = (("K1", "IND", 96, 64, 19.2, 15.4, 15.6, "24VDC 10A 250VAC"), ("K2", "HSI", 96, 44, 19.2, 15.4, 15.6, "24VDC 10A 250VAC"),
              ("K3", "GV", 70, 64, 12.6, 10.2, 12.3, "24VDC 5A"), ("K4", "BLWR", 117, 34, 29.0, 12.7, 15.7, "24VDC 30A 250VAC"),
              ("K5", "COOL", 117, 74, 19.2, 15.4, 15.6, "24VDC 10A 250VAC"))
    for ref, fn, u, v, rw, rd, rh, rating in relays:
        p.box(f"relay_{ref}", *B(u, v, 0.0), rw, rd, rh, mat("abs_black"), round=0.7)
        p.box(f"relay_{ref}_seam", *B(u - 0.05, v - 0.05, 1.2), rw + 0.1, rd + 0.1, 0.25, mat("hole"))
        pn = {"K1": "G5LE-1A", "K2": "G5LE-1A", "K3": "G5Q-1A4", "K4": "G8P-1A4P", "K5": "G5LE-1A"}[ref]
        p.text(f"relay_{ref}_brand", "OMRON", B(u + rw / 2, v + rd * 0.8, rh + 0.02), 1.4, silk, extrude=0.01, font=kit.font("bold"))
        p.text(f"relay_{ref}_mark", f"{pn}  " + rating.split(" ")[0], B(u + rw / 2, v + rd * 0.58, rh + 0.02), 1.0, silk, extrude=0.01, font=kit.font("narrow"))
        bk.outline(p, B, f"relay_{ref}_silk", u - 0.8, v - 0.8, rw + 1.6, rd + 1.6)
        p.text(f"relay_{ref}_rate", " ".join(rating.split(" ")[1:]), B(u + rw / 2, v + rd * 0.38, rh + 0.02), 1.15, silk, extrude=0.01, font=kit.font("narrow"))
        p.text(f"relay_{ref}_ref", f"{ref} {fn}", B(u + rw / 2, v - 2.3, 0.02), 1.5, silk, extrude=0.01, font=kit.font("bold"))

    # ---------------------------------------------------------------- the through-hole and chip parts a real board carries
    for k, (u, v, code) in enumerate(((24.0, 68.0, (1, 0, 4)), (24.0, 73.5, (4, 7, 2)), (24.0, 79.0, (2, 2, 3)), (24.0, 84.5, (1, 0, 5)),
                                      (60.0, 78.0, (4, 7, 1)), (60.0, 83.5, (1, 0, 3)), (60.0, 89.0, (3, 3, 2)))):
        bk.resistor(p, B, f"R{k + 1}", u, v, 0.0, code, ref=f"R{k + 1}")
    for k, (u, v) in enumerate(((105.0, 82.5), (105.0, 40.5), (131.0, 50.5), (34.0, 30.0))):
        bk.diode(p, B, f"D{k + 1}", u, v, 0.0, ref=f"D{k + 1}")
    for k, (u, v) in enumerate(((91.0, 70.0), (91.0, 51.0), (66.0, 69.0), (120.5, 52.0), (113.0, 85.0))):
        bk.to92(p, B, f"Q{k + 1}", u, v, ref=f"Q{k + 1}")
    bk.film_cap(p, B, "C3", 42.0, 74.0, ref="C3")
    bk.film_cap(p, B, "C4", 42.0, 84.0, ref="C4", marking="224J 100V")
    bk.scatter_smd(p, B, "smd_a", 24.0, 50.0, 14.0, 12.0, count=12, seed=3)
    bk.scatter_smd(p, B, "smd_b", 53.0, 52.0, 10.0, 10.0, count=8, seed=5)
    bk.scatter_smd(p, B, "smd_c", 30.0, 40.0, 26.0, 6.0, count=10, seed=9)
    bk.test_point(p, B, "TP1", 36.0, 66.0, "FLM")
    bk.test_point(p, B, "TP2", 79.0, 31.0, "24V")
    bk.test_point(p, B, "TP3", 79.0, 25.0, "GND")
    p.term("TP_FLM", B(36.0, 66.0, 0.2))
    bk.outline(p, B, "u1_silk", 38.6, 50.6, 13.8, 13.8)
    bk.outline(p, B, "p1_silk", 46.8, 5.9, 23.1, 15.0)
    bk.outline(p, B, "p2_silk", 124.1, 88.6, 23.1, 7.9)
    bk.outline(p, B, "tstat_silk", 5.0, 49.8, 14.0, 49.2)

    # ---------------------------------------------------------------- the thermostat strip (left edge)
    tb = mat("abs_black")
    p.box("tstat_block", *B(5.8, 50.6, 0), 12.4, 47.6, 10.5, tb, round=0.6)
    names = (("Y", "Y"), ("G", "G"), ("W", "W"), ("R", "R/2"), ("C", "C/3"), ("D", "D/1"))
    pitch = (96.3 - 52.5) / 5.0
    screws = {}
    for k, (nm, printed) in enumerate(names):
        vc = 96.3 - k * pitch - 1.2
        if k:
            p.box(f"tstat_barrier_{k}", *B(5.8, vc + pitch / 2 - 0.6, 0), 12.4, 1.2, 12.5, tb, round=0.3)
        p.box(f"tstat_saddle_{nm}", *B(8.0, vc - 3.4, 10.5), 8.0, 6.8, 0.8, mat("tin"), round=0.3)
        p.screw(f"tstat_screw_{nm}", B(12.0, vc, 11.3), r=2.9, head="binding", drive="combo", material="zinc")
        screws[nm] = Vector(B(12.0, vc, 13.0))
        p.term(nm, tuple(screws[nm]))
        p.text(f"tstat_lbl_{nm}", printed, B(2.2, vc, 0.02), 2.4, silk, rot_deg=90, extrude=0.01, font=kit.font("bold"))
    # E-COM plug header
    p.box("ecom_hdr", *B(8.1, 43.3, 0), 4.7, 7.9, 8.6, mat("nylon_natural"), round=0.4)
    for k in range(3):
        p.box(f"ecom_pin_{k}", *B(10.0, 44.6 + k * 2.54, 2.0), 0.64, 0.64, 7.0, mat("tin"))
    p.text("ecom_lbl", "E-COM", B(19.5, 47.0, 0.02), 1.8, silk, extrude=0.01, font=kit.font("bold"))

    # ---------------------------------------------------------------- 12-pin main harness header (3 x 4)
    hu0, hv0 = 47.5, 6.6
    p.box("p1_shroud", *B(hu0, hv0, 0), 21.7, 13.6, 9.6, mat("nylon_natural"), round=0.5)
    pins12 = {}
    # pin map as drawn (from above): row 1 = 1 4 7 10, row 2 = 2 5 8 11, row 3 = 3 6 9 12, "10 7 4 1" along the edge
    for col, numbers in enumerate(((10, 11, 12), (7, 8, 9), (4, 5, 6), (1, 2, 3))):
        for row, n in enumerate(numbers):
            cu, cv = hu0 + 2.7 + col * 5.4, hv0 + 2.3 + (2 - row) * 4.2
            p.box(f"p1_cav_{n}", *B(cu - 1.9, cv - 1.9, 9.0), 3.8, 3.8, 0.7, mat("hole"), round=0.3)
            pins12[n] = Vector(B(cu, cv, 9.6))
            p.term(f"P1_{n}", tuple(pins12[n]), kind="pin")
    for k, n in enumerate((10, 7, 4, 1)):
        p.text(f"p1_num_{n}", str(n), B(hu0 + 2.7 + k * 5.4, hv0 - 2.6, 0.02), 1.7, silk, extrude=0.01, font=kit.font("bold"))

    # ---------------------------------------------------------------- the 3 A fuse (mini blade) in its clips
    p.box("fuse_clip_a", *B(70.6, 6.6, 0), 4.8, 3.2, 6.0, mat("tin"), round=0.3)
    p.box("fuse_clip_b", *B(70.6, 17.0, 0), 4.8, 3.2, 6.0, mat("tin"), round=0.3)
    p.box("fuse_body", *B(70.2, 8.6, 5.0), 5.6, 9.8, 3.6, mat("wire_purple"), round=0.6)
    p.text("fuse_rating", "3", B(73.0, 13.5, 8.62), 2.6, mat("ink_white"), extrude=0.02, font=kit.font("bold"))
    p.term("F1A", B(73.0, 8.2, 6.0))
    p.term("F1B", B(73.0, 18.6, 6.0))
    p.text("fuse_lbl", "FUSE", B(73.0, 23.0, 0.02), 1.7, silk, extrude=0.01, font=kit.font("bold"))

    # ---------------------------------------------------------------- PCB spades (Faston 250 board tabs, standing up)
    spades = {}

    def spade(name, u, v, printed=None, width_along="u", label_at=None):
        flat = (0, 1, 0) if width_along == "u" else (1, 0, 0)
        p.box(f"spade_foot_{name}", *B(u - 3.6, v - 1.4, 0), 7.2, 2.8, 0.6, mat("tin"), round=0.2) if width_along == "u" else \
            p.box(f"spade_foot_{name}", *B(u - 1.4, v - 3.6, 0), 2.8, 7.2, 0.6, mat("tin"), round=0.2)
        tip = p.qc_tab(f"spade_{name}", Vector(B(u, v, 0.4)), (0, 0, 1), flat, length=8.0)
        bk.fillet(p, B, f"spade_fillet_{name}", u, v, 2.6)
        spades[name] = (tip, flat)
        p.term(name, tuple(tip))
        if printed:
            lu, lv = label_at or (u, v - 5.0)
            p.text(f"spade_lbl_{name}", printed, B(lu, lv, 0.02), 1.7, silk, extrude=0.01, font=kit.font("bold"))

    spade("PARK1", 86.8, 99.0, "PARK", "u", (86.8, 93.5))
    spade("PARK2", 96.9, 99.0, "PARK", "u", (96.9, 93.5))
    spade("HUM", 107.7, 99.0, "HUM", "u", (107.7, 93.5))
    for nm, vv in (("L1", 38.6), ("XFMR", 32.8), ("CONT", 27.6), ("HEAT", 22.3), ("EAC", 16.5), ("COOL", 8.7)):
        spade(nm, 145.1, vv + 1.5, nm, "v", (136.5, vv + 1.5))
    for k, vv in enumerate((67.5, 63.5, 59.1, 53.8)):
        spade(f"N{k + 1}", 144.3 + (k % 2) * 4.0, vv, None, "v")
    p.text("neutral_lbl", "NEUTRALS", B(152.4, 60.5, 0.02), 1.7, silk, rot_deg=-90, extrude=0.01, font=kit.font("bold"))
    spade("24VAC", 86.3, 15.0, "24 VAC", "u", (86.3, 20.6))
    spade("COM", 86.3, 7.0, "COM", "u", (93.6, 4.0))
    spade("FLAME", 99.6, 7.0, "FLAME", "u", (106.2, 4.0))

    # ---------------------------------------------------------------- 4-pin igniter / inducer header
    p.box("p2_shroud", *B(124.8, 89.3, 0), 21.7, 6.5, 8.4, mat("nylon_natural"), round=0.5)
    for k in range(4):
        cu = 127.6 + k * 5.4
        p.box(f"p2_cav_{k + 1}", *B(cu - 1.9, 90.6, 7.8), 3.8, 3.8, 0.7, mat("hole"), round=0.3)
        p.term(f"P2_{k + 1}", B(cu, 92.5, 8.4), kind="pin")
    p.text("p2_1", "1", B(127.6, 86.2, 0.02), 1.6, silk, extrude=0.01, font=kit.font("bold"))
    p.text("p2_4", "4", B(143.8, 86.2, 0.02), 1.6, silk, extrude=0.01, font=kit.font("bold"))

    # ---------------------------------------------------------------- lights, DIP switches, lockout jumper
    for nm, u, colour in (("E-COM", 77.9, "glass_led_green"), ("STATUS", 82.2, "glass_led_red"), ("FLAME", 86.5, "glass_led_amber")):
        led = mat(colour)
        p.cyl(f"led_{nm}", B(u, 42.0, 0), "w", 1.5, 3.2, led, segments=20)
        p.cyl(f"led_{nm}_dome", B(u, 42.0, 3.2), "w", 1.5, 1.4, led, segments=20, r2=0.6)
        p.text(f"led_lbl_{nm}", nm, B(u, 47.5, 0.02), 1.5, silk, rot_deg=90, extrude=0.01, font=kit.font("bold"), align="LEFT")
    for nm, v0, n in (("S1", 57.8, 4), ("S2", 71.7, 2)):
        p.box(f"dip_{nm}", *B(81.4, v0, 0), 5.4, 2.54 * n + 1.4, 3.4, mat("din_blue"), round=0.3)
        for k in range(n):
            p.box(f"dip_{nm}_lever_{k}", *B(82.4 + (0 if k % 2 else 1.8), v0 + 0.9 + k * 2.54, 3.4), 1.6, 1.3, 0.9, mat("abs_white"), round=0.2)
        p.text(f"dip_lbl_{nm}", nm, B(91.0, v0 + n * 1.27, 0.02), 1.6, silk, extrude=0.01, font=kit.font("bold"))
        p.text(f"dip_on_{nm}", "ON", B(84.1, v0 + 2.54 * n + 2.6, 0.02), 1.2, silk, extrude=0.01, font=kit.font("bold"))
    p.box("lockout_hdr", *B(74.6, 66.2, 0), 2.2, 4.8, 2.4, mat("abs_black"))
    p.box("lockout_shunt", *B(74.4, 66.0, 2.4), 2.6, 5.2, 4.0, mat("abs_black"), round=0.4)
    p.text("lockout_lbl", "LOCKOUT", B(72.0, 68.6, 0.02), 1.2, silk, rot_deg=90, extrude=0.01, font=kit.font("bold"))

    bk.soften_traces(p)
    # ---------------------------------------------------------------- landed wiring
    if wired:
        # thermostat cable (18/5, white jacket) from the left; the jacket stripped back 40 mm, the five conductors fanned
        # out to their screws, each stripped under its saddle
        J = Vector((-22.0, 74.0, 11.0))
        p.wire("tcable_jacket", [Vector((-120.0, 40.0, 14.0)), Vector((-70.0, 62.0, 13.0)), J], 5.7, "white")
        for nm, colour in (("Y", "yellow"), ("G", "green"), ("W", "white"), ("R", "red"), ("C", "blue")):
            s_ = screws[nm]
            bare = s_ + Vector((-1.5, 0, -1.6))
            p.cyl(f"tw_bare_{nm}", bare, (-1, 0, 0), 0.5, 7.0, mat("copper"), segments=10)
            start = bare + Vector((-7.0, 0, 0))
            k = "YGWRC".index(nm)
            j = J + Vector((0, (k - 2) * 1.1, 0))
            p.wire(f"tw_{nm}", [j, j + Vector((8, (k - 2) * 1.5, 0)), start + Vector((-10, 0, 1.5)), start], 1.0, colour)
        # the main harness's plug in its header, its wires leaving downward
        hc = Vector(B(hu0 + 10.85, hv0 + 6.8, 9.6))
        p.obox("p1_plug", hc + Vector((0, 0, 3.0)), (1, 0, 0), (0, 1, 0), (21.0, 12.8, 6.0), mat("nylon_natural"), round=0.6)
        p.obox("p1_latch", hc + Vector((0, -7.2, 3.5)), (1, 0, 0), (0, 1, 0), (5.0, 1.8, 4.0), mat("nylon_natural"), round=0.3)
        colours = {1: "orange", 2: "blue", 3: "red", 4: "purple", 5: "grey", 6: "orange", 7: "green", 8: "grey", 9: "orange", 10: "purple", 11: "red", 12: "white"}
        # the harness: out of the plug, gathered into a bundle under the board, a cable tie round it, on down to the burner
        bundle = Vector((hc.x, hc.y - 26.0, 16.0))
        used = [n for n in pins12 if n not in (4, 12)]
        for i, n in enumerate(used):
            pos = pins12[n]
            top = pos + Vector((0, 0, 6.0))
            ring = bundle + Vector(((i % 4 - 1.5) * 1.3, 0, (i // 4 - 1) * 1.3))
            p.wire(f"p1_w_{n}", [top, top + Vector((0, 0, 4)), top + Vector((0, -6, 7)), ring, ring + Vector((0, -30, 0)), ring + Vector((4, -70, -4))], 1.25, colours[n])
        p.cyl("p1_tie", bundle + Vector((0, -12.0, 0)), (0, 1, 0), 3.9, 2.4, mat("abs_black"), segments=20)
        p.obox("p1_tie_head", bundle + Vector((3.8, -11.0, 0)), (0, 1, 0), (0, 0, 1), (4.0, 3.0, 3.0), mat("abs_black"), round=0.4)
        # 4-pin plug
        pc = Vector(B(135.65, 92.5, 8.4))
        p.obox("p2_plug", pc + Vector((0, 0, 3.0)), (1, 0, 0), (0, 1, 0), (21.0, 6.2, 6.0), mat("nylon_natural"), round=0.6)
        for k, colour in enumerate(("black", "black", "white", "white")):
            top = Vector(B(127.6 + k * 5.4, 92.5, 14.4))
            p.wire(f"p2_w_{k}", [top, top + Vector((0, 0, 4)), top + Vector((0, 9, 8)), top + Vector((4 + k * 2, 40, 10))], 1.6, colour)
        # line side: female disconnects on L1, XFMR, HEAT, COOL and the neutrals
        for nm, colour, sleeve in (("L1", "black", "blue"), ("XFMR", "black", "red"), ("HEAT", "red", "blue"), ("COOL", "black", "blue"),
                                   ("N1", "white", "blue"), ("N2", "white", "red"), ("24VAC", "red", "red"), ("COM", "blue", "red")):
            tip, flat = spades[nm]
            out = Vector((0, 0, 1))
            side = 1 if tip.x > OX + 100 else -1
            end = tip + out * 10.2
            p.female_disconnect(f"fd_{nm}", tip, out, flat, colour=sleeve, wire_colour=colour, gauge=1.9 if sleeve == "red" else 2.3,
                                lead=[end + Vector((side * 6, 0, 6)), end + Vector((side * 24, -6, 10)), end + Vector((side * 60, -14, 8))])
    return p
