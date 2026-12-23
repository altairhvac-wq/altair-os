"""
Class 2 control transformer, foot and hub mount, built to the Functional Devices drawings and photo [REFERENCES S17,
S19, S20]:

  va  model       dimensions (in, with the 1/2 in hub)   primary leads                           secondary
  40  TR40VA040   2.728 x 2.171 x 2.890                  Org 240, Red 208, Wht 120, Blk common   two screw terminals
  75  TR75VA005   3.880 x 2.515 x 3.030                  + Gry 480                               two screw terminals and
                                                                                                 the push-to-reset breaker

The way the real one is put together: the laminated core as a band across the middle (its sheets' edges showing on
the top and the sides), drawn steel end bells over the coil's ends left and right, held by four through bolts; the
1/2 in NPT hub on the left end bell with the primary leads out of it (8 in, 1/2 in strip); the secondary's two screws
on a black plate on the right end bell; the steel foot under it with four mounting slots (0.320 x 0.175 in on a
1.995 x 1.792 in pattern for the 40 VA); the label on top.

Mounted the way it sits in a unit: the foot against the panel (w = 0), the label facing out. Length (hub to terminals)
along u, width along v.

Terminals (meter spots): "24V" and "COM" (secondary screws), the primary leads' bare ends BLK WHT RED ORG (GRY), "CB"
(the breaker's button, 75 VA).

  build(frame, pid, wired=False, va=40, used=("BLK", "WHT")) -> kit.Part     frame origin: the foot's centre, panel side
"""
from mathutils import Vector

from . import kit
from .kit import mat

IN = 25.4
SPEC = {40: dict(L=2.55, Wd=2.171, Ht=2.890, band=1.215, slots=(1.995, 1.792), model="TR40VA040", pri="240/208/120 V"),
        75: dict(L=3.40, Wd=2.515, Ht=3.030, band=1.62, slots=(2.70, 2.05), model="TR75VA005", pri="480/240/208/120 V")}
LEADS40 = (("ORG", "orange"), ("RED", "red"), ("WHT", "white"), ("BLK", "black"))
LEADS75 = (("GRY", "grey"),) + LEADS40


def build(frame, pid="T1", wired=False, collection=None, va=40, used=("BLK", "WHT")):
    sp = SPEC[va]
    L, Wd, Ht, band = sp["L"] * IN, sp["Wd"] * IN, sp["Ht"] * IN, sp["band"] * IN
    p = kit.Part(pid, f"transformer_{va}va", frame, collection)
    zinc, steel, lam = mat("zinc"), mat("can_aluminium"), mat("silicon_steel")
    hl, hv = L / 2, Wd / 2
    # ---------------------------------------------------------------- the foot, its slots, its turned-up ends
    p.box("foot", -hl, -hv, 0, L, Wd, 1.5, zinc, round=0.5)
    sx, sy = sp["slots"][0] * IN / 2, sp["slots"][1] * IN / 2
    for (u, v) in ((-sx, -sy), (sx, -sy), (-sx, sy), (sx, sy)):
        p.box(f"foot_slot_{u:.0f}_{v:.0f}", u - 4.1, v - 2.2, 1.45, 8.1, 4.4, 0.2, mat("hole"), round=2.1)
    for su in (-1, 1):
        p.box(f"foot_lug_{su}", su * band / 2 - (2.0 if su > 0 else 0.0), -hv, 1.5, 2.0, Wd, 8.0, zinc, round=0.4)
    # ---------------------------------------------------------------- the laminated core, across the middle
    W0, W1 = 2.0, Ht - 1.0
    p.box("core", -band / 2, -hv, W0, band, Wd, W1 - W0, lam, round=0.4)
    n = int(band / 0.9)
    edge = mat("steel_dark")
    for k in range(1, n):
        u = -band / 2 + k * band / n
        p.box(f"lam_top_{k}", u - 0.06, -hv + 0.8, W1 - 0.05, 0.12, Wd - 1.6, 0.1, edge)
        p.box(f"lam_side_{k}", u - 0.06, -hv - 0.05, W0 + 1.0, 0.12, 0.1, W1 - W0 - 2.0, edge)
        p.box(f"lam_side2_{k}", u - 0.06, hv - 0.05, W0 + 1.0, 0.12, 0.1, W1 - W0 - 2.0, edge)
    # ---------------------------------------------------------------- the end bells over the coil's ends, through bolts
    bw, bh = Wd - 8.0, (W1 - W0) - 12.0
    bc = W0 + (W1 - W0) / 2
    for su, nm in ((-1, "hub"), (1, "term")):
        p.obox(f"bell_{nm}", (su * (band / 2 + (hl - band / 2) / 2), 0, bc), (1, 0, 0), (0, 1, 0), (hl - band / 2, bw, bh), steel, round=5.0, segments=4)
        for (v, w) in ((-hv + 4.5, W0 + 4.5), (hv - 4.5, W0 + 4.5), (-hv + 4.5, W1 - 4.5), (hv - 4.5, W1 - 4.5)):
            p.cyl(f"bolt_{nm}_{v:.0f}_{w:.0f}", (su * band / 2, v, w), (su, 0, 0), 2.6, 2.4, zinc, segments=6)
    # ---------------------------------------------------------------- the hub and the primary leads (left)
    hub_u = -hl
    p.cyl("hub_boss", (hub_u + 1.0, 0, bc), (-1, 0, 0), 11.5, 2.0, zinc, segments=32)
    p.cyl("hub_thread", (hub_u - 0.5, 0, bc), (-1, 0, 0), 10.6, 12.7, zinc, segments=40)
    for k in range(9):
        p.cyl(f"hub_ring_{k}", (hub_u - 2.0 - k * 1.25, 0, bc), (-1, 0, 0), 10.78, 0.4, mat("steel_dark"), segments=40)
    p.cyl("hub_locknut", (hub_u - 3.0, 0, bc), (-1, 0, 0), 15.5, 2.8, zinc, segments=8)
    leads = LEADS75 if va == 75 else LEADS40
    n = len(leads)
    for k, (name, colour) in enumerate(leads):
        dv = (k - (n - 1) / 2) * 2.5
        start = Vector((hub_u - 12.0, dv, bc + (k % 2) * 1.5 - 0.75))
        bend = Vector((hub_u - 40.0, dv * 3.0, bc - 6.0))
        end = Vector((hub_u - 85.0 - k * 6.0, dv * 6.0 - 10.0, bc - 26.0 - k * 2.0))
        p.wire(f"lead_{name}", [start, bend, end], 2.0, colour)
        d = (end - bend).normalized()
        p.cyl(f"lead_bare_{name}", end, d, 0.55, 12.7, mat("copper"), segments=12)
        p.term(name, tuple(end + d * 12.7), kind="lead")
        if wired and name not in used:
            p.cyl(f"wirenut_{name}", end - d * 1.0, d, 5.6, 16.0, mat("wirenut_orange" if name == "GRY" else "wirenut_yellow"), segments=12, r2=3.2)
            p.cyl(f"wirenut_cap_{name}", end + d * 15.0, d, 3.2, 2.0, mat("wirenut_orange" if name == "GRY" else "wirenut_yellow"), segments=12, r2=2.2)
    # ---------------------------------------------------------------- the secondary terminals (right end bell)
    tu = hl
    p.box("term_plate", tu, -11.0, bc - 13.0, 2.4, 22.0, 26.0, mat("phenolic_black"), round=0.8)
    terms = {}
    for k, (name, dw) in enumerate((("24V", 6.0), ("COM", -6.0))):
        c = Vector((tu + 2.4, 0.0, bc + dw))
        p.obox(f"term_saddle_{name}", c + Vector((0.4, 0, 0)), (0, 1, 0), (0, 0, 1), (8.0, 6.5, 0.8), mat("tin"), round=0.3)
        p.screw(f"term_screw_{name}", tuple(c + Vector((0.8, 0, 0))), r=3.0, head="binding", drive="combo", material="zinc", normal="u")
        terms[name] = c + Vector((3.2, 0, 0))
        p.term(name, tuple(terms[name]))
    # ---------------------------------------------------------------- the breaker (75 VA)
    if va == 75:
        # the breaker on the terminal end, beside the secondary's plate: its red push-to-reset button
        cbv, cbw = 14.5, bc + 8.0
        p.cyl("cb_body", (hl - 0.5, cbv, cbw), "u", 5.8, 3.5, mat("phenolic_black"), segments=24)
        p.cyl("cb_button", (hl + 3.0, cbv, cbw), "u", 3.3, 3.2, mat("ink_red"), segments=20, chamfer=0.6)
        p.text("cb_lbl", "RESET", (hl + 0.02, cbv, cbw - 8.0), 1.3, mat("ink_black"), extrude=0.02, font=kit.font("bold"))
        p.term("CB", (hl + 6.4, cbv, cbw), kind="button")
    # ---------------------------------------------------------------- the label on top
    lu0 = band / 2 + 1.0
    lw = hl - band / 2 - 4.0
    top = bc + bh / 2
    luc = (lu0 + hl) / 2 - 1.5
    p.box("label", luc - lw / 2, -bw / 2 + 4.0, top - 0.3, lw, bw - 8.0, 0.5, mat("label_white"), round=0.6)
    lc = Vector(((lu0 + hl) / 2 - 1.5, 0, top + 0.25))
    rows = (("Functional Devices", 1.6, "bold"), (sp["model"], 2.6, "bold"), (f"{va} VA  CLASS 2", 1.6, "bold"), (f"PRI {sp['pri']}", 1.15, "narrow"),
            ("SEC 24 VAC", 1.6, "bold"), ("50/60 Hz", 1.15, "narrow"))
    vv = bw / 2 - 7.5
    for k, (body, sz, f) in enumerate(rows):
        p.text(f"lbl_{k}", body, (lc.x, vv, lc.z), sz, mat("ink_black"), rot_deg=0, extrude=0.02, font=kit.font(f), face="w")
        vv -= sz * 1.0 + 2.2
    if wired:
        for name, colour in (("24V", "red"), ("COM", "blue")):
            t = terms[name]
            p.cyl(f"sec_bare_{name}", t + Vector((-1.6, 0, 0)), (0, 1, 0), 0.55, 6.0, mat("copper"), segments=10)
            s0 = t + Vector((-1.6, 5.5, 0))
            p.wire(f"sec_w_{name}", [s0, s0 + Vector((6, 6, 0)), s0 + Vector((30, 10, -8)), s0 + Vector((70, 12, -20))], 1.25, colour)
    return p
