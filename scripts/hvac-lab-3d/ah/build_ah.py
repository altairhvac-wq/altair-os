"""
HVAC Lab air handler: the owner-approved mechanical room (mechanical_v2, DAY preset: ENV_mechanical_v2_day.blend) opened
untouched, the Gold air handler (air_handling_unit@gold_v1, its preheat coil fitted) placed along the room's right side
with its service side facing into the room, and what the lab needs (SCENE_PLAN.md): its ducts and its chilled and hot
water piping to the room's mains, the hot water valve and actuator, a fused disconnect, the drive's keypad and opened
terminals, the control panel (24 V transformer, controller and its terminals), the actuators' junction boxes, the
freezestat's terminals, the fan-proving switch, the duct smoke detector, the static transducer, the temperature
sensors, test ports, and three access doors open. Every test point is a CP_<id> empty (points_spec.py).

Run:  blender -b D:/Altair-Work/backgrounds/ENV_mechanical_v2_day.blend --python build_ah.py -- <out.blend>
"""
import bpy, sys, math
from mathutils import Vector, Matrix

LIB = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\environments\rooms\_lib"
sys.path.insert(0, LIB)
import roomlib as L
import goldkit as G
import plantkit as PK

out = sys.argv[-1]
LAB = L.coll("LAB_AH")
M = PK.materials()

INK = L.mat_plastic("LAB_ink", (0.93, 0.93, 0.9), rough=0.5, dust=0.0)
DARK = L.mat_plastic("LAB_ink_dark", (0.04, 0.04, 0.045), rough=0.5, dust=0.0)
BLOCK = L.mat_plastic("LAB_block_black", (0.05, 0.05, 0.055), rough=0.45, dust=0.05)
GREY = L.mat_plastic("LAB_module_grey", (0.62, 0.63, 0.64), rough=0.45, dust=0.05)
TIN = L.mat_painted("LAB_tin", (0.74, 0.74, 0.72), rough=0.3, metal=1.0, dust=0.05)
BACKPLATE = L.mat_painted("LAB_backplate", (0.88, 0.88, 0.85), rough=0.5, dust=0.12)
ENCL = L.mat_painted("LAB_enclosure_grey", (0.58, 0.59, 0.6), rough=0.4, chips=0.15, dust=0.25)
LCD = L.mat_emit("LAB_lcd", 6500, 1.2, color=(0.35, 0.55, 0.75))
LCD_GREEN = L.mat_emit("LAB_lcd_green", 6500, 0.9, color=(0.45, 0.75, 0.45))
RED_LED = L.mat_emit("LAB_led_red", 6500, 3.0, color=(1.0, 0.08, 0.04))
GREEN_LED = L.mat_emit("LAB_led_green", 6500, 2.0, color=(0.1, 1.0, 0.2))
SMOKE = L.mat_plastic("LAB_detector_ivory", (0.80, 0.78, 0.72), rough=0.45, dust=0.3)
TUBE = L.mat_plastic("LAB_tube_clear", (0.85, 0.85, 0.82), rough=0.2, dust=0.1, translucent=0.5)
FUSE = L.mat_plastic("LAB_fuse_body", (0.55, 0.12, 0.08), rough=0.5, dust=0.1)
GALV = M["galv"]
SEAM = L.mat_galvanized("LAB_duct_seam", tone=(0.5, 0.52, 0.54), rough=0.45, spangle=1.5, dust=0.3)
WIRE = {c: L.mat_plastic(f"LAB_wire_{c}", rgb, rough=0.45, dust=0.05) for c, rgb in {
    "black": (0.02, 0.02, 0.02), "red": (0.55, 0.04, 0.03), "blue": (0.04, 0.12, 0.45), "white": (0.82, 0.82, 0.78),
    "green": (0.05, 0.35, 0.08), "yellow": (0.75, 0.6, 0.05), "orange": (0.8, 0.35, 0.05), "grey": (0.35, 0.36, 0.37)}.items()}
SIDE = (math.radians(90), 0, math.radians(-90))   # text read from -x


def P(o):
    return o


def box(name, p0, p1, m, bevel=0.001):
    return L.box(f"LAB_{name}", p0, p1, m, bevel=bevel, c=LAB)


def cyl(name, a, b, r, m, verts=24):
    return L.cyl(f"LAB_{name}", a, b, r, m, verts=verts, c=LAB)


def wire(name, pts, r=0.003, colour="black"):
    return L.pipe(f"LAB_{name}", [Vector(p) for p in pts], r, WIRE[colour], c=LAB, verts=8)


def text(name, body, loc, size, m=DARK, rot=SIDE, align="CENTER"):
    cu = bpy.data.curves.new(f"LAB_{name}", "FONT"); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(cu.name, cu); o.location = loc; o.rotation_euler = rot; LAB.objects.link(o); cu.materials.append(m)
    return o


def mark(pid, p):
    e = bpy.data.objects.new(f"CP_{pid}", None); e.location = Vector(p); LAB.objects.link(e)


def screwx(name, p, r=0.004, m=TIN, depth=0.004):
    """A screw head facing -x at p, its slot across."""
    cyl(name, p, (p[0] - depth, p[1], p[2]), r, m, verts=16)
    box(f"{name}_slot", (p[0] - depth - 0.0006, p[1] - r * 0.8, p[2] - r * 0.12), (p[0] - depth, p[1] + r * 0.8, p[2] + r * 0.12), DARK, bevel=0)


def strip(prefix, xf, y0, z, items, pitch=0.022, label_size=0.0065, colour="white", lead_dz=-0.05, screw_r=0.0042):
    """A row of terminal blocks on a face at x = xf (facing -x), left to right as seen from -x (toward -y): each item
    (point id, label, node) gets a block, a screw, a label above, a field wire leaving downward, and a CP_ mark."""
    n = len(items)
    box(f"{prefix}_rail", (xf + 0.004, y0 + pitch * 0.6, z - 0.018), (xf + 0.012, y0 - pitch * (n - 0.4), z + 0.018), TIN, bevel=0)
    for k, (pid, lbl) in enumerate(items):
        y = y0 - k * pitch
        box(f"{prefix}_blk_{pid}", (xf - 0.012, y - pitch * 0.46, z - 0.022), (xf + 0.004, y + pitch * 0.46, z + 0.022), GREY if lbl in ("X2", "AC", "DCOM", "AGND") else BLOCK, bevel=0.0008)
        screwx(f"{prefix}_scr_{pid}", (xf - 0.012, y, z + 0.006), r=screw_r)
        text(f"{prefix}_lbl_{pid}", lbl, (xf - 0.0122, y, z - 0.012), label_size, INK)
        wire(f"{prefix}_w_{pid}", [(xf - 0.008, y, z - 0.02), (xf - 0.01, y, z - 0.03), (xf - 0.006, y, z + lead_dz)], 0.0018, colour)
        mark(pid, (xf - 0.017, y, z + 0.006))


# ------------------------------------------------------------------ 1. the room: clear the subject pad and what the unit displaces
for o in bpy.data.objects:
    n = o.name
    hide = n in ("pad", "bollard", "bollard_cap", "bollard_scuff", "floor_drain", "floor_drain_grate") or n.startswith(("pallet_", "pcarton"))
    if n.startswith("gas_") and o.type == "MESH":
        w = [o.matrix_world @ Vector(c) for c in o.bound_box]
        if max(p.y for p in w) < 2.65:            # the gas branch that dropped onto the furnace riser
            hide = True
    if hide:
        o.hide_render = True; o.hide_viewport = True

# ------------------------------------------------------------------ 2. the air handler
T = Vector((2.4, -4.4, 0.1))
ahu = G.place("air_handling_unit@gold_v1", "AHU", loc=tuple(T), yaw_deg=90.0, coll=LAB)


def A(xa, ya, za):
    """asset frame -> room (yaw 90: asset +y faces room -x, the service side)"""
    return Vector((T.x - ya, T.y + xa, T.z + za))


# its housekeeping pad
box("ahu_pad", (1.25, -4.62, 0.0), (3.55, 1.42, 0.1), M["pad"], bevel=0.01)
XF = 1.384   # the service-side skin (asset y +1.016)

# Every door remembers its hinge and how far it opens, for the 3D view (export_glb.py exports it closed, and the
# player opens it). The pictures show the coil and fan doors open and the filter door lifted off.
for sec in ("mixing_box", "filter_section", "cooling_coil_section", "fan_section"):
    d = bpy.data.objects.get(f"AHU__AH_access_door_{sec}")
    if not d:
        print("MISSING door", sec); continue
    w = [d.matrix_world @ Vector(c) for c in d.bound_box]
    hinge = Vector((min(p.x for p in w), max(p.y for p in w), 0))
    d["door"] = sec; d["hinge"] = [hinge.x, hinge.y]; d["open_deg"] = -100.0; d["is_open"] = 0
    if sec in ("cooling_coil_section", "fan_section"):
        R = Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(-100), 4, "Z") @ Matrix.Translation(-hinge)
        d.matrix_world = R @ d.matrix_world
        d["is_open"] = 1
    if sec == "filter_section":   # lifted off for the filter change, in the pictures
        d.hide_render = True; d.hide_viewport = True

# ------------------------------------------------------------------ 3. ducts
def duct(name, p0, p1, axis, joint=1.0):
    L.rect_duct(f"LAB_{name}", p0, p1, GALV, SEAM, c=LAB, axis=axis, joint_every=joint)


duct("supply_riser", (1.775, 0.375, 1.69), (3.025, 1.075, 4.2), 2)
duct("return_riser", (1.675, -4.275, 1.69), (3.125, -3.625, 4.2), 2)
duct("oa_riser", (1.6, -3.43, 1.69), (3.3, -2.65, 2.65), 2)
duct("oa_run", (3.3, -3.43, 1.95), (5.99, -2.65, 2.65), 0)
duct("relief_box", (1.6, -4.86, 0.35), (3.3, -4.5, 2.65), 2)
duct("relief_run", (3.3, -4.86, 1.95), (5.99, -4.5, 2.65), 0)
# wall louvers' blades seen in the duct ends (outdoor air and relief)
for nm, y0, y1 in (("oa", -3.43, -2.65), ("rl", -4.86, -4.5)):
    for k in range(6):
        z = 2.0 + k * 0.11
        box(f"louver_{nm}_{k}", (5.96, y0 + 0.02, z), (5.99, y1 - 0.02, z + 0.012), M["steel_dark"], bevel=0)
# flexible duct connectors at the collars (canvas bands)
CANVAS = L.mat_plastic("LAB_flex_canvas", (0.16, 0.16, 0.17), rough=0.8, dust=0.3)
for nm, (x0, y0, x1, y1) in {"sup": (1.765, 0.365, 3.035, 1.085), "ret": (1.665, -4.285, 3.135, -3.615), "oa": (1.59, -3.44, 3.31, -2.64)}.items():
    box(f"flex_{nm}", (x0, y0, 1.69), (x1, y1, 1.79), CANVAS, bevel=0.004)
# hangers at the horizontal runs
for x in (4.2, 5.4):
    for nm, y0, y1 in (("oa", -3.45, -2.63), ("rl", -4.88, -4.48)):
        L.duct_hanger(f"LAB_hang_{nm}_{x}", x, y0, y1, 2.65, 3.75, M["strut"], c=LAB)

# ------------------------------------------------------------------ 4. water: chilled water to the main across the room, hot water to the main overhead
def jpipe(name, pts, r, band):
    PK.banded_pipe(P, M, name, [tuple(p) for p in pts], r, M["jacket"], band, LAB, every=1.6)


cs = ahu["ports"]["chw_supply_inlet"]["loc"]
cr = ahu["ports"]["chw_return_outlet"]["loc"]
jpipe("LAB_chws_run", [cs, (0.45, cs.y, cs.z), (0.45, -0.38, cs.z), (0.45, -0.38, 2.95), (0.45, 1.55, 2.95), (0.45, 1.55, 3.3)], 0.055, M["band_blue"])
jpipe("LAB_chwr_run", [cr, (0.47, cr.y, cr.z), (0.47, cr.y, 0.22), (0.47, -0.2, 0.22), (0.47, -0.2, 3.1), (0.32, -0.2, 3.1), (0.32, 1.95, 3.1), (0.32, 1.95, 3.3)], 0.055, M["band_blue"])
hs = ahu["ports"]["hw_supply_inlet"]["loc"]
hr = ahu["ports"]["hw_return_outlet"]["loc"]
jpipe("LAB_hws_run", [hs, (0.95, hs.y, hs.z), (0.95, -1.85, hs.z), (0.95, -1.85, 3.0), (0.95, -2.1, 3.0), (0.95, -2.1, 3.4)], 0.04, M["band_red"])
jpipe("LAB_hwr_run", [(0.86, hr.y, hr.z), (0.78, hr.y, hr.z), (0.78, -1.98, hr.z), (0.78, -1.98, 3.15), (0.78, -2.4, 3.15), (0.78, -2.4, 3.4)], 0.04, M["band_red"])
# the hot water valve and actuator: copies of the gold chilled water valve, on the hot water return stub
dv = A(2.675, 1.46, 1.3) - A(3.135, 1.30, 0.98)
for part in ("AH_control_valve_body", "AH_valve_seat_ring", "AH_valve_plug_stem", "AH_valve_actuator"):
    src = bpy.data.objects.get(f"AHU__{part}")
    if not src:
        print("MISSING", part); continue
    c = src.copy(); c.parent = None; c.matrix_world = Matrix.Translation(dv) @ src.matrix_world; c.name = f"LAB_hw_{part}"; LAB.objects.link(c)
cyl("hw_valve_nipple", (1.03, hr.y, hr.z), (0.86, hr.y, hr.z), 0.03, M["iron"])
# test ports (P/T plugs) on each pipe beside the unit
for pid, p in (("probeChwIn", (0.45, -0.62, cs.z)), ("probeChwOut", (0.47, -0.85, 0.22))):
    cyl(f"pt_{pid}", (p[0], p[1], p[2] + 0.05), (p[0], p[1], p[2] + 0.085), 0.009, M["brass"])
    cyl(f"pt_{pid}_cap", (p[0], p[1], p[2] + 0.085), (p[0], p[1], p[2] + 0.095), 0.011, M["plastic_black"])
    mark(pid, (p[0], p[1], p[2] + 0.1))
for pid, p in (("probeHwIn", (0.95, -1.85, 0.95)), ("probeHwOut", (0.78, -1.98, 1.75))):
    cyl(f"pt_{pid}", (p[0] - 0.05, p[1], p[2]), (p[0] - 0.085, p[1], p[2]), 0.009, M["brass"])
    cyl(f"pt_{pid}_cap", (p[0] - 0.085, p[1], p[2]), (p[0] - 0.095, p[1], p[2]), 0.011, M["plastic_black"])
    mark(pid, (p[0] - 0.1, p[1], p[2]))

# ------------------------------------------------------------------ 5. power: the fused disconnect and the drive
# The disconnect on a strut stand at the fan end, facing -x: an open enclosure, its door swung open on its +y hinge.
DX0, DX1, DY0, DY1, DZ0, DZ1 = 1.02, 1.22, 1.42, 1.78, 0.95, 1.55
BK = DX1 - 0.012          # the back plate's face; the parts stand on it, facing -x


def enclosure(prefix, x0, x1, y0, y1, z0, z1, wall=0.012):
    box(f"{prefix}_back", (x1 - wall, y0, z0), (x1, y1, z1), ENCL, bevel=0.003)
    box(f"{prefix}_plate", (x1 - wall - 0.002, y0 + 0.02, z0 + 0.02), (x1 - wall, y1 - 0.02, z1 - 0.02), BACKPLATE, bevel=0)
    box(f"{prefix}_top", (x0, y0, z1 - wall), (x1, y1, z1), ENCL, bevel=0.003)
    box(f"{prefix}_bot", (x0, y0, z0), (x1, y1, z0 + wall), ENCL, bevel=0.003)
    box(f"{prefix}_side_a", (x0, y0, z0), (x1, y0 + wall, z1), ENCL, bevel=0.003)
    box(f"{prefix}_side_b", (x0, y1 - wall, z0), (x1, y1, z1), ENCL, bevel=0.003)
    d = box(f"{prefix}_door", (x0 - 0.014, y0, z0), (x0, y1, z1), ENCL, bevel=0.004)
    h = Vector((x0, y1, 0))
    d.matrix_world = Matrix.Translation(h) @ Matrix.Rotation(math.radians(-105), 4, "Z") @ Matrix.Translation(-h) @ d.matrix_world
    d["door"] = prefix; d["hinge"] = [h.x, h.y]; d["open_deg"] = -105.0; d["is_open"] = 1
    return x1 - wall - 0.002


for k, y in enumerate((DY0 + 0.04, DY1 - 0.04)):
    box(f"disc_post_{k}", (DX1, y - 0.02, 0.1), (DX1 + 0.04, y + 0.02, 1.7), M["strut"], bevel=0)
BK = enclosure("disc", DX0, DX1, DY0, DY1, DZ0, DZ1)
box("disc_handle", (DX0 + 0.06, DY0 - 0.03, DZ0 + 0.3), (DX0 + 0.12, DY0, DZ0 + 0.42), M["valve_red"], bevel=0.004)
cyl("disc_conduit_top", ((DX0 + DX1) / 2, (DY0 + DY1) / 2, DZ1), ((DX0 + DX1) / 2, (DY0 + DY1) / 2, 3.75), 0.026, GALV)
for k, (yl, lbl) in enumerate(zip((DY1 - 0.08, (DY0 + DY1) / 2, DY0 + 0.08), ("L1", "L2", "L3"))):
    # line lugs at the top (ML), the fuse in its clips, the load lug below it (DL)
    box(f"ml_lug_{k}", (BK - 0.03, yl - 0.016, DZ1 - 0.12), (BK, yl + 0.016, DZ1 - 0.085), TIN)
    screwx(f"ml_scr_{k}", (BK - 0.03, yl, DZ1 - 0.1025), r=0.0055)
    text(f"ml_lbl_{k}", lbl, (BK - 0.0005, yl, DZ1 - 0.065), 0.012)
    mark(f"ml{k + 1}", (BK - 0.038, yl, DZ1 - 0.1025))
    wire(f"ml_cable_{k}", [(BK - 0.015, yl, DZ1 - 0.085), (BK - 0.015, yl, DZ1 - 0.03), ((DX0 + DX1) / 2, (DY0 + DY1) / 2 + (k - 1) * 0.012, DZ1 + 0.01)], 0.006)
    cyl(f"fuse_{k}", (BK - 0.022, yl, DZ1 - 0.15), (BK - 0.022, yl, DZ1 - 0.29), 0.014, FUSE)
    cyl(f"fuse_cap_{k}a", (BK - 0.022, yl, DZ1 - 0.145), (BK - 0.022, yl, DZ1 - 0.16), 0.0155, TIN)
    cyl(f"fuse_cap_{k}b", (BK - 0.022, yl, DZ1 - 0.28), (BK - 0.022, yl, DZ1 - 0.295), 0.0155, TIN)
    box(f"dl_lug_{k}", (BK - 0.03, yl - 0.016, DZ1 - 0.36), (BK, yl + 0.016, DZ1 - 0.325), TIN)
    screwx(f"dl_scr_{k}", (BK - 0.03, yl, DZ1 - 0.3425), r=0.0055)
    text(f"dl_lbl_{k}", f"T{k + 1}", (BK - 0.0005, yl, DZ1 - 0.38), 0.011)
    mark(f"dl{k + 1}", (BK - 0.038, yl, DZ1 - 0.3425))
    wire(f"dl_cable_{k}", [(BK - 0.015, yl, DZ1 - 0.36), (BK - 0.015, yl, DZ0 + 0.03), ((DX0 + DX1) / 2, DY0 + 0.1 + k * 0.012, DZ0 - 0.01)], 0.005)
mark("lkFuses", (BK - 0.045, (DY0 + DY1) / 2, DZ1 - 0.22))
# its ground bar, bottom, with the green bonding leads
box("gnd_bar", (BK - 0.008, DY0 + 0.04, DZ0 + 0.05), (BK, DY0 + 0.14, DZ0 + 0.065), TIN, bevel=0)
screwx("gnd_scr", (BK - 0.008, DY0 + 0.09, DZ0 + 0.0575), r=0.0045)
text("gnd_lbl", "GND", (BK - 0.0005, DY0 + 0.09, DZ0 + 0.08), 0.009)
wire("gnd_lead", [(BK - 0.004, DY0 + 0.06, DZ0 + 0.05), (BK - 0.004, DY0 + 0.06, DZ0 + 0.02), ((DX0 + DX1) / 2, DY0 + 0.1, DZ0 - 0.01)], 0.003, "green")
mark("ground", (BK - 0.016, DY0 + 0.09, DZ0 + 0.0575))
# the drive's feed: a flexible conduit from the disconnect's bottom to the drive's power entry
L.ribbed_tube("LAB_drive_feed", [Vector(p) for p in ((DX0 + 0.1, DY0 + 0.12, DZ0), (DX0 + 0.1, DY0 + 0.12, 0.5), (1.26, 1.1, 0.42), (1.264, 0.85, 0.5))], 0.018, M["steel_dark"], c=LAB)

# The drive (the gold unit-mounted VFD, face at x 1.079): a keypad up top, its lower cover off to show the terminals.
VX = 1.079
VY0, VY1 = 0.75, 1.185
vc = (VY0 + VY1) / 2
box("kp_bezel", (VX - 0.012, vc - 0.065, 1.13), (VX, vc + 0.065, 1.29), M["plastic_black"], bevel=0.004)
box("kp_lcd", (VX - 0.0125, vc - 0.05, 1.215), (VX - 0.012, vc + 0.05, 1.275), LCD_GREEN, bevel=0)
for i in range(3):
    for j in range(2):
        box(f"kp_key_{i}_{j}", (VX - 0.016, vc - 0.045 + i * 0.045 - 0.014, 1.15 + j * 0.03), (VX - 0.012, vc - 0.045 + i * 0.045 + 0.014, 1.17 + j * 0.03), GREY, bevel=0.002)
mark("keypad", (VX - 0.014, vc, 1.245))
mark("lkDriveMode", (VX - 0.016, vc + 0.03, 1.2))
# the opening where the lower cover came off
box("vfd_well", (VX - 0.004, VY0 + 0.02, 0.68), (VX, VY1 - 0.02, 1.08), BLOCK, bevel=0)
# Its front cover, over the terminals. The pictures show it off; in the 3D view it starts on and lifts off with a tap
# (export_glb.py exports it as a cover: it slides out and is set down on the floor beside the drive).
cover = box("vfd_cover", (VX - 0.062, VY0 + 0.006, 0.665), (VX - 0.002, VY1 - 0.006, 1.095), M["plastic_black"], bevel=0.006)
for k, y in enumerate((VY0 + 0.03, VY1 - 0.03)):
    for j, z in enumerate((0.69, 1.07)):
        screwx(f"vfd_cover_screw_{k}{j}", (VX - 0.062, y, z), r=0.004)
box("vfd_cover_vent", (VX - 0.0625, VY0 + 0.06, 0.7), (VX - 0.062, VY1 - 0.06, 0.74), M["steel_dark"], bevel=0)
text("vfd_cover_lbl", "DANGER  480 V  REMOVE COVER ONLY WITH POWER OFF", (VX - 0.0625, vc, 1.05), 0.0075, INK)
lift = [cover] + [o for o in LAB.objects if o.name.startswith(("LAB_vfd_cover_screw_", "LAB_vfd_cover_vent", "LAB_vfd_cover_lbl"))]
for o in lift:
    o["door"] = "vfd_cover" if o is cover else f"vfd_cover_part_{o.name}"
    o["kind"] = "cover"; o["group"] = "vfd_cover"; o["hinge"] = [0.0, 0.0]; o["open_deg"] = 0.0; o["is_open"] = 0
    # Where it is set down: on the floor in front of the fan section, leaning back against the casing.
    o["drop"] = [1.29, 0.42, 0.23]
    o.hide_render = True
# the power terminals: L1 L2 L3 (from the disconnect) and T1 T2 T3 (to the motor)
for k, lbl in enumerate(("L1", "L2", "L3", "T1", "T2", "T3")):
    y = VY1 - 0.06 - k * 0.058
    box(f"vfd_pt_{k}", (VX - 0.032, y - 0.024, 0.71), (VX - 0.006, y + 0.024, 0.77), GREY, bevel=0.002)
    screwx(f"vfd_ps_{k}", (VX - 0.032, y, 0.75), r=0.0065)
    text(f"vfd_pl_{k}", lbl, (VX - 0.0325, y, 0.725), 0.011, DARK)
    mark(("dlv%d" % (k + 1)) if k < 3 else ("t%d" % (k - 2)), (VX - 0.04, y, 0.75))
    wire(f"vfd_pw_{k}", [(VX - 0.016, y, 0.71), (VX - 0.016, y, 0.69), (VX - 0.016, vc, 0.66)], 0.005, "black")
mark("ampMotor", (VX - 0.024, VY1 - 0.06 - 3 * 0.058, 0.695))
# the control terminals, ABB's numbering: 2 AI1, 3 AGND, 10 +24V, 11 DCOM, 13 DI1, 16 DI4, 25 26 RO3
CT = [("ai1", "2"), ("agnd", "3"), ("d24", "10"), ("dcom", "11"), ("di1", "13"), ("di4", "16"), ("r25", "25"), ("r26", "26")]
for k, (pid, lbl) in enumerate(CT):
    y = VY1 - 0.045 - k * 0.0465
    box(f"vfd_ct_{pid}", (VX - 0.03, y - 0.02, 0.93), (VX - 0.006, y + 0.02, 0.975), M["plastic_white"], bevel=0.001)
    screwx(f"vfd_cs_{pid}", (VX - 0.03, y, 0.96), r=0.0042)
    text(f"vfd_cl_{pid}", lbl, (VX - 0.0305, y, 0.94), 0.0085, DARK)
    mark(pid, (VX - 0.038, y, 0.96))
    wire(f"vfd_cw_{pid}", [(VX - 0.016, y, 0.93), (VX - 0.016, y, 0.9), (VX - 0.016, VY0 + 0.05, 0.86)], 0.0018, "white" if pid in ("ai1", "agnd") else "orange")
text("vfd_ct_title", "CONTROL", (VX - 0.0305, vc, 1.0), 0.009, INK)
text("vfd_pt_title", "POWER", (VX - 0.0305, vc, 0.79), 0.009, INK)
# the speed signal cable from the control panel arrives here, past the drive's door hinge
L.ribbed_tube("LAB_speed_cable", [Vector(p) for p in ((VX + 0.02, VY0 + 0.05, 0.86), (VX - 0.02, VY0 - 0.02, 0.7), (1.34, VY0 - 0.3, 0.24), (1.34, -3.7, 0.24), (1.3, -3.9, 0.33))], 0.007, WIRE["grey"], c=LAB)
mark("lkSpeedCable", (VX - 0.03, VY0 - 0.01, 0.72))

# ------------------------------------------------------------------ 6. the control panel on the exhaust box, door open
PX0, PX1, PY0, PY1, PZ0, PZ1 = 1.19, 1.384, -4.33, -3.75, 0.33, 0.97
cx = enclosure("cp", PX0, PX1, PY0, PY1, PZ0, PZ1)
# the 24 V transformer, lower left (as seen from -x: +y side), its terminal board on top, its breaker's button
tx0, tx1 = PY1 - 0.04, PY1 - 0.17
box("cpt_core", (cx - 0.085, tx1, PZ0 + 0.05), (cx, tx0, PZ0 + 0.16), M["steel_dark"], bevel=0.003)
box("cpt_board", (cx - 0.097, tx1 + 0.005, PZ0 + 0.125), (cx - 0.085, tx0 - 0.005, PZ0 + 0.16), BLOCK, bevel=0.001)
for k, (pid, lbl) in enumerate((("h1", "H1"), ("h2", "H2"), ("x1", "X1"), ("x2", "X2"))):
    y = tx0 - 0.018 - k * 0.031
    screwx(f"cpt_scr_{pid}", (cx - 0.097, y, PZ0 + 0.147), r=0.0045)
    text(f"cpt_lbl_{pid}", lbl, (cx - 0.0973, y, PZ0 + 0.132), 0.0062, INK)
    mark(pid, (cx - 0.103, y, PZ0 + 0.147))
text("cpt_title", "480 / 24 V  75 VA", (cx - 0.0855, (tx0 + tx1) / 2, PZ0 + 0.085), 0.0085, INK)
cyl("cpt_breaker", (cx - 0.085, tx1 + 0.018, PZ0 + 0.065), (cx - 0.097, tx1 + 0.018, PZ0 + 0.065), 0.007, M["plastic_black"])
mark("lkTransformer", (cx - 0.1, tx1 + 0.018, PZ0 + 0.065))
for k, pid in enumerate(("h1", "h2")):
    wire(f"cpt_feed_{k}", [(cx - 0.093, tx0 - 0.018 - k * 0.031, PZ0 + 0.16), (cx - 0.093, tx0 - 0.018 - k * 0.031, PZ0 + 0.2), (cx - 0.02, PY1 - 0.012 - k * 0.006, PZ0 + 0.22), (cx - 0.02, PY1 - 0.012 - k * 0.006, PZ1 - 0.02)], 0.002, "black")
# the controller, upper half: a grey module with its screen and LEDs
mx0, mx1 = PY1 - 0.04, PY0 + 0.04
box("ctl_body", (cx - 0.035, mx1, PZ1 - 0.2), (cx, mx0, PZ1 - 0.04), GREY, bevel=0.003)
box("ctl_lcd", (cx - 0.0355, (mx0 + mx1) / 2 - 0.05, PZ1 - 0.11), (cx - 0.035, (mx0 + mx1) / 2 + 0.05, PZ1 - 0.06), LCD, bevel=0)
for k in range(4):
    cyl(f"ctl_btn_{k}", (cx - 0.035, (mx0 + mx1) / 2 - 0.045 + k * 0.03, PZ1 - 0.135), (cx - 0.039, (mx0 + mx1) / 2 - 0.045 + k * 0.03, PZ1 - 0.135), 0.006, M["plastic_black"])
cyl("ctl_led_run", (cx - 0.035, mx0 - 0.02, PZ1 - 0.07), (cx - 0.037, mx0 - 0.02, PZ1 - 0.07), 0.003, GREEN_LED)
text("ctl_title", "AHU-1 CONTROLLER", (cx - 0.0355, (mx0 + mx1) / 2, PZ1 - 0.05), 0.008, DARK)
mark("display", (cx - 0.037, (mx0 + mx1) / 2, PZ1 - 0.085))
# its field terminals in two rows under it (outputs and 24 V inputs, then the analog side)
ROW1 = [("boc", "BO1 C"), ("bon", "BO1 NO"), ("bi1", "BI1"), ("bi3", "BI3"), ("bi4", "BI4"), ("x2c", "X2"), ("ao1", "AO1"), ("ao2", "AO2"), ("ao3", "AO3"), ("ao4", "AO4")]
ROW2 = [("fb2", "AI2"), ("fb3", "AI3"), ("fb4", "AI4"), ("sp", "AI5"), ("sa", "AI6"), ("ma", "AI7"), ("oa", "AI8"), ("ac", "AC")]
strip("ctl_r1", cx - 0.002, mx0 - 0.012, PZ1 - 0.245, ROW1, pitch=0.051, label_size=0.0072, colour="red")
strip("ctl_r2", cx - 0.002, mx0 - 0.012, PZ1 - 0.34, ROW2, pitch=0.051, label_size=0.0072, colour="white")
text("ctl_r1_title", "OUTPUTS / 24 VAC INPUTS", (cx - 0.0125, (mx0 + mx1) / 2, PZ1 - 0.215), 0.0068, DARK)
text("ctl_r2_title", "ANALOG INPUTS (2-10 V, 10K)", (cx - 0.0125, (mx0 + mx1) / 2, PZ1 - 0.31), 0.0068, DARK)
# a wireway along the bottom, the field cables leaving through the floor of the panel
box("cp_wireway", (cx - 0.04, PY0 + 0.03, PZ0 + 0.03), (cx, tx1 - 0.02, PZ0 + 0.07), GREY, bevel=0.002)

# ------------------------------------------------------------------ 7. the field devices
# The outdoor air damper's actuator (gold, on the mixing box): a junction box under it, Belimo's wire numbers.
act = Vector((1.238, -3.495, 0.95))


def terms(prefix, xface, yc, zc, items, pitch=0.026, size=0.0068, cable_to=None):
    """A field device's own terminals on its face at x = xface (facing -x), left to right as seen from -x: each item
    (point id, label, wire colour) gets a block, a screw, a label, a CP_ mark, and its own coloured lead down to where
    the cable leaves (owner 2026-12-22: one wire out of a sensor isn't how it's wired, and you can't test it)."""
    n = len(items)
    y0 = yc + pitch * (n - 1) / 2
    box(f"{prefix}_tb", (xface - 0.006, y0 - pitch * (n - 0.45), zc - 0.016), (xface, y0 + pitch * 0.55, zc + 0.016), BLOCK, bevel=0.0006)
    out = cable_to or (xface - 0.004, yc, zc - 0.06)
    for k, (pid, lbl, colour) in enumerate(items):
        y = y0 - k * pitch
        screwx(f"{prefix}_s_{pid}", (xface - 0.006, y, zc + 0.004), r=0.0042)
        text(f"{prefix}_l_{pid}", lbl, (xface - 0.0062, y, zc - 0.009), size, INK)
        wire(f"{prefix}_w_{pid}", [(xface - 0.003, y, zc - 0.012), (xface - 0.004, y, zc - 0.03), (out[0], out[1] + (k - (n - 1) / 2) * 0.004, out[2])], 0.0016, colour)
        mark(pid, (xface - 0.012, y, zc + 0.004))


def jbox4(prefix, xface, yc, zc, pts, title):
    box(f"{prefix}_jb", (xface, yc - 0.085, zc - 0.06), (xface + 0.05, yc + 0.085, zc + 0.06), M["plastic_white"], bevel=0.004)
    for k, (pid, lbl) in enumerate(pts):
        y = yc + 0.057 - k * 0.038
        box(f"{prefix}_t_{pid}", (xface - 0.01, y - 0.016, zc - 0.03), (xface, y + 0.016, zc + 0.016), BLOCK, bevel=0.0006)
        screwx(f"{prefix}_s_{pid}", (xface - 0.01, y, zc + 0.002), r=0.0055)
        text(f"{prefix}_l_{pid}", lbl, (xface - 0.0102, y, zc - 0.018), 0.009, INK)
        mark(pid, (xface - 0.016, y, zc + 0.002))
        # The actuator's cable comes in at the bottom; its conductors (Belimo: 1 black, 2 red, 3 white, 5 orange) land here.
        colour = {"1": "black", "2": "red", "3": "white", "5": "orange"}.get(lbl, "grey")
        wire(f"{prefix}_c_{pid}", [(xface - 0.006, y, zc - 0.03), (xface - 0.008, y, zc - 0.05), (xface + 0.01, yc, zc - 0.075)], 0.0018, colour)
    text(f"{prefix}_title", title, (xface - 0.0005, yc, zc + 0.045), 0.0085, DARK)
    cyl(f"{prefix}_gland", (xface + 0.012, yc, zc - 0.06), (xface + 0.012, yc, zc - 0.075), 0.007, BLOCK)


jbox4("da", 1.334, -3.495, 0.84, [("da1", "1"), ("da2", "2"), ("da3", "3"), ("da5", "5")], "OA DAMPER")
wire("da_cable", [(1.3, -3.495, 1.04), (1.3, -3.495, 0.9)], 0.004, "grey")
mark("lkDamperActuator", (1.23, -3.495, 1.1))
mark("lkLinkage", (1.33, -3.4, 1.4))
# the chilled water valve's actuator (gold) and the hot water one (the copy): their junction boxes on the casing
jbox4("cv", 1.334, -1.08, 1.34, [("cv1", "1"), ("cv2", "2"), ("cv3", "3"), ("cv5", "5")], "CHW VALVE")
wire("cv_cable", [(1.2, -1.2, 1.38), (1.3, -1.13, 1.36)], 0.004, "grey")
hv = A(2.675, 1.46, 1.3)
jbox4("hv", 1.334, -1.5, 1.15, [("hv1", "1"), ("hv2", "2"), ("hv3", "3"), ("hv5", "5")], "HW VALVE")
wire("hv_cable", [(hv.x + 0.06, hv.y + 0.08, hv.z + 0.3), (1.25, -1.6, hv.z + 0.1), (1.3, -1.52, 1.22)], 0.004, "grey")
mark("lkChwActuator", (1.06, -1.24, 1.42))
mark("lkChwValve", (1.05, -1.265, 1.12))
mark("lkHwActuator", (hv.x - 0.04, hv.y, hv.z + 0.4))
mark("lkHwValve", (hv.x - 0.05, hv.y, hv.z + 0.02))
mark("lkStrainer", (1.06, -0.98, 0.45))
mark("lkChwSupply", (0.45, -0.38, 1.9))
# the freezestat's head (gold low limit): its terminal cover off, FZ1 FZ2, the manual reset button
fz = Vector((1.384, -1.5, 0.75))
box("fz_head", (fz.x - 0.035, fz.y - 0.045, fz.z - 0.06), (fz.x, fz.y + 0.045, fz.z + 0.06), M["panel"], bevel=0.003)
for k, (pid, lbl) in enumerate((("fz1", "C"), ("fz2", "NC"))):
    y = fz.y + 0.018 - k * 0.036
    screwx(f"fz_s_{pid}", (fz.x - 0.035, y, fz.z - 0.02), r=0.0042)
    text(f"fz_l_{pid}", lbl, (fz.x - 0.0352, y, fz.z - 0.042), 0.0068, INK)
    mark(pid, (fz.x - 0.041, y, fz.z - 0.02))
cyl("fz_reset", (fz.x - 0.035, fz.y, fz.z + 0.03), (fz.x - 0.047, fz.y, fz.z + 0.03), 0.008, M["valve_red"])
text("fz_title", "LOW LIMIT 38F", (fz.x - 0.0352, fz.y, fz.z + 0.052), 0.0058, INK)
mark("lkFreezestat", (fz.x - 0.05, fz.y, fz.z + 0.03))
# the fan-proving switch on the fan section, beside the door: two tubes into the casing, its cover off
ps = Vector((1.36, -0.24, 1.22))
cyl("ps_body", (ps.x, ps.y, ps.z), (ps.x - 0.04, ps.y, ps.z), 0.055, M["plastic_white"], verts=32)
box("ps_tb", (ps.x - 0.045, ps.y - 0.03, ps.z - 0.095), (ps.x, ps.y + 0.03, ps.z - 0.055), BLOCK, bevel=0.001)
for k, (pid, lbl) in enumerate((("fp1", "COM"), ("fp2", "NO"))):
    y = ps.y + 0.013 - k * 0.026
    screwx(f"ps_s_{pid}", (ps.x - 0.045, y, ps.z - 0.072), r=0.004)
    text(f"ps_l_{pid}", lbl, (ps.x - 0.0452, y, ps.z - 0.088), 0.0055, INK)
    mark(pid, (ps.x - 0.05, y, ps.z - 0.072))
for k, (dy, colour) in enumerate(((0.03, "red"), (-0.03, "blue"))):
    L.pipe(f"LAB_ps_tube_{k}", [Vector(p) for p in ((ps.x - 0.02, ps.y + dy, ps.z + 0.05), (ps.x - 0.02, ps.y + dy, ps.z + 0.12), (1.372, ps.y + dy, ps.z + 0.14), (1.372, ps.y + dy * 2.5, ps.z - 0.25 - k * 0.2))], 0.0035, TUBE, c=LAB, verts=8)
text("ps_title", "AIR SWITCH", (ps.x - 0.0405, ps.y, ps.z + 0.02), 0.0065, DARK)
mark("gaugeFan", (ps.x - 0.03, ps.y + 0.03, ps.z + 0.13))
mark("lkProofTube", (ps.x - 0.03, ps.y - 0.03, ps.z + 0.12))
# the mixed air sensor's box on the mixing box (its averaging element inside), and a test port by the door
box("mat_box", (1.334, -2.70, 0.50), (1.384, -2.60, 0.62), M["plastic_white"], bevel=0.004)
text("mat_lbl", "MAT", (1.3335, -2.65, 0.605), 0.0075, DARK)
terms("mat", 1.334, -2.65, 0.56, [("matT1", "T1", "white"), ("matT2", "T2", "black")], cable_to=(1.36, -2.65, 0.24))
mark("lkMatSensor", (1.325, -2.68, 0.6))
for pid, p in (("probeMat", (1.384, -2.78, 1.2)), ("probePht", (1.384, -1.66, 0.92))):
    cyl(f"port_{pid}", p, (p[0] - 0.02, p[1], p[2]), 0.01, M["plastic_black"])
    mark(pid, (p[0] - 0.025, p[1], p[2]))
# the filter gauge (gold): its port
mark("gaugeFilter", (1.315, -1.74, 1.22))
mark("lkFilters", (1.2, -2.25, 0.85))
mark("lkBelts", (1.36, 0.6, 1.0))
# the supply duct riser (face at x 1.775): smoke detector with its sampling tube, the supply air sensor, the static
# transducer and its tube up to the tap
SX = 1.775
box("sd_housing", (SX - 0.09, 0.5, 2.0), (SX, 0.86, 2.28), SMOKE, bevel=0.01)
box("sd_head", (SX - 0.105, 0.6, 2.08), (SX - 0.09, 0.76, 2.2), SMOKE, bevel=0.006)
cyl("sd_led", (SX - 0.105, 0.64, 2.185), (SX - 0.108, 0.64, 2.185), 0.004, RED_LED)
box("sd_tb", (SX - 0.096, 0.78, 2.03), (SX - 0.09, 0.85, 2.07), BLOCK, bevel=0.0005)
for k, (pid, lbl) in enumerate((("sd1", "AUX C"), ("sd2", "AUX NC"))):
    y = 0.833 - k * 0.036
    screwx(f"sd_s_{pid}", (SX - 0.096, y, 2.055), r=0.0038)
    text(f"sd_l_{pid}", lbl, (SX - 0.0962, y, 2.04), 0.0045, INK)
    mark(pid, (SX - 0.101, y, 2.055))
text("sd_title", "DUCT SMOKE", (SX - 0.0905, 0.68, 2.25), 0.012, DARK)
mark("lkSmoke", (SX - 0.11, 0.68, 2.14))
box("sat_probe_box", (SX - 0.045, 0.40, 1.85), (SX, 0.50, 1.96), M["plastic_white"], bevel=0.004)
text("sat_lbl", "SAT", (SX - 0.0455, 0.45, 1.945), 0.008, DARK)
terms("sat", SX - 0.045, 0.45, 1.9, [("satT1", "T1", "white"), ("satT2", "T2", "black")], cable_to=(SX - 0.02, 0.45, 1.75))
mark("lkSatSensor", (SX - 0.05, 0.42, 1.95))
cyl("port_sat", (SX, 0.95, 1.86), (SX - 0.02, 0.95, 1.86), 0.01, M["plastic_black"])
mark("probeSat", (SX - 0.025, 0.95, 1.86))
box("sp_box", (SX - 0.06, 0.48, 2.5), (SX, 0.62, 2.66), M["plastic_white"], bevel=0.006)
box("sp_lcd", (SX - 0.0605, 0.51, 2.6), (SX - 0.06, 0.59, 2.64), LCD_GREEN, bevel=0)
text("sp_title", "STATIC", (SX - 0.0605, 0.55, 2.585), 0.009, DARK)
terms("sp", SX - 0.06, 0.55, 2.535, [("spV", "24V", "red"), ("spC", "COM", "black"), ("spO", "OUT", "white")], pitch=0.03, cable_to=(SX - 0.03, 0.55, 2.44))
L.pipe("LAB_sp_tube", [Vector(p) for p in ((SX - 0.03, 0.55, 2.66), (SX - 0.03, 0.55, 2.75), (SX - 0.01, 0.55, 2.8), (SX - 0.01, 0.55, 3.9))], 0.0035, TUBE, c=LAB, verts=8)
cyl("sp_tap_tee", (SX - 0.02, 0.55, 2.86), (SX - 0.035, 0.55, 2.86), 0.006, M["brass"])
mark("gaugeStatic", (SX - 0.04, 0.55, 2.86))
mark("lkStaticTube", (SX - 0.035, 0.55, 2.72))
mark("lkTransducer", (SX - 0.066, 0.55, 2.62))
# the outdoor air sensor on the outdoor air riser (face x 1.6), a test port beside it; the return air port on the return riser
box("oat_box", (1.55, -3.1, 2.26), (1.6, -3.0, 2.38), M["plastic_white"], bevel=0.004)
text("oat_lbl", "OAT", (1.5495, -3.05, 2.365), 0.0075, DARK)
terms("oat", 1.55, -3.05, 2.32, [("oatT1", "T1", "white"), ("oatT2", "T2", "black")], cable_to=(1.575, -3.05, 2.2))
mark("lkOatSensor", (1.54, -3.07, 2.36))
for pid, p in (("probeOat", (1.6, -2.85, 2.3)), ("probeRat", (1.675, -3.95, 2.2))):
    cyl(f"port_{pid}", p, (p[0] - 0.02, p[1], p[2]), 0.01, M["plastic_black"])
    mark(pid, (p[0] - 0.025, p[1], p[2]))
# the 24 V and signal cables to the field devices run in a raceway along the unit's base
box("raceway", (1.36, -4.3, 0.2), (1.384, 0.7, 0.24), M["steel_dark"], bevel=0.002)

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
