"""
HVAC Lab mini split, outdoor: the Gold outdoor unit (five-home-systems ms_outdoor_unit) untouched, plus what the lab
needs: the disconnect on the wall (as the AC and heat pump labs), the outdoor terminal block (L1 L2 S1 S2 S3) by the
service valves, and the inverter board's test points (input fuse, DC bus, LED, and the compressor, fan, reversing
valve, LEV and thermistor connectors), each lettered, plus the compressor's U V W pins, the reversing valve's and
the LEV's coil leads, the one service port and the line clamps. Every test point is a CP_ empty.
Run:  blender -b <ms_outdoor_unit/part_views.blend> --python build_ms_outdoor.py -- <out.blend>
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
CONN = mat("LAB_conn_white", (0.92, 0.9, 0.84), 0, 0.45)
CAPBLUE = mat("LAB_cap_blue", (0.1, 0.2, 0.5), 0.2, 0.4)
LEDRED = mat("LAB_led_red", (0.9, 0.08, 0.05), 0, 0.3)
BRASS = mat("LAB_lug_brass", (0.75, 0.6, 0.3), 1, 0.3)
def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = p; col.objects.link(e)
def bounds(name):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    return (mn + mx) / 2, mn, mx
U = "ms_outdoor_unit."
WIRES = {"C": mat("LAB_wire_black", (0.02, 0.02, 0.02), 0, 0.45), "R": mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45)}

# The power whip lands at the terminal block on the right side.
_e = bpy.data.objects.new("CP_power_inlet", None); _e.location = Vector((0.43, 0.06, 0.26)); col.objects.link(_e)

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
box("LAB_wall", (7.0, 0.04, 3.2), (X0 - 0.3, 0.45, 1.5), WALL)
# The ground: gravel out to the edges of every picture, and the concrete pad the unit sits on.
_unit = [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("ms_outdoor_unit.") and o.visible_get()]
_pts = [o.matrix_world @ Vector(c) for o in _unit for c in o.bound_box]
_mn = Vector([min(p[i] for p in _pts) for i in range(3)]); _mx = Vector([max(p[i] for p in _pts) for i in range(3)])
GRAVEL = mat("LAB_gravel", (0.3, 0.29, 0.27), 0, 0.95)
PAD = mat("LAB_pad_concrete", (0.55, 0.54, 0.51), 0, 0.85)
box("LAB_ground", (7.0, 6.0, 0.02), ((_mn.x + _mx.x) / 2, -2.5, _mn.z - 0.06), GRAVEL)
box("LAB_pad", (_mx.x - _mn.x + 0.16, _mx.y - _mn.y + 0.14, 0.05), ((_mn.x + _mx.x) / 2, (_mn.y + _mx.y) / 2, _mn.z - 0.025), PAD)
# Ice for the iced picture only (shoot_ms.py shows LAB_icebuild_ objects just for unit-ice): lumps of ice built up on
# the pad around the base, and icicles hanging off the front's bottom edge.
import random
_rnd = random.Random(7)
ICE = mat("LAB_ice_build", (0.86, 0.91, 0.96), 0, 0.35)
for _i in range(26):
    _side = _i % 3
    if _side < 2:
        _x = _mn.x + 0.02 + _rnd.random() * (_mx.x - _mn.x - 0.04); _y = _mn.y - 0.01 + _rnd.random() * 0.06
    else:
        _x = _mx.x - 0.02 + _rnd.random() * 0.05; _y = _mn.y + _rnd.random() * (_mx.y - _mn.y)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(_x, _y, _mn.z + 0.004), segments=16, ring_count=8)
    _o = bpy.context.active_object; _o.name = f"LAB_icebuild_lump{_i}"
    _o.scale = (0.03 + _rnd.random() * 0.05, 0.025 + _rnd.random() * 0.035, 0.012 + _rnd.random() * 0.025)
    _o.data.materials.append(ICE); bpy.ops.object.shade_smooth()
    for _c in list(_o.users_collection): _c.objects.unlink(_o)
    col.objects.link(_o)
for _i in range(14):
    _x = _mn.x + 0.04 + _i * (_mx.x - _mn.x - 0.08) / 13 + (_rnd.random() - 0.5) * 0.02
    _h = 0.025 + _rnd.random() * 0.035
    bpy.ops.mesh.primitive_cone_add(radius1=0.006 + _rnd.random() * 0.004, radius2=0.0005, depth=_h, location=(_x, _mn.y + 0.004, 0.058 - _h / 2), rotation=(math.pi, 0, 0), vertices=10)
    _o = bpy.context.active_object; _o.name = f"LAB_icebuild_icicle{_i}"
    _o.data.materials.append(ICE); bpy.ops.object.shade_smooth()
    for _c in list(_o.users_collection): _c.objects.unlink(_o)
    col.objects.link(_o)
print("UNIT BOUNDS", tuple(round(x, 3) for x in _mn), tuple(round(x, 3) for x in _mx))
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


mark("outdoorAir", Vector((-0.6, -0.4, 0.4)))

# ------------------------------------------------------------ the outdoor terminal block, beside the service valves
# On the right side panel, facing +x, above the valve cover: L1 L2 S1 S2 S3 (and the ground screw below).
X = 0.392
for i, (node, letter) in enumerate((("OL1", "L1"), ("OL2", "L2"), ("OS1", "S1"), ("OS2", "S2"), ("OS3", "S3"))):
    y = 0.01 + i * 0.024
    p = Vector((X, y, 0.33))
    box(f"LAB_tb_cell_{node}", (0.01, 0.022, 0.044), p + Vector((0, 0, 0.004)), BLOCK)
    cyl(f"LAB_tb_screw_{node}", 0.004, 0.004, p + Vector((0.006, 0, -0.004)), (1, 0, 0), SCREW)
    # the letter printed on the block's face, above its screw
    text(f"LAB_tb_letter_{node}", letter, p + Vector((0.0052, 0, 0.0145)), 0.0085, INK, (math.radians(90), 0, math.radians(90)))
    mark(node, p + Vector((0.009, 0, -0.004)))
box("LAB_tb_ground", (0.006, 0.02, 0.01), Vector((X + 0.002, 0.06, 0.3)), BRASS)
WIRE_COL = {"OL1": "black", "OL2": "red", "OS1": "black", "OS2": "white", "OS3": "red"}
WMAT = {"black": mat("LAB_wire_black", (0.02, 0.02, 0.02), 0, 0.45), "red": mat("LAB_wire_red", (0.6, 0.03, 0.02), 0, 0.45), "white": mat("LAB_wire_white", (0.9, 0.9, 0.88), 0, 0.45)}
for i, node in enumerate(("OL1", "OL2", "OS1", "OS2", "OS3")):
    y = 0.01 + i * 0.024
    wire(f"LAB_tb_wire_{node}", [Vector((X + 0.007, y, 0.316)), Vector((X + 0.02, y, 0.28)), Vector((X + 0.04, y * 0.5, 0.2))], 0.0022, WMAT[WIRE_COL[node]])

# ------------------------------------------------------------ the inverter board (lid off)
# The Gold board is one mesh; the lab hides it in the board view and builds a real inverter board on its footprint with
# lib/pcb.py: mains input, the input fuse F701, line filter, varistor, X2 capacitor and the two big bus capacitors with
# the P and N tabs along the near edge; the power module under its heatsink, the bridge, the switching supply, the
# microcontroller and the reversing valve's relay across the middle; and one row of terminations along the far edge,
# the compressor's U V W spade terminals, then the fan, reversing valve, LEV and thermistor plugs, harnesses running off
# the edge. Every lab point sits where a meter lead touches it.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
r = bounds(U + "inverter_board")
if r:
    c, mn, mx = r
    b = pcb.Board("LAB_inv", origin=(mn.x + 0.004, mn.y + 0.004, mn.z + 0.0035), normal=(0, 0, 1), up=(0, 1, 0), width=0.183, height=0.174, collection=col, seed=11)
    W = b.w
    b.traces(70)
    b.bus(0.1, 0.086, 0.03, n=5); b.bus(0.12, 0.068, 0.012, n=4, along="v"); b.bus(0.03, 0.09, 0.035, n=3)
    b.screws(corners=("tl", "tr", "bl"))
    # mains in, fuse, filter, bus
    b.connector(0.006, 0.04, 3, ref="CN1", name="AC IN", pitch=0.00396, positions=(0, 2), wires=["black", "white"], wire_dir=(-1, 0), wire_len=0.014, wire_drop=True)
    f1, f2 = b.fuse(0.006, 0.02, length=0.028, ref="F701", rating="T20AH 250V")
    b.choke(0.04, 0.006, w=0.02, d=0.016, h=0.018, ref="LF1")
    b.varistor(0.05, 0.03, ref="ZNR1")
    b.x2cap(0.062, 0.035, ref="CX1")
    b.elcap(0.1, 0.022, 0.0125, 0.035, ref="C1", rating="560uF 450V")
    b.elcap(0.128, 0.022, 0.0125, 0.035, ref="C2", rating="560uF 450V")
    bp = b.spade(0.163, 0.04, ref="P", wire="orange", wire_dir=(1, 0), wire_len=0.03)
    bn = b.spade(0.163, 0.022, ref="N", wire="blue", wire_dir=(1, 0), wire_len=0.03)
    b.led(0.148, 0.05, "led_red", ref="LED1")
    b.label("OUTDOOR INVERTER  REV B", 0.06, 0.052, 0.0022)
    b.dashed(0.003, W - 0.003, 0.058)
    b.label("DANGER  HIGH VOLTAGE  DC BUS", 0.12, 0.0605, 0.0017)
    # power stage and control
    b.heatsink_module(0.008, 0.105, 0.05, 0.025, 0.02, ref="IPM1", marking="IPM 15A 600V")
    b.block(0.065, 0.112, 0.03, 0.0045, 0.018, ref="DB1", marking="GBJ2510")
    b.transformer(0.1, 0.105, ref="T1")
    b.relay(0.13, 0.108, ref="RY1", body="relay_black", rating="12VDC 3A")
    b.elcap(0.165, 0.118, 0.004, 0.011, ref="C3", rating="470uF 25V")
    b.elcap(0.075, 0.075, 0.004, 0.011, ref="C5", rating="220uF 35V")
    b.ic(0.065, 0.09, pins=8, ref="U5", part="VIPER22A")
    b.qfp(0.1, 0.068, size=0.014, ref="U1", part="R5F104")
    b.crystal(0.118, 0.07, ref="X1")
    b.ic(0.135, 0.082, pins=8, ref="U3", part="24C08")
    b.block(0.135, 0.066, 0.007, 0.0045, 0.003, ref="PC1", marking="PC817")
    b.block(0.146, 0.066, 0.007, 0.0045, 0.003, ref="PC2", marking="PC817")
    b.ic(0.158, 0.08, pins=16, ref="U4", part="ULN2003")
    b.axial(0.03, 0.068, ref="R1", bands=("brown", "black", "yellow", "gold"))
    b.axial(0.03, 0.078, ref="R2", bands=("red", "red", "orange", "gold"))
    b.disc(0.05, 0.065, ref="C7")
    b.smd_field(0.012, 0.063, 0.015, 0.025, count=16)
    b.smd_field(0.12, 0.092, 0.05, 0.009, count=16)
    b.smd_field(0.05, 0.08, 0.04, 0.008, count=10)
    b.jumper(0.088, 0.062, 0.01, ref="J1")
    # the far row: compressor spades, then the plugs
    comp = [b.spade(0.012 + 0.016 * k, 0.152, ref=l, wire=wc, wire_dir=(0, 1), wire_len=0.03) for k, (l, wc) in enumerate((("U", "red"), ("V", "white"), ("W", "blue")))]
    b.label("COMP", 0.028, 0.1405, 0.0024)
    fan = b.connector(0.056, 0.15, 5, ref="CN10", name="FAN", pitch=0.00396, positions=(0, 2, 4), wires=["red", "white", "black"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    rv = b.connector(0.083, 0.15, 3, ref="CN11", name="RV", pitch=0.00396, positions=(0, 2), wires=["blue"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    lev = b.connector(0.102, 0.15, 5, ref="CN12", name="LEV", pitch=0.00396, positions=(0, 2, 4), wires=["red", "orange", "yellow"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    ta = b.connector(0.129, 0.15, 2, ref="CN13", name="TA", pitch=0.00396, wires=["white"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    td = b.connector(0.143, 0.15, 2, ref="CN14", name="TD", pitch=0.00396, wires=["black"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    tf = b.connector(0.157, 0.15, 2, ref="CN15", name="TF", pitch=0.00396, wires=["gray"], wire_dir=(0, 1), wire_len=0.016, wire_drop=True, label_at="below")
    up = Vector((0, 0, 0.001))
    mark("OFU1", f1 + up); mark("OFU2", f2 + up)
    mark("BUSP", bp + up); mark("BUSN", bn + up)
    mark("led", b.P(0.148, 0.05, 0.0055))
    for names, pts in ((("CU", "CV", "CW"), comp), (("FU", "FV", "FW"), fan), (("RV1", "RV2"), rv), (("LVR", "LVA", "LVB"), lev),
                       (("TA1", "TA2"), ta), (("TD1", "TD2"), td), (("TF1", "TF2"), tf)):
        for n, p in zip(names, pts): mark(n, p + up)

# ------------------------------------------------------------ the compressor's pins, the valve coils, the service port, probes
r = bounds("comp_rotary.hermetic_terminal")
if r:
    c, mn, mx = r
    for k, (node, letter) in enumerate((("CU", "U"), ("CV", "V"), ("CW", "W"))):
        a = math.radians(90 + 120 * k)
        p = Vector((c.x + 0.008 * math.cos(a), c.y + 0.008 * math.sin(a), mx.z + 0.003))
        cyl(f"LAB_comp_pin_{letter}", 0.0012, 0.006, p, (0, 0, 1), SCREW)
        mark(f"comp{letter}", p + Vector((0, 0, 0.003)))
for tag, part in (("RV", "reversing_valve"), ("LV", "electronic_expansion_valve")):
    r = bounds(U + part)
    if r:
        c, mn, mx = r
        mark(f"{tag}coil", Vector((c.x, mn.y, mx.z - 0.015)))
r = bounds(U + "gas_service_valve")
if r:
    c, mn, mx = r
    cyl("LAB_service_port", 0.004, 0.014, Vector((c.x, c.y, mx.z + 0.007)), (0, 0, 1), BRASS)
    cyl("LAB_service_cap", 0.005, 0.007, Vector((c.x, c.y, mx.z + 0.016)), (0, 0, 1), CAPBLUE)
    mark("service_port", Vector((c.x, c.y, mx.z + 0.02)))
    mark("vaporLine", Vector((mx.x + 0.04, c.y, c.z + 0.012)))
r = bounds(U + "liquid_service_valve")
if r:
    c, mn, mx = r
    mark("liquidLine", Vector((mx.x + 0.04, c.y, c.z + 0.004)))
# The line set: both lines out of the service valves, turning back along the unit to the wall and up into the house.
FOAM = mat("LAB_armaflex", (0.03, 0.03, 0.03), 0, 0.85)
COPPER = mat("LAB_copper", (0.75, 0.4, 0.25), 1, 0.3)
for tag, part, r_pipe, foam in (("gas", "gas_service_valve", 0.0048, True), ("liq", "liquid_service_valve", 0.003, False)):
    rr = bounds(U + part)
    if not rr: continue
    cc, mn2, mx2 = rr
    start = Vector((mx2.x, cc.y, cc.z))
    pts = [start, start + Vector((0.05, 0, 0)), start + Vector((0.12, 0.12, 0.0)), Vector((start.x + 0.14, 0.43, start.z + 0.1)), Vector((start.x + 0.14, 0.43, 1.6))]
    wire(f"LAB_{tag}_line", pts, r_pipe, COPPER)
    if foam: wire(f"LAB_{tag}_foam", pts[1:], r_pipe + 0.008, FOAM)
r = bounds("comp_rotary.discharge_pipe")
if r: mark("discharge", r[0])
r = bounds(U + "valve_cover")
if r: mark("lookValves", r[0])
r = bounds(U + "coil_fins")
if r: mark("lookOutdoorCoil", Vector((r[0].x, r[2].y + 0.01, r[0].z)))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
