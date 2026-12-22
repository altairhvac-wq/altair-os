"""
HVAC Lab heat pump, outdoor: builds the lab's scene from the approved heat pump outdoor unit (heatpump-vs-furnace
hp_outdoor_unit, owner-approved 2026-10-28) without touching it, and adds what the lab needs to put a meter on: the
compressor's terminal and the disconnect (the same as the AC Lab's), the line set, terminals on the defrost board
(R, C, Y, O, W2 out, the valve's output, FAN, the coil sensor's pins and the TEST pins), spades on the reversing
valve's coil and both pressure switches, the coil sensor's leads, and every test point as a CP_ empty.
Run:  blender -b <hp_outdoor_unit/part_views.blend> --python build_hp_outdoor.py -- <out.blend>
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

def box(name, size, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return link(o, m)

def wire(name, pts, r, m):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); col.objects.link(o)
    cu.materials.append(m)
    return o

def text(name, body, loc, size, m, rot):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; col.objects.link(o); cu.materials.append(m)
    return o

CERAMIC = mat("LAB_ceramic", (0.92, 0.9, 0.84), 0, 0.35)
PIN = mat("LAB_pin_nickel", (0.8, 0.8, 0.78), 1, 0.25)
INK = mat("LAB_ink", (0.93, 0.93, 0.9), 0, 0.5)   # white letters on the black box
WIRES = {"C": mat("LAB_wire_black", (0.02, 0.02, 0.02), 0, 0.45), "S": mat("LAB_wire_yellow", (0.85, 0.65, 0.05), 0, 0.45), "R": mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45)}
BOOT = {k: m for k, m in WIRES.items()}

# ------------------------------------------------------------ the compressor terminal
# The model's terminal box carries its own bent pins and letters; the lab replaces the whole face with one clean set.
for n in ("comp_scroll.hermetic_terminal", "comp_scroll.terminal_box"):
    old = bpy.data.objects.get(n)
    if old: old.hide_render = True; old.hide_viewport = True
BOXBLACK = mat("LAB_box_black", (0.035, 0.035, 0.038), 0, 0.55)
# the terminal box: an open-front box around the terminal, the same size and place as the model's
box("LAB_term_back", (0.076, 0.004, 0.074), (0.019, -0.0755, 0.181), BOXBLACK)
for nm, size, loc in (("LAB_term_side_l", (0.003, 0.03, 0.074), (-0.0185, -0.0885, 0.181)), ("LAB_term_side_r", (0.003, 0.03, 0.074), (0.0565, -0.0885, 0.181)),
                      ("LAB_term_top", (0.076, 0.03, 0.003), (0.019, -0.0885, 0.2165))):
    box(nm, size, loc, BOXBLACK)
center = Vector((0.018, -0.0775, 0.183))     # on the terminal plate, which faces -y
out_dir = Vector((0, -1, 0))
cyl("LAB_fusite", 0.0115, 0.003, center + out_dir * 0.0015, out_dir, CERAMIC)
r = 0.0068
PINS = {"C": Vector((0, 0, r)), "S": Vector((-r * 0.87, 0, -r * 0.5)), "R": Vector((r * 0.87, 0, -r * 0.5))}
cp = {}
for k, off in PINS.items():
    base = center + off
    cyl(f"LAB_pin_{k}", 0.0011, 0.012, base + out_dir * 0.006, out_dir, PIN)
    # the female spade (insulated boot in the wire's colour) pushed on the pin
    box(f"LAB_spade_{k}", (0.0062, 0.0085, 0.0036), base + out_dir * 0.0085, BOOT[k])
    tail = base + out_dir * 0.0128
    # wires: out of the spade, down and out through the bottom of the box
    reach = 0.016 if k == "C" else 0.007   # the top wire stands further off so it never hides the two below
    wire(f"LAB_wire_{k}", [tail, tail + Vector((0, -reach, -0.004)), Vector((center.x + off.x * 0.9, -0.083 - reach, 0.150)), Vector((0.02 + off.x * 0.8, -0.105, 0.118))], 0.0017, WIRES[k])
    # the letter stamped beside the pin
    side = {"C": Vector((0.0, 0, 0.0175)), "S": Vector((-0.019, 0, 0.0)), "R": Vector((0.019, 0, 0.0))}[k]
    lab = center + side + Vector((0, -0.0004, 0))   # on the plate, beside its pin and clear of the wires
    text(f"LAB_letter_{k}", k, lab + out_dir * 0.0001, 0.0058, INK, (math.radians(90), 0, 0))
    cp[k] = base + out_dir * 0.0128
# connection points the lab projects onto the pictures
for k, p in cp.items():
    e = bpy.data.objects.new(f"CP_comp{k}", None); e.location = p; col.objects.link(e)

# ------------------------------------------------------------ the disconnect on the house wall
# A 60 A fused pull-out (the common residential kind): line lugs at the top fed from the panel, the pull-out block
# carrying two cartridge fuses, load lugs at the bottom feeding the whip to the condenser, a ground bar.
GALV = mat("LAB_galv_grey", (0.55, 0.57, 0.58), 0.6, 0.45)
WALL = mat("LAB_wall_siding", (0.78, 0.75, 0.7), 0, 0.8)
PLASTIC = mat("LAB_pullout_black", (0.03, 0.03, 0.03), 0, 0.5)
FUSE = mat("LAB_fuse_tube", (0.62, 0.42, 0.2), 0, 0.55)
BRASS = mat("LAB_lug_brass", (0.75, 0.6, 0.3), 1, 0.3)
COPPER = mat("LAB_copper", (0.75, 0.4, 0.25), 1, 0.3)
GREEN = mat("LAB_wire_green", (0.05, 0.45, 0.1), 0, 0.45)
WBLACK = WIRES["C"]; WRED = WIRES["R"]
X0, Y0, Z0 = 0.62, 0.38, 0.95     # the box's centre, on a wall behind and to the side of the unit (wall face at y = 0.43)
box("LAB_wall", (2.4, 0.04, 2.2), (X0 - 0.3, 0.45, 1.0), WALL)
box("LAB_disc_back", (0.2, 0.01, 0.3), (X0, Y0 + 0.045, Z0), GALV)
for nm, size, loc in (("l", (0.01, 0.09, 0.3), (X0 - 0.095, Y0, Z0)), ("r", (0.01, 0.09, 0.3), (X0 + 0.095, Y0, Z0)),
                      ("t", (0.2, 0.09, 0.01), (X0, Y0, Z0 + 0.145)), ("b", (0.2, 0.09, 0.01), (X0, Y0, Z0 - 0.145))):
    box(f"LAB_disc_side_{nm}", size, loc, GALV)
# insulating base and lugs
box("LAB_disc_base", (0.15, 0.02, 0.22), (X0, Y0 + 0.03, Z0), PLASTIC)
DISC = {}
for i, (leg, w) in enumerate((("1", WBLACK), ("2", WRED))):
    x = X0 - 0.035 + i * 0.07
    box(f"LAB_lug_line{leg}", (0.026, 0.02, 0.022), (x, Y0 + 0.012, Z0 + 0.085), BRASS)
    box(f"LAB_lug_load{leg}", (0.026, 0.02, 0.022), (x, Y0 + 0.012, Z0 - 0.085), BRASS)
    # fuse clips on the pull-out, and the fuse between them
    cyl(f"LAB_fuse{leg}", 0.0105, 0.075, (x, Y0 - 0.006, Z0), (0, 0, 1), FUSE)
    cyl(f"LAB_fusecap{leg}_t", 0.0115, 0.012, (x, Y0 - 0.006, Z0 + 0.04), (0, 0, 1), COPPER)
    cyl(f"LAB_fusecap{leg}_b", 0.0115, 0.012, (x, Y0 - 0.006, Z0 - 0.04), (0, 0, 1), COPPER)
    # feed from the panel (top conduit) and the whip (bottom), each wire into its lug
    wire(f"LAB_feed{leg}", [Vector((x, Y0 + 0.02, Z0 + 0.16)), Vector((x, Y0 + 0.012, Z0 + 0.12)), Vector((x, Y0 + 0.004, Z0 + 0.094))], 0.0045, w)
    wire(f"LAB_whipw{leg}", [Vector((x, Y0 + 0.004, Z0 - 0.094)), Vector((x, Y0 + 0.012, Z0 - 0.12)), Vector((x * 0.5 + X0 * 0.5, Y0 + 0.02, Z0 - 0.16))], 0.0045, w)
    DISC[f"DL{leg}"] = Vector((x, Y0 - 0.002, Z0 + 0.085)); DISC[f"DT{leg}"] = Vector((x, Y0 - 0.002, Z0 - 0.085))
# the pull-out handle across the fuses
box("LAB_pullout", (0.12, 0.018, 0.03), (X0, Y0 - 0.022, Z0 + 0.0), PLASTIC)
# ground bar and wire
box("LAB_ground_bar", (0.05, 0.01, 0.012), (X0 + 0.05, Y0 + 0.035, Z0 - 0.125), BRASS)
wire("LAB_ground_w", [Vector((X0 + 0.05, Y0 + 0.03, Z0 - 0.12)), Vector((X0 + 0.03, Y0 + 0.03, Z0 - 0.14)), Vector((X0, Y0 + 0.03, Z0 - 0.16))], 0.003, GREEN)
DISC["DCHASSIS"] = Vector((X0 + 0.05, Y0 + 0.028, Z0 - 0.125))
# conduits: the feed from above, the whip from below to the condenser's power inlet
cyl("LAB_conduit_top", 0.012, 0.8, (X0, Y0 + 0.02, Z0 + 0.55), (0, 0, 1), GALV)
inlet = bpy.data.objects.get("CP_power_inlet")
tgt = inlet.matrix_world.translation.copy() if inlet else Vector((0.5, -0.16, 0.2))
wire("LAB_whip", [Vector((X0, Y0 + 0.02, Z0 - 0.15)), Vector((X0, Y0 - 0.05, Z0 - 0.5)), Vector((tgt.x + 0.1, tgt.y + 0.05, tgt.z + 0.05)), tgt], 0.011, GALV)
for k, p in DISC.items():
    e = bpy.data.objects.new(f"CP_{k}", None); e.location = p; col.objects.link(e)

pw = bpy.data.objects.get("hp_outdoor_unit.power_whip")
if pw: pw.hide_render = True; pw.hide_viewport = True   # the lab's own whip runs from the disconnect to the inlet


# ------------------------------------------------------------ the line set out to the house
FOAM = mat("LAB_armaflex", (0.03, 0.03, 0.03), 0, 0.85)
def cp(name, fallback):
    o = bpy.data.objects.get(name)
    return o.matrix_world.translation.copy() if o else Vector(fallback)
liq = cp("CP_liquid_line_connection", (0.455, -0.239, 0.108))
vap = cp("CP_vapor_line_connection", (0.455, -0.284, 0.183))
L = [liq, liq + Vector((0.06, 0, 0)), liq + Vector((0.3, 0.0, 0.0)), liq + Vector((0.44, 0.1, 0.05)), Vector((liq.x + 0.47, 0.42, 0.25)), Vector((liq.x + 0.47, 0.42, 2.6))]
wire("LAB_liquid_line", L, 0.0048, COPPER)
V = [vap, vap + Vector((0.06, 0, 0)), vap + Vector((0.3, 0.0, 0.0)), vap + Vector((0.42, 0.1, 0.08)), Vector((vap.x + 0.4, 0.42, 0.3)), Vector((vap.x + 0.4, 0.42, 2.6))]
wire("LAB_vapor_line", V, 0.0095, COPPER)
wire("LAB_vapor_foam", V[1:], 0.017, FOAM)

def centre(name, face=None):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    c = (mn + mx) / 2
    if face == "+x": c.x = mx.x
    if face == "top": c.z = mx.z
    return c, mn, mx
def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = p; col.objects.link(e)
U = "hp_outdoor_unit."
mark("liquidLine", liq + Vector((0.11, 0, 0.006)))
mark("vaporLine", vap + Vector((0.11, 0, 0.012)))

# ------------------------------------------------------------ the contactor and the capacitor
c, mn, mx = centre(U + "contactor_line_side", "+x"); mark("CL1", Vector((mx.x, mn.y + 0.25 * (mx.y - mn.y), c.z))); mark("CL2", Vector((mx.x, mn.y + 0.75 * (mx.y - mn.y), c.z)))
c, mn, mx = centre(U + "contactor_load_side", "+x"); mark("CT1", Vector((mx.x, mn.y + 0.25 * (mx.y - mn.y), c.z))); mark("CT2", Vector((mx.x, mn.y + 0.75 * (mx.y - mn.y), c.z)))
c, mn, mx = centre(U + "contactor_coil_terminals"); _, lmn, lmx = centre(U + "contactor_line_side")
mark("CC1", Vector((lmx.x + 0.002, lmn.y + 0.002, c.z + 0.006))); mark("CC2", Vector((lmx.x + 0.002, lmn.y + 0.002, c.z - 0.008)))
for n, part in (("CAPH", "run_capacitor_herm_terminal"), ("CAPF", "run_capacitor_fan_terminal"), ("CAPC", "run_capacitor_common_terminal")):
    r = centre(U + part, "top")
    if r: mark(n, Vector((r[2].x - 0.004, r[0].y, r[2].z)))

# ------------------------------------------------------------ the defrost board
# The Gold board is hidden and a real defrost control is built on its spot, facing the access side (lib/pcb.py): the
# R C Y O W2 RV screw strip, the L1 and FAN quick-connects of the fan relay, the DFT sensor plug, the TEST pins and the
# 30 / 60 / 90 minute defrost-time jumper, the fan and reversing valve relays, the microcontroller and its status light.
SCREW = mat("LAB_screw", (0.75, 0.75, 0.72), 1, 0.3)
BLOCK = mat("LAB_term_block", (0.05, 0.18, 0.08), 0, 0.5)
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
    if o.name.startswith(U + "defrost_board"):
        o.hide_render = True; o.hide_viewport = True
trim_wiring(U + "wiring", lambda q: q.x > 0.2595 and -0.3315 < q.y < -0.1935 and 0.629 < q.z < 0.72)
r = centre(U + "defrost_board")
if r:
    c, mn, mx = r
    db = pcb.Board("LAB_dfboard", origin=(0.2587, mn.y + 0.001, mn.z + 0.001), normal=(1, 0, 0), width=0.135, height=0.087, collection=col, seed=61)
    db.traces(40)
    db.screws()
    strip = db.screw_terminal(0.006, 0.004, 6, ref=" ", labels=["R", "C", "Y", "O", "W2", "RV"], pitch=0.0125)
    for k, colour in enumerate(("red", "blue", "yellow", "orange", "white", "black")):
        x = 0.006 + 0.0125 * (k + 0.5)
        db._wire(f"df_tstat_{colour}", [db.P(x, 0.0055, 0.006), db.P(x, 0.0, 0.007), db.P(x, -0.006, -0.002), db.P(x, -0.008, -0.02)], 0.0008, db.M[f"wire_{colour}"])
    of1 = db.spade(0.092, 0.014, ref="L1", wire="black", wire_dir=(0, 1), wire_len=0.016)
    of2 = db.spade(0.108, 0.014, ref="FAN", wire="brown" if "wire_brown" in db.M else "black", wire_dir=(0, 1), wire_len=0.016)
    dft = db.connector(0.118, 0.004, 3, ref="CN3", name="DFT", pitch=0.00396, positions=(0, 2), wires=["black"], wire_len=0.02, wire_drop=True)
    tp = (0.016, 0.068)
    for j, du in enumerate((-0.00127, 0.00127)):
        db.box("test_pin", tp[0] + du - 0.0003, tp[1] - 0.0003, 0.0006, 0.0006, 0.007, db.M["tin"])
    db.box("test_base", tp[0] - 0.0026, tp[1] - 0.0013, 0.0052, 0.0026, 0.0025, db.M["black"])
    db.label("TEST", tp[0], tp[1] + 0.005, 0.0024)
    for k, t in enumerate(("30", "60", "90")):
        db.box("dt_pin", 0.032 + 0.006 * k - 0.0003, 0.067, 0.0006, 0.0006, 0.007, db.M["tin"])
        db.label(t, 0.032 + 0.006 * k, 0.073, 0.0022)
    db.box("dt_pin_c", 0.0412, 0.061, 0.0006, 0.0006, 0.007, db.M["tin"])
    db.box("dt_base", 0.029, 0.0595, 0.016, 0.0095, 0.0025, db.M["black"])
    db.box("dt_jumper", 0.036, 0.0605, 0.0058, 0.0085, 0.006, db.M["black"], h0=0.0035, bevel=0.0005)
    db.label("DEFROST TIME (MIN)", 0.038, 0.0555, 0.0018)
    db.relay(0.064, 0.058, w=0.019, d=0.0125, h=0.015, ref="K1 FAN", body="relay_black", rating="24VDC 16A")
    db.relay(0.092, 0.06, w=0.0155, d=0.0102, h=0.0122, ref="K2 RV", body="relay_blue", rating="24VDC 5A")
    db.qfp(0.04, 0.028, size=0.01, pins_side=12, ref="U1", part="PIC16")
    db.crystal(0.055, 0.034, ref="X1")
    db.elcap(0.115, 0.04, 0.004, 0.01, ref="C1", rating="100uF 35V")
    db.smd_field(0.006, 0.022, 0.028, 0.016, count=12)
    db.smd_field(0.075, 0.026, 0.03, 0.016, count=12)
    db.led(0.125, 0.075, "led_red", ref="STATUS")
    db.label("DEFROST CONTROL", 0.08, 0.082, 0.0026)
    fwd = Vector((0.002, 0, 0))
    for node, pt in zip(("OR", "OC", "OY", "OO", "BW", "BRV"), strip): mark(node, pt + fwd)
    mark("OF1", of1 + fwd); mark("OF2", of2 + fwd)
    mark("BD1", dft[0] + fwd); mark("BD2", dft[1] + fwd)
    mark("testPins", db.P(tp[0], tp[1], 0.008))
# the cabinet's ground lug in the control box
_, cmn, cmx = centre(U + "control_box")
mark("OCHASSIS", Vector((cmx.x - 0.01, cmx.y - 0.03, cmn.z + 0.035)))
mark("lookRWire", Vector((cmx.x - 0.01, cmn.y + 0.03, cmn.z + 0.02)))

# ------------------------------------------------------------ the reversing valve's coil and the pressure switches
SPADE = mat("LAB_spade_tin", (0.8, 0.8, 0.78), 1, 0.3)
def two_spades(tag, part, axis_y=True):
    r = centre(U + part, "top")
    if not r: return
    c, mn, mx = r
    for i, d in enumerate((-0.005, 0.005)):
        p = Vector((c.x, c.y + d, mx.z + 0.004)) if axis_y else Vector((c.x + d, c.y, mx.z + 0.004))
        box(f"LAB_{tag}_spade{i}", (0.0035, 0.0035, 0.008), p, SPADE)
        mark(f"{tag}{i + 1}", p + Vector((0, 0, 0.004)))
two_spades("RV", "rv_solenoid_coil")
two_spades("HP", "high_pressure_switch")
two_spades("LP", "low_pressure_switch")

# ------------------------------------------------------------ the coil sensor, its leads, and the probes
r = centre(U + "coil_sensor")
if r:
    c, mn, mx = r
    mark("DS1", Vector((mx.x + 0.004, c.y - 0.006, c.z + 0.006))); mark("DS2", Vector((mx.x + 0.004, c.y + 0.006, c.z + 0.006)))
    mark("outdoorCoil", Vector((mx.x + 0.004, c.y, c.z - 0.004)))
# The true suction port: a Schrader on the compressor's suction stub (between the accumulator and the compressor),
# where the suction is the suction in heat and in cooling.
r = centre("comp_scroll.suction_stub")
if r:
    c, mn, mx = r
    cyl("LAB_suction_port", 0.0045, 0.018, (c.x, mn.y - 0.006, mx.z + 0.004), (0, 0, 1), BRASS)
    cyl("LAB_suction_port_cap", 0.0052, 0.008, (c.x, mn.y - 0.006, mx.z + 0.016), (0, 0, 1), mat("LAB_cap_blue", (0.08, 0.2, 0.55), 0, 0.4))
    mark("suction_gauge_port", Vector((c.x, mn.y - 0.006, mx.z + 0.02)))
    mark("suctionLine", Vector((mx.x - 0.006, c.y, c.z)))
r = centre(U + "metering_body")
if r: mark("lookPiston", r[0])
r = centre(U + "fan_motor")
if r:
    c, mn, mx = r
    for i, n in enumerate(("FANCOM", "FANRUN", "FANSTART")):
        mark(n, Vector((c.x + 0.03 + i * 0.012, mn.y + 0.02, mn.z + 0.01)))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
