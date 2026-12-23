"""
Variable frequency drive, wall mount (ABB ACH580-01 style, frame R2), its lower cover off: the drive in the air
handler, rooftop and chiller. The control terminals in their real numbering and groups, HVAC default I/O
[REFERENCES S33 p.85]:

  X1  1 SCR  2 AI1 (speed reference 0-10 V)  3 AGND  4 +10V  5 AI2 (feedback)  6 AGND  7 AO1 (frequency)  8 AO2 (current)  9 AGND
  X2&X3  10 +24V  11 DGND  12 DCOM  13 DI1 (start)  14 DI2  15 DI3 (constant speed)  16 DI4  17 DI5  18 DI6
  X6 X7 X8  19 RO1C 20 RO1A 21 RO1B (ready)  22 RO2C 23 RO2A 24 RO2B (running)  25 RO3C 26 RO3A 27 RO3B (fault)
  X5  29 B+  30 A-  31 DGND (EIA-485)          X4  34 OUT1 35 OUT2 36 SGND 37 IN1 38 IN2 (safe torque off, jumpered)

and below them the power terminals: input L1 L2 L3 (from the disconnect), the PE ground, the motor output T1/U T2/V
T3/W; the cable-entry plate with its glands and the EMC clamps on the shielded motor cable. On top, the Hand-Off-Auto
keypad (ACH-AP-H: display, the three mode keys, arrows, OK / Back, help, its status light). The terminal-strip and
keypad sizes are not in the reference pack (gap 5): proportions follow the manual's photos.

Terminals (meter spots): "1" .. "38" as printed, L1 L2 L3, T1 T2 T3, PE, and the keypad's status light LED.

  build(frame, pid, wired=False, volts=460) -> kit.Part      frame origin: the drive's lower-left corner, on the wall
"""
from mathutils import Vector

from . import kit
from .kit import mat
from .contactor import phase_colours

W, H, D = 125.0, 300.0, 120.0      # the lower part of the drive shown: the terminal compartment and the keypad above it
GROUPS = (("X1", ("1", "2", "3", "4", "5", "6", "7", "8", "9"), ("SCR", "AI1", "AGND", "+10V", "AI2", "AGND", "AO1", "AO2", "AGND")),
          ("X2&X3", ("10", "11", "12", "13", "14", "15", "16", "17", "18"), ("+24V", "DGND", "DCOM", "DI1", "DI2", "DI3", "DI4", "DI5", "DI6")),
          ("X6-8", ("19", "20", "21", "22", "23", "24", "25", "26", "27"), ("RO1C", "RO1A", "RO1B", "RO2C", "RO2A", "RO2B", "RO3C", "RO3A", "RO3B")),
          ("X5", ("29", "30", "31"), ("B+", "A-", "DGND")),
          ("X4", ("34", "35", "36", "37", "38"), ("OUT1", "OUT2", "SGND", "IN1", "IN2")))
PITCH = 3.5


def build(frame, pid="VFD1", wired=False, collection=None, volts=460, housing=True, keypad_at=None, big=None, keypad_scale=1.0):
    """housing=False: only what sits in the terminal compartment (the control unit and its terminals, the power block),
    for fitting into a drive body that is already in a scene; keypad_at=(u, v, w) then places the keypad there.
    big=(width, height) mm: a large frame's compartment: the same control unit, up in its top left corner, and the power
    terminals spread across the bottom at the frame's size (larger lugs for larger conductors)."""
    p = kit.Part(pid, "vfd_ach580_r2", frame, collection)
    shell = mat("abs_white")
    dark = mat("abs_charcoal")
    if housing:
        _housing(p, shell, dark)
        _keypad(p, Vector((W / 2, 245.0, D)))
    elif keypad_at is not None:
        _keypad(p, Vector(keypad_at), keypad_scale)
    return _terminals(p, wired, volts, housing, big)


def _housing(p, shell, dark):
    # ---------------------------------------------------------------- the drive's housing and the open compartment
    p.box("back", 0, 0, 0, W, H, 8.0, mat("steel_painted_grey"), round=1.0)
    p.box("side_l", 0, 0, 0, 6.0, H, D, shell, round=2.0)
    p.box("side_r", W - 6.0, 0, 0, 6.0, H, D, shell, round=2.0)
    p.box("upper", 0, 180.0, 0, W, H - 180.0, D, shell, round=3.0, segments=3)
    p.box("compartment_back", 6.0, 0, 8.0, W - 12.0, 180.0, 40.0, dark, round=0.8)
    # the vent slots up the sides (the heat sink is behind, against the wall)
    for su in (-0.05, W - 0.05):
        for k in range(10):
            p.box(f"vent_{su:.0f}_{k}", su, 200.0 + k * 8.0, 30.0, 0.1, 4.0, 60.0, mat("hole"), round=1.5)
    p.text("brand", "ABB", (16.0, 291.0, D + 0.05), 5.0, mat("ink_red"), align="LEFT", extrude=0.03, font=kit.font("bold"))
    p.text("model", "ACH580", (W / 2, 196.0, D + 0.05), 3.0, mat("ink_black"), extrude=0.02, font=kit.font("bold"))


def _keypad(p, kc, k_=1.0):
    """The Hand-Off-Auto keypad (ACH-AP-H), its face at kc.z."""
    D_ = kc.z
    p.box("keypad", kc.x - 32.0 * k_, kc.y - 42.0 * k_, D_ - 1.0, 64.0 * k_, 84.0 * k_, 9.0, mat("abs_black"), round=4.0, segments=3)
    p.box("display", kc.x - 25.0 * k_, kc.y + 6.0 * k_, D_ + 7.9, 50.0 * k_, 30.0 * k_, 0.3, mat("glass_lcd"), round=1.0)
    p.text("disp_l1", "Hand  30.0 Hz", (kc.x - 22.0 * k_, kc.y + 28.0 * k_, D_ + 8.25), 2.2 * k_, mat("ink_lcd"), align="LEFT", extrude=0.01, font=kit.font("bold"))
    p.text("disp_l2", "Output frequency", (kc.x - 22.0 * k_, kc.y + 20.0 * k_, D_ + 8.25), 1.8 * k_, mat("ink_lcd"), align="LEFT", extrude=0.01, font=kit.font("regular"))
    p.text("disp_l3", "45.0 Hz", (kc.x - 22.0 * k_, kc.y + 12.5 * k_, D_ + 8.25), 4.2 * k_, mat("ink_lcd"), align="LEFT", extrude=0.01, font=kit.font("bold"))
    keys = (("Hand", -18.0, -26.0), ("Off", 0.0, -26.0), ("Auto", 18.0, -26.0), ("<", -18.0, -12.0), ("^", 0.0, -8.0), ("v", 0.0, -16.0),
            (">", 18.0, -12.0), ("OK", 18.0, 0.0), ("Back", -18.0, 0.0), ("?", 0.0, -1.0))
    for k, (lab, du, dv) in enumerate(keys):
        p.box(f"key_{k}", kc.x + (du - 6.5) * k_, kc.y + (dv - 3.0) * k_, D_ + 7.9, 13.0 * k_, 6.0 * k_, 1.2, mat("abs_grey"), round=1.0)
        p.text(f"key_lbl_{k}", lab, (kc.x + du * k_, kc.y + (dv - 0.3) * k_, D_ + 9.15), 1.6 * k_, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    p.cyl("status_led", (kc.x - 27.0 * k_, kc.y + 39.0 * k_, D_ + 8.0), "w", 1.3 * k_, 0.8, mat("glass_led_green"), segments=14)
    p.term("LED", (kc.x - 27.0 * k_, kc.y + 39.0 * k_, D_ + 9.0), kind="light")
    p.term("DISPLAY", (kc.x, kc.y + 21.0 * k_, D_ + 8.6), kind="readout")
    p.term("KEYS", (kc.x, kc.y - 26.0 * k_, D_ + 9.6), kind="look")


def _terminals(p, wired, volts, housing, big=None):
    dark = mat("abs_charcoal")
    Wd = big[0] if big else W
    dv = (big[1] - 200.0) if big else 0.0          # the control unit up in a big frame's top corner
    ps = min(2.4, max(1.0, (Wd - 80.0) / 6.0 / 14.2)) if big else 1.0
    # ---------------------------------------------------------------- the control unit and its terminals
    cu_w0 = 48.0
    p.box("control_unit", 10.0, 118.0 + dv, cu_w0, W - 20.0, 58.0, 4.0, mat("fr4_green"), round=0.8)
    p.box("control_unit_cover", 10.0, 150.0 + dv, cu_w0 + 4.0, W - 20.0, 26.0, 10.0, dark, round=1.0)
    p.text("cu_lbl", "CONTROL UNIT", (W / 2, 166.0 + dv, cu_w0 + 14.05), 2.0, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    terms = {}
    rows = ((GROUPS[0], 14.0, 140.0 + dv), (GROUPS[1], 50.0, 140.0 + dv), (GROUPS[2], 14.0, 124.0 + dv), (GROUPS[3], 52.0, 124.0 + dv), (GROUPS[4], 70.0, 124.0 + dv))
    for (gname, numbers, names), u0, v0 in rows:
        n = len(numbers)
        bw = n * PITCH + 1.4
        p.box(f"tb_{gname}", u0, v0, cu_w0 + 4.0, bw, 8.0, 7.0, mat("phenolic_black"), round=0.4)
        p.text(f"tb_{gname}_lbl", gname, (u0 + bw / 2, v0 + 9.6, cu_w0 + 4.05), 1.4, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
        for k, (num, nm) in enumerate(zip(numbers, names)):
            u = u0 + 0.7 + PITCH * (k + 0.5)
            p.cyl(f"tb_{num}_screw", (u, v0 + 5.0, cu_w0 + 11.0), "w", 1.2, 0.5, mat("zinc"), segments=14)
            p.box(f"tb_{num}_slot", u - 1.0, v0 + 4.85, cu_w0 + 11.45, 2.0, 0.3, 0.1, mat("hole"))
            p.box(f"tb_{num}_entry", u - 1.1, v0 - 0.1, cu_w0 + 6.5, 2.2, 0.3, 2.2, mat("hole"))
            p.text(f"tb_{num}_num", num, (u, v0 + 1.6, cu_w0 + 11.05), 1.0, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
            terms[num] = Vector((u, v0 + 5.0, cu_w0 + 11.5))
            p.term(num, tuple(terms[num]))
    # the STO jumpers, factory fitted across 34-37 and 35-38
    for a, b_ in (("34", "37"), ("35", "38")):
        ta, tb = terms[a], terms[b_]
        p.wire(f"sto_jumper_{a}", [ta + Vector((0, -5.0, -3.0)), ta + Vector((0, -9.0, -1.0)), tb + Vector((0, -9.0, -1.0)), tb + Vector((0, -5.0, -3.0))], 0.9, "yellow")
    # ---------------------------------------------------------------- power terminals and the cable entry
    pw0 = 30.0
    pitch = (Wd - 80.0) / 6.0 if big else 14.2
    pu0 = 40.0 if big else 20.0
    p.box("power_block", pu0 - 10.0 * ps, 52.0, pw0, pitch * 6 + 20.0 * ps, 30.0 * ps, 14.0, mat("phenolic_black"), round=1.0)
    names = ("L1", "L2", "L3", "PE", "T1", "T2", "T3")
    prints = ("L1", "L2", "L3", "\u23da", "T1/U", "T2/V", "T3/W")
    for k, (nm, pr) in enumerate(zip(names, prints)):
        u = pu0 + k * pitch
        p.box(f"pt_{nm}_clamp", u - 5.0 * ps, 58.0, pw0 + 14.0, 10.0 * ps, 16.0 * ps, 6.0 * ps, mat("tin") if nm != "PE" else mat("wire_green"), round=0.6)
        sv = 58.0 + 8.0 * ps
        p.screw(f"pt_{nm}_screw", (u, sv, pw0 + 14.0 + 6.0 * ps), r=3.0 * ps, head="pan", drive="combo" if nm != "PE" else "phillips", material="zinc")
        p.text(f"pt_{nm}_lbl", pr, (u, 58.0 + 16.0 * ps + 4.0 * ps, pw0 + 14.05), 2.2 * ps, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
        terms[nm] = Vector((u, sv, pw0 + 14.0 + 8.0 * ps))
        p.term(nm, tuple(terms[nm]))
    p.text("pt_in", "INPUT", (pu0 + pitch, 50.0, pw0 + 0.05), 2.0 * ps, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    p.text("pt_out", "MOTOR", (pu0 + pitch * 5, 50.0, pw0 + 0.05), 2.0 * ps, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    if housing:
        p.box("entry_plate", 6.0, 0, 8.0, W - 12.0, 6.0, D - 10.0, mat("steel_painted_grey"), round=0.6)
        for k, (u, r) in enumerate(((30.0, 11.0), (W / 2, 7.0), (W - 30.0, 11.0))):
            p.cyl(f"gland_{k}", (u, 6.0, D * 0.45), "v", r + 2.0, 8.0, mat("abs_black"), segments=6)
            p.cyl(f"gland_nut_{k}", (u, 14.0, D * 0.45), "v", r + 1.2, 4.0, mat("abs_black"), segments=24)
    p.box("emc_clamp", Wd - 44.0, 26.0, 20.0, 28.0, 8.0, 6.0, mat("zinc"), round=0.6)
    # ---------------------------------------------------------------- wiring
    if wired:
        cols = phase_colours(3, volts)
        for k, nm in enumerate(("L1", "L2", "L3")):
            t = terms[nm]
            s0 = Vector((t.x, 58.0, pw0 + 17.0))
            p.wire(f"w_{nm}", [s0, s0 + Vector((0, -10, 4)), Vector((t.x, 20.0, D * 0.45)), Vector((t.x, -40.0, D * 0.45))], 4.4 * min(ps, 1.6), cols[k])
        for k, nm in enumerate(("T1", "T2", "T3")):
            t = terms[nm]
            s0 = Vector((t.x, 58.0, pw0 + 17.0))
            p.wire(f"w_{nm}", [s0, s0 + Vector((0, -10, 4)), Vector((Wd - 30.0 + (k - 1) * 4.0, 24.0, D * 0.45)), Vector((Wd - 30.0 + (k - 1) * 4.0, -40.0, D * 0.45))], 3.6 * min(ps, 1.6), cols[k])
        # the motor cable's jacket and shield under the EMC clamp
        p.wire("motor_cable", [Vector((Wd - 30.0, 30.0, D * 0.45)), Vector((Wd - 30.0, 0.0, D * 0.45)), Vector((Wd - 30.0, -60.0, D * 0.45))], 16.0, "grey")
        pe = terms["PE"]
        p.wire("w_PE", [Vector((pe.x, 58.0, pw0 + 17.0)), Vector((pe.x, 40.0, pw0 + 12.0)), Vector((pe.x, 14.0, D * 0.45)), Vector((pe.x, -40.0, D * 0.45))], 3.6, "green")
        # control: speed reference on 2-3 (shielded pair), start on 10-13, fault relay 25-26 back to the controller
        for k, (num, colour) in enumerate((("2", "white"), ("3", "black"), ("10", "red"), ("13", "red"), ("25", "red"), ("26", "red"))):
            t = terms[num]
            e = Vector((t.x, t.y - 5.1, cu_w0 + 7.6))
            p.ferrule(f"fer_{num}", e + Vector((0, -6.0, 0)), "v", 1.2, colour="grey")
            s0 = e + Vector((0, -6.2, 0))
            # down the compartment's left side, out through the small middle gland with the other control wiring
            p.wire(f"w_{num}", [s0, s0 + Vector((0, -8, 4)), Vector((6.0 + k * 1.4, 100.0 + dv, cu_w0 + 10.0)), Vector((6.0 + k * 1.4, 40.0 + 30.0 * ps, cu_w0 + 10.0)),
                                Vector((6.0 + k * 1.4, 16.0, D * 0.45)), Vector((6.0 + k * 1.4, -40.0, D * 0.45))], 1.2, colour)
    return p
