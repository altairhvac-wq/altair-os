"""
HVAC Lab gas pack: the Gold packaged unit (five-home-systems packaged_unit, owner-approved 2026-11-10) untouched, plus
what the lab needs: the house wall with the disconnect, ducts from the curb collars into the house, a pad and ground,
the test points on the real parts (contactor, capacitor, transformer, the ignition board's terminal strip, fuse and
lights, the gas valve and its pressure taps, the flame sensor, the rollout, the limit, the pressure switch and its hose,
the inducer, the compressor, the pressure switches, the condenser fan, the blower), and a thermostat sub-base set off
to one side for its own picture. Every test point is a CP_ empty.
Run:  blender -b <packaged_unit/part_views.blend> --python build_gp.py -- <out.blend>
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



INK = mat("LAB_ink", (0.93, 0.93, 0.9), 0, 0.5)
DARK = mat("LAB_ink_dark", (0.05, 0.05, 0.05), 0, 0.5)
BLOCK = mat("LAB_term_block", (0.06, 0.06, 0.065), 0, 0.5)
SCREW = mat("LAB_screw", (0.75, 0.75, 0.72), 1, 0.3)
TAB = mat("LAB_spade", (0.8, 0.78, 0.7), 1, 0.25)
GREEN_PCB = mat("LAB_pcb", (0.02, 0.16, 0.07), 0, 0.5)
LEDRED = mat("LAB_led_red", (0.9, 0.08, 0.05), 0, 0.3)
LEDAMBER = mat("LAB_led_amber", (1.0, 0.55, 0.05), 0, 0.3)
DISCGREY = mat("LAB_switch_disc", (0.6, 0.6, 0.62), 0.8, 0.35)
HOSE = mat("LAB_hose", (0.85, 0.85, 0.82), 0, 0.6)
WALLIN = mat("LAB_wall_paint", (0.86, 0.84, 0.8), 0, 0.85)
STATW = mat("LAB_tstat_white", (0.93, 0.93, 0.91), 0, 0.4)
WIRES = {"C": mat("LAB_wire_black", (0.02, 0.02, 0.02), 0, 0.45), "R": mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45)}
WCOL = {"red": (0.6, 0.03, 0.02), "blue": (0.05, 0.15, 0.6), "yellow": (0.85, 0.7, 0.05), "white": (0.9, 0.9, 0.88), "green": (0.05, 0.45, 0.1)}
def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = Vector(p); col.objects.link(e)
def bounds(name):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    return (mn + mx) / 2, mn, mx
P = "packaged_unit."
def front(part, fx, fz, out=0.004):
    """A point on a part's service-side face (-y), at fractions of its width and height."""
    b = bounds(P + part)
    c, mn, mx = b
    return Vector((mn.x + fx * (mx.x - mn.x), mn.y - out, mn.z + fz * (mx.z - mn.z)))
def spade(node, p, label=None, size=0.006):
    """A spade terminal facing the service side, its node marked, and an optional printed label above it."""
    box(f"LAB_tab_{node}", (size, 0.003, size * 1.4), p + Vector((0, -0.002, 0)), TAB)
    mark(node, p + Vector((0, -0.006, 0)))
    if label: text(f"LAB_lbl_{node}", label, p + Vector((0, -0.0045, size * 1.6)), size * 1.1, INK, (math.radians(90), 0, 0))

# ------------------------------------------------------------ the house wall, ground, pad and ducts
_unit = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(P) and not o.hide_render]
_pts = [o.matrix_world @ Vector(c) for o in _unit for c in o.bound_box]
_mn = Vector([min(p[i] for p in _pts) for i in range(3)]); _mx = Vector([max(p[i] for p in _pts) for i in range(3)])
print("UNIT BOUNDS", tuple(round(x, 3) for x in _mn), tuple(round(x, 3) for x in _mx))
GRAVEL = mat("LAB_gravel", (0.3, 0.29, 0.27), 0, 0.95)
PAD = mat("LAB_pad_concrete", (0.55, 0.54, 0.51), 0, 0.85)
DUCT = mat("LAB_duct_wrap", (0.72, 0.72, 0.7), 0.3, 0.55)
box("LAB_ground", (8.0, 7.0, 0.02), (0.0, -2.0, _mn.z - 0.06), GRAVEL)
box("LAB_pad", (_mx.x - _mn.x + 0.2, _mx.y - _mn.y + 0.2, 0.06), ((_mn.x + _mx.x) / 2, (_mn.y + _mx.y) / 2, _mn.z - 0.03), PAD)
GALV = mat("LAB_galv_grey", (0.55, 0.57, 0.58), 0.6, 0.45)
WALL = mat("LAB_wall_siding", (0.78, 0.75, 0.7), 0, 0.8)
PLASTIC = mat("LAB_pullout_black", (0.03, 0.03, 0.03), 0, 0.5)
FUSE = mat("LAB_fuse_tube", (0.62, 0.42, 0.2), 0, 0.55)
BRASS = mat("LAB_lug_brass", (0.75, 0.6, 0.3), 1, 0.3)
COPPER = mat("LAB_copper", (0.75, 0.4, 0.25), 1, 0.3)
GREEN = mat("LAB_wire_green", (0.05, 0.45, 0.1), 0, 0.45)
WBLACK = WIRES["C"]; WRED = WIRES["R"]
# The whip enters the unit through the back panel, behind the control box.
_e = bpy.data.objects.new("CP_power_inlet", None); _e.location = Vector((-0.25, 0.6, 0.8)); col.objects.link(_e)
WALL_Y = 1.05
X0, Y0, Z0 = 0.85, WALL_Y - 0.07, 1.05
# the ducts: out of the curb collars on the duct side, then back into the house wall
r = bounds(P + "duct_collars")
if r:
    c, mn, mx = r
    for tag, yc in (("supply", mn.y + 0.2), ("return", mx.y - 0.2)):
        box(f"LAB_duct_{tag}_a", (0.34, 0.34, 0.3), (mn.x - 0.17, yc, c.z), DUCT)
        box(f"LAB_duct_{tag}_b", (0.34, WALL_Y - yc, 0.3), (mn.x - 0.17, (yc + WALL_Y) / 2 + 0.17, c.z), DUCT)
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



box("LAB_wall", (8.0, 0.04, 3.4), (0.0, WALL_Y, 1.6), WALL)

# ------------------------------------------------------------ the control box (control door off)
for node, part, fx, fz in (("CL1", "contactor_line_side", 0.2, 0.5), ("CL2", "contactor_line_side", 0.8, 0.5),
                           ("CT1", "contactor_load_side", 0.2, 0.5), ("CT2", "contactor_load_side", 0.8, 0.5)):
    if bounds(P + part): mark(node, front(part, fx, fz, 0.006))
r = bounds(P + "contactor_coil_terminals")
if r:
    c, mn, mx = r
    for node, fx in (("CC1", 0.0), ("CC2", 1.0)):
        spade(node, Vector((mn.x + fx * (mx.x - mn.x) - 0.004 + 0.008 * fx, bounds(P + "contactor_enclosure")[1].y - 0.003, c.z)))
for node, part in (("CAPH", "run_capacitor_herm_terminal"), ("CAPF", "run_capacitor_fan_terminal"), ("CAPC", "run_capacitor_common_terminal")):
    r = bounds(P + part)
    if r: mark(node, Vector((r[0].x, r[0].y, r[2].z + 0.004)))
r = bounds(P + "transformer")
if r:
    c, mn, mx = r
    for node, fx, fz, lbl in (("XP1", 0.15, 0.75, "L1"), ("XP2", 0.15, 0.3, "L2"), ("XR", 0.85, 0.75, "R"), ("XC", 0.85, 0.3, "C")):
        spade(node, Vector((mn.x + fx * (mx.x - mn.x), mn.y - 0.002, mn.z + fz * (mx.z - mn.z))), lbl, 0.004)
# the ignition board: the Gold part is one mesh; the controls and board views hide it and a real integrated furnace
# control is built on its footprint (lib/pcb.py): the R C Y W G thermostat strip with its bell wire along the bottom, the
# 3 A blade fuse in its socket (its two test points on top), the safeties harness plug and the igniter plug, the
# inducer, blower and gas valve relays, the microcontroller, the red diagnostic and amber flame lights, and the IND, BLW
# and GV quick-connect outputs down the right edge with their wires.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
r = bounds(P + "ignition_control")
if r:
    c, mn, mx = r
    gb = pcb.Board("LAB_gpboard", origin=(mn.x + 0.001, -0.4187, mn.z + 0.001), normal=(0, -1, 0), width=0.14, height=0.095, collection=col, seed=31)
    gb.traces(45)
    gb.bus(0.02, 0.045, 0.05, n=4); gb.bus(0.09, 0.04, 0.02, n=4, along="v")
    gb.screws()
    strip = gb.screw_terminal(0.012, 0.006, 5, ref=" ", labels=["R", "C", "Y", "W", "G"], pitch=0.011)
    gb.label("THERMOSTAT", 0.0395, 0.019, 0.0024)
    for k, colour in enumerate(("red", "blue", "yellow", "white", "green")):
        x = 0.012 + 0.011 * (k + 0.5)
        gb._wire(f"tstat_{colour}", [gb.P(x, 0.0075, 0.006), gb.P(x, 0.001, 0.008), gb.P(x + 0.0005, -0.004, 0.002), gb.P(x + 0.001, -0.003, -0.01)], 0.0008, gb.M[f"wire_{colour}"])
    fu = gb.blade_fuse(0.06, 0.081, amps="3", ref="F1  3A")
    gb.connector(0.004, 0.065, 6, ref="PL1", name="SAFETIES", pitch=0.0042, wires=["red", "orange", "blue", "white", "black", "yellow"], wire_dir=(0, 1), wire_len=0.024, wire_drop=True, label_at="below")
    gb.connector(0.04, 0.08, 2, ref="PL2", name="HSI", pitch=0.00396, wires=["orange"], wire_dir=(0, 1), wire_len=0.02, wire_drop=True, label_at="below")
    for k, (ref, rating, body) in enumerate((("K1 IND", "12VDC 10A", "relay_black"), ("K2 BLW", "12VDC 16A", "relay_blue"), ("K3 GV", "12VDC 5A", "relay_black"))):
        gb.relay(0.034 + 0.02 * k, 0.05, w=0.0155, d=0.0102, h=0.0122, ref=ref, body=body, rating=rating)
    gb.qfp(0.096, 0.028, size=0.01, pins_side=12, ref="U1", part="PIC16")
    gb.crystal(0.096, 0.043, ref="X1")
    gb.elcap(0.02, 0.045, 0.004, 0.01, ref="C1", rating="100uF 35V")
    gb.ic(0.08, 0.026, pins=8, ref="U2", part="LM358")
    gb.smd_field(0.012, 0.023, 0.07, 0.012, count=20)
    gb.smd_field(0.034, 0.066, 0.02, 0.008, count=8)
    gb.axial(0.068, 0.068, length=0.009, ref="R1", bands=("brown", "black", "yellow", "gold"))
    lr = (0.118, 0.085); la = (0.13, 0.085)
    gb.led(*lr, "led_red", ref="DIAG"); gb.led(*la, "led_amber", ref="FLAME")
    gb.label("IGNITION CONTROL", 0.1, 0.0915, 0.0026)
    outs = {}
    for node, lab, vv, colour in (("BIND", "IND", 0.065, "orange"), ("BBLW", "BLW", 0.048, "red"), ("BGV", "GV", 0.031, "brown")):
        outs[node] = gb.spade(0.128, vv, ref=lab, wire=colour, wire_dir=(1, 0), wire_len=0.013, label_at="left")
    fwd = Vector((0, -0.002, 0))
    for node, p in zip(("BR", "BC", "BY", "BW", "BG"), strip): mark(node, p + fwd)
    mark("FU1", fu[0] + fwd); mark("FU2", fu[1] + fwd)
    mark("led_red", gb.P(*lr, 0.0055)); mark("led_amber", gb.P(*la, 0.0055))
    for node, p in outs.items(): mark(node, p + fwd)

# ------------------------------------------------------------ the gas section (heating door off)
# The safeties' cover in front of the heat exchanger: the limit and the pressure switch mount on its face.
_gs = bounds(P + "gas_safeties")
SAFE_Y = (_gs[1].y if _gs else -0.52) - 0.006
r = bounds(P + "gas_valve")
if r:
    c, mn, mx = r
    for node, fx, lbl in (("GVM", 0.25, "M"), ("GVH", 0.5, "HI"), ("GVC", 0.75, "C")):
        spade(node, Vector((mn.x + fx * (mx.x - mn.x), mn.y - 0.002, mx.z - 0.015)), lbl, 0.005)
    for item, fx in (("inlet", 0.9), ("manifold", 0.1)):
        p = Vector((mn.x + fx * (mx.x - mn.x), mn.y - 0.004, mn.z + 0.02))
        cyl(f"LAB_tap_{item}", 0.004, 0.012, p, (0, 1, 0), mat("LAB_brass_tap", (0.75, 0.6, 0.3), 1, 0.3))
        mark(f"tap_{item}", p + Vector((0, -0.008, 0)))
r = bounds(P + "igniter_and_flame_sensor")
if r:
    c, mn, mx = r
    mark("sensor", Vector((mn.x + 0.03, mn.y - 0.004, c.z)))
    mark("lookElectrode", Vector((mx.x - 0.04, mn.y - 0.004, c.z)))
r = bounds(P + "burner_rack")
if r:
    c, mn, mx = r
    # the rollout switch on the burner bracket (manual reset button in its middle)
    p = Vector((mx.x - 0.05, mn.y - 0.004, mx.z + 0.03))
    cyl("LAB_rollout", 0.014, 0.008, p, (0, 1, 0), DISCGREY)
    cyl("LAB_rollout_button", 0.004, 0.006, p + Vector((0, -0.006, 0)), (0, 1, 0), mat("LAB_red_button", (0.7, 0.05, 0.03), 0, 0.4))
    spade("RO1", p + Vector((-0.02, 0, 0)), None, 0.004); spade("RO2", p + Vector((0.02, 0, 0)), None, 0.004)
    text("LAB_lbl_rollout", "ROLLOUT", p + Vector((0, -0.006, 0.022)), 0.006, INK, (math.radians(90), 0, 0))
r = bounds(P + "partition_hx")
if r:
    # the primary limit, on the partition above the heat exchanger
    p = Vector((-0.085, SAFE_Y, 0.5))
    cyl("LAB_limit", 0.016, 0.008, p, (0, 1, 0), DISCGREY)
    spade("LM1", p + Vector((-0.022, 0, 0)), None, 0.004); spade("LM2", p + Vector((0.022, 0, 0)), None, 0.004)
    text("LAB_lbl_limit", "LIMIT", p + Vector((0, -0.006, 0.024)), 0.006, INK, (math.radians(90), 0, 0))
r = bounds(P + "inducer")
if r:
    c, mn, mx = r
    spade("IND1", Vector((mx.x - 0.02, mn.y - 0.002, mx.z - 0.03)), None, 0.004)
    spade("IND2", Vector((mx.x - 0.02, mn.y - 0.002, mx.z - 0.05)), None, 0.004)
    # the pressure switch beside the inducer, its hose to the inducer's tap
    ps = Vector((-0.2, SAFE_Y - 0.006, 0.6))
    box("LAB_ps_body", (0.04, 0.02, 0.04), ps, mat("LAB_ps_grey", (0.4, 0.42, 0.45), 0, 0.5))
    text("LAB_lbl_ps", "PS", ps + Vector((0, -0.011, 0.026)), 0.007, INK, (math.radians(90), 0, 0))
    spade("PS1", ps + Vector((-0.01, -0.012, -0.008)), None, 0.004); spade("PS2", ps + Vector((0.01, -0.012, -0.008)), None, 0.004)
    wire("LAB_ps_hose", [ps + Vector((-0.02, -0.004, 0)), ps + Vector((-0.06, -0.012, -0.01)), Vector((mx.x - 0.01, mn.y - 0.004, mx.z - 0.06))], 0.003, HOSE)
    mark("tap_draft", ps + Vector((0, -0.012, -0.03)))
    mark("lookHose", ps + Vector((-0.06, -0.016, -0.01)))
r = bounds(P + "flue_hood")
if r: mark("lookFlue", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
r = bounds(P + "gas_piping")
if r: mark("lookGasCock", Vector((r[0].x, r[1].y - 0.004, r[0].z)))

# ------------------------------------------------------------ the compressor section (compressor door off)
r = bounds("comp_scroll.shell_body")
if r:
    c, mn, mx = r
    # The terminal box faces the back on this model: the lab's own terminal plate on the front of the shell, cover off.
    t = Vector((c.x, mn.y - 0.004, c.z + 0.05))
    cyl("LAB_comp_plate", 0.018, 0.006, t, (0, 1, 0), mat("LAB_comp_plate_m", (0.55, 0.55, 0.55), 0.8, 0.35))
    for k, (node, lbl) in enumerate((("COMPC", "C"), ("COMPR", "R"), ("COMPS", "S"))):
        a = math.radians(90 + 120 * k)
        p = t + Vector((0.009 * math.cos(a), -0.004, 0.009 * math.sin(a)))
        cyl(f"LAB_comp_pin_{node}", 0.0018, 0.008, p, (0, 1, 0), SCREW)
        mark(node, p + Vector((0, -0.005, 0)))
        text(f"LAB_comp_lbl_{node}", lbl, t + Vector((0.021 * math.cos(a), -0.004, 0.021 * math.sin(a))), 0.007, INK, (math.radians(90), 0, 0))
for node, part in (("HP", "high_pressure_switch"), ("LP", "low_pressure_switch")):
    r = bounds(P + part)
    if r:
        c, mn, mx = r
        spade(f"{node}1", Vector((c.x - 0.006, mn.y - 0.002, c.z)), None, 0.003)
        spade(f"{node}2", Vector((c.x + 0.006, mn.y - 0.002, c.z)), None, 0.003)
for item, part in (("liquid", "gauge_port_high"), ("suction", "gauge_port_low")):
    r = bounds(P + part)
    if r: mark(f"port_{item}", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
mark("suctionLine", front("refrigerant_piping", 0.62, 0.25, 0.01)) if bounds(P + "refrigerant_piping") else None
mark("liquidLine", front("refrigerant_piping", 0.85, 0.75, 0.01)) if bounds(P + "refrigerant_piping") else None

# ------------------------------------------------------------ the condenser fan, the blower, the filter, the outside
r = bounds(P + "fan_motor")
if r:
    c, mn, mx = r
    spade("FANC", Vector((c.x - 0.012, mn.y - 0.002, mx.z - 0.03)), None, 0.004)
    spade("FANR", Vector((c.x + 0.012, mn.y - 0.002, mx.z - 0.03)), None, 0.004)
r = bounds(P + "blower_motor")
if r:
    c, mn, mx = r
    for node, dz in (("BLW1", 0.012), ("BLW2", -0.012)):
        box(f"LAB_tab_{node}", (0.004, 0.006, 0.008), (mn.x - 0.003, c.y, c.z + dz), TAB)
        mark(node, Vector((mn.x - 0.008, c.y, c.z + dz)))
r = bounds(P + "filter_rack_rail")
if r: mark("lookFilter", Vector((r[1].x - 0.01, r[0].y, r[0].z)))
r = bounds(P + "coil_fins")
if r: mark("lookOutdoorCoil", Vector((r[2].x + 0.03, r[0].y, r[0].z)))
mark("outdoorAir", Vector((1.1, -0.9, 0.5)))
mark("lookDuct", Vector((_mn.x - 0.17, _mn.y + 0.2, 0.25)))
mark("supplyAir", Vector((_mn.x - 0.17, _mn.y + 0.2, 0.75)))
mark("returnAir", Vector((_mn.x - 0.17, _mx.y - 0.2, 0.75)))

# ------------------------------------------------------------ the thermostat, cover off, on a hallway wall far off to the side
TX, TY, TZ = 6.0, 0.0, 1.5
box("LAB_hall_wall", (1.6, 0.04, 1.4), (TX, TY + 0.03, TZ), WALLIN)
box("LAB_tstat_base", (0.12, 0.012, 0.09), (TX, TY, TZ), STATW)
for k, (node, lbl, colour) in enumerate((("STR", "R", "red"), ("STC", "C", "blue"), ("STY", "Y", "yellow"), ("STW", "W", "white"), ("STG", "G", "green"))):
    p = Vector((TX - 0.04 + k * 0.02, TY - 0.008, TZ - 0.012))
    cyl(f"LAB_st_screw_{node}", 0.004, 0.004, p, (0, 1, 0), SCREW)
    text(f"LAB_st_lbl_{node}", lbl, p + Vector((0, -0.002, 0.014)), 0.008, DARK, (math.radians(90), 0, 0))
    wire(f"LAB_st_wire_{node}", [p + Vector((0, -0.002, -0.004)), p + Vector((0, -0.004, -0.02)), Vector((TX, TY - 0.006, TZ - 0.04))], 0.0016, mat(f"LAB_w_{colour}", WCOL[colour], 0, 0.45))
    mark(node, p + Vector((0, -0.006, 0)))
cyl("LAB_st_cable", 0.006, 0.02, (TX, TY - 0.004, TZ - 0.045), (0, 1, 0), mat("LAB_cable_jacket", (0.75, 0.74, 0.7), 0, 0.6))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
