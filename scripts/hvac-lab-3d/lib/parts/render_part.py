"""
Renders one library part in the studio, for review.

  blender -b --factory-startup --python render_part.py -- <part> <out.png> [view] [samples] [wired]
  part: contactor | ...
"""
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))   # lib/, so "parts" is a package
args = sys.argv[sys.argv.index("--") + 1:]
name, out = args[0], args[1]
view = args[2] if len(args) > 2 else "three_quarter"
samples = int(args[3]) if len(args) > 3 else 96
wired = (args[4] if len(args) > 4 else "wired") == "wired"
# extra keyword options, key=value (numbers become numbers): poles=3 volts=460
opts = {}
for a in args[5:]:
    k, v = a.split("=", 1)
    opts[k] = float(v) if v.replace(".", "", 1).isdigit() and "." in v else (int(v) if v.isdigit() else v)

from parts import kit, studio  # noqa: E402

sc = studio.empty_scene()
studio.setup(sc, samples=samples)
mod = importlib.import_module(f"parts.{name}")
# Standing upright on the studio floor, its face toward the camera (-Y).
f = kit.Frame((0, 0, 0.09), right=(1, 0, 0), up=(0, 0, 1))
part = mod.build(f, pid=name.upper()[:6], wired=wired, **opts)
objs = [o for o in part.objects]
# Framed on the part itself; the demo conductors run on out of the frame.
body = [o for o in objs if o.type != "CURVE"] or objs   # every wire is a curve: frame on the part, not its conductors
studio.stage(objs, view=view, frame_objs=body)
studio.render(out)
print("TERMINALS", {k: tuple(round(c, 4) for c in v) for k, v in part.terms.items()})
