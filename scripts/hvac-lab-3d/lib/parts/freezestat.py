"""
Low-limit controller ("freezestat"), Honeywell L482A, cover off: the coil-protection switch on every air handler with a
water coil. Built to its installation drawings [REFERENCES S38 p.1-2, Fig. 1 and 4]: the case 4 in wide x 4-11/16 in tall
x 2-3/32 in deep, the 7/8 in conduit hole with its knockout ring, the setpoint scale window and adjusting screw, the
PUSH TO RESET button, the 20 ft x 1/8 in sensing element leaving the bottom; and with the cover off, the switch's four
screw terminals: LINE 2 and LINE 1 at the top, M2 and M1 below. On a temperature drop LINE 1 - M1 closes and LINE 2 - M2
opens; reset is manual. (In the air handler: LINE 2 - M2 is the fan's safety, LINE 1 - M1 the alarm to the controller.)

Terminals (meter spots): LINE1 LINE2 M1 M2, and RESET (the button).

  build(frame, pid, wired=False, setpoint=38) -> kit.Part      frame origin: bottom centre of the case's back
"""
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
W, H, D = 4.0 * IN, (4 + 11 / 16) * IN, (2 + 3 / 32) * IN    # 101.6 x 119.1 x 53.2


def build(frame, pid="FZ1", wired=False, collection=None, setpoint=38):
    p = kit.Part(pid, "lowlimit_l482a", frame, collection)
    case = mat("steel_painted_grey")
    base = mat("phenolic_black")
    hw = W / 2
    # the case (its cover off: the base, the walls, the switch inside)
    p.box("back", -hw, 0, 0, W, H, 3.0, case, round=1.5)
    for nm, (u0, v0, du, dv) in {"l": (-hw, 0, 3.0, H), "r": (hw - 3.0, 0, 3.0, H), "t": (-hw, H - 3.0, W, 3.0), "b": (-hw, 0, W, 3.0)}.items():
        p.box(f"wall_{nm}", u0, v0, 0, du, dv, D, case, round=1.0)
    # the conduit hole (7/8 in) and its knockout ring, on the top
    p.cyl("conduit", (hw - 24.0, H - 0.2, D / 2), "v", 11.1, 0.4, mat("hole"), segments=32)
    p.cyl("knockout_ring", (hw - 24.0, H + 0.05, D / 2), "v", 13.9, 0.2, mat("steel_dark"), segments=36)
    # the switch: its black base, the snap switch, the four terminals with their legends
    p.box("switch_base", -hw + 8.0, 46.0, 3.0, W - 16.0, 60.0, 14.0, base, round=1.0)
    p.box("snap_switch", -18.0, 62.0, 17.0, 36.0, 26.0, 12.0, mat("abs_black"), round=1.2)
    p.text("switch_mark", "SPDT x2", (0, 76.0, 29.05), 2.0, mat("ink_white"), extrude=0.02, font=kit.font("bold"))
    terms = {}
    for name, u, v in (("LINE2", -26.0, 96.0), ("LINE1", 26.0, 96.0), ("M2", -26.0, 54.0), ("M1", 26.0, 54.0)):
        p.box(f"term_{name}", u - 7.0, v - 6.0, 17.0, 14.0, 12.0, 2.0, mat("brass"), round=0.4)
        p.screw(f"screw_{name}", (u, v, 19.0), r=3.6, head="binding", drive="combo", material="zinc")
        terms[name] = Vector((u, v, 21.6))
        p.term(name, tuple(terms[name]))
        p.text(f"lbl_{name}", name.replace("LINE", "LINE "), (u, v + (9.0 if v > 70 else -9.5), 17.05), 2.4, mat("ink_white"), extrude=0.02, font=kit.font("bold"))
    # setpoint scale window and its adjusting screw, the reset button, the model label
    p.box("scale_window", -hw + 10.0, 14.0, 17.0, 40.0, 14.0, 1.5, mat("label_white"), round=0.6)
    for k, t in enumerate((15, 25, 35, 45, 55)):
        p.box(f"scale_tick_{k}", -hw + 13.0 + k * 8.5, 22.0, 18.55, 0.4, 4.0, 0.05, mat("ink_black"))
        p.text(f"scale_num_{k}", str(t), (-hw + 13.2 + k * 8.5, 18.0, 18.55), 1.5, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    sp_u = -hw + 13.0 + (setpoint - 15) / 10.0 * 8.5
    p.box("scale_pointer", sp_u - 0.4, 20.0, 18.6, 0.8, 7.0, 0.1, mat("ink_red"))
    p.screw("adjust", (hw - 22.0, 21.0, 17.0), r=4.0, head="pan", drive="combo", material="zinc")
    p.cyl("reset", (hw - 12.0, 36.0, 3.0), "w", 6.0, 20.0, mat("ink_red"), segments=28, chamfer=1.0)
    p.text("reset_lbl", "PUSH TO RESET", (hw - 12.0, 26.5, 17.05), 1.4, mat("ink_white"), extrude=0.01, font=kit.font("bold"))
    p.term("RESET", (hw - 12.0, 36.0, 23.5), kind="button")
    p.box("label", -hw + 8.0, 33.0, 17.0, 44.0, 10.0, 0.15, mat("label_silver"), round=0.4)
    p.text("label_txt", f"L482A  LOW LIMIT  {setpoint}\u00b0F", (-hw + 30.0, 38.0, 17.2), 1.5, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    # the capillary (the 20 ft sensing element) out of the bottom, into the duct
    p.cyl("cap_gland", (-hw + 18.0, -4.0, D / 2), "v", 4.5, 4.5, mat("brass"), segments=16)
    p.wire("capillary", [Vector((-hw + 18.0, -4.0, D / 2)), Vector((-hw + 18.0, -30.0, D / 2)), Vector((-hw + 10.0, -60.0, D / 2 + 6.0)), Vector((-hw - 30.0, -80.0, 4.0))], 3.2, "copper", material=mat("copper"))
    if wired:
        # each conductor out of its clamp toward the nearer side wall, up the wall, across the top to the conduit
        for k, (name, colour) in enumerate((("LINE2", "red"), ("M2", "red"), ("LINE1", "red"), ("M1", "red"))):
            t = terms[name]
            side = -1 if t.x < 0 else 1
            bare0 = t + Vector((side * 3.0, 0, -2.6))
            p.cyl(f"bare_{name}", bare0, (side, 0, 0), 0.55, 6.0, mat("copper"), segments=10)
            s0 = bare0 + Vector((side * 6.0, 0, 0))
            wall = side * (hw - 6.0 - k * 0.8)
            p.wire(f"w_{name}", [s0, Vector((wall, t.y, 20.0)), Vector((wall, H - 8.0 - k * 1.2, 22.0)), Vector((hw - 24.0 - 3.0 + k * 1.5, H - 8.0 - k * 1.2, D / 2)),
                                 Vector((hw - 24.0 - 3.0 + k * 1.5, H + 40.0, D / 2))], 1.6, colour, poly=True)
    return p
