"""
Shoots the HVAC Lab rooftop's pictures and places every point on them (shoot_bo.py, with the rooftop's views).

  blender -b out/rt_lab.blend --python shoot_rt.py -- <outdir> outdoor [test|full|manifest] [view ...]

Each view: a camera, what to hide, which CP_ points belong to it. Writes <view>.png (3520 x 3200, or 880 x 800 for a
test) and points.json: { view: { CP name: [x, y] } } with x, y from 0 to 1 across the picture (y down), the way the
lab's points.ts stores them. Variants (an iced coil, a full drain pan) are separate renders of the same camera.
"""
import bpy, sys, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c

args = sys.argv[sys.argv.index("--") + 1:]
outdir, side = args[0], args[1]
test = len(args) > 2 and args[2] == "test"
# "manifest": no pictures, only the 3D record (world positions of every point, each view's camera) for the 3D world
manifest_only = len(args) > 2 and args[2] == "manifest"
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
sc.cycles.samples = 32 if test else 160
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
W, H = (880, 800) if test else (3520, 3200)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100

cam = sc.camera or bpy.data.objects.get("RIG_CAM")
if cam is None:
    cam = bpy.data.objects.new("LAB_CAM", bpy.data.cameras.new("LAB_CAM")); sc.collection.objects.link(cam)
sc.camera = cam
for c in list(cam.constraints): cam.constraints.remove(c)

def lights_for_indoor():
    for nm, loc, e in (("LAB_KEY", (1.6, -2.2, 2.6), 900), ("LAB_FILL", (-1.8, -1.6, 1.6), 350)):
        if bpy.data.objects.get(nm): continue
        l = bpy.data.lights.new(nm, "AREA"); l.energy = e; l.size = 1.5
        lo = bpy.data.objects.new(nm, l); lo.location = loc; sc.collection.objects.link(lo)
        lo.rotation_euler = (Vector((0.22, 0.35, 1.1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    w = sc.world or bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.4
    sc.view_settings.exposure = -0.6

inside = bpy.data.lights.get("LAB_INSIDE") or bpy.data.lights.new("LAB_INSIDE", "POINT")
inside_o = bpy.data.objects.get("LAB_INSIDE") or bpy.data.objects.new("LAB_INSIDE", inside)
if inside_o.name not in sc.collection.objects: sc.collection.objects.link(inside_o)

ALWAYS = []
U = "rtu"
ICE_PARTS = ()
DOORS = ["rtu.doors.panels", "rtu.doors.disconnect_handle", "rtu.exterior_detail.door_hardware", "rtu.doors.louvers"]
PANEL = DOORS
POWER = ["DL1", "DL2", "DL3", "DT1", "DT2", "DT3", "GND", "phm", "XP1", "XP2", "XR", "XC", "XB", "xfmrBreaker", "lookDisconnect", "mainL1"] + [
    f"C{k}{s}{l}" for k in (1, 2, 3) for s in ("L", "T") for l in (1, 2, 3)] + ["HP1", "HP2", "HP3", "lookContactor1", "lookContactor2", "lookContactor3"]
CONTROLS = ["XB2", "XC2", "ES1", "ES2", "CS1", "CS2", "OUT1", "OUT2", "OUT3", "display", "drive", "OA1", "OA2", "DA1", "DA2", "static", "history", "leakSensor"]
OUTDOOR = {
    "roof": dict(c=(2.95, 1.15, 0.85), d=(0.3, -1, 0.36), dist=9.0, lens=26, hide=[], light=None, exposure=-0.8, cps=[], looks={}),
    "power": dict(c=(5.42, 0.3, 1.52), d=(0.0, -1, 0.04), dist=0.78, lens=35, hide=PANEL, light=(5.3, -0.5, 1.7), energy=60, exposure=-0.4, cps=POWER, looks={}),
    "controls": dict(c=(4.8, 0.3, 1.4), d=(0.0, -1, 0.04), dist=0.62, lens=35, hide=PANEL, light=(4.8, -0.4, 1.6), energy=45, exposure=-0.4, cps=CONTROLS, looks={}),
    "compressors": dict(c=(5.13, 0.62, 0.66), d=(0.0, -1, 0.14), dist=2.0, lens=30, hide=DOORS, light=(5.1, -0.6, 1.1), energy=160, exposure=-0.4,
                        cps=[f"K{k}T{l}" for k in (1, 2, 3) for l in (1, 2, 3)] + [f"clamp{k}{l}" for k in (1, 2, 3) for l in (1, 2, 3)]
                        + ["OUT1b", "OUT2b", "OUT3b", "HP1b", "HP2b", "HP3b", "compShell1", "compShell2", "compShell3", "portSuction", "portDischarge", "suctionLine", "liquidLine", "drierOut", "lookDrier"], looks={}),
    "condenser": dict(c=(5.15, 1.15, 1.9), d=(-0.35, -0.7, 1.0), dist=3.4, lens=30, hide=["rtu.exterior_detail.fan_guards"], light=None, exposure=-0.8,
                      cps=["F1T1", "F1T2", "F1T3", "F2T1", "F2T2", "F2T3", "clampFan1", "clampFan2", "lookFan1", "lookCondCoil"], looks={}),
    "fan": dict(c=(1.95, 0.75, 0.7), d=(0.1, -1, 0.15), dist=1.9, lens=30, hide=DOORS, light=(1.9, -0.5, 1.2), energy=160, exposure=-0.4,
                cps=["MU", "MV", "MW", "clampMotor", "lookBelt", "portDuct", "lookStaticTube", "lookFireDamper"], looks={}),
    "filters": dict(c=(0.95, 0.5, 0.85), d=(0.22, -1, 0.12), dist=1.45, lens=26, hide=DOORS, light=(1.1, -0.5, 1.3), energy=160, exposure=-0.4,
                    cps=["portFilters", "lookFilters", "mixedAir", "portCoil", "lookEvapCoil", "lookCoilHeaders", "lookDrainTrap", "leakSensorHead"], looks={}),
    "economizer": dict(c=(0.35, 1.3, 0.85), d=(0.3, -1, 0.2), dist=2.6, lens=28, hide=DOORS, light=(0.5, -0.4, 1.2), energy=160, exposure=-0.4,
                       cps=["A24", "ACOM", "AY", "AU", "lookActuator", "lookHarness", "lookOutdoorDamper", "outdoorAir"], looks={}),
    "drive": dict(c=(2.08, 2.2, 0.62), d=(0.05, 1, 0.12), dist=0.95, lens=32, hide=["rtu_vfd.enclosure.panel", "rtu_vfd.enclosure.body", "rtu.cabinet.shell"], light=(2.1, 2.9, 1.1), energy=60, exposure=-0.5,
                  cps=["VU", "VV", "VW", "clampDriveIn", "dischargeAir"], looks={}),
}
INDOOR = {}
VIEWS = OUTDOOR if side == "outdoor" else INDOOR
only = [a for a in args[3:] if a in VIEWS] if len(args) > 3 else []
if only: VIEWS = {k: v for k, v in VIEWS.items() if k in only}

def obj_point(name, where):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    c = (mn + mx) / 2
    if where == "top": c.z = mx.z
    if where == "front": c.y = mn.y
    return c

points = {}
world = {"units": "metres, Blender world (z up)", "views": {}, "points": {}}
for name, v in VIEWS.items():
    for o in bpy.data.objects:
        if o.name.startswith("LAB_"):
            # the lab's own parts hide only when a view names them; the ice build-up shows only in the iced picture
            o.hide_render = o.name.startswith("LAB_icebuild_") or any(h in o.name for h in v["hide"] if h.startswith("LAB_"))
            continue
        if o.type == "MESH":
            if "_lab_orig_hidden" not in o: o["_lab_orig_hidden"] = bool(o.hide_render)
            o.hide_render = bool(o["_lab_orig_hidden"]) or any(h in o.name for h in v["hide"] + ALWAYS)
    d = Vector(v["d"]).normalized(); c = Vector(v["c"])
    cam.location = c + d * v["dist"]; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = v["lens"]
    inside_o.location = v["light"] or (0, 0, -50); inside.energy = v.get("energy", 6) if v["light"] else 0
    sc.view_settings.exposure = v.get("exposure", -0.6 if side == "indoor" else 0)
    bpy.context.view_layer.update()
    here = {}
    for cpn in v["cps"] + v.get("extra", []):
        o = bpy.data.objects.get(f"CP_{cpn}")
        if o:
            p = w2c(sc, cam, o.matrix_world.translation)
            here[cpn] = [round(p.x, 4), round(1 - p.y, 4)]
    for look, (obj, where) in v["looks"].items():
        wp = obj_point(obj, where)
        if wp is not None:
            p = w2c(sc, cam, wp); here[look] = [round(p.x, 4), round(1 - p.y, 4)]
    points[name] = here
    q = cam.rotation_euler.to_quaternion()
    world["views"][name] = {"camera": [round(x, 4) for x in cam.location], "rotation_wxyz": [round(x, 5) for x in q], "lens_mm": cam.data.lens, "target": [round(x, 4) for x in c], "points": sorted(here)}
    for cpn in v["cps"] + v.get("extra", []):
        o = bpy.data.objects.get(f"CP_{cpn}")
        if o: world["points"][cpn] = [round(x, 4) for x in o.matrix_world.translation]
    for look, (obj, where) in v["looks"].items():
        wp = obj_point(obj, where)
        if wp is not None: world["points"][look] = [round(x, 4) for x in wp]
    if manifest_only:
        continue
    sc.render.filepath = os.path.join(outdir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", name, here)
    # the iced outdoor coil, from the same camera (the defrost thermistor's call)
    if side == "outdoor" and name == "unit" and not manifest_only and ICE_PARTS:
        frost = bpy.data.materials.get("LAB_frost") or bpy.data.materials.new("LAB_frost")
        frost.use_nodes = True
        bsdf = frost.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (0.9, 0.94, 0.98, 1); bsdf.inputs["Roughness"].default_value = 0.9
        if "Subsurface Weight" in bsdf.inputs: bsdf.inputs["Subsurface Weight"].default_value = 0.2
        slabs = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(U) and any(k in o.name for k in ICE_PARTS)]
        keep = {o.name: list(o.data.materials) for o in slabs}
        for o in slabs: o.data.materials.clear(); o.data.materials.append(frost)
        built = [o for o in bpy.data.objects if o.name.startswith("LAB_icebuild_")]
        for o in built: o.hide_render = False
        sc.render.filepath = os.path.join(outdir, f"{name}-ice.png"); bpy.ops.render.render(write_still=True)
        for o in built: o.hide_render = True
        for o in slabs:
            o.data.materials.clear()
            for m in keep[o.name]: o.data.materials.append(m)
        print("ICED", len(slabs))
    if name == "indoor" and not manifest_only:
        frost = bpy.data.materials.get("LAB_frost")
        slabs = [o for o in bpy.data.objects if o.name.startswith(("LAB_coil_left", "LAB_coil_right", "LAB_suction_header", "LAB_txv_bulb"))]
        keep = {o.name: list(o.data.materials) for o in slabs}
        for o in slabs: o.data.materials.clear(); o.data.materials.append(frost)
        sc.render.filepath = os.path.join(outdir, "indoor-ice.png"); bpy.ops.render.render(write_still=True)
        for o in slabs:
            o.data.materials.clear()
            for m in keep[o.name]: o.data.materials.append(m)
        full = [o for o in (bpy.data.objects.get("LAB_pan_water"),) if o]
        if full:
            for o in full: o.hide_render = False
            sc.render.filepath = os.path.join(outdir, "indoor-pan.png"); bpy.ops.render.render(write_still=True)
            for o in full: o.hide_render = True

with open(os.path.join(outdir, f"points-{side}.json"), "w") as f:
    json.dump(points, f, indent=1)
with open(os.path.join(outdir, f"world-{side}.json"), "w") as f:
    json.dump(world, f, indent=1)
print("POINTS WRITTEN")
