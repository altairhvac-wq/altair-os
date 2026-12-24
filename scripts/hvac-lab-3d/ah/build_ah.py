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
import bpy, sys, math, os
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
    "green": (0.05, 0.35, 0.08), "yellow": (0.75, 0.6, 0.05), "orange": (0.62, 0.16, 0.01), "grey": (0.35, 0.36, 0.37), "brown": (0.1, 0.04, 0.015)}.items()}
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


def join_into(target, parts):
    """Joins parts (meshes or text) into target, keeping their materials, so they move with it (a door's handle)."""
    for o in parts:
        if o.type == "FONT":
            with bpy.context.temp_override(active_object=o, object=o, selected_objects=[o], selected_editable_objects=[o]):
                bpy.ops.object.convert(target="MESH")
    with bpy.context.temp_override(active_object=target, object=target, selected_objects=[target] + parts, selected_editable_objects=[target] + parts):
        bpy.ops.object.join()


def door_handle(prefix, xf, yc, zc):
    """A through-door rotary disconnect handle on a door's front at x = xf (facing -x), as on a unit-mounted disconnect
    (owner 2026-12-23: the incoming power door needs the disconnect on the front of it): a yellow escutcheon marked
    I ON and O OFF (an ABB OHY-style handle: a 66 mm round yellow base, a red lever, ON at 12 o'clock, OFF at 9), a black
    hub, the lever at ON (up), a padlock hasp below. Returns its parts."""
    yel = L.mat_plastic("LAB_handle_yellow", (0.85, 0.62, 0.02), rough=0.4, dust=0.1)
    red = M["valve_red"]
    parts = [
        cyl(f"{prefix}_esc", (xf, yc, zc), (xf - 0.004, yc, zc), 0.033, yel, verts=48),
        cyl(f"{prefix}_hub", (xf - 0.003, yc, zc), (xf - 0.016, yc, zc), 0.019, M["plastic_black"], verts=32),
        box(f"{prefix}_grip", (xf - 0.03, yc - 0.011, zc - 0.006), (xf - 0.012, yc + 0.011, zc + 0.068), red, bevel=0.006),
        box(f"{prefix}_hasp", (xf - 0.012, yc - 0.012, zc - 0.062), (xf - 0.003, yc + 0.012, zc - 0.044), M["steel_dark"], bevel=0.002),
        text(f"{prefix}_on", "I ON", (xf - 0.0042, yc - 0.021, zc + 0.022), 0.007, DARK),
        text(f"{prefix}_off", "O OFF", (xf - 0.0042, yc + 0.021, zc - 0.012), 0.007, DARK),
    ]
    return parts


def enclosure(prefix, x0, x1, y0, y1, z0, z1, wall=0.012, handle=None):
    box(f"{prefix}_back", (x1 - wall, y0, z0), (x1, y1, z1), ENCL, bevel=0.003)
    box(f"{prefix}_plate", (x1 - wall - 0.002, y0 + 0.02, z0 + 0.02), (x1 - wall, y1 - 0.02, z1 - 0.02), BACKPLATE, bevel=0)
    box(f"{prefix}_top", (x0, y0, z1 - wall), (x1, y1, z1), ENCL, bevel=0.003)
    box(f"{prefix}_bot", (x0, y0, z0), (x1, y1, z0 + wall), ENCL, bevel=0.003)
    box(f"{prefix}_side_a", (x0, y0, z0), (x1, y0 + wall, z1), ENCL, bevel=0.003)
    box(f"{prefix}_side_b", (x0, y1 - wall, z0), (x1, y1, z1), ENCL, bevel=0.003)
    d = box(f"{prefix}_door", (x0 - 0.014, y0, z0), (x0, y1, z1), ENCL, bevel=0.004)
    if handle:
        join_into(d, door_handle(prefix, x0 - 0.014, *handle))
    h = Vector((x0, y1, 0))
    d.matrix_world = Matrix.Translation(h) @ Matrix.Rotation(math.radians(-105), 4, "Z") @ Matrix.Translation(-h) @ d.matrix_world
    d["door"] = prefix; d["hinge"] = [h.x, h.y]; d["open_deg"] = -105.0; d["is_open"] = 1
    return x1 - wall - 0.002


for k, y in enumerate((DY0 + 0.04, DY1 - 0.04)):
    box(f"disc_post_{k}", (DX1, y - 0.02, 0.1), (DX1 + 0.04, y + 0.02, 1.7), M["strut"], bevel=0)
# The disconnect, built like a unit-mounted fused disconnect (owner 2026-12-23/24: the incoming power door has the
# disconnect on its front; QA 2026-12-24: the box had no switch, only lugs and three long glowing fuses): an ABB
# OT63F3-style rotary switch at the top (lib/parts/rotary_switch.py), its square shaft running straight out to the
# handle on the door, and a Class CC three-pole fuse block below it (lib/parts/fuse_block.py), 20 A fuses for the drive.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from parts import kit as PL, rotary_switch as RSW, fuse_block as FBL  # noqa: E402
SWY, SWZ0, FBZ0 = (DY0 + DY1) / 2, 1.36, 1.20      # centred across; the switch's and the fuse block's bottom edges
BK = enclosure("disc", DX0, DX1, DY0, DY1, DZ0, DZ1, handle=(SWY, SWZ0 + RSW.H / 2000.0))
cyl("disc_conduit_top", ((DX0 + DX1) / 2, (DY0 + DY1) / 2, DZ1), ((DX0 + DX1) / 2, (DY0 + DY1) / 2, 3.75), 0.026, GALV)
dcoll = L.coll("LAB_AH_DISC")
sw = RSW.build(PL.Frame((BK, SWY, SWZ0), right=(0, -1, 0), up=(0, 0, 1)), pid="LAB_QS1", collection=dcoll, shaft_mm=(BK - DX0 - 0.004) * 1000.0)
fb = FBL.build(PL.Frame((BK, SWY, FBZ0), right=(0, -1, 0), up=(0, 0, 1)), pid="LAB_FU1", collection=dcoll, poles=3, amps=20, volts=460)
# each fuse's pieces (barrel, caps, its printing) pull out together in the 3D view
for o in fb.objects:
    nm = o.name[len("LAB_FU1_"):]
    if nm.startswith("fuse_"):
        o["fuse"] = nm.rsplit("_", 1)[1]
PHC = ("brown", "orange", "yellow")      # 480 V: L1 brown, L2 orange, L3 yellow (NEC practice for 480Y/277 V)
XC = BK - 0.014                          # the clamps' and lugs' bores, off the plate
HUB = Vector((DX0 + 0.1, DY0 + 0.12, DZ0))  # where the drive's feed conduit leaves the bottom (LAB_drive_feed)
cyl("disc_hub_nut", (HUB.x, HUB.y, DZ0 + 0.012), (HUB.x, HUB.y, DZ0 + 0.02), 0.026, M["steel_dark"])
cyl("disc_hub_bush", (HUB.x, HUB.y, DZ0 + 0.012), (HUB.x, HUB.y, DZ0 + 0.03), 0.019, L.mat_plastic("LAB_bushing", (0.02, 0.02, 0.02), rough=0.6, dust=0.05))
for k in range(3):
    n = k + 1
    ln, ld = sw.terms[f"L{n}"], sw.terms[f"T{n}"]
    fl_, ft_ = fb.terms[f"L{n}"], fb.terms[f"T{n}"]
    # line: down from the top conduit, into the switch's top clamp
    wire(f"ml_cable_{k}", [((DX0 + DX1) / 2, SWY + (1 - k) * 0.01, DZ1 + 0.01), ((DX0 + DX1) / 2 + 0.03, SWY + (1 - k) * 0.012, DZ1 - 0.05),
                           (XC, ln.y, ln.z + 0.06), (XC, ln.y, ln.z + 0.006)], 0.0032, PHC[k])
    # the switch's load clamp to the fuse block's line lug
    wire(f"jumper_{k}", [(XC, ld.y, ld.z - 0.006), (XC, ld.y, ld.z - 0.03), (XC, fl_.y, fl_.z + 0.03), (XC, fl_.y, fl_.z + 0.006)], 0.0028, PHC[k])
    # load: out of the fuse block's bottom lug, down to the conduit to the drive
    # (straight down, then over to the drive's feed conduit in the bottom, in phase order so they never cross)
    hy = HUB.y + (1 - k) * 0.008
    wire(f"dl_cable_{k}", [(XC, ft_.y, ft_.z - 0.006), (XC, ft_.y, DZ0 + 0.11 + k * 0.008), (XC - 0.01, hy, DZ0 + 0.05),
                           (HUB.x + 0.004 * (k - 1), hy, DZ0 + 0.01), (HUB.x, hy, DZ0 - 0.03)], 0.0032, PHC[k])
    # the meter points: the switch's line clamps (ML), each fuse's two caps (FT, the line end; DL, the load end: the
    # block's load lug is the same terminal, 14 mm below, so it gets no point of its own)
    for pid, t in ((f"ml{n}", ln), (f"ft{n}", fb.terms[f"F{n}A"]), (f"fl{n}", fb.terms[f"F{n}B"])):
        mark(pid, (t.x - 0.006, t.y, t.z))
# (beside the block, off the fuses' caps: on a phone it sat on top of them, QA 2026-12-24)
mark("lkFuses", (BK - 0.03, SWY + 0.05, FBZ0 + 0.038))
# the warning label on the plate, upper left
box("disc_danger", (BK - 0.0006, SWY + 0.06, DZ1 - 0.1), (BK, SWY + 0.14, DZ1 - 0.05), L.mat_plastic("LAB_label_danger", (0.85, 0.66, 0.02), rough=0.5, dust=0.05), bevel=0)
text("disc_danger_1", "DANGER", (BK - 0.0008, SWY + 0.1, DZ1 - 0.065), 0.011)
text("disc_danger_2", "480 V  LOCK OUT", (BK - 0.0008, SWY + 0.1, DZ1 - 0.085), 0.0065)
# its ground bar, beside the fuse block, with the bonding leads: in from the top conduit, out to the drive
GY = SWY - 0.1
box("gnd_bar", (BK - 0.008, GY - 0.03, FBZ0 + 0.01), (BK, GY + 0.03, FBZ0 + 0.025), TIN, bevel=0)
for j, dy in enumerate((-0.018, 0.0, 0.018)):
    screwx(f"gnd_scr_{j}", (BK - 0.008, GY + dy, FBZ0 + 0.0175), r=0.0042)
text("gnd_lbl", "GND", (BK - 0.0005, GY, FBZ0 + 0.04), 0.009)
wire("gnd_in", [((DX0 + DX1) / 2, SWY - 0.015, DZ1 + 0.01), ((DX0 + DX1) / 2 + 0.03, SWY - 0.015, DZ1 - 0.03), (XC, SWY - 0.04, DZ1 - 0.06),
                (XC, GY + 0.018, DZ1 - 0.1), (XC, GY + 0.018, FBZ0 + 0.05), (BK - 0.006, GY + 0.018, FBZ0 + 0.022)], 0.0025, "green")
wire("gnd_lead", [(BK - 0.006, GY - 0.018, FBZ0 + 0.012), (XC, GY - 0.018, DZ0 + 0.1), (XC - 0.01, HUB.y - 0.016, DZ0 + 0.05),
                  (HUB.x, HUB.y - 0.016, DZ0 + 0.01), (HUB.x, HUB.y - 0.016, DZ0 - 0.03)], 0.0025, "green")
mark("ground", (BK - 0.016, GY, FBZ0 + 0.0175))
# ------------------------------------------------------------------ the drive: an ABB ACH580 (frame R3) on the casing
# Owner 2026-12-23: "That does not look like a VFD". The Gold unit's built-in drive cabinet is put away; an ACH580-01
# R3 (lib/parts/ach580.py, built to ABB's hardware manual) hangs on the fan section's casing in its place, its cover off
# in the pictures (in the 3D view the cover starts on and lifts off).
for nm in ("AHU__AH_vfd", "AHU__AH_vfd_power_input"):
    o = bpy.data.objects.get(nm)
    if o:
        o.hide_render = True
        o.hide_viewport = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from parts import kit as PL, ach580 as ACH  # noqa: E402
VYL, VZ0 = 1.075, 0.60                         # the drive's left edge (as seen from -x) and its bottom
vfr = PL.Frame((1.384, VYL, VZ0), right=(0, -1, 0), up=(0, 0, 1))
vd = ACH.build(vfr, pid="VFD1", collection=L.coll("LAB_AH_DRIVE"), wired=True, volts=460, cover=True)
for k, o in enumerate(vd.cover):
    o["door"] = "vfd_cover" if k == 0 else f"vfd_cover_part_{o.name}"
    o["kind"] = "cover"; o["group"] = "vfd_cover"; o["hinge"] = [0.0, 0.0]; o["open_deg"] = 0.0; o["is_open"] = 0
    # set down on the floor in front of the fan section, leaning against the casing
    o["drop"] = [1.29, 0.42, 0.25]
    o.hide_render = True
for pid, term in (("dlv1", "L1"), ("dlv2", "L2"), ("dlv3", "L3"), ("t1", "T1"), ("t2", "T2"), ("t3", "T3"),
                  ("ai1", "2"), ("agnd", "3"), ("d24", "10"), ("dcom", "12"), ("di1", "13"), ("di4", "16"), ("r25", "25"), ("r26", "26")):
    t = vd.terms[term]
    mark(pid, (t.x - 0.006, t.y, t.z))
mark("keypad", tuple(vd.terms["DISPLAY"] - Vector((0.006, 0, 0))))
mark("lkDriveMode", tuple(vd.terms["KEYS"] - Vector((0.006, 0, 0))))
t = vd.terms["T1"]
mark("ampMotor", (t.x + 0.004, t.y, t.z - 0.045))


def vw(u, v, w):
    """The drive's own millimetres to the world."""
    return Vector(vfr.P(u, v, w))


# the feed: flexible conduit from the disconnect's bottom down, along and up into the drive's input grommet
g_in = vw(17.0 + 2 * (203.0 - 34.0) / 9, -60.0, 150.0)
L.ribbed_tube("LAB_drive_feed", [Vector(p) for p in ((DX0 + 0.1, DY0 + 0.12, DZ0), (DX0 + 0.1, DY0 + 0.12, 0.45), (g_in.x, g_in.y + 0.12, 0.42), (g_in.x, g_in.y, 0.46), (g_in.x, g_in.y, g_in.z))], 0.018, M["steel_dark"], c=LAB)
# the motor: from the motor grommet down and into the fan section through the casing
g_mo = vw(17.0 + 7 * (203.0 - 34.0) / 9, -60.0, 150.0)
L.ribbed_tube("LAB_motor_conduit", [Vector(p) for p in ((g_mo.x, g_mo.y, g_mo.z), (g_mo.x, g_mo.y, 0.46), (g_mo.x + 0.06, g_mo.y - 0.12, 0.42), (1.37, 0.62, 0.44), (1.39, 0.58, 0.44))], 0.016, M["steel_dark"], c=LAB)
# control: the speed and start cable from the control grommet back along the base rail to the control panel
g_c = vw(30.0, -60.0, 205.0)
L.ribbed_tube("LAB_speed_cable", [Vector(p) for p in ((g_c.x, g_c.y, g_c.z), (g_c.x, g_c.y, 0.40), (1.34, g_c.y - 0.25, 0.26), (1.34, -3.7, 0.24), (1.3, -3.9, 0.33))], 0.007, WIRE["grey"], c=LAB)
mark("lkSpeedCable", tuple(vw(30.0, 22.0, 205.0)))   # where the control cable comes in through its grommet

# ------------------------------------------------------------------ 6. the control panel on the exhaust box, door open
PX0, PX1, PY0, PY1, PZ0, PZ1 = 1.19, 1.384, -4.33, -3.75, 0.33, 0.97
cx = enclosure("cp", PX0, PX1, PY0, PY1, PZ0, PZ1)
# The panel's parts come from the parts library (scripts/hvac-lab-3d/lib/parts, owner 2026-12-23: perfect the air handler
# with them first). Laid out on the back plate in millimetres as seen from the open door: u to the right (-y), v up (+z),
# w out of the plate toward the door (-x).
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from parts import kit as PL, ddc_controller as DDC, transformer as XF, relays as RL, terminal_strip as TS  # noqa: E402
PU0, PV0 = PY1 - 0.02, PZ0 + 0.02            # the plate's top-left... its left edge (as seen) and bottom, in metres


def PW(u, v, w=0.0):
    """Panel millimetres to the world."""
    return Vector((cx - w / 1000.0, PU0 - u / 1000.0, PV0 + v / 1000.0))


def pframe(u, v):
    return PL.Frame(tuple(PW(u, v)), right=(0, -1, 0), up=(0, 0, 1))


def cp(pid, part, term, out=6.0):
    """The unit's meter point on a library part's terminal, a few mm out toward the door."""
    t = part.terms[term]
    mark(pid, (t.x - out / 1000.0, t.y, t.z))


pcoll = L.coll("LAB_AH_PANEL")
# the controller: Trane Tracer UC600 on its rail, top right; a slotted wire duct above it for its top rows' wiring
uc = DDC.build(pframe(300.0, 395.0), pid="UC1", collection=pcoll)
box("cp_rail_top", PW(285.0, 437.0, 0.0), PW(528.0, 472.0, 7.5), TIN, bevel=0)
# the operator display (a Tracer TD7-style touch screen) beside it, top left
td = PW(118.0, 455.0)
box("td7_bezel", (td.x - 0.024, td.y - 0.098, td.z - 0.066), (td.x, td.y + 0.098, td.z + 0.066), M["plastic_black"], bevel=0.005)
box("td7_screen", (td.x - 0.0245, td.y - 0.086, td.z - 0.054), (td.x - 0.024, td.y + 0.086, td.z + 0.054), LCD, bevel=0)
text("td7_brand", "TRANE", (td.x - 0.0246, td.y, td.z - 0.06), 0.006, INK)
mark("display", (td.x - 0.03, td.y, td.z))
# slotted grey wire duct: above the controller, and across the panel below the controller and display
DUCT = L.mat_plastic("LAB_wireduct_grey", (0.52, 0.53, 0.54), rough=0.5, dust=0.08)
DUCTS = {"left": (10.0, 140.0, 45.0, 580.0), "top": (245.0, 545.0, 530.0, 580.0), "mid": (45.0, 335.0, 530.0, 370.0),
         "bot": (45.0, 140.0, 530.0, 175.0), "riser": (245.0, 370.0, 280.0, 545.0)}
for nm, (u0, v0, u1, v1) in DUCTS.items():
    box(f"duct_{nm}", PW(u0, v0, 0.0), PW(u1, v1, 40.0), DUCT, bevel=0.002)
    horiz = (u1 - u0) > (v1 - v0)
    n = int(((u1 - u0) if horiz else (v1 - v0)) / 12.0)
    for k in range(n):
        if horiz:
            uu = u0 + 6.0 + k * 12.0
            box(f"duct_{nm}_slot_a_{k}", PW(uu - 2.5, v0 - 0.2, 8.0), PW(uu + 2.5, v0 + 0.2, 38.0), DARK, bevel=0)
            box(f"duct_{nm}_slot_b_{k}", PW(uu - 2.5, v1 - 0.2, 8.0), PW(uu + 2.5, v1 + 0.2, 38.0), DARK, bevel=0)
        else:
            vv = v0 + 6.0 + k * 12.0
            box(f"duct_{nm}_slot_a_{k}", PW(u0 - 0.2, vv - 2.5, 8.0), PW(u0 + 0.2, vv + 2.5, 38.0), DARK, bevel=0)
            box(f"duct_{nm}_slot_b_{k}", PW(u1 - 0.2, vv - 2.5, 8.0), PW(u1 + 0.2, vv + 2.5, 38.0), DARK, bevel=0)
    box(f"duct_{nm}_cover", PW(u0 - 1.0, v0 - 1.0, 40.0), PW(u1 + 1.0, v1 + 1.0, 42.0), DUCT, bevel=0.001)
# the 24 V distribution and the fan start relay's terminals: a DIN strip in the middle
tb = TS.build(pframe(60.0, 255.0), pid="TB1", collection=pcoll, labels=("1", "2", "3", "4", "5", "6", "7", "8", "PE"))
# the 75 VA transformer (480 V primary, breaker), lower left; the RIB fan start relay, lower right
xf = XF.build(pframe(185.0, 72.0), pid="T1", collection=pcoll, va=75, wired=True, used=("GRY", "BLK"))
for o in list(xf.coll.objects):
    if "_sec_w_" in o.name or "_sec_bare_" in o.name:     # its demo secondary leads: the panel lands its own
        bpy.data.objects.remove(o, do_unlink=True)
rib = RL.build(pframe(420.0, 200.0), pid="K1", collection=pcoll, kind="rib", leads=False)
text("tb1_title", "TB1", tuple(PW(66.0, 292.0, 0.6)), 0.009, DARK)
text("rib_title", "FAN START RELAY  K1", tuple(PW(420.0, 252.0, 0.6)), 0.007, DARK)
text("xf_title", "T1  480 / 24 V  75 VA", tuple(PW(185.0, 112.0, 0.6)), 0.007, DARK)
# the meter points: the transformer, the controller, TB1 (where the RIB's leads land)
cp("h1", xf, "GRY", 0.0); cp("h2", xf, "BLK", 0.0); cp("x1", xf, "24V"); cp("x2", xf, "COM")
mark("lkTransformer", tuple(xf.terms["CB"] - Vector((0.006, 0, 0))))
for pid, term in (("x1c", "XFMR_24V"), ("x2c", "XFMR_COM"), ("bo1", "BO1A"), ("bi1", "UI8"), ("bi3", "AO5"), ("bi4", "AO6"), ("ao1", "AO1"), ("ao2", "AO2"), ("ao3", "AO3"),
                  ("ao4", "AO4"), ("fb2", "UI5"), ("fb3", "UI6"), ("fb4", "UI7"), ("sp", "UI4"), ("sa", "UI1"), ("ma", "UI2"), ("oa", "UI3"), ("ac", "UI1C")):
    cp(pid, uc, term)
for pid, term in (("ribCoil", "5B"), ("ribCom", "6B"), ("boc", "7B"), ("bon", "8B")):
    cp(pid, tb, term)
# the panel's wiring, in world millimetres; every conductor runs in the ducts (DW: its depth in a duct)
hz = PL.Part("AH_PANEL_HARNESS", "harness", PL.Frame((0, 0, 0)), pcoll)
DW = 24.0


def hmm(p):
    return Vector((p.x * 1000.0, p.z * 1000.0, -p.y * 1000.0))


def duct_mid(nm):
    u0, v0, u1, v1 = DUCTS[nm]
    return (u0 + u1) / 2, (v0 + v1) / 2


def route(name, a_, b_, path, g, colour, lane=0.0, stripe=None, a_dir=(0, 1), b_dir=(0, 1), flush=(False, False)):
    """A conductor from terminal a_ to terminal b_ (world points): out of a_'s clamp along a_dir (panel u, v), into the
    ducts through the waypoints `path` (panel mm), out to b_ the same way; `lane` spreads conductors sharing a duct.
    flush: that end is a plug's wire entry (the controller's), so the wire leaves it straight, in line with the hole."""
    def stub(t, d, k, straight):
        return hmm(t + Vector((0.0 if straight else -0.004, -d[0] * k / 1000.0, d[1] * k / 1000.0)))
    pts = [hmm(a_), stub(a_, a_dir, 6.0, flush[0]), stub(a_, a_dir, 14.0, flush[0])]
    for (u, v) in path:
        pts.append(hmm(PW(u + lane, v + lane, DW)))
    pts += [stub(b_, b_dir, 14.0, flush[1]), stub(b_, b_dir, 6.0, flush[1]), hmm(b_)]
    if stripe:
        hz.wire_striped(name, pts, g, colour, stripe, normal=(0, 0, 1), poly=True)
    else:
        hz.wire(name, pts, g, colour, poly=True)


def u_of(t):
    return (PU0 - t.y) * 1000.0


# The controller's wires go into each plug's wire entry on its edge (owner 2026-12-23: they ended on the screw heads):
# the top row's entries face up, the bottom row's down; the entry sits 6 mm into the plug behind its screw.
UC_Z = [t.z for nm, t in uc.terms.items() if nm[:2] in ("UI", "AO", "BO", "XF")]
UC_MID = (min(UC_Z) + max(UC_Z)) / 2


def ucent(t):
    """The wire entry of a controller terminal (world), and whether it faces up."""
    up = t.z > UC_MID
    return t + Vector((0.006, 0.0, 0.0056 if up else -0.003)), up


LU, _ = duct_mid("left")
_, MV = duct_mid("mid")
_, BV = duct_mid("bot")
_, TV = duct_mid("top")
RU, _ = duct_mid("riser")
# 24 V: the transformer's secondary (right end, screws facing +u) into the bottom duct, up into TB1 1 and 3 (B side)
for k, (term, blk, colour) in enumerate((("24V", "1B", "red"), ("COM", "3B", "blue"))):
    a_, b_ = xf.terms[term], tb.terms[blk]
    route(f"sec_{term}", a_, b_, [(u_of(a_) + 16.0, BV), (u_of(b_), BV)], 1.6, colour, lane=k * 2.0, a_dir=(1, 0), b_dir=(0, -1))
# TB1 2 and 4 (A side) up the mid duct, the riser and the top duct to the controller's 24 VAC XFMR pair
for k, (term, blk, colour) in enumerate((("XFMR_24V", "2A", "red"), ("XFMR_COM", "4A", "blue"))):
    a_, b_ = tb.terms[blk], ucent(uc.terms[term])[0]
    route(f"ctl_{term}", a_, b_, [(u_of(a_), MV), (RU, MV), (RU, TV), (u_of(b_), TV)], 1.6, colour, lane=k * 2.0, a_dir=(0, 1), b_dir=(0, 1), flush=(False, True))
# BO1 and its common down from the controller's relay row into the mid duct, over to TB1 5 and 6 (A side)
for k, (term, blk, colour) in enumerate((("BO1A", "5A", "red"), ("BO1B", "6A", "blue"))):
    a_, b_ = ucent(uc.terms[term])[0], tb.terms[blk]
    route(f"bo_{term}", a_, b_, [(u_of(a_), MV), (u_of(b_), MV)], 1.6, colour, lane=k * 2.0, a_dir=(0, -1), b_dir=(0, 1), flush=(True, False))
# the RIB's leads out of its nipple into the bottom duct, up into TB1 5-8 (B side)
for k, (lead, blk) in enumerate((("WU", "5B"), ("WY", "6B"), ("C", "7B"), ("NO", "8B"))):
    a_, b_ = rib.terms[lead], tb.terms[blk]
    base, stripe = {"WU": ("white", "blue"), "WY": ("white", "yellow"), "C": ("yellow", None), "NO": ("orange", None)}[lead]
    route(f"rib_{lead}", a_, b_, [(u_of(a_), BV), (u_of(b_), BV)], 1.65, base, lane=k * 1.8, stripe=stripe, a_dir=(0, -1), b_dir=(0, -1))
# the drive's start pair from TB1 7 and 8 (A side) along the mid duct, down the left duct, out the floor to the drive
for k, (blk, colour) in enumerate((("7A", "orange"), ("8A", "orange"))):
    b_ = tb.terms[blk]
    pts = [hmm(b_), hmm(b_ + Vector((-0.004, 0, 0.014))), hmm(PW(u_of(b_), MV, DW)), hmm(PW(LU, MV, DW)), hmm(PW(LU + k * 2.0, BV, DW)),
           hmm(PW(362.0 + k * 3.0, BV, DW)), hmm(PW(362.0 + k * 3.0, -30.0, 60.0))]
    hz.wire(f"drv_{blk}", pts, 1.3, colour, poly=True)
# the controller's field wiring: each input up into the top duct, each output down into the mid duct, then to the floor
for k, term in enumerate(("UI1", "UI1C", "UI2", "UI2C", "UI3", "UI3C", "UI4", "UI4C", "UI5", "UI5C", "UI6", "UI6C", "UI7", "UI7C", "UI8", "UI8C")):
    t, _ = ucent(uc.terms[term])
    pts = [hmm(t), hmm(t + Vector((0, 0, 0.006))), hmm(t + Vector((0, 0, 0.014))), hmm(PW(u_of(t), TV, DW)), hmm(PW(RU, TV - k * 0.5, DW)),
           hmm(PW(RU + 1.0, MV, DW)), hmm(PW(LU, MV - k * 0.4, DW)), hmm(PW(LU + 2.0, BV, DW)), hmm(PW(392.0 + (k % 4) * 1.5, BV, DW + (k // 4) * 1.5)), hmm(PW(392.0 + (k % 4) * 1.5, -30.0, 58.0 + (k // 4) * 1.5))]
    hz.wire(f"fld_{term}", pts, 1.0, "white" if not term.endswith("C") else "black", poly=True)
for k, term in enumerate(("AO1", "AO1C", "AO2", "AO2C", "AO3", "AO3C", "AO4", "AO4C", "AO5", "AO6")):
    t, _ = ucent(uc.terms[term])
    pts = [hmm(t), hmm(t + Vector((0, 0, -0.006))), hmm(t + Vector((0, 0, -0.014))), hmm(PW(u_of(t), MV, DW)), hmm(PW(LU, MV + k * 0.4, DW)),
           hmm(PW(LU + 2.0, BV, DW)), hmm(PW(452.0 + (k % 4) * 1.5, BV, DW + (k // 4) * 1.5)), hmm(PW(452.0 + (k % 4) * 1.5, -30.0, 58.0 + (k // 4) * 1.5))]
    hz.wire(f"fld_{term}", pts, 1.0, "white" if not term.endswith("C") else "black", poly=True)
# the transformer's primary: the gray (480) and black leads into the left duct and up to the panel's feed at the top
for k, (term, colour) in enumerate((("GRY", "grey"), ("BLK", "black"))):
    a_ = xf.terms[term]
    pts = [hmm(a_), hmm(PW(LU - 6.0 + k * 3.0, BV - 20.0, DW)), hmm(PW(LU - 6.0 + k * 3.0, BV, DW)), hmm(PW(LU + k * 3.0, 560.0, DW)), hmm(PW(LU + k * 3.0, 640.0, 30.0))]
    hz.wire(f"pri_{term}", pts, 2.0, colour, poly=True)
# the field cables leave through the panel's floor
for k, u in enumerate((364.0, 394.0, 454.0)):
    cyl(f"cp_gland_{k}", PW(u, -20.0, 60.0), PW(u, -40.0, 60.0), 0.012, BLOCK)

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
# the freezestat: a Honeywell L482A from the parts library, its cover off (LINE 2 - M2 the fan's safety, opening when cold)
from parts import freezestat as FZL  # noqa: E402
fzp = FZL.build(PL.Frame((fz.x, fz.y, fz.z - 0.06), right=(0, -1, 0), up=(0, 0, 1)), pid="FZ1", collection=L.coll("LAB_AH_FIELD"), wired=True, setpoint=38)
for pid, term in (("fz1", "LINE2"), ("fz2", "M2"), ("fz3", "LINE1"), ("fz4", "M1")):
    t = fzp.terms[term]
    mark(pid, (t.x - 0.006, t.y, t.z))
mark("lkFreezestat", tuple(fzp.terms["RESET"] - Vector((0.008, 0, 0))))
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
for k, (pid, lbl) in enumerate((("sd1", "6"), ("sd2", "16"))):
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
