"""
HVAC Lab chiller plant: the owner-approved plant room (chiller_plant_v4: ENV_chiller_plant_v4.blend, blue, lowered
compressor) opened untouched, plus what the lab needs on chiller A (SCENE_PLAN.md): the main breaker's load lugs, the
drive's output lugs to the motor, the control transformer's terminal board and its secondary fuse, the oil pump's
contactor, lettered markers on the field terminal strip, the pumps' motor boxes opened with their leads, a paddle flow
switch on each pump's discharge, the oil pump's box and the oil heater's terminals, the leaving water sensor in its well,
the evaporator transducer's terminals, a refrigerant level sight glass, and the tower fan's starter in the plant's MCC
(the wall cabinet starter_0, its left door open). Every test point is a CP_<id> empty (points_spec.py).

Run:  blender -b D:/Altair-Work/backgrounds/ENV_chiller_plant_v4.blend --python build_ch.py -- <out.blend>
"""
import bpy, sys, math, os
from mathutils import Vector

LIB = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\environments\rooms\_lib"
sys.path.insert(0, LIB)
import roomlib as L

out = sys.argv[-1]
LAB = L.coll("LAB_CH")

INK = L.mat_plastic("LAB_ink", (0.93, 0.93, 0.9), rough=0.5, dust=0.0)
DARK = L.mat_plastic("LAB_ink_dark", (0.04, 0.04, 0.045), rough=0.5, dust=0.0)
BLOCK = L.mat_plastic("LAB_block_black", (0.05, 0.05, 0.055), rough=0.45, dust=0.05)
GREY = L.mat_plastic("LAB_holder_grey", (0.55, 0.56, 0.58), rough=0.45, dust=0.05)
MARKER = L.mat_plastic("LAB_marker_white", (0.88, 0.88, 0.85), rough=0.5, dust=0.02)
TIN = L.mat_painted("LAB_tin", (0.74, 0.74, 0.72), rough=0.3, metal=1.0, dust=0.05)
BRASS = L.mat_brass("LAB_brass")
COPPER = L.mat_copper("LAB_copper", patina=0.05)
GLASS = L.mat_glass("LAB_sight_glass", dirty=0.2)
LIQUID = L.mat_plastic("LAB_refrig_liquid", (0.55, 0.62, 0.55), rough=0.1, dust=0.0, translucent=0.6)
STEEL = L.mat_painted("LAB_steel_grey", (0.42, 0.43, 0.45), rough=0.4, dust=0.2)
PANEL = L.mat_painted("LAB_mcc_backplate", (0.86, 0.86, 0.83), rough=0.5, dust=0.15)
WIRE = {c: L.mat_plastic(f"LAB_wire_{c}", rgb, rough=0.45, dust=0.05) for c, rgb in {
    "black": (0.02, 0.02, 0.02), "red": (0.55, 0.04, 0.03), "blue": (0.04, 0.12, 0.45), "white": (0.82, 0.82, 0.78),
    "green": (0.05, 0.35, 0.08), "yellow": (0.75, 0.6, 0.05), "orange": (0.8, 0.35, 0.05)}.items()}
FRONT = (math.radians(90), 0, 0)   # text read from -y
BACK = (math.radians(90), 0, math.radians(180))   # text read from +y


def box(name, p0, p1, m, bevel=0.001):
    return L.box(f"LAB_{name}", p0, p1, m, bevel=bevel, c=LAB)


def cyl(name, a, b, r, m, verts=24):
    return L.cyl(f"LAB_{name}", a, b, r, m, verts=verts, c=LAB)


def wire(name, pts, r=0.003, colour="black"):
    return L.pipe(f"LAB_{name}", [Vector(p) for p in pts], r, WIRE[colour], c=LAB, verts=8)


def text(name, body, loc, size, m=DARK, rot=FRONT, align="CENTER"):
    cu = bpy.data.curves.new(f"LAB_{name}", "FONT"); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(cu.name, cu); o.location = loc; o.rotation_euler = rot; LAB.objects.link(o); cu.materials.append(m)
    return o


def mark(pid, p):
    e = bpy.data.objects.new(f"CP_{pid}", None); e.location = Vector(p); LAB.objects.link(e)


def bounds(name):
    o = bpy.data.objects.get(name)
    if not o: print("MISSING OBJECT", name); return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(p.x for p in w), min(p.y for p in w), min(p.z for p in w)))
    mx = Vector((max(p.x for p in w), max(p.y for p in w), max(p.z for p in w)))
    return (mn + mx) / 2, mn, mx


def screw(name, p, r=0.004, m=TIN, depth=0.004):
    """A screw head facing -y at p (depth < 0: facing +y), its slot across."""
    cyl(name, p, (p[0], p[1] - depth, p[2]), r, m)
    y0, y1 = sorted((p[1] - depth - math.copysign(0.0006, depth), p[1] - depth))
    box(f"{name}_slot", (p[0] - r * 0.8, y0, p[2] - r * 0.12), (p[0] + r * 0.8, y1, p[2] + r * 0.12), DARK, bevel=0)


# ------------------------------------------------------------------ the drive cabinet's right compartment
# The main breaker's line side: the feeder lugs as built (ML1-3).
for k in range(3):
    r = bounds(f"chA_feeder_lug_{k}")
    if r: mark(f"ml{k + 1}", (r[0].x, r[1].y - 0.006, r[0].z))
text("line_lbl", "LINE", (1.545, -1.226, 2.03), 0.012)
# Its load side: three lugs on the breaker's bottom, their cables down into the duct (DL1-3).
for k, x in enumerate((1.47, 1.545, 1.62)):
    box(f"dl_lug_{k}", (x - 0.013, -1.262, 1.598), (x + 0.013, -1.236, 1.624), TIN)
    screw(f"dl_screw_{k}", (x, -1.262, 1.611), r=0.0045)
    wire(f"dl_cable_{k}", [(x, -1.25, 1.598), (x, -1.25, 1.575), (x + 0.004, -1.2, 1.555)], 0.0075)
    text(f"dl_lbl_{k}", f"L{k + 1}", (x, -1.2712, 1.66), 0.011)
    mark(f"dl{k + 1}", (x, -1.271, 1.611))
text("load_lbl", "LOAD", (1.545, -1.2712, 1.675), 0.009)
# The drive's output to the motor: a lug block under the roof, top right, its cables up to the roof hub (T1-3).
box("t_base", (1.885, -1.175, 1.955), (2.09, -1.13, 2.03), BLOCK)
for k, x in enumerate((1.92, 1.987, 2.054)):
    box(f"t_lug_{k}", (x - 0.016, -1.2, 1.965), (x + 0.016, -1.175, 2.0), TIN)
    screw(f"t_screw_{k}", (x, -1.2, 1.982), r=0.005)
    wire(f"t_cable_{k}", [(x, -1.188, 2.0), (x, -1.19, 2.06), (1.93 + 0.02 * (k - 1), -1.3, 2.12), (1.93 + 0.02 * (k - 1), -1.34, 2.17)], 0.009)
    text(f"t_lbl_{k}", f"T{k + 1}", (x, -1.1755, 1.943), 0.012, INK)
    mark(f"t{k + 1}", (x, -1.207, 1.982))
text("t_title", "TO MOTOR", (1.987, -1.1755, 2.022), 0.009, INK)
mark("ampMotorA", (1.922, -1.225, 2.075))
mark("ampMotorC", (1.95, -1.255, 2.09))
# Looks: the main breaker's toggle, the feeder above it, the lugs (rotation meter), the control fuse.
mark("lkFeeder", (1.54, -1.34, 1.83))
mark("lkFuses", (1.545, -1.235, 2.11))
mark("lkRotation", (1.43, -1.25, 1.99))
# The control transformer: a terminal board on its front top (H1 H2 X1 X2), its secondary fuse beside it (F1A in, F1B out).
r = bounds("chA_xfmr")
if r:
    c, mn, mx = r
    fy = mn.y - 0.002
    box("cpt_board", (mn.x + 0.004, fy - 0.012, mx.z - 0.034), (mx.x - 0.004, fy + 0.002, mx.z + 0.002), BLOCK)
    for k, (pid, lbl) in enumerate((("h1", "H1"), ("h2", "H2"), ("x1", "X1"), ("x2", "X2"))):
        x = mn.x + 0.02 + k * (mx.x - mn.x - 0.04) / 3
        screw(f"cpt_screw_{pid}", (x, fy - 0.012, mx.z - 0.01), r=0.005)
        text(f"cpt_lbl_{pid}", lbl, (x, fy - 0.0123, mx.z - 0.026), 0.0075, INK)
        mark(pid, (x, fy - 0.019, mx.z - 0.01))
    text("cpt_title", "480 / 120 V", (c.x, fy - 0.0123, mx.z + 0.0105), 0.008)
    fx = mx.x + 0.022
    box("f1_holder", (fx - 0.011, -1.205, mn.z + 0.01), (fx + 0.011, -1.13, mx.z - 0.002), GREY)
    box("f1_window", (fx - 0.006, -1.2055, mn.z + 0.05), (fx + 0.006, -1.205, mn.z + 0.095), DARK, bevel=0)
    for pid, z in (("f1a", mx.z - 0.014), ("f1b", mn.z + 0.024)):
        screw(f"f1_screw_{pid}", (fx, -1.205, z), r=0.0045)
        mark(pid, (fx, -1.212, z))
    text("f1_lbl", "F1 2A", (fx, -1.2056, mn.z + 0.072), 0.0065, INK)
    wire("x1_to_f1", [(mn.x + 0.02 + 2 * (mx.x - mn.x - 0.04) / 3, fy - 0.006, mx.z + 0.002), (fx - 0.004, -1.2, mx.z + 0.01), (fx, -1.2, mx.z - 0.01)], 0.0015, "red")
    mark("lkCtrlFuse", (fx, -1.215, mn.z + 0.075))
# The oil pump's contactor on the backplate, right of the reactor (OK1-3 its load side, at the bottom).
ox, oz = 1.985, 0.64
box("ok_body", (ox - 0.032, -1.19, oz), (ox + 0.032, -1.13, oz + 0.075), BLOCK, bevel=0.003)
box("ok_face", (ox - 0.02, -1.1905, oz + 0.035), (ox + 0.02, -1.19, oz + 0.06), STEEL, bevel=0)
text("ok_lbl", "M2  OIL PUMP", (ox, -1.191, oz + 0.068), 0.0065, INK)
for k in range(3):
    x = ox - 0.02 + 0.02 * k
    screw(f"ok_screw_{k}", (x, -1.19, oz + 0.012), r=0.004)
    text(f"ok_t_{k}", f"T{k + 1}", (x, -1.1905, oz + 0.025), 0.0055, INK)
    wire(f"ok_lead_{k}", [(x, -1.185, oz), (x, -1.18, oz - 0.03), (x - 0.03, -1.16, oz - 0.06)], 0.002)
    mark(f"ok{k + 1}", (x, -1.197, oz + 0.012))
# The cabinet's ground bar, left, with its green leads.
box("gnd_bar", (1.395, -1.15, 0.6), (1.455, -1.135, 0.612), COPPER)
for k in range(3):
    screw(f"gnd_screw_{k}", (1.405 + 0.02 * k, -1.15, 0.606), r=0.0035)
wire("gnd_lead", [(1.445, -1.145, 0.612), (1.45, -1.14, 0.64), (1.47, -1.14, 0.7)], 0.0025, "green")
text("gnd_lbl", "GND", (1.425, -1.1505, 0.622), 0.007)
mark("ground", (1.425, -1.157, 0.606))

# ------------------------------------------------------------------ the field terminal strip (every other block, 25 mm apart)
STRIP = (("tbX2", 2, "X2"), ("ocp", 4, "OCP"), ("odp", 6, "ODP"), ("otl", 8, "OTL"), ("oth", 10, "OTH"), ("oop", 12, "OOP"), ("oht", 14, "OHT"),
         ("v24", 18, "24V"), ("inc", 20, "COM"), ("in1", 22, "IN1"), ("in2", 24, "IN2"), ("lw1", 28, "LW1"), ("lw2", 30, "LW2"))
box("strip_marker", (1.405, -1.192, 0.445), (2.015, -1.186, 0.467), MARKER, bevel=0)
for pid, i, lbl in STRIP:
    r = bounds(f"chA_tb_{i}")
    if not r: continue
    c, mn, mx = r
    text(f"strip_lbl_{pid}", lbl, (c.x, -1.1925, 0.456), 0.0058)
    mark(pid, (c.x, mn.y - 0.006, mx.z - 0.014))

# ------------------------------------------------------------------ the pumps: motor boxes opened, a flow switch on each discharge
def pump(tag, dy, nodes, sw_nodes, sw_name):
    y0 = -4.91 + dy
    box(f"{tag}_box_back", (-7.605, y0 + 0.006, 0.825), (-7.445, y0 + 0.01, 0.955), DARK, bevel=0)
    for k, (node, colour) in enumerate(zip(nodes, ("black", "red", "blue"))):
        x = -7.56 + 0.035 * k
        cyl(f"{tag}_stud_{k}", (x, y0 + 0.006, 0.89), (x, y0 - 0.012, 0.89), 0.0045, BRASS)
        cyl(f"{tag}_nut_{k}", (x, y0 - 0.006, 0.89), (x, y0 - 0.012, 0.89), 0.007, BRASS, verts=6)
        wire(f"{tag}_lead_{k}", [(x, y0 - 0.008, 0.884), (x, y0 - 0.004, 0.86), (-7.525 + 0.006 * (k - 1), y0 + 0.0, 0.83), (-7.525, y0 + 0.04, 0.8)], 0.0028, colour)
        text(f"{tag}_lbl_{k}", f"T{k + 1}", (x, y0 + 0.0055, 0.918), 0.008, INK)
        mark(node.lower(), (x, y0 - 0.016, 0.89))
    # The paddle flow switch on the discharge riser, its cover open: common and NO terminals inside.
    # on the steel pipe between the check valve and the isolation valve (not on the rubber flex below)
    sx, sy, sz = -8.6, -4.6 + dy - 0.09, 2.12
    cyl(f"{tag}_fs_boss", (sx, sy + 0.012, sz - 0.03), (sx, sy - 0.004, sz - 0.03), 0.014, STEEL)
    box(f"{tag}_fs_body", (sx - 0.032, sy - 0.044, sz - 0.05), (sx + 0.032, sy - 0.004, sz + 0.04), STEEL, bevel=0.004)
    box(f"{tag}_fs_inner", (sx - 0.026, sy - 0.0445, sz - 0.042), (sx + 0.026, sy - 0.044, sz + 0.032), DARK, bevel=0)
    box(f"{tag}_fs_cover", (sx - 0.098, sy - 0.05, sz - 0.05), (sx - 0.034, sy - 0.044, sz + 0.04), STEEL, bevel=0.003)
    for k, node in enumerate(sw_nodes):
        x = sx - 0.012 + 0.024 * k
        screw(f"{tag}_fs_screw_{k}", (x, sy - 0.0445, sz), r=0.0045)
        text(f"{tag}_fs_t_{k}", ("C", "NO")[k], (x, sy - 0.0447, sz - 0.018), 0.0075, INK)
        mark(node.lower(), (x, sy - 0.052, sz))
    cyl(f"{tag}_fs_hub", (sx, sy - 0.024, sz - 0.05), (sx, sy - 0.024, sz - 0.075), 0.01, STEEL)
    # its conduit drops beside the pipe to the pump's base
    L.pipe(f"LAB_{tag}_fs_conduit", [Vector((sx, sy - 0.024, sz - 0.075)), Vector((sx + 0.06, sy - 0.03, sz - 0.14)), Vector((sx + 0.13, sy - 0.03, sz - 0.3)), Vector((sx + 0.13, sy - 0.03, 0.47))], 0.008, STEEL, c=LAB, verts=10)
    text(f"{tag}_fs_name", sw_name, (sx, sy - 0.0441, sz + 0.042), 0.0075)
    return sx, sy, sz


fx, fy, fz = pump("chw", 0.0, ("PC1", "PC2", "PC3"), ("FC1", "FC2"), "FS-1 CHW")
mark("ampChw", (-7.525, -4.95, 0.78))
mark("lkChwPump", (-7.45, -4.94, 1.05))
mark("lkChwValve", (-8.25, -4.64, 2.31))
mark("lkChwSwitch", (fx, fy - 0.06, fz + 0.03))
fx, fy, fz = pump("cw", 6.5, ("PD1", "PD2", "PD3"), ("FD1", "FD2"), "FS-2 CDW")
mark("ampCw", (-7.525, 1.55, 0.78))
mark("lkCwPump", (-7.45, 1.56, 1.05))
mark("lkStrainer", (-9.23, 1.73, 0.92))

# ------------------------------------------------------------------ the oil system
r = bounds("chA_oilpump_jbox")
if r:
    c, mn, mx = r
    box("op_inner", (mn.x + 0.006, mn.y - 0.0015, mn.z + 0.006), (mx.x - 0.006, mn.y - 0.001, mx.z - 0.004), DARK, bevel=0)
    for k in range(3):
        x = mn.x + 0.017 + k * (mx.x - mn.x - 0.034) / 2
        screw(f"op_screw_{k}", (x, mn.y - 0.0015, c.z), r=0.0035)
        mark(f"op{k + 1}", (x, mn.y - 0.009, c.z))
    text("op_lbl", "OIL PUMP", (c.x, mn.y - 0.0016, mx.z + 0.007), 0.0065)
    mark("ampOil", (c.x + 0.03, mn.y - 0.01, mx.z + 0.012))
r = bounds("chA_comp__CC_oil_heater_head")
if r:
    c, mn, mx = r
    for k, pid in enumerate(("oh1", "oh2")):
        x = c.x - 0.011 + 0.022 * k
        screw(f"oh_screw_{k}", (x, mn.y - 0.001, mx.z - 0.012), r=0.0038)
        mark(pid, (x, mn.y - 0.008, mx.z - 0.012))
    text("oh_lbl", "HEATER", (c.x, mn.y - 0.0012, mn.z + 0.012), 0.006, INK)
    wire("oh_leads", [(c.x, mn.y - 0.003, mx.z), (c.x, mn.y - 0.006, mx.z + 0.04), (c.x + 0.1, mn.y - 0.02, mx.z + 0.07)], 0.0025, "white")
    mark("ampHeater", (c.x + 0.04, mn.y - 0.012, mx.z + 0.05))
mark("gaugeOil", (-0.54, -0.92, 2.49))
mark("probeOil", (-0.95, -0.63, 2.03))
mark("lkOilPump", (-1.1, -0.74, 2.05))
mark("lkOilFilter", (-0.545, -0.96, 2.3))
mark("lkOilSump", (-0.8, -0.63, 1.99))

# ------------------------------------------------------------------ the compressor
mark("lkVanes", (0.285, -0.88, 2.87))
mark("lkMotorCooling", (-1.28, 0.13, 2.0))
# The refrigerant level sight glass on the evaporator shell's front, half full of liquid in a healthy charge.
gx, gz = -0.4, 1.1
gy = -0.9
cyl("sg_ring", (gx, gy + 0.012, gz), (gx, gy - 0.008, gz), 0.032, STEEL, verts=32)
cyl("sg_glass", (gx, gy - 0.008, gz), (gx, gy - 0.01, gz), 0.024, GLASS, verts=32)
box("sg_liquid", (gx - 0.02, gy - 0.0085, gz - 0.02), (gx + 0.02, gy - 0.0082, gz - 0.002), LIQUID, bevel=0)
for k in range(6):
    a = k * math.pi / 3
    cyl(f"sg_bolt_{k}", (gx + 0.028 * math.cos(a), gy - 0.008, gz + 0.028 * math.sin(a)), (gx + 0.028 * math.cos(a), gy - 0.013, gz + 0.028 * math.sin(a)), 0.0035, STEEL, verts=6)
mark("lkSightGlass", (gx, gy - 0.016, gz))

# ------------------------------------------------------------------ the water side
for pid, dial in (("probeEcw", "chA_evap_in_t_dial"), ("probeLcw", "chA_evap_out_t_dial"), ("probeEcdw", "chA_cond_in_t_dial"), ("probeLcdw", "chA_cond_out_t_dial")):
    r = bounds(dial)
    if r: mark(pid, (r[0].x, r[1].y - 0.01, r[0].z))
for pid, dial in (("gaugeEvapWater", "chA_evap_out_g_dial"), ("gaugeCondWater", "chA_cond_out_g_dial")):
    r = bounds(dial)
    if r: mark(pid, (r[0].x, r[0].y, r[2].z + 0.012))
for pid, part in (("gaugeEvap", "chA_xdcr_evap_body"), ("gaugeCond", "chA_xdcr_cond_body")):
    r = bounds(part)
    if r: mark(pid, (r[0].x, r[1].y - 0.012, r[0].z))
# The leaving water sensor in the evaporator outlet nozzle's well, its cable to the cabinet.
r = bounds("chA_evap__HX_water_outlet_nozzle_sensor_well_cap")
if r:
    c, mn, mx = r
    cyl("lcw_sensor_head", (c.x, c.y, mx.z), (c.x, c.y, mx.z + 0.03), 0.009, STEEL)
    cyl("lcw_sensor_gland", (c.x, c.y, mx.z + 0.03), (c.x, c.y, mx.z + 0.042), 0.006, BLOCK)
    wire("lcw_sensor_cable", [(c.x, c.y, mx.z + 0.042), (c.x, c.y, mx.z + 0.09), (c.x + 0.1, c.y - 0.04, mx.z + 0.16), (c.x + 0.4, c.y - 0.1, mx.z + 0.2)], 0.003, "white")
    mark("lws", (c.x, mn.y - 0.012, mx.z + 0.02))
    mark("lkLcwSensor", (c.x + 0.05, mn.y - 0.03, mx.z + 0.12))
# The evaporator transducer's junction box: its three terminals (+5 V, signal, ground) on the box's front, cover off.
r = bounds("chA_xdcr_evap_jbox")
if r:
    c, mn, mx = r
    box("et_inner", (mn.x + 0.005, mn.y - 0.0012, mn.z + 0.006), (mx.x - 0.005, mn.y - 0.0008, mx.z - 0.006), DARK, bevel=0)
    for k, (pid, lbl) in enumerate((("et5", "+5"), ("ets", "S"), ("etg", "G"))):
        x = mn.x + 0.014 + k * (mx.x - mn.x - 0.028) / 2
        screw(f"et_screw_{k}", (x, mn.y - 0.0012, c.z + 0.006), r=0.0032)
        text(f"et_lbl_{k}", lbl, (x, mn.y - 0.0014, c.z - 0.012), 0.006, INK)
        mark(pid, (x, mn.y - 0.008, c.z + 0.006))
    mark("lkTransducer", (c.x - 0.12, mn.y - 0.02, c.z - 0.06))
mark("lkEvapTubes", (-2.02, -0.6, 0.85))
mark("lkCondTubes", (-2.02, 0.35, 1.55))

# ------------------------------------------------------------------ the tower fan's starter in the plant's MCC
# The wall cabinet starter_0 stands in for the plant's motor control center: its left door opens on three starter
# buckets (chilled water pump, condenser water pump, cooling tower fan); the tower fan's bucket is open.
for nm in ("starter_door_0_0", "starter_handle_0_0"):
    o = bpy.data.objects.get(nm)
    if o: o.hide_render = True; o.hide_viewport = True
X0, X1 = 4.25, 4.97
# The wall cabinet is one solid box; the mcc view hides it and this bay's own shell stands in: the left side, the
# divider, the top and bottom, and the right bay's closed front.
SHELL = L.mat_painted("LAB_mcc_shell", (0.8, 0.8, 0.77), rough=0.45, dust=0.25)
box("mcc_side_l", (4.2, -6.95, 0.1), (4.24, -6.25, 2.4), SHELL)
box("mcc_divider", (4.98, -6.95, 0.1), (5.02, -6.25, 2.4), SHELL)
box("mcc_top", (4.2, -6.95, 2.36), (5.8, -6.25, 2.4), SHELL)
box("mcc_bottom", (4.2, -6.95, 0.1), (5.02, -6.25, 0.16), SHELL)
box("mcc_right_front", (5.02, -6.3, 0.1), (5.8, -6.25, 2.4), SHELL)
box("mcc_right_side", (5.76, -6.95, 0.1), (5.8, -6.25, 2.4), SHELL)
box("mcc_back", (X0, -6.62, 0.18), (X1, -6.6, 2.32), PANEL, bevel=0)
for z0, lbl in ((1.65, "CHWP-1"), (0.6, "CWP-1")):
    box(f"mcc_bucket_{lbl}", (X0 + 0.01, -6.6, z0), (X1 - 0.01, -6.32, z0 + 0.5), STEEL, bevel=0.004)
    cyl(f"mcc_handle_{lbl}", (X0 + 0.12, -6.32, z0 + 0.38), (X0 + 0.12, -6.3, z0 + 0.38), 0.03, BLOCK)
    text(f"mcc_lbl_{lbl}", lbl, (X0 + 0.36, -6.318, z0 + 0.42), 0.03, DARK, BACK)
# The tower fan's bucket, open: its contactor, the overload block under it with the load lugs (TW1-3), the leads down.
tz = 1.12
box("ct_backpan", (X0 + 0.02, -6.6, tz), (X1 - 0.02, -6.59, tz + 0.5), PANEL, bevel=0)
box("ct_contactor", (4.5, -6.59, tz + 0.2), (4.72, -6.47, tz + 0.42), BLOCK, bevel=0.006)
box("ct_contactor_face", (4.54, -6.471, tz + 0.27), (4.68, -6.47, tz + 0.36), STEEL, bevel=0)
text("ct_cont_lbl", "M  CT-1 FAN", (4.61, -6.4695, tz + 0.385), 0.014, INK, BACK)
box("ct_overload", (4.5, -6.59, tz + 0.06), (4.72, -6.49, tz + 0.18), BLOCK, bevel=0.005)
box("ct_ol_dial", (4.66, -6.491, tz + 0.12), (4.7, -6.49, tz + 0.16), STEEL, bevel=0)
for k in range(3):
    x = 4.69 - 0.08 * k
    screw(f"ct_line_screw_{k}", (x, -6.47, tz + 0.405), r=0.006, depth=-0.004)
    wire(f"ct_line_{k}", [(x, -6.47, tz + 0.42), (x, -6.47, tz + 0.48), (x, -6.55, tz + 0.5)], 0.005)
    screw(f"ct_load_screw_{k}", (x, -6.49, tz + 0.078), r=0.006, depth=-0.004)
    text(f"ct_t_{k}", f"T{k + 1}", (x, -6.4895, tz + 0.105), 0.013, INK, BACK)
    wire(f"ct_load_{k}", [(x, -6.49, tz + 0.06), (x, -6.49, tz - 0.05), (x, -6.56, tz - 0.25), (x, -6.6, 0.18)], 0.005, ("black", "red", "blue")[k])
    mark(f"tw{k + 1}", (x, -6.48, tz + 0.078))
text("ct_title", "CT-1  COOLING TOWER FAN  30 HP", (4.61, -6.589, tz + 0.47), 0.016, DARK, BACK)
mark("ampTower", (4.61, -6.48, tz - 0.06))
mark("lkTowerFan", (4.44, -6.46, tz + 0.3))
mark("lkBypass", (4.44, -6.46, tz + 0.2))

# ------------------------------------------------------------------ the controller's screen, the plant overview
r = bounds("chA_ucp_scr")
if r: mark("display", (r[0].x, r[1].y - 0.005, r[0].z))

missing = []
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import points_spec as P
for pid, *_ in P.POINTS:
    if not bpy.data.objects.get(f"CP_{pid}"): missing.append(pid)
print("POINTS MISSING", missing)
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
