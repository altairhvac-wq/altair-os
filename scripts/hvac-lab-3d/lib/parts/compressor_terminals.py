"""
Three-phase scroll compressor's terminal box, cover off: where the tech checks the windings (T1-T2, T2-T3, T1-T3 ohms,
each to ground) and the voltage at the motor. The compressor shell (a slice of its steel can, painted black), the
terminal box welded to it, inside it the glass-sealed terminal (the Fusite: three pins in a triangle through a steel
plate) under a moulded terminal block marked T1 T2 T3, each pin's #10 stud with the leads' ring terminals and a nut, the
ground screw (green) beside it. A 3-phase compressor's T1 T2 T3 are wired L1 L2 L3 in order through the contactor; swap
any two and it runs backward (loud, no pressure difference) [standard practice: Copeland scroll rotation note].

Terminals (meter spots): T1 T2 T3 (the stud nuts), GND (the ground screw), and SHELL (bare metal on the can).

  build(frame, pid, wired=False, volts=460) -> kit.Part      frame origin: the box's back centre, on the shell
"""
import math
from mathutils import Vector

from . import kit
from .kit import mat
from .contactor import phase_colours


def build(frame, pid="COMP1", wired=False, collection=None, volts=460):
    p = kit.Part(pid, "compressor_terminals_3ph", frame, collection)
    shell = mat("steel_painted_black")
    # a slice of the shell: radius 120 mm, its axis along v behind the box
    R = 120.0
    p.wrapped_panel("shell", -70.0, 70.0, R, 0.0, 70.0, shell, thick=3.0, segments=40)
    # the frame origin sits on the shell's surface: shift the shell back so its face passes through w = 0
    for o in p.objects[-1:]:
        o.location = o.location - (frame.w * (R + 3.0) * kit.MM)
    # the terminal box: welded steel box, its open front, gasket lip
    bw, bh, bd = 70.0, 62.0, 42.0
    for nm, (u0, v0, w0, du, dv, dw) in {
        "box_back": (-bw / 2, -bh / 2, 0, bw, bh, 2.0), "box_l": (-bw / 2, -bh / 2, 0, 2.0, bh, bd), "box_r": (bw / 2 - 2.0, -bh / 2, 0, 2.0, bh, bd),
        "box_t": (-bw / 2, bh / 2 - 2.0, 0, bw, 2.0, bd), "box_b": (-bw / 2, -bh / 2, 0, bw, 2.0, bd)}.items():
        p.box(nm, u0, v0, w0, du, dv, dw, shell, round=0.6)
    # the gasket round the box's open mouth (the cover is off)
    g = mat("rubber_black")
    p.box("gasket_t", -bw / 2 - 0.5, bh / 2 - 2.5, bd - 0.4, bw + 1.0, 3.0, 1.4, g, round=0.5)
    p.box("gasket_b", -bw / 2 - 0.5, -bh / 2 - 0.5, bd - 0.4, bw + 1.0, 3.0, 1.4, g, round=0.5)
    p.box("gasket_l", -bw / 2 - 0.5, -bh / 2 - 0.5, bd - 0.4, 3.0, bh + 1.0, 1.4, g, round=0.5)
    p.box("gasket_r", bw / 2 - 2.5, -bh / 2 - 0.5, bd - 0.4, 3.0, bh + 1.0, 1.4, g, round=0.5)
    p.cyl("conduit_ko", (0, -bh / 2, bd * 0.55), "v", 10.5, 2.2, mat("hole"), segments=28)
    # the fusite plate and the three pins in their glass
    p.cyl("fusite_plate", (0, 4.0, 2.0), "w", 19.0, 3.0, mat("steel_dark"), segments=40)
    pins = {}
    for k, ang in enumerate((210.0, 90.0, 330.0)):
        a = math.radians(ang)
        pu, pv = math.cos(a) * 11.0, 4.0 + math.sin(a) * 11.0
        p.cyl(f"glass_{k}", (pu, pv, 5.0), "w", 4.0, 1.2, mat("label_white"), segments=24)
        pins[k] = (pu, pv)
    # the terminal block over the pins: black, T1 T2 T3 moulded, a stud up through each
    p.cyl("tblock", (0, 4.0, 6.0), "w", 22.5, 12.0, mat("phenolic_black"), segments=48)
    studs = {}
    for k, name in enumerate(("T1", "T2", "T3")):
        pu, pv = pins[k]
        p.cyl(f"stud_{name}", (pu, pv, 18.0), "w", 2.4, 10.0, mat("tin"), segments=16)
        p.cyl(f"washer_{name}", (pu, pv, 18.0), "w", 5.2, 0.8, mat("zinc"), segments=24)
        p.text(f"lbl_{name}", name, (pu + (0 if k == 1 else (-0.5 if k == 0 else 0.5)) * 9.0, pv - (6.5 if k != 1 else -6.5), 18.02), 2.6, mat("ink_white"), extrude=0.03, font=kit.font("bold"))
        studs[name] = Vector((pu, pv, 18.0))
    p.screw("gnd_screw", (bw / 2 - 10.0, -bh / 2 + 10.0, 2.0), r=3.4, head="pan", drive="combo", material="zinc")
    p.cyl("gnd_screw_green", (bw / 2 - 10.0, -bh / 2 + 10.0, 2.05), "w", 3.5, 0.3, mat("wire_green"), segments=24)
    p.term("GND", (bw / 2 - 10.0, -bh / 2 + 10.0, 5.0))
    p.box("bare_patch", -bw / 2 - 14.0, -12.0, -0.3, 8.0, 10.0, 0.4, mat("zinc"), round=0.8)
    p.term("SHELL", (-bw / 2 - 10.0, -7.0, 0.3))
    cols = phase_colours(3, volts)
    for k, name in enumerate(("T1", "T2", "T3")):
        s = studs[name]
        top = s + Vector((0, 0, 0.8))
        if wired:
            # the lead's ring terminal on the stud, its nut on top, the lead out the knockout below
            p.cyl(f"ring_{name}", top, "w", 4.6, 0.8, mat("tin"), segments=24)
            p.cyl(f"nut_{name}", top + Vector((0, 0, 0.8)), "w", 4.0, 3.2, mat("zinc"), segments=6)
            p.term(name, tuple(top + Vector((0, 0, 4.2))))
            d = Vector((0, -1, 0))
            barrel = top + Vector((0, -6.5, 0.4))
            p.cyl(f"ring_barrel_{name}", barrel, d, 2.4, 7.0, mat("tin"), segments=16)
            p.cyl(f"ring_insul_{name}", barrel + d * 6.5, d, 3.0, 6.5, mat("wire_yellow"), segments=16, r2=2.7)
            st = barrel + d * 13.0
            p.wire(f"lead_{name}", [st, st + Vector((0, -6, 2)), Vector((s.x * 0.3, -bh / 2 + 4.0, bd * 0.55)), Vector((s.x * 0.3, -bh / 2 - 40.0, bd * 0.55))], 4.6, cols[k])
        else:
            p.cyl(f"nut_{name}", top, "w", 4.0, 3.2, mat("zinc"), segments=6)
            p.term(name, tuple(top + Vector((0, 0, 3.4))))
    return p
