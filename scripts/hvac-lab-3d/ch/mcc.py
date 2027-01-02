"""
The cooling tower fan's starter in the plant's motor control center, built to the Lab's parts standard (the stand-in
was two grey blocks on a white board). Three buckets in one section: the chilled water pump's above and the condenser
water pump's below with their doors shut, the tower fan's open: motor circuit protector, the two-speed starter (low and
high contactors, interlocked, each with its overload and load terminals), control transformer and fuse, interposing relay, pilot terminals, ground.

Drawn in bay millimetres, facing +y: u = (4.97 m - x), v = (z - 0.18 m), w = out of the back pan toward the technician.
Ratings printed on parts are illustrative (a 30 hp fan at 480 V), no maker's names.
"""
import math

from parts import kit, relays as RL, transformer as XF  # noqa: E402  (drive_cabinet put lib on the path)
from parts.kit import mat, font  # noqa: E402

from drive_cabinet import _hex, _label, _slot_duct  # noqa: E402

PHASE = ("brown", "orange", "yellow")


def _door(p, name, v0, v1, tag, title, running):
    """A closed bucket door: the disconnect's operator, pilot lights, the hand-off-auto switch, its nameplate."""
    paint, black = mat("steel_painted_grey"), mat("abs_black")
    p.box(f"{name}_door", 14, v0, 150.0, 692, v1 - v0, 18.0, paint, round=3.0)
    p.box(f"{name}_panel", 34, v0 + 20, 167.0, 652, v1 - v0 - 40, 4.0, paint, round=2.0)
    mid = (v0 + v1) / 2
    # the disconnect's rotary operator
    p.box(f"{name}_op_plate", 60, mid - 82, 171.0, 150, 164, 5.0, mat("label_yellow"), round=4.0)
    p.cyl(f"{name}_op_boss", (135, mid, 176.0), "w", 46.0, 22.0, black, segments=40, chamfer=3.0)
    p.box(f"{name}_op_grip", 123, mid - 58, 198.0, 24, 116, 26.0, mat("ink_red"), round=8.0, segments=3)
    p.text(f"{name}_on", "ON", (135, mid + 70, 176.6), 13.0, mat("ink_black"), font=font("bold"))
    p.text(f"{name}_off", "OFF", (195, mid, 176.6), 11.0, mat("ink_black"), font=font("bold"))
    # pilot lights and the selector
    for k, (lbl, colour) in enumerate((("RUN", "glass_led_green" if running else "din_blue"), ("STOP", "glass_led_red"), ("TRIP", "abs_grey"))):
        u = 290.0 + k * 76.0
        p.cyl(f"{name}_pl_ring_{k}", (u, mid - 10, 171.0), "w", 20.0, 9.0, mat("zinc"), segments=36, chamfer=1.5)
        p.cyl(f"{name}_pl_lens_{k}", (u, mid - 10, 180.0), "w", 14.0, 9.0, mat(colour), segments=36, chamfer=3.0)
        p.text(f"{name}_pl_t{k}", lbl, (u, mid - 46, 171.8), 10.0, mat("ink_black"), font=font("bold"))
    p.cyl(f"{name}_hoa_ring", (556, mid - 10, 171.0), "w", 22.0, 9.0, mat("zinc"), segments=36, chamfer=1.5)
    p.cyl(f"{name}_hoa_knob", (556, mid - 10, 180.0), "w", 15.0, 10.0, black, segments=28, chamfer=1.5)
    a = math.radians(40)
    p.obox(f"{name}_hoa_wing", (556, mid - 10, 196.0), (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0), (38.0, 9.0, 12.0), black, round=2.5)
    p.text(f"{name}_hoa_t", "HAND  OFF  AUTO", (556, mid + 26, 171.8), 8.6, mat("ink_black"), font=font("bold"))
    p.cyl(f"{name}_reset", (636, mid - 10, 171.0), "w", 12.0, 12.0, mat("din_blue"), segments=28, chamfer=1.5)
    p.text(f"{name}_reset_t", "RESET", (636, mid - 38, 171.8), 8.0, mat("ink_black"), font=font("bold"))
    # the engraved nameplate
    p.box(f"{name}_plate", 262, mid + 50, 171.0, 392, 52, 2.5, mat("abs_black"), round=1.0)
    p.text(f"{name}_tag", tag, (330, mid + 76, 174.0), 24.0, mat("ink_white"), font=font("bold"))
    p.text(f"{name}_title", title, (514, mid + 76, 174.0), 13.0, mat("ink_white"), font=font("bold"))
    for k, (u, v) in enumerate(((44, v1 - 34), (676, v1 - 34), (44, v0 + 34), (676, v0 + 34))):
        p.screw(f"{name}_latch_{k}", (u, v, 171.0), r=9.0, head="pan", drive="combo")


def _contactor(p, key, u0, v0, w_, h_, tag):
    """One of the starter's two contactors; returns its pole centres."""
    black, dark, tin = mat("phenolic_black"), mat("abs_charcoal"), mat("tin")
    poles = tuple(u0 + w_ * (k + 0.5) / 3 for k in range(3))
    p.box(f"{key}_plate", u0 - 3, v0 + 5, 0, w_ + 6, h_ - 10, 4.0, mat("zinc"), round=1.0)
    p.box(f"{key}_base", u0, v0 + 18, 4.0, w_, h_ - 36, 66.0, black, round=5.0, segments=3)
    p.box(f"{key}_front", u0 + 6, v0 + 42, 69.0, w_ - 12, h_ - 84, 34.0, dark, round=5.0, segments=3)
    for k, u in enumerate(poles):
        for end_, v in (("line", v0 + h_ - 17.0), ("load", v0 + 17.0)):
            p.box(f"{key}_pad_{end_}{k}", u - 11, v - 13, 58.0, 22, 26, 4.0, tin, round=1.2)
            p.screw(f"{key}_screw_{end_}{k}", (u, v, 62.0), r=7.0, head="pan", drive="combo")
        if k < 2:
            b_ = (u + poles[k + 1]) / 2 - 1.5
            p.box(f"{key}_bar_{k}", b_, v0 + 2, 4.0, 3.0, 34, 76.0, black, round=1.2)
            p.box(f"{key}_bar_t{k}", b_, v0 + h_ - 36, 4.0, 3.0, 34, 76.0, black, round=1.2)
        p.text(f"{key}_l{k}", f"L{k + 1}", (u, v0 + h_ - 47.0, 103.6), 8.0, mat("ink_white"), font=font("bold"))
        p.text(f"{key}_t{k}", f"T{k + 1}", (u, v0 + 48.0, 103.6), 8.0, mat("ink_white"), font=font("bold"))
    p.box(f"{key}_window", u0 + w_ / 2 - 12, v0 + h_ / 2 + 12, 102.6, 24, 15, 1.0, mat("hole"), round=2.0)
    p.box(f"{key}_flag", u0 + w_ / 2 - 8, v0 + h_ / 2 + 15, 103.4, 16, 9, 0.6, mat("wirenut_orange"), round=1.0)
    _label(p, f"{key}_label", u0 + w_ / 2, v0 + h_ / 2 - 17, 103.0, (tag, "Coil 120 V"), w_ - 34.0, 34.0, size=6.4)
    return poles


def _overload(p, key, poles, fla):
    """The overload under a contactor, its load terminals at the bottom; returns their v."""
    black, tin, cu = mat("phenolic_black"), mat("tin"), mat("copper")
    u0, w_ = poles[0] - 22.0, poles[2] - poles[0] + 44.0
    p.box(f"{key}_body", u0, 956, 4.0, w_, 140, 70.0, black, round=5.0, segments=3)
    p.box(f"{key}_face", u0 + 7, 1028, 72.0, w_ - 14, 62, 5.0, mat("abs_charcoal"), round=2.0)
    p.cyl(f"{key}_dial", (u0 + 30, 1060, 77.0), "w", 15.0, 5.0, mat("abs_white"), segments=36, chamfer=1.0)
    p.obox(f"{key}_dial_slot", (u0 + 30, 1060, 82.4), (0.75, 0.66, 0), (-0.66, 0.75, 0), (21.0, 3.0, 0.8), mat("hole"))
    p.text(f"{key}_fla", fla, (u0 + 30, 1037, 77.6), 7.4, mat("ink_white"), font=font("bold"))
    p.cyl(f"{key}_reset", (u0 + w_ - 30, 1060, 77.0), "w", 10.0, 12.0, mat("din_blue"), segments=28, chamfer=1.5)
    p.text(f"{key}_reset_t", "RESET", (u0 + w_ - 30, 1037, 77.6), 7.0, mat("ink_white"), font=font("bold"))
    p.text(f"{key}_name", "OL  CLASS 20", (u0 + w_ / 2, 1080, 77.6), 7.0, mat("ink_white"), font=font("bold"))
    for k, u in enumerate(poles):
        p.box(f"{key}_link_{k}", u - 6, 1092, 54.0, 12, 80, 5.0, cu, round=1.0)
        p.box(f"{key}_well_{k}", u - 16, 958, 73.0, 32, 36, 1.2, mat("hole"), round=2.5)
        p.box(f"{key}_pad_{k}", u - 11, 964, 74.0, 22, 24, 3.0, tin, round=1.0)
        p.screw(f"{key}_screw_{k}", (u, 976.0, 77.0), r=7.5, head="pan", drive="combo")
    return 976.0


def build(collection, mark):
    f = kit.Frame((4.97, -6.6, 0.18), right=(-1, 0, 0), up=(0, 0, 1))
    p = kit.Part("mcc", "ch_mcc", f, collection)
    paint, zinc, black, tin, cu = mat("steel_painted_grey"), mat("zinc"), mat("phenolic_black"), mat("tin"), mat("copper")
    # the section: the back pan, the open bucket's shelves, the shut doors above and below
    p.box("pan", 10, 20, -4.0, 700, 2100, 4.0, mat("abs_white"), round=0.5)
    p.box("shelf_top", 10, 1478, 0, 700, 10, 152.0, paint, round=1.5)
    p.box("shelf_bot", 10, 648, 0, 700, 10, 152.0, paint, round=1.5)
    for k, u in enumerate((10.0, 700.0)):
        p.box(f"wall_{k}", u, 658, 0, 10, 820, 150.0, paint, round=1.5)
    _door(p, "chwp", 1492.0, 2120.0, "CHWP-1", "CHILLED WATER PUMP  25 HP", True)
    _door(p, "cwp", 40.0, 644.0, "CWP-1", "CONDENSER WATER PUMP  40 HP", True)
    # ---------------------------------------------------------------- the open bucket's nameplate
    p.box("tag", 196, 1424, 0.2, 340, 44, 2.0, mat("abs_black"), round=1.0)
    p.text("tag_t", "CT-1  COOLING TOWER FAN   30 HP  480 V", (366, 1446, 2.6), 13.0, mat("ink_white"), font=font("bold"))
    # ---------------------------------------------------------------- the motor circuit protector
    p.box("mcp_base", 66, 1140, 0, 168, 256, 24.0, mat("abs_charcoal"), round=3.0)
    p.box("mcp_body", 72, 1150, 4.0, 156, 236, 80.0, black, round=6.0, segments=3)
    p.box("mcp_cover", 80, 1196, 82.0, 140, 144, 10.0, mat("abs_charcoal"), round=3.0)
    p.box("mcp_slot", 136, 1248, 91.6, 28, 72, 0.6, mat("hole"), round=2.0)
    p.box("mcp_handle", 128, 1288, 92.0, 44, 30, 34.0, mat("abs_black"), round=6.0)
    p.text("mcp_on", "I ON", (196, 1304, 92.6), 9.0, mat("ink_white"), font=font("bold"))
    p.text("mcp_off", "O OFF", (196, 1258, 92.6), 9.0, mat("ink_white"), font=font("bold"))
    _label(p, "mcp_lbl", 150.0, 1222.0, 92.2, ("CB-CT1  MCP", "50 A  600 V  3~"), 112.0, 30.0, size=6.0)
    for k, u in enumerate((98.0, 150.0, 202.0)):
        for end_, v in (("line", 1368.0), ("load", 1168.0)):
            p.box(f"mcp_well_{end_}{k}", u - 18, v - 16, 83.0, 36, 32, 1.2, mat("hole"), round=2.5)
            p.box(f"mcp_pad_{end_}{k}", u - 11, v - 11, 84.0, 22, 22, 3.0, tin, round=1.0)
            p.screw(f"mcp_screw_{end_}{k}", (u, v, 87.0), r=7.5, head="pan", drive="combo")
        p.wire(f"mcp_line_{k}", [(u, 1374, 92.0), (u, 1396, 96.0), (u, 1416, 60.0), (u, 1424, -6.0)], 13.0, "black")
        p.cyl(f"mcp_line_tape_{k}", (u, 1392.0, 95.4), (0, 1, 0), 7.0, 11.0, mat(f"wire_{PHASE[k]}"), segments=24)
    # ---------------------------------------------------------------- the two contactors, interlocked, each with its overload
    low = _contactor(p, "ml", 262.0, 1150.0, 112.0, 214.0, "LOW  K-L")
    high = _contactor(p, "mh", 392.0, 1150.0, 112.0, 214.0, "HIGH  K-H")
    p.box("interlock", 372.0, 1216.0, 4.0, 22, 74, 60.0, mat("abs_grey"), round=2.0)
    p.text("interlock_t", "INTERLOCK", (383.0, 1253.0, 64.6), 5.2, mat("ink_black"), font=font("bold"), rot_deg=90)
    # the protector feeds the low contactor's line terminals; the high one's are jumpered from them
    for k, u in enumerate((98.0, 150.0, 202.0)):
        pu = low[k]
        p.wire(f"jump_{k}", [(u, 1166, 92.0), (u, 1128 - k * 12, 96.0), (u + 26, 1112 - k * 12, 76.0), (232 + k * 7, 1150 + k * 5, 46.0),
                             (236 + k * 7, 1366 + k * 9, 46.0), (pu - 10, 1386 + k * 7, 60.0), (pu, 1347, 66.0)], 9.0, "black")
        p.wire(f"bridge_{k}", [(pu + 7, 1347, 66.0), (pu + 14, 1392 + k * 9, 44.0), (high[k] - 14, 1392 + k * 9, 44.0), (high[k], 1347, 66.0)], 8.0, "black")
    mark("ampTower", p.f.P(98.0 + 52.0, 1116.0, 96.0))
    for key, poles, fla, names, pid, du in (("oll", low, "FLA 14 A", ("T1", "T2", "T3"), "tl", -8.0), ("olh", high, "FLA 40 A", ("T11", "T12", "T13"), "tw", 8.0)):
        v = _overload(p, key, poles, fla)
        for k, u in enumerate(poles):
            p.text(f"{key}_t_{k}", names[k], (u, 1006.0, 74.6), 9.0, mat("ink_white"), font=font("bold"))
            mark(f"{pid}{k + 1}", p.f.P(u, v, 88.0))
            p.wire(f"{key}_load_{k}", [(u, 962, 82.0), (u, 930, 88.0), (u + du * 0.4, 840, 76.0), (u + du, 760, 50.0), (u + du * 1.4, 690, 30.0), (u + du * 1.6, 660, 24.0)], 9.0 if pid == "tl" else 12.0, "black")
            p.cyl(f"{key}_tape_{k}", (u, 928.0, 88.0), (0, -1, -0.05), 5.4 if pid == "tl" else 6.8, 12.0, mat(f"wire_{PHASE[k]}"), segments=24)
    # ---------------------------------------------------------------- control: transformer, fuse, relay, pilot terminals
    XF.build(kit.Frame(p.f.P(584.0, 1330.0, 2.0), right=(-1, 0, 0), up=(0, 0, 1)), "CPT_CT", wired=False, collection=p.coll, va=75)
    p.box("fu_holder", 650, 1284, 0, 34, 96, 44.0, mat("abs_grey"), round=2.5)
    p.cyl("fu_cart", (657, 1300, 46.0), "v", 7.0, 62.0, mat("label_white"), segments=24)
    for v in (1300.0, 1354.0):
        p.cyl(f"fu_cap_{int(v)}", (657, v, 46.0), "v", 7.4, 9.0, mat("brass"), segments=24)
    p.text("fu_lbl", "FU  1 A", (657, 1270, 1.0), 8.0, mat("ink_black"), font=font("bold"))
    p.box("cr_rail", 516, 1170, 0, 176, 34, 5.0, zinc, round=0.5)
    RL.build(kit.Frame(p.f.P(548.0, 1150.0, 5.0), right=(-1, 0, 0), up=(0, 0, 1)), "CR_CT", wired=False, collection=p.coll, kind="ice")
    p.text("cr_lbl", "CR1  BAS START", (606, 1118, 1.0), 8.0, mat("ink_black"), font=font("bold"))
    p.box("tb_rail", 514, 1036, 0, 182, 34, 5.0, zinc, round=0.5)
    for k, lbl in enumerate(("1", "2", "3", "4", "5", "6", "X2", "G")):
        u = 517.0 + k * 22.0
        body = mat("din_green_yellow") if lbl == "G" else mat("din_grey")
        p.box(f"ct_tb_{k}", u, 1018, 5.0, 20, 72, 34.0, body, round=1.5)
        for v in (1028.0, 1080.0):
            p.screw(f"ct_tb_s_{k}_{int(v)}", (u + 10, v, 39.0), r=5.0, head="pan", drive="combo")
        p.box(f"ct_tb_m_{k}", u + 2, 1043, 38.5, 16, 22, 1.4, mat("abs_white"), round=0.4)
        p.text(f"ct_tb_t_{k}", lbl, (u + 10, 1054, 40.4), 8.0, mat("ink_black"), font=font("bold"))
        colour = "green" if lbl == "G" else ("white" if lbl == "X2" else "red")
        p.wire(f"ct_tb_w_{k}", [(u + 10, 1018, 22.0), (u + 10, 990, 28.0), (u + 10, 956, 22.0)], 3.2, colour)
    for k, (a, b) in enumerate(((566.0, 517.0), (540.0, 561.0), (614.0, 605.0))):
        p.wire(f"ctl_run_{k}", [(a, 1300 - k * 8, 40.0), (a - 10, 1260 - k * 8, 30.0), (512 + k * 4, 1220, 20.0), (512 + k * 4, 1114, 18.0), (b + 10, 1094, 30.0), (b + 10, 1088, 30.0)], 3.2, "red")
    p.wire("coil_a1", [(504, 1290, 44.0), (512, 1270, 50.0), (510, 1150, 40.0), (530, 1120, 36.0), (549, 1092, 30.0)], 3.2, "red")
    p.wire("coil_a2", [(504, 1264, 40.0), (509, 1250, 46.0), (508, 1140, 36.0), (640, 1114, 30.0), (671, 1092, 30.0)], 3.2, "white")
    # ---------------------------------------------------------------- ground bar, the wireway, a warning
    p.box("gnd", 500, 724, 0, 160, 22, 16.0, cu, round=1.0)
    for k in range(6):
        p.screw(f"gnd_s_{k}", (514.0 + k * 26.0, 735.0, 16.0), r=7.0, head="pan", drive="combo", material="brass")
    p.wire("gnd_w", [(514, 724, 12.0), (500, 690, 18.0), (470, 662, 14.0)], 8.0, "green")
    p.text("gnd_t", "GND", (580, 762, 1.0), 12.0, mat("ink_black"), font=font("bold"))
    _slot_duct(p, "ww", 24, 668, 34, 790, vertical=True)
    _slot_duct(p, "ww_ctl", 514, 930, 184, 34)
    _label(p, "warn", 160.0, 900.0, 1.0, ("WARNING", "Arc flash and shock hazard.", "480 V. Appropriate PPE required."), 170.0, 84.0, paper="label_yellow", size=8.6)
    _hex(p, "door_ground", 676, 690, 2.0, r=7.0, h=5.0, m="brass")
    return p
