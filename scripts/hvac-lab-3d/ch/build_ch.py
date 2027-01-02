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
from mathutils import Matrix, Vector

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


# ------------------------------------------------------------------ the drive cabinet: rebuilt whole (drive_cabinet.py)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drive_cabinet  # noqa: E402
drive_cabinet.build(LAB, mark)

# The standby chiller's drive cabinet is shut: only the one being worked on stands open.
piv = bpy.data.objects.get("chB_door_r_pivot")
if piv:
    door = [o for o in bpy.data.objects if o.name.startswith("chB_door_r")]
    bpy.context.view_layer.update()
    at = piv.matrix_world.translation.copy()
    shut = Matrix.Translation(at) @ Matrix.Rotation(math.radians(-107), 4, "Z") @ Matrix.Translation(-at)
    for o, m in [(o, o.matrix_world.copy()) for o in door if o.parent not in door]:
        o.matrix_world = shut @ m
    bpy.context.view_layer.update()

# the door-pocket drawing is posed for the video library's close-ups; out here it would hang in the air
for nm in ("chA_door_r_schem", "chB_door_r_schem"):
    o = bpy.data.objects.get(nm)
    if o: o.hide_render = True; o.hide_viewport = True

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
# The pump's and the heater's terminal boxes stand open, covers off, wired: the room's stand-ins were a blank box and
# two screws the motor hid.
AMBER = L.mat_plastic("LAB_oil_amber", (0.62, 0.3, 0.02), rough=0.08, dust=0.0, translucent=0.5)
PLATE = L.mat_plastic("LAB_label_yellow", (0.82, 0.62, 0.04), rough=0.45, dust=0.04)
DUCTM = L.mat_painted("LAB_flex_conduit", (0.34, 0.36, 0.38), rough=0.35, metal=0.9, dust=0.15)


def tbox(key, x0, x1, y, z0, z1, names, ids, colours, title, out_to):
    """An open terminal box facing -y: its front at y; studs with lugs, leads down into a flex conduit, marked."""
    t = 0.005
    box(f"{key}_back", (x0, y + 0.024, z0), (x1, y + 0.03, z1), STEEL)
    for n, (a0, a1, c0, c1) in enumerate(((x0, x0 + t, z0, z1), (x1 - t, x1, z0, z1), (x0, x1, z0, z0 + t), (x0, x1, z1 - t, z1))):
        box(f"{key}_wall_{n}", (a0, y - 0.004, c0), (a1, y + 0.03, c1), STEEL, bevel=0.001)
    box(f"{key}_block", (x0 + 0.012, y + 0.012, z0 + 0.026), (x1 - 0.012, y + 0.024, z1 - 0.018), DARK, bevel=0.002)
    n = len(names)
    step = (x1 - x0 - 0.036) / max(1, n - 1)
    for k in range(n):
        x = x0 + 0.018 + k * step
        zt = z0 + 0.046
        cyl(f"{key}_stud_{k}", (x, y + 0.012, zt), (x, y - 0.001, zt), 0.0068, BRASS, verts=20)
        screw(f"{key}_nut_{k}", (x, y - 0.001, zt), r=0.005)
        box(f"{key}_lug_{k}", (x - 0.0045, y + 0.006, zt - 0.015), (x + 0.0045, y + 0.01, zt), TIN)
        wire(f"{key}_lead_{k}", [(x, y + 0.008, zt - 0.012), (x, y + 0.006, zt - 0.028), ((x + (x0 + x1) / 2) / 2, y + 0.012, z0 + 0.008), ((x0 + x1) / 2, y + 0.014, z0 - 0.002)], 0.0032, colours[k])
        box(f"{key}_mark_{k}", (x - 0.009, y + 0.01, z1 - 0.018), (x + 0.009, y + 0.012, z1 - 0.006), MARKER)
        text(f"{key}_t_{k}", names[k], (x, y + 0.0092, z1 - 0.012), 0.0085)
        mark(ids[k], (x, y - 0.012, zt))
    screw(f"{key}_gnd", (x1 - 0.012, y + 0.022, z0 + 0.012), r=0.004, m=BRASS)
    cyl(f"{key}_gland", ((x0 + x1) / 2, y + 0.014, z0), ((x0 + x1) / 2, y + 0.014, z0 - 0.012), 0.01, STEEL, verts=8)
    L.pipe(f"LAB_{key}_flex", [Vector(q) for q in ([((x0 + x1) / 2, y + 0.014, z0 - 0.01)] + out_to)], 0.0075, DUCTM, c=LAB, verts=12)
    w = (x1 - x0) * 0.86
    box(f"{key}_plate", ((x0 + x1) / 2 - w / 2, y - 0.0062, z0 + 0.0005), ((x0 + x1) / 2 + w / 2, y - 0.004, z0 + 0.017), PLATE, bevel=0)
    text(f"{key}_title", title, ((x0 + x1) / 2, y - 0.0068, z0 + 0.009), 0.0095, DARK)


r = bounds("chA_oilpump_jbox")
if r:
    bpy.data.objects["chA_oilpump_jbox"].hide_render = True
    bpy.data.objects["chA_oilpump_jbox"].hide_viewport = True
    c, mn, mx = r
    tbox("op", c.x - 0.062, c.x + 0.062, mn.y - 0.022, 2.106, 2.19, ("T1", "T2", "T3"), ("op1", "op2", "op3"), ("black", "black", "black"),
         "OIL PUMP  1.5 HP", [(c.x, mn.y - 0.006, 2.07), (c.x - 0.03, mn.y + 0.06, 2.05), (c.x - 0.03, -0.56, 1.9)])
    mark("ampOil", (c.x, mn.y - 0.012, 2.094))
r = bounds("chA_comp__CC_oil_heater_head")
if r:
    c, mn, mx = r
    hx0, hx1, hy = -1.305, -1.215, -0.765
    tbox("oh", hx0, hx1, hy, 1.992, 2.07, ("H1", "H2"), ("oh1", "oh2"), ("red", "white"),
         "OIL HEATER", [((hx0 + hx1) / 2, hy + 0.02, 1.955), (c.x, -0.66, 1.95), (c.x, -0.53, 1.985)])
    mark("ampHeater", ((hx0 + hx1) / 2, hy + 0.004, 1.972))
# oil in the reservoir's two sight glasses: the lower one full, the upper one to its middle
for k in (0, 1):
    r = bounds(f"chA_comp__CC_oil_sight_glass_{k}")
    if not r: continue
    c, mn, mx = r
    rad = (mx.x - mn.x) / 2
    cyl(f"sight_back_{k}", (c.x, mn.y - 0.0004, c.z), (c.x, mn.y - 0.0012, c.z), rad * 0.94, DARK, verts=32)
    level = c.z + (rad if k == 1 else 0.0)
    for i in range(14):
        z0 = c.z - rad * 0.86 + i * rad * 1.72 / 14
        if z0 + rad * 1.72 / 14 > level: break
        half = math.sqrt(max(0.0, (rad * 0.88) ** 2 - (z0 + rad * 0.06 - c.z) ** 2))
        box(f"sight_oil_{k}_{i}", (c.x - half, mn.y - 0.0019, z0), (c.x + half, mn.y - 0.0013, z0 + rad * 1.72 / 14 + 0.0002), AMBER, bevel=0)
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
# The wall cabinet starter_0 stands in for the plant's motor control center (mcc.py): the chilled water pump's,
# the condenser water pump's and the tower fan's buckets, the tower fan's open.
for nm in ("starter_door_0_0", "starter_handle_0_0"):
    o = bpy.data.objects.get(nm)
    if o: o.hide_render = True; o.hide_viewport = True
# The wall cabinet is one solid box; the mcc view hides it and this bay's own shell stands in: the left side, the
# divider, the top and bottom, and the right bay's closed front.
SHELL = L.mat_painted("LAB_mcc_shell", (0.8, 0.8, 0.77), rough=0.45, dust=0.25)
box("mcc_side_l", (4.2, -6.95, 0.1), (4.24, -6.25, 2.4), SHELL)
box("mcc_divider", (4.98, -6.95, 0.1), (5.02, -6.25, 2.4), SHELL)
box("mcc_top", (4.2, -6.95, 2.36), (5.8, -6.25, 2.4), SHELL)
box("mcc_bottom", (4.2, -6.95, 0.1), (5.02, -6.25, 0.16), SHELL)
box("mcc_right_front", (5.02, -6.3, 0.1), (5.8, -6.25, 2.4), SHELL)
box("mcc_right_side", (5.76, -6.95, 0.1), (5.8, -6.25, 2.4), SHELL)
import mcc  # noqa: E402
mcc.build(LAB, mark)

# ------------------------------------------------------------------ the controller's screen, the plant overview
r = bounds("chA_ucp_scr")
if r: mark("display", (r[0].x, r[1].y - 0.005, r[0].z))

missing = []
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import points_spec as P
for pid, view, *_ in P.POINTS:
    if view != "tower" and not bpy.data.objects.get(f"CP_{pid}"): missing.append(pid)
print("POINTS MISSING", missing)
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
