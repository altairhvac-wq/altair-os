"""
Shoots the HVAC Lab walk-in's pictures and places every point on them.

  blender -b wi_lab.blend --python shoot_wi.py -- <outdir> [test|full|manifest] [view ...]

Each view: a camera (where it stands, what it looks at, its lens), what to hide, its exposure. The points that belong to
a view are the ones points_spec.py gives it. Writes <view>.png (3520 x 3200, or 880 x 800 for a test), the iced
evaporator (evaporator-ice.png) and the frozen drain variant from the same camera, points-wi.json ({ view: { point id:
[x, y] } }, 0 to 1 across the picture, y down) and world-wi.json (each point's 3D position and each view's camera).
"""
import bpy, sys, json, os, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c

args = sys.argv[sys.argv.index("--") + 1:]
outdir = args[0]
mode = args[1] if len(args) > 1 else "full"
only = args[2:]
test, manifest_only = mode == "test", mode == "manifest"
os.makedirs(outdir, exist_ok=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import points_spec as P

sc = bpy.context.scene
sc.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
except Exception:
    pass
sc.cycles.samples = 24 if test else 192
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
W, H = (880, 800) if test else (3520, 3200)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
w = sc.world or bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.82, 0.85, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.08

cam = bpy.data.objects.get("LAB_CAM") or bpy.data.objects.new("LAB_CAM", bpy.data.cameras.new("LAB_CAM"))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
sc.camera = cam
fill_d = bpy.data.lights.get("LAB_FILL") or bpy.data.lights.new("LAB_FILL", "AREA")
fill = bpy.data.objects.get("LAB_FILL") or bpy.data.objects.new("LAB_FILL", fill_d)
if fill.name not in sc.collection.objects: sc.collection.objects.link(fill)
fill_d.size = 0.6

BOX_SHELL = ["box_front_left", "box_front_right", "box_front_header", "door_"]
VIEWS = {
    "box": dict(cam=(-0.25, -3.3, 1.5), at=(-0.35, 0.0, 1.3), lens=30, hide=[], fill=None, exposure=-0.8),
    "panel": dict(cam=(-2.1, -1.32, 1.3), at=(-3.12, -1.28, 1.2), lens=34, hide=[], fill=(-2.5, -1.0, 1.7), energy=12, exposure=-0.7),
    "electrical": dict(cam=(0.27, -0.12, 2.86), at=(0.27, 0.6, 2.8), lens=40, hide=["unit_front_panel"], fill=(0.3, 0.1, 3.05), energy=6, exposure=-0.8),
    "condensing": dict(cam=(0.6, -0.85, 3.2), at=(0.6, 0.95, 2.62), lens=30, hide=["unit_front_panel"], fill=(0.6, -0.2, 3.2), energy=20, exposure=-0.8),
    "evaporator": dict(cam=(0.5, 2.05, 1.72), at=(0.58, 1.2, 2.08), lens=22, hide=[], fill=(0.4, 2.1, 1.5), energy=12, exposure=-0.4),
}
if only: VIEWS = {k: v for k, v in VIEWS.items() if k in only}

points, world = {}, {"units": "metres, Blender world (z up)", "views": {}, "points": {}}
for name, v in VIEWS.items():
    for o in bpy.data.objects:
        if o.type in ("MESH", "CURVE", "FONT"):
            if "_lab_orig_hidden" not in o: o["_lab_orig_hidden"] = bool(o.hide_render)
            o.hide_render = bool(o["_lab_orig_hidden"]) or any(h in o.name for h in v["hide"]) or o.name.startswith("LAB_variant_")
    c, at = Vector(v["cam"]), Vector(v["at"])
    cam.location = c; cam.rotation_euler = (at - c).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = v["lens"]
    cam.data.clip_start = 0.02
    if v["fill"]:
        fill.location = v["fill"]; fill.rotation_euler = (at - Vector(v["fill"])).to_track_quat("-Z", "Y").to_euler(); fill_d.energy = v["energy"]
    else:
        fill_d.energy = 0
    sc.view_settings.exposure = v["exposure"]
    bpy.context.view_layer.update()
    here = {}
    for pid, view, *_ in P.POINTS:
        if view != name: continue
        o = bpy.data.objects.get(f"CP_{pid}")
        if not o: print("MISSING", pid); continue
        p = w2c(sc, cam, o.matrix_world.translation)
        here[pid] = [round(p.x, 4), round(1 - p.y, 4)]
        world["points"][pid] = [round(x, 4) for x in o.matrix_world.translation]
    points[name] = here
    q = cam.rotation_euler.to_quaternion()
    world["views"][name] = {"camera": [round(x, 4) for x in cam.location], "rotation_wxyz": [round(x, 5) for x in q], "lens_mm": cam.data.lens, "target": [round(x, 4) for x in at], "points": sorted(here)}
    off = [k for k, (x, y) in here.items() if not (0.03 < x < 0.97 and 0.03 < y < 0.97)]
    print("VIEW", name, len(here), "off picture:", off)
    if manifest_only: continue
    sc.render.filepath = os.path.join(outdir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", name)
    # The evaporator's variants, from the same camera.
    if name == "evaporator":
        for var in ("ice", "drain"):
            shown = [o for o in bpy.data.objects if o.name.startswith(f"LAB_variant_{var}_")]
            for o in shown: o.hide_render = False
            sc.render.filepath = os.path.join(outdir, f"{name}-{var}.png"); bpy.ops.render.render(write_still=True)
            for o in shown: o.hide_render = True
            print("SHOT", f"{name}-{var}", len(shown))

with open(os.path.join(outdir, "points-wi.json"), "w") as f: json.dump(points, f, indent=1)
with open(os.path.join(outdir, "world-wi.json"), "w") as f: json.dump(world, f, indent=1)
print("POINTS WRITTEN")
