"""
The chiller plant's cooling tower, on the roof: the library's gold tower (cooling_tower_gold_v2, appended untouched) on
the rooftop room, with the condenser water piping the lab needs: the supply riser, the return, and the bypass between
them with its motorized valve (the "stuck bypass" call), and the fan's disconnect. Two test points, both looks:
CP_lkTowerFan and CP_lkBypass.

Run:  blender -b D:/Altair-Work/backgrounds/ENV_rooftop_v2_day.blend --python build_tower.py -- <out.blend>
"""
import math
import sys

import bpy
from mathutils import Vector

LIB = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\environments\rooms\_lib"
TOWER = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\candidates\cooling_tower_gold_v2\COOLING_TOWER_GOLD_V2.blend"
sys.path.insert(0, LIB)
import roomlib as L  # noqa: E402

out = sys.argv[-1]
LAB = L.coll("LAB_CT")

JACKET = L.mat_painted("LAB_pipe_jacket", (0.62, 0.64, 0.66), rough=0.38, metal=0.75, dust=0.15)
STEEL = L.mat_painted("LAB_galv", (0.5, 0.52, 0.53), rough=0.45, metal=0.9, dust=0.2)
DARK = L.mat_painted("LAB_cast_blue", (0.03, 0.1, 0.24), rough=0.4, dust=0.15)
BOX = L.mat_painted("LAB_actuator_grey", (0.22, 0.23, 0.25), rough=0.4, dust=0.1)
RED = L.mat_plastic("LAB_red", (0.55, 0.04, 0.03), rough=0.35, dust=0.05)
BLACK = L.mat_plastic("LAB_black", (0.02, 0.02, 0.022), rough=0.45, dust=0.05)
YELLOW = L.mat_plastic("LAB_yellow", (0.75, 0.55, 0.03), rough=0.45, dust=0.05)
WHITE = L.mat_plastic("LAB_white", (0.86, 0.86, 0.84), rough=0.5, dust=0.05)


def box(name, p0, p1, m, bevel=0.006):
    return L.box(f"LAB_{name}", p0, p1, m, bevel=bevel, c=LAB)


def cyl(name, a, b, r, m, verts=32):
    return L.cyl(f"LAB_{name}", a, b, r, m, verts=verts, c=LAB)


def pipe(name, pts, r, m=JACKET):
    return L.pipe(f"LAB_{name}", [Vector(p) for p in pts], r, m, c=LAB, verts=20)


def flange(name, c, axis, r=0.135):
    a = Vector(axis).normalized()
    c = Vector(c)
    for k, off in enumerate((-0.019, 0.003)):
        cyl(f"{name}_{k}", tuple(c + a * off), tuple(c + a * (off + 0.016)), r, STEEL, verts=36)
    side = a.orthogonal().normalized()
    up = a.cross(side).normalized()
    for k in range(8):
        t = k * math.pi / 4
        q = c + (side * math.cos(t) + up * math.sin(t)) * (r - 0.022)
        cyl(f"{name}_bolt_{k}", tuple(q - a * 0.032), tuple(q + a * 0.032), 0.011, STEEL, verts=6)


def text(name, body, loc, size, m=BLACK, rot=(math.radians(90), 0, math.radians(-90))):
    cu = bpy.data.curves.new(f"LAB_{name}", "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.extrude = 0.001
    o = bpy.data.objects.new(cu.name, cu)
    o.location = loc
    o.rotation_euler = rot
    LAB.objects.link(o)
    cu.materials.append(m)
    return o


def mark(pid, p):
    e = bpy.data.objects.new(f"CP_{pid}", None)
    e.location = Vector(p)
    LAB.objects.link(e)


# ------------------------------------------------------------------ the gold tower, appended whole and left as built
with bpy.data.libraries.load(TOWER, link=False) as (src, dst):
    dst.objects = list(src.objects)
TC = L.coll("LAB_CT_TOWER")
for o in dst.objects:
    if o is not None and o.type not in ("CAMERA", "LIGHT"):
        TC.objects.link(o)
# the section-cut twins belong to the library's cutaway pictures; drawn over the whole ones they render black
for o in TC.objects:
    if o.name.endswith("_CUT"):
        o.hide_render = True
        o.hide_viewport = True
if not bpy.data.objects.get("cooling_tower_root"):
    raise SystemExit("the tower's root did not come in")

# ------------------------------------------------------------------ condenser water piping, on pipe stands
R = 0.084  # 6 in pipe in its jacket
SX, SY = -2.55, 0.35      # the supply riser (from the chiller's condenser, up through the roof)
RY = -0.55                # the return (cold water, back down through the roof)
# supply: up through the roof, over to the tower's hot water inlet
pipe("supply", [(SX, SY, 0.0), (SX, SY, 0.92), (SX + 0.16, SY, 1.039), (-1.76, SY, 1.039)], R)
flange("fl_in", (-1.78, SY, 1.039), (1, 0, 0))
cyl("pen_s", (SX, SY, -0.01), (SX, SY, 0.09), 0.14, BLACK)
# return: out of the basin, down through the roof
pipe("return", [(-1.716, 0.1, 0.12), (-2.1, 0.1, 0.12), (-2.2, 0.02, 0.2), (SX, RY, 0.34), (SX, RY, 0.0)], R)
flange("fl_out", (-1.76, 0.1, 0.12), (1, 0, 0))
cyl("pen_r", (SX, RY, -0.01), (SX, RY, 0.09), 0.14, BLACK)
# the bypass between them, with its motorized butterfly valve: closed sends all the water over the tower
BZ = 0.62
pipe("bypass", [(SX, SY - 0.02, BZ), (SX, RY + 0.02, BZ)], R * 0.92)
pipe("return_up", [(SX, RY, 0.34), (SX, RY, BZ)], R)
VY = (SY + RY) / 2
cyl("valve_body", (SX, VY - 0.055, BZ), (SX, VY + 0.055, BZ), 0.142, DARK, verts=40)
flange("fl_v1", (SX, VY - 0.085, BZ), (0, 1, 0), r=0.13)
flange("fl_v2", (SX, VY + 0.085, BZ), (0, 1, 0), r=0.13)
cyl("valve_neck", (SX, VY, BZ + 0.13), (SX, VY, BZ + 0.24), 0.034, DARK)
box("act_mount", (SX - 0.075, VY - 0.075, BZ + 0.235), (SX + 0.075, VY + 0.075, BZ + 0.25), STEEL)
box("act_body", (SX - 0.12, VY - 0.11, BZ + 0.25), (SX + 0.12, VY + 0.11, BZ + 0.44), BOX, bevel=0.025)
cyl("act_window", (SX, VY, BZ + 0.44), (SX, VY, BZ + 0.485), 0.06, YELLOW, verts=32)
box("act_pointer", (SX - 0.052, VY - 0.009, BZ + 0.486), (SX + 0.052, VY + 0.009, BZ + 0.497), BLACK, bevel=0.002)
cyl("act_gland", (SX - 0.02, VY + 0.11, BZ + 0.3), (SX - 0.02, VY + 0.14, BZ + 0.3), 0.018, BLACK, verts=12)
pipe("act_conduit", [(SX - 0.02, VY + 0.135, BZ + 0.3), (SX - 0.02, VY + 0.22, BZ + 0.24), (SX - 0.05, SY + 0.22, BZ - 0.05), (SX - 0.05, SY + 0.22, 0.0)], 0.014, STEEL)
box("act_plate", (SX - 0.123, VY - 0.085, BZ + 0.295), (SX - 0.12, VY + 0.085, BZ + 0.375), WHITE, bevel=0.001)
text("act_t1", "V-1  TOWER BYPASS", (SX - 0.1245, VY, BZ + 0.352), 0.019)
text("act_t2", "SET 65 F", (SX - 0.1245, VY, BZ + 0.318), 0.019)
# pipe labels and flow arrows
for name, z, y, body, colour in (("cws", 0.34, SY, "COND. WATER SUPPLY", WHITE), ("cwr", 0.17, RY, "COND. WATER RETURN", WHITE)):
    box(f"lbl_{name}", (SX - R - 0.004, y - 0.06, z - 0.06 if name == "cws" else z - 0.045), (SX - R + 0.002, y + 0.06, z + 0.16 if name == "cws" else z + 0.075), L.mat_plastic(f"LAB_green_{name}", (0.02, 0.22, 0.07), rough=0.45, dust=0.05), bevel=0.001)
    text(f"lbl_{name}_t", body, (SX - R - 0.006, y, z + 0.06 if name == "cws" else z + 0.015), 0.021, colour, rot=(math.radians(90), math.radians(-90 if name == "cws" else 90), math.radians(-90)))
# stands under the horizontal runs
for k, (x, y, z) in enumerate(((-2.12, SY, 1.039), (-2.08, 0.1, 0.12), (SX, VY - 0.28, BZ))):
    box(f"stand_base_{k}", (x - 0.14, y - 0.09, 0.0), (x + 0.14, y + 0.09, 0.035), BLACK)
    cyl(f"stand_post_{k}", (x, y, 0.035), (x, y, z - R), 0.022, STEEL, verts=16)
    box(f"stand_saddle_{k}", (x - 0.05, y - 0.05, z - R - 0.012), (x + 0.05, y + 0.05, z - R + 0.004), STEEL)

# ------------------------------------------------------------------ the fan's local disconnect by the access door
dx, dy = 1.18, -1.62
box("ds_post", (dx - 0.03, dy - 0.01, 0.0), (dx + 0.03, dy + 0.04, 1.5), STEEL)
box("ds_box", (dx - 0.16, dy - 0.13, 1.18), (dx + 0.16, dy - 0.01, 1.58), BOX, bevel=0.012)
box("ds_plate", (dx - 0.09, dy - 0.137, 1.3), (dx + 0.09, dy - 0.13, 1.48), YELLOW, bevel=0.002)
cyl("ds_boss", (dx, dy - 0.137, 1.39), (dx, dy - 0.162, 1.39), 0.045, BLACK)
box("ds_handle", (dx - 0.016, dy - 0.19, 1.33), (dx + 0.016, dy - 0.16, 1.45), RED, bevel=0.008)
text("ds_t", "CT-1 FAN DISCONNECT", (dx, dy - 0.132, 1.24), 0.024, WHITE, rot=(math.radians(90), 0, 0))
pipe("ds_conduit_down", [(dx, dy - 0.07, 1.18), (dx, dy - 0.07, 0.04), (dx + 0.3, dy + 0.3, 0.04)], 0.018, STEEL)
pipe("ds_whip", [(dx + 0.06, dy - 0.07, 1.58), (dx + 0.12, dy - 0.04, 1.9), (1.55, -0.6, 2.6), (1.56, 0.1, 3.6), (1.5, 0.15, 3.9)], 0.016, BLACK)

# ------------------------------------------------------------------ the points
mark("lkTowerFan", (-0.55, -0.55, 4.9))
mark("lkBypass", (SX - 0.13, VY, BZ + 0.4))

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
