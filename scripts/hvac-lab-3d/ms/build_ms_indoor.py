"""
HVAC Lab mini split, indoor: the Gold wall head (five-home-systems ms_indoor_head) untouched, on a painted wall with
the remote beside it, plus what the lab needs: a test-point board on the front of its control box (the fuse, the DC
fan motor's connector, the room and coil thermistor connectors), the S1 S2 S3 terminal block under the head, and
the operation lamp's readout. Every test point is a CP_ empty.
Run:  blender -b <ms_indoor_head/part_views.blend> --python build_ms_indoor.py -- <out.blend>
"""
import bpy, sys, os, math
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

# ------------------------------------------------------------ the control box's main board (its cover off)
# A real indoor main board at its real size (about 89 x 150 mm), built by lib/pcb.py: mains input, fuse, surge varistor,
# X2 capacitor and line filter up top behind a high-voltage line; the switching supply in the middle (bulk capacitor,
# transformer, switcher chip, regulator on its heatsink, relay); the microcontroller and its plugs along the bottom edge
# (room and coil thermistors, display, swing motor, DC fan motor), each with its harness. The lab's points sit on the
# fuse's end caps and on the back of the fan, room and coil plugs, where a meter lead back-probes.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
r = bounds(H + "indoor_control_box")
if r:
    c, mn, mx = r
    b = pcb.Board("LAB_board", origin=(mn.x + 0.005, mn.y - 0.002, c.z + 0.012 - 0.075), normal=(0, -1, 0), width=0.089, height=0.15, collection=col, seed=7)
    W, Hh = b.w, b.h
    b.traces(42)
    b.bus(0.026, 0.0435, 0.03, n=5); b.bus(0.0435, 0.031, 0.006, n=4, along="v"); b.bus(0.012, 0.055, 0.018, n=3)
    b.screws(corners=("bl", "tl", "tr"))
    # high-voltage input
    b.connector(0.008, 0.131, 3, ref="CN1", name="AC", wires=["black", "white", "red"], wire_dir=(0, 1), wire_len=0.03, label_at="below")
    f1, f2 = b.fuse(0.022, 0.141, ref="F1 FUSE", rating="T3.15A 250V")
    b.varistor(0.05, 0.124, ref="ZNR1")
    b.x2cap(0.058, 0.137, ref="CX1")
    b.choke(0.062, 0.117, ref="LF1")
    b.block(0.006, 0.112, 0.014, 0.005, 0.0055, ref="BD1", marking="KBP206")
    b.dashed(0.003, W - 0.003, 0.106)
    b.label("DANGER  HIGH VOLTAGE", 0.044, 0.1085, 0.0017)
    # switching supply
    b.elcap(0.012, 0.09, 0.0065, 0.02, ref="C1", rating="47uF 450V")
    b.transformer(0.024, 0.082, ref="T1")
    b.ic(0.048, 0.099, pins=8, ref="U3", part="VIPER22A")
    b.regulator_on_heatsink(0.066, 0.088, ref="IC3", part="7805")
    b.elcap(0.053, 0.088, 0.004, 0.011, ref="C2", rating="470uF 25V")
    b.elcap(0.0545, 0.072, 0.0032, 0.008, ref="C3", rating="220uF 16V")
    b.relay(0.066, 0.062, ref="RY1", body="relay_black", rating="12VDC 10A")
    b.smd_field(0.02, 0.063, 0.025, 0.012, count=18)
    b.axial(0.03, 0.102, ref="R1", bands=("brown", "black", "yellow", "gold"))
    b.axial(0.004, 0.063, ref="R2", bands=("red", "red", "orange", "gold"))
    b.disc(0.0175, 0.062, ref="C5")
    b.disc(0.064, 0.05, ref="C6")
    b.jumper(0.006, 0.072, 0.012, ref="J1"); b.jumper(0.046, 0.06, 0.012, along="v", ref="J2")
    # control
    b.qfp(0.03, 0.029, size=0.012, ref="U1", part="R5F100")
    b.crystal(0.045, 0.046, ref="X1")
    b.ic(0.012, 0.049, pins=8, ref="U2", part="24C04")
    b.ic(0.05, 0.029, pins=16, ref="U4", part="ULN2003")
    b.buzzer(0.077, 0.04, ref="BZ1")
    b.led(0.084, 0.054, "led_green", ref="LED1")
    b.block(0.007, 0.034, 0.007, 0.0045, 0.003, ref="PC1", marking="PC817")
    b.block(0.016, 0.034, 0.007, 0.0045, 0.003, ref="PC2", marking="PC817")
    b.smd_field(0.004, 0.0195, 0.08, 0.006, count=30)
    b.smd_field(0.005, 0.040, 0.022, 0.005, count=10)
    b.label("IDU MAIN  REV C", 0.045, 0.056, 0.0019)
    b.label("94V-0  2608", 0.038, 0.0525, 0.0012)
    # the plugs along the bottom edge, harnesses running down off the board
    room = b.connector(0.0075, 0.004, 2, ref="CN5", name="ROOM", pitch=0.00396, wires=["white"], wire_len=0.024, wire_drop=True)
    coil = b.connector(0.0194, 0.004, 2, ref="CN6", name="COIL", pitch=0.00396, wires=["black"], wire_len=0.024, wire_drop=True)
    b.connector(0.0313, 0.004, 6, ref="CN7", name="DISP", wires=["gray", "brown", "red", "orange", "yellow", "green"], wire_len=0.024, wire_drop=True)
    # the DC fan motor's plug: 3.96 mm, its 300 V pin kept clear of the others by empty positions
    fan = b.connector(0.0503, 0.004, 5, ref="CN9", name="FAN", pitch=0.00396, positions=(0, 2, 4), wires=["red", "yellow", "black"], wire_len=0.024, wire_drop=True)
    b.connector(0.0741, 0.004, 5, ref="CN8", name="SWING", wires=["red", "orange", "yellow", "white", "blue"], wire_len=0.024, wire_drop=True)
    push = Vector((0, -0.0012, 0))   # a hair in front of the surface, where the lead touches
    mark("IFU1", f1 + push); mark("IFU2", f2 + push)
    for node, p in zip(("IFV", "IFS", "IFG"), fan): mark(node, p + push)
    for node, p in zip(("TR1", "TR2"), room): mark(node, p + push)
    for node, p in zip(("TI1", "TI2"), coil): mark(node, p + push)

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
