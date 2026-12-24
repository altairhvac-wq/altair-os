"""
Relays: the two kinds in the commercial units' panels.

rib(...)  Functional Devices RIBU1C, the "relay in a box": 10 A SPDT, 10-30 Vac/dc or 120 Vac coil, 1.70 x 2.80 x
          1.50 in with a 1/2 in NPT nipple, gray housing, status LED (on = energized), 16 in leads [REFERENCES S22, S23]:
          Wht/Blk 120 Vac coil, Wht/Blu 10-30 V coil, Wht/Yel coil common, Blu N/C, Yel C, Org N/O.
          Terminals: the leads' bare ends WB (white/black), WU (white/blue), WY (white/yellow), NC, C, NO; and LED.

ice_cube(...)  IDEC RH2B-UL DPDT "ice cube" relay on its SH2B-05 DIN socket [S24 p.6-8]: relay 35.6 x 21 x 27.5 mm,
          clear cover with the coil and contacts inside and the green LED; socket 67 x 30 x 31.5 mm, M3.5 screws, terminals
          1 4 5 8 9 12 (contacts: 9 and 12 common, 1 and 4 NC, 5 and 8 NO, per the internal-connection symbol, to check)
          and 13(-) 14(+) the coil. Terminals: S1 S4 S5 S8 S9 S12 S13 S14 (the socket's screws).

  build(frame, pid, wired=False, kind="rib" | "ice_cube") -> kit.Part
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4


def build(frame, pid="R1", wired=False, collection=None, kind="rib", leads=True):
    return rib(frame, pid, wired, collection, leads) if kind == "rib" else ice_cube(frame, pid, wired, collection)


def rib(frame, pid="RIB1", wired=False, collection=None, leads=True):
    """leads=False: the six leads are left to the caller (a panel routes them to its terminals); each lead's terminal
    point is then where it leaves the nipple."""
    p = kit.Part(pid, "relay_ribu1c", frame, collection)
    L, H, D = 2.80 * IN, 1.70 * IN, 1.50 * IN      # 71.1 x 43.2 x 38.1: length along u, height along v, depth w
    grey = mat("rib_grey")
    # the housing: base and the snap-on cover, its seam, the two mounting ears with their screw holes
    p.box("base", -L / 2, 0, 0, L, H, 9.0, grey, round=2.5, segments=3)
    p.box("cover", -L / 2 + 0.4, 0.4, 9.2, L - 0.8, H - 0.8, D - 9.2, grey, round=4.0, segments=4)
    p.box("seam", -L / 2 + 0.2, 0.2, 8.9, L - 0.4, H - 0.4, 0.4, mat("hole"), round=2.0)
    for su in (-1, 1):
        p.box(f"ear_{su}", su * (L / 2 + 4.0) - 5.0, H / 2 - 6.0, 0, 10.0, 12.0, 3.0, grey, round=2.0)
        p.cyl(f"ear_hole_{su}", (su * (L / 2 + 4.0), H / 2, 2.95), "w", 2.1, 0.2, mat("hole"), segments=20)
    # the RIB logo moulded at the right end
    p.text("logo", "RIB", (L / 2 - 9.0, H / 2 - 9.0, D + 0.02), 3.4, mat("abs_grey"), extrude=0.15, font=kit.font("bold"), rot_deg=0)
    # the label: white, the model, the coil and contact ratings, the wiring legend
    lx0, lw, lv0, lh = -L / 2 + 5.0, 40.0, 5.0, H - 10.0
    p.box("label", lx0, lv0, D - 0.05, lw, lh, 0.12, mat("label_white"), round=0.6)
    ink = mat("ink_black")
    t = lambda nm, body, u, v, sz, f="narrow", al="LEFT": p.text(nm, body, (lx0 + u, lv0 + v, D + 0.08), sz, ink, align=al, extrude=0.01, font=kit.font(f))
    t("l_model", "RIBU1C", 1.5, lh - 4.0, 2.9, "bold")
    t("l_fd", "Functional Devices, Inc.", lw - 1.5, lh - 3.6, 1.25, "bold", "RIGHT")
    t("l_desc", "Enclosed Pilot Relay  10 Amp SPDT", 1.5, lh - 7.6, 1.15, "bold")
    for k, line in enumerate(("Coil: 10-30 Vac/dc  or  120 Vac", "10A Res @ 277 Vac   10A @ 28 Vdc", "480 VA Pilot Duty @ 240-277 Vac",
                              "1/3 HP @ 120-240 Vac (N/O)")):
        t(f"l_r{k}", line, 1.5, lh - 11.0 - k * 2.4, 1.0)
    for k, (wcol, fn) in enumerate((("Wht/Blk", "120 Vac"), ("Wht/Blu", "10-30 Vac/dc"), ("Wht/Yel", "Comm"), ("Blu", "N/C"), ("Yel", "C"), ("Org", "N/O"))):
        t(f"l_w{k}", f"{wcol} = {fn}", 26.0, lh - 11.0 - k * 2.0, 0.95)
    # the status LED
    p.cyl("led_bezel", (L / 2 - 12.0, H - 9.0, D - 0.3), "w", 3.0, 1.0, mat("abs_grey"), segments=24)
    p.cyl("led", (L / 2 - 12.0, H - 9.0, D + 0.5), "w", 2.2, 1.2, mat("glass_led_red"), segments=20, r2=1.6)
    p.term("LED", (L / 2 - 12.0, H - 9.0, D + 1.8), kind="light")
    # the 1/2 in NPT nipple out of the bottom, its locknut, the six leads
    nu, nw = -L / 2 + 14.0, D / 2
    p.cyl("nipple_boss", (nu, 0.5, nw), (0, -1, 0), 12.0, 2.0, grey, segments=32)
    p.cyl("nipple", (nu, -1.5, nw), (0, -1, 0), 10.6, 12.7, grey, segments=40)
    for k in range(8):
        p.cyl(f"nipple_ring_{k}", (nu, -3.0 - k * 1.25, nw), (0, -1, 0), 10.78, 0.4, mat("abs_charcoal"), segments=40)
    p.cyl("locknut", (nu, -4.0, nw), (0, -1, 0), 15.5, 2.6, mat("zinc"), segments=8)
    lead_list = (("WB", "white", "black"), ("WU", "white", "blue"), ("WY", "white", "yellow"), ("NC", "blue", None), ("C", "yellow", None), ("NO", "orange", None))
    for k, (nm, base, stripe) in enumerate(lead_list):
        a = math.radians(k * 60)
        off = Vector((math.cos(a) * 3.6, 0, math.sin(a) * 3.6))
        s0 = Vector((nu, -13.5, nw)) + off
        if not leads:
            p.term(nm, tuple(s0), kind="lead")
            continue
        pts = [s0, s0 + Vector((0, -20, 0)) + off * 0.6, s0 + Vector((-10 + k * 6.0, -60, -6 + k * 2.0)), s0 + Vector((-22 + k * 11.0, -110, -12 + k * 3))]
        if stripe:
            p.wire_striped(f"lead_{nm}", pts, 1.65, base, stripe, normal=(0, 0, 1))
        else:
            p.wire(f"lead_{nm}", pts, 1.65, base)
        d = (pts[-1] - pts[-2]).normalized()
        p.cyl(f"lead_bare_{nm}", pts[-1], d, 0.6, 9.0, mat("copper"), segments=10)
        p.term(nm, tuple(pts[-1] + d * 9.0), kind="lead")
    return p


def ice_cube(frame, pid="CR1", wired=False, collection=None):
    p = kit.Part(pid, "relay_rh2b_sh2b05", frame, collection)
    # ---------------------------------------------------------------- the DIN socket: 30 wide (u), 67 tall (v), on rail
    SW, SH, SD = 30.0, 67.0, 31.5
    sock = mat("abs_black")
    p.box("socket_base", -SW / 2, -SH / 2, 0, SW, SH, 7.0, sock, round=1.0)
    p.box("socket_well", -SW / 2, -17.8, 7.0, SW, 35.6, 11.0, sock, round=0.8)
    # terminal rows at each end: top 9 12 / 13 14 ... per the SH2B-05 drawing (two levels at each end)
    # terminal rows at each end of the relay, two steps: the outer row higher, the inner one lower and nearer the relay
    rows = {"top": ((SH / 2 - 4.5, 16.0, (("9", -7.0), ("12", 7.0))), (21.8, 11.0, (("13", -7.0), ("14", 7.0)))),
            "bot": ((-SH / 2 + 4.5, 16.0, (("1", -7.0), ("4", 7.0))), (-21.8, 11.0, (("5", -7.0), ("8", 7.0))))}
    screws = {}
    for nm, levels in rows.items():
        for level, (vv, w0, pair) in enumerate(levels):
            for lab, u in pair:
                p.box(f"tower_{lab}", u - 6.0, vv - 3.6, 0, 12.0, 7.2, w0, sock, round=0.6)
                p.screw(f"screw_{lab}", (u, vv, w0), r=2.9, head="pan", drive="combo", material="zinc")
                screws[lab] = Vector((u, vv, w0 + 2.0))
                p.term(f"S{lab}", tuple(screws[lab]))
                lv = vv + (4.6 if vv > 0 else -4.6) * (1 if level == 0 else -1)
                p.text(f"slbl_{lab}", lab, (u + (-4.6 if u < 0 else 4.6), vv, w0 + 0.02), 1.8, mat("ink_white"), extrude=0.02, font=kit.font("bold"), rot_deg=90)
    # the hold-down clip and the DIN rail clip
    p.box("rail_clip", -6.0, -SH / 2 - 3.0, 0, 12.0, 4.0, 4.0, sock, round=0.8)
    # ---------------------------------------------------------------- the relay plugged in: clear cover over coil and contacts
    RL, RW, RH = 35.6, 21.0, 27.5
    w0 = 18.0
    p.box("relay_base", -RW / 2, -RL / 2, w0, RW, RL, 3.0, mat("abs_black"), round=0.6)
    # inside: the coil (copper winding on a black bobbin), the yoke, the armature, the two contact sets
    p.cyl("coil_wind", (0, -RL / 2 + 9.0, w0 + 12.0), "v", 6.0, 16.0, mat("enamel_copper"), segments=32)
    p.cyl("coil_flange_a", (0, -RL / 2 + 8.0, w0 + 12.0), "v", 7.2, 1.2, mat("abs_black"), segments=32)
    p.cyl("coil_flange_b", (0, -RL / 2 + 24.5, w0 + 12.0), "v", 7.2, 1.2, mat("abs_black"), segments=32)
    p.box("yoke", -5.0, -RL / 2 + 4.0, w0 + 3.0, 10.0, 2.0, 18.0, mat("steel_dark"))
    p.box("armature", -6.0, -RL / 2 + 26.5, w0 + 18.5, 12.0, 6.0, 1.2, mat("steel_dark"))
    for su in (-1, 1):
        p.box(f"contact_spring_{su}", su * 5.0 - 0.3, RL / 2 - 8.0, w0 + 3.0, 0.6, 2.0, 20.0, mat("brass"))
        p.cyl(f"contact_{su}", (su * 5.0, RL / 2 - 7.0, w0 + 20.0), "v", 1.2, 1.5, mat("tin"), segments=16)
    p.box("cover", -RW / 2, -RL / 2, w0 + 3.0, RW, RL, RH - 3.0, kit.clear(), round=1.2, segments=3)
    p.box("nameplate", -RW / 2 + 2.0, -RL / 2 + 2.0, w0 + RH + 0.01, RW - 4.0, 12.0, 0.1, mat("label_white"), round=0.4)
    p.text("np_model", "RH2B-UL", (0, -RL / 2 + 10.0, w0 + RH + 0.15), 1.6, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    p.text("np_coil", "24VAC", (0, -RL / 2 + 7.0, w0 + RH + 0.15), 1.4, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    p.text("np_rate", "10A 240VAC", (0, -RL / 2 + 4.2, w0 + RH + 0.15), 1.1, mat("ink_black"), extrude=0.01, font=kit.font("narrow"))
    p.cyl("led", (6.5, RL / 2 - 5.0, w0 + RH - 0.6), "w", 1.4, 0.6, mat("glass_led_green"), segments=16)
    if wired:
        # coil from the controller (red 24 V, blue common), the contacts' common and N.O. out to the load; each wire in
        # its clamp from the socket's end, ferruled and numbered
        for lab, colour, num in (("14", "red", 210), ("13", "blue", 211), ("9", "red", 212), ("5", "red", 213)):
            s_ = screws[lab]
            sv = 1 if s_.y > 0 else -1
            entry = Vector((s_.x, sv * (SH / 2 + 0.2), s_.z - 6.0))
            p.ferrule(f"fer_{lab}", entry + Vector((0, sv * 9.8, 0)), "-v" if sv > 0 else "v", 1.9, colour="grey")
            start = entry + Vector((0, sv * 10.0, 0))
            p.sleeve(f"num_{lab}", start + Vector((0, sv * 1.0, 0)), "v" if sv > 0 else "-v", 1.9, num)
            p.wire(f"w_{lab}", [start, start + Vector((0, sv * 14, 1)), start + Vector((s_.x * 0.8, sv * 30, 3)), start + Vector((s_.x * 1.4, sv * 75, -2))], 1.9, colour)
    return p
