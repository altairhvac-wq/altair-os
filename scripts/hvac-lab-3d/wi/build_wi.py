"""
HVAC Lab walk-in: a restaurant kitchen's walk-in freezer with a packaged top-mount refrigeration unit (the kind the
Heatcraft PRO3 manual describes): condensing section on the box's roof, evaporator hanging inside through the ceiling.
The gold "scroll compressor" is the scroll set alone (no shell), so the hermetic compressor is built here. Built
from scratch on the room library (roomlib.py materials and geometry) with the gold parts library wherever a gold
part exists: both contactors, the run capacitor, the overload, the high pressure switch, the
condenser fan motor, the filter drier, the sight glass and the expansion valve. Every lab point is a CP_<point id>
empty (the ids in points_spec.py).

Run:  blender -b --python build_wi.py -- <out.blend>
Metres, z up. The box's front faces -y at y = 0; the kitchen is in front of it.
"""
import bpy, sys, math, os
from mathutils import Vector

out = sys.argv[-1]
LIB = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\environments\rooms\_lib"
sys.path.insert(0, LIB)
import roomlib as L
import goldkit as G

L.reset()
C = L.coll("WI")
LAB = L.coll("LAB_ADDED")

# ------------------------------------------------------------------ materials
TILE = bpy.data.materials.new("WI_quarry_tile"); TILE.use_nodes = True
def quarry_tile(m):
    nt = m.node_tree; n = nt.nodes; b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord"); br = n.new("ShaderNodeTexBrick")
    br.offset = 0.0; br.squash = 1.0; br.inputs["Scale"].default_value = 6.6; br.inputs["Mortar Size"].default_value = 0.012
    br.inputs["Brick Width"].default_value = 0.5; br.inputs["Row Height"].default_value = 0.5
    br.inputs["Color1"].default_value = (0.20, 0.07, 0.04, 1); br.inputs["Color2"].default_value = (0.16, 0.055, 0.03, 1)
    br.inputs["Mortar"].default_value = (0.20, 0.18, 0.16, 1)
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    noise = n.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 40
    mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs["Factor"].default_value = 0.12
    nt.links.new(br.outputs["Color"], mix.inputs["A"]); nt.links.new(noise.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.4
    nt.links.new(br.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
quarry_tile(TILE)

FRP = L.mat_painted("WI_frp_wall", (0.80, 0.80, 0.76), rough=0.6, scuff=0.5, dust=0.1)
PANEL = L.mat_painted("WI_box_panel", (0.86, 0.86, 0.84), rough=0.42, scuff=0.35, dust=0.15)
STAINLESS = L.mat_galvanized("WI_stainless", tone=(0.6, 0.62, 0.65), rough=0.3, spangle=0.0, dust=0.05, scuff=0.8)
GALV = L.mat_galvanized("WI_galv", tone=(0.58, 0.60, 0.62), rough=0.36, spangle=0.6, dust=0.4)
UNIT = L.mat_painted("WI_unit_cabinet", (0.82, 0.82, 0.80), rough=0.4, scuff=0.3, dust=0.45)
RUBBER = L.mat_rubber("WI_rubber", (0.03, 0.03, 0.03))
COPPER = L.mat_copper("WI_copper", patina=0.35)
ARMAFLEX = L.mat_plastic("WI_insul", (0.03, 0.03, 0.03), rough=0.85, dust=0.2)
BLACK = L.mat_plastic("WI_black_plastic", (0.025, 0.025, 0.028), rough=0.4, dust=0.1)
CARD = L.mat_cardboard("WI_cardboard")
CEIL = L.mat_painted("WI_ceiling", (0.78, 0.78, 0.76), rough=0.7, dust=0.1)
FIN = bpy.data.materials.new("WI_coil_fins"); FIN.use_nodes = True
def fins(m, frost=0.0):
    nt = m.node_tree; n = nt.nodes; b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.42, 0.44, 0.47, 1); b.inputs["Metallic"].default_value = 0.85; b.inputs["Roughness"].default_value = 0.45
    tc = n.new("ShaderNodeTexCoord"); w = n.new("ShaderNodeTexWave"); w.wave_type = "BANDS"; w.bands_direction = "X"; w.inputs["Scale"].default_value = 260
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8
    nt.links.new(w.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
fins(FIN)
LCD = L.mat_emit("WI_lcd_glow", 6500, 0.6, color=(0.05, 0.07, 0.06))
TAB = bpy.data.materials.new("LAB_spade"); TAB.use_nodes = True
TAB.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.78, 0.7, 1)
TAB.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1.0
TAB.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.25
INK = L.mat_plastic("LAB_ink", (0.92, 0.92, 0.88), rough=0.5, dust=0.0)
INK_DARK = L.mat_plastic("LAB_ink_dark", (0.04, 0.04, 0.04), rough=0.5, dust=0.0)
BLOCK = L.mat_plastic("LAB_term_block", (0.06, 0.06, 0.065), rough=0.5, dust=0.05)
WIRE = {c: L.mat_plastic(f"WI_wire_{c}", rgb, rough=0.45, dust=0.05) for c, rgb in {
    "black": (0.02, 0.02, 0.02), "white": (0.8, 0.8, 0.76), "red": (0.55, 0.04, 0.03), "brown": (0.22, 0.11, 0.05), "green": (0.05, 0.3, 0.07), "blue": (0.04, 0.12, 0.45)}.items()}

def box(name, p0, p1, m, bevel=0.002, c=C):
    return L.box(name, p0, p1, m, bevel=bevel, c=c)
def cyl(name, a, b, r, m, c=C, verts=24):
    return L.cyl(name, a, b, r, m, verts=verts, c=c)
def text(name, body, loc, size, m, rot):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; LAB.objects.link(o); cu.materials.append(m)
    return o
def mark(pid, p):
    e = bpy.data.objects.new(f"CP_{pid}", None); e.location = Vector(p); LAB.objects.link(e)
    return e

FRONT = (math.radians(90), 0, 0)              # text read from -y
RIGHT = (math.radians(90), 0, math.radians(90))   # read from +x
LEFT = (math.radians(90), 0, math.radians(-90))   # read from -x
UPF = (math.radians(35), 0, 0)                # read from -y and above

def lug(pid, p, normal, label=None, size=0.007, rot=FRONT, ink=INK):
    """A terminal on a face (normal = the way it faces), its point just in front of it."""
    n = Vector(normal)
    thin = [abs(n.x) * 0.002 + (1 - abs(n.x)) * size, abs(n.y) * 0.002 + (1 - abs(n.y)) * size, abs(n.z) * 0.002 + (1 - abs(n.z)) * size]
    c = Vector(p) + n * 0.001
    box(f"LAB_tab_{pid}", c - Vector(thin) / 2, c + Vector(thin) / 2, TAB, bevel=0, c=LAB)
    mark(pid, Vector(p) + n * 0.006)
    if label: text(f"LAB_lbl_{pid}", label, Vector(p) + n * 0.003 + Vector((0, 0, size * 1.6)), size * 0.9, ink, rot)

def wire(name, pts, colour="black", r=0.0018, sag=0.0):
    return L.pipe(name, [Vector(q) for q in pts], r, WIRE[colour], c=C, verts=8, sag=sag)

def gold(key, name, loc, yaw=0.0, height=None, width=None):
    """A gold asset, scaled so its height (or width) matches the size this unit's part really is, its footprint centred
    on loc and its bottom at loc's z."""
    (x0, y0, z0), (x1, y1, z1) = G.manifest(key)["bbox"]
    k = height / (z1 - z0) if height else width / max(x1 - x0, y1 - y0) if width else 1.0
    a = math.radians(yaw)
    cx, cy = (x0 + x1) / 2 * k, (y0 + y1) / 2 * k
    rx, ry = cx * math.cos(a) - cy * math.sin(a), cx * math.sin(a) + cy * math.cos(a)
    origin = (loc[0] - rx, loc[1] - ry, loc[2] - z0 * k)
    return G.place(key, name, loc=origin, yaw_deg=yaw, scale=k, coll=C)

# ------------------------------------------------------------------ the kitchen
box("kitchen_floor", (-4.2, -4.8, -0.02), (4.2, 3.0, 0.0), TILE, bevel=0)
box("kitchen_wall_back", (-4.2, 2.6, 0), (4.2, 2.7, 3.4), FRP, bevel=0)
box("kitchen_wall_left", (-3.3, -4.8, 0), (-3.2, 2.7, 3.4), FRP, bevel=0)
box("kitchen_ceiling", (-4.2, -4.8, 3.4), (4.2, 3.0, 3.46), CEIL, bevel=0)
# Cove base along the walls.
box("cove_back", (-4.2, 2.57, 0), (4.2, 2.6, 0.12), RUBBER, bevel=0.003)
box("cove_left", (-3.2, -4.8, 0), (-3.17, 2.6, 0.12), RUBBER, bevel=0.003)
# Ceiling lights (vapor-tight fixtures) and their light.
for i, (x, y) in enumerate(((-1.2, -1.6), (1.6, -1.6), (-1.2, -3.6), (1.6, -3.6))):
    box(f"ceiling_fixture_{i}", (x - 0.6, y - 0.12, 3.33), (x + 0.6, y + 0.12, 3.4), L.mat_plastic(f"WI_lens_{i}", (0.9, 0.9, 0.88), rough=0.3), bevel=0.01)
    L.add_light({"name": f"WI_ceiling_light_{i}", "type": "AREA", "loc": (x, y, 3.3), "rot": (0, 0, 0), "energy": 110, "size": 1.2, "size_y": 0.24, "kelvin": 4300, "preset": "ALL"}, c=C)
# A stainless prep table and a wire shelf on the right.
box("prep_top", (2.0, -1.9, 0.86), (3.6, -1.2, 0.9), STAINLESS)
box("prep_undershelf", (2.05, -1.85, 0.22), (3.55, -1.25, 0.24), STAINLESS)
for x in (2.05, 3.55):
    for y in (-1.85, -1.25):
        cyl(f"prep_leg_{x}_{y}", (x, y, 0), (x, y, 0.86), 0.018, STAINLESS)
for i, z in enumerate((0.25, 0.75, 1.25, 1.75)):
    box(f"shelf_wire_{i}", (2.6, 1.9, z), (3.8, 2.45, z + 0.02), GALV, bevel=0)
for x in (2.62, 3.78):
    for y in (1.92, 2.43):
        cyl(f"shelf_post_{x}_{y}", (x, y, 0), (x, y, 1.85), 0.012, GALV)
for i in range(5):
    x = 2.7 + 0.22 * i
    box(f"shelf_case_{i}", (x, 2.0, 0.27), (x + 0.2, 2.35, 0.27 + 0.18 + 0.03 * (i % 2)), CARD)

# ------------------------------------------------------------------ the box
X0, X1, Y0, Y1, ZT = -1.6, 1.4, 0.0, 2.4, 2.4
T = 0.1
box("box_front_left", (X0, Y0, 0), (-1.12, Y0 + T, ZT), PANEL)
box("box_front_right", (-0.22, Y0, 0), (X1, Y0 + T, ZT), PANEL)
box("box_front_header", (-1.12, Y0, 2.06), (-0.22, Y0 + T, ZT), PANEL)
box("box_left", (X0, Y0, 0), (X0 + T, Y1, ZT), PANEL)
box("box_right", (X1 - T, Y0, 0), (X1, Y1, ZT), PANEL)
box("box_back", (X0, Y1 - T, 0), (X1, Y1, ZT), PANEL)
box("box_floor", (X0, Y0, 0), (X1, Y1, 0.1), L.mat_painted("WI_box_floor", (0.5, 0.5, 0.5), rough=0.5, scuff=0.8, dust=0.4))
box("box_roof_left", (X0, Y0, ZT - T), (-0.02, Y1, ZT), PANEL)
box("box_roof_right", (1.22, Y0, ZT - T), (X1, Y1, ZT), PANEL)
box("box_roof_front", (-0.02, Y0, ZT - T), (1.22, 0.48, ZT), PANEL)
box("box_roof_back", (-0.02, 1.52, ZT - T), (1.22, Y1, ZT), PANEL)
# Panel seams (cam-lock joints) every 1.15 m on the front and sides.
for x in (-0.22 + 0.0, 0.6):
    box(f"seam_front_{x}", (x - 0.002, -0.002, 0.1), (x + 0.002, 0.0, ZT), RUBBER, bevel=0)
# The door: stainless frame, the door slab (closed), gasket, handle, hinges, kick plate.
box("door_frame_l", (-1.16, -0.012, 0.1), (-1.12, Y0 + T, 2.1), STAINLESS)
box("door_frame_r", (-0.22, -0.012, 0.1), (-0.18, Y0 + T, 2.1), STAINLESS)
box("door_frame_top", (-1.16, -0.012, 2.06), (-0.18, Y0 + T, 2.1), STAINLESS)
box("door_slab", (-1.115, -0.06, 0.11), (-0.225, 0.0, 2.055), PANEL)
box("door_gasket_bottom", (-1.11, -0.004, 0.11), (-0.23, 0.0, 0.125), RUBBER, bevel=0)
box("door_kick", (-1.115, -0.064, 0.11), (-0.225, -0.06, 0.5), STAINLESS, bevel=0.001)
for z in (0.4, 1.7):
    box(f"door_hinge_{z}", (-1.2, -0.08, z), (-1.1, -0.04, z + 0.14), STAINLESS)
box("door_latch_body", (-0.36, -0.11, 1.0), (-0.24, -0.06, 1.16), STAINLESS)
cyl("door_handle", (-0.34, -0.13, 1.08), (-0.26, -0.13, 1.08), 0.012, STAINLESS)
box("door_strike", (-0.22, -0.03, 1.02), (-0.17, 0.0, 1.14), STAINLESS)
# A strip-curtain rail inside would hide the box; leave it out. The door frame heater's junction box above the door.
box("door_heater_jbox", (-0.78, -0.04, 2.16), (-0.58, 0.0, 2.3), GALV)
lug("df1", (-0.72, -0.04, 2.23), (0, -1, 0), "1", 0.008)
lug("df2", (-0.64, -0.04, 2.23), (0, -1, 0), "2", 0.008)
mark("lkFrame", (-0.2, -0.03, 1.6))
mark("lkGasket", (-0.66, -0.07, 0.16))
mark("lkDoor", (-0.66, -0.07, 1.4))
mark("kitchen", (0.7, -0.5, 1.3))
# The controller's display beside the door (a remote display): a black bezel and a dark LCD.
box("display_bezel", (0.0, -0.025, 1.48), (0.16, 0.0, 1.56), BLACK, bevel=0.004)
box("display_lcd", (0.02, -0.027, 1.495), (0.14, -0.025, 1.545), LCD, bevel=0)
for i in range(4):
    cyl(f"display_key_{i}", (0.02 + 0.04 * i, -0.027, 1.468), (0.02 + 0.04 * i, -0.022, 1.468), 0.006, RUBBER)
mark("display", (0.08, -0.03, 1.52))
# The display's cable runs up the box front, over the roof edge and along the roof into the unit's control box.
wire("display_cable", [(0.08, -0.003, 1.56), (0.08, -0.003, 2.39), (0.08, 0.02, 2.406), (0.08, 0.46, 2.406), (0.08, 0.52, 2.44)], "black", 0.003)

# ------------------------------------------------------------------ the top-mount unit (condensing section, on the roof)
UX0, UX1, UY0, UY1, UZ0, UZ1 = 0.0, 1.2, 0.5, 1.5, ZT, ZT + 0.62
box("unit_base", (UX0, UY0, UZ0), (UX1, UY1, UZ0 + 0.04), GALV)
box("unit_back", (UX0, UY1 - 0.02, UZ0), (UX1, UY1, UZ1), UNIT)
box("unit_left", (UX0, UY0, UZ0), (UX0 + 0.02, UY1, UZ1), UNIT)
box("unit_top", (UX0, UY0, UZ1 - 0.02), (UX1, UY1, UZ1), UNIT)
# The service panel on the front, louvred; the service views take it off (shoot_wi.py hides "unit_front_panel").
box("unit_front_panel", (UX0, UY0 - 0.012, UZ0), (UX1 - 0.2, UY0, UZ1), UNIT)
for i in range(10):
    z = UZ0 + 0.1 + 0.045 * i
    box(f"unit_front_panel_louver_{i}", (UX0 + 0.55, UY0 - 0.02, z), (UX1 - 0.24, UY0 - 0.012, z + 0.012), UNIT)
# Condenser coil at the right end, its fan pulling air out through a guard on the right.
box("cond_coil", (UX1 - 0.11, UY0 + 0.05, UZ0 + 0.05), (UX1 - 0.03, UY1 - 0.05, UZ1 - 0.05), FIN, bevel=0)
box("cond_coil_frame_t", (UX1 - 0.12, UY0 + 0.04, UZ1 - 0.06), (UX1 - 0.02, UY1 - 0.04, UZ1 - 0.04), GALV)
box("cond_coil_frame_b", (UX1 - 0.12, UY0 + 0.04, UZ0 + 0.04), (UX1 - 0.02, UY1 - 0.04, UZ0 + 0.06), GALV)
box("cond_shroud", (UX1 - 0.2, UY0 + 0.08, UZ0 + 0.06), (UX1 - 0.12, UY1 - 0.08, UZ1 - 0.06), GALV)
cond_fan = gold("condenser_fan_motor@gold_v2", "cond_fan", (UX1 - 0.3, (UY0 + UY1) / 2, UZ0 + 0.08), yaw=0, width=0.46)
# The gold fan is built blowing up (a condenser on a slab); here it lies on its side, blowing out through the coil (+x).
from mathutils import Matrix
fmn, fmx = G.bbox_world(cond_fan)
fc = (fmn + fmx) / 2
cond_fan["root"].matrix_world = Matrix.Translation(Vector((UX1 - 0.3, (UY0 + UY1) / 2, (UZ0 + UZ1) / 2))) @ Matrix.Rotation(math.radians(90), 4, "Y") @ Matrix.Translation(-fc) @ cond_fan["root"].matrix_world
cfx = UX1 - 0.34
box("cond_fan_jbox", (cfx - 0.04, UY0 + 0.18, UZ0 + 0.06), (cfx + 0.04, UY0 + 0.24, UZ0 + 0.14), GALV)
lug("cf1", (cfx - 0.015, UY0 + 0.18, UZ0 + 0.11), (0, -1, 0), "1")
lug("cf2", (cfx + 0.015, UY0 + 0.18, UZ0 + 0.11), (0, -1, 0), "2")
mark("ampCondFan", (cfx - 0.06, UY0 + 0.2, UZ0 + 0.18))
mark("lkCondFan", (cfx, (UY0 + UY1) / 2 - 0.1, UZ0 + 0.42))
mark("lkCondCoil", (UX1 - 0.08, UY0 + 0.3, UZ1 - 0.16))

# The compressor in the middle on its rubber feet, its terminal cover off.
# A hermetic compressor: welded shell with a domed top, mounting plate on rubber grommets, terminal box on the front.
CPX, CPY, CPR, CPH = 0.52, 1.0, 0.105, 0.34
SHELL = L.mat_painted("WI_comp_shell", (0.06, 0.07, 0.06), rough=0.45, scuff=0.5, dust=0.5, chips=0.15)
box("comp_plate", (CPX - 0.15, CPY - 0.13, UZ0 + 0.04), (CPX + 0.15, CPY + 0.13, UZ0 + 0.05), SHELL)
for dx in (-0.12, 0.12):
    for dy in (-0.1, 0.1):
        cyl(f"comp_grommet_{dx}_{dy}", (CPX + dx, CPY + dy, UZ0 + 0.05), (CPX + dx, CPY + dy, UZ0 + 0.065), 0.014, RUBBER)
cyl("comp_shell", (CPX, CPY, UZ0 + 0.065), (CPX, CPY, UZ0 + 0.065 + CPH - CPR * 0.6), CPR, SHELL, verts=48)
dome = L.sphere("comp_dome", (CPX, CPY, UZ0 + 0.065 + CPH - CPR * 0.6), CPR, SHELL, c=C)
dome.scale = (1, 1, 0.6)
cyl("comp_weld_band", (CPX, CPY, UZ0 + 0.065 + 0.2), (CPX, CPY, UZ0 + 0.065 + 0.212), CPR + 0.003, SHELL, verts=48)
cmn = Vector((CPX - CPR, CPY - CPR, UZ0 + 0.065)); cmx = Vector((CPX + CPR, CPY + CPR, UZ0 + 0.065 + CPH))
ccx, ccy = CPX, CPY - CPR
tz = cmn.z + 0.2
box("comp_terminal_plate", (ccx - 0.05, ccy - 0.012, tz - 0.035), (ccx + 0.05, ccy + 0.004, tz + 0.035), BLACK)
for pid, dx, dz, lab in (("cmc", 0.0, 0.016, "C"), ("cmr", -0.025, -0.014, "R"), ("cms", 0.025, -0.014, "S")):
    lug(pid, (ccx + dx, ccy - 0.013, tz + dz), (0, -1, 0), lab, 0.008)
mark("ampCommon", (ccx + 0.0, ccy - 0.06, tz + 0.06))
mark("suctionLine", (ccx - 0.13, cmn.y + 0.05, cmn.z + 0.3))
# The overload on the common lead, the run and start capacitors on the left wall's bracket.
ovl = gold("overload_protector@gold_v1", "overload", (ccx - 0.12, ccy - 0.06, UZ0 + 0.07))
lug("ol1", (ccx - 0.135, ccy - 0.085, UZ0 + 0.095), (0, -1, 0), "1")
lug("ol2", (ccx - 0.105, ccy - 0.085, UZ0 + 0.095), (0, -1, 0), "2")
rcap = gold("run_capacitor@gold_v2", "run_cap", (0.12, UY0 + 0.18, UZ0 + 0.06))
rmn, rmx = G.bbox_world(rcap)
lug("rca", ((rmn.x + rmx.x) / 2 - 0.012, rmn.y - 0.001, rmx.z - 0.01), (0, -1, 0), "R")
lug("rcb", ((rmn.x + rmx.x) / 2 + 0.012, rmn.y - 0.001, rmx.z - 0.01), (0, -1, 0), "S")
scx = 0.24
cyl("start_cap", (scx, UY0 + 0.18, UZ0 + 0.06), (scx, UY0 + 0.18, UZ0 + 0.18), 0.028, BLACK)
cyl("start_cap_top", (scx, UY0 + 0.18, UZ0 + 0.18), (scx, UY0 + 0.18, UZ0 + 0.186), 0.024, RUBBER)
lug("sca", (scx - 0.01, UY0 + 0.152, UZ0 + 0.17), (0, -1, 0), "1")
lug("scb", (scx + 0.01, UY0 + 0.152, UZ0 + 0.17), (0, -1, 0), "2")
mark("lkStartCap", (scx, UY0 + 0.14, UZ0 + 0.12))
# Refrigerant lines: discharge to the coil, liquid back through the drier and sight glass, suction from the evaporator.
dis = [(ccx + 0.06, cmn.y + 0.12, cmx.z - 0.03), (ccx + 0.06, cmn.y + 0.12, cmx.z + 0.05), (UX1 - 0.13, cmn.y + 0.12, cmx.z + 0.05)]
L.pipe("discharge_line", [Vector(q) for q in dis], 0.0064, COPPER, c=C)
liq = [(UX1 - 0.13, UY0 + 0.12, UZ0 + 0.1), (0.62, UY0 + 0.12, UZ0 + 0.1), (0.62, UY0 + 0.12, UZ0 + 0.03), (0.62, UY0 + 0.4, UZ0 - 0.2)]
L.pipe("liquid_line", [Vector(q) for q in liq], 0.0048, COPPER, c=C)
suc = [(0.4, UY0 + 0.4, UZ0 - 0.2), (0.4, UY0 + 0.25, UZ0 + 0.06), (ccx - 0.13, UY0 + 0.25, UZ0 + 0.06), (ccx - 0.13, cmn.y + 0.05, cmn.z + 0.28)]
L.pipe("suction_line_insul", [Vector(q) for q in suc], 0.016, ARMAFLEX, c=C)
drier = gold("filter_drier@gold_v2", "drier", (0.88, UY0 + 0.12, UZ0 + 0.07))
mark("lkDrier", (0.86, UY0 + 0.09, UZ0 + 0.12))
sight = gold("sight_glass@gold_v2", "sight_glass", (0.72, UY0 + 0.12, UZ0 + 0.086))
mark("lkSight", (0.7, UY0 + 0.09, UZ0 + 0.12))
mark("liquidLine", (0.78, UY0 + 0.1, UZ0 + 0.1))
hps = gold("pressure_switch@gold_v1", "high_pressure_switch", (ccx + 0.22, cmn.y + 0.04, UZ0 + 0.3))
hmn, hmx = G.bbox_world(hps)
lug("hp1", ((hmn.x + hmx.x) / 2 - 0.01, hmn.y - 0.001, (hmn.z + hmx.z) / 2), (0, -1, 0), "1")
lug("hp2", ((hmn.x + hmx.x) / 2 + 0.01, hmn.y - 0.001, (hmn.z + hmx.z) / 2), (0, -1, 0), "2")
# Gauge ports (Schrader valves with caps) on the suction and discharge lines.
for pid, p in (("suction", (ccx - 0.13, UY0 + 0.25, UZ0 + 0.13)), ("discharge", (ccx + 0.06, cmn.y + 0.06, cmx.z + 0.05))):
    cyl(f"port_{pid}", p, (p[0], p[1] - 0.04, p[2]), 0.006, L.mat_brass("WI_brass"))
    cyl(f"port_{pid}_cap", (p[0], p[1] - 0.04, p[2]), (p[0], p[1] - 0.055, p[2]), 0.007, WIRE["blue" if pid == "suction" else "red"])
    mark(pid, (p[0], p[1] - 0.06, p[2]))

# The control box at the front left: terminal block, controller, two contactors.
EX0, EX1, EZ0, EZ1, EY = 0.04, 0.5, UZ0 + 0.22, UZ1 - 0.04, UY0 + 0.02
GALV_Q = L.mat_galvanized("WI_galv_quiet", tone=(0.6, 0.61, 0.63), rough=0.4, spangle=2.4, dust=0.3)
box("ctrl_box_back", (EX0, EY + 0.1, EZ0), (EX1, EY + 0.11, EZ1), GALV_Q)
box("ctrl_box_floor", (EX0, EY, EZ0), (EX1, EY + 0.11, EZ0 + 0.01), GALV_Q)
box("ctrl_box_side", (EX1 - 0.01, EY, EZ0), (EX1, EY + 0.11, EZ1), GALV_Q)
by = EY + 0.098
# The supply terminal, bottom left: a two-pole power block (black base, barriers between the poles, tinned box lugs with
# their set screws facing out, the wires entering from below) and a copper ground lug with its green screw on the panel.
TIN = TAB
COPPER = L.mat_copper("WI_lug_copper", patina=0.08)
GREEN_SCREW = L.mat_plastic("WI_ground_green", (0.06, 0.4, 0.1), rough=0.35, dust=0.0)
box("tb_base", (EX0 + 0.022, by - 0.016, EZ0 + 0.026), (EX0 + 0.093, by, EZ0 + 0.074), BLOCK)
for k, bx in enumerate((EX0 + 0.0225, EX0 + 0.0575, EX0 + 0.0925)):
    box(f"tb_barrier_{k}", (bx - 0.0015, by - 0.027, EZ0 + 0.026), (bx + 0.0015, by - 0.016, EZ0 + 0.074), BLOCK)
for pid, x, lab in (("tb1", EX0 + 0.04, "L1"), ("tb2", EX0 + 0.075, "L2")):
    box(f"tb_lug_{pid}", (x - 0.0075, by - 0.024, EZ0 + 0.036), (x + 0.0075, by - 0.016, EZ0 + 0.056), TIN, bevel=0.0008)
    cyl(f"tb_screw_{pid}", (x, by - 0.024, EZ0 + 0.046), (x, by - 0.0265, EZ0 + 0.046), 0.0042, TIN, verts=32)
    box(f"tb_slot_{pid}", (x - 0.0035, by - 0.0268, EZ0 + 0.0455), (x + 0.0035, by - 0.0262, EZ0 + 0.0465), BLACK, bevel=0)
    text(f"LAB_lbl_{pid}", lab, Vector((x, by - 0.0162, EZ0 + 0.065)), 0.0075, INK, FRONT)
    text(f"tb_rating_{pid}", "85A 600V", Vector((x, by - 0.0162, EZ0 + 0.031)), 0.0026, INK, FRONT)
    mark(pid, (x, by - 0.03, EZ0 + 0.046))
gx = EX0 + 0.115
box("gnd_lug_base", (gx - 0.009, by - 0.003, EZ0 + 0.032), (gx + 0.009, by, EZ0 + 0.06), TIN, bevel=0.0006)
box("gnd_lug_body", (gx - 0.006, by - 0.012, EZ0 + 0.036), (gx + 0.006, by - 0.003, EZ0 + 0.05), COPPER, bevel=0.0008)
cyl("gnd_screw", (gx, by - 0.012, EZ0 + 0.043), (gx, by - 0.0155, EZ0 + 0.043), 0.004, GREEN_SCREW, verts=32)
box("gnd_slot", (gx - 0.003, by - 0.0158, EZ0 + 0.0425), (gx + 0.003, by - 0.0152, EZ0 + 0.0435), BLACK, bevel=0)
text("LAB_lbl_gnd", "GND", Vector((gx, by - 0.0032, EZ0 + 0.055)), 0.0055, INK, FRONT)
mark("gnd", (gx, by - 0.019, EZ0 + 0.043))
wire("supply_gnd", [(gx, by - 0.008, EZ0 + 0.036), (gx, by - 0.008, EZ0 + 0.0), (EX0 + 0.06, 0.9, UZ0 + 0.116), (UX0 + 0.035, 0.9, UZ0 + 0.116)], "green", 0.0028)
mark("ampLine", (EX0 + 0.04, by - 0.05, EZ0 + 0.015))
# The supply comes up through a liquid-tight conduit: from the kitchen's panel along the box's roof into the unit's
# left side, then to the terminal block.
CONDUIT = L.mat_plastic("WI_liquidtight", (0.22, 0.23, 0.25), rough=0.5, dust=0.3)
cz = UZ0 + 0.1
L.pipe("supply_conduit", [Vector(q) for q in ((X0 + 0.05, 0.9, 0.1), (X0 + 0.05, 0.9, ZT + 0.012), (X0 + 0.12, 0.9, ZT + 0.012), (UX0 - 0.03, 0.9, ZT + 0.012), (UX0 - 0.03, 0.9, cz), (UX0 + 0.03, 0.9, cz))], 0.011, CONDUIT, c=C, verts=12)
cyl("supply_conduit_fitting", (UX0 - 0.005, 0.9, cz), (UX0 + 0.035, 0.9, cz), 0.016, GALV)
wire("supply_l1", [(EX0 + 0.04, by - 0.01, EZ0 + 0.03), (EX0 + 0.04, by - 0.01, EZ0 - 0.02), (EX0 + 0.04, 0.9, cz), (UX0 + 0.035, 0.9, cz)], "black", 0.003)
wire("supply_l2", [(EX0 + 0.075, by - 0.01, EZ0 + 0.03), (EX0 + 0.075, by - 0.01, EZ0 - 0.02), (EX0 + 0.05, 0.9, cz + 0.008), (UX0 + 0.035, 0.9, cz + 0.008)], "red", 0.003)
# The controller, top left: a board-style refrigeration controller on nylon standoffs (lib/pcb.py). Each output (COMP,
# DEF, FAN) has its relay and its C / NO screw terminal along the top; the probes plug in along the bottom (S1 the box
# probe, S2 the defrost probe) beside the probe common screw; the power supply, microcontroller, status LEDs and the
# SET / UP / DOWN buttons fill the middle. The lab's points sit on the NO screws, the probe pins and the common screw.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import pcb
NYLON = L.mat_plastic("WI_nylon", (0.88, 0.87, 0.82), rough=0.45, dust=0.05)
bw, bh, bu0, bz0 = 0.18, 0.13, EX0 + 0.02, EZ1 - 0.15
for (su, sv) in ((0.004, 0.004), (bw - 0.004, 0.004), (0.004, bh - 0.004), (bw - 0.004, bh - 0.004)):
    cyl(f"ctrl_standoff_{su}_{sv}", (bu0 + su, by, bz0 + sv), (bu0 + su, by - 0.0105, bz0 + sv), 0.0032, NYLON, verts=6)
cb = pcb.Board("WI_ctrl", origin=(bu0, by - 0.012, bz0), normal=(0, -1, 0), width=bw, height=bh, collection=C, seed=21)
cb.traces(60)
cb.bus(0.085, 0.056, 0.03, n=5); cb.bus(0.1, 0.03, 0.012, n=4, along="v")
cb.screws()
outs = {}
for pid, u, name, (rw, rd, rh, rating, body) in (("k1", 0.012, "COMP", (0.029, 0.016, 0.02, "30A 277VAC", "relay_blue")),
                                                ("k2", 0.075, "DEF", (0.024, 0.015, 0.018, "20A 250VAC", "relay_blue")),
                                                ("k3", 0.135, "FAN", (0.0155, 0.0102, 0.0122, "10A 250VAC", "relay_black"))):
    pts = cb.screw_terminal(u, 0.112, 2, ref=" ", labels=["C", "NO"], pitch=0.0095)
    cb.label(name, u + 0.0215, 0.116, 0.0042, align="LEFT")
    cb.relay(u + 0.0095 - rw / 2, 0.1 - rd, w=rw, d=rd, h=rh, ref=f"K{pid[1]}", body=body, rating=rating)
    outs[pid] = pts[1]
    # the output wires leave the top of the terminal and run behind the board (C fed from L1 in black, NO to the load)
    for k, (pt, colour) in enumerate(zip(pts, ("black", {"k1": "blue", "k2": "orange", "k3": "yellow"}[pid]))):
        x = u + 0.0095 * (k + 0.5)
        cb._wire(f"ctrl_out_{pid}_{k}", [cb.P(x, 0.12, 0.006), cb.P(x, 0.126, 0.009), cb.P(x + 0.002, 0.134, -0.006)], 0.0011, cb.M[f"wire_{colour}"])
pw = cb.screw_terminal(0.004, 0.06, 2, ref=" ", labels=["L1", "L2"], pitch=0.0095)
cb.label("POWER 208-240V", 0.0135, 0.0745, 0.0022)
for k, (pt, colour) in enumerate(zip(pw, ("black", "red"))):
    cb._wire(f"ctrl_power_{colour}", [pt, cb.P(0.004 + 0.0095 * (k + 0.5), 0.064, 0.016), cb.P(-0.006, 0.066 - 0.003 * k, 0.01), cb.P(-0.012, 0.05 - 0.004 * k, -0.01)], 0.0011, cb.M[f"wire_{colour}"])
cb.fuse(0.03, 0.062, ref="F1", rating="T1A 250V")
cb.transformer(0.004, 0.032, ref="T1")
cb.elcap(0.035, 0.04, 0.005, 0.012, ref="C1", rating="1000uF 25V")
cb.regulator_on_heatsink(0.05, 0.035, ref="IC2", part="7812")
cb.qfp(0.085, 0.036, size=0.014, ref="U1", part="R5F100")
cb.crystal(0.103, 0.05, ref="X1")
cb.ic(0.103, 0.038, pins=8, ref="U2", part="24C16")
cb.ic(0.123, 0.034, pins=16, ref="U3", part="ULN2003")
for k, (name, mat) in enumerate((("COMP", "led_green"), ("DEF", "led_red"), ("FAN", "led_green"), ("ALM", "led_red"))):
    cb.led(0.124 + 0.013 * k, 0.074, mat, ref=name)
for k, name in enumerate(("SET", "UP", "DOWN")):
    u = 0.127 + 0.016 * k
    cb.box("button_base", u - 0.003, 0.052, 0.006, 0.006, 0.0035, cb.M["tin"])
    cb.cyl("button_cap", u, 0.055, 0.0021, 0.0025, cb.M["black"], h0=0.0035)
    cb.label(name, u, 0.0475, 0.0017)
cb.smd_field(0.055, 0.06, 0.03, 0.015, count=16)
cb.smd_field(0.075, 0.024, 0.04, 0.008, count=14)
cb.smd_field(0.004, 0.022, 0.025, 0.007, count=8)
cb.axial(0.03, 0.03, ref="R1", bands=("brown", "black", "orange", "gold"))
cb.disc(0.07, 0.055, ref="C4")
cb.label("REFRIGERATION CONTROL  REV 3", 0.054, 0.106, 0.0018)
s1 = cb.connector(0.03, 0.008, 2, ref="CN3", name="S1 PROBE", pitch=0.00396, wires=["white", "black"], wire_len=0.03, wire_drop=True)
s2 = cb.connector(0.075, 0.008, 2, ref="CN4", name="S2 PROBE", pitch=0.00396, wires=["white", "black"], wire_len=0.03, wire_drop=True)
com = cb.screw_terminal(0.118, 0.006, 1, ref=" ", labels=["COM"], pitch=0.0095)
cb.connector(0.145, 0.008, 4, ref="CN5", name="DISPLAY", wires=["red", "black", "white", "blue"], wire_len=0.03, wire_drop=True)
fwd = Vector((0, -0.002, 0))
for pid, pt in (("k1", outs["k1"]), ("k2", outs["k2"]), ("k3", outs["k3"]), ("s1", s1[0]), ("s2", s2[0]), ("gn", com[0])):
    mark(pid, pt + fwd)
# The compressor contactor (right) and the defrost contactor (middle).
cc = gold("contactor@gold_v2", "comp_contactor", (EX0 + 0.36, by - 0.045, EZ0 + 0.06), yaw=0)
dc = gold("contactor@gold_v2", "defrost_contactor", (EX0 + 0.24, by - 0.045, EZ0 + 0.06), yaw=0)
# The gold contactor's printed coil rating reads 24 V; these coils are 208 V, so that print is left off.
for o in cc["objects"] + dc["objects"]:
    if "__CoilMark" in o.name: o.hide_render = True; o.hide_viewport = True
for name, g, coil, lineT, loads in (("cc", cc, ("cca", "ccb"), ("ct1", "ct2"), ("T1", "T2")), ("dc", dc, ("dca", "dcb"), ("dh", "dn"), ("HOT", "L2"))):
    mn, mx = G.bbox_world(g)
    cx, fy = (mn.x + mx.x) / 2, mn.y - 0.002
    lug(coil[0], (cx - 0.02, fy, (mn.z + mx.z) / 2), (0, -1, 0), "A1" if name == "cc" else "A1", 0.006)
    lug(coil[1], (cx + 0.02, fy, (mn.z + mx.z) / 2), (0, -1, 0), "A2", 0.006)
    lug(lineT[0], (cx - 0.016, fy, mn.z + 0.012), (0, -1, 0), loads[0], 0.006)
    lug(lineT[1], (cx + 0.016, fy, mn.z + 0.012), (0, -1, 0), loads[1], 0.006)
    if name == "cc": mark("lkContactor", (cx, fy - 0.01, mx.z - 0.01))
    else: mark("ampHeaters", (cx - 0.016, fy - 0.03, mn.z - 0.02))

# ------------------------------------------------------------------ the evaporator, hanging inside the box
VX0, VX1, VY0, VY1, VZ0, VZ1 = 0.04, 1.16, 0.62, 1.38, ZT - T - 0.36, ZT - T
box("evap_housing_top", (VX0, VY0, VZ1 - 0.02), (VX1, VY1, VZ1), UNIT)
box("evap_housing_left", (VX0, VY0, VZ0 + 0.06), (VX0 + 0.015, VY1, VZ1), UNIT)
box("evap_housing_right", (VX1 - 0.015, VY0, VZ0 + 0.06), (VX1, VY1, VZ1), UNIT)
box("evap_coil", (VX0 + 0.19, VY0 + 0.46, VZ0 + 0.07), (VX1 - 0.03, VY0 + 0.6, VZ1 - 0.03), FIN, bevel=0)
# The fan panel on the +y side (blowing toward the back of the box), one fan behind a guard.
# The fan panel covers the right of the +y face; the left is an access panel, off for service, showing the coil's leaving
# face, the defrost probe's clip, the heater rods' ends and the heater limit.
box("evap_fan_panel", (0.5, VY1 - 0.02, VZ0 + 0.06), (VX1, VY1, VZ1), UNIT)
box("evap_access_frame_l", (VX0 + 0.17, VY1 - 0.02, VZ0 + 0.06), (VX0 + 0.19, VY1, VZ1), UNIT)
box("evap_access_panel_off", (X0 + 0.2, Y1 - 0.2, 0.1), (X0 + 0.6, Y1 - 0.18, 0.46), UNIT)
CF = VY0 + 0.6    # the coil's leaving (+y) face
fcx, fcz = (0.5 + VX1) / 2, (VZ0 + VZ1) / 2 + 0.03
cyl("evap_fan_ring", (fcx, VY1, fcz), (fcx, VY1 + 0.01, fcz), 0.14, GALV, verts=48)
for k in range(6):
    a = k * math.pi / 3
    L.pipe(f"evap_fan_guard_{k}", [Vector((fcx, VY1 + 0.014, fcz)), Vector((fcx + 0.135 * math.cos(a), VY1 + 0.014, fcz + 0.135 * math.sin(a)))], 0.0015, GALV, c=C, verts=6)
for k in range(1, 4):
    L.pipe(f"evap_fan_guard_ring_{k}", [Vector((fcx + 0.045 * k * math.cos(t / 24 * 2 * math.pi), VY1 + 0.014, fcz + 0.045 * k * math.sin(t / 24 * 2 * math.pi))) for t in range(25)], 0.0012, GALV, c=C, verts=6, caps=False)
cyl("evap_fan_motor", (fcx, VY1 - 0.12, fcz), (fcx, VY1 - 0.02, fcz), 0.045, BLACK)
for k in range(4):
    a = k * math.pi / 2 + 0.4
    box(f"evap_fan_blade_{k}", (fcx - 0.02, VY1 - 0.01, fcz - 0.004), (fcx + 0.11, VY1 - 0.005, fcz + 0.004), GALV, bevel=0).rotation_euler = (0, -a, 0)
mark("lkEvapFan", (fcx, VY1 + 0.04, fcz))
mark("boxAir", (VX0 + 0.55, (VY0 + VY1) / 2, VZ0 - 0.04))
mark("coil", (VX0 + 0.2, CF + 0.02, VZ0 + 0.2))
mark("lkEvapCoil", (VX0 + 0.3, CF + 0.02, VZ0 + 0.13))
# The drain pan under the coil, its drain line out through the side of the box with the heater wrapped on it.
box("drain_pan", (VX0, VY0, VZ0), (VX1, VY1, VZ0 + 0.06), GALV)
drain = [(VX1 - 0.06, VY0 + 0.05, VZ0), (VX1 - 0.06, VY0 + 0.05, VZ0 - 0.06), (X1 - 0.11, VY0 + 0.05, VZ0 - 0.12), (X1 - 0.11, VY0 + 0.05, 0.6)]
L.pipe("drain_line", [Vector(q) for q in drain], 0.011, L.mat_plastic("WI_pvc", (0.86, 0.86, 0.84), rough=0.4), c=C)
L.pipe("drain_heater_wrap", [Vector((X1 - 0.11 + 0.013 * math.cos(t * 0.9), VY0 + 0.05 + 0.013 * math.sin(t * 0.9), VZ0 - 0.16 - 0.025 * t)) for t in range(40)], 0.0018, WIRE["black"], c=C, verts=6, caps=False)
mark("lkDrain", (X1 - 0.14, VY0 + 0.05, VZ0 - 0.3))
# The evaporator's junction box on its +y face at the left end (fan, heaters, limit, drain heater), beside the access
# opening; its terminals face the back of the box.
JX0, JX1, JY = VX0 + 0.01, VX0 + 0.17, VY1
box("evap_jbox", (JX0, JY - 0.01, VZ0 + 0.07), (JX1, JY + 0.05, VZ1 - 0.02), GALV)
BACKF = (math.radians(90), 0, math.pi)
for pid, i, lab in (("ef1", 0, "FAN1"), ("ef2", 1, "FAN2"), ("hl1", 2, "LIM1"), ("hl2", 3, "LIM2")):
    lug(pid, (JX0 + 0.025 + 0.037 * i, JY + 0.051, VZ1 - 0.08), (0, 1, 0), lab, 0.006, rot=BACKF)
for pid, i, lab in (("hb", 0, "HTR"), ("h1a", 1, "H1"), ("dnE", 2, "HTR L2"), ("dr1", 3, "DRN1")):
    lug(pid, (JX0 + 0.025 + 0.037 * i, JY + 0.051, VZ0 + 0.2), (0, 1, 0), lab, 0.006, rot=BACKF)
lug("dr2", (JX0 + 0.025 + 0.037 * 3, JY + 0.051, VZ0 + 0.13), (0, 1, 0), "DRN2", 0.006, rot=BACKF)
mark("ampEvapFan", (JX0 + 0.02, JY + 0.08, VZ1 - 0.12))
# The ceiling closes around the housing (a trim ring over the roof opening).
box("evap_ceiling_trim", (-0.02, 0.48, ZT - T - 0.012), (1.22, 1.52, ZT - T - 0.002), UNIT)
# The heater limit (a klixon disc) clipped on the coil's end sheet, the three heater rods' ends below it.
cyl("heater_limit", (VX0 + 0.27, CF, VZ1 - 0.07), (VX0 + 0.27, CF + 0.012, VZ1 - 0.07), 0.012, STAINLESS)
for i in range(3):
    z = VZ0 + 0.1 + 0.07 * i
    cyl(f"heater_rod_{i}", (VX0 + 0.19, CF + 0.006, z), (VX1 - 0.04, CF + 0.006, z), 0.0045, STAINLESS, verts=12)
mark("lkHeaters", (VX0 + 0.25, CF + 0.02, VZ0 + 0.17))
# The defrost probe clipped to the coil fins, its wire to the controller; the box probe in the air ahead of the coil.
cyl("defrost_probe", (VX0 + 0.2, CF + 0.004, VZ1 - 0.12), (VX0 + 0.25, CF + 0.004, VZ1 - 0.12), 0.003, STAINLESS, verts=12)
box("defrost_probe_clip", (VX0 + 0.215, CF, VZ1 - 0.128), (VX0 + 0.235, CF + 0.008, VZ1 - 0.112), STAINLESS, bevel=0)
wire("defrost_probe_wire", [(VX0 + 0.2, CF + 0.004, VZ1 - 0.12), (VX0 + 0.08, CF + 0.01, VZ1 - 0.08), (VX0 - 0.03, CF - 0.1, VZ1 - 0.06)], "black", 0.0015)
mark("lkProbe", (VX0 + 0.225, CF + 0.02, VZ1 - 0.12))
mark("lkProbeWire", (VX0 + 0.12, CF + 0.02, VZ1 - 0.09))
# The box probe hangs in the air entering the bottom of the coil, its lead's end in a clip under the housing.
box("box_probe_clip", (VX0 + 0.37, VY1 - 0.1, VZ0 - 0.012), (VX0 + 0.43, VY1 - 0.08, VZ0), BLACK)
cyl("box_probe", (VX0 + 0.4, VY1 - 0.09, VZ0 - 0.012), (VX0 + 0.4, VY1 - 0.09, VZ0 - 0.07), 0.003, STAINLESS, verts=12)
lug("pb1", (VX0 + 0.42, VY1 - 0.079, VZ0 - 0.006), (0, 1, 0), "PROBE", 0.007, rot=(math.radians(90), 0, math.pi))
# The TXV on the liquid line where it enters the coil (inside the box, by the left end).
txv = gold("txv@gold_v1", "txv", (VX0 + 0.4, CF + 0.07, VZ1 - 0.13), yaw=0)
# Variant pictures from the evaporator's camera: the coil iced solid (heaters, limit, a loose probe, the door), and the
# drain frozen with ice spilling over the pan onto the floor (the drain line heater).
FROST = bpy.data.materials.new("LAB_frost"); FROST.use_nodes = True
fb = FROST.node_tree.nodes["Principled BSDF"]
fb.inputs["Base Color"].default_value = (0.74, 0.82, 0.9, 1); fb.inputs["Roughness"].default_value = 0.32
if "Subsurface Weight" in fb.inputs: fb.inputs["Subsurface Weight"].default_value = 0.5
if "Subsurface Radius" in fb.inputs: fb.inputs["Subsurface Radius"].default_value = (0.02, 0.03, 0.05)
if "Coat Weight" in fb.inputs: fb.inputs["Coat Weight"].default_value = 0.4
fn = FROST.node_tree.nodes.new("ShaderNodeTexNoise"); fn.inputs["Scale"].default_value = 40; fn.inputs["Detail"].default_value = 10
fbump = FROST.node_tree.nodes.new("ShaderNodeBump"); fbump.inputs["Strength"].default_value = 0.9
FROST.node_tree.links.new(fn.outputs["Fac"], fbump.inputs["Height"]); FROST.node_tree.links.new(fbump.outputs["Normal"], fb.inputs["Normal"])
def ice_lump(name, p0, p1, amp=0.012):
    o = L.box(name, p0, p1, FROST, bevel=0.006, c=LAB)
    tex = bpy.data.textures.new(name + "_tex", "CLOUDS"); tex.noise_scale = 0.025; tex.noise_depth = 4
    sub = o.modifiers.new("sub", "SUBSURF"); sub.levels = 3; sub.render_levels = 3; sub.subdivision_type = "SIMPLE"
    d = o.modifiers.new("disp", "DISPLACE"); d.texture = tex; d.strength = amp; d.mid_level = 0.5
    return o
ice_lump("LAB_variant_ice_coil", (VX0 + 0.19, CF - 0.01, VZ0 + 0.06), (VX1 - 0.03, CF + 0.04, VZ1 - 0.02), amp=0.035)
# Frost grown over the round fan guard: a lumpy disc the guard's shape, its wires still showing through at the edge.
g_ice = L.cyl("LAB_variant_ice_guard", (fcx, VY1 + 0.004, fcz), (fcx, VY1 + 0.022, fcz), 0.13, FROST, verts=48, c=LAB)
gt = bpy.data.textures.new("LAB_variant_ice_guard_tex", "CLOUDS"); gt.noise_scale = 0.03; gt.noise_depth = 4
gs = g_ice.modifiers.new("sub", "SUBSURF"); gs.levels = 3; gs.render_levels = 3
gd = g_ice.modifiers.new("disp", "DISPLACE"); gd.texture = gt; gd.strength = 0.012; gd.mid_level = 0.5
ice_lump("LAB_variant_ice_panel", (0.5, VY1 - 0.005, VZ0 + 0.05), (VX1, VY1 + 0.012, VZ0 + 0.1), amp=0.01)
for i in range(6):
    x = 0.55 + 0.1 * i
    L.cyl(f"LAB_variant_ice_icicle_{i}", (x, VY1 + 0.006, VZ0 + 0.06), (x, VY1 + 0.006, VZ0 - 0.03 - 0.03 * ((i * 5) % 3)), 0.007, FROST, verts=8, c=LAB, r2=0.0005)
ice_lump("LAB_variant_ice_pan", (VX0 + 0.19, VY0 + 0.4, VZ0 + 0.04), (VX1 - 0.03, CF + 0.03, VZ0 + 0.08))
ice_lump("LAB_variant_drain_pan", (VX0 + 0.02, VY0 + 0.02, VZ0 + 0.03), (VX1 - 0.02, VY1 - 0.02, VZ0 + 0.075), amp=0.008)
L.pipe("LAB_variant_drain_line", [Vector(q) for q in drain], 0.024, FROST, c=LAB, verts=12)
for i in range(9):
    x = VX0 + 0.1 + 0.12 * i
    L.cyl(f"LAB_variant_drain_icicle_{i}", (x, VY1 + 0.005, VZ0), (x, VY1 + 0.005, VZ0 - 0.05 - 0.04 * ((i * 7) % 3)), 0.008, FROST, verts=8, c=LAB, r2=0.0005)
ice_lump("LAB_variant_drain_floor", (X1 - 0.5, VY0 - 0.3, 0.1), (X1 - 0.11, VY1 + 0.2, 0.125), amp=0.006)

# Product on shelves inside the box (cases of frozen food) and an interior light.
for i in range(6):
    x = X0 + 0.25 + 0.42 * (i % 3)
    box(f"box_shelf_{i}", (x - 0.2, Y1 - 0.62, 0.35 + 0.55 * (i // 3)), (x + 0.2, Y1 - 0.12, 0.37 + 0.55 * (i // 3)), GALV, bevel=0)
    box(f"box_case_{i}", (x - 0.17, Y1 - 0.58, 0.37 + 0.55 * (i // 3)), (x + 0.15, Y1 - 0.2, 0.62 + 0.55 * (i // 3)), CARD)
box("box_light", (-0.9, 1.6, ZT - T - 0.06), (-0.5, 1.75, ZT - T), L.mat_plastic("WI_box_light_lens", (0.92, 0.92, 0.9), rough=0.3), bevel=0.01)
L.add_light({"name": "WI_box_light", "type": "AREA", "loc": (-0.7, 1.67, ZT - T - 0.07), "rot": (0, 0, 0), "energy": 90, "size": 0.4, "size_y": 0.15, "kelvin": 4800, "preset": "ALL"}, c=C)

# ------------------------------------------------------------------ the breaker panel on the left wall
PX, PY, PZ = -3.2, -1.2, 1.25
DEADFRONT = L.mat_painted("WI_deadfront", (0.42, 0.43, 0.43), rough=0.35, scuff=0.3, dust=0.2)
box("panel_tub", (PX, PY - 0.22, PZ - 0.5), (PX + 0.1, PY + 0.22, PZ + 0.5), GALV)
box("panel_deadfront", (PX + 0.1, PY - 0.21, PZ - 0.49), (PX + 0.104, PY + 0.21, PZ + 0.49), DEADFRONT)
# The door, open, swung back against the wall on its left hinge, with the circuit directory inside it.
box("panel_door", (PX + 0.104, PY - 0.64, PZ - 0.49), (PX + 0.11, PY - 0.22, PZ + 0.49), DEADFRONT)
box("panel_directory", (PX + 0.111, PY - 0.58, PZ - 0.25), (PX + 0.112, PY - 0.28, PZ + 0.3), L.mat_greeked_label("WI_panel_directory", header=(0.15, 0.15, 0.15), rows=22, barcode=False), bevel=0)
# The main breaker at the top, the branch breakers in two columns below it, the bus cover strip between them.
box("main_breaker", (PX + 0.104, PY - 0.07, PZ + 0.3), (PX + 0.13, PY + 0.07, PZ + 0.44), BLACK, bevel=0.003)
box("main_breaker_handle", (PX + 0.13, PY - 0.03, PZ + 0.355), (PX + 0.145, PY + 0.03, PZ + 0.385), BLACK, bevel=0.002)
box("bus_cover", (PX + 0.104, PY - 0.006, PZ - 0.2), (PX + 0.12, PY + 0.006, PZ + 0.26), DEADFRONT)
for i in range(16):
    for side in (-1, 1):
        y = PY + side * 0.047
        z = PZ + 0.24 - 0.026 * i
        box(f"breaker_{i}_{side}", (PX + 0.104, y - 0.035, z - 0.0115), (PX + 0.125, y + 0.035, z + 0.0115), BLACK, bevel=0.002)
        box(f"breaker_handle_{i}_{side}", (PX + 0.125, y - 0.008, z - 0.006), (PX + 0.135, y + 0.008, z + 0.006), BLACK, bevel=0.001)
# The walk-in's two-pole breaker (row 3, right), its handle tied, the lab's lugs on its line and load sides.
wy, wz = PY + 0.047, PZ + 0.24 - 0.026 * 6.5
box("wi_breaker_handle_tie", (PX + 0.135, wy - 0.006, wz - 0.016), (PX + 0.139, wy + 0.006, wz + 0.016), STAINLESS, bevel=0)
lug("pl1", (PX + 0.126, wy - 0.025, wz + 0.013), (1, 0, 0), "L1 IN", 0.006, rot=RIGHT)
lug("pl2", (PX + 0.126, wy - 0.025, wz - 0.013), (1, 0, 0), "L2 IN", 0.006, rot=RIGHT)
lug("bl1", (PX + 0.126, wy + 0.03, wz + 0.013), (1, 0, 0), "L1 OUT", 0.006, rot=RIGHT)
lug("bl2", (PX + 0.126, wy + 0.03, wz - 0.013), (1, 0, 0), "L2 OUT", 0.006, rot=RIGHT)
mark("lkBreaker", (PX + 0.14, wy, wz))
text("LAB_lbl_walkin_breaker", "WALK-IN", Vector((PX + 0.104, wy, wz + 0.05)), 0.012, INK, RIGHT)

bpy.ops.wm.save_as_mainfile(filepath=out)
print("saved", out, "points", len([o for o in bpy.data.objects if o.name.startswith("CP_")]))
