"""
A 3-phase compressor circuit assembled from the library, to prove the parts work together and the phasing reads right:
field supply in, the Class CC fuse block, the 3-pole contactor, out to the compressor's T1 T2 T3; every phase one
colour from end to end (480 V: L1 brown, L2 orange, L3 yellow), each conductor numbered at both ends, the contactor's
coil on the 24 V control wiring (red / blue), the panel's ground. Swap any two phases and the colours show it.

  blender -b --factory-startup --python assembly_3ph.py -- <out.png> [samples] [volts]
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
samples = int(args[1]) if len(args) > 1 else 96
volts = int(args[2]) if len(args) > 2 else 460

from mathutils import Vector  # noqa: E402
from parts import kit, studio, fuse_block, contactor, compressor_terminals  # noqa: E402
from parts.contactor import phase_colours  # noqa: E402

sc = studio.empty_scene()
studio.setup(sc, samples=samples, res=(1600, 2000))
M = kit.MM
# the back panel: galvanised sheet, the parts on it (panel face at y = 0, parts facing -y)
pan = kit.Part("PANEL", "panel", kit.Frame((0, 0, 0)))
pan.box("backpan", -160, 0, -4, 320, 520, 2.0, kit.mat("zinc"), round=1.0)
fb = fuse_block.build(kit.Frame((0, -0.0, 0.40)), pid="FB1", poles=3, volts=volts)
k1 = contactor.build(kit.Frame((0, -0.0, 0.215)), pid="K1", poles=3, volts=volts)
ct = compressor_terminals.build(kit.Frame((0, -0.0, -0.03)), pid="COMP1", wired=False, volts=volts)
# the harness lives in world millimetres
h = kit.Part("HARNESS", "harness", kit.Frame((0, 0, 0), right=(1, 0, 0), up=(0, 0, 1)))


def mm(p):
    """A world point (metres) in the harness's millimetres (u = x, v = z, w = -y)."""
    return Vector((p.x / M, p.z / M, -p.y / M))


cols = phase_colours(3, volts)
for k in range(3):
    n = k + 1
    col = cols[k]
    g = 5.6
    # field supply down from the top into the fuse block's line lug
    a = mm(fb.terms[f"L{n}"]) + Vector((0, 6.0, -7.0))
    h.wire(f"sup_{n}", [a + Vector((0, 260, 30)), a + Vector((0, 120, 18)), a + Vector((0, 30, 6)), a], g, col)
    h.sleeve(f"num_sup_{n}", a + Vector((0, 14, 0)), "v", g, f"L{n}")
    # fuse load lug down to the contactor's line screw
    b0 = mm(fb.terms[f"T{n}"]) + Vector((0, -6.0, -7.0))
    b1 = mm(k1.terms[f"L{n}"]) + Vector((0, 8.0, -4.5))
    h.wire(f"fb_k_{n}", [b0, b0 + Vector((0, -14, 4)), b1 + Vector((0, 22, 8)), b1], g, col)
    h.sleeve(f"num_fbk_{n}", b0 + Vector((0, -16, 2.5)), "-v", g, f"{10 + n}")
    # contactor load screw down to the compressor's stud
    c0 = mm(k1.terms[f"T{n}"]) + Vector((0, -8.0, -4.5))
    c1 = mm(ct.terms[f"T{n}"]) + Vector((0, 0, 2.0))
    h.wire(f"k_comp_{n}", [c0, c0 + Vector((0, -20, 6)), c1 + Vector((0, 60, 40)), c1 + Vector((0, 14, 10)), c1], g, col)
    h.sleeve(f"num_kc_{n}", c0 + Vector((0, -22, 4.5)), "-v", g, f"T{n}")
    h.cyl(f"ring_{n}", c1, "w", 4.6, 0.8, kit.mat("tin"), segments=24)
# the coil: red 24 V from the controller, blue common
for j, col in enumerate(("red", "blue")):
    t = mm(k1.terms[f"A{j + 1}"])
    end = t + Vector((0, -10.2, 0))
    h.female_disconnect(f"coil_{j}", t, (0, -1, 0), (0, 0, 1), colour="red", wire_colour=col, gauge=1.9,
                        lead=[end + Vector((14 + j * 4, -10, 4)), end + Vector((70, -20, 10)), end + Vector((150, -10, 12))])
# ground from the compressor's green screw to the panel
gpt = mm(ct.terms["GND"])
h.wire("gnd", [gpt, gpt + Vector((20, 10, 15)), gpt + Vector((120, 40, 4)), Vector((150, gpt.y + 60, 0))], 4.0, "green")

objs = pan.objects + fb.objects + k1.objects + ct.objects + h.objects
studio.stage(objs, view="close", frame_objs=fb.objects + k1.objects + ct.objects, margin=1.0)
studio.render(out)
