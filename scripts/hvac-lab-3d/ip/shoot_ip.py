"""
Shoots the HVAC Lab IntelliPak's pictures and places every point on them (shoot_rt.py, with this unit's views).

  blender -b ip_lab.blend --python shoot_ip.py -- <outdir> [test|full|manifest] [view ...]

Each view: a camera, what to hide, which CP_ points belong to it. Writes <view>.png (3520 x 3200, or 880 x 800 for a
test), points.json ({ view: { CP name: [x, y] } }, x and y 0 to 1 across the picture, y down) and world.json (each
point's 3D position and each view's camera). Variants of the RHPX picture (how its wires are landed, its switch 3) are
separate renders from the same camera.
"""
import bpy, sys, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c

args = sys.argv[sys.argv.index("--") + 1:]
outdir = args[0]
test = len(args) > 1 and args[1] == "test"
manifest_only = len(args) > 1 and args[1] == "manifest"
os.makedirs(outdir, exist_ok=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
except Exception:
    pass
sc.cycles.samples = 32 if test else 128
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
W, H = (880, 800) if test else (3520, 3200)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100

cam = bpy.data.objects.get("LAB_CAM") or bpy.data.objects.new("LAB_CAM", bpy.data.cameras.new("LAB_CAM"))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
sc.camera = cam
cam.data.clip_start = 0.005

# The sky and the sun for the outside; a soft key and fill for the inside views.
w = sc.world or bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]
sun = bpy.data.objects.get("LAB_SUN") or bpy.data.objects.new("LAB_SUN", bpy.data.lights.new("LAB_SUN", "SUN"))
if sun.name not in sc.collection.objects: sc.collection.objects.link(sun)

key = bpy.data.objects.get("LAB_KEY") or bpy.data.objects.new("LAB_KEY", bpy.data.lights.new("LAB_KEY", "AREA"))
if key.name not in sc.collection.objects: sc.collection.objects.link(key)
fill = bpy.data.objects.get("LAB_FILL") or bpy.data.objects.new("LAB_FILL", bpy.data.lights.new("LAB_FILL", "AREA"))
if fill.name not in sc.collection.objects: sc.collection.objects.link(fill)

CASING = ["unit."]
LAND = ["LAB_land_right", "LAB_land_vinm", "LAB_land_loose", "LAB_land_swapped"]
DIPS = ["LAB_dip_off", "LAB_dip_sw3"]
# name: target, direction from the target toward the camera, distance, lens, what to hide, key light size and power, points
VIEWS = {
    "unit": dict(c=(4.3, 1.15, 0.75), d=(-0.5, -1, 0.3), dist=12.5, lens=35, hide=["intake.", "ahcp", "rhpx", "return.", "main.", "rasens", "LAB_land", "LAB_dip"], outside=True,
                 cps=["doorIntake", "doorPanel", "doorReturn", "doorMain"]),
    "controls": dict(c=(4.0 + 0.49, 1.5, 0.42 + 0.9), d=(0.05, -1, 0.0), dist=0.64, lens=40, hide=CASING + ["LAB_land", "LAB_dip"], key=(0.6, 80),
                     cps=["TA", "TB", "TG", "PS24", "PSG", "J52", "J53", "J41", "JG", "J43", "c508a", "c509a", "lookBoard"]),
    "intake": dict(c=(0.72, 1.9, 1.17), d=(0.1, -1, 0.08), dist=0.42, lens=34, hide=CASING + ["rhpx.", "rhpx_pcb", "LAB_land", "LAB_dip"], key=(0.8, 45),
                   cps=["PP1", "PP2", "PJ1", "PJ2", "lookPlug", "lookConduit", "rhOutdoor"]),
    "rhpx": dict(c=(1.235, 1.93, 1.545), d=(0.06, -1, 0.1), dist=0.2, lens=50, hide=CASING + ["intake.rhpx", "intake.conduit"], key=(0.25, 6),
                 cps=["SVM", "SVP", "SO1", "c508b", "c509b", "lookSwitches", "lookTerminals"], land="right", dip="off"),
    "return": dict(c=(1.01, 0.6, 0.89), d=(0.15, -1, 0.12), dist=0.26, lens=40, hide=CASING, key=(0.5, 20), cps=["RP", "RM", "c510", "rhReturn"]),
    "td7": dict(c=(5.93, 0.53, 0.87), d=(-0.12, -1, 0.04), dist=0.42, lens=40, hide=CASING, key=(0.6, 26), cps=["alarms", "status", "history", "lookTd7"], extra=["td7TL", "td7BR"]),
}
VARIANTS = {"rhpx-vinm": dict(land="vinm"), "rhpx-loose": dict(land="loose"), "rhpx-swapped": dict(land="swapped"), "rhpx-sw3": dict(dip="sw3")}
order = [a for a in args[2:] if a in VIEWS or a in VARIANTS] or list(VIEWS) + list(VARIANTS)

def show_only(v):
    land = "LAB_land_" + v.get("land", "right"); dip = "LAB_dip_" + v.get("dip", "off")
    for o in bpy.data.objects:
        if o.type in ("LIGHT", "CAMERA") or o.name.startswith("CP_"): continue
        hidden = any(o.name.startswith(h) for h in v["hide"])
        if o.name.startswith("LAB_land"): hidden = hidden or not o.name.startswith(land)
        if o.name.startswith("LAB_dip"): hidden = hidden or not o.name.startswith(dip)
        o.hide_render = hidden

points, world = {}, {"units": "metres, Blender world (z up)", "views": {}, "points": {}}
for name in order:
    base = name.split("-")[0]
    v = dict(VIEWS[base]); v.update(VARIANTS.get(name, {}))
    show_only(v)
    d = Vector(v["d"]).normalized(); c = Vector(v["c"])
    cam.location = c + d * v["dist"]; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = v["lens"]
    if v.get("outside"):
        # The roof's own sky and sun (built with the scene); the inside lights off.
        sky = w.node_tree.nodes.get("LAB_SKY")
        if sky: w.node_tree.links.new(sky.outputs["Color"], bg.inputs[0])
        bg.inputs[1].default_value = 0.07
        sun.data.energy = 6.5; key.data.energy = 0; fill.data.energy = 0; sc.view_settings.exposure = 0.0
    else:
        for l in list(w.node_tree.links):
            if l.to_node == bg and l.to_socket == bg.inputs[0]: w.node_tree.links.remove(l)
        bg.inputs[0].default_value = (0.3, 0.32, 0.35, 1); bg.inputs[1].default_value = 0.1
        sun.data.energy = 0
        size, power = v["key"]
        key.data.size = size; key.data.energy = power
        key.location = cam.location + Vector((0.35, 0.0, 0.4)) * v["dist"] * 2.2
        key.rotation_euler = (c - key.location).to_track_quat("-Z", "Y").to_euler()
        fill.data.size = size * 1.6; fill.data.energy = power * 0.35
        fill.location = cam.location + Vector((-0.5, 0.0, -0.15)) * v["dist"] * 2.2
        fill.rotation_euler = (c - fill.location).to_track_quat("-Z", "Y").to_euler()
        sc.view_settings.exposure = -0.7
    bpy.context.view_layer.update()
    if name == base:
        here = {}
        for cpn in v["cps"] + v.get("extra", []):
            o = bpy.data.objects.get(f"CP_{cpn}")
            if o:
                p = w2c(sc, cam, o.matrix_world.translation)
                here[cpn] = [round(p.x, 4), round(1 - p.y, 4)]
                world["points"][cpn] = [round(x, 4) for x in o.matrix_world.translation]
            else:
                print("MISSING CP", cpn)
        points[name] = here
        q = cam.rotation_euler.to_quaternion()
        world["views"][name] = {"camera": [round(x, 4) for x in cam.location], "rotation_wxyz": [round(x, 5) for x in q], "lens_mm": cam.data.lens, "target": [round(x, 4) for x in c], "points": sorted(here)}
    if manifest_only: continue
    sc.render.filepath = os.path.join(outdir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", name)

with open(os.path.join(outdir, "points.json"), "w") as f: json.dump(points, f, indent=1)
with open(os.path.join(outdir, "world.json"), "w") as f: json.dump(world, f, indent=1)
print("POINTS WRITTEN", {k: len(v) for k, v in points.items()})
