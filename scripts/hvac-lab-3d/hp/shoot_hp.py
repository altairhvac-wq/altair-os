"""
Shoots the HVAC Lab heat pump's pictures and places every point on them (shoot_ac.py, with the heat pump's views).

  blender -b out/hp_lab.blend    --python shoot_hp.py -- <outdir> outdoor [test|manifest] [view ...]
  blender -b out/hp_indoor.blend --python shoot_hp.py -- <outdir> indoor  [test|manifest] [view ...]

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

ALWAYS = ["_wedge", "_cutter", "__sec", "rv_wash", "sound_blanket", "nameplate", "warning_decal", "CF_FLOOR"]
COIL = ["coil_fins", "coil_tubes", "coil_frame", "return_bends", "coil_header", "guard_", "corner_panel", "access_panel", "corner_posts", "top_cover", "fan_"]
U = "hp_outdoor_unit."
OUTDOOR = {
    "unit": dict(c=(0.12, -0.05, 0.42), d=(0.62, -0.78, 0.42), dist=2.7, lens=45, hide=[], light=None,
                 cps=[], looks={"lookOutdoorCoil": (U + "coil_fins", "front"), "lookFanTop": (U + "fan_guard", "top")}),
    "disconnect": dict(c=(0.62, 0.38, 0.95), d=(0.12, -1, 0.1), dist=0.72, lens=50, hide=[], light=None,
                       cps=["DL1", "DL2", "DT1", "DT2", "DCHASSIS"], looks={"lookFuses": ("LAB_pullout", "centre")}),
    "box": dict(c=(0.3, -0.262, 0.545), d=(1.0, -0.04, 0.1), dist=0.52, lens=40, hide=["access_panel", "corner_panel", "corner_posts", "guard_front", "guard_right"], light=(0.7, -0.27, 0.66),
                cps=["CL1", "CL2", "CT1", "CT2", "CC1", "CC2", "CAPH", "CAPF", "CAPC", "OCHASSIS", "OR", "OC", "OY", "OO", "BW", "BRV", "OF1", "OF2", "BD1", "BD2", "testPins", "lookRWire"],
                looks={"lookContacts": (U + "contactor_cover", "centre")}),
    "compressor": dict(c=(0.06, -0.09, 0.2), d=(0.3, -1, 0.3), dist=0.5, lens=40, hide=COIL + ["comp_scroll.terminal_cover", "refrigerant_piping", "rv_", "high_pressure", "low_pressure", "biflow", "line_supports", "valve_bracket", "liquid_service", "vapor_service", "metering", "feeder"], light=(0.25, -0.45, 0.5),
                       cps=["compC", "compS", "compR", "suction_gauge_port", "suctionLine"], looks={}),
    "valve": dict(c=(0.15, -0.09, 0.38), d=(0.08, -1, 0.45), dist=0.55, lens=40, hide=COIL, light=(0.2, -0.6, 0.8),
                  cps=["RV1", "RV2", "HP1", "HP2", "LP1", "LP2"], looks={}),
    "sensor": dict(c=(0.326, -0.12, 0.075), d=(1, 0.15, 0.55), dist=0.2, lens=45, hide=["access_panel", "corner_panel", "corner_posts", "guard_front", "guard_right"], light=(0.45, -0.1, 0.22), energy=40, exposure=0.8,
                   cps=["DS1", "DS2", "outdoorCoil"], looks={}),
    "valves": dict(c=(0.37, -0.23, 0.16), d=(0.7, -1, 0.35), dist=0.55, lens=40, hide=["access_panel", "corner_panel"], light=(0.7, -0.7, 0.5),
                   cps=["vapor_gauge_port", "liquid_gauge_port", "vaporLine", "liquidLine"], looks={"lookPiston": (U + "metering_body", "centre")}),
    "fan": dict(c=(0.0, 0.0, 0.76), d=(0.45, -0.55, 0.9), dist=1.45, lens=50, hide=["fan_guard", "guard_front", "guard_left", "guard_right", "guard_back"], light=None,
                cps=["FANCOM", "FANRUN", "FANSTART"], looks={"lookFan": (U + "fan_blade", "centre")}),
}
A = "hp_air_handler."
INDOOR = {
    "ah": dict(c=(0.0, 0.0, 0.64), d=(0.35, -1, 0.12), dist=2.1, lens=42, hide=["upper_door", "lower_door", "filter_door", "ah_wedge", "fx_", "hp_thermostat"], light=(0.4, -0.9, 0.9),
               cps=["BLW1", "BLW2", "supplyAir", "returnAir"], looks={}, extra=["lookFilter", "lookBlower"]),
    "heat": dict(c=(0.0, -0.28, 1.07), d=(0.12, -1, 0.18), dist=0.5, lens=40, hide=["upper_door", "heat_kit_panel", "heat_kit_label", "ah_wedge", "fx_"], light=(0.1, -0.7, 1.2),
                 cps=["K1O", "LM1A", "LM1B", "EL1A", "EL1B", "K2O", "LM2A", "LM2B", "EL2A", "EL2B", "lookStrips"], looks={}),
    "board": dict(c=(0.08, -0.3, 1.16), d=(0.08, -1, 0.12), dist=0.42, lens=40, hide=["upper_door", "ah_wedge", "fx_"], light=(0.1, -0.7, 1.3),
                  cps=["AR", "AC", "AY", "AO", "AG", "AW", "XFR", "BRO", "AL1", "AL2", "ACHASSIS"], looks={}),
    "tstat": dict(c=(-0.75, -0.27, 1.232), d=(0.05, -1, 0.04), dist=0.42, lens=45, hide=["ah_wedge", "fx_"], light=None, exposure=-1.9,
                  cps=["lookStatMode", "lookStatSetting"], looks={}),
    "subbase": dict(c=(-0.75, -0.26, 1.21), d=(0.05, -1, 0.06), dist=0.3, lens=45, hide=["hp_thermostat.housing", "hp_thermostat.display", "hp_thermostat.control_board", "ah_wedge", "fx_"], light=None, exposure=-2.2,
                    cps=["STR", "STC", "STY", "STO", "STG", "STW"], looks={}),
}
VIEWS = OUTDOOR if side == "outdoor" else INDOOR
only = [a for a in args[3:] if a in VIEWS] if len(args) > 3 else []
if only: VIEWS = {k: v for k, v in VIEWS.items() if k in only}
if side == "indoor": lights_for_indoor()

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
        if o.type == "MESH" and not o.name.startswith("LAB_") and o.visible_get() is not None:
            replaced = o.name in ("comp_scroll.hermetic_terminal", "comp_scroll.terminal_box", "hp_outdoor_unit.power_whip")
            if not o.hide_viewport or replaced:
                o.hide_render = replaced or any(h in o.name for h in v["hide"] + ALWAYS)
    d = Vector(v["d"]).normalized(); c = Vector(v["c"])
    cam.location = c + d * v["dist"]; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = v["lens"]
    inside_o.location = v["light"] or (0, 0, 5); inside.energy = v.get("energy", 6) if v["light"] else 0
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
    # the iced outdoor coil, from the same camera
    if name == "unit" and not manifest_only:
        frost = bpy.data.materials.get("LAB_frost") or bpy.data.materials.new("LAB_frost")
        frost.use_nodes = True
        bsdf = frost.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (0.9, 0.94, 0.98, 1); bsdf.inputs["Roughness"].default_value = 0.9
        if "Subsurface Weight" in bsdf.inputs: bsdf.inputs["Subsurface Weight"].default_value = 0.2
        # the coil sits behind louvered guards: ice shows on the louvers from outside
        slabs = [o for o in bpy.data.objects if o.name in (U + "coil_fins", U + "coil_tubes", U + "return_bends", U + "guard_front", U + "guard_left", U + "guard_back", U + "guard_right")]
        keep = {o.name: list(o.data.materials) for o in slabs}
        for o in slabs: o.data.materials.clear(); o.data.materials.append(frost)
        sc.render.filepath = os.path.join(outdir, f"{name}-ice.png"); bpy.ops.render.render(write_still=True)
        for o in slabs:
            o.data.materials.clear()
            for m in keep[o.name]: o.data.materials.append(m)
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
