"""
Shoots the HVAC Lab gas pack's pictures and places every point on them (shoot_ac.py, with the heat pump's views).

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

ALWAYS = ["__sec", "CF_FLOOR"]
U = "packaged_unit."
ICE_PARTS = ()
OUTDOOR = {
    "unit": dict(c=(0.0, -0.1, 0.5), d=(0.62, -1, 0.42), dist=3.4, lens=40, hide=[], light=None,
                 cps=["lookFlue", "lookOutdoorCoil", "outdoorAir", "lookDuct", "lookGasCock"], looks={}),
    "disconnect": dict(c=(0.85, 0.98, 1.05), d=(0.12, -1, 0.1), dist=0.72, lens=50, hide=[], light=None,
                       cps=["DL1", "DL2", "DT1", "DT2"], looks={"lookFuses": ("LAB_pullout", "centre")}),
    "controls": dict(c=(-0.245, -0.45, 0.735), d=(0.12, -1, 0.3), dist=0.56, lens=45, hide=["control_door", "nameplate", "warning_decal", "ignition_control", "ignition_board_print"], light=(-0.25, -1.0, 0.9),
                     cps=["CL1", "CL2", "CT1", "CT2", "CC1", "CC2", "CAPH", "CAPF", "CAPC", "XP1", "XP2", "XR", "XC"], looks={"lookContacts": ("packaged_unit.contactor_enclosure", "front")}),
    "board": dict(c=(-0.18, -0.43, 0.715), d=(0.08, -1, 0.15), dist=0.26, lens=45, hide=["control_door", "nameplate", "warning_decal", "ignition_control", "ignition_board_print"], light=(-0.18, -0.8, 0.8),
                  cps=["BR", "BC", "BY", "BW", "BG", "FU1", "FU2", "led_red", "led_amber", "BIND", "BBLW", "BGV"], looks={}),
    "burners": dict(c=(-0.3, -0.5, 0.27), d=(0.22, -1, 0.35), dist=0.85, lens=40, hide=["heating_door", "flue_hood", "combustion_air_hood", "flue_warning_decal"], light=(-0.3, -1.0, 0.5),
                    cps=["GVM", "GVH", "GVC", "tap_inlet", "tap_manifold", "sensor", "lookElectrode", "RO1", "RO2"], looks={}),
    "inducer": dict(c=(-0.29, -0.5, 0.55), d=(0.18, -1, 0.22), dist=0.64, lens=40, hide=["heating_door", "flue_hood", "combustion_air_hood", "flue_warning_decal"], light=(-0.3, -1.0, 0.7),
                    cps=["IND1", "IND2", "PS1", "PS2", "tap_draft", "lookHose", "LM1", "LM2"], looks={}),
    "compressor": dict(c=(0.12, -0.38, 0.36), d=(0.25, -1, 0.35), dist=0.8, lens=40, hide=["compressor_door", "warn_scroll", "flue_warning_decal"], light=(0.12, -1.0, 0.7),
                       cps=["COMPC", "COMPR", "COMPS", "HP1", "HP2", "LP1", "LP2", "port_liquid", "port_suction", "suctionLine", "liquidLine"], looks={}),
    "fan": dict(c=(0.28, 0.0, 0.95), d=(0.08, -0.45, 1), dist=1.2, lens=40, hide=["fan_guard"], light=None,
                cps=["FANC", "FANR", "lookOutdoorCoil"], looks={}),
    "blower": dict(c=(-0.28, 0.3, 0.45), d=(0.12, 1, 0.25), dist=1.05, lens=40, hide=["panel_back", "insulation_side", "LAB_wall", "LAB_disc", "LAB_lug", "LAB_fuse", "LAB_pullout", "LAB_conduit", "LAB_whip", "LAB_feed", "LAB_ground_"], light=(-0.3, 1.0, 0.6),
                   cps=["BLW1", "BLW2", "lookFilter"], looks={}),
    "tstat": dict(c=(6.0, -0.01, 1.49), d=(0.0, -1, 0.08), dist=0.3, lens=45, hide=[], light=(6.0, -0.6, 1.7),
                  cps=["STR", "STC", "STY", "STW", "STG"], looks={}),
}
INDOOR = {}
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
        if o.name.startswith("LAB_"):
            # the lab's own parts hide only when a view names them; the ice build-up shows only in the iced picture
            o.hide_render = o.name.startswith("LAB_icebuild_") or any(h in o.name for h in v["hide"] if h.startswith("LAB_"))
            continue
        if o.type == "MESH" and o.visible_get() is not None:
            replaced = False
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
