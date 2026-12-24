"""
An ABB ACH580-01 HVAC drive, frame R3 (20-30 hp at 480 V; owner 2026-12-23: "That does not look like a VFD"), built
to its hardware manual (lib/parts/VFD_RESEARCH.md): 490 x 203 x 229 mm, light grey/off-white (RAL 9002), the keypad
top right. Built with its front cover off (the cover is its own pieces, so a 3D view can lift it), showing:
  - the control board up the middle with its I/O plugs in one column: X1 green (1-9), X2 and X3 blue (10-18), X4
    yellow (STO, factory jumpers), X5 black (fieldbus); the relay plugs X6-X8 orange down the right edge;
  - the power terminals: screw clamps in one moulded block (not lugs), wire entries from below, ribs between the
    pockets, in the R3 order PE | INPUT L1 L2 L3 | BRAKE RES R+ R- | MOTOR T1/U T2/V T3/W | ground;
  - the grounding bar with its two-screw shield clamps, and the entry plate with its grommets (three 22 mm control,
    35 mm brake (plugged), 44 mm input on the left, 44 mm motor on the right).
wired=True: the input and motor cables in through their grommets, jacket stopped just above, the bare shield under
its clamp and twisted into a yellow/green pigtail to ground, the three phases fanning up into their terminals; the
control cables up the left side to their plugs.

  build(frame, pid, wired=False, volts=460) -> kit.Part   frame: the drive's lower-left back corner on the wall
Terminal names: L1 L2 L3 T1 T2 T3 PE, the I/O by their printed numbers (1-38), DISPLAY and KEYS on the keypad.
"""
import math

import bpy
from mathutils import Vector

from . import kit
from .contactor import phase_colours
from .kit import mat
from .vfd_drive import GROUPS, _keypad

W, H, D = 203.0, 490.0, 229.0
CH = 110.0          # the chassis plate the parts sit on, this far out from the wall


def _m(name, rgb, rough=0.45, metal=0.0):
    m = bpy.data.materials.get(f"LIB_ach_{name}")
    if m is None:
        m = bpy.data.materials.new(f"LIB_ach_{name}")
        m.use_nodes = True
        p = m.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (*rgb, 1)
        p.inputs["Roughness"].default_value = rough
        p.inputs["Metallic"].default_value = metal
    return m


def build(frame, pid="VFD1", wired=False, collection=None, volts=460, cover=True):
    p = kit.Part(pid, "vfd_ach580_r3", frame, collection)
    shell = _m("offwhite", (0.72, 0.71, 0.66), 0.42)       # RAL 9002 grey-white
    grey = _m("grey", (0.34, 0.35, 0.36), 0.5)
    chassis = _m("chassis", (0.075, 0.08, 0.085), 0.55)
    heat = _m("heatsink", (0.55, 0.56, 0.58), 0.35, 0.8)
    # ---------------------------------------------------------------- the body, open at the front
    p.box("heatsink", 8.0, 10.0, 0.0, W - 16.0, H - 20.0, 40.0, heat, round=1.0)
    for k in range(9):
        p.box(f"fin_{k}", 12.0 + k * 20.0, 10.0, 0.0, 2.0, H - 20.0, 44.0, heat, round=0.4)
    p.box("side_l", 0.0, 0.0, 40.0, 5.0, H, D - 40.0, shell, round=2.0)
    p.box("side_r", W - 5.0, 0.0, 40.0, 5.0, H, D - 40.0, shell, round=2.0)
    p.box("top", 0.0, H - 6.0, 40.0, W, 6.0, D - 40.0, shell, round=2.0)
    p.box("chassis", 5.0, 6.0, 40.0, W - 10.0, H - 12.0, CH - 40.0, chassis, round=0.8)
    # vents up the sides
    for su in (-0.05, W - 0.05):
        for k in range(10):
            p.box(f"vent_{su:.0f}_{k}", su, 150.0 + k * 24.0, 90.0, 0.1, 5.0, 70.0, mat("hole"), round=2.0)
    # ---------------------------------------------------------------- the keypad (ACH-AP-H) in its recess, top right
    p.box("keypad_recess", 118.0, 340.0, CH, 80.0, 132.0, 88.0, grey, round=3.0)
    _keypad(p, Vector((158.0, 406.0, CH + 96.0)), 1.12)
    # ---------------------------------------------------------------- the control board and its I/O plugs
    p.box("control_board", 28.0, 232.0, CH, 82.0, 240.0, 6.0, mat("fr4_green"), round=0.6)
    p.box("control_cover", 60.0, 240.0, CH + 6.0, 46.0, 224.0, 10.0, grey, round=1.2)
    p.text("cu_lbl", "CCU-24", (83.0, 452.0, CH + 16.05), 3.0, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    terms = {}
    PITCH = 5.0
    colours = {"X1": _m("plug_green", (0.08, 0.36, 0.14), 0.5), "X2": _m("plug_blue", (0.05, 0.2, 0.55), 0.5),
               "X3": _m("plug_blue", (0.05, 0.2, 0.55), 0.5), "X4": _m("plug_yellow", (0.78, 0.6, 0.05), 0.5),
               "X5": mat("phenolic_black"), "RO": _m("plug_orange", (0.8, 0.3, 0.03), 0.5)}
    # the plugs' pins in one column (wire entries facing left, toward the control cables), X1 at the top
    col = (("X1", GROUPS[0][1][:9], GROUPS[0][2][:9]), ("X2", GROUPS[1][1][:3], GROUPS[1][2][:3]), ("X3", GROUPS[1][1][3:], GROUPS[1][2][3:]),
           ("X4", GROUPS[4][1], GROUPS[4][2]), ("X5", GROUPS[3][1], GROUPS[3][2]))
    v = 462.0
    for name, nums, names in col:
        n = len(nums)
        h = n * PITCH + 1.6
        v -= h
        p.box(f"plug_{name}", 34.0, v, CH + 6.0, 20.0, h, 10.0, colours[name], round=0.6)
        p.text(f"plug_{name}_lbl", name, (57.0, v + h / 2, CH + 6.05), 2.2, mat("ink_white"), align="LEFT", extrude=0.01, font=kit.font("bold"))
        for k, num in enumerate(nums):
            pv = v + h - 0.8 - PITCH * (k + 0.5)
            p.cyl(f"tb_{num}_screw", (46.0, pv, CH + 16.0), "w", 1.6, 0.5, mat("zinc"), segments=16)
            p.box(f"tb_{num}_slot", 44.6, pv - 0.2, CH + 16.45, 2.8, 0.4, 0.1, mat("hole"))
            p.box(f"tb_{num}_entry", 33.9, pv - 1.3, CH + 8.0, 0.3, 2.6, 4.0, mat("hole"))
            p.text(f"tb_{num}_num", num, (37.5, pv, CH + 16.05), 1.4, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
            terms[num] = Vector((46.0, pv, CH + 16.6))
            p.term(num, tuple(terms[num]))
        v -= 4.0
    # the STO jumpers, factory fitted across IN1-OUT1 and IN2-OUT2 (34-37, 35-38)
    for a, b_ in (("34", "37"), ("35", "38")):
        ta, tb = terms[a], terms[b_]
        p.wire(f"sto_jumper_{a}", [ta + Vector((-12.0, 0, -6.0)), ta + Vector((-16.0, 0, -4.0)), tb + Vector((-16.0, 0, -4.0)), tb + Vector((-12.0, 0, -6.0))], 1.0, "yellow")
    # the relay outputs X6-X8, orange, down the right edge
    for g, (base, label) in enumerate(((19, "X6"), (22, "X7"), (25, "X8"))):
        v0 = 318.0 - g * 26.0
        p.box(f"plug_{label}", 170.0, v0, CH + 6.0, 20.0, 3 * PITCH + 1.6, 10.0, colours["RO"], round=0.6)
        p.text(f"plug_{label}_lbl", label, (168.0, v0 + 8.0, CH + 6.05), 2.2, mat("ink_white"), align="RIGHT", extrude=0.01, font=kit.font("bold"))
        for k in range(3):
            num = str(base + k)
            pv = v0 + 3 * PITCH + 0.8 - PITCH * (k + 0.5)
            p.cyl(f"tb_{num}_screw", (178.0, pv, CH + 16.0), "w", 1.6, 0.5, mat("zinc"), segments=16)
            p.box(f"tb_{num}_slot", 176.6, pv - 0.2, CH + 16.45, 2.8, 0.4, 0.1, mat("hole"))
            p.box(f"tb_{num}_entry", 189.8, pv - 1.3, CH + 8.0, 0.3, 2.6, 4.0, mat("hole"))
            p.text(f"tb_{num}_num", num, (186.0, pv, CH + 16.05), 1.4, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
            terms[num] = Vector((178.0, pv, CH + 16.6))
            p.term(num, tuple(terms[num]))
    # option slots and the cooling fan's opening
    p.box("slot_1", 118.0, 300.0, CH + 0.5, 46.0, 30.0, 1.0, mat("hole"), round=1.0)
    p.box("slot_2", 40.0, 200.0, CH + 0.5, 70.0, 22.0, 1.0, mat("hole"), round=1.0)
    p.cyl("fan_opening", (150.0, 230.0, CH + 0.4), "w", 26.0, 1.0, mat("hole"), segments=40)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        p.box(f"fan_guard_{k}", 150.0 + math.cos(a) * 12.0 - 1.0, 230.0 + math.sin(a) * 12.0 - 13.0, CH + 1.4, 2.0, 26.0, 0.8, grey)
    p.text("fan_dir", "Fan Direction  \u2191", (150.0, 196.0, CH + 0.6), 2.0, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- the power terminals: screw clamps in one moulded block
    block = mat("phenolic_black")
    PV0, PV1 = 168.0, 200.0                 # the block's bottom (the wire entries) and top
    p.box("power_block", 9.0, PV0, CH, W - 18.0, PV1 - PV0, 34.0, block, round=1.2)
    names = ("PE", "L1", "L2", "L3", "R+", "R-", "T1", "T2", "T3", "GND")
    prints = ("\u23da", "L1", "L2", "L3", "R+", "R-", "T1/U", "T2/V", "T3/W", "\u23da")
    pitch = (W - 34.0) / (len(names) - 1)
    for k, (nm, pr) in enumerate(zip(names, prints)):
        u = 17.0 + k * pitch
        sv = PV0 + 20.0
        p.cyl(f"pt_{nm}_well", (u, sv, CH + 34.0), "w", 5.2, 0.6, mat("hole"), segments=24)
        p.screw(f"pt_{nm}_screw", (u, sv, CH + 33.0), r=4.2, head="pan", drive="combo", material="zinc")
        p.box(f"pt_{nm}_pocket", u - 4.5, PV0 - 0.2, CH + 14.0, 9.0, 0.4, 12.0, mat("hole"), round=0.5)
        if k < len(names) - 1:
            p.box(f"pt_rib_{k}", u + pitch / 2 - 0.8, PV0 - 2.0, CH + 8.0, 1.6, PV1 - PV0 + 2.0, 30.0, block, round=0.4)
        p.text(f"pt_{nm}_lbl", pr, (u, PV1 - 4.0, CH + 34.05), 2.6, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
        terms[nm] = Vector((u, sv, CH + 37.5))
        if nm in ("PE", "L1", "L2", "L3", "T1", "T2", "T3"):
            p.term(nm, tuple(terms[nm]))
    for lab, u0, u1 in (("INPUT", 1, 3), ("BRAKE RES.", 4, 5), ("MOTOR", 6, 8)):
        p.text(f"grp_{lab}", lab, (17.0 + (u0 + u1) / 2 * pitch, PV1 + 5.0, CH + 0.6), 2.6, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- the grounding bar and its shield clamps
    gv = 118.0
    p.box("ground_bar", 10.0, gv, CH - 2.0, W - 20.0, 10.0, 6.0, mat("zinc"), round=0.6)
    clamps = {"in": 17.0 + 2 * pitch, "motor": 17.0 + 7 * pitch, "ctl": 22.0}
    for nm, u in clamps.items():
        r = 7.0 if nm != "ctl" else 4.0
        p.box(f"clamp_{nm}", u - r - 3.0, gv + 1.0, CH + 4.0, 2 * r + 6.0, 8.0, 3.0, mat("zinc"), round=1.0)
        for s in (-1, 1):
            p.screw(f"clamp_{nm}_scr_{s}", (u + s * (r + 1.5), gv + 5.0, CH + 7.0), r=1.6, head="pan", material="zinc")
    # ---------------------------------------------------------------- the entry plate and its grommets
    p.box("entry_plate", 5.0, 0.0, 40.0, W - 10.0, 6.0, D - 40.0, grey, round=1.0)
    grom = {"in": (17.0 + 2 * pitch, 150.0, 22.0), "motor": (17.0 + 7 * pitch, 150.0, 22.0), "brake": (W / 2, 150.0, 17.5),
            "c1": (30.0, 205.0, 11.0), "c2": (58.0, 205.0, 11.0), "c3": (86.0, 205.0, 11.0)}
    for nm, (u, w, r) in grom.items():
        p.cyl(f"grommet_{nm}", (u, 6.0, w), "v", r, 3.0, mat("rubber_black"), segments=32)
        if nm in ("brake", "c3"):
            p.cyl(f"grommet_{nm}_cone", (u, 0.0, w), (0, -1, 0), r * 0.9, 12.0, mat("rubber_black"), segments=24, r2=r * 0.2)
    # ---------------------------------------------------------------- the front cover (lifted off in the pictures)
    cov = []
    # the cover in four pieces around the keypad's opening (top right), so the keypad shows through it
    ku0, kv0, kw_, kh_ = 116.0, 338.0, 84.0, 136.0
    cov.append(p.box("cover_low", 3.0, 8.0, D - 14.0, W - 6.0, kv0 - 8.0, 14.0, shell, round=3.0, segments=3))
    cov.append(p.box("cover_left", 3.0, kv0 - 2.0, D - 14.0, ku0 - 3.0, H - 6.0 - kv0 + 2.0, 14.0, shell, round=3.0, segments=3))
    cov.append(p.box("cover_top", ku0 - 3.0, kv0 + kh_, D - 14.0, W - 3.0 - ku0 + 3.0, H - 6.0 - kv0 - kh_, 14.0, shell, round=3.0, segments=3))
    cov.append(p.box("cover_right", ku0 + kw_, kv0 - 2.0, D - 14.0, W - 3.0 - ku0 - kw_, kh_ + 4.0, 14.0, shell, round=2.0, segments=3))
    cov.append(p.text("cover_brand", "ABB", (18.0, H - 34.0, D + 0.05), 9.0, mat("ink_red"), align="LEFT", extrude=0.03, font=kit.font("bold")))
    cov.append(p.text("cover_model", "ACH580", (18.0, H - 50.0, D + 0.05), 5.0, mat("ink_black"), align="LEFT", extrude=0.02, font=kit.font("bold")))
    for k in range(6):
        cov.append(p.box(f"cover_vent_{k}", 24.0, 30.0 + k * 9.0, D - 0.1, W - 48.0, 4.0, 0.3, mat("hole"), round=1.6))
    for o in cov:
        o["drive_cover"] = 1
    p.cover = cov
    p.cover_hole = (118.0, 340.0, 80.0, 132.0)   # where the keypad shows through the cover
    if not cover:
        for o in cov:
            p.objects.remove(o)
            bpy.data.objects.remove(o)
        p.cover = []
    # ---------------------------------------------------------------- wiring
    if wired:
        cols = phase_colours(3, volts)
        sheath = _m("shield_braid", (0.62, 0.42, 0.25), 0.4, 0.9)
        for nm, (g_u, g_w, g_r) in (("in", grom["in"]), ("motor", grom["motor"])):
            # the cable's jacket up through its grommet, stopped just above it; the bare shield under its clamp
            # the jacket from below, up to just under its clamp; only the bare shield shows under the clamp
            jr = 9.5
            jm = mat("wire_black" if nm == "in" else "wire_grey")
            p.cyl(f"cable_{nm}_jacket", (g_u, -60.0, g_w), "v", jr, 70.0, jm, segments=28)
            p.wire(f"cable_{nm}_jacket_up", [Vector((g_u, 8.0, g_w)), Vector((g_u, 40.0, (g_w + CH + 10.0) / 2 + 10.0)), Vector((g_u, gv - 8.0, CH + 10.0))], 2 * jr, "", material=jm)
            p.wire(f"cable_{nm}_shield", [Vector((g_u, gv - 9.0, CH + 10.0)), Vector((g_u, gv + 5.0, CH + 10.0)), Vector((g_u, gv + 14.0, CH + 11.0))], 2 * jr - 2.0, "copper")
            group = ("L1", "L2", "L3") if nm == "in" else ("T1", "T2", "T3")
            for k, t_nm in enumerate(group):
                t = terms[t_nm]
                start = Vector((g_u + (k - 1) * 4.0, gv + 15.0, CH + 11.0))
                end = Vector((t.x, PV0 + 1.0, CH + 20.0))
                p.wire(f"w_{t_nm}", [start, Vector((g_u + (k - 1) * 4.0, gv + 24.0, CH + 14.0)), Vector((t.x, PV0 - 14.0, CH + 19.0)), end], 6.0, cols[k])
            # the shield twisted into a pigtail to the ground terminal (PE by the input, the motor ground by the motor)
            gt = terms["PE" if nm == "in" else "GND"]
            p.wire_striped(f"w_{nm}_pigtail", [Vector((g_u + 6.0, gv + 13.0, CH + 11.0)), Vector((g_u + 10.0, gv + 26.0, CH + 15.0)), Vector((gt.x, PV0 - 12.0, CH + 19.0)), Vector((gt.x, PV0 + 1.0, CH + 20.0))], 4.2, "green", "yellow", normal=(0, 0, 1))
        # control cables up the left side, each conductor into its plug's entry
        ctl = (("2", "white"), ("3", "black"), ("10", "red"), ("12", "black"), ("13", "red"), ("16", "red"))
        p.cyl("cable_ctl_jacket", (grom["c1"][0], -60.0, grom["c1"][1]), "v", 4.2, 74.0, mat("wire_grey"), segments=20)
        for k, (num, colour) in enumerate(ctl):
            t = terms[num]
            lane = 12.0 + k * 1.6
            entry = Vector((34.0, t.y, CH + 10.0))
            p.wire(f"w_{num}", [Vector((grom["c1"][0], 14.0, grom["c1"][1])), Vector((lane, 60.0, CH + 2.0)), Vector((lane, t.y - 8.0, CH + 8.0)),
                                Vector((lane + 6.0, t.y, CH + 10.0)), entry], 1.3, colour)
        # the fault relay's pair from X8 back to the controller, out through the second control grommet
        for k, num in enumerate(("25", "26")):
            t = terms[num]
            lane = 192.0 - k * 1.8
            p.wire(f"w_{num}", [Vector((190.0, t.y, CH + 10.0)), Vector((lane, t.y - 6.0, CH + 6.0)), Vector((lane, 112.0, CH + 4.0)), Vector((lane, 60.0, CH + 4.0)),
                                Vector((150.0, 40.0, CH + 4.0)), Vector((grom["c2"][0] + 40.0, 26.0, (CH + grom["c2"][1]) / 2)),
                                Vector((grom["c2"][0] + k * 2.0, 14.0, grom["c2"][1])), Vector((grom["c2"][0] + k * 2.0, 6.0, grom["c2"][1]))], 1.3, "red" if k == 0 else "white")
        p.cyl("cable_ro_jacket", (grom["c2"][0] + 1.0, -60.0, grom["c2"][1]), "v", 3.6, 72.0, mat("wire_grey"), segments=20)
    p.terms_all = terms
    return p
