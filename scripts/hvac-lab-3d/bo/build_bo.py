"""
HVAC Lab boiler: the boiler video's basement (hydronic-heating bo_house_v2, saved by build_house.py) with the Gold
boiler, air separator, expansion tank, fill valve and circulator untouched, plus what the lab needs: terminal strips on
the boiler's control (120 V in, the thermostat, the circulator, the damper), the damper's harness plug, the gas valve's
terminals and pressure taps, the pilot's flame rod, the rollout and spill switches, the low-water cutoff's terminals,
the boiler sensor, an aux limit on the supply pipe, a supply valve, the service switch on the wall, and a two-wire
thermostat set off to one side. Every test point is a CP_ empty.
Run:  blender -b <bo_house.blend> --python build_bo.py -- <out.blend>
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
P = "boiler__"
def spade(node, p, label=None, size=0.006):
    """A spade terminal facing the service side, its node marked, and an optional printed label above it."""
    box(f"LAB_tab_{node}", (size, 0.003, size * 1.4), p + Vector((0, -0.002, 0)), TAB)
    mark(node, p + Vector((0, -0.006, 0)))
    if label: text(f"LAB_lbl_{node}", label, p + Vector((0, -0.0045, size * 1.6)), size * 1.1, INK, (math.radians(90), 0, 0))


import json
PORTS = json.load(open(out.replace("bo_lab.blend", "bo_house_ports.json")))["ports"]
def port(asset, name): return Vector(PORTS[asset][name])
def tab(node, p, normal, label=None, size=0.004):
    """A spade terminal on a face whose outward normal is `normal` (unit vector), its node marked just in front."""
    n = Vector(normal)
    box(f"LAB_tab_{node}", (size if abs(n.x) < 0.5 else 0.003, size if abs(n.y) < 0.5 else 0.003, size * 1.4), p + n * 0.002, TAB)
    mark(node, p + n * 0.006)
    if label: text(f"LAB_lbl_{node}", label, p + n * 0.0045 + Vector((0, 0, size * 1.7)), size * 1.1, INK, (math.radians(90), 0, math.atan2(n.y, n.x) + math.radians(90)))
FRONT = (0, -1, 0); LEFT = (-1, 0, 0); UP = (0, 0, 1)

# ------------------------------------------------------------ the boiler's control
# The Gold control was a grey box with blank white cards. It is hidden everywhere and replaced on the same spot by an
# electronic boiler control: the moulded housing (the display window and three buttons where the Gold ones were, its
# printed legend), and under it the wiring compartment open, showing the control's board (lib/pcb.py) with the circulator,
# burner and damper relays, the fuse, and the heavy barrier strip (L N C1 C2 T T D5 D2 DC) with the field wiring coming
# in from below; beside it a real 24 V control transformer with its two quick-connects.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
for o in bpy.data.objects:
    if o.name.startswith(P + "HB_control"):
        o.hide_render = True; o.hide_viewport = True
HOUSING = mat("LAB_ctrl_housing", (0.16, 0.17, 0.18), 0, 0.45)
TRAY = mat("LAB_ctrl_tray", (0.08, 0.08, 0.085), 0, 0.6)
GLASS = mat("LAB_display_glass", (0.01, 0.01, 0.012), 0, 0.08)
BTN = mat("LAB_ctrl_button", (0.55, 0.56, 0.58), 0, 0.35)
STEEL = mat("LAB_xfmr_steel", (0.2, 0.2, 0.21), 0.6, 0.45)
PLATE = mat("LAB_xfmr_plate", (0.62, 0.63, 0.65), 0.9, 0.35)
PAPER = mat("LAB_xfmr_paper", (0.86, 0.68, 0.2), 0, 0.55)
LABELW = mat("LAB_xfmr_label", (0.9, 0.9, 0.86), 0, 0.5)
WM = {c: mat(f"LAB_fieldwire_{c}", rgb, 0, 0.45) for c, rgb in {"black": (0.02, 0.02, 0.02), "white": (0.85, 0.85, 0.82), "red": (0.55, 0.04, 0.03),
      "orange": (0.8, 0.35, 0.05), "yellow": (0.75, 0.6, 0.05), "blue": (0.04, 0.12, 0.45)}.items()}
X0, X1, Z0, Z1, YF = -3.645, -3.435, -1.94, -1.795, 7.194
FR = (math.radians(90), 0, 0)
# the housing: the upper part, its face at the Gold face
HZ0 = -1.885
box("LAB_ctrl_housing", (X1 - X0, 0.03, Z1 - HZ0), Vector(((X0 + X1) / 2, YF + 0.015, (HZ0 + Z1) / 2)), HOUSING)
box("LAB_ctrl_bezel", (0.081, 0.002, 0.05), Vector((-3.5525, YF - 0.0005, -1.838)), TRAY)
box("LAB_ctrl_display", (0.075, 0.002, 0.044), Vector((-3.5525, YF - 0.0012, -1.838)), GLASS)
for k, lbl in enumerate(("MODE", "UP", "DOWN")):
    bz = -1.83 - 0.016 * k
    cyl(f"LAB_ctrl_button_{k}", 0.0042, 0.004, Vector((-3.632, YF - 0.002, bz)), (0, -1, 0), BTN)
    text(f"LAB_ctrl_btn_lbl_{k}", lbl, Vector((-3.611, YF - 0.0003, bz)), 0.0032, INK, FR)
text("LAB_ctrl_title", "BOILER CONTROL", Vector((-3.4775, YF - 0.0003, -1.81)), 0.0055, INK, FR)
for k, ln in enumerate(("HIGH LIMIT  180 F", "CIRCULATOR  C1 C2", "THERMOSTAT  T T", "DAMPER  D5 D2 DC", "120 VAC  60 Hz  5 A")):
    text(f"LAB_ctrl_legend_{k}", ln, Vector((-3.4775, YF - 0.0003, -1.826 - 0.0095 * k)), 0.0032, INK, FR)
for k, (lx, col_) in enumerate(((-3.6255, (0.1, 0.8, 0.2)), (-3.6125, (0.9, 0.08, 0.05)))):
    cyl(f"LAB_ctrl_led_{k}", 0.0022, 0.002, Vector((lx, YF - 0.001, -1.81)), (0, -1, 0), mat(f"LAB_ctrl_led_m{k}", col_, 0, 0.2))
text("LAB_ctrl_led_lbl", "PWR  ALM", Vector((-3.619, YF - 0.0003, -1.8185)), 0.0026, INK, FR)
mark("display", Vector((-3.5525, YF - 0.004, -1.838)))
# the wiring compartment: a dark tray under the housing, the board inside it
box("LAB_ctrl_tray_back", (X1 - X0, 0.002, 0.08), Vector(((X0 + X1) / 2, YF + 0.029, -1.925)), TRAY)
for sx in (X0 + 0.001, X1 - 0.001):
    box(f"LAB_ctrl_tray_side_{sx}", (0.002, 0.03, 0.08), Vector((sx, YF + 0.015, -1.925)), TRAY)
cb = pcb.Board("LAB_boctrl", origin=(X0 + 0.004, YF + 0.012, -1.962), normal=(0, -1, 0), width=0.202, height=0.074, collection=col, seed=41)
cb.traces(45)
cb.screws(corners=("tl", "tr"))
names = ["L", "N", "C1", "C2", "T", "T", "D5", "D2", "DC"]
nodes = ["CL", "CN", "CIRC1", "CIRC2", "T1", "T2", "DP5", "DP2", "DC"]
pitch = 0.019
strip = cb.screw_terminal(0.0155, 0.006, 9, ref=" ", labels=names, pitch=pitch)
cb.box("barrier_back", 0.0155, 0.014, 9 * pitch, 0.002, 0.0105, cb.M["black"])
for k in range(10):
    cb.box("barrier", 0.0155 + k * pitch - 0.0007, 0.0045, 0.0014, 0.011, 0.0125, cb.M["black"])
for k, (pt, colour) in enumerate(zip(strip, ("black", "white", "black", "white", "red", "white", "orange", "yellow", "blue"))):
    x = 0.0155 + pitch * (k + 0.5)
    # down out of the strip and back through the compartment's floor (the field wiring arrives from below and behind)
    w = [cb.P(x, 0.006, 0.005), cb.P(x, 0.0, 0.006), cb.P(x, -0.007, -0.002), cb.P(x, -0.009, -0.03)]
    wire(f"LAB_field_{nodes[k]}", w, 0.0011, WM[colour])
for k, (ref, rating, body) in enumerate((("K1 CIRC", "16A 250VAC", "relay_blue"), ("K2 BURNER", "10A 250VAC", "relay_black"), ("K3 DAMPER", "10A 250VAC", "relay_black"))):
    cb.relay(0.02 + 0.026 * k, 0.03, w=0.019 if k == 0 else 0.0155, d=0.0125 if k == 0 else 0.0102, h=0.015 if k == 0 else 0.0122, ref=ref, body=body, rating=rating)
cb.fuse(0.1, 0.05, length=0.02, ref="F1", rating="T5A 250V")
cb.qfp(0.135, 0.032, size=0.011, pins_side=12, ref="U1", part="R5F100")
cb.ic(0.155, 0.05, pins=8, ref="U2", part="24C02")
cb.elcap(0.17, 0.034, 0.004, 0.01, ref="C1", rating="220uF 25V")
cb.smd_field(0.1, 0.024, 0.03, 0.02, count=14)
cb.smd_field(0.13, 0.05, 0.02, 0.012, count=8)
cb.label("FIELD WIRING  USE COPPER CONDUCTORS ONLY", 0.1, 0.0235, 0.0019)
fwd = Vector((0, -0.002, 0))
for node, pt in zip(nodes, strip): mark(node, pt + fwd)
# the 24 V control transformer, under the control on the right: plate, laminated core, the coil's paper wrap and its
# label, the primary leads up to the control, the two quick-connects (24V, COM) on its terminal board
tx, tz, ty = -3.48, -1.986, YF + 0.012
box("LAB_xfmr_plate", (0.066, 0.002, 0.044), Vector((tx, ty + 0.012, tz)), PLATE)
box("LAB_xfmr_core", (0.046, 0.026, 0.03), Vector((tx, ty - 0.002, tz + 0.002)), STEEL)
LAM = mat("LAB_xfmr_lamline", (0.12, 0.12, 0.13), 0.5, 0.5)
for k in range(9):
    box(f"LAB_xfmr_lam_{k}", (0.0005, 0.0262, 0.0302), Vector((tx - 0.022 + k * 0.0055, ty - 0.002, tz + 0.002)), LAM)
box("LAB_xfmr_coil", (0.024, 0.03, 0.026), Vector((tx, ty - 0.004, tz + 0.003)), PAPER)
box("LAB_xfmr_sticker", (0.02, 0.0005, 0.014), Vector((tx, ty - 0.0193, tz + 0.007)), LABELW)
for k, ln in enumerate(("CLASS 2", "PRI 120V", "SEC 24V 40VA")):
    text(f"LAB_xfmr_txt_{k}", ln, Vector((tx, ty - 0.0197, tz + 0.0115 - 0.0045 * k)), 0.0022, mat("LAB_ink_dark_x", (0.05, 0.05, 0.05), 0, 0.5), FR)
box("LAB_xfmr_tboard", (0.046, 0.008, 0.007), Vector((tx, ty - 0.017, tz - 0.0135)), BLOCK)
for k, (node, lbl) in enumerate((("XR", "24V"), ("XC", "COM"))):
    tab(node, Vector((tx - 0.014 + k * 0.028, ty - 0.021, tz - 0.0135)), FRONT, lbl)
# the primary leads leave the core's top corner and run back to the control's supply behind the compartment
for k, colour in enumerate(("black", "white")):
    wire(f"LAB_xfmr_pri_{colour}", [Vector((tx + 0.018 - 0.005 * k, ty - 0.004, tz + 0.017)), Vector((tx + 0.026 - 0.005 * k, ty + 0.002, tz + 0.024)), Vector((tx + 0.03 - 0.005 * k, ty + 0.02, tz + 0.03))], 0.0012, WM[colour])

# ------------------------------------------------------------ the burners: gas valve, pilot, rollout
r = bounds(P + "GV_terminal_block")
if r:
    c, mn, mx = r
    for k, (node, lbl) in enumerate((("PV", "PV"), ("MV", "MV"), ("GVC", "C"))):
        tab(node, Vector((mn.x - 0.004 + k * 0.012, mn.y - 0.002, mx.z + 0.004)), FRONT, lbl, 0.0035)
for tap, part in (("inlet", "GV_inlet_pressure_tap_boss"), ("manifold", "GV_outlet_pressure_tap_boss")):
    r = bounds(P + part)
    if r: mark(f"tap_{tap}", Vector((r[0].x, r[1].y - 0.006, r[2].z + 0.004)))
r = bounds(P + "HB_pilot_electrode_rod")
if r: mark("rod", Vector((r[0].x, r[1].y - 0.004, r[0].z)))
r = bounds(P + "HB_pilot_electrode_insulator")
if r: mark("lookPilot", Vector((r[0].x - 0.01, r[1].y - 0.004, r[1].z)))
r = bounds(P + "HB_flame_rollout_switch")
if r:
    c, mn, mx = r
    tab("RO1", Vector((c.x - 0.008, mn.y - 0.002, c.z - 0.012)), FRONT, None, 0.0035)
    tab("RO2", Vector((c.x + 0.008, mn.y - 0.002, c.z - 0.012)), FRONT, None, 0.0035)
    mark("lookRollout", Vector((c.x, mn.y - 0.006, c.z + 0.004)))
g = bpy.data.objects.get("gas_cock")
if g:
    gw = [g.matrix_world @ Vector(cc) for cc in g.bound_box]
    mark("lookGasCock", Vector([sum(p[i] for p in gw) / 8 for i in range(3)]) + Vector((0, -0.03, 0)))
# ------------------------------------------------------------ the top: damper harness plug, spill switch
r = bounds(P + "HB_damper_harness_plug")
if r:
    c, mn, mx = r
    for k, (node, lbl) in enumerate((("DM5", "5"), ("DM2", "2"), ("DC", None))):
        if node == "DC": continue
        tab(node, Vector((c.x - 0.006 + k * 0.014, mn.y - 0.002, c.z)), FRONT, None, 0.003)
r = bounds(P + "HB_damper_blade")
if r: mark("lookDamper", Vector((r[0].x, r[0].y, r[2].z + 0.03)))
r = bounds(P + "HB_blocked_vent_switch")
if r:
    c, mn, mx = r
    tab("SP1", Vector((c.x - 0.007, mn.y - 0.002, c.z - 0.01)), FRONT, None, 0.0035)
    tab("SP2", Vector((c.x + 0.007, mn.y - 0.002, c.z - 0.01)), FRONT, None, 0.0035)
mark("lookChimney", Vector((-4.3, 7.6, -1.2)))
# ------------------------------------------------------------ the left side: gauge, low-water cutoff, sensor, relief
r = bounds(P + "HB_gauge_dial")
if r: mark("gauge", Vector((r[1].x - 0.004, r[0].y, r[0].z)))
r = bounds(P + "HB_lwco_head")
if r:
    c, mn, mx = r
    tab("LWI", Vector((mn.x - 0.002, c.y - 0.01, c.z - 0.012)), LEFT, None, 0.003)
    tab("LWO", Vector((mn.x - 0.002, c.y + 0.01, c.z - 0.012)), LEFT, None, 0.003)
    mark("lwco_led", Vector((mn.x - 0.005, c.y, c.z + 0.008)))
r = bounds(P + "HB_limit_sensor_lead")
if r:
    c, mn, mx = r
    tab("SEN1", Vector((mn.x - 0.002, c.y - 0.006, mn.z - 0.004)), LEFT, None, 0.003)
    tab("SEN2", Vector((mn.x - 0.002, c.y + 0.006, mn.z - 0.004)), LEFT, None, 0.003)
r = bounds(P + "HB_relief_tapping_nipple")
if r: mark("lookRelief", Vector((r[1].x - 0.03, r[0].y, r[0].z - 0.01)))
# ------------------------------------------------------------ the near-boiler piping: circulator, tank, fill, supply valve, aux limit
pl = port("circ", "power_leads")
for k, node in enumerate(("CIRCM1", "CIRCM2")):
    pass
mark("circLeads", pl + Vector((0.012, -0.01, 0)))
mark("lookTank", port("exptank", "water_port") + Vector((0, -0.12, -0.2)))
mark("lookFill", port("fill", "makeup_outlet") + Vector((0, -0.03, 0.02)))
so = port("boiler", "supply_outlet")
# a ball valve on the supply above the boiler, and a strap-on aux limit beside it
# (on the supply main, between the vent connector and the air separator, where they can be seen)
va = Vector((-3.37, 7.98, -1.05))
cyl("LAB_supply_valve", 0.022, 0.06, va, (1, 0, 0), mat("LAB_brass_valve", (0.75, 0.6, 0.3), 1, 0.3))
box("LAB_supply_valve_handle", (0.08, 0.012, 0.01), va + Vector((0.0, -0.03, 0.022)), mat("LAB_valve_red", (0.7, 0.06, 0.04), 0, 0.4))
mark("lookValve", va + Vector((0, -0.04, 0)))
al = Vector((-3.04, 7.95, -1.05))
box("LAB_auxlimit", (0.045, 0.02, 0.03), al, mat("LAB_aux_grey", (0.45, 0.46, 0.48), 0, 0.5))
text("LAB_lbl_aux", "AUX LIMIT", al + Vector((0, -0.011, 0.022)), 0.006, INK, (math.radians(90), 0, 0))
tab("AL1", al + Vector((-0.012, -0.011, -0.006)), FRONT, None, 0.0035)
tab("AL2", al + Vector((0.012, -0.011, -0.006)), FRONT, None, 0.0035)
mark("supplyPipe", so + Vector((0.0, -0.03, 0.08)))
mark("returnPipe", Vector((-3.0, 7.95, -1.72)))
# ------------------------------------------------------------ the service switch on the wall by the stairs
SW = Vector((-4.6, 8.22, -1.0))
box("LAB_switch_box", (0.07, 0.05, 0.12), SW, mat("LAB_box_grey", (0.55, 0.56, 0.57), 0.6, 0.4))
box("LAB_switch_plate", (0.08, 0.004, 0.13), SW + Vector((0, -0.027, 0)), mat("LAB_red_plate", (0.75, 0.06, 0.04), 0, 0.4))
text("LAB_switch_lbl", "BOILER", SW + Vector((0, -0.03, 0.05)), 0.011, INK, (math.radians(90), 0, 0))
box("LAB_switch_toggle", (0.012, 0.02, 0.026), SW + Vector((0, -0.038, 0.004)), mat("LAB_toggle", (0.9, 0.9, 0.88), 0, 0.4))
for k, node in enumerate(("SWI", "SWO", "JN")):
    tab(node, SW + Vector((-0.022 + k * 0.022, -0.03, -0.042)), FRONT, ("IN", "OUT", "N")[k], 0.0035)
mark("lookSwitch", SW + Vector((0, -0.045, 0.004)))
# ------------------------------------------------------------ the thermostat, cover off, on a hallway wall far off to the side
TX, TY, TZ = 9.0, 0.0, 1.5
WALLIN = mat("LAB_wall_paint", (0.86, 0.84, 0.8), 0, 0.85)
STATW = mat("LAB_tstat_white", (0.93, 0.93, 0.91), 0, 0.4)
box("LAB_hall_wall", (1.6, 0.04, 1.4), (TX, TY + 0.03, TZ), WALLIN)
box("LAB_tstat_base", (0.09, 0.012, 0.08), (TX, TY, TZ), STATW)
for k, (node, colour) in enumerate((("ST1", (0.6, 0.03, 0.02)), ("ST2", (0.9, 0.9, 0.88)))):
    p = Vector((TX - 0.018 + k * 0.036, TY - 0.008, TZ - 0.008))
    cyl(f"LAB_st_screw_{node}", 0.004, 0.004, p, (0, 1, 0), SCREW)
    text(f"LAB_st_lbl_{node}", "T", p + Vector((0, -0.002, 0.014)), 0.009, mat("LAB_ink_dark2", (0.05, 0.05, 0.05), 0, 0.5), (math.radians(90), 0, 0))
    wire(f"LAB_st_wire_{node}", [p + Vector((0, -0.002, -0.004)), p + Vector((0, -0.004, -0.02)), Vector((TX, TY - 0.006, TZ - 0.035))], 0.0016, mat(f"LAB_w_{node}", colour, 0, 0.45))
    mark(node, p + Vector((0, -0.006, 0)))
text("LAB_tstat_note", "HEAT ONLY  2-WIRE", Vector((TX, TY - 0.008, TZ + 0.026)), 0.007, mat("LAB_ink_dark3", (0.25, 0.25, 0.25), 0, 0.5), (math.radians(90), 0, 0))


bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
