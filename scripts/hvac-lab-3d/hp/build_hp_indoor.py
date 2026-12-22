"""
HVAC Lab heat pump, indoor: the approved air handler (heatpump-vs-furnace hp_air_handler, owner-approved 2026-10-28)
with the approved thermostat (hp_thermostat) appended beside it on a wall, untouched, plus what the lab needs to put a
meter on: the air handler board's terminal strip (R C Y O G W2), its 3 A fuse and transformer lead, the line lugs and
ground, the blower's plug, and on the heat kit: two strip relays, a limit and a fusible link per stage and each
element's terminals; and the thermostat's sub-base terminals. Every test point is a CP_ empty.
Run:  blender -b <hp_air_handler/part_views.blend> --python build_hp_indoor.py -- <hp_thermostat/part.blend> <out.blend>
"""
import bpy, sys, os, math
from mathutils import Vector

stat_blend, out = sys.argv[-2], sys.argv[-1]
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
BLOCK = mat("LAB_term_block", (0.05, 0.05, 0.055), 0, 0.5)
INK = mat("LAB_ink", (0.93, 0.93, 0.9), 0, 0.5)
DARKINK = mat("LAB_ink_dark", (0.05, 0.05, 0.05), 0, 0.5)
RELAY = mat("LAB_relay_black", (0.04, 0.04, 0.045), 0, 0.45)
CERAMIC = mat("LAB_ceramic", (0.92, 0.9, 0.84), 0, 0.35)
BRASS = mat("LAB_lug_brass", (0.75, 0.6, 0.3), 1, 0.3)
FUSE = mat("LAB_fuse_red", (0.75, 0.12, 0.08), 0, 0.4)
XFRM = mat("LAB_xfr_grey", (0.3, 0.32, 0.33), 0.3, 0.5)
W = {"black": mat("LAB_wire_black", (0.02, 0.02, 0.02), 0, 0.45), "red": mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45), "green": mat("LAB_wire_green", (0.05, 0.45, 0.1), 0, 0.45)}
A = "hp_air_handler."

# ------------------------------------------------------------ the air handler board: terminal strip, fuse, transformer
# The Gold board is hidden and a real air handler control is built on its spot (lib/pcb.py): the R C Y O G W2
# thermostat strip with its bell wire, the 3 A blade fuse on the transformer's 24 V output (its test point is the
# lab's XFR), the blower relay and its BLW quick-connect, the time-delay circuit, the transformer plug; beside it a real
# 24 V transformer, and left of it the 240 V line block (box lugs, barriers) and the ground lug.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
def trim_wiring(prefix, inside):
    """The Gold wiring is one mesh; the stretches that ran to the old board's terminals now cross the new board's face.
    Cut the vertices in front of the board so those wires end at its edge."""
    import bmesh
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith(prefix): continue
        bm = bmesh.new(); bm.from_mesh(o.data); mw = o.matrix_world
        kill = [v for v in bm.verts if inside(mw @ v.co)]
        if kill: bmesh.ops.delete(bm, geom=kill, context="VERTS"); bm.to_mesh(o.data); o.data.update()
        bm.free()
for o in bpy.data.objects:
    if o.name.startswith(A + "control_board"):
        o.hide_render = True; o.hide_viewport = True
trim_wiring(A + "wiring", lambda q: q.y < -0.2745 and 0.066 < q.x < 0.2185 and 1.1265 < q.z < 1.1976)
GREEN_SCREW = mat("LAB_ground_green", (0.06, 0.4, 0.1), 0, 0.35)
COPPERL = mat("LAB_lug_copper", (0.8, 0.45, 0.25), 1, 0.3)
STEEL = mat("LAB_xfmr_steel", (0.2, 0.2, 0.21), 0.6, 0.45)
PLATE = mat("LAB_xfmr_plate", (0.62, 0.63, 0.65), 0.9, 0.35)
PAPER = mat("LAB_xfmr_paper", (0.86, 0.68, 0.2), 0, 0.55)
LAM = mat("LAB_xfmr_lamline", (0.12, 0.12, 0.13), 0.5, 0.5)
STICK = mat("LAB_xfmr_label", (0.9, 0.9, 0.86), 0, 0.5)
for c_, rgb in {"white": (0.85, 0.85, 0.82), "blue": (0.04, 0.12, 0.45), "yellow": (0.75, 0.6, 0.05), "orange": (0.8, 0.35, 0.05)}.items():
    W[c_] = mat(f"LAB_wire_{c_}", rgb, 0, 0.45)
r = bounds(A + "control_board")
if r:
    c, mn, mx = r
    face = mn.y - 0.004
    ab = pcb.Board("LAB_ahboard", origin=(mn.x + 0.001, -0.2739, mn.z + 0.0005), normal=(0, -1, 0), width=0.15, height=0.07, collection=col, seed=51)
    ab.traces(40)
    ab.screws(corners=("tl", "tr", "bl"))
    strip = ab.screw_terminal(0.036, 0.004, 6, ref=" ", labels=["R", "C", "Y", "O", "G", "W2"], pitch=0.0145)
    ab.label("THERMOSTAT  24 VAC", 0.0795, 0.0175, 0.0024)
    for k, colour in enumerate(("red", "blue", "yellow", "orange", "green", "white")):
        x = 0.036 + 0.0145 * (k + 0.5)
        ab._wire(f"ah_tstat_{colour}", [ab.P(x, 0.0055, 0.006), ab.P(x, 0.0, 0.007), ab.P(x, -0.006, -0.002), ab.P(x, -0.008, -0.02)], 0.0008, ab.M[f"wire_{colour}"])
    fu = ab.blade_fuse(0.112, 0.05, amps="3", ref="F1  3A")
    ab.relay(0.01, 0.034, w=0.021, d=0.014, h=0.017, ref="K1 BLOWER", body="relay_blue", rating="24VAC 30A")
    ab.relay(0.036, 0.034, w=0.0155, d=0.0102, h=0.0122, ref="K2 HEAT", body="relay_black", rating="24VAC 10A")
    bro = ab.spade(0.07, 0.055, ref="BLW", wire="black", wire_dir=(0, 1), wire_len=0.02, label_at="left")
    ab.ic(0.085, 0.03, pins=8, ref="U1", part="TDR 60S")
    ab.elcap(0.1, 0.038, 0.0035, 0.009, ref="C1", rating="47uF 50V")
    ab.smd_field(0.06, 0.024, 0.02, 0.008, count=8)
    ab.disc(0.077, 0.04, ref="C2")
    ab.axial(0.09, 0.044, length=0.009, ref="R1")
    ab.led(0.008, 0.062, "led_green", ref="PWR")
    xf = ab.connector(0.128, 0.02, 2, ref="CN1", name="XFMR", pitch=0.00396, wires=["red", "yellow"], wire_dir=(1, 0), wire_len=0.02, wire_drop=True)
    ab.label("AIR HANDLER CONTROL", 0.045, 0.065, 0.0024)
    fwd = Vector((0, -0.002, 0))
    for node, pt in zip(("AR", "AC", "AY", "AO", "AG", "AW"), strip): mark(node, pt + fwd)
    mark("XFR", fu[1] + fwd)
    mark("BRO", bro + fwd)
    # the 24 V transformer right of the board
    tx, tz, ty = mx.x + 0.035, c.z, -0.29
    box("LAB_xfmr_plate", (0.066, 0.002, 0.05), Vector((tx, ty + 0.016, tz)), PLATE)
    box("LAB_xfmr_core", (0.046, 0.026, 0.034), Vector((tx, ty, tz)), STEEL)
    for k in range(9):
        box(f"LAB_xfmr_lam_{k}", (0.0005, 0.0262, 0.0342), Vector((tx - 0.022 + k * 0.0055, ty, tz)), LAM)
    box("LAB_xfmr_coil", (0.024, 0.03, 0.03), Vector((tx, ty - 0.002, tz)), PAPER)
    box("LAB_xfmr_sticker", (0.02, 0.0005, 0.016), Vector((tx, ty - 0.0173, tz + 0.002)), STICK)
    for k, ln in enumerate(("CLASS 2", "PRI 240V", "SEC 24V 40VA")):
        text(f"LAB_xfmr_txt_{k}", ln, Vector((tx, ty - 0.0177, tz + 0.007 - 0.0048 * k)), 0.0022, DARKINK)
    for k, colour in enumerate(("black", "red")):
        wire(f"LAB_xfmr_pri_{colour}", [Vector((tx + 0.016 - 0.005 * k, ty - 0.004, tz + 0.017)), Vector((tx + 0.022 - 0.005 * k, ty + 0.004, tz + 0.03)), Vector((tx + 0.025 - 0.005 * k, ty + 0.02, tz + 0.06))], 0.0012, W[colour])
    # the 240 V line block, left of the board: black base, barriers, tinned box lugs with their set screws
    lx = mn.x - 0.06
    box("LAB_ah_lineblock", (0.05, 0.012, 0.04), Vector((lx + 0.012, face + 0.008, c.z + 0.002)), BLOCK)
    for k, bx in enumerate((lx - 0.012, lx + 0.012, lx + 0.036)):
        box(f"LAB_ah_barrier_{k}", (0.002, 0.008, 0.04), Vector((bx, face + 0.0, c.z + 0.002)), BLOCK)
    for i, (node, colour) in enumerate((("AL1", "black"), ("AL2", "red"))):
        x = lx + 0.024 * i
        box(f"LAB_ah_lug_{node}", (0.014, 0.008, 0.016), Vector((x, face - 0.0, c.z)), SCREW)
        cyl(f"LAB_ah_lugscrew_{node}", 0.0042, 0.003, Vector((x, face - 0.0055, c.z)), (0, -1, 0), SCREW)
        box(f"LAB_ah_lugslot_{node}", (0.007, 0.0006, 0.001), Vector((x, face - 0.0071, c.z)), DARKINK)
        text(f"LAB_ah_lug_label_{node}", "L1" if i == 0 else "L2", Vector((x, face + 0.0015, c.z + 0.015)), 0.0055, INK)
        wire(f"LAB_ah_feed_{node}", [Vector((x, face + 0.002, c.z + 0.008)), Vector((x, face + 0.012, c.z + 0.05)), Vector((x, 0.0, 1.24))], 0.003, W[colour])
        mark(node, Vector((x, face - 0.009, c.z)))
    g = Vector((lx + 0.06, face + 0.002, c.z - 0.03))
    box("LAB_ah_ground_base", (0.018, 0.003, 0.026), g + Vector((0, 0.002, 0)), SCREW)
    box("LAB_ah_ground", (0.012, 0.008, 0.014), g + Vector((0, -0.002, 0)), COPPERL)
    cyl("LAB_ah_ground_screw", 0.004, 0.003, g + Vector((0, -0.0075, 0)), (0, -1, 0), GREEN_SCREW)
    text("LAB_ah_ground_label", "GND", g + Vector((0, 0.0003, 0.017)), 0.0045, DARKINK)
    mark("ACHASSIS", g + Vector((0, -0.011, 0)))

# ------------------------------------------------------------ the blower's plug
r = bounds(A + "blower_motor_plugs")
if r:
    c, mn, mx = r
    mark("BLW1", Vector((c.x, mn.y - 0.002, c.z + 0.004))); mark("BLW2", Vector((c.x, mn.y - 0.002, c.z - 0.006)))

# ------------------------------------------------------------ the heat kit: relays, limits, fusible links, elements
for stage, part in ((1, "heater_element_stage1"), (2, "heater_element_stage2")):
    r = bounds(A + part)
    if not r: continue
    c, mn, mx = r
    face = mn.y - 0.003
    # the element's two terminals at its front end
    for j, dx in enumerate((-0.03, 0.03)):
        p = Vector((c.x + dx, face, c.z))
        cyl(f"LAB_el{stage}_post{j}", 0.0035, 0.01, p + Vector((0, -0.004, 0)), (0, -1, 0), SCREW)
        mark(f"EL{stage}{'AB'[j]}", p + Vector((0, -0.01, 0)))
    # the limit (a disc) and the fusible link (a ceramic tube) in series ahead of the element, above it
    lim = Vector((c.x - 0.03, face, mx.z + 0.03))
    cyl(f"LAB_limit{stage}", 0.009, 0.006, lim + Vector((0, -0.003, 0)), (0, -1, 0), RELAY)
    text(f"LAB_limit{stage}_label", "LIMIT", lim + Vector((0, -0.0065, 0.016)), 0.0045, DARKINK)
    mark(f"LM{stage}A", lim + Vector((-0.012, -0.008, 0))); mark(f"LM{stage}B", lim + Vector((0.012, -0.008, 0)))
    link_p = Vector((c.x + 0.012, face - 0.004, mx.z + 0.03))
    cyl(f"LAB_link{stage}", 0.0035, 0.024, link_p, (1, 0, 0), CERAMIC)
    text(f"LAB_link{stage}_label", "LINK", link_p + Vector((0, -0.003, 0.012)), 0.0045, DARKINK)
    # the stage's relay up on the kit's rail, with its load terminal
    rel = Vector((c.x, face, mx.z + 0.07))
    box(f"LAB_relay{stage}", (0.034, 0.018, 0.026), rel + Vector((0, 0.005, 0)), RELAY)
    text(f"LAB_relay{stage}_label", f"HEAT {stage}", rel + Vector((0, -0.0045, 0.006)), 0.005, INK)
    cyl(f"LAB_relay{stage}_term", 0.0028, 0.004, rel + Vector((0.01, -0.005, -0.008)), (0, -1, 0), SCREW)
    mark(f"K{stage}O", rel + Vector((0.01, -0.008, -0.008)))
    # wiring between them: relay -> limit -> link -> element A, element B -> back to L2
    pk = rel + Vector((0.01, -0.006, -0.008)); pa = lim + Vector((-0.012, -0.004, 0)); pb = lim + Vector((0.012, -0.004, 0))
    pe = Vector((c.x - 0.03, face - 0.006, c.z))
    wire(f"LAB_h{stage}_feed", [pk, pk + Vector((-0.02, -0.004, -0.015)), pa], 0.0018, W["black"])
    wire(f"LAB_h{stage}_mid", [pb, link_p + Vector((-0.012, 0, 0))], 0.0018, W["black"])
    wire(f"LAB_h{stage}_toel", [link_p + Vector((0.012, 0, 0)), link_p + Vector((0.01, -0.006, -0.02)), pe + Vector((0, 0, 0.012)), pe], 0.0018, W["black"])
    pr = Vector((c.x + 0.03, face - 0.006, c.z))
    wire(f"LAB_h{stage}_ret", [pr, pr + Vector((0.01, -0.006, -0.03)), Vector((c.x + 0.05, face - 0.004, mn.z - 0.04))], 0.0018, W["red"])
mark("lookStrips", Vector((0.0, -0.32, 1.06)))

# ------------------------------------------------------------ probes and looks
r = bounds(A + "filter")
if r: mark("lookFilter", Vector((r[0].x, r[1].y - 0.01, r[0].z)))
r = bounds(A + "blower_motor_body")
if r: mark("lookBlower", Vector((r[0].x, r[1].y - 0.005, r[0].z)))
mark("supplyAir", Vector((0.0, -0.2, 1.24)))
mark("returnAir", Vector((0.0, -0.32, 0.03)))

# ------------------------------------------------------------ the thermostat on its wall, beside the air handler
with bpy.data.libraries.load(stat_blend, link=False) as (src, dst):
    dst.objects = [n for n in src.objects if n.startswith("hp_thermostat") and "cutter" not in n]
OFF = Vector((-0.75, -0.25, 1.0))
for o in dst.objects:
    if o is None: continue
    col.objects.link(o)
    if o.parent is None: o.location = o.location + OFF
bpy.context.view_layer.update()
# The thermostat's own sub-base already carries seven screw terminals, lettered R C Y G O/B W2/AUX E: the points go
# on those screws (measured off the model: evenly spaced across the plate, above its legend).
r = bounds("hp_thermostat.back_plate")
if r:
    c, mn, mx = r
    span = 0.0758                       # first screw to last, metres
    z = c.z + 0.0135
    for i, node in enumerate(("STR", "STC", "STY", "STG", "STO", "STW", None)):
        if node: mark(node, Vector((c.x - span / 2 + span * i / 6, mn.y - 0.006, z)))
# A painted wall behind it, wide enough to fill the thermostat's pictures (the model's own wall piece is small).
r = bounds("hp_thermostat.wall_section")
if r:
    c, mn, mx = r
    box("LAB_stat_wall", (1.6, 0.01, 1.4), (c.x, mx.y + 0.006, c.z), mat("LAB_wall_paint", (0.6, 0.58, 0.54), 0, 0.85))
r = bounds("hp_thermostat.display_face")
if r:
    mark("lookStatMode", Vector((r[0].x, r[1].y - 0.003, r[0].z + 0.008)))
    mark("lookStatSetting", Vector((r[0].x, r[1].y - 0.003, r[0].z - 0.01)))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
