"""
The chiller's drive cabinet, right compartment, built to the Lab's parts standard (owner 2027-01-01: the chiller's
"graphics and boards and controls and everything" up to gold; "This is the one that I really want to get right").

The approved plant room's cabinet shell, backplate, feeder cables and door stay. Its stand-in insides are hidden and
rebuilt here: a molded-case main breaker, the drive's output studs with their current transformers, the line and
pre-charge contactors (the library's), three power modules on a finned heatsink with their gate driver boards and
laminated bus, the control board, the DC bus capacitors, the line reactor, the field terminal strip, the control
transformer and its fuse, the oil pump contactor with its overload, the cooling fan, ducts and wire markers.

Everything is drawn in cabinet millimetres: u = (x - 1.39 m), v = (z - 0.22 m), w = out of the backplate toward the
technician. Ratings printed on parts are illustrative (a 460 V drive for a 400 A feeder), no maker's names.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb  # noqa: E402
from parts import kit, contactor as CT, fuse_block as FB  # noqa: E402
from parts.kit import mat, font  # noqa: E402

X0, Y0, Z0 = 1.39, -1.13, 0.22

# The plant room's stand-in insides, replaced here. A trailing "_" or "__" in a prefix keeps it from catching others.
HIDE = (
    "chA_breaker", "chA_k_line", "chA_k_pre", "chA_bus_", "chA_duct_", "chA_ctrl_", "chA_gate_", "chA_igbt",
    "chA_hs_", "chA_dc_bus", "chA_rect", "chA_pwr_a", "chA_reactor_", "chA_cap_", "chA_din", "chA_tb", "chA_xfmr",
    "chA_fan.", "chA_fan_blade",
)
HIDE_EXACT = ("chA_fan",)

# Where the field terminals sit (cabinet u, mm) and their printed names. 25 mm apart so a probe can pick each one out.
STRIP = (("tbX2", "X2", "X2"), ("ocp", "OCP", "OCP"), ("odp", "ODP", "ODP"), ("otl", "OTL", "OTL"), ("oth", "OTH", "OTH"),
         ("oop", "OOP", "OOP"), ("oht", "OHT", "OHT"), (None, "", ""), ("v24", "24V", "V24"), ("inc", "COM", "INC"),
         ("in1", "IN1", "IN1"), ("in2", "IN2", "IN2"), (None, "", ""), ("lw1", "LW1", "LW1"), ("lw2", "LW2", "LW2"))
WIRE_OF = {"X2": "white", "OCP": "red", "ODP": "red", "OTL": "red", "OTH": "red", "OOP": "red", "OHT": "red",
           "24V": "blue", "COM": "white", "IN1": "blue", "IN2": "blue", "LW1": "yellow", "LW2": "yellow"}


def hide_standins():
    glass = bpy.data.materials.new("LAB_screen_off")
    glass.use_nodes = True
    b = glass.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.012, 0.016, 0.022, 1)
    b.inputs["Roughness"].default_value = 0.12
    for o in bpy.data.objects:
        if o.name.startswith(("chA_ucp_tile", "chA_ucp_trend", "chA_ucp_scr_head")):
            o.hide_render = True
            o.hide_viewport = True
        if o.name == "chA_ucp_scr":
            o.data.materials.clear()
            o.data.materials.append(glass)
        n = o.name
        if n in HIDE_EXACT or any(n.startswith(h) for h in HIDE):
            o.hide_render = True
            o.hide_viewport = True


def _slot_duct(p, name, u0, v0, du, dv, depth=56.0, vertical=False):
    """A slotted wiring duct with its snap cover: two comb walls and the cover standing proud of them."""
    grey = mat("din_grey")
    p.box(f"{name}_back", u0, v0, 0, du, dv, 2.0, grey, round=0.4)
    p.box(f"{name}_cover", u0 + 1.0, v0 + 1.0, depth - 3.0, du - 2.0, dv - 2.0, 4.0, grey, round=1.6)
    run = dv if vertical else du
    n = int(run // 13)
    for k in range(n):
        t = 4.0 + k * (run - 8.0) / n
        for s, side in enumerate((0.0, 1.0)):
            if vertical:
                p.box(f"{name}_f{s}_{k}", u0 + side * (du - 2.0), v0 + t, 0, 2.0, 8.0, depth - 3.0, grey, round=0.5)
            else:
                p.box(f"{name}_f{s}_{k}", u0 + t, v0 + side * (dv - 2.0), 0, 8.0, 2.0, depth - 3.0, grey, round=0.5)


def _cable(p, name, pts, dia=18.0, tape=None):
    """A heavy power cable in black insulation, a phase tape band near its end."""
    p.wire(name, pts, dia, "black")
    if tape:
        a, b = Vector(pts[-1]), Vector(pts[-2])
        d = (b - a).normalized()
        p.cyl(f"{name}_tape", a + d * 30.0, d, dia / 2 + 0.5, 14.0, mat(f"wire_{tape}"), segments=24)


def _lug(p, name, c, w0, dv_dir=1.0):
    """A compression lug's barrel and pad on a stud: c = the screw's spot (u, v), w0 = the pad's back."""
    u, v = c
    tin = mat("tin")
    p.box(f"{name}_pad", u - 11.0, v - 10.0, w0, 22.0, 20.0, 5.0, tin, round=1.5)
    p.cyl(f"{name}_barrel", (u, v + 9.0 * dv_dir, w0 + 3.0), (0, dv_dir, 0), 9.5, 22.0, tin, segments=24)


def _hex(p, name, u, v, w, r=7.0, h=5.0, m="zinc"):
    p.cyl(f"{name}_washer", (u, v, w), "w", r * 1.35, 1.2, mat(m), segments=28)
    p.cyl(f"{name}_nut", (u, v, w + 1.2), "w", r, h, mat(m), segments=6, chamfer=0.6)
    p.cyl(f"{name}_stud", (u, v, w + 1.2 + h), "w", r * 0.45, 3.0, mat("steel_dark"), segments=16)


def _label(p, name, u, v, w, lines, width, height, paper="label_white", size=4.2):
    p.box(f"{name}_paper", u - width / 2, v - height / 2, w, width, height, 0.5, mat(paper), round=0.2)
    step = height / (len(lines) + 1)
    for k, body in enumerate(lines):
        p.text(f"{name}_t{k}", body, (u, v + height / 2 - step * (k + 1), w + 0.55), size, mat("ink_black"), font=font("bold" if k == 0 else "narrow"))


# ------------------------------------------------------------------ the main breaker
def breaker(p, mark):
    """A 400 A molded-case breaker: line lugs on top under the feeder, load lugs below, the toggle, the trip unit."""
    black, dark, tin = mat("phenolic_black"), mat("abs_charcoal"), mat("tin")
    u0, u1, v0, v1, d = 40.0, 272.0, 1395.0, 1745.0, 96.0
    p.box("cb_base", u0 - 4, v0 + 30, 0, u1 - u0 + 8, v1 - v0 - 60, 30.0, dark, round=3.0)
    p.box("cb_body", u0, v0, 4.0, u1 - u0, v1 - v0, d - 4.0, black, round=7.0, segments=3)
    p.box("cb_cover", u0 + 6, v0 + 62, d - 2.0, u1 - u0 - 12, v1 - v0 - 124, 12.0, dark, round=4.0)
    mid = (u0 + u1) / 2
    for k, (u, ml, dl) in enumerate(zip((80.0, 155.0, 230.0), ("ml1", "ml2", "ml3"), ("dl1", "dl2", "dl3"))):
        # the terminal pockets: a dark recess at each end with the bus pad and its socket screw
        for end, v, pid, sgn in (("line", v1 - 28.0, ml, 1.0), ("load", v0 + 28.0, dl, -1.0)):
            p.box(f"cb_well_{end}{k}", u - 26, v - 24, d - 1.0, 52, 48, 1.2, mat("hole"), round=3.0)
            p.box(f"cb_pad_{end}{k}", u - 14, v - 16, d, 28, 32, 3.0, tin, round=1.5)
            _lug(p, f"cb_lug_{end}{k}", (u, v), d + 3.0, sgn)
            _hex(p, f"cb_bolt_{end}{k}", u, v, d + 8.0, r=8.5, h=5.0)
            mark(pid, p.f.P(u, v, d + 19.0))
        # the feeder lug above down into the line lug, and the load cable off into the duct
        p.wire(f"cb_feed_{k}", [(u, v1 + 2, d + 9.0), (u, v1 + 16, d + 4.0), (u, 1767.0, 88.0)], 17.0, "black")
        p.wire(f"cb_load_cable_{k}", [(u, v0 - 2, d + 9.0), (u, 1375.0, d - 4.0), (u + 4, 1350.0, 40.0)], 17.0, "black")
        # phase barriers standing between the poles
        if k < 2:
            for v, h in ((v1 - 56.0, 56.0), (v0, 56.0)):
                p.box(f"cb_barrier_{k}_{int(v)}", u + 35.5, v, d - 2.0, 4.0, h, 22.0, dark, round=1.5)
        p.text(f"cb_line_{k}", f"L{k + 1}", (u, v1 - 74.0, d + 10.4), 9.0, mat("ink_white"), font=font("bold"))
        p.text(f"cb_load_{k}", f"T{k + 1}", (u, v0 + 76.0, d + 10.4), 9.0, mat("ink_white"), font=font("bold"))
    # the operating handle in its escutcheon, thrown ON
    hv = (v0 + v1) / 2 + 22.0
    p.box("cb_escutcheon", mid - 34, hv - 44, d + 9.0, 68, 88, 5.0, black, round=4.0)
    p.box("cb_slot", mid - 13, hv - 34, d + 13.6, 26, 68, 0.6, mat("hole"), round=2.0)
    p.box("cb_handle_stem", mid - 11, hv - 2, d + 14.0, 22, 30, 24.0, mat("abs_black"), round=3.0)
    p.box("cb_handle_grip", mid - 22, hv + 8, d + 34.0, 44, 28, 14.0, mat("abs_black"), round=5.0)
    p.text("cb_on", "I  ON", (mid + 52, hv + 24, d + 10.6), 8.0, mat("ink_white"), font=font("bold"))
    p.text("cb_off", "O  OFF", (mid + 54, hv - 24, d + 10.6), 8.0, mat("ink_white"), font=font("bold"))
    # the electronic trip unit: its window, three dials, the status light
    tv = (v0 + v1) / 2 - 62.0
    p.box("cb_trip", mid - 72, tv - 30, d + 9.0, 144, 56, 5.0, mat("abs_grey"), round=2.5)
    for k, (lbl, ang) in enumerate((("Ir", 40.0), ("Isd", -20.0), ("Ii", 70.0))):
        u = mid - 44 + k * 38
        p.cyl(f"cb_dial_{k}", (u, tv - 6, d + 14.0), "w", 10.0, 3.0, mat("abs_white"), segments=28, chamfer=0.6)
        a = math.radians(ang)
        p.obox(f"cb_dial_slot_{k}", (u, tv - 6, d + 17.2), (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0), (15.0, 2.6, 0.6), mat("hole"))
        p.text(f"cb_dial_lbl_{k}", lbl, (u, tv + 14, d + 14.2), 5.2, mat("ink_black"), font=font("bold"))
    p.cyl("cb_ready", (mid + 60, tv + 2, d + 14.0), "w", 3.6, 2.0, mat("glass_led_green"), segments=16)
    p.cyl("cb_push", (mid + 60, tv - 16, d + 14.0), "w", 5.0, 3.0, mat("wirenut_orange"), segments=20, chamfer=0.6)
    p.text("cb_push_lbl", "TEST", (mid + 60, tv - 26, d + 14.2), 4.0, mat("ink_black"), font=font("bold"))
    _label(p, "cb_rating", mid - 73, hv + 8, d + 10.0, ("400 AF / 400 AT", "480 V  3~", "Icu 65 kA"), 62.0, 38.0, size=3.8)
    p.text("cb_name", "CB-1  MAIN", (mid, v1 - 86.0, d + 10.6), 9.5, mat("ink_white"), font=font("bold"))
    mark("lkFeeder", p.f.P(mid + 6, hv + 22, d + 52.0))


# ------------------------------------------------------------------ the output to the motor
def output(p, mark):
    """The drive's output studs on an insulating block, a donut current transformer on each lead above them."""
    red = mat("phenolic_brown")
    p.box("out_base", 430, 1545, 0, 262, 100, 24.0, mat("abs_charcoal"), round=4.0)
    p.box("out_plate", 436, 1551, 24.0, 250, 88, 6.0, mat("abs_white"), round=2.0)
    for k, (u, tape) in enumerate(zip((486.0, 561.0, 636.0), ("brown", "orange", "yellow"))):
        p.cyl(f"out_standoff_{k}", (u, 1592, 30.0), "w", 24.0, 30.0, red, segments=32, chamfer=2.0)
        p.box(f"out_bus_{k}", u - 13, 1555, 60.0, 26, 70, 6.0, mat("copper"), round=1.0)
        _lug(p, f"out_lug_{k}", (u, 1596.0), 66.0, 1.0)
        _hex(p, f"out_bolt_{k}", u, 1590.0, 71.0, r=8.0, h=5.0)
        mark(f"t{k + 1}", p.f.P(u, 1590.0, 82.0))
        # the motor lead up through its CT and back through the cabinet's rear gland plate
        _cable(p, f"out_lead_{k}", [(u, 1628, 70.0), (u, 1682, 80.0), (u, 1710, 80.0), (u, 1730, 48.0), (u, 1736, -4.0)], dia=19.0)
        p.cyl(f"out_tape_{k}", (u, 1628.0, 71.0), (0, 1, 0.18), 10.2, 13.0, mat(f"wire_{tape}"), segments=24)
        p.cyl(f"out_gland_{k}", (u, 1736.0, 3.0), "w", 15.0, 13.0, mat("abs_black"), segments=6, chamfer=1.0)
        # the current transformer the drive reads
        p.cyl(f"ct_ring_{k}", (u, 1646.0, 76.0), (0, 1, 0.1), 24.0, 24.0, mat("abs_black"), segments=40, chamfer=2.5)
        p.cyl(f"ct_eye_{k}", (u, 1645.6, 75.96), (0, 1, 0.1), 12.0, 24.8, mat("hole"), segments=24)
        p.wire(f"ct_lead_{k}", [(u + 20, 1656, 80.0), (u + 38, 1642, 60.0), (u + 42, 1600, 30.0), (u + 44, 1520, 20.0)], 2.6, "grey")
    p.box("out_gland_plate", 450, 1712, 0, 222, 52, 3.0, mat("zinc"), round=0.8)
    p.box("out_strip", 452, 1522, 0, 220, 20, 30.0, mat("abs_black"), round=1.5)
    for k, u in enumerate((486.0, 561.0, 636.0)):
        p.text(f"out_t_{k}", f"T{k + 1}", (u, 1532.0, 30.6), 11.0, mat("ink_white"), font=font("bold"))
    p.text("out_title", "TO COMPRESSOR MOTOR", (561.0, 1756.0, 3.6), 7.0, mat("ink_black"), font=font("bold"))
    mark("ampMotorA", p.f.P(486.0, 1696.0, 94.0))
    mark("ampMotorC", p.f.P(636.0, 1696.0, 94.0))


# ------------------------------------------------------------------ the contactors and the pre-charge
def contactors(p, coll):
    """The line contactor, and the small pre-charge contactor with its wire-wound resistors."""
    line_contactor(p)
    CT.build(kit.Frame(p.f.P(470.0, 1392.0, 0.0)), "KPRE", wired=False, collection=coll, poles=2, volts=460)
    for k, v in enumerate((1478.0, 1440.0, 1402.0)):
        p.cyl(f"pre_res_{k}", (548, v, 30.0), "u", 13.0, 116.0, mat("label_beige"), segments=28, chamfer=1.5)
        for j in range(14):
            p.cyl(f"pre_res_{k}_turn{j}", (556 + j * 7.2, v, 30.0), "u", 13.4, 2.2, mat("steel_dark"), segments=28)
        for s, u in ((-1, 540.0), (1, 664.0)):
            p.box(f"pre_foot_{k}_{s}", u, v - 12, 0, 8, 24, 36.0, mat("zinc"), round=1.0)
            p.screw(f"pre_screw_{k}_{s}", (u + 4, v, 36.0), r=3.0)
    p.text("pre_lbl", "R1-R3  PRE-CHARGE", (604, 1510.0, 1.0), 7.0, mat("ink_black"), font=font("bold"))
    p.text("kpre_lbl", "K2 PRE-CHG", (474.0, 1374.0, 1.0), 7.0, mat("ink_black"), font=font("bold"))


def line_contactor(p):
    """The 400 A line contactor: its frame, three arc chutes, line lugs above and load lugs below, the coil on its side."""
    black, dark, grey, tin = mat("phenolic_black"), mat("abs_charcoal"), mat("abs_grey"), mat("tin")
    u0, v0, w_, h_ = 290.0, 1448.0, 132.0, 226.0
    p.box("k1_plate", u0 - 4, v0 + 8, 0, w_ + 8, h_ - 16, 4.0, mat("zinc"), round=1.0)
    p.box("k1_base", u0, v0 + 24, 4.0, w_, h_ - 48, 70.0, black, round=5.0, segments=3)
    p.box("k1_front", u0 + 8, v0 + 52, 73.0, w_ - 16, h_ - 104, 40.0, dark, round=6.0, segments=3)
    for k, u in enumerate((u0 + 24.0, u0 + 66.0, u0 + 108.0)):
        # the arc chute over each pole, its vent slots
        p.box(f"k1_chute_{k}", u - 18, v0 + h_ - 84, 110.0, 36, 34, 20.0, grey, round=4.0)
        for j in range(4):
            p.box(f"k1_vent_{k}_{j}", u - 13, v0 + h_ - 78 + j * 7.0, 129.8, 26, 3.0, 0.6, mat("hole"), round=1.2)
        for end_, v in (("line", v0 + h_ - 22.0), ("load", v0 + 22.0)):
            p.box(f"k1_pad_{end_}{k}", u - 13, v - 16, 60.0, 26, 32, 4.0, tin, round=1.2)
            _hex(p, f"k1_bolt_{end_}{k}", u, v, 64.0, r=7.5, h=4.5)
        p.box(f"k1_barrier_{k}", u + 19.0, v0 + 2, 4.0, 4.0, 40, 82.0, black, round=1.5) if k < 2 else None
        p.box(f"k1_barrier_t{k}", u + 19.0, v0 + h_ - 42, 4.0, 4.0, 40, 82.0, black, round=1.5) if k < 2 else None
        tape = ("brown", "orange", "yellow")[k]
        p.wire(f"k1_up_{k}", [(u, v0 + h_ - 12, 70.0), (u, v0 + h_ + 22, 62.0), (u - 8, v0 + h_ + 46, 30.0), (u - 30, v0 + h_ + 56, -4.0)], 16.0, "black")
        p.wire(f"k1_down_{k}", [(u, v0 + 12, 70.0), (u, v0 - 24, 66.0), (u + 2, 1392.0, 48.0), (u + 4, 1360.0, 30.0)], 16.0, "black")
        p.cyl(f"k1_tape_{k}", (u, v0 - 4, 69.0), (0, -1, -0.1), 8.6, 13.0, mat(f"wire_{tape}"), segments=24)
    # the coil's terminals on the side, the position window, the label
    for k, v in enumerate((v0 + 100.0, v0 + 124.0)):
        p.box(f"k1_coil_term_{k}", u0 + w_ - 2, v - 8, 40.0, 12, 16, 10.0, tin, round=1.0)
        p.screw(f"k1_coil_screw_{k}", (u0 + w_ + 4, v, 50.0), r=3.6)
        p.wire(f"k1_coil_wire_{k}", [(u0 + w_ + 6, v, 48.0), (u0 + w_ + 16, v - 10, 36.0), (u0 + w_ + 10, v - 90 - k * 10, 10.0)], 2.4, "red")
    p.box("k1_window", u0 + w_ / 2 - 12, v0 + 118, 112.6, 24, 16, 1.0, mat("hole"), round=2.0)
    p.box("k1_flag", u0 + w_ / 2 - 8, v0 + 121, 113.4, 16, 10, 0.6, mat("wirenut_orange"), round=1.0)
    _label(p, "k1_label", u0 + w_ / 2, v0 + 88, 113.0, ("K1  LINE CONTACTOR", "AC-1 420 A   600 V", "Coil 120 V 50/60 Hz"), 96.0, 40.0, size=4.6)


# ------------------------------------------------------------------ the power stack
def _gate_board(p, coll, k, u, v):
    o = p.f.P(u, v, 132.0)
    b = pcb.Board(f"gate{k}", origin=o, normal=(0, -1, 0), width=0.098, height=0.070, collection=coll, seed=11 + k)
    b.traces(34)
    b.screws(0.005)
    b.transformer(0.010, 0.040, w=0.022, d=0.018, h=0.016, ref=f"T{k + 1}")
    b.elcap(0.046, 0.052, 0.0058, 0.014, ref="C1", rating="100uF 35V")
    b.elcap(0.060, 0.052, 0.0058, 0.014, ref="C2", rating="100uF 35V")
    b.ic(0.044, 0.030, pins=8, ref="U1", part="GD-HS")
    b.ic(0.068, 0.030, pins=8, ref="U2", part="GD-LS")
    b.smd_field(0.040, 0.008, 0.048, 0.016, count=30)
    b.connector(0.071, 0.056, 5, ref="CN1", wires=["yellow", "blue", "white", "black", "red"], wire_dir=(0, 1), wire_len=0.02)
    b.led(0.084, 0.044, color="led_green", ref="RDY")
    b.label(f"GATE DRIVE {'UVW'[k]}", 0.030, 0.006, 0.0036)


def power_stack(p, coll):
    """Three IGBT modules bolted to a finned heatsink, each with its gate driver board; the laminated bus under them."""
    alu, black, tin, cu = mat("aluminium"), mat("phenolic_black"), mat("tin"), mat("copper")
    p.box("hs_base", 22, 1065, 0, 430, 272, 34.0, alu, round=1.5)
    for k in range(34):
        p.box(f"hs_fin_{k}", 28 + k * 12.5, 1040, 2.0, 4.5, 322, 24.0, alu, round=0.6)
    for k, (u, phase) in enumerate(zip((40.0, 177.0, 314.0), "UVW")):
        p.box(f"igbt_base_{k}", u - 4, 1078, 34.0, 132, 250, 4.0, mat("zinc"), round=1.0)
        p.box(f"igbt_{k}", u, 1082, 38.0, 124, 242, 38.0, black, round=4.0, segments=3)
        p.box(f"igbt_top_{k}", u + 8, 1092, 75.0, 108, 222, 5.0, mat("abs_charcoal"), round=2.0)
        for j, v in enumerate((1108.0, 1152.0)):
            p.box(f"igbt_term_{k}_{j}", u + 38, v - 17, 80.0, 48, 34, 4.0, tin, round=1.5)
            _hex(p, f"igbt_bolt_{k}_{j}", u + 62, v, 84.0, r=7.0, h=4.5)
            p.text(f"igbt_pm_{k}_{j}", ("DC+", "DC-")[j], (u + 22, v, 80.6), 6.5, mat("ink_white"), font=font("bold"))
        for (du, dv) in ((12, 10), (112, 10), (12, 222), (112, 222)):
            p.cyl(f"igbt_mount_{k}_{du}_{dv}", (u + du, 1082 + dv, 80.0), "w", 6.0, 3.0, mat("zinc"), segments=20, chamfer=0.8)
        # the gate board stands over the top half on spacers
        for (du, dv) in ((18.0, 190.0), (106.0, 190.0), (18.0, 252.0), (106.0, 252.0)):
            p.cyl(f"gb_spacer_{k}_{int(du)}_{int(dv)}", (u + du, 1078 + dv - 8, 80.0), "w", 3.6, 50.0, mat("brass"), segments=6)
        _gate_board(p, coll, k, u + 13.0, 1254.0)
        _label(p, f"igbt_lbl_{k}", u + 60, 1180.0, 80.5, (f"IGBT MODULE {phase}", "1200 V  450 A"), 92.0, 26.0, paper="label_silver", size=5.0)
        # the module's AC output bar, up and away to the output studs
        p.box(f"ac_bar_{k}", u + 78, 1196, 80.0, 18, 36, 5.0, cu, round=0.8)
        _hex(p, f"ac_bolt_{k}", u + 87, 1208.0, 85.0, r=5.5, h=3.5)
        p.wire(f"ac_lead_{k}", [(u + 87, 1220, 90.0), (u + 92, 1262, 106.0), (u + 96, 1326, 92.0), (u + 98, 1356, 40.0)], 11.0, "black")
        p.wire(f"ac_out_{k}", [(430 + k * 4, 1356, 30.0), (476 + k * 30, 1400, 24.0), (486 + k * 75, 1500, 30.0), (486 + k * 75, 1566, 60.0)], 11.0, "black")
    # the laminated DC bus: two plates with their film between, feeding every module and dropping to the capacitors
    p.box("bus_neg", 40, 1138, 90.0, 405, 30, 3.0, cu, round=0.6)
    p.box("bus_film", 36, 1116, 93.4, 413, 56, 1.0, mat("label_yellow"), round=0.4)
    p.box("bus_pos", 40, 1094, 95.0, 405, 30, 3.0, cu, round=0.6)
    for k, u in enumerate((60.0, 245.0, 430.0)):
        _hex(p, f"bus_bolt_p{k}", u, 1109.0, 98.0, r=5.0, h=3.5)
        _hex(p, f"bus_bolt_n{k}", u + 12, 1153.0, 93.0, r=5.0, h=3.5)
    p.text("bus_plus", "+", (28, 1109.0, 98.5), 16.0, mat("ink_red"), font=font("bold"))
    p.text("bus_minus", "-", (28, 1153.0, 98.5), 18.0, mat("ink_black"), font=font("bold"))
    for k, (u, colour) in enumerate(((392.0, "red"), (418.0, "black"))):
        p.wire(f"bus_drop_{k}", [(u, 1098 + k * 55, 100.0), (u + 6, 1050, 120.0), (u - 20 - k * 12, 1000, 150.0), (270 - k * 20, 975, 158.0)], 12.0, colour)


def control_board(p, coll):
    """The drive and chiller control board: the processor, its relays, its plugs and harnesses, status lights."""
    p.box("ctl_plate", 478, 850, 0, 196, 500, 4.0, mat("zinc"), round=1.0)
    for (u, v) in ((490, 866), (662, 866), (490, 1334), (662, 1334)):
        p.cyl(f"ctl_standoff_{u}_{v}", (u, v, 4.0), "w", 5.0, 14.0, mat("brass"), segments=6)
    b = pcb.Board("ctl", origin=p.f.P(484.0, 858.0, 20.0), normal=(0, -1, 0), width=0.184, height=0.484, collection=coll, seed=5)
    b.traces(150)
    b.screws(0.007)
    b.label("CH-1  DRIVE CONTROL", 0.092, 0.468, 0.0085)
    b.qfp(0.070, 0.300, size=0.040, pins_side=24, ref="U1", part="DSP 32")
    b.crystal(0.125, 0.318, ref="X1")
    for k, v in enumerate((0.262, 0.232)):
        b.ic(0.030 + k * 0.004, v, pins=16, ref=f"U{2 + k}", part="ADC16" if not k else "CAN-TX")
        b.ic(0.100, v, pins=14, ref=f"U{4 + k}", part="OPA4277")
    b.smd_field(0.014, 0.355, 0.156, 0.028, count=70)
    b.smd_field(0.014, 0.196, 0.156, 0.024, count=55)
    for k in range(4):
        b.relay(0.014 + k * 0.040, 0.132, w=0.030, d=0.022, h=0.022, ref=f"K{k + 1}")
        b.led(0.029 + k * 0.040, 0.166, color="led_amber" if k % 2 else "led_green", ref=f"LED{k + 1}")
    for k in range(3):
        b.elcap(0.028 + k * 0.026, 0.100, 0.0095, 0.024, ref=f"C{10 + k}", rating="470uF 35V")
    b.transformer(0.112, 0.086, w=0.046, d=0.036, h=0.034, ref="T1")
    b.led(0.160, 0.444, color="led_green", ref="RUN")
    b.led(0.144, 0.444, color="led_red", ref="FLT")
    b.connector(0.016, 0.420, 8, ref="J1 GATE", wires=["yellow", "blue", "white", "black"], wire_dir=(0, 1), wire_len=0.03, pitch=0.005)
    b.connector(0.080, 0.420, 6, ref="J2 CT", wires=["gray", "black"], wire_dir=(0, 1), wire_len=0.03, pitch=0.005)
    b.screw_terminal(0.014, 0.040, 10, ref="TB1  OUTPUTS", labels=["OCP", "ODP", "OTL", "OTH", "OOP", "OHT", "24V", "COM", "IN1", "IN2"], pitch=0.0105)
    b.screw_terminal(0.128, 0.040, 4, ref="TB2", labels=["LW1", "LW2", "+5", "S"], pitch=0.0105)
    for k, colour in enumerate(("red", "red", "red", "red", "red", "red", "blue", "white", "blue", "blue")):
        u = 484.0 + 14.0 + 10.5 * (k + 0.5)
        p.wire(f"ctl_out_{k}", [(u, 902.0, 32.0), (u + 1, 876.0, 38.0), (u, 830.0 - k * 1.5, 34.0), (u, 740.0, 26.0), (u - 2, 668.0, 28.0)], 2.2, colour)


# ------------------------------------------------------------------ the DC bus capacitors and the line reactor
def capacitors(p):
    """Six screw-terminal capacitors standing out of the panel in two rows, the bus strapped across their faces."""
    sleeve, alu, black, cu = mat("din_blue"), mat("can_aluminium"), mat("phenolic_black"), mat("copper")
    p.box("cap_plate", 24, 712, 0, 268, 300, 3.0, mat("zinc"), round=1.0)
    for j, v in enumerate((933.0, 791.0)):
        for i, u in enumerate((70.0, 158.0, 246.0)):
            n = f"cap_{j}{i}"
            p.cyl(f"{n}_clamp", (u, v, 3.0), "w", 43.0, 20.0, mat("zinc"), segments=48)
            p.cyl(f"{n}_sleeve", (u, v, 3.0), "w", 40.0, 118.0, sleeve, segments=56, chamfer=2.5)
            p.cyl(f"{n}_rim", (u, v, 119.0), "w", 38.5, 4.0, alu, segments=56, chamfer=1.0)
            p.cyl(f"{n}_deck", (u, v, 122.0), "w", 33.0, 2.0, black, segments=48)
            p.cyl(f"{n}_vent", (u, v - 20, 124.0), "w", 6.0, 1.5, mat("abs_grey"), segments=20)
            for s, du in enumerate((-15.0, 15.0)):
                p.cyl(f"{n}_post_{s}", (u + du, v + 4, 124.0), "w", 8.0, 7.0, alu, segments=24, chamfer=0.8)
            p.text(f"{n}_pol", "+", (u - 15, v + 22, 124.6), 10.0, mat("ink_red"), font=font("bold"))
            p.text(f"{n}_val", "6800 uF 450 V", (u, v - 8, 124.6), 5.2, mat("ink_white"), font=font("narrow_bold"))
            p.text(f"{n}_temp", "105 C", (u, v + 24, 124.6), 4.2, mat("ink_white"), font=font("narrow"))
        # the straps bolted across each row's posts
        for s, du in enumerate((-15.0, 15.0)):
            p.box(f"cap_strap_{j}_{s}", 70 + du - 8, v - 3 + (0 if s else 1), 131.0 + s * 3.4, 192.0, 14.0, 3.0, cu, round=0.6)
        for i, u in enumerate((70.0, 158.0, 246.0)):
            for s, du in enumerate((-15.0, 15.0)):
                p.screw(f"cap_screw_{j}{i}{s}", (u + du, v + 4, 134.0 + s * 3.4), r=6.0, head="pan", drive="combo")
    # the balancing resistor across the bank
    p.cyl("cap_bleed", (292, 760, 30.0), "v", 9.0, 190.0, mat("label_beige"), segments=24, chamfer=1.5)
    for v in (760.0, 950.0):
        p.box(f"cap_bleed_foot_{int(v)}", 282, v - 5, 0, 20, 10, 34.0, mat("zinc"), round=1.0)
    _label(p, "cap_warn", 158.0, 688.0, 2.0, ("DANGER  STORED VOLTAGE", "Wait 15 minutes. Verify 0 V."), 176.0, 34.0, paper="label_yellow", size=7.0)


def reactor(p):
    """The three-phase line reactor: a laminated iron core, three copper windings, its terminals on top."""
    iron, copper, paper = mat("silicon_steel"), mat("enamel_copper"), mat("paper_kraft")
    p.box("rx_foot_l", 300, 700, 0, 18, 300, 40.0, mat("steel_painted_black"), round=2.0)
    p.box("rx_foot_r", 450, 700, 0, 18, 300, 40.0, mat("steel_painted_black"), round=2.0)
    for v in (712.0, 948.0):
        for k in range(9):
            p.box(f"rx_yoke_{int(v)}_{k}", 306, v, 8.0 + k * 11.0, 156, 40, 9.6, iron, round=0.5)
    for k, u in enumerate((332.0, 384.0, 436.0)):
        p.box(f"rx_leg_{k}", u - 16, 750, 20.0, 32, 200, 70.0, iron, round=1.0)
        p.cyl(f"rx_former_{k}", (u, 752, 56.0), "v", 25.5, 196.0, paper, segments=40)
        for j in range(44):
            p.cyl(f"rx_turn_{k}_{j}", (u, 760 + j * 4.1, 56.0), "v", 27.5 - (0.5 if j % 2 else 0.0), 3.7, copper, segments=40, chamfer=1.4)
        p.box(f"rx_term_{k}", u - 11, 990, 70.0, 22, 24, 5.0, mat("tin"), round=1.0)
        _hex(p, f"rx_bolt_{k}", u, 1002.0, 75.0, r=6.0, h=4.0)
        p.wire(f"rx_tie_{k}", [(u, 948, 78.0), (u, 972, 90.0), (u, 992, 74.0)], 8.0, "black")
        _cable(p, f"rx_in_{k}", [(u, 1004, 80.0), (u + 4, 1035, 104.0), (466 - k * 2, 1042, 60.0), (468 - k * 4, 1200, 18.0), (360 + k * 12, 1370, 30.0), (352 + k * 20, 1392, 48.0)], dia=11.0)
    p.box("rx_plate", 340, 716, 107.0, 88, 30, 1.0, mat("label_silver"), round=0.3)
    p.text("rx_name", "L1  LINE REACTOR", (384, 737.0, 108.2), 5.6, mat("ink_black"), font=font("bold"))
    p.text("rx_rating", "400 A  3%  480 V", (384, 725.0, 108.2), 4.6, mat("ink_black"), font=font("narrow"))


# ------------------------------------------------------------------ the field terminal strip
def field_strip(p, mark):
    """Screw terminals on their rail, each one wired: the field wire leaves downward with its marker."""
    zinc, grey, tin = mat("zinc"), mat("din_grey"), mat("tin")
    v = 300.0
    p.box("rail", 12, v - 17, 0, 700, 34, 1.5, zinc, round=0.3)
    p.box("rail_up", 12, v + 16, 0, 700, 1.5, 8.0, zinc)
    p.box("rail_dn", 12, v - 17.5, 0, 700, 1.5, 8.0, zinc)
    start, pitch = 140.0, 25.0
    n = len(STRIP)
    for k in range(-4, n * 2 + 3):
        u = start + k * pitch / 2
        named = k % 2 == 0 and 0 <= k // 2 < n and STRIP[k // 2][0]
        body = grey if named else (mat("din_blue") if k in (-4, -3) else mat("din_green_yellow") if k >= n * 2 + 1 else grey)
        p.box(f"tb_base_{k}", u - 5.9, v - 40, 8.0, 11.8, 80, 30.0, body, round=0.8)
        for sv in (-1, 1):
            p.box(f"tb_tower_{k}_{sv}", u - 5.9, v + sv * 24 - 9, 37.0, 11.8, 18, 10.0, body, round=0.8)
            p.box(f"tb_well_{k}_{sv}", u - 4.0, v + sv * 24 - 5, 46.6, 8.0, 10, 0.6, mat("hole"), round=1.2)
            p.screw(f"tb_screw_{k}_{sv}", (u, v + sv * 24, 47.2), r=3.6, head="pan", drive="combo")
        p.box(f"tb_ridge_{k}", u - 5.9, v - 12, 38.0, 11.8, 24, 7.0, body, round=0.8)
    for k, (pid, lbl, _node) in enumerate(STRIP):
        u = start + k * pitch
        if not pid:
            continue
        colour = WIRE_OF.get(lbl, "red")
        # the marker on the ridge, and the field wire out of the bottom with its ferrule and wire number
        p.box(f"tb_marker_{pid}", u - 5.6, v - 10, 45.0, 11.2, 20, 1.2, mat("abs_white"), round=0.4)
        p.text(f"tb_name_{pid}", lbl, (u, v, 46.35), 5.4, mat("ink_black"), rot_deg=90, font=font("bold"))
        p.ferrule(f"tb_fer_{pid}", (u, v - 42, 24.0), "-v", 3.0, colour="grey")
        p.sleeve(f"tb_num_{pid}", (u, v - 50, 24.0), "-v", 3.2, str(101 + k))
        p.wire(f"tb_field_{pid}", [(u, v - 52, 24.0), (u, v - 66, 26.0), (u, v - 80, 24.0)], 3.0, colour)
        p.wire(f"tb_panel_{pid}", [(u, v + 40, 24.0), (u, v + 66, 30.0), (u + 2, v + 96, 26.0), (u + 2, v + 140, 18.0)], 3.0, colour)
        mark(pid, p.f.P(u, v - 24, 53.0))
    for s, u in enumerate((start - 66.0, start + n * pitch + 30.0)):
        p.box(f"tb_stop_{s}", u, v - 26, 8.0, 12, 52, 34.0, mat("abs_grey"), round=1.5)
        p.screw(f"tb_stop_screw_{s}", (u + 6, v + 12, 42.0), r=3.2)
    p.box("tb_tag", 18, v - 16, 30.0, 54, 32, 2.0, mat("abs_white"), round=1.0)
    p.text("tb_tag_t", "X1", (45, v, 32.4), 15.0, mat("ink_black"), font=font("bold"))


# ------------------------------------------------------------------ the control power: transformer, fuse, oil pump
def control_transformer(p, mark):
    """A 480 to 120 V control power transformer: the laminated core, the winding, its terminal board, the fuse."""
    iron, paper, black = mat("silicon_steel"), mat("paper_kraft"), mat("phenolic_black")
    p.box("cpt_foot", 30, 40, 0, 172, 14, 130.0, mat("steel_painted_black"), round=1.5)
    for k in range(14):
        z = 14.0 + k * 7.0
        p.box(f"cpt_lam_l_{k}", 36, 54, z, 30, 136, 6.4, iron, round=0.4)
        p.box(f"cpt_lam_r_{k}", 166, 54, z, 30, 136, 6.4, iron, round=0.4)
        p.box(f"cpt_lam_t_{k}", 66, 170, z, 100, 20, 6.4, iron, round=0.4)
        p.box(f"cpt_lam_b_{k}", 66, 54, z, 100, 20, 6.4, iron, round=0.4)
    p.box("cpt_coil", 62, 66, 20.0, 108, 112, 100.0, paper, round=14.0, segments=4)
    p.box("cpt_wrap", 60, 96, 20.0, 112, 52, 101.5, mat("label_yellow"), round=14.0, segments=4)
    p.box("cpt_board", 40, 168, 110.0, 152, 44, 22.0, black, round=2.5)
    for k, (pid, lbl) in enumerate((("h1", "H1"), ("h2", "H2"), ("x1", "X1"), ("x2", "X2"))):
        u = 60.0 + k * 37.0
        p.box(f"cpt_pad_{pid}", u - 11, 176, 132.0, 22, 30, 2.0, mat("tin"), round=0.8)
        p.screw(f"cpt_screw_{pid}", (u, 192.0, 134.0), r=7.0, head="pan", drive="combo")
        if k < 3:
            p.box(f"cpt_rib_{k}", u + 17.0, 170, 130.0, 3, 42, 12.0, black, round=1.0)
        p.text(f"cpt_lbl_{pid}", lbl, (u, 173.0, 134.4), 9.0, mat("ink_white"), font=font("bold"))
        mark(pid, p.f.P(u, 192.0, 143.0))
    for k, (u, colour) in enumerate(((60.0, "brown"), (97.0, "orange"), (134.0, "red"), (171.0, "white"))):
        p.wire(f"cpt_wire_{k}", [(u, 200, 136.0), (u + 2, 224, 122.0), (u + 10, 240, 60.0), (u + 14, 232, 10.0)], 3.4, colour)
    _label(p, "cpt_plate", 116.0, 122.0, 122.0, ("T1  CONTROL POWER", "480 V  /  120 V   1 kVA"), 100.0, 32.0, paper="label_silver", size=6.0)
    # the secondary fuse in its finger-safe holder
    p.box("f1_base", 208, 60, 0, 30, 130, 40.0, mat("abs_grey"), round=2.0)
    p.box("f1_body", 210, 88, 40.0, 26, 74, 30.0, mat("abs_charcoal"), round=3.0)
    p.box("f1_window", 214, 104, 69.6, 18, 42, 1.0, mat("label_beige"), round=2.0)
    p.cyl("f1_cart", (223, 108, 70.0), "v", 5.6, 34.0, mat("label_white"), segments=24)
    for v in (106.0, 138.0):
        p.cyl(f"f1_cap_{int(v)}", (223, v, 70.0), "v", 5.9, 7.0, mat("brass"), segments=24)
    for pid, v in (("f1a", 176.0), ("f1b", 74.0)):
        p.box(f"f1_term_{pid}", 213, v - 12, 40.0, 20, 24, 8.0, mat("tin"), round=1.0)
        p.screw(f"f1_screw_{pid}", (223, v, 48.0), r=6.0, head="pan", drive="combo")
        mark(pid, p.f.P(223.0, v, 57.0))
    p.text("f1_lbl", "FU1  2 A", (223, 92.0, 70.8), 6.0, mat("ink_black"), font=font("bold"))
    p.wire("f1_feed", [(134, 206, 136.0), (170, 226, 110.0), (215, 214, 60.0), (223, 188, 46.0)], 3.0, "red")
    mark("lkCtrlFuse", p.f.P(223.0, 126.0, 80.0))


def oil_contactor(p, coll, mark):
    """The oil pump's contactor with its thermal overload under it; the load leads to the pump on the overload's T."""
    CT.build(kit.Frame(p.f.P(590.0, 120.0, 0.0)), "KOIL", wired=False, collection=coll, poles=3, volts=460)
    p.box("ol_body", 554, 58, 0, 74, 60, 62.0, mat("phenolic_black"), round=4.0)
    p.box("ol_face", 558, 74, 61.0, 66, 40, 3.0, mat("abs_charcoal"), round=1.5)
    p.cyl("ol_dial", (573, 96, 64.0), "w", 11.0, 4.0, mat("abs_white"), segments=28, chamfer=0.8)
    p.obox("ol_dial_slot", (573, 96, 68.2), (0.8, 0.6, 0), (-0.6, 0.8, 0), (16.0, 2.6, 0.6), mat("hole"))
    p.cyl("ol_reset", (610, 96, 64.0), "w", 8.0, 8.0, mat("din_blue"), segments=24, chamfer=1.2)
    p.text("ol_reset_t", "RESET", (610, 82.0, 64.6), 5.0, mat("ink_white"), font=font("bold"))
    p.text("ol_fla", "2.6 A", (573, 80.0, 64.6), 5.0, mat("ink_white"), font=font("bold"))
    for k, colour in enumerate(("brown", "orange", "yellow")):
        u = 568.0 + k * 23.0
        p.box(f"ol_term_{k}", u - 9, 40, 30.0, 18, 22, 8.0, mat("tin"), round=1.0)
        p.screw(f"ol_screw_{k}", (u, 50.0, 38.0), r=5.5, head="pan", drive="combo")
        p.text(f"ol_t_{k}", f"T{k + 1}", (u, 66.0, 64.6), 6.5, mat("ink_white"), font=font("bold"))
        p.wire(f"ol_lead_{k}", [(u, 38, 40.0), (u - 2, 16, 48.0), (u - 26, 4, 30.0), (u - 70, 0, 14.0)], 4.0, colour)
        mark(f"ok{k + 1}", p.f.P(u, 50.0, 47.0))
    p.text("koil_lbl", "M1  OIL PUMP", (591.0, 24.0, 1.0), 8.0, mat("ink_black"), font=font("bold"))


def ground_bar(p, mark):
    p.box("gnd", 252, 70, 0, 110, 16, 14.0, mat("copper"), round=1.0)
    for k in range(5):
        u = 264.0 + k * 21.0
        p.screw(f"gnd_screw_{k}", (u, 78.0, 14.0), r=5.0, head="pan", drive="combo", material="brass")
        if k < 4:
            p.wire(f"gnd_wire_{k}", [(u, 72, 10.0), (u - 4, 48, 16.0), (u - 20, 30, 8.0)], 4.0, "green")
    p.text("gnd_lbl", "GND", (307.0, 100.0, 1.0), 11.0, mat("ink_black"), font=font("bold"))
    mark("ground", p.f.P(348.0, 78.0, 22.0))


def cooling_fan(p):
    """The cabinet's axial fan with its wire guard."""
    u, v = 450.0, 130.0
    p.box("fan_frame", u - 76, v - 76, 0, 152, 152, 40.0, mat("abs_black"), round=10.0, segments=3)
    p.cyl("fan_well", (u, v, 38.0), "w", 70.0, 2.6, mat("hole"), segments=56)
    for k in range(7):
        a = k * 2 * math.pi / 7
        p.obox(f"fan_blade_{k}", (u + math.cos(a) * 40, v + math.sin(a) * 40, 42.0), (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0.45), (50.0, 24.0, 1.6), mat("abs_charcoal"), round=0.6)
    p.cyl("fan_hub", (u, v, 40.0), "w", 24.0, 10.0, mat("abs_charcoal"), segments=36, chamfer=2.0)
    for j, r in enumerate((20.0, 34.0, 48.0, 62.0)):
        pts = [(u + math.cos(t * math.pi / 12) * r, v + math.sin(t * math.pi / 12) * r, 54.0) for t in range(25)]
        p.wire(f"fan_ring_{j}", pts, 2.4, "grey", material=mat("zinc"))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        p.wire(f"fan_spoke_{k}", [(u + math.cos(a) * 14, v + math.sin(a) * 14, 53.0), (u + math.cos(a) * 94, v + math.sin(a) * 94, 44.0)], 2.8, "grey", material=mat("zinc"))
        p.screw(f"fan_screw_{k}", (u + math.cos(a) * 92, v + math.sin(a) * 92, 40.0), r=4.0)


def middle_rail(p, coll):
    """The control gear on its own rail between the capacitor bank and the field strip."""
    zinc, black, grey, alu = mat("zinc"), mat("abs_black"), mat("abs_grey"), mat("aluminium")
    v = 557.0
    p.box("mr_rail", 20, v - 17, 0, 650, 34, 1.5, zinc, round=0.3)
    for s_ in (v + 16, v - 17.5):
        p.box(f"mr_lip_{int(s_)}", 20, s_, 0, 650, 1.5, 8.0, zinc)
    # the 24 V power supply: a vented case, terminals top and bottom, its DC OK light
    p.box("ps_case", 44, 494, 8.0, 104, 126, 96.0, alu, round=2.5)
    for k in range(9):
        p.box(f"ps_vent_{k}", 52 + k * 10.6, 590, 103.6, 5.0, 22, 0.6, mat("hole"), round=2.0)
    p.box("ps_face", 50, 520, 104.0, 92, 66, 1.5, mat("abs_charcoal"), round=2.0)
    p.text("ps_name", "PS1  24 V DC", (96, 572.0, 105.8), 8.0, mat("ink_white"), font=font("bold"))
    p.text("ps_rating", "IN 120 V   OUT 24 V 10 A", (96, 558.0, 105.8), 4.4, mat("ink_white"), font=font("narrow"))
    p.cyl("ps_led", (64, 536.0, 105.0), "w", 3.2, 2.0, mat("glass_led_green"), segments=16)
    p.text("ps_ok", "DC OK", (82, 536.0, 105.8), 4.6, mat("ink_white"), font=font("bold"))
    p.screw("ps_adj", (126, 536.0, 105.5), r=3.0)
    for k, u in enumerate((60.0, 84.0, 108.0, 132.0)):
        p.box(f"ps_term_{k}", u - 9, 497, 60.0, 18, 18, 46.0, black, round=1.5)
        p.screw(f"ps_screw_{k}", (u, 506.0, 106.0), r=3.6, drive="combo", head="pan")
        p.wire(f"ps_wire_{k}", [(u, 498, 96.0), (u, 482, 88.0), (u - 2, 466, 30.0)], 2.4, ("black", "white", "blue", "blue")[k])
    # the oil pump's fuses (the library's fuse block)
    FB.build(kit.Frame(p.f.P(228.0, 514.0, 8.0)), "FU2", wired=False, collection=coll, poles=3, amps=10, volts=600)
    p.text("fu2_lbl", "FU2  OIL PUMP", (228.0, 500.0, 1.0), 7.0, mat("ink_black"), font=font("bold"))
    for k, colour in enumerate(("brown", "orange", "yellow")):
        u = 228.0 + (k - 1) * 20.0
        p.wire(f"fu2_in_{k}", [(u, 590, 60.0), (u, 606, 52.0), (u - 2, 640, 30.0)], 4.0, colour)
    # the surge suppressor: three status windows
    p.box("spd_case", 300, 512, 8.0, 74, 94, 66.0, mat("abs_white"), round=3.0)
    for k, u in enumerate((316.0, 337.0, 358.0)):
        p.box(f"spd_win_{k}", u - 7, 564, 73.6, 14, 18, 1.0, mat("glass_led_green"), round=2.0)
        p.text(f"spd_ph_{k}", f"L{k + 1}", (u, 590.0, 74.8), 5.5, mat("ink_black"), font=font("bold"))
    p.text("spd_name", "SURGE PROTECTOR", (337, 548.0, 74.8), 5.4, mat("ink_black"), font=font("bold"))
    p.text("spd_rating", "480 V  3~", (337, 536.0, 74.8), 4.6, mat("ink_black"), font=font("narrow"))
    # the service receptacle
    p.box("gfci_box", 398, 506, 8.0, 74, 106, 52.0, mat("zinc"), round=3.0)
    p.box("gfci_face", 408, 516, 60.0, 54, 86, 6.0, mat("abs_white"), round=4.0)
    for j, v_ in enumerate((584.0, 532.0)):
        for du in (-9.0, 9.0):
            p.box(f"gfci_slot_{j}_{du}", 435 + du - 1.6, v_ - 7, 66.0, 3.2, 14, 0.6, mat("hole"), round=1.2)
        p.cyl(f"gfci_gnd_{j}", (435, v_ - 14, 66.0), "w", 3.2, 0.6, mat("hole"), segments=16)
    p.box("gfci_test", 418, 553, 66.0, 15, 10, 3.0, mat("abs_black"), round=1.0)
    p.box("gfci_reset", 437, 553, 66.0, 15, 10, 3.0, mat("ink_red"), round=1.0)
    # the gateway that talks to the building's controls
    p.box("gw_case", 502, 500, 8.0, 146, 116, 58.0, mat("abs_charcoal"), round=4.0)
    p.text("gw_name", "BAS GATEWAY", (575, 596.0, 66.8), 9.0, mat("ink_white"), font=font("bold"))
    p.text("gw_sub", "BACnet MS/TP  /  IP", (575, 582.0, 66.8), 5.0, mat("ink_white"), font=font("narrow"))
    for k, lbl in enumerate(("PWR", "NET", "TX", "RX")):
        u = 536.0 + k * 26.0
        p.cyl(f"gw_led_{k}", (u, 558.0, 66.0), "w", 3.0, 2.0, mat("glass_led_amber" if k > 1 else "glass_led_green"), segments=16)
        p.text(f"gw_led_t{k}", lbl, (u, 546.0, 66.8), 4.6, mat("ink_white"), font=font("bold"))
    p.box("gw_port", 524, 508, 66.0, 34, 24, 1.0, mat("hole"), round=1.5)
    p.box("gw_plug", 529, 511, 66.5, 24, 18, 14.0, mat("abs_grey"), round=2.0)
    p.wire("gw_cable", [(541, 511, 76.0), (541, 486, 70.0), (550, 470, 30.0)], 6.0, "blue")
    for k in range(6):
        p.screw(f"gw_term_{k}", (576.0 + k * 11.0, 516.0, 66.0), r=3.4, drive="combo", head="pan")


def ducts_and_tags(p, mark):
    _slot_duct(p, "duct_top", 10, 1340, 428, 30)
    _slot_duct(p, "duct_mid", 10, 636, 664, 42)
    _slot_duct(p, "duct_low", 10, 436, 664, 42)
    _slot_duct(p, "duct_foot", 34, 214, 632, 28)
    _slot_duct(p, "duct_side", 684, 190, 30, 1150, vertical=True)
    # the sensing leads off the lugs and the feeder, for the rotation meter
    mark("lkRotation", p.f.P(30.0, 1765.0, 110.0))
    mark("lkFuses", p.f.P(160.0, 1892.0, 190.0))
    _label(p, "arc", 330.0, 1720.0, 1.0, ("WARNING  ARC FLASH HAZARD", "480 V. Wear proper PPE.", "Verify de-energized before work."), 118.0, 58.0, paper="label_yellow", size=6.0)


def build(collection, mark):
    """The whole right compartment. `mark(id, point)` leaves each lab point's CP_ empty."""
    hide_standins()
    f = kit.Frame((X0, Y0, Z0))
    p = kit.Part("drv", "ch_drive_cabinet", f, collection)
    breaker(p, mark)
    output(p, mark)
    contactors(p, p.coll)
    power_stack(p, p.coll)
    control_board(p, p.coll)
    capacitors(p)
    reactor(p)
    middle_rail(p, p.coll)
    ducts_and_tags(p, mark)
    field_strip(p, mark)
    control_transformer(p, mark)
    oil_contactor(p, p.coll, mark)
    ground_bar(p, mark)
    cooling_fan(p)
    return p
