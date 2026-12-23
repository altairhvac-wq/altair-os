"""
Heat pump defrost control (time/temperature, solid state): the board in every heat pump's control box. Terminal names,
jumpers and behaviour from Goodman's PCBDM133 service pages [REFERENCES S5 p.8, p.21, p.58]: time-temperature defrost
with a 30 / 60 / 90 minute interval jumper and TEST pins, the compressor-delay jumper (shipped on DLY: the contactor
drops 30 s at defrost start and end), the low-pressure switch on R-PS1 / PS2 (ignored 5 min round a defrost), the
defrost thermostat on DFT / R-DFT (closes about 30 F, opens about 60 F), the outdoor fan's line-voltage contacts on
DF1 / DF2 (open in defrost), the reversing valve on O-RV / C-RV, and the thermostat side R Y W2 O C, CNT to the
contactor. The physical outline is not published (REFERENCES gap 1): this board is 6.4 x 3 in, the size retailers give,
with the low-voltage spades along its bottom edge and the fan relay and DF1 / DF2 isolated at its top right.

Terminals (meter spots): R Y W2 O C CNT O-RV C-RV R-PS1 PS2 DFT R-DFT DF1 DF2 (spade tips); TEST (the test pins).

  build(frame, pid, wired=False, interval=30) -> kit.Part      frame origin: the board's lower-left corner, back face
"""
import os
import sys
from mathutils import Vector

from . import kit, boardkit as bk
from .kit import mat

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import pcb  # noqa: E402

BW, BH = 163.0, 76.0
BZ = 8.0      # the board's face above the panel (on its standoffs)
LOW = ("R", "Y", "W2", "O", "C", "CNT", "O-RV", "C-RV", "R-PS1", "PS2", "DFT", "R-DFT")


def build(frame, pid="DFB", wired=False, collection=None, interval=30):
    p = kit.Part(pid, "defrost_control_tt", frame, collection)
    f = frame

    def B(u, v, w=0.0):
        return (u, v, BZ + w)

    # standoffs (snap-in nylon), one in each corner
    for (u, v) in ((4.5, 4.5), (BW - 4.5, 4.5), (4.5, BH - 4.5), (BW - 4.5, BH - 4.5)):
        p.cyl(f"standoff_{u:.0f}_{v:.0f}", (u, v, 0), "w", 3.2, BZ - 1.6, mat("nylon_natural"), segments=16)
        p.cyl(f"standoff_head_{u:.0f}_{v:.0f}", (u, v, BZ), "w", 2.6, 1.6, mat("nylon_natural"), segments=16, r2=1.8)
    board = pcb.Board(f"{pid}_brd", origin=tuple(f.P(0, 0, BZ)), normal=tuple(f.w), width=BW * kit.MM, height=BH * kit.MM, collection=p.coll, seed=19, up=tuple(f.v))
    board.traces(55)
    m = kit.MM
    board.ic(40 * m, 38 * m, pins=16, ref="U1", part="DEFROST TIMER", wide=6.4 * m, pitch=2.54 * m)
    board.ic(70 * m, 30 * m, pins=8, ref="U2", part="LM358")
    board.elcap(22 * m, 46 * m, 3.6 * m, 8 * m, ref="C1", rating="220uF 35V")
    board.block(20 * m, 30 * m, 8 * m, 6 * m, 4 * m, m="black", ref="BR1", marking="DB107")
    board.varistor(114 * m, 27 * m, ref="MOV1")
    board.crystal(80 * m, 24 * m, ref="Y1")
    board.label("DEFROST CONTROL", 52 * m, 68 * m, 3.0 * m)
    board.label("TIME / TEMPERATURE   24 VAC", 52 * m, 63.4 * m, 1.8 * m)
    silk = mat("ink_white")
    # the isolation slot between the line-voltage corner and the rest
    p.box("isolation_slot", *B(104.4, 38.0, -1.7), 0.9, 36.0, 1.8, mat("hole"), round=0.4)
    # ---------------------------------------------------------------- the fan relay (30 A) and DF1 / DF2
    p.box("relay_K1", *B(110.0, 38.0, 0), 29.0, 12.7, 15.7, mat("abs_black"), round=0.7)
    p.box("relay_K1_seam", *B(109.95, 37.95, 1.2), 29.1, 12.8, 0.25, mat("hole"))
    p.text("relay_K1_brand", "OMRON", B(124.5, 47.6, 15.72), 1.6, silk, extrude=0.01, font=kit.font("bold"))
    p.text("relay_K1_mark", "G8P-1C4P  24VDC", B(124.5, 44.4, 15.72), 1.2, silk, extrude=0.01, font=kit.font("narrow"))
    p.text("relay_K1_rate", "30A 250VAC", B(124.5, 41.6, 15.72), 1.2, silk, extrude=0.01, font=kit.font("narrow"))
    bk.outline(p, B, "relay_K1_silk", 109.2, 37.2, 30.6, 14.3)
    # the board's through-hole and chip parts
    for k, (u, v, code) in enumerate(((26.0, 60.0, (1, 0, 3)), (26.0, 55.5, (4, 7, 2)), (88.0, 40.0, (2, 2, 2)), (88.0, 35.0, (1, 0, 4)), (94.0, 62.0, (4, 7, 1)))):
        bk.resistor(p, B, f"R{k + 1}", u, v, 0.0, code, ref=f"R{k + 1}")
    for k, (u, v) in enumerate(((98.0, 31.0), (30.0, 40.0), (12.0, 40.0))):
        bk.diode(p, B, f"D{k + 1}", u, v, 0.0, ref=f"D{k + 1}")
    bk.to92(p, B, "Q1", 96.0, 52.0, ref="Q1")
    bk.to92(p, B, "Q2", 100.0, 52.0, ref="Q2")
    bk.film_cap(p, B, "C2", 14.0, 56.0, ref="C2")
    bk.scatter_smd(p, B, "smd_a", 30.0, 24.0, 36.0, 10.0, count=16, seed=4)
    bk.scatter_smd(p, B, "smd_b", 62.0, 38.0, 18.0, 6.0, count=8, seed=8)
    bk.test_point(p, B, "TP1", 94.0, 24.0, "DFT")
    bk.test_point(p, B, "TP2", 99.0, 24.0, "24V")
    bk.outline(p, B, "u1_silk", 39.0, 36.5, 23.0, 9.5)
    p.text("relay_K1_ref", "K1 FAN", B(124.5, 34.8, 0.02), 1.6, silk, extrude=0.01, font=kit.font("bold"))
    spades = {}

    def spade(name, u, v, label_v):
        p.box(f"spade_foot_{name}", *B(u - 3.6, v - 1.4, 0), 7.2, 2.8, 0.6, mat("tin"), round=0.2)
        tip = p.qc_tab(f"spade_{name}", Vector(B(u, v, 0.4)), (0, 0, 1), (0, 1, 0), length=8.0)
        bk.fillet(p, B, f"spade_fillet_{name}", u, v, 2.6)
        spades[name] = tip
        p.term(name, tuple(tip))
        p.text(f"spade_lbl_{name}", name, B(u, label_v, 0.02), 2.3, silk, extrude=0.01, font=kit.font("bold"))

    spade("DF1", 130.0, 64.0, 58.8)
    spade("DF2", 148.0, 64.0, 58.8)
    p.text("df_note", "240 VAC  OUTDOOR FAN", B(139.0, 70.6, 0.02), 1.4, silk, extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- the low-voltage spades along the bottom edge
    for k, name in enumerate(LOW):
        spade(name, 11.0 + k * 11.6, 7.0, 13.4)
    # group brackets in silk: THERMOSTAT, RV, PRESS SW, DEFROST SENSOR
    for txt, u0, u1 in (("THERMOSTAT", 11.0, 69.0), ("REV VALVE", 80.6, 92.2), ("LOW PRESS SW", 103.8, 115.4), ("DEFROST SENSOR", 127.0, 138.6)):
        p.box(f"grp_{txt}", *B(u0 - 3.0, 16.4, 0), u1 - u0 + 6.0, 0.35, 0.02, silk)
        p.text(f"grp_lbl_{txt}", txt, B((u0 + u1) / 2, 19.0, 0.02), 1.7, silk, extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- jumpers: interval 30/60/90/TEST, compressor delay
    hdr = mat("abs_black")
    p.box("int_header", *B(60.0, 50.0, 0), 4 * 2.54 + 1.0, 2 * 2.54 + 1.0, 2.5, hdr)
    for k, lab in enumerate(("30", "60", "90", "TEST")):
        for row in range(2):
            p.box(f"int_pin_{k}_{row}", *B(60.8 + k * 2.54, 50.8 + row * 2.54, 0), 0.64, 0.64, 8.5, mat("tin"))
        p.text(f"int_lbl_{lab}", lab, B(61.1 + k * 2.54, 57.6, 0.02), 1.2, silk, rot_deg=90, extrude=0.01, font=kit.font("bold"), align="LEFT")
    k = {30: 0, 60: 1, 90: 2}.get(interval, 0)
    p.box("int_shunt", *B(60.1 + k * 2.54, 50.1, 2.5), 2.3, 4.9, 6.0, mat("abs_black"), round=0.4)
    p.term("TEST", B(61.1 + 3 * 2.54, 52.1, 9.0), kind="pin")
    p.text("int_title", "DEFROST INTERVAL (MIN)", B(65.5, 46.4, 0.02), 1.25, silk, extrude=0.01, font=kit.font("bold"))
    p.box("dly_header", *B(84.0, 50.0, 0), 3 * 2.54 + 1.0, 2.54 + 1.0, 2.5, hdr)
    for k in range(3):
        p.box(f"dly_pin_{k}", *B(84.8 + k * 2.54, 50.8, 0), 0.64, 0.64, 8.5, mat("tin"))
    p.box("dly_shunt", *B(84.1, 50.1, 2.5), 4.9, 2.3, 6.0, mat("abs_black"), round=0.4)
    p.text("dly_lbl_a", "DLY", B(85.6, 55.2, 0.02), 1.3, silk, extrude=0.01, font=kit.font("bold"))
    p.text("dly_lbl_b", "NORM", B(90.6, 55.2, 0.02), 1.3, silk, extrude=0.01, font=kit.font("bold"))
    p.text("dly_title", "COMPRESSOR DELAY", B(88.0, 58.6, 0.02), 1.25, silk, extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- wiring
    bk.soften_traces(p)
    if wired:
        for name, colour, sleeve in (("R", "red", "red"), ("Y", "yellow", "red"), ("W2", "white", "red"), ("O", "orange", "red"), ("C", "blue", "red"),
                                     ("CNT", "yellow", "red"), ("DFT", "brown", "red"), ("R-DFT", "brown", "red"), ("DF1", "black", "blue"), ("DF2", "brown", "blue")):
            tip = spades[name]
            end = tip + Vector((0, 0, 10.2))
            down = name not in ("DF1", "DF2")
            lead = ([end + Vector((0, -6, 6)), end + Vector((0, -22, 9)), end + Vector((0, -60, 6))] if down
                    else [end + Vector((0, 6, 6)), end + Vector((4, 24, 9)), end + Vector((10, 60, 6))])
            p.female_disconnect(f"fd_{name}", tip, (0, 0, 1), (0, 1, 0), colour=sleeve, wire_colour=colour, gauge=1.8 if sleeve == "red" else 2.3, lead=lead)
    return p
