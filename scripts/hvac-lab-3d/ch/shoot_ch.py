"""
Shoots the HVAC Lab chiller plant's pictures and places every point on them.

  blender -b ch_lab.blend --python shoot_ch.py -- <outdir> [test|full|manifest] [view ...]

Each view (views.py): a camera, what to hide, a fill light and an exposure; the room's own lights stay as the approved
room has them. The points that belong to a view are the ones points_spec.py gives it (a point with no CP_ empty yet is
reported and skipped). Writes <view>.png (3520 x 3200, or 880 x 800 for a test), points-ch.json and world-ch.json.
"""
import bpy, sys, json, os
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
from views import VIEWS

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
# drafts: CH_CPU=1 renders on the processor (no queue slot on the render machine), CH_W / CH_SAMPLES shrink the job
if os.environ.get("CH_CPU"): sc.cycles.device = "CPU"
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
W, H = (880, 800) if test else (3520, 3200)
if os.environ.get("CH_W"): W = int(os.environ["CH_W"]); H = W * 10 // 11
if os.environ.get("CH_SAMPLES"): sc.cycles.samples = int(os.environ["CH_SAMPLES"])
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100

cam = bpy.data.objects.get("LAB_CAM") or bpy.data.objects.new("LAB_CAM", bpy.data.cameras.new("LAB_CAM"))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
sc.camera = cam
fill_d = bpy.data.lights.get("LAB_FILL") or bpy.data.lights.new("LAB_FILL", "AREA")
fill = bpy.data.objects.get("LAB_FILL") or bpy.data.objects.new("LAB_FILL", fill_d)
if fill.name not in sc.collection.objects: sc.collection.objects.link(fill)
fill_d.size = 0.8

# the plant room and the roof are two scenes: each run shoots its own views
scene = "tower" if bpy.data.objects.get("cooling_tower_root") else "plant"
views = {k: v for k, v in VIEWS.items() if v.get("scene", "plant") == scene and (not only or k in only)}
points, world = {}, {"units": "metres, Blender world (z up)", "views": {}, "points": {}}
for name, v in views.items():
    for o in bpy.data.objects:
        if o.type in ("MESH", "CURVE", "FONT"):
            if "_lab_orig_hidden" not in o: o["_lab_orig_hidden"] = bool(o.hide_render)
            o.hide_render = bool(o["_lab_orig_hidden"]) or any(o.name == h or o.name.startswith(h + "_") or o.name.startswith(h + ".") for h in v["hide"])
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

with open(os.path.join(outdir, "points-ch.json"), "w") as f: json.dump(points, f, indent=1)
with open(os.path.join(outdir, "world-ch.json"), "w") as f: json.dump(world, f, indent=1)
print("POINTS WRITTEN")
