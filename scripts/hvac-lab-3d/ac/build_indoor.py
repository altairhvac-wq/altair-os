"""
HVAC Lab air conditioner, the indoor side: the lab's furnace (ASSEMBLY_FURNACE_v2) with a cased evaporator coil
on top, the way a split system is installed: TXV A-coil, drain pan with primary and secondary drains, a float switch
on the secondary drain wired into Y, and the line set leaving through the side. The supply plenum and duct are
lifted by the coil's height. Nothing in the furnace file itself is changed.

Run:  blender -b ASSEMBLY_FURNACE_v2.blend --python build_indoor.py -- <out.blend>
"""
import bpy, sys, math
from mathutils import Vector

out = sys.argv[-1]
col = bpy.data.collections.new("LAB_INDOOR"); bpy.context.scene.collection.children.link(col)

def mat(name, rgb, metal=0.0, rough=0.5, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    return m

def link(o, m=None):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)
    if m: o.data.materials.clear(); o.data.materials.append(m)
    return o

def box(name, size, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return link(o, m)

def cyl(name, r, depth, loc, axis, m, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=loc)
    o = bpy.context.object; o.name = name
    o.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler()
    return link(o, m)

def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); col.objects.link(o); cu.materials.append(m)
    return o

def cp(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = p; col.objects.link(e)

# ------------------------------------------------------------ make room: lift what sits on the furnace
H = 0.56                      # the cased coil's height
TOP = 0.848                   # the furnace's top plate
def lift(o):
    o.location.z += H
for o in bpy.data.objects:
    if o.parent is None and any(o.name.startswith(n) for n in ("plenum", "supply_duct", "static_tap", "thermometer")):
        lift(o)

# Doors off and the combustion test instruments away, as in the furnace lab's own pictures. The vent can't go up
# through the coil: it leaves the furnace's left side and runs up beside the coil, the way it is installed.
vent_mat = None
for o in bpy.data.objects:
    n = o.name
    if n.startswith("vent.") and o.type == "MESH" and o.data.materials and vent_mat is None:
        vent_mat = o.data.materials[0]
    if any(k in n for k in ("door", "analyzer", "manometer", "thermometer", "static", "front_label", "lcd_")) or n.startswith("vent."):
        o.hide_render = True; o.hide_viewport = True
cab = bpy.data.objects.get("cab.top.plate")
PAINT = cab.data.materials[0] if cab and cab.data.materials else mat("LAB_cab_paint", (0.82, 0.82, 0.8), 0.1, 0.45)
INSIDE = mat("LAB_cab_inside", (0.6, 0.62, 0.63), 0.5, 0.45)
FINS = mat("LAB_coil_fins", (0.62, 0.64, 0.66), 0.85, 0.35)
def finned(m):
    """Thin aluminium fins: fine light and dark bands across the slab, the way a coil face reads."""
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    wave = nt.nodes.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 140; wave.inputs["Distortion"].default_value = 0.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.12, 0.13, 0.14, 1); ramp.color_ramp.elements[1].color = (0.5, 0.52, 0.54, 1)
    nt.links.new(wave.outputs["Color"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.35
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
finned(FINS)
# frost for the iced-coil picture (swapped in by the shooting script)
FROST = mat("LAB_frost", (0.93, 0.95, 0.97), 0, 0.85)
COPPER = mat("LAB_copper", (0.75, 0.4, 0.25), 1, 0.3)
BRASS = mat("LAB_brass", (0.78, 0.62, 0.3), 1, 0.3)
PAN = mat("LAB_pan_black", (0.05, 0.05, 0.05), 0, 0.5)
PVC = mat("LAB_pvc", (0.93, 0.93, 0.92), 0, 0.4)
FOAM = mat("LAB_armaflex", (0.03, 0.03, 0.03), 0, 0.85)
FLOAT = mat("LAB_float_white", (0.95, 0.95, 0.93), 0, 0.35)
WRED = mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45)
WYEL = mat("LAB_wire_yellow", (0.85, 0.65, 0.05), 0, 0.45)

W, D = 0.444, 0.711           # the furnace's width (x) and depth (y); its front is y = 0
Z0, Z1 = TOP, TOP + H
# ------------------------------------------------------------ the cabinet (front panel off)
box("LAB_coilcab_back", (W, 0.012, H), (W / 2, D - 0.006, (Z0 + Z1) / 2), PAINT)
box("LAB_coilcab_left", (0.012, D, H), (0.006, D / 2, (Z0 + Z1) / 2), PAINT)
box("LAB_coilcab_right", (0.012, D, H), (W - 0.006, D / 2, (Z0 + Z1) / 2), PAINT)
box("LAB_coilcab_lip_top", (W, 0.03, 0.04), (W / 2, 0.015, Z1 - 0.02), PAINT)
box("LAB_coilcab_inner", (W - 0.03, 0.01, H - 0.05), (W / 2, D - 0.02, (Z0 + Z1) / 2), INSIDE)

GALVV = vent_mat or mat("LAB_galv", (0.7, 0.72, 0.73), 0.8, 0.35)
tube("LAB_vent_side", [Vector((0.2, 0.32, 0.79)), Vector((0.0, 0.32, 0.79)), Vector((-0.09, 0.32, 0.81)), Vector((-0.1, 0.32, 0.95)), Vector((-0.1, 0.32, 2.1))], 0.05, GALVV)

# ------------------------------------------------------------ the drain pan
box("LAB_pan", (W - 0.03, D - 0.04, 0.045), (W / 2, D / 2 + 0.01, Z0 + 0.03), PAN)
WATER = mat("LAB_pan_water", (0.42, 0.66, 0.78), 0, 0.02)
water = box("LAB_pan_water", (W - 0.04, D - 0.05, 0.004), (W / 2, D / 2 + 0.01, Z0 + 0.054), WATER)
# the full pan also spills a little over its front lip
# (no spill: a stray patch read as a glitch, not water)
water.hide_render = True      # shown only in the "pan full" picture

# ------------------------------------------------------------ the A-coil (apex front to back)
slant = math.radians(24)
slab_len = (H - 0.1) / math.cos(slant)
for side, sx in (("left", -1), ("right", 1)):
    x = W / 2 + sx * (math.tan(slant) * (H - 0.1) / 2)
    s = box(f"LAB_coil_{side}", (0.075, D - 0.09, slab_len), (x, D / 2 + 0.01, Z0 + 0.06 + (H - 0.1) / 2), FINS)
    s.rotation_euler = (0, -sx * slant, 0)
    # copper return bends along the front edge of each slab
    for i in range(9):
        f = (i + 0.5) / 9
        zb = Z0 + 0.07 + f * (H - 0.12)
        xb = W / 2 + sx * (math.tan(slant) * (Z1 - 0.04 - zb)) * 0.95 + sx * 0.0
        cyl(f"LAB_bend_{side}_{i}", 0.0075, 0.02, (xb, 0.045, zb), (0, 1, 0), COPPER, 16)
# the apex plate
box("LAB_coil_apex", (0.03, D - 0.09, 0.02), (W / 2, D / 2 + 0.01, Z1 - 0.045), INSIDE)

# ------------------------------------------------------------ the line set, TXV and bulb (lines leave the right side)
ys = 0.11
suct_in = Vector((W / 2 + 0.05, ys, Z1 - 0.13))
liq_in = Vector((W / 2 + 0.03, ys, Z0 + 0.16))
tube("LAB_suction_header", [suct_in, Vector((W - 0.08, ys, Z1 - 0.13)), Vector((W + 0.05, ys, Z1 - 0.13)), Vector((W + 0.4, ys, Z1 - 0.13))], 0.0095, COPPER)
tube("LAB_suction_foam", [Vector((W + 0.012, ys, Z1 - 0.13)), Vector((W + 0.4, ys, Z1 - 0.13))], 0.017, FOAM)
tube("LAB_liquid_in", [Vector((W + 0.4, ys - 0.03, Z0 + 0.16)), Vector((W + 0.02, ys - 0.03, Z0 + 0.16)), Vector((W - 0.09, ys - 0.03, Z0 + 0.16)), liq_in], 0.0048, COPPER)
txv = Vector((W - 0.09, ys - 0.03, Z0 + 0.16))
box("LAB_txv_body", (0.04, 0.03, 0.035), txv, BRASS)
cyl("LAB_txv_head", 0.022, 0.012, txv + Vector((0, 0, 0.03)), (0, 0, 1), BRASS)
bulb = Vector((W - 0.06, ys, Z1 - 0.115))
cyl("LAB_txv_bulb", 0.0085, 0.07, bulb, (1, 0, 0), COPPER)
tube("LAB_txv_capillary", [txv + Vector((0, 0, 0.036)), txv + Vector((0.03, -0.01, 0.12)), bulb + Vector((-0.04, -0.01, -0.03)), bulb + Vector((-0.035, 0, 0))], 0.0012, COPPER)
for i, dx in enumerate((-0.022, 0.022)):
    cyl(f"LAB_bulb_strap_{i}", 0.0105, 0.006, bulb + Vector((dx, 0, 0)), (1, 0, 0), mat("LAB_strap", (0.7, 0.7, 0.7), 1, 0.35), 16)

# ------------------------------------------------------------ drains and the float switch
pz = Z0 + 0.03
prim = Vector((0.07, 0.0, pz)); sec = Vector((W - 0.07, 0.0, pz + 0.02))
tube("LAB_drain_primary", [prim + Vector((0, 0.02, 0)), prim + Vector((0, -0.08, 0)), prim + Vector((-0.02, -0.12, -0.05)), prim + Vector((-0.02, -0.12, -0.35))], 0.0125, PVC)
tube("LAB_drain_secondary", [sec + Vector((0, 0.02, 0)), sec + Vector((0, -0.07, 0)), sec + Vector((0, -0.1, 0))], 0.0125, PVC)
fs = sec + Vector((0, -0.13, 0.02))
box("LAB_float_body", (0.05, 0.05, 0.07), fs, FLOAT)
cyl("LAB_float_cap", 0.024, 0.012, fs + Vector((0, 0, 0.041)), (0, 0, 1), FLOAT)
# its two leads (in series with Y): one from the furnace's Y, one out to the condenser's Y
for i, (m, dz) in enumerate(((WYEL, 0.0), (WRED, 0.0))):
    x = fs.x + (-0.012 if i == 0 else 0.012)
    tube(f"LAB_float_lead_{i}", [Vector((x, fs.y, fs.z + 0.047)), Vector((x, fs.y - 0.02, fs.z + 0.1)), Vector((x - 0.05 + i * 0.1, fs.y - 0.05, fs.z + 0.16))], 0.0018, m)
cp("FS1", Vector((fs.x - 0.012, fs.y - 0.004, fs.z + 0.06)))
cp("FS2", Vector((fs.x + 0.012, fs.y - 0.004, fs.z + 0.06)))
cp("lookPan", Vector((W / 2, 0.06, Z0 + 0.05)))
cp("lookCoil", Vector((W / 2 - 0.08, 0.06, Z0 + 0.3)))
cp("lookBulb", bulb + Vector((0, -0.012, 0)))
cp("lookFilterIndoor", Vector((W / 2, -0.01, -0.06)))
cp("supplyAir", Vector((W / 2, 0.2, Z1 + 0.25)))
cp("returnAir", Vector((-0.005, 0.45, 0.42)))   # the return-air thermometer, on the furnace side where a side return attaches

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
