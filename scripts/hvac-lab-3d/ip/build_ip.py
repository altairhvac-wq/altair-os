"""
HVAC Lab IntelliPak: built from nothing (no Gold asset of an IntelliPak exists), laid out from Trane's own drawings for
an IntelliPak 1, 20-75 tons, with Symbio 800 (Sept 2022, rev B), and Dwyer's RHPX guide:
- the air handler control panel, from component layout 12134389 (16 of 17): 6TA3 and 6TA4 (power supplies #1 and #2,
  return section) on top, LLIDs 6KF15/16/23 left and 6KF19/20/21/22, 6KF17/18 right, keypad 6TB7, transformer 6T5 and
  terminal blocks 6XD12-15 at the bottom. Panel and parts to the drawing's proportions (0.61 m wide).
- the humidity LLID 6KF20's connectors and the sensor wiring from 12134373 (lines 541-600): J5 "24VDC" pins 1-3, J4
  "4-20mA" pins 1 and 3 with GND on 2, blue 508/510 and black 509/511, plug 6XP100 / 6XJ100 pins 1 (black) and 2 (blue);
  6TA4's J2 (27 V AC in: A, B, GND) and J4 (+24 VDC, GND, COMM+, COMM-).
- where the sensors are, from device locations 12134383: the outdoor humidity sensor 6BM1 beside the outdoor air
  temperature sensor 6BT1 in the air handler section; 6BM2 in the return.
- the RHPX (Dwyer AQ-RHPX-A): wall-mount housing with the HDPE filter, its board with the six-position terminal block
  (1 VIN-, 2 VIN+, 3 OUT 1, 4 OUT 2, 5 TEMP+, 6 TEMP-) and the five DIP switches.
- the TD7 (8.3 x 6.3 x 1.7 in, BAS-SVX080E) and the Symbio 800 (5.65 x 4.00 x 2.40 in, BAS-SVX080E).
[T] What no document shows is this unit's own: the exact LLID board layouts, the cabinet's colour and the plug's style.
Every lab test point is a CP_ empty; variants (how the RHPX is landed, its switch 3) are LAB_ objects shown per picture.
Run:  blender -b --factory-startup --python build_ip.py -- <out.blend>
"""
import bpy, sys, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
import pcb  # noqa: E402

out = sys.argv[-1]
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
col = bpy.data.collections.new("LAB_ADDED"); sc.collection.children.link(col)


# ------------------------------------------------------------------ helpers
def mat(name, rgb, metal=0.0, rough=0.5, noise=0.0, bump=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 2.0
    if noise or bump:
        tc = nt.nodes.new("ShaderNodeTexCoord"); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 60; n.inputs["Detail"].default_value = 8
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        if noise:
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
            mix.inputs["A"].default_value = (*rgb, 1); mix.inputs["B"].default_value = (rgb[0] * 0.8, rgb[1] * 0.8, rgb[2] * 0.8, 1)
            ramp = nt.nodes.new("ShaderNodeMapRange"); ramp.inputs["From Min"].default_value = 0.3; ramp.inputs["From Max"].default_value = 0.7
            ramp.inputs["To Max"].default_value = noise
            nt.links.new(n.outputs["Fac"], ramp.inputs["Value"]); nt.links.new(ramp.outputs["Result"], mix.inputs["Factor"])
            nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
        if bump:
            bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump
            nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


M = {
    "galv": mat("IP_galvanized", (0.55, 0.57, 0.59), 0.85, 0.42, noise=0.4, bump=0.03),
    "cabinet": mat("IP_cabinet", (0.44, 0.455, 0.45), 0.15, 0.42, noise=0.1, bump=0.01),
    "cabinet_dark": mat("IP_cabinet_dark", (0.42, 0.43, 0.42), 0.1, 0.5),
    "duct_gray": mat("IP_wireduct", (0.55, 0.56, 0.57), 0.0, 0.55),
    "snaptrack": mat("IP_snaptrack", (0.9, 0.9, 0.87), 0.0, 0.5),
    "label_white": mat("IP_label", (0.94, 0.94, 0.92), 0.0, 0.6),
    "ink": mat("IP_ink", (0.03, 0.03, 0.03), 0.0, 0.6),
    "white_plastic": mat("IP_white_plastic", (0.92, 0.92, 0.9), 0.0, 0.35),
    "gray_plastic": mat("IP_gray_plastic", (0.55, 0.57, 0.6), 0.0, 0.4),
    "dark_plastic": mat("IP_dark_plastic", (0.06, 0.06, 0.065), 0.0, 0.4),
    "glass_black": mat("IP_screen", (0.01, 0.012, 0.015), 0.0, 0.08),
    "hdpe": mat("IP_hdpe_filter", (0.95, 0.95, 0.93), 0.0, 0.8, bump=0.05),
    "conduit": mat("IP_liquidtight", (0.12, 0.12, 0.13), 0.0, 0.5, bump=0.02),
    "emt": mat("IP_emt", (0.7, 0.71, 0.72), 0.9, 0.3),
    "roof": mat("IP_roof", (0.62, 0.6, 0.55), 0.0, 0.92, noise=0.35, bump=0.08),
    "parapet": mat("IP_parapet", (0.55, 0.52, 0.48), 0.0, 0.85, noise=0.3, bump=0.05),
    "badge": mat("IP_badge", (0.75, 0.08, 0.1), 0.2, 0.35),
    "blue_term": mat("IP_terminal_blue", (0.08, 0.3, 0.75), 0.0, 0.35),
    "dip_red": mat("IP_dip_red", (0.75, 0.08, 0.06), 0.0, 0.35),
    "dip_white": mat("IP_dip_white", (0.95, 0.95, 0.95), 0.0, 0.4),
    "louver": mat("IP_louver", (0.66, 0.67, 0.66), 0.3, 0.4),
    "coil_fin": mat("IP_fin", (0.75, 0.76, 0.77), 0.9, 0.35),
    "fan_guard": mat("IP_guard", (0.15, 0.15, 0.15), 0.6, 0.4),
    "green_led": mat("IP_led_green", (0.1, 0.9, 0.25), 0.0, 0.1, emit=(0.15, 1.0, 0.3)),
    "insulation": mat("IP_insulation", (0.2, 0.2, 0.21), 0.0, 0.85, bump=0.05),
}
W = {c: mat(f"IP_wire_{c}", rgb, 0.0, 0.45) for c, rgb in {
    "blue": (0.04, 0.12, 0.5), "black": (0.02, 0.02, 0.02), "red": (0.6, 0.04, 0.03), "gray": (0.45, 0.45, 0.47),
    "violet": (0.32, 0.08, 0.45), "white": (0.85, 0.85, 0.82), "yellow": (0.75, 0.6, 0.05), "orange": (0.85, 0.35, 0.05), "brown": (0.22, 0.11, 0.05)}.items()}


def link(o, m=None, c=None):
    for cc in o.users_collection: cc.objects.unlink(o)
    (c or col).objects.link(o)
    if m is not None and hasattr(o.data, "materials"):
        o.data.materials.clear(); o.data.materials.append(m)
    return o


def box(name, size, loc, m, rot=(0, 0, 0), bevel=0.0):
    o = pcb.new_box(name, size); o.location = loc; o.rotation_euler = rot
    if bevel:
        md = o.modifiers.new("bevel", "BEVEL"); md.width = bevel; md.segments = 2
    return link(o, m)


def cyl(name, r, depth, loc, axis, m, verts=24):
    o = pcb.new_cylinder(name, r, depth, verts); o.location = loc
    o.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler()
    return link(o, m)


def text(name, body, loc, size, m, rot=(math.radians(90), 0, 0), align="CENTER"):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = 0.00005
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; col.objects.link(o); cu.materials.append(m)
    return o


def wire(name, pts, r, m):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); col.objects.link(o); cu.materials.append(m)
    return o


def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = Vector(p); col.objects.link(e)
    return e


def tag(name, body, loc, w=0.05, h=0.014, normal=(0, -1, 0)):
    """A white device tag with black print, as the factory labels each part with its drawing designator."""
    n = Vector(normal)
    rot = n.to_track_quat("-Z", "Z").to_euler() if abs(n.z) < 0.9 else (0, 0, 0)
    rot = (math.radians(90), 0, 0) if normal == (0, -1, 0) else rot
    box(f"{name}_tag", (w, 0.0006, h) if normal == (0, -1, 0) else (0.0006, w, h), Vector(loc), M["label_white"])
    off = Vector(normal) * 0.0005
    text(f"{name}_tagtext", body, Vector(loc) + off, h * 0.62, M["ink"], rot=rot if normal == (0, -1, 0) else (math.radians(90), 0, math.radians(-90)))


# ------------------------------------------------------------------ 1. the unit, outside
# x along the unit (the outdoor air hood at x = 0, the condenser at the far end), y across (service side at y = 0), z up.
L, WID, HT = 9.2, 2.3, 2.05
box("unit.curb", (L - 0.6, WID - 0.2, 0.35), (L / 2 + 0.3, WID / 2, -0.175), M["galv"])
SECTIONS = [(0.0, 1.5, "economizer"), (1.5, 2.4, "filters"), (2.4, 3.4, "coil"), (3.4, 5.2, "fan"), (5.2, 9.2, "condenser")]
for x0, x1, nm in SECTIONS:
    if nm == "condenser":
        box(f"unit.casing.{nm}", (x1 - x0, WID, HT * 0.62), ((x0 + x1) / 2, WID / 2, HT * 0.31), M["cabinet"])
        # The condenser coils' louvered sides and the fan deck.
        for y in (0.015, WID - 0.015):
            for i in range(26):
                box(f"unit.condlouver.{y}.{i}", (0.07, 0.01, HT * 0.36), (x0 + 0.25 + i * 0.14, y, HT * 0.9), M["louver"], rot=(0, 0, math.radians(30)))
        box(f"unit.casing.{nm}.deck", (x1 - x0, WID, 0.05), ((x0 + x1) / 2, WID / 2, HT * 1.06), M["cabinet"])
        box(f"unit.casing.{nm}.posts", (x1 - x0, WID * 0.98, HT * 0.4), ((x0 + x1) / 2, WID / 2, HT * 0.84), M["coil_fin"])
        for i, fx in enumerate((x0 + 0.65, x0 + 1.6, x0 + 2.55, x0 + 3.5)):
            for fy in (WID * 0.28, WID * 0.72):
                cyl(f"unit.fanring.{i}.{fy:.1f}", 0.42, 0.1, (fx, fy, HT * 1.1), (0, 0, 1), M["cabinet_dark"], verts=48)
                for k in range(9):
                    cyl(f"unit.fanguard.{i}.{fy:.1f}.{k}", 0.05 + k * 0.045, 0.006, (fx, fy, HT * 1.16), (0, 0, 1), M["fan_guard"], verts=48)
    else:
        box(f"unit.casing.{nm}", (x1 - x0, WID, HT), ((x0 + x1) / 2, WID / 2, HT / 2), M["cabinet"])
    # Service doors with hinges and latches on the air handler.
    if nm in ("filters", "coil", "fan"):
        box(f"unit.door.{nm}", (x1 - x0 - 0.08, 0.02, HT - 0.18), ((x0 + x1) / 2, -0.01, HT / 2), M["cabinet"], bevel=0.006)
        for z in (0.45, HT - 0.45):
            box(f"unit.latch.{nm}.{z}", (0.05, 0.03, 0.12), (x1 - 0.12, -0.03, z), M["dark_plastic"], bevel=0.004)
    # Seams between sections.
    box(f"unit.seam.{nm}", (0.03, WID + 0.01, HT if nm != "condenser" else HT * 0.62), (x0, WID / 2, (HT if nm != "condenser" else HT * 0.62) / 2), M["cabinet_dark"])
# The main control box's door on the condenser section, service side.
box("unit.door.mainbox", (1.0, 0.02, 1.0), (5.85, -0.01, 0.65), M["cabinet"], bevel=0.006)
box("unit.latch.mainbox", (0.05, 0.03, 0.12), (6.27, -0.03, 0.65), M["dark_plastic"], bevel=0.004)
# The outdoor air hood on the end: a box with rain louvers.
box("unit.hood.top", (0.55, WID - 0.2, 0.03), (-0.28, WID / 2, HT - 0.1), M["cabinet"], rot=(0, math.radians(-12), 0))
for side in (0.1, WID - 0.1):
    box(f"unit.hood.side.{side}", (0.55, 0.02, HT - 0.35), (-0.28, side, HT / 2 + 0.05), M["cabinet"])
for i in range(16):
    box(f"unit.hood.louver.{i}", (0.08, WID - 0.22, 0.012), (-0.5, WID / 2, 0.35 + i * 0.09), M["louver"], rot=(0, math.radians(-35), 0))
# Panel seams on the air handler, the Trane badge, lifting lugs at the base.
for x in (0.55, 1.0, 1.95, 2.9, 3.85, 4.75):
    box(f"unit.seamline.{x}", (0.006, 0.004, HT - 0.1), (x, -0.003, HT / 2), M["cabinet_dark"])
box("unit.badge", (0.36, 0.004, 0.09), (2.9, -0.026, HT - 0.22), M["badge"], bevel=0.004)
text("unit.badge.text", "TRANE", (2.9, -0.0285, HT - 0.22), 0.06, M["label_white"])
for x in (0.3, 3.0, 6.0, 8.9):
    box(f"unit.lug.{x}", (0.12, 0.05, 0.1), (x, -0.025, 0.06), M["galv"], bevel=0.004)
box("unit.gutter", (L, 0.05, 0.04), (L / 2, -0.02, HT * 0.62 + 0.02), M["cabinet_dark"])
# The return opening hidden under the unit; a nameplate by the main box.
box("unit.nameplate", (0.22, 0.003, 0.14), (5.1, -0.012, 1.55), M["label_white"])
text("unit.nameplate.text", "TRANE", (5.1, -0.0145, 1.585), 0.035, M["ink"])
text("unit.nameplate.text2", "IntelliPak", (5.1, -0.0145, 1.54), 0.025, M["ink"])
# Inside walls the detail views stand in front of (hidden from outside behind the casing).


# ------------------------------------------------------------------ 2. the air handler control panel (12134389)
# On a partition in the supply fan / VFD section, facing the service door (-y). Panel 0.61 x 1.25 m.
K = 0.001937  # m per drawing pixel
PX0, PZ0, PY = 4.0, 0.42, 1.55          # panel's lower-left corner and its face
PW, PH = 315 * K, 645 * K
box("ahcp.partition", (1.7, 0.02, HT - 0.1), (4.3, PY + 0.03, HT / 2), M["galv"])
box("ahcp.plate", (PW, 0.003, PH), (PX0 + PW / 2, PY - 0.0015, PZ0 + PH / 2), M["galv"], bevel=0.001)
# Snap track / standoffs, wire duct down the middle and along the bottom.
def duct(name, u0, v0, du, dv):
    x, z = PX0 + u0 + du / 2, PZ0 + v0 + dv / 2
    box(f"{name}.body", (du, 0.06, dv), (x, PY - 0.03 - 0.003, z), M["duct_gray"], bevel=0.0015)
    box(f"{name}.cover", (du + 0.004, 0.004, dv + 0.004), (x, PY - 0.065, z), M["duct_gray"], bevel=0.001)
    # Finger slots down both sides.
    if dv > du:
        for i in range(int(dv / 0.012)):
            for s in (-1, 1):
                box(f"{name}.slot.{s}.{i}", (0.0016, 0.05, 0.006), (x + s * du / 2, PY - 0.03, PZ0 + v0 + 0.008 + i * 0.012), M["dark_plastic"])
    else:
        for i in range(int(du / 0.012)):
            for s in (-1, 1):
                box(f"{name}.slot.{s}.{i}", (0.006, 0.05, 0.0016), (PX0 + u0 + 0.008 + i * 0.012, PY - 0.03, z + s * dv / 2), M["dark_plastic"])
duct("ahcp.duct_v", 0.272, 0.215, 0.062, 1.0)
duct("ahcp.duct_h", 0.13, 0.168, 0.46, 0.045)

LL = {  # name: (u0, v0, u1, v1) from the drawing, in metres from the panel's lower-left
    "6TA3": (0.068, 1.083, 0.203, 1.216), "6TA4": (0.407, 1.083, 0.542, 1.216),
    "6KF15": (0.068, 0.912, 0.203, 1.046), "6KF16": (0.068, 0.744, 0.203, 0.877), "6KF23": (0.068, 0.573, 0.203, 0.707),
    "6KF19": (0.407, 0.912, 0.542, 1.046), "6KF20": (0.407, 0.744, 0.542, 0.877), "6KF21": (0.407, 0.573, 0.542, 0.707), "6KF22": (0.407, 0.405, 0.542, 0.537),
    "6KF17": (0.407, 0.310, 0.542, 0.362), "6KF18": (0.407, 0.225, 0.542, 0.277),
}
FACE = (0, -1, 0)
def board_at(name, u0, v0, u1, v1, standoff=0.012, seed=1):
    # A snap track under each board, its two rails showing at the sides.
    for s in (u0 - 0.004, u1 - 0.004):
        box(f"ahcp.{name}.track.{s:.3f}", (0.008, standoff, v1 - v0 + 0.01), (PX0 + s + 0.004, PY - standoff / 2 - 0.003, PZ0 + (v0 + v1) / 2), M["snaptrack"])
    return pcb.Board(f"ahcp_{name}", origin=(PX0 + u0, PY - 0.003 - standoff, PZ0 + v0), normal=FACE, width=u1 - u0, height=v1 - v0, collection=col, seed=seed)

def llid(name, kind, seed):
    u0, v0, u1, v1 = LL[name]
    b = board_at(name, u0, v0, u1, v1, seed=seed)
    w, h = u1 - u0, v1 - v0
    b.traces(55 if name == "6KF20" else 30)
    b.screws(0.005)
    # The LLID's bus in and out (J1 / J11) along the top: +24 VDC, GND, COMM+, COMM-.
    bus_in = b.connector(0.012, h - 0.016, 4, ref="J1", pitch=0.00381, housing="conn_white")
    bus_out = b.connector(w - 0.012 - 4 * 0.00381 - 0.002, h - 0.016, 4, ref="J11", pitch=0.00381, housing="conn_white")
    b.qfp(w / 2 - 0.007, h / 2 - 0.004, 0.014, 16, ref="U1")
    b.ic(w / 2 - 0.016, h / 2 - 0.022, 8, ref="U2"); b.ic(w / 2 + 0.006, h / 2 - 0.022, 8, ref="U3")
    b.smd_field(0.01, h * 0.25, w - 0.02, h * 0.45, 26 if name == "6KF20" else 14)
    b.elcap(0.02, h * 0.62, 0.004, 0.009, ref="C1", rating="100uF")
    b.regulator_on_heatsink(w - 0.034, h * 0.55, ref="U4", part="LM2575")
    b.led(w - 0.012, h * 0.42, "led_green", ref="LED1")
    b.crystal(w / 2 + 0.012, h / 2 + 0.006, ref="Y1")
    # A rotary address switch pair (LLIDs are addressed).
    for i, du in enumerate((0.016, 0.028)):
        b.cyl(f"rotary_{i}", du, h * 0.38, 0.0045, 0.006, b.M["relay_black"], verts=24)
        b.box(f"rotary_slot_{i}", du - 0.003, h * 0.38 - 0.0004, 0.006, 0.0008, 0.0003, b.M["silk"], h0=0.006)
    b.label("ADDRESS", 0.022, h * 0.38 - 0.008, 0.0018)
    b.label(kind, w / 2, 0.009, 0.0032)
    return b, bus_in, bus_out

boards = {}
for i, (nm, kind) in enumerate([("6KF15", "LLID HEX"), ("6KF16", "LLID HEX"), ("6KF23", "LLID HEX"), ("6KF19", "LLID HEX"), ("6KF21", "LLID HEX"), ("6KF22", "LLID HEX")]):
    b, bi, bo = llid(nm, kind, 10 + i)
    w = LL[nm][2] - LL[nm][0]
    # Their own I/O plugs, populated with field wiring to the duct.
    b.connector(0.008, 0.022, 3, ref="J2", pitch=0.00381, wires=["red", "black", "white"], wire_dir=(0, -1), wire_len=0.03)
    b.connector(w - 0.008 - 3 * 0.00381 - 0.002, 0.022, 3, ref="J4", pitch=0.00381, wires=["yellow", "black", "brown"], wire_dir=(0, -1), wire_len=0.03)
    boards[nm] = (b, bi, bo)
tag("ahcp.6TA3", "6TA3", (PX0 + 0.135, PY - 0.0035, PZ0 + 1.232))

# --- 6KF20, the humidity LLID, in full
b20, bi20, bo20 = llid("6KF20", "LLID HEX", 7)
w20 = LL["6KF20"][2] - LL["6KF20"][0]
b20.connector(0.008, 0.045, 3, ref="J2", pitch=0.00381)
b20.connector(0.008, 0.075, 3, ref="J3", pitch=0.00381)
# J4: pin 1 "4-20mA" (outdoor, black 509A), pin 2 GND, pin 3 "4-20mA" (return, black 511); J5: three "24VDC" (blue 508A on 2, 510 on 3).
J4 = b20.connector(0.03, 0.018, 3, ref="J4", pitch=0.00508, housing="conn_white", name="4-20mA")
J5 = b20.connector(w20 - 0.03 - 3 * 0.00508 - 0.002, 0.018, 3, ref="J5", pitch=0.00508, housing="conn_white", name="24VDC")
b20.label("1  2  3", 0.03 + 0.0086, 0.0145, 0.0021); b20.label("1  2  3", w20 - 0.03 - 0.0067, 0.0145, 0.0021)
tag("ahcp.6KF20", "6KF20", (PX0 + 0.475, PY - 0.0035, PZ0 + 0.733))
tag("ahcp.6KF19", "6KF19", (PX0 + 0.475, PY - 0.0035, PZ0 + 0.901))
tag("ahcp.6KF21", "6KF21", (PX0 + 0.475, PY - 0.0035, PZ0 + 0.562))
tag("ahcp.6KF22", "6KF22", (PX0 + 0.475, PY - 0.0035, PZ0 + 0.394))
# The loop wires: out of each pin's back, down and left into the vertical duct.
DUCT_X = PX0 + 0.334
def run(name, start, colour, drop, into_z, r=0.0009):
    s = Vector(start)
    pts = [s, s + Vector((0, -0.008, -0.004)), s + Vector((-0.004, -0.012, -drop * 0.5)), Vector((s.x - 0.02, s.y - 0.006, s.z - drop)), Vector((DUCT_X + 0.006, PY - 0.03, into_z))]
    return wire(name, pts, r, W[colour])
run("ahcp.w509a", J4[0], "black", 0.045, PZ0 + 0.66)
run("ahcp.w511", J4[2], "black", 0.05, PZ0 + 0.655)
run("ahcp.wJ4gnd", J4[1], "gray", 0.04, PZ0 + 0.665)
run("ahcp.w508a", J5[1], "blue", 0.04, PZ0 + 0.67)
run("ahcp.w510", J5[2], "blue", 0.035, PZ0 + 0.675)
# Wire markers on 508A and 509A, as the factory prints numbers on each wire.
for nm, p, label in (("m509", J4[0], "509A"), ("m508", J5[1], "508A")):
    q = Vector(p) + Vector((-0.005, -0.016, -0.03))
    cyl(f"ahcp.{nm}", 0.0024, 0.012, q, (0, 0, 1), M["white_plastic"], verts=16)
    text(f"ahcp.{nm}.text", label, q + Vector((0, -0.0026, 0)), 0.0028, M["ink"], rot=(math.radians(90), 0, math.radians(90)))
mark("J41", J4[0]); mark("JG", J4[1]); mark("J43", J4[2])
mark("J52", J5[1]); mark("J53", J5[2])
# The clamps go around each wire just below its plug.
mark("c509a", Vector(J4[0]) + Vector((-0.002, -0.014, -0.022)))
mark("c508a", Vector(J5[1]) + Vector((-0.002, -0.014, -0.02)))
mark("lookBoard", b20.P(w20 - 0.012, (LL["6KF20"][3] - LL["6KF20"][1]) * 0.42, 0.006))

# --- 6TA4, power supply #2 (return section): J2 27 V AC in, J4 / J5 +24 VDC, GND, COMM+, COMM- out
u0, v0, u1, v1 = LL["6TA4"]
bps = board_at("6TA4", u0, v0, u1, v1, seed=4)
wps, hps = u1 - u0, v1 - v0
bps.traces(40); bps.screws(0.005)
J2 = bps.connector(0.012, 0.016, 3, ref="J2", pitch=0.00508, housing="conn_white", name="27VAC")
bps.label("A  B  GND", 0.012 + 0.0086, 0.0125, 0.0019)
J4ps = bps.connector(wps - 0.012 - 4 * 0.00508 - 0.002, 0.016, 4, ref="J4", pitch=0.00508, housing="conn_white", name="+24 GND C+ C-")
J5ps = bps.connector(wps - 0.012 - 4 * 0.00508 - 0.002, hps - 0.022, 4, ref="J5", pitch=0.00508, housing="conn_white")
bps.block(0.016, hps * 0.45, 0.014, 0.014, 0.006, "black", ref="BR1", marking="KBP06")
bps.elcap(0.05, hps * 0.55, 0.0065, 0.018, ref="C1", rating="1000uF 50V")
bps.elcap(0.072, hps * 0.55, 0.0055, 0.014, ref="C2", rating="470uF 35V")
bps.regulator_on_heatsink(0.09, hps * 0.35, ref="U1", part="LM2576")
bps.choke(0.04, hps * 0.22, ref="L1")
bps.fuse(0.06, hps - 0.03, 0.02, ref="F1", rating="T1A 250V")
bps.smd_field(0.012, hps * 0.72, wps - 0.03, hps * 0.12, 14)
bps.led(wps - 0.014, hps * 0.5, "led_green", ref="PWR")
bps.label("POWER SUPPLY", wps / 2, hps - 0.008, 0.0028)
tag("ahcp.6TA4", "6TA4", (PX0 + 0.475, PY - 0.0035, PZ0 + 1.232))
# Its 27 V in: violet 500 / 501 up from the plug below; the bus out to the LLIDs.
for i, p in enumerate(J2[:2]):
    wire(f"ahcp.w50{i}", [Vector(p), Vector(p) + Vector((0, -0.01, -0.01)), Vector((p.x - 0.02, PY - 0.02, p.z - 0.05)), Vector((DUCT_X + 0.006, PY - 0.03, PZ0 + 1.15 - i * 0.01))], 0.0009, W["violet"])
wire("ahcp.wTG", [Vector(J2[2]), Vector(J2[2]) + Vector((0, -0.01, -0.012)), Vector((DUCT_X + 0.006, PY - 0.03, PZ0 + 1.13))], 0.0009, W["gray"])
mark("TA", J2[0]); mark("TB", J2[1]); mark("TG", J2[2])
mark("PS24", J4ps[0]); mark("PSG", J4ps[1])
# The bus harness, 6TA4 J4 down to 6KF19 J1, 6KF19 J11 on to 6KF20 J1 (red, black, blue, gray).
def bus(name, a_pts, b_pts):
    for k, (a, b2, c) in enumerate(zip(a_pts, b_pts, ("red", "black", "blue", "gray"))):
        a, b2 = Vector(a), Vector(b2)
        wire(f"{name}.{c}", [a, a + Vector((0, -0.012, -0.004)), (a + b2) / 2 + Vector((0.012 + k * 0.002, -0.022, 0)), b2 + Vector((0, -0.012, 0.004)), b2], 0.0008, W[c])
bus("ahcp.bus1", J4ps, boards["6KF19"][1])
bus("ahcp.bus2", boards["6KF19"][2], bi20)
bus("ahcp.bus3", bo20, boards["6KF21"][1])
# Power supply #1 (6TA3): the same supply, plainer.
u0, v0, u1, v1 = LL["6TA3"]
b3 = board_at("6TA3", u0, v0, u1, v1, seed=3); b3.traces(30); b3.screws(0.005)
b3.connector(0.012, 0.016, 3, ref="J2", pitch=0.00508, wires=["brown", "brown", "white"], wire_dir=(0, -1), wire_len=0.03)
b3.connector(u1 - u0 - 0.034, 0.016, 4, ref="J4", pitch=0.00508)
b3.elcap(0.05, (v1 - v0) * 0.55, 0.0065, 0.018, ref="C1", rating="1000uF 50V"); b3.regulator_on_heatsink(0.09, (v1 - v0) * 0.35, ref="U1", part="LM2576")
b3.led(u1 - u0 - 0.014, (v1 - v0) * 0.5, "led_green", ref="PWR"); b3.label("POWER SUPPLY", (u1 - u0) / 2, v1 - v0 - 0.008, 0.0028)
# Dual LLIDs 6KF17 / 6KF18, the keypad 6TB7, 6T5 and the terminal blocks.
for nm in ("6KF17", "6KF18"):
    u0, v0, u1, v1 = LL[nm]
    bd = board_at(nm, u0, v0, u1, v1, seed=20); bd.traces(14)
    bd.connector(0.01, 0.012, 4, ref="J1", pitch=0.00381); bd.connector(0.06, 0.012, 2, ref="J2", pitch=0.00381, wires=["red", "black"], wire_dir=(0, -1), wire_len=0.02)
    bd.relay(0.09, 0.012, ref="K1", rating="24VDC"); bd.label("LLID DUAL", 0.06, v1 - v0 - 0.006, 0.0024)
    tag(f"ahcp.{nm}", nm, (PX0 + 0.475, PY - 0.0035, PZ0 + v0 - 0.008), w=0.04, h=0.011)
box("ahcp.6TB7.body", (0.101, 0.03, 0.202), (PX0 + 0.0675, PY - 0.018, PZ0 + 0.337), M["dark_plastic"], bevel=0.004)
box("ahcp.6TB7.screen", (0.07, 0.002, 0.04), (PX0 + 0.0675, PY - 0.034, PZ0 + 0.395), M["glass_black"])
for r in range(3):
    for cidx in range(3):
        box(f"ahcp.6TB7.key.{r}.{cidx}", (0.016, 0.004, 0.012), (PX0 + 0.045 + cidx * 0.022, PY - 0.035, PZ0 + 0.33 - r * 0.022), M["gray_plastic"], bevel=0.002)
tag("ahcp.6TB7", "6TB7", (PX0 + 0.0675, PY - 0.0035, PZ0 + 0.452))
box("ahcp.6T5.core", (0.11, 0.07, 0.09), (PX0 + 0.305, PY - 0.04, PZ0 + 0.1), M["galv"], bevel=0.003)
box("ahcp.6T5.coil", (0.07, 0.08, 0.1), (PX0 + 0.305, PY - 0.045, PZ0 + 0.1), M["dark_plastic"], bevel=0.008)
tag("ahcp.6T5", "6T5", (PX0 + 0.305, PY - 0.0035, PZ0 + 0.178), w=0.03, h=0.011)
for nm, (cu, cv) in {"6XD15": (0.102, 0.131), "6XD14": (0.102, 0.065), "6XD13": (0.51, 0.131), "6XD12": (0.51, 0.065)}.items():
    box(f"ahcp.{nm}.rail", (0.135, 0.008, 0.035), (PX0 + cu, PY - 0.007, PZ0 + cv), M["galv"])
    for i in range(10):
        box(f"ahcp.{nm}.block.{i}", (0.0118, 0.045, 0.042), (PX0 + cu - 0.06 + i * 0.0128, PY - 0.03, PZ0 + cv), M["gray_plastic"] if i % 5 else M["white_plastic"], bevel=0.0008)
    tag(f"ahcp.{nm}", nm, (PX0 + cu, PY - 0.0035, PZ0 + cv + 0.03), w=0.04, h=0.011)
# The cable bundle leaving the bottom of the vertical duct, toward the plug and the sensors.
for i, c in enumerate(("blue", "black", "blue", "black", "violet", "gray")):
    wire(f"ahcp.leave.{i}", [Vector((DUCT_X - 0.01 + i * 0.004, PY - 0.03, PZ0 + 0.22)), Vector((DUCT_X + 0.03 + i * 0.004, PY - 0.04, PZ0 + 0.1)), Vector((DUCT_X + 0.24, PY - 0.03, PZ0 - 0.05))], 0.0012, W[c])


# ------------------------------------------------------------------ 3. the outdoor air intake (6BM1 beside 6BT1)
# The air handler's side wall just inside the outdoor air damper; the RHPX mounted with its sensor pointing down.
IX, IY = 0.75, 1.95
box("intake.wall", (1.4, 0.02, HT - 0.1), (IX, IY + 0.01, HT / 2), M["galv"])
box("intake.insulation", (1.4, 0.03, 0.5), (IX, IY - 0.005, 0.25), M["insulation"])
# The outdoor air damper behind the sensor, seen through the frame, its blades open.
for i in range(7):
    box(f"intake.damper.blade.{i}", (0.02, 1.6, 0.16), (0.12, WID / 2, 0.45 + i * 0.18), M["galv"], rot=(0, math.radians(35), 0))
box("intake.damper.frame", (0.06, 1.7, 0.04), (0.12, WID / 2, 0.36), M["galv"])
# The RHPX (wall mount with HDPE filter): body 60.96 x 66.68 mm, lid on, Dwyer's grey cap.
RX, RZ = IX - 0.12, 1.28
RHPX_BODY = Vector((RX, IY - 0.018, RZ))
box("intake.rhpx.base", (0.061, 0.032, 0.067), RHPX_BODY, M["white_plastic"], bevel=0.006)
box("intake.rhpx.lid", (0.058, 0.006, 0.062), RHPX_BODY + Vector((0, -0.019, 0)), M["gray_plastic"], bevel=0.006)
cyl("intake.rhpx.logo", 0.012, 0.002, RHPX_BODY + Vector((0, -0.0225, 0.006)), (0, -1, 0), M["white_plastic"], verts=32)
text("intake.rhpx.brand", "DWYER", RHPX_BODY + Vector((0, -0.024, -0.016)), 0.006, M["ink"])
cyl("intake.rhpx.probe", 0.0095, 0.03, RHPX_BODY + Vector((0, 0, -0.05)), (0, 0, 1), M["white_plastic"], verts=32)
cyl("intake.rhpx.filter", 0.0085, 0.028, RHPX_BODY + Vector((0, 0, -0.078)), (0, 0, 1), M["hdpe"], verts=32)
# Its cable gland and the liquidtight to the plug.
GL = RHPX_BODY + Vector((-0.02, -0.004, -0.04))
cyl("intake.rhpx.gland", 0.008, 0.016, GL, (0, 0, 1), M["dark_plastic"], verts=6)
wire("intake.conduit", [GL + Vector((0, 0, -0.008)), GL + Vector((0, 0, -0.06)), GL + Vector((0.04, 0.002, -0.13)), Vector((IX + 0.03, IY - 0.02, RZ - 0.2)), Vector((IX + 0.075, IY - 0.025, RZ - 0.21))], 0.0095, M["conduit"])
# The 6BT1 outdoor air temperature sensor beside it.
box("intake.6BT1.bracket", (0.04, 0.004, 0.06), (RX + 0.14, IY - 0.002, RZ + 0.01), M["galv"])
cyl("intake.6BT1.probe", 0.003, 0.07, (RX + 0.14, IY - 0.02, RZ - 0.04), (0, 0, 1), M["emt"], verts=16)
box("intake.6BT1.clip", (0.02, 0.02, 0.012), (RX + 0.14, IY - 0.012, RZ + 0.005), M["dark_plastic"])
tag("intake.6BM1", "6BM1", (RX, IY - 0.0005, RZ + 0.06), w=0.04, h=0.012)
tag("intake.6BT1", "6BT1", (RX + 0.14, IY - 0.0005, RZ + 0.06), w=0.04, h=0.012)
# The plug 6XP100 (sensor side) / 6XJ100 (unit side) where the sensor's lead meets the unit harness, tied to the wall.
PG = Vector((IX + 0.115, IY - 0.03, RZ - 0.21))
box("intake.plug.6XP100", (0.024, 0.016, 0.022), PG + Vector((-0.013, 0, 0)), M["white_plastic"], bevel=0.0015)
box("intake.plug.6XJ100", (0.024, 0.016, 0.022), PG + Vector((0.013, 0, 0)), M["white_plastic"], bevel=0.0015)
box("intake.plug.latch", (0.006, 0.004, 0.012), PG + Vector((0, -0.009, 0.004)), M["white_plastic"])
text("intake.plug.p1", "1", PG + Vector((-0.023, -0.0085, 0.006)), 0.004, M["ink"]); text("intake.plug.p2", "2", PG + Vector((-0.023, -0.0085, -0.006)), 0.004, M["ink"])
tag("intake.plug.tag", "6XP100", (PG.x - 0.013, IY - 0.0005, PG.z + 0.03), w=0.04, h=0.011)
tag("intake.jack.tag", "6XJ100", (PG.x + 0.03, IY - 0.0005, PG.z + 0.03), w=0.04, h=0.011)
# Wires out of each half: black 509 on pin 1, blue 508 on pin 2.
for side, sx, label in ((-1, -0.025, "B"), (1, 0.025, "A")):
    for pin, dz, c in ((1, 0.006, "black"), (2, -0.006, "blue")):
        a = PG + Vector((sx, 0, dz))
        far = Vector((IX + 0.075, IY - 0.025, RZ - 0.21 + dz * 0.2)) if side < 0 else PG + Vector((0.2, 0.005, -0.3 + dz))
        wire(f"intake.w50{9 if pin == 1 else 8}{label.lower()}", [a, a + Vector((side * 0.02, 0, 0)), (a + far) / 2 + Vector((0, -0.006, -0.02)), far], 0.0011, W[c])
    mark(f"{'PP' if side < 0 else 'PJ'}1", PG + Vector((sx + side * 0.004, -0.004, 0.006)))
    mark(f"{'PP' if side < 0 else 'PJ'}2", PG + Vector((sx + side * 0.004, -0.004, -0.006)))
mark("lookPlug", PG + Vector((0, -0.01, 0.014)))
mark("lookConduit", GL + Vector((0.05, -0.006, -0.16)))
mark("rhOutdoor", (RX - 0.05, IY - 0.12, RZ - 0.16))
# A tie on the harness.
cyl("intake.tie", 0.006, 0.004, PG + Vector((0.06, 0, -0.06)), (1, 0, 1), M["dark_plastic"], verts=12)


# ------------------------------------------------------------------ 4. the RHPX, opened (a bench beside the intake view)
# Built big enough to read: the real board is about 56 mm across. Placed on the same wall, to the left, lid off.
OX, OZ = IX + 0.48, 1.55
O = Vector((OX, IY - 0.02, OZ))
BACK = IY - 0.004
# A hollow housing: its back, four walls standing out toward the camera, and the board on standoffs inside.
box("rhpx.back", (0.061, 0.003, 0.067), (OX, BACK, OZ), M["white_plastic"], bevel=0.002)
for nm, size, off in (("top", (0.061, 0.03, 0.003), (0, -0.015, 0.032)), ("bottom", (0.061, 0.03, 0.003), (0, -0.015, -0.032)),
                      ("left", (0.003, 0.03, 0.067), (-0.029, -0.015, 0)), ("right", (0.003, 0.03, 0.067), (0.029, -0.015, 0))):
    box(f"rhpx.wall.{nm}", size, Vector((OX, BACK, OZ)) + Vector(off), M["white_plastic"], bevel=0.0008)
cyl("rhpx.probe", 0.0095, 0.03, Vector((OX, BACK - 0.015, OZ - 0.05)), (0, 0, 1), M["white_plastic"], verts=32)
cyl("rhpx.filter", 0.0085, 0.028, Vector((OX, BACK - 0.015, OZ - 0.078)), (0, 0, 1), M["hdpe"], verts=32)
# The lid, unsnapped and set beside it.
box("rhpx.lid", (0.058, 0.006, 0.062), Vector((OX + 0.07, BACK - 0.01, OZ - 0.01)), M["gray_plastic"], bevel=0.006, rot=(0, math.radians(8), 0))
text("rhpx.lid.brand", "DWYER", Vector((OX + 0.07, BACK - 0.0135, OZ - 0.025)), 0.006, M["ink"])
# The board: green, the terminal block across the top, the DIP switches low in the middle, two trimmers either side.
B = pcb.Board("rhpx", origin=(OX - 0.026, BACK - 0.009, OZ - 0.028), normal=(0, -1, 0), width=0.052, height=0.056, collection=col, seed=31)
B.traces(30, width=0.0004)
B.screws(0.004, corners=("bl", "br"))
# Six positions, 3.5 mm pitch, in two blue three-way blocks.
TB = []
for blk in range(2):
    u = 0.0055 + blk * 0.0215
    B.box(f"tblock_{blk}", u, 0.042, 0.0205, 0.009, 0.0085, M["blue_term"], bevel=0.0003)
    for k in range(3):
        x = u + 0.0035 + k * 0.0067
        B.cyl(f"tb_screw_{blk}{k}", x, 0.0465, 0.0018, 0.0007, B.M["tin"], h0=0.0085, verts=20)
        B.box(f"tb_slot_{blk}{k}", x - 0.0013, 0.0462, 0.0026, 0.0005, 0.0002, B.M["black"], h0=0.0091)
        TB.append(B.P(x, 0.0465, 0.0095))
for k, lab in enumerate(("VIN-", "VIN+", "OUT1", "OUT2", "TEMP+", "TEMP-")):
    B.label(lab, (TB[k] - B.P(0, 0, 0)).dot(B.u_axis), 0.0395, 0.0013)
    B.label(str(k + 1), (TB[k] - B.P(0, 0, 0)).dot(B.u_axis), 0.0525, 0.0013)
B.smd_field(0.006, 0.02, 0.04, 0.015, 18)
B.ic(0.018, 0.027, 8, ref="U1")
B.label("DIP SWITCH", 0.026, 0.0135, 0.0012)
B.label("ON", 0.0185, 0.0105, 0.0011)
# The DIP: a red body with five white slides; ON is up.
B.box("dip_body", 0.0175, 0.003, 0.017, 0.0085, 0.0035, M["dip_red"], bevel=0.0003)
for k in range(5):
    B.label(str(k + 1), 0.0195 + k * 0.0031, 0.0019, 0.0009)
def dip(k, on, group):
    o = B.box(f"dip_{group}_{k}", 0.0186 + k * 0.0031, 0.0045 if not on else 0.0072, 0.0018, 0.0026, 0.0011, M["dip_white"], h0=0.0035)
    o.name = f"LAB_dip_{group}_{k}"
    return o
for k in range(5):
    dip(k, False, "off")
    dip(k, k == 2, "sw3")
B.cyl("trim_rh", 0.009, 0.007, 0.003, 0.003, B.M["relay_blue"], verts=20); B.label("%RH", 0.009, 0.0022, 0.001)
B.cyl("trim_t", 0.043, 0.007, 0.003, 0.003, B.M["relay_blue"], verts=20); B.label("TEMP", 0.043, 0.0022, 0.001)
mark("lookSwitches", B.P(0.026, 0.007, 0.005))
mark("lookTerminals", B.P(0.026, 0.058, 0.009))
mark("SVM", TB[0]); mark("SVP", TB[1]); mark("SO1", TB[2])
# The two wires up from the gland (bottom left) to the terminals, one set per way it can be landed.
GIN = Vector((OX - 0.02, BACK - 0.014, OZ - 0.034))
cyl("rhpx.gland", 0.008, 0.012, GIN + Vector((0, 0, -0.004)), (0, 0, 1), M["dark_plastic"], verts=6)
wire("rhpx.cable", [GIN + Vector((0, 0, -0.01)), GIN + Vector((0, 0, -0.06)), GIN + Vector((-0.01, 0.002, -0.11))], 0.004, M["dark_plastic"])
def lead(name, colour, to, loose=False):
    s = GIN + Vector((0.0022 if colour == "blue" else -0.0022, -0.002, 0.004))
    if loose:
        # Folded back along the cavity wall, stripped end showing.
        pts = [s, s + Vector((0.004, -0.004, 0.012)), s + Vector((0.016, -0.006, 0.016)), s + Vector((0.012, -0.007, 0.006))]
    else:
        t = Vector(to)
        pts = [s, s + Vector((0, -0.006, 0.014)), Vector((t.x, t.y - 0.006, t.z - 0.016)), t + Vector((0, -0.002, -0.004)), t]
    o = wire(name, pts, 0.0011, W[colour])
    end = pts[-1]
    tip = cyl(name + "_strip", 0.0006, 0.004, end + Vector((0, 0, 0.0015)) if not loose else end, (0, 0, 1), pcb.mats()["copper"], verts=10)
    tip.name = name + "_copper"
    return [o, tip]
LANDINGS = {"right": (TB[1], TB[2], False), "vinm": (TB[1], TB[0], False), "loose": (TB[1], None, True), "swapped": (TB[2], TB[1], False)}
for key, (blue_to, black_to, loose) in LANDINGS.items():
    for o in lead(f"LAB_land_{key}_blue", "blue", blue_to) + lead(f"LAB_land_{key}_black", "black", black_to, loose=loose):
        if not o.name.startswith("LAB_"): o.name = f"LAB_land_{key}_" + o.name
mark("c508b", GIN + Vector((0.0022, -0.006, 0.013)))
mark("c509b", GIN + Vector((-0.0022, -0.006, 0.02)))
tag("rhpx.tag", "6BM1 (RHPX)", (OX, IY - 0.0005, OZ + 0.065), w=0.06, h=0.012)


# ------------------------------------------------------------------ 5. the return section (6BM2)
# A duct-mount humidity sensor on the return plenum wall, its cover off. [T] its housing: the factory part isn't shown in
# the documents; its two terminals are what 12134373 shows (+ from J5-3 on blue 510, - to J4-3 on black 511).
RTX, RTZ = 1.0, 0.9
RW = Vector((RTX, 0.62, RTZ))
box("return.wall", (1.2, 0.02, 1.2), RW + Vector((0, 0.03, 0)), M["galv"])
box("return.sensor.base", (0.085, 0.035, 0.085), RW + Vector((0, 0.0, 0)), M["gray_plastic"], bevel=0.005)
box("return.sensor.cavity", (0.075, 0.02, 0.075), RW + Vector((0, -0.01, 0)), M["white_plastic"], bevel=0.003)
cyl("return.sensor.probe", 0.008, 0.16, RW + Vector((0, 0.1, 0)), (0, 1, 0), M["white_plastic"], verts=24)
B2 = pcb.Board("rasens", origin=(RTX - 0.03, 0.62 - 0.021, RTZ - 0.03), normal=(0, -1, 0), width=0.06, height=0.06, collection=col, seed=41)
B2.traces(20, width=0.0004)
RT = B2.screw_terminal(0.02, 0.042, 2, ref="TB1", labels=["+", "-"], pitch=0.009)
B2.smd_field(0.008, 0.01, 0.045, 0.02, 12); B2.ic(0.02, 0.032, 8, ref="U1")
mark("RP", RT[0]); mark("RM", RT[1])
for i, (p, c) in enumerate(zip(RT, ("blue", "black"))):
    p = Vector(p)
    wire(f"return.w51{i}", [p, p + Vector((0, -0.006, -0.01)), Vector((RTX - 0.02 + i * 0.006, 0.6, RTZ - 0.06)), Vector((RTX - 0.05 + i * 0.006, 0.6, RTZ - 0.2))], 0.0011, W[c])
mark("c510", Vector(RT[0]) + Vector((-0.004, -0.008, -0.026)))
mark("rhReturn", RW + Vector((-0.075, -0.05, -0.065)))
tag("return.tag", "6BM2", (RTX, 0.62 - 0.0005 + 0.012, RTZ + 0.075), w=0.04, h=0.012)
box("return.sensor.cover", (0.085, 0.012, 0.085), RW + Vector((0.12, -0.012, -0.02)), M["gray_plastic"], bevel=0.005, rot=(0, math.radians(-10), 0))


# ------------------------------------------------------------------ 6. the main control box: Symbio 800 and the TD7
MX, MZ, MY = 5.85, 0.75, 0.55
box("main.plate", (0.9, 0.003, 0.9), (MX, MY + 0.002, MZ + 0.05), M["galv"])
# Symbio 800: 5.65 x 4.00 x 2.40 in, black, with its LEDs and plugs.
S8 = Vector((MX - 0.25, MY - 0.03, MZ + 0.12))
box("main.symbio800", (0.1435, 0.061, 0.1016), S8, M["dark_plastic"], bevel=0.004)
text("main.symbio.text", "SYMBIO 800", S8 + Vector((0, -0.031, 0.03)), 0.009, M["label_white"])
for i in range(6):
    box(f"main.symbio.plug.{i}", (0.018, 0.012, 0.008), S8 + Vector((-0.06 + i * 0.024, -0.03, -0.045)), M["dark_plastic"] if i % 2 else M["gray_plastic"], bevel=0.001)
for i in range(4):
    cyl(f"main.symbio.led.{i}", 0.0018, 0.002, S8 + Vector((0.045 + i * 0.007, -0.031, 0.03)), (0, -1, 0), M["green_led"], verts=12)
tag("main.1KF1", "1KF1", (S8.x, MY - 0.001, S8.z + 0.065), w=0.04, h=0.012)
# The TD7 on its bracket: 8.3 x 6.3 x 1.7 in; a 7 in screen (left dark; the Lab draws the live page on it).
TD = Vector((MX + 0.12, MY - 0.06, MZ + 0.12))
box("main.td7.bracket", (0.24, 0.04, 0.2), TD + Vector((0, 0.035, 0)), M["galv"])
box("main.td7.body", (0.2108, 0.043, 0.16), TD, M["dark_plastic"], bevel=0.006)
box("main.td7.screen", (0.155, 0.002, 0.0875), TD + Vector((0, -0.022, 0.006)), M["glass_black"])
text("main.td7.brand", "TRANE", TD + Vector((0, -0.0225, -0.064)), 0.008, M["label_white"])
mark("td7TL", TD + Vector((-0.0775, -0.024, 0.0498)))
mark("td7BR", TD + Vector((0.0775, -0.024, -0.0378)))
# The readouts: what the screen says, its alarm page, and its history (three places on the screen).
mark("alarms", TD + Vector((-0.04, -0.024, 0.02)))
mark("status", TD + Vector((0.035, -0.024, 0.02)))
mark("history", TD + Vector((0.0, -0.024, -0.025)))
# The 27 V transformers and the fused switch beside them, for the box's look.
for i, x in enumerate((MX + 0.05, MX + 0.2)):
    box(f"main.1T{2 + i}.core", (0.09, 0.06, 0.075), (x, MY - 0.035, MZ - 0.18), M["galv"], bevel=0.003)
    box(f"main.1T{2 + i}.coil", (0.055, 0.07, 0.085), (x, MY - 0.04, MZ - 0.18), M["dark_plastic"], bevel=0.008)
    tag(f"main.1T{2 + i}", f"1T{2 + i}", (x, MY - 0.001, MZ - 0.12), w=0.035, h=0.011)
box("main.1S1", (0.08, 0.07, 0.12), (MX - 0.25, MY - 0.035, MZ - 0.17), M["dark_plastic"], bevel=0.004)
box("main.1S1.handle", (0.015, 0.03, 0.05), (MX - 0.25, MY - 0.08, MZ - 0.15), M["dip_red"], bevel=0.003)
tag("main.1S1.tag", "1S1", (MX - 0.25, MY - 0.001, MZ - 0.095), w=0.03, h=0.011)
mark("lookTd7", TD + Vector((0.09, -0.024, -0.07)))

# ------------------------------------------------------------------ the doors the home view opens
mark("doorIntake", (-0.25, -0.02, 1.2))
mark("doorPanel", (4.3, -0.02, 1.0))
mark("doorReturn", (1.0, -0.02, 0.4))
mark("doorMain", (5.85, -0.02, 0.65))

# ------------------------------------------------------------------ the roof: the rooftop lessons' environment
# (sky, sun, roof deck, parapet and the neighbours, from the Voyager project's rooftop_env.py), as the rooftop unit uses.
TOOLS = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\production\projects\voyager-rtu\video\tools"
sys.path.insert(0, TOOLS)
import rooftop_env  # noqa: E402
wd = bpy.data.worlds.new("LAB_IP_WORLD"); sc.world = wd; wd.use_nodes = True
nt = wd.node_tree; bgn = nt.nodes["Background"]; sky = nt.nodes.new("ShaderNodeTexSky"); sky.name = "LAB_SKY"
AZ, EL = -28, 40
a_ = math.radians(AZ)
for k, v in (("sky_type", "MULTIPLE_SCATTERING"), ("sun_disc", False), ("sun_elevation", math.radians(EL)), ("sun_rotation", math.atan2(-math.cos(a_), math.sin(a_))),
             ("altitude", 1500.0), ("air_density", 1.0), ("aerosol_density", 1.5)):
    try: setattr(sky, k, v)
    except Exception as e: print("[sky]", k, e)
nt.links.new(sky.outputs["Color"], bgn.inputs["Color"]); bgn.inputs["Strength"].default_value = 0.07
sd = bpy.data.lights.new("LAB_SUN", "SUN"); sd.energy = 6.5; sd.angle = math.radians(1.2); sd.color = (1.0, 0.96, 0.9)
so = bpy.data.objects.new("LAB_SUN", sd); sc.collection.objects.link(so)
src = Vector((math.sin(a_) * math.cos(math.radians(EL)), -math.cos(a_) * math.cos(math.radians(EL)), math.sin(math.radians(EL))))
so.rotation_euler = (-src).to_track_quat("-Z", "Y").to_euler()
rooftop_env.build("day")
# Clear the roof clutter that would stand inside this longer unit.
for o in list(bpy.data.objects):
    if o.name.startswith("ENV_") and o.type == "MESH":
        w_ = [o.matrix_world @ Vector(c_) for c_ in o.bound_box]
        mn = Vector([min(p[i] for p in w_) for i in range(3)]); mx = Vector([max(p[i] for p in w_) for i in range(3)])
        if mx.z > -0.3 and mn.x < L + 0.6 and mx.x > -0.9 and mn.y < WID + 0.6 and mx.y > -0.6 and (mx - mn).length < 8:
            bpy.data.objects.remove(o)

bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out, len(bpy.data.objects), "objects")
