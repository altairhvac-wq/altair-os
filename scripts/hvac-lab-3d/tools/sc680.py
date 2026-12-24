"""
The Lab's clamp meter: a Fieldpiece SC680-style true-RMS clamp meter, built to the maker's manual and flyer
(lib/parts/FIELDPIECE_RESEARCH.md: 301.5 x 79.5 x 50 mm, yellow shell, grey swivel jaw, the 12-position dial, the
six-key pad, the dual-line LCD, COM and + jacks, T1/T2 thermocouple slots).

Rendered in layers for the Lab's bench, all orthographic and face-on so the web page can lay live parts over them:
  face.png   the meter with its knob left off, the LCD dark (the page draws the live LCD, the lights and the knob)
  knob.png   the selector knob alone, square, centred on the dial's axis (the page turns it)
  layout.json  where everything sits, in % of face.png

  blender -b --factory-startup --python sc680.py -- <out_dir> [px_per_mm] [samples]
"""
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "lib"))
from parts import kit, studio  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
PXMM = float(args[1]) if len(args) > 1 else 6.0
SAMPLES = int(args[2]) if len(args) > 2 else 128
os.makedirs(OUT, exist_ok=True)

MM = 0.001
H, W, D = 301.5, 79.5, 50.0
DIAL = (0.0, 124.0)          # dial axis (u, v)
DIAL_R = 22.0                # the dial face (a little over the real 41 mm, so its legends can be read on a screen)
LCD = (0.0, 55.5, 46.0, 33.0)  # centre u, centre v, width, height


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(name, rgb, rough=0.4, metal=0.0, coat=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.25
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = 1.0
    return m


studio.empty_scene()
sc = bpy.context.scene
YEL = material("SC_yellow", srgb("#F2BD00"), rough=0.38, coat=0.25)
JAW = material("SC_jaw", srgb("#8C8E91"), rough=0.62)
KEY = material("SC_key", srgb("#A9ACAF"), rough=0.7)
KNOB = material("SC_knob", srgb("#B9BBBD"), rough=0.5)
BLK = material("SC_black", (0.012, 0.012, 0.013), rough=0.45)
INK = material("SC_ink", (0.01, 0.01, 0.01), rough=0.55)
WHT = material("SC_white", srgb("#EDEDEA"), rough=0.5)
RED = material("SC_red", srgb("#C8161D"), rough=0.4)
LCDM = material("SC_lcd_off", (0.03, 0.045, 0.06), rough=0.08)
BEZ = material("SC_bezel", (0.02, 0.02, 0.022), rough=0.35)
LEDM = material("SC_led", srgb("#7A0F12"), rough=0.12)
TC = material("SC_tc", srgb("#C2581E"), rough=0.4)
BOLD = kit.font("bold")
REG = kit.font("regular")

coll = bpy.data.collections.new("SC680")
sc.collection.children.link(coll)
objs = {}


def link(o, group="face"):
    coll.objects.link(o)
    objs.setdefault(group, []).append(o)
    return o


def profile(name, outlines, depth, w_mid, mat, bevel=2.5, group="face"):
    """A flat shape (outer outline, then any holes; (u, v) mm) extruded `depth` mm about w_mid, its edges rounded."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(0.01, depth / 2 - bevel) * MM
    cu.bevel_depth = bevel * MM
    cu.bevel_resolution = 4
    cu.offset = 0.0
    for pts in outlines:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (u, v) in enumerate(pts):
            sp.points[i].co = (u * MM, v * MM, 0, 1)
        sp.use_cyclic_u = True
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    o.location = (0, 0, w_mid * MM)
    return link(o, group)


def inset(pts, d):
    """Pulls an outline in by d mm (the bevel grows it back out)."""
    n = len(pts)
    out = []
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        t = (c - a).normalized()
        nrm = Vector((t.y, -t.x))
        out.append(tuple(b + nrm * -d))
    return out


def box(name, u, v, w, du, dv, dw, mat, r=0.0, group="face"):
    """A box centred at (u, v, w), size (du, dv, dw) mm, edges rounded r."""
    import bmesh
    bm = bmesh.new()
    res = bmesh.ops.create_cube(bm, size=1.0)
    for vv in res["verts"]:
        vv.co = Vector((vv.co.x * du, vv.co.y * dv, vv.co.z * dw))
    if r > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=min(r, du / 2.05, dv / 2.05, dw / 2.05), segments=3, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    o.matrix_world = Matrix.Translation(Vector((u, v, w)) * MM) @ Matrix.Scale(MM, 4)
    return link(o, group)


def cyl(name, u, v, w, r, depth, mat, seg=48, r2=None, group="face"):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    o.matrix_world = Matrix.Translation(Vector((u, v, w + depth / 2)) * MM) @ Matrix.Scale(MM, 4)
    return link(o, group)


def text(name, body, u, v, w, size, mat, font=BOLD, align="CENTER", shear=0.0, rot=0.0, group="face"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size * 1.4 * MM
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.extrude = 0.02 * MM
    cu.shear = shear
    if font:
        cu.font = font
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    o.location = (u * MM, v * MM, w * MM)
    o.rotation_euler = (0, 0, math.radians(rot))
    return link(o, group)


def hw(v):
    """Half the handle's width at height v (mm), from the flyer photo: about 56 wide, waisted at the keypad, flaring
    to the full 79.5 at the head."""
    if v < 105:
        return 28.0 - 1.2 * math.exp(-((v - 90) / 12) ** 2)
    if v < 150:
        return 28.6 + (v - 105) * 0.01
    t = min(1.0, (v - 150) / 38)
    return 29.0 + (W / 2 - 29.0) * (t * t * (3 - 2 * t))


# ------------------------------------------------------------------ the shell (yellow): handle and head
FRONT = D / 2   # the face at w = +25
BEV = 3.0
right = []
r0 = 13.0
for i in range(0, 13):   # the rounded bottom corner
    a = math.radians(-90 + 90 * i / 12)
    right.append((hw(r0) - BEV - r0 + r0 * math.cos(a), BEV + r0 + r0 * math.sin(a)))
v = r0 + BEV
while v < 192:
    v += 2.0
    right.append((hw(v) - BEV, v))
# the shoulder: round over into the jaw
for i in range(1, 9):
    a = math.radians(90 * i / 8)
    right.append((hw(192) - BEV - 6.0 + 6.0 * math.cos(a), 192 + 6.0 * math.sin(a)))
outline = right + [(-u, vv) for (u, vv) in reversed(right)]
shell = profile("SC_shell", [outline], D, 0.0, YEL, bevel=BEV)

# ------------------------------------------------------------------ the swivel jaw (grey), with its window


def tear(cx, cy, rx, ry_top, ry_bot, n=96, point=0.32):
    pts = []
    for i in range(n):
        th = 2 * math.pi * i / n
        c, s = math.cos(th), math.sin(th)
        ry = ry_top if c > 0 else ry_bot
        x = rx * s * (1 - point * max(0.0, c) ** 3)
        pts.append((x, cy + ry * c))
    return pts


jaw_out = tear(0.0, 241.0, W / 2 - 1.0, 60.5, 52.0)
jaw_in = tear(0.0, 228.0, 20.5, 32.5, 31.0, point=0.4)
profile("SC_jaw", [inset(jaw_out, 2.0), list(reversed(inset(jaw_in, -2.0)))], 32.0, -2.0, JAW, bevel=2.0)
# Where the two jaws meet at the tip, and the jaw's parting line by the head.
box("SC_jaw_gap", 2.0, 286.0, 14.1, 0.9, 28.0, 0.5, BLK)
box("SC_jaw_gap2", -2.5, 191.0, 14.1, 0.9, 8.0, 0.5, BLK)
text("SC_jaw_l", "CAT.IV 600V\nCAT.III 1000V", -27.0, 236.0, 14.1, 1.7, material("SC_jaw_ink", srgb("#5E6063"), 0.7), font=BOLD, rot=90)
text("SC_jaw_r", "600A~  600A=  +", 27.0, 236.0, 14.1, 1.8, material("SC_jaw_ink", srgb("#5E6063"), 0.7), font=BOLD, rot=-90)
for s in (-1, 1):
    box(f"SC_badge_{s}", s * 5.0, 294.0 - (s + 1) * 2.0, 14.2, 4.0, 4.0, 0.4, material("SC_badge", srgb("#6E7073"), 0.5), r=0.6)
# the trigger on the left shoulder, the ridged tab on the right edge
box("SC_trigger", -W / 2 - 3.0, 176.0, 0.0, 9.0, 22.0, 26.0, JAW, r=3.0)
for i in range(6):
    box(f"SC_tab_{i}", W / 2 - 1.0, 222.0 + i * 3.0, -2.0, 3.0, 1.4, 24.0, JAW, r=0.6)

# ------------------------------------------------------------------ the face
F = FRONT + 0.05
# Red seam where the jaw head meets the body, following the body's width there.
box("SC_seam", 0.0, 163.0, F - 0.4, 2 * hw(163) - 3.0, 1.2, 1.0, RED)
text("SC_logo", "Fieldpiece", 0.0, 173.5, F, 6.2, INK, font=BOLD, shear=0.22)
# the red LED window and the green continuity LED beside it
cyl("SC_led_red", -4.0, 152.0, F - 0.6, 2.0, 1.2, LEDM)
cyl("SC_led_grn", 4.0, 152.0, F - 0.6, 2.0, 1.2, material("SC_led_g", srgb("#0F4A1C"), 0.12))
cyl("SC_led_ring_r", -4.0, 152.0, F - 0.9, 2.7, 1.0, BLK)
cyl("SC_led_ring_g", 4.0, 152.0, F - 0.9, 2.7, 1.0, BLK)

# The dial: a raised ring, the yellow face, black dividers and legends, the black OFF wedge.
du, dv = DIAL
cyl("SC_dial_ring", du, dv, F - 0.5, DIAL_R + 1.6, 1.6, YEL, seg=96)
cyl("SC_dial_face", du, dv, F + 0.6, DIAL_R, 0.5, YEL, seg=96)
LEG = [
    ("OFF", None), ("Hz\n100A~\nV~", None), ("Hz\n600A~\nV~", None), ("V=\nA=", None), ("Hz %", None), ("\u00b5A=", None),
    ("L1L2\nL1L3", None), ("\u00b0F\u00b0C\nT1-T2", None), ("MFD", None), ("NCV", None), ("\u00b7)))\n\u03a9", None), ("W", None),
]
FACE_W = F + 1.12
for i, (lab, _) in enumerate(LEG):
    a = math.radians(90 - 30 * i)
    ca, sa = math.cos(a), math.sin(a)
    if i == 0:
        # the OFF wedge, 12 o'clock
        import bmesh
        bm = bmesh.new()
        r1, r2 = 13.2, DIAL_R - 0.6
        vs = []
        for k in range(9):
            t = math.radians(90 - 13 + 26 * k / 8)
            vs.append(bm.verts.new((du + r2 * math.cos(t), dv + r2 * math.sin(t), 0)))
        for k in range(8, -1, -1):
            t = math.radians(90 - 13 + 26 * k / 8)
            vs.append(bm.verts.new((du + r1 * math.cos(t), dv + r1 * math.sin(t), 0)))
        bm.faces.new(vs)
        me = bpy.data.meshes.new("SC_off")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(BLK)
        o = bpy.data.objects.new("SC_off", me)
        o.matrix_world = Matrix.Translation(Vector((0, 0, FACE_W)) * MM) @ Matrix.Scale(MM, 4)
        link(o)
        text("SC_leg_0", "OFF", du, dv + 17.4, FACE_W + 0.03, 2.3, WHT)
        continue
    # dividers between positions
    b = math.radians(90 - 30 * i + 15)
    box(f"SC_div_{i}", du + 17.3 * math.cos(b), dv + 17.3 * math.sin(b), FACE_W, 0.35, 8.0, 0.05, INK).rotation_euler = (0, 0, b - math.pi / 2)
    lines = lab.count("\n") + 1
    size = 2.25 if lines == 1 else 1.75 if lines == 2 else 1.45
    text(f"SC_leg_{i}", lab, du + 17.6 * ca, dv + 17.6 * sa, FACE_W, size, INK)
# the knob, its own layer: a light grey round grip with a long pointer bar across it
cyl("SC_knob_base", du, dv, FACE_W, 12.2, 3.0, KNOB, seg=96, r2=11.6, group="knob")
box("SC_knob_bar", du, dv + 1.0, FACE_W + 5.0, 6.4, 27.0, 6.0, KNOB, r=2.6, group="knob")
box("SC_knob_line", du, dv + 9.6, FACE_W + 8.05, 1.3, 7.0, 0.2, INK, group="knob")

# The keypad: Wireless and backlight on top, Range and H/M/m below, Select between them spanning both rows.
KEYS = {
    "wireless": (-17.5, 96.0, 13.5, 8.5, "((\u2022))"),
    "light": (17.5, 96.0, 13.5, 8.5, "\u2600"),
    "range": (-17.5, 84.5, 13.5, 8.5, "RANGE"),
    "hold": (17.5, 84.5, 13.5, 8.5, "H/M/m"),
    "select": (0.0, 90.25, 14.0, 20.0, "SELECT"),
}
for k, (u, v, w_, h_, lab) in KEYS.items():
    box(f"SC_key_{k}", u, v, F + 0.6, w_, h_, 3.0, KEY, r=1.8)
    if lab == "\u2600":
        # the backlight key's sun: a disc and eight rays (Arial has no sun)
        cyl("SC_sun", u, v, F + 2.1, 1.05, 0.05, INK, seg=24)
        for j in range(8):
            a = math.radians(45 * j)
            box(f"SC_ray_{j}", u + 1.95 * math.cos(a), v + 1.95 * math.sin(a), F + 2.13, 0.32, 0.9, 0.04, INK).rotation_euler = (0, 0, a - math.pi / 2)
        continue
    text(f"SC_keylab_{k}", lab, u, v, F + 2.15, 1.9 if len(lab) > 3 else 2.6, INK)
text("SC_zero", "ZERO A=", 17.5, 102.2, F, 1.4, INK)
text("SC_fc", "\u00b0F \u00b0C", 0.0, 102.2, F, 1.4, INK)
text("SC_model", "SC680", 0.0, 76.0, F, 4.0, INK, font=BOLD, shear=0.22)

# The LCD: a black bezel and the glass (dark: the page draws what it shows).
lu, lv, lw, lh = LCD
box("SC_lcd_bezel", lu, lv, F - 0.2, lw + 5.0, lh + 5.0, 1.0, BEZ, r=2.0)
box("SC_lcd", lu, lv, F + 0.32, lw, lh, 0.2, LCDM, r=0.8)
# The label block and the thermocouple slots.
text("SC_lbl1", "TRUE RMS  JOB LINK\u00ae METER", 0.0, 34.6, F, 1.35, INK)
text("SC_lbl2", "CAT III 1000V  CAT IV 600V   MAX 750VAC / 1000VDC", 0.0, 32.0, F, 1.05, INK, font=REG)
for s, nm in ((-1, "T1"), (1, "T2")):
    box(f"SC_tc_{nm}", s * 11.0, 27.0, F - 0.1, 11.0, 4.6, 0.6, BLK, r=0.8)
    box(f"SC_tcp_{nm}a", s * 11.0 - 1.8, 27.0, F + 0.1, 1.4, 2.2, 0.5, TC)
    box(f"SC_tcp_{nm}b", s * 11.0 + 1.8, 27.0, F + 0.1, 1.4, 2.2, 0.5, TC)
    text(f"SC_tcl_{nm}", nm, s * 11.0, 22.6, F, 1.4, INK)
# The jacks: COM (black tag) and + (red tag, red inner ring), the TEMP slide between them.
JACKS = {"com": (-14.0, 13.5), "plus": (14.0, 13.5)}
for k, (u, v) in JACKS.items():
    cyl(f"SC_jack_{k}", u, v, F - 2.0, 5.2, 2.4, BLK)
    if k == "plus":
        cyl("SC_jack_plus_ring", u, v, F + 0.2, 3.6, 0.3, RED)
    cyl(f"SC_jack_{k}_hole", u, v, F + 0.3, 2.0, 0.3, material("SC_hole", (0.0, 0.0, 0.0), 0.9))
    box(f"SC_tag_{k}", u, v + 7.2, F, 7.5, 3.2, 0.3, BLK if k == "com" else RED, r=0.5)
    text(f"SC_tagl_{k}", "COM" if k == "com" else "+", u, v + 7.2, F + 0.2, 1.6, WHT)
box("SC_temp_slot", 0.0, 13.5, F - 0.1, 9.0, 4.0, 0.4, BLK, r=1.0)
box("SC_temp_slide", -2.0, 13.5, F + 0.2, 3.5, 3.0, 1.2, WHT, r=0.6)
text("SC_temp_l", "TEMP", 0.0, 8.2, F, 1.3, INK)


# ------------------------------------------------------------------ renders
def lights():
    for o in list(bpy.data.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
    def area(name, loc, power, size, colour=(1, 1, 1)):
        L = bpy.data.lights.new(name, "AREA")
        L.energy = power
        L.size = size
        L.color = colour
        o = bpy.data.objects.new(name, L)
        o.location = loc
        o.rotation_euler = (Vector((0, 0.14, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    area("key", (-0.35, 0.55, 0.65), 7.0, 0.5, (1.0, 0.97, 0.93))
    area("fill", (0.45, 0.1, 0.55), 2.6, 0.7, (0.92, 0.95, 1.0))
    area("rim", (0.1, 0.6, -0.3), 2.0, 0.4)
    w = bpy.data.worlds.new("SCW")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.42, 0.42, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.22
    sc.world = w


studio.setup(sc, samples=SAMPLES)
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
sc.view_settings.look = "None"
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
lights()


def ortho(cx, cy, wmm, hmm, name):
    cam = bpy.data.objects.get("SC_CAM") or bpy.data.objects.new("SC_CAM", bpy.data.cameras.new("SC_CAM"))
    if cam.name not in sc.collection.objects:
        sc.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(wmm, hmm) * MM
    cam.data.clip_start = 0.01
    cam.data.clip_end = 2.0
    cam.location = (cx * MM, cy * MM, 0.5)
    cam.rotation_euler = (0, 0, 0)
    sc.camera = cam
    sc.render.resolution_x = int(round(wmm * PXMM))
    sc.render.resolution_y = int(round(hmm * PXMM))
    sc.render.resolution_percentage = 100
    sc.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)


def show(groups):
    for g, os_ in objs.items():
        for o in os_:
            o.hide_render = g not in groups


# The face: the whole meter (a margin for the trigger), no knob.
FW, FH = W + 12.0, H + 4.0
show({"face"})
ortho(0.0, H / 2, FW, FH, "face.png")
# The knob: a square around the dial's axis, the knob alone.
KS = 30.0
show({"knob"})
ortho(du, dv, KS, KS, "knob.png")
def pct(u, v):
    """(u, v) mm on the meter to % of face.png (left, top)."""
    return [round((u + FW / 2) / FW * 100, 3), round((H / 2 + FH / 2 - v) / FH * 100, 3)]


lay = {
    "mm": {"w": FW, "h": FH},
    "dial": {"at": pct(du, dv), "r": round(DIAL_R / FW * 100, 3), "knob": round(KS / FW * 100, 3), "positions": [l for l, _ in LEG]},
    "lcd": {"at": pct(lu - lw / 2, lv + lh / 2), "w": round(lw / FW * 100, 3), "h": round(lh / FH * 100, 3)},
    "keys": {k: {"at": pct(u - w_ / 2, v + h_ / 2), "w": round(w_ / FW * 100, 3), "h": round(h_ / FH * 100, 3)} for k, (u, v, w_, h_, _) in KEYS.items()},
    "jacks": {k: pct(u, v) for k, (u, v) in JACKS.items()},
    "leds": {"red": pct(-4.0, 152.0), "green": pct(4.0, 152.0), "r": round(2.0 / FW * 100, 3)},
}
with open(os.path.join(OUT, "layout.json"), "w") as fh:
    json.dump(lay, fh, indent=1)
print("SC680 done", OUT)
