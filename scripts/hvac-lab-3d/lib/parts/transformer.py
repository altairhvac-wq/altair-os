"""
Class 2 control transformer, 40 VA, 120/208/240 V primary to 24 VAC, foot and hub mount: the transformer in every
condensing unit, furnace, gas pack and boiler. Built to the Functional Devices TR40VA040 (2.728 x 2.171 x 2.890 in with
its 1/2 in NPT hub; screw-terminal secondary; primary leads Org 240, Red 208, Wht 120, Blk common, 8 in long with a
1/2 in strip) [REFERENCES S17 p.1]:

- the laminated E-I core, every lamination's edge showing on its sides;
- the coil's end turns standing out of the core front and back, wrapped in yellow insulating tape, with the rating label;
- the stamped steel frame and its slotted mounting feet;
- the 1/2 in threaded hub under the core, the four primary leads coming out of it;
- the secondary's terminal block on top, two binding-head screws, each with a quick-connect tab: COM and 24V.

Terminals (meter spots): "24V" and "COM" (the screws), and the primary leads' bare ends BLK, WHT, RED, ORG.

  build(frame, pid, wired=False, used=("BLK", "WHT")) -> kit.Part      frame origin: bottom centre of the mounting feet
  wired=True: R (red) on 24V and C (blue) on COM in 18 AWG; the primary leads not used get a wire nut each.
"""
from mathutils import Vector

from . import kit
from .kit import mat

LEADS = (("BLK", "black", "COMMON"), ("WHT", "white", "120 V"), ("RED", "red", "208 V"), ("ORG", "orange", "240 V"))


def build(frame, pid="T1", wired=False, collection=None, used=("BLK", "WHT")):
    p = kit.Part(pid, "transformer_40va", frame, collection)
    steel = mat("steel_painted_grey")
    lam = mat("silicon_steel")
    tape = mat("label_yellow")
    # ---------------------------------------------------------------- mounting feet and frame
    U0, U1, V0, V1, W0, W1 = -28.5, 28.5, 14.0, 62.0, 9.0, 35.0
    for sx in (-1, 1):
        # the foot: a flange flat on the panel with its slot, and the strap up the core's side
        p.box(f"foot_{sx}", sx * 36.5 - 7.0, 0.0, 0.0, 14.0, 76.0, 1.4, mat("zinc"), round=0.4)
        p.box(f"foot_slot_{sx}_lo", sx * 36.5 - 2.4, 4.0, 1.3, 4.8, 8.0, 0.2, mat("hole"), round=2.3)
        p.box(f"foot_slot_{sx}_hi", sx * 36.5 - 2.4, 64.0, 1.3, 4.8, 8.0, 0.2, mat("hole"), round=2.3)
        p.box(f"strap_{sx}", (U1 if sx > 0 else U0 - 1.4), V0 - 2.0, 0.0, 1.4, V1 - V0 + 4.0, W1 + 1.0, steel, round=0.4)
        p.box(f"strap_flange_{sx}", (U1 + 1.4 if sx > 0 else U0 - 1.4 - 2.0), V0 - 2.0, 0.0, 2.0 if sx > 0 else 2.0, V1 - V0 + 4.0, 1.4, steel, round=0.3)
    # the clamp bands across the core's front, top and bottom edges
    for nm, vb in (("top", V1 - 6.0), ("bot", V0)):
        p.box(f"clamp_{nm}", U0 - 1.4, vb, W1, U1 - U0 + 2.8, 6.0, 1.2, steel, round=0.4)
        p.screw(f"clamp_screw_{nm}_l", (U0 + 4.0, vb + 3.0, W1 + 1.2), r=2.0, head="pan", drive="phillips", material="zinc")
        p.screw(f"clamp_screw_{nm}_r", (U1 - 4.0, vb + 3.0, W1 + 1.2), r=2.0, head="pan", drive="phillips", material="zinc")
    # ---------------------------------------------------------------- the laminated core
    p.box("core", U0, V0, W0, U1 - U0, V1 - V0, W1 - W0, lam, round=0.3)
    # every lamination's edge on the sides, top and bottom (0.5 mm sheets)
    n = int((W1 - W0) / 0.9)
    edge = mat("steel_dark")
    for k in range(1, n):
        w = W0 + k * (W1 - W0) / n
        p.box(f"lam_l_{k}", U0 - 0.06, V0 + 0.6, w - 0.07, 0.1, V1 - V0 - 1.2, 0.14, edge)
        p.box(f"lam_r_{k}", U1 - 0.04, V0 + 0.6, w - 0.07, 0.1, V1 - V0 - 1.2, 0.14, edge)
        p.box(f"lam_t_{k}", U0 + 0.6, V1 - 0.04, w - 0.07, U1 - U0 - 1.2, 0.1, 0.14, edge)
    # ---------------------------------------------------------------- the coil's end turns, front and back
    for nm, w0, dw in (("front", W1 - 0.5, 8.5), ("back", W0 - 6.0, 6.5)):
        p.box(f"coil_{nm}", -19.0, V0 + 5.0, w0, 38.0, V1 - V0 - 10.0, dw, tape, round=3.4, segments=4)
    # the rating label on the front coil
    p.box("label", -15.0, 23.0, W1 + 7.95, 30.0, 30.0, 0.12, mat("label_white"), round=0.6)
    rows = (("CLASS 2 TRANSFORMER", 1.6, "bold"), ("40 VA", 3.0, "bold"), ("PRI 120 / 208 / 240 V  50/60 Hz", 1.25, "narrow"),
            ("SEC 24 VAC", 1.9, "bold"), ("BLK COM  WHT 120  RED 208  ORG 240", 1.05, "narrow"), ("THERMALLY PROTECTED", 1.1, "narrow"))
    vv = 49.6
    for k, (body, sz, f) in enumerate(rows):
        vv -= sz * 1.0 + 2.2
        p.text(f"lbl_row_{k}", body, (0, vv, W1 + 8.1), sz, mat("ink_black"), extrude=0.02, font=kit.font(f))
    # ---------------------------------------------------------------- the 1/2 in hub and its locknut, the leads out of it
    HU, HW = 0.0, (W0 + W1) / 2
    p.cyl("hub_boss", (HU, V0 - 0.1, HW), (0, -1, 0), 12.5, 2.5, steel, segments=6)
    p.cyl("hub_thread", (HU, V0 - 2.5, HW), (0, -1, 0), 10.6, 9.0, mat("zinc"), segments=40)
    for k in range(8):
        p.cyl(f"hub_thread_ring_{k}", (HU, V0 - 3.2 - k * 1.05, HW), (0, -1, 0), 10.75, 0.35, mat("steel_dark"), segments=40)
    p.cyl("hub_locknut", (HU, V0 - 5.0, HW), (0, -1, 0), 15.0, 2.6, mat("zinc"), segments=8)
    p.cyl("hub_bushing", (HU, V0 - 11.4, HW), (0, -1, 0), 8.2, 1.4, mat("abs_black"), segments=32)
    lead_ends = {}
    for k, (name, colour, _) in enumerate(LEADS):
        du = (-4.5, -1.5, 1.5, 4.5)[k]
        start = Vector((HU + du, V0 - 11.0, HW))
        end = Vector((HU + du * 7.0 + (6 if k > 1 else -6), V0 - 48.0 - (k % 2) * 6.0, HW + 6.0 + k * 1.5))
        mid = Vector((HU + du * 2.2, V0 - 26.0, HW + 2.0))
        p.wire(f"lead_{name}", [start, mid, end], 2.2, colour)
        # the 1/2 in strip: bare tinned copper
        d = (end - mid).normalized()
        p.cyl(f"lead_bare_{name}", end, d, 0.62, 12.7, mat("copper"), segments=12)
        tip = end + d * 12.7
        p.term(name, tuple(tip), kind="lead")
        lead_ends[name] = (end, d)
        if wired and name not in used:
            # a wire nut over the unused tap's bare end
            p.cyl(f"wirenut_{name}", end - d * 1.0, d, 5.6, 16.0, mat("label_yellow"), segments=12, r2=3.2)
            p.cyl(f"wirenut_cap_{name}", end + d * 15.0, d, 3.2, 2.0, mat("label_yellow"), segments=12, r2=2.2)
    # ---------------------------------------------------------------- the secondary terminal block on top
    tb = mat("abs_black")
    p.box("tb_base", -22.0, V1 + 0.2, 15.0, 44.0, 12.0, 18.5, tb, round=1.0)
    p.box("tb_barrier", -1.0, V1 + 0.2, 15.0, 2.0, 15.0, 20.5, tb, round=0.5)
    for k, (name, u) in enumerate((("COM", -10.5), ("24V", 10.5))):
        vc = V1 + 7.4
        p.box(f"tb_saddle_{name}", u - 5.0, vc - 4.3, 33.4, 10.0, 8.6, 0.9, mat("tin"), round=0.3)
        p.cyl(f"tb_shank_{name}", (u, vc, 33.0), "w", 1.9, 1.6, mat("zinc"), segments=16)
        p.screw(f"tb_screw_{name}", (u, vc, 34.3), r=3.4, head="binding", drive="combo", material="zinc")
        p.term(name, (u, vc, 36.6))
        # a quick-connect tab beside each screw, pointing up
        p.qc_tab(f"tb_qc_{name}", Vector((u + (-6.8 if u < 0 else 6.8), V1 + 12.2, 26.0)), (0, 1, 0), (0, 0, 1), length=7.9)
        p.text(f"tb_lbl_{name}", name, (u, V1 + 1.55, 33.55), 1.9, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
    if wired:
        for name, u, colour in (("COM", -10.5, "blue"), ("24V", 10.5, "red")):
            vc = V1 + 7.4
            p.cyl(f"sec_bare_{name}", (u, vc - 1.0, 33.9), (0, 1, 0), 0.55, 8.0, mat("copper"), segments=12)
            s0 = Vector((u, vc + 6.5, 34.3))
            p.wire(f"sec_w_{name}", [s0, s0 + Vector((0, 8, 3)), s0 + Vector((-6 if u < 0 else 6, 26, 10)), s0 + Vector((-14 if u < 0 else 14, 55, 6))], 1.25, colour)
    return p
