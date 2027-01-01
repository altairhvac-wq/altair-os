"""
HVAC Lab furnace, walk-around scene: the owner-approved basement (ENV_basement_v2_day.blend, built around this furnace:
its vent, gas line and service-switch post are already in it), the approved 80% furnace placed in its footprint, the
room's closed service switch replaced by an open switch box and junction box, and a thermostat base on the post, both
laid out exactly as the Lab's 2D pictures draw them. Every Lab test point is a CP_<id> empty and is written to
world-furnace.json with the cameras of the six views.

The test spots on the furnace come from data/spots3d.json: each 2D picture spot cast through that picture's own camera
onto the model (data/cameras.json), so a lead lands in 3D on the terminal it names in the picture.

  blender -b D:/Altair-Work/backgrounds/ENV_basement_v2_day.blend --python build_furnace.py -- <out.blend>
Then ../ah/export_glb.py writes the GLB.
"""
import bpy, sys, json, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
FURNACE = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\candidates\furnace_80_upflow\ASSEMBLY_APPROVED.blend"
out = sys.argv[-1]
# The furnace's own origin (its left front corner at the floor) sits here in the room (a2_run.py's ROOM_BG_HOOK).
OFF = Vector((-0.2223, 0.0, 0.1016))
SPOTS = json.load(open(os.path.join(HERE, "data", "spots3d.json")))
CAMS = json.load(open(os.path.join(HERE, "data", "cameras.json")))

sc = bpy.context.scene
LAB = bpy.data.collections.new("LAB_FURNACE")
sc.collection.children.link(LAB)


def under(o, names):
    while o:
        if any(o.name.lower().startswith(n) for n in names):
            return True
        o = o.parent
    return False


# ------------------------------------------------------------------ the room's closed switch comes out
for name in ("svc_box", "svc_cover", "svc_toggle", "svc_label", "svc_feed", "lv_wire"):
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)
    else:
        print("ROOM: no", name)

# ------------------------------------------------------------------ the furnace
with bpy.data.libraries.load(FURNACE, link=False) as (src, dst):
    dst.objects = list(src.objects)
furn = [o for o in dst.objects if o is not None]
for o in furn:
    LAB.objects.link(o)
bpy.context.view_layer.update()
# test instruments, the cased coil and the source file's own marks stay out
drop = [o for o in furn if o.type in ("CAMERA", "LIGHT") or under(o, ("analyzer", "manometer", "static_tap", "thermometer", "coil"))]
CP = {o.name[3:]: o.matrix_world.translation.copy() + OFF for o in furn if o.name.startswith("CP_")}
drop += [o for o in furn if o.name.startswith("CP_") and o not in drop]
gone = {o.name for o in drop}
furn = [o for o in furn if o.name not in gone]
for name in gone:
    bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
for o in furn:
    if o.parent is None:
        o.location += OFF
bpy.context.view_layer.update()
print("FURNACE objects", len(furn), "dropped", len(gone))


# ------------------------------------------------------------------ the access doors lift off
def descendants(name):
    root = next((o for o in furn if o.name == name), None)
    return list(root.children_recursive) if root else []


# ------------------------------------------------------------------ the control board swings out of the blower's way
def joined(name, objs):
    """One mesh (world space, materials kept) from several objects, which are then removed."""
    dg = bpy.context.evaluated_depsgraph_get()
    import bmesh
    bm, mats = bmesh.new(), []
    for o in objs:
        try:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
        except Exception:
            continue
        me.transform(o.matrix_world)
        base = len(mats)
        mats += [s.material for s in o.material_slots] or [None]
        for poly in me.polygons:
            poly.material_index += base
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    new = bpy.data.objects.new(name, me)
    LAB.objects.link(new)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    return new


def lift_off(group, parts, at):
    """One access door as one piece that lifts off and is set down at `at`."""
    global furn
    parts = list({o.name: o for o in parts if o.type in ("MESH", "CURVE", "FONT") and not o.hide_render}.values())
    names = {o.name for o in parts}
    furn = [o for o in furn if o.name not in names]
    d = joined("LAB_" + group, parts)
    d["door"] = group
    d["kind"] = "cover"
    d["drop"] = list(at)
    d["hinge"] = [0.0, 0.0]
    d["open_deg"] = 0.0
    d["is_open"] = 0
    d["unit"] = 1
    print("COVER", group, len(names))


# set down on the floor in front of the furnace, one each side
upper = descendants("cab.door_upper") + [o for o in furn if o.name.startswith("cab.insulation.door_liner")]
lower = descendants("cab.door_lower")
lift_off("door_upper", upper, (-0.62, -0.42, 0.21))
lift_off("door_lower", lower, (0.66, -0.42, 0.18))


# Wires that stay put when the board swings (the 2D blower picture shows just these); every other wire's run in the
# lower compartment goes with the board, and its run above the divider stays.
STAY = ("wire.aux_limit", "wire.ground", "wire.door_switch", "wire.line_bk_to_door_switch")
DIVIDER = OFF.z + 0.40


def cut_at(o, z):
    """Splits a wire at height z into (below, above) meshes in world space; either may be None."""
    import bmesh
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
    me.transform(o.matrix_world)
    halves = []
    for below in (True, False):
        bm = bmesh.new()
        bm.from_mesh(me)
        geo = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geo, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=below, clear_inner=not below)
        if not bm.faces:
            halves.append(None)
        else:
            part = me.copy()
            bm.to_mesh(part)
            new = bpy.data.objects.new(f"{o.name}_{'low' if below else 'up'}", part)
            LAB.objects.link(new)
            halves.append(new)
        bm.free()
    bpy.data.meshes.remove(me)
    return halves


board = [o for o in descendants("panel") if o.type in ("MESH", "CURVE", "FONT") and not o.hide_render]
wires = [o for o in furn if o.type in ("MESH", "CURVE") and o.name.lower().startswith("wire.") and not o.hide_render
         and not o.name.lower().startswith(STAY) and o not in board]
for o in wires:
    low, up = cut_at(o, DIVIDER)
    if low:
        board.append(low)
        furn = [q for q in furn if q.name != o.name]
        bpy.data.objects.remove(o, do_unlink=True)
    elif up:
        bpy.data.objects.remove(up, do_unlink=True)
bpy.context.view_layer.update()
plate = [o for o in board if o.name.startswith("panel.bracket")] or board
corners = [o.matrix_world @ Vector(c) for o in plate for c in o.bound_box]
hinge = (min(p.x for p in corners), min(p.y for p in corners))
in_board = {o.name for o in board}
furn = [o for o in furn if o.name not in in_board]
sw = joined("LAB_board_swing", board)
sw["door"] = "board"
sw["hinge"] = [hinge[0], hinge[1]]
sw["open_deg"] = -100.0
sw["is_open"] = 0
sw["nobake"] = 1
print("BOARD swing hinge", [round(v, 3) for v in hinge])


# ------------------------------------------------------------------ materials and small builders
def mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


STEEL = mat("LAB_steel_box", (0.42, 0.43, 0.44), 0.42, 0.7)
STEEL_IN = mat("LAB_steel_box_in", (0.2, 0.21, 0.22), 0.5, 0.6)
GALV = mat("LAB_conduit", (0.55, 0.56, 0.58), 0.35, 0.9)
WHITE = mat("LAB_device_white", (0.82, 0.81, 0.77), 0.35)
PLATE = mat("LAB_stat_base", (0.86, 0.85, 0.82), 0.45)
STRIP = mat("LAB_stat_strip", (0.07, 0.07, 0.08), 0.5)
BRASS = mat("LAB_brass", (0.72, 0.5, 0.18), 0.3, 1.0)
NICKEL = mat("LAB_nickel", (0.6, 0.6, 0.62), 0.28, 1.0)
INK = mat("LAB_ink_black", (0.03, 0.03, 0.035), 0.6)
HOLE = mat("LAB_wall_hole", (0.012, 0.012, 0.012), 0.9)
WIRE = {c: mat(f"LAB_wire_{c}", rgb, 0.45) for c, rgb in {
    "black": (0.02, 0.02, 0.02), "white": (0.8, 0.8, 0.76), "green": (0.03, 0.33, 0.07), "red": (0.55, 0.04, 0.03),
    "yellow": (0.8, 0.6, 0.04), "blue": (0.03, 0.11, 0.48)}.items()}


def link(o):
    LAB.objects.link(o)
    return o


def box(name, x0, x1, y0, y1, z0, z1, m, bevel=0.0012):
    me = bpy.data.meshes.new(name)
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return o


def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cu.materials.append(m)
    return link(bpy.data.objects.new(name, cu))


def disc(name, c, r, depth, m, sides=20):
    """A short cylinder facing the viewer (-y), its front face at c."""
    x, y, z = c
    ring = [(x + r * math.cos(2 * math.pi * i / sides), z + r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    v = [(px, y, pz) for px, pz in ring] + [(px, y + depth, pz) for px, pz in ring]
    f = [tuple(range(sides)), tuple(range(2 * sides - 1, sides - 1, -1))]
    f += [(i, i + sides, (i + 1) % sides + sides, (i + 1) % sides) for i in range(sides)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.materials.append(m)
    return link(bpy.data.objects.new(name, me))


def label(text, c, size, m=INK):
    cu = bpy.data.curves.new("t", "FONT")
    cu.body = text
    cu.size = size
    cu.align_x = cu.align_y = "CENTER"
    cu.materials.append(m)
    o = link(bpy.data.objects.new("LAB_text_" + text, cu))
    o.location = c
    o.rotation_euler = (math.radians(90), 0, 0)
    return o


def screw(name, c, m=BRASS, r=0.0055):
    disc(name, c, r, 0.006, m)
    box(name + "_slot", c[0] - r * 0.75, c[0] + r * 0.75, c[1] - 0.0006, c[1], c[2] - r * 0.14, c[2] + r * 0.14, INK, 0)


POINTS = {}


class Sheet:
    """A 2D picture's spots stood up in the room: the picture is `w` metres wide, centred at (cx, cz), facing -y."""

    def __init__(self, cx, cz, w, y):
        self.cx, self.cz, self.w, self.h, self.y = cx, cz, w, w * 1600 / 1760, y

    def __call__(self, fx, fy, dy=0.0):
        return Vector((self.cx + (fx - 0.5) * self.w, self.y + dy, self.cz - (fy - 0.5) * self.h))


def mark(pid, p):
    POINTS[pid] = Vector(p)


# ------------------------------------------------------------------ the power switch and the junction box (open)
POST_Y = 0.45                 # the post's front face
P = Sheet(0.59, 1.16, 0.40, POST_Y - 0.048)


def open_box(name, fx0, fy0, fx1, fy1, depth=0.048, wall=0.003):
    a, b = P(fx0, fy0), P(fx1, fy1)
    x0, x1, z1, z0 = a.x, b.x, a.z, b.z
    back = P.y + depth
    box(name + "_back", x0, x1, back - wall, back, z0, z1, STEEL_IN)
    box(name + "_l", x0, x0 + wall, P.y, back, z0, z1, STEEL)
    box(name + "_r", x1 - wall, x1, P.y, back, z0, z1, STEEL)
    box(name + "_t", x0, x1, P.y, back, z1 - wall, z1, STEEL)
    box(name + "_b", x0, x1, P.y, back, z0, z0 + wall, STEEL)


open_box("LAB_swbox", 0.215, 0.33, 0.40, 0.67)
open_box("LAB_jbox", 0.47, 0.31, 0.80, 0.68)
# the toggle switch: strap, body, handle, its two brass screws
box("LAB_sw_strap", P(0.285, 0.5).x, P(0.315, 0.5).x, P.y + 0.004, P.y + 0.008, P(0.3, 0.65).z, P(0.3, 0.35).z, NICKEL)
box("LAB_sw_body", P(0.27, 0.5).x, P(0.35, 0.5).x, P.y + 0.006, P.y + 0.045, P(0.3, 0.615).z, P(0.3, 0.385).z, WHITE, 0.003)
box("LAB_sw_toggle", P(0.292, 0.5).x, P(0.312, 0.5).x, P.y - 0.014, P.y + 0.006, P(0.3, 0.505).z, P(0.3, 0.455).z, WHITE, 0.002)
for fy in (0.375, 0.625):
    screw(f"LAB_sw_mount_{fy}", P(0.30, fy, 0.001), NICKEL, 0.0045)
for pid, fx, fy in (("sw1", 0.3675, 0.4365), ("sw2", 0.3679, 0.566)):
    p = P(fx, fy, 0.004)
    box(f"LAB_{pid}_plate", p.x - 0.008, p.x + 0.004, p.y + 0.004, p.y + 0.012, p.z - 0.007, p.z + 0.007, BRASS)
    screw(f"LAB_{pid}", p)
    mark(pid, p + Vector((0, -0.002, 0)))
label("FURNACE", P(0.30, 0.70, 0.04), 0.014, WHITE)
# conduit: up to the joists, between the boxes, and out toward the furnace
tube("LAB_conduit_up", [P(0.30, 0.33, 0.026), (P(0.30, 0.33).x, P.y + 0.026, 1.7), (P(0.30, 0.33).x, P.y + 0.026, 2.12)], 0.0105, GALV)
tube("LAB_nipple", [P(0.40, 0.49, 0.026), P(0.47, 0.49, 0.026)], 0.0105, GALV)
# the splices: black, white, green, each under a wire nut
for name, colour, cap, nut, run in (
        ("black", "black", "red", (0.59, 0.40), [(0.40, 0.49), (0.47, 0.49), (0.53, 0.40), (0.59, 0.40), (0.68, 0.40), (0.76, 0.48), (0.80, 0.49)]),
        ("white", "white", "yellow", (0.61, 0.50), [(0.40, 0.50), (0.47, 0.50), (0.54, 0.50), (0.61, 0.50), (0.70, 0.50), (0.80, 0.50)]),
        ("green", "green", "green", (0.59, 0.60), [(0.40, 0.52), (0.47, 0.52), (0.52, 0.60), (0.59, 0.60), (0.66, 0.63), (0.72, 0.56), (0.80, 0.52)])):
    tube(f"LAB_wire_{name}_run", [P(fx, fy, 0.022) for fx, fy in run], 0.0032, WIRE[colour])
    c = P(*nut, 0.012)
    disc(f"LAB_nut_{name}", (c.x, c.y, c.z), 0.0095, 0.02, WIRE[cap] if cap in WIRE else BRASS)
g = P(0.6573, 0.6315, 0.014)
screw("LAB_ground_screw", g, WIRE["green"], 0.0062)
tube("LAB_ground_pigtail", [P(0.59, 0.60, 0.022), P(0.63, 0.65, 0.018), P(0.6573, 0.6315, 0.016)], 0.0022, WIRE["green"])
mark("jbl", P(0.5843, 0.3954, 0.008))
mark("jbn", P(0.6166, 0.4974, 0.008))
mark("jbg", g + Vector((0, -0.002, 0)))
mark("clampLine", P(0.46, 0.492, 0.016))
mark("lookGround", P(0.585, 0.612, 0.012))

# the thermostat cable down the post, behind the furnace and in at its left side (the room's own run crossed the cabinet)
if "lv_entry" in CP:
    e = CP["lv_entry"]
    tube("LAB_lv_cable", [(0.59, POST_Y - 0.004, 2.12), (0.59, POST_Y - 0.004, 0.62), (0.34, 0.80, 0.42), (-0.30, 0.80, 0.40),
                          (e.x - 0.05, e.y + 0.10, e.z + 0.02), (e.x, e.y, e.z)], 0.0028, WHITE)

# ------------------------------------------------------------------ the thermostat base (upstairs in the house)
T = Sheet(0.5945, 1.53, 0.22, POST_Y - 0.012)
a, b = T(0.26, 0.17), T(0.74, 0.81)
box("LAB_stat_base", a.x, b.x, T.y, T.y + 0.012, b.z, a.z, PLATE, 0.006)
for fy in (0.215, 0.765):
    screw(f"LAB_stat_mount_{fy}", T(0.66, fy, -0.001), NICKEL, 0.004)
a, b = T(0.385, 0.25), T(0.485, 0.75)
box("LAB_stat_strip", a.x, b.x, T.y - 0.006, T.y, b.z, a.z, STRIP)
a, b = T(0.54, 0.41), T(0.67, 0.62)
box("LAB_stat_hole", a.x, b.x, T.y - 0.0004, T.y, b.z, a.z, HOLE, 0)
for pid, letter, fy, colour in (("str", "R", 0.3173, "red"), ("stw", "W", 0.4096, "white"), ("sty", "Y", 0.5017, "yellow"),
                                ("stg", "G", 0.5937, "green"), ("stc", "C", 0.6854, "blue")):
    p = T(0.4320, fy, -0.008)
    box(f"LAB_{pid}_clamp", p.x - 0.006, p.x + 0.006, p.y + 0.001, p.y + 0.004, p.z - 0.0055, p.z + 0.0055, BRASS)
    screw(f"LAB_{pid}", p, NICKEL, 0.0045)
    tube(f"LAB_stat_wire_{colour}", [p + Vector((0.006, 0.001, 0)), T(0.50, fy + (0.52 - fy) * 0.25, -0.012), T(0.575, 0.52, -0.002)], 0.0011, WIRE[colour])
    label(letter, T(0.33, fy, -0.0015), 0.011)
    mark(pid, p + Vector((0, -0.002, 0)))
label("THERMOSTAT  (upstairs)", T(0.5, 0.11, 0.011), 0.011, WHITE)
mark("lookStat", T(0.53, 0.40, -0.008))

# ------------------------------------------------------------------ the spots on the furnace
for pid, hit in SPOTS.items():
    if hit:
        # out a few mm along the surface, so a lead's tip sits on it and not in it
        p = Vector(hit["p"]) + OFF
        n = Vector(hit["n"])
        POINTS[pid] = p + n * 0.003
# Where the picture's spot is drawn beside or in front of the part it stands for, use the model's own connection point.
for pid, cp, off in (
        ("ro1a", "rollout_l_terminals", (-0.006, 0, 0)), ("ro1b", "rollout_l_terminals", (0.006, 0, 0)),
        ("ig1", "igniter_plug", (-0.005, 0, 0)), ("ig2", "igniter_plug", (0.005, 0, 0)),
        ("lookIgniter", "igniter_hot_zone", (0, 0, 0)), ("fsr", "flame_sensor_terminal", (0, 0, 0)),
        ("flame", "flame_sensor_terminal", (0, -0.004, -0.022)), ("clampValve", "terminal_MV", (0.012, -0.012, 0.012)),
        ("supplyStatic", "supply_static_tap_location", (0, 0, 0)), ("returnStatic", "return_static_tap_location", (0, 0, 0)),
        ("supplyTemp", "supply_temp_probe_location", (0, 0, 0)), ("returnTemp", "return_probe_hole", (0, 0, 0)),
        ("vent", "flue_sample_hole", (0, 0, 0)), ("lookFlue", "vent_out_top", (0, 0, 0)), ("lookFilter", "filter_slot", (0, 0, 0))):
    if cp in CP:
        POINTS[pid] = CP[cp] + Vector(off)
    else:
        print("no connection point", cp)
for pid, p in POINTS.items():
    e = bpy.data.objects.new(f"CP_{pid}", None)
    e.location = p
    e.empty_display_size = 0.006
    LAB.objects.link(e)

# ------------------------------------------------------------------ what takes baked light (bake_ah.py)
# The outside of the furnace and its pipes; the insides, seen only with a door off, stay lit in real time.
OUTSIDE = ("cab.side", "cab.back", "cab.top", "cab.base", "cab.knockouts", "cab.jbox", "vent", "plenum", "gas.supply", "label.rating")
for o in furn:
    if o.type in ("MESH", "CURVE"):
        o["unit" if o.name.startswith(OUTSIDE) else "nobake"] = 1

# ------------------------------------------------------------------ the light for the walk-around
# The stills are white-balanced by the camera; the 3D view isn't, so the room's deep orange bulbs painted everything
# brown. Bulbs at the warm white a camera would show, and a tech's work light in front of the furnace.
for o in bpy.data.objects:
    if o.type == "LIGHT" and o.name.startswith("L_bulb"):
        o.data.color = (1.0, 0.80, 0.60)
work = bpy.data.lights.new("LAB_worklight", "AREA")
work.energy, work.size, work.color = 40.0, 1.1, (1.0, 0.94, 0.87)
w = bpy.data.objects.new("LAB_worklight", work)
LAB.objects.link(w)
w.location = (0.55, -1.9, 2.05)
w.rotation_euler = (Vector((0.0, 0.0, 0.75)) - w.location).to_track_quat("-Z", "Y").to_euler()

# ------------------------------------------------------------------ the cameras, and the data the Lab reads
views = {}
for name in ("burner", "board", "blower", "system"):
    c = CAMS[name]
    loc, tar = Vector(c["loc"]) + OFF, Vector(c["target"]) + OFF
    if name != "burner" and name != "board":
        # the solved cameras' targets are one metre ahead; aim at the furnace's front face instead
        d = (tar - loc).normalized()
        tar = loc + d * ((0.0 - loc.y) / d.y)
    views[name] = {"camera": list(loc), "target": list(tar), "lens_mm": c.get("lens", 50)}
for name, sheet in (("power", P), ("wall", T)):
    at = Vector((sheet.cx, sheet.y, sheet.cz))
    views[name] = {"camera": list(at + Vector((0, -sheet.w / 2 / 0.36, 0))), "target": list(at), "lens_mm": 50}
for v in views.values():
    v["camera"] = [round(x, 4) for x in v["camera"]]
    v["target"] = [round(x, 4) for x in v["target"]]
world = {"units": "metres, Blender world (z up)", "views": views, "points": {k: [round(x, 4) for x in v] for k, v in sorted(POINTS.items())}}
with open(os.path.join(os.path.dirname(out), "world-furnace.json"), "w") as f:
    json.dump(world, f, indent=1)
print("POINTS", len(POINTS), "VIEWS", len(views))
bpy.ops.file.pack_all()   # any picture texture travels with the file to the render machine
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print("SAVED", out)
