"""
HVAC Lab mini split, indoor: the Gold wall head (five-home-systems ms_indoor_head) untouched, on a painted wall with
the remote beside it, plus what the lab needs: a test-point board on the front of its control box (the fuse, the DC
fan motor's connector, the room and coil thermistor connectors), the S1 S2 S3 terminal block under the head, and
the operation lamp's readout. Every test point is a CP_ empty.
Run:  blender -b <ms_indoor_head/part_views.blend> --python build_ms_indoor.py -- <out.blend>
"""
import bpy, sys, math
from mathutils import Vector

out = sys.argv[-1]
col = bpy.data.collections.new("LAB_ADDED"); bpy.context.scene.collection.children.link(col)

def mat(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    return m

def link(o, m=None):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)
    if m: o.data.materials.clear(); o.data.materials.append(m)
    return o

def cyl(name, r, depth, loc, axis, m):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=24, location=loc)
    o = bpy.context.object; o.name = name
    o.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler()
    return link(o, m)

def box(name, size, loc, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return link(o, m)

def wire(name, pts, r, m):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); col.objects.link(o); cu.materials.append(m)
    return o

def text(name, body, loc, size, m, rot=(math.radians(90), 0, 0)):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; col.objects.link(o); cu.materials.append(m)
    return o

def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = p; col.objects.link(e)

def bounds(name):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    return (mn + mx) / 2, mn, mx


SCREW = mat("LAB_screw", (0.75, 0.75, 0.72), 1, 0.3)
BLOCK = mat("LAB_term_block", (0.06, 0.06, 0.065), 0, 0.5)
INK = mat("LAB_ink", (0.93, 0.93, 0.9), 0, 0.5)
DARK = mat("LAB_ink_dark", (0.05, 0.05, 0.05), 0, 0.5)
CONN = mat("LAB_conn_white", (0.92, 0.9, 0.84), 0, 0.45)
PCB = mat("LAB_pcb", (0.015, 0.12, 0.05), 0, 0.55)
FUSE = mat("LAB_glass", (0.85, 0.85, 0.8), 0, 0.1)
WALL = mat("LAB_wall_paint", (0.62, 0.6, 0.56), 0, 0.85)
REMOTE = mat("LAB_remote_white", (0.92, 0.92, 0.9), 0, 0.4)
SCREEN = mat("LAB_remote_screen", (0.55, 0.62, 0.55), 0, 0.3)
H = "ms_indoor_head."

box("LAB_wall", (3.0, 0.02, 2.0), (0.2, 0.012, 0.1), WALL)

# ------------------------------------------------------------ the control box's test-point board (its cover off)
r = bounds(H + "indoor_control_box")
if r:
    c, mn, mx = r
    face = mn.y - 0.003
    box("LAB_head_pcb", (mx.x - mn.x - 0.01, 0.003, 0.15), (c.x, face + 0.002, c.z + 0.012), PCB)
    def pins(name, nodes, letters, x, z):
        box(f"LAB_conn_{name}", (0.009 * len(nodes) + 0.004, 0.006, 0.011), (x + 0.0045 * (len(nodes) - 1), face - 0.002, z), CONN)
        for k, node in enumerate(nodes):
            p = Vector((x + 0.009 * k, face - 0.005, z))
            cyl(f"LAB_pin_{name}_{k}", 0.0016, 0.004, p, (0, -1, 0), SCREW)
            mark(node, p + Vector((0, -0.002, 0)))
        text(f"LAB_lbl_{name}", name, Vector((x + 0.0045 * (len(nodes) - 1), face - 0.0012, z + 0.012)), 0.0055, INK)
    x0 = mn.x + 0.015
    # the fuse (glass tube) up top
    cyl("LAB_head_fuse", 0.0028, 0.022, Vector((x0 + 0.02, face - 0.004, mx.z - 0.025)), (1, 0, 0), FUSE)
    mark("IFU1", Vector((x0 + 0.009, face - 0.006, mx.z - 0.025))); mark("IFU2", Vector((x0 + 0.031, face - 0.006, mx.z - 0.025)))
    text("LAB_lbl_fuse", "FUSE", Vector((x0 + 0.02, face - 0.0012, mx.z - 0.012)), 0.0055, INK)
    pins("FAN", ["IFV", "IFS", "IFG"], ["V", "S", "G"], x0, c.z + 0.02)
    pins("ROOM", ["TR1", "TR2"], ["R", "R"], x0, c.z - 0.025)
    pins("COIL", ["TI1", "TI2"], ["C", "C"], x0 + 0.04, c.z - 0.025)

# ------------------------------------------------------------ the S1 S2 S3 terminal block under the head
r = bounds(H + "terminal_cover")
if r:
    c, mn, mx = r
    for k, (node, letter) in enumerate((("IS1", "S1"), ("IS2", "S2"), ("IS3", "S3"))):
        p = Vector((mn.x + 0.012 + k * 0.022, c.y, mn.z - 0.006))
        box(f"LAB_itb_{node}", (0.02, 0.026, 0.01), p, BLOCK)
        cyl(f"LAB_itb_screw_{node}", 0.0035, 0.004, p + Vector((0, 0, -0.006)), (0, 0, -1), SCREW)
        text(f"LAB_itb_letter_{node}", letter, p + Vector((0, -0.009, -0.0055)), 0.006, INK, (math.radians(180), 0, 0))
        mark(node, p + Vector((0, 0, -0.009)))

# ------------------------------------------------------------ the lamp, the remote, the looks and probes
r = bounds(H + "display_window")
if r: mark("lamp", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
box("LAB_remote", (0.05, 0.012, 0.14), (0.62, -0.004, 0.08), REMOTE)
box("LAB_remote_screen", (0.036, 0.002, 0.04), (0.62, -0.011, 0.12), SCREEN)
text("LAB_remote_text", "COOL 72", Vector((0.62, -0.0125, 0.12)), 0.009, DARK)
mark("lookRemote", Vector((0.62, -0.013, 0.12)))
r = bounds(H + "horizontal_louver")
if r: mark("lookLouver", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
r = bounds(H + "air_filter_left")
if r: mark("lookFilters", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
r = bounds(H + "drain_pan")
if r: mark("lookDrain", Vector((r[1].x + 0.05, r[1].y - 0.004, r[0].z)))
mark("supplyAir", Vector((0.0, -0.26, 0.0)))
mark("returnAir", Vector((0.0, -0.12, 0.29)))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
