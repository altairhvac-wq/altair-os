"""
The padlock and danger tag the Lab hangs on a disconnect (lockout, 2026-12-24), as cut-out pictures.
  blender -b --factory-startup --python lock_tag.py -- <outdir> [test]
lock.png: the lock and its tag. lock-clip.png: the same on a clamp-on breaker/switch lockout. Real sizes: a 38 mm safety
padlock, a 74 x 135 mm tag.
"""
import bpy, math, os, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
out, test = a[0], len(a) > 1
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
FONT = bpy.data.fonts.load("C:/Windows/Fonts/arialbd.ttf"); PLAINF = bpy.data.fonts.load("C:/Windows/Fonts/arial.ttf")


def mat(n, c, metal=0.0, rough=0.4, coat=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if coat: b.inputs["Coat Weight"].default_value = coat
    return m


RED = mat("red", (0.52, 0.012, 0.01), 0.35, 0.32, 0.5); STEEL = mat("steel", (0.75, 0.76, 0.78), 1, 0.18)
WHITE = mat("tag", (0.86, 0.85, 0.8), 0, 0.42); INK = mat("ink", (0.012, 0.012, 0.012), 0, 0.6); TRED = mat("tagred", (0.62, 0.012, 0.012), 0, 0.45)
BRASS = mat("brass", (0.72, 0.5, 0.2), 1, 0.3); BLACK = mat("black", (0.02, 0.02, 0.02), 0, 0.45); LINE = mat("line", (0.3, 0.3, 0.28), 0, 0.6)


def slab(n, w, h, d, r, loc, m, bev=0.0):
    """A rounded rectangle facing -y, d thick."""
    cu = bpy.data.curves.new(n, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = max(0, d / 2 - bev); cu.bevel_depth = bev; cu.bevel_resolution = 4
    sp = cu.splines.new("POLY"); pts = []
    for cx, cy, s in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(0, 91, 10):
            t = math.radians(s + k); pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True
    o = bpy.data.objects.new(n, cu); o.location = loc; o.rotation_euler = (math.radians(90), 0, 0); col.objects.link(o); cu.materials.append(m)
    return o


def tube(n, pts, r, m, cyclic=False):
    cu = bpy.data.curves.new(n, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = cyclic
    o = bpy.data.objects.new(n, cu); col.objects.link(o); cu.materials.append(m)
    for s in cu.splines: s.use_smooth = True
    return o


def text(s, size, loc, m, font=FONT, parent=None, align="CENTER"):
    cu = bpy.data.curves.new(s, "FONT"); cu.body = s; cu.size = size; cu.font = font; cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = 0.00005
    o = bpy.data.objects.new(s, cu); o.location = loc; o.rotation_euler = (math.radians(90), 0, 0); col.objects.link(o); cu.materials.append(m)
    if parent: o.parent = parent
    return o


# the anchor (the hole the shackle goes through) is the origin; z up, seen from -y
R, WIRE = 0.0125, 0.0032
arc = [(R * math.cos(math.radians(t)), 0, -R + 0.003 + R * math.sin(math.radians(t))) for t in range(0, 181, 6)]
tube("shackle", [(R, 0, -0.036)] + arc + [(-R, 0, -0.036)], WIRE, STEEL)
slab("body", 0.038, 0.044, 0.019, 0.005, (0, 0, -0.053), RED, 0.0022)
slab("bodyplate", 0.026, 0.016, 0.0006, 0.002, (0, -0.0099, -0.049), WHITE)
text("DANGER", 0.0056, (0, -0.0104, -0.0465), TRED); text("LOCKED OUT", 0.0034, (0, -0.0104, -0.0522), INK)
# the tag on its tie, turned a little
e = bpy.data.objects.new("tag", None); col.objects.link(e); e.location = (-0.0115, 0.004, -0.03); e.rotation_euler = (math.radians(3), math.radians(-4), 0)
W, H = 0.074, 0.135; top = -0.055
parts = [slab("card", W, H, 0.0008, 0.005, (0, 0.008, top - H / 2), WHITE), slab("band", W - 0.008, 0.026, 0.0002, 0.003, (0, 0.0074, top - 0.029), TRED),
         slab("rim", W - 0.004, H - 0.004, 0.0001, 0.004, (0, 0.00757, top - H / 2), LINE), slab("inner", W - 0.0052, H - 0.0052, 0.00012, 0.0036, (0, 0.00752, top - H / 2), WHITE)]
bpy.ops.mesh.primitive_torus_add(major_radius=0.0042, minor_radius=0.0011, location=(0, 0.0074, top - 0.0085), rotation=(math.radians(90), 0, 0)); g = bpy.context.object; g.data.materials.append(BRASS)
bpy.ops.mesh.primitive_cylinder_add(radius=0.0034, depth=0.0004, location=(0, 0.0073, top - 0.0085), rotation=(math.radians(90), 0, 0)); h = bpy.context.object; h.data.materials.append(BLACK)
parts += [g, h, text("DANGER", 0.0165, (0, 0.0071, top - 0.0292), WHITE), text("DO NOT", 0.0135, (0, 0.0071, top - 0.054), INK), text("OPERATE", 0.0135, (0, 0.0071, top - 0.0685), INK),
          text("Name", 0.0062, (-W / 2 + 0.006, 0.0071, top - 0.089), INK, PLAINF, align="LEFT"), text("Date", 0.0062, (-W / 2 + 0.006, 0.0071, top - 0.104), INK, PLAINF, align="LEFT"),
          text("My lock. My key.", 0.0062, (0, 0.0071, top - 0.122), TRED)]
for z in (0.0915, 0.1065): parts.append(slab("ln", W - 0.034, 0.0005, 0.0001, 0.0002, (0.011, 0.0071, top - z), LINE))
for p in parts: p.parent = e
tie = tube("tie", [(-0.0015 + 0.0035 * math.cos(math.radians(t)), 0.0055 + 0.003 * math.sin(math.radians(t) * 2) * 0.3, -0.0445 + 0.019 * math.sin(math.radians(t))) for t in range(0, 360, 12)], 0.0009, BLACK, True); tie.parent = e
# the clamp-on lockout: a red body over the toggle's ON side, its thumbscrew, the tab the shackle goes through
clip = [slab("clip", 0.034, 0.024, 0.016, 0.003, (0, 0.006, 0.0125), RED, 0.0014), slab("clip2", 0.018, 0.012, 0.006, 0.003, (0, 0.004, -0.0005), RED, 0.001)]
bpy.ops.mesh.primitive_cylinder_add(radius=0.0058, depth=0.007, location=(0, -0.004, 0.0145), rotation=(math.radians(90), 0, 0)); k = bpy.context.object; k.data.materials.append(BLACK); clip.append(k)
b = k.modifiers.new("b", "BEVEL"); b.width = 0.0008; b.segments = 2

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.85, 0.95, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
for loc, en, size in (((-0.5, -0.7, 0.6), 14, 0.5), ((0.6, -0.6, 0.0), 5, 0.6), ((0, -0.3, 0.7), 5, 0.3)):
    l = bpy.data.lights.new("l", "AREA"); l.energy = en; l.size = size; lo = bpy.data.objects.new("l", l); lo.location = loc; col.objects.link(lo)
    lo.rotation_euler = (Vector((0, 0, -0.08)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
# The frame: 0.1 m wide, 0.26 m tall, the anchor 0.03 m under the top edge.
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); col.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 0.26; cam.location = (0, -1, -0.1); cam.rotation_euler = (math.radians(90), 0, 0)
sc.render.engine = "CYCLES"
try:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
except Exception as x: print("cpu", x)
sc.cycles.samples = 48 if test else 256; sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = -0.75
sc.render.film_transparent = True; sc.render.image_settings.color_mode = "RGBA"
sc.render.resolution_x, sc.render.resolution_y = (400, 1040) if test else (800, 2080)
for name, show in (("lock", False), ("lock-clip", True)):
    for o in clip: o.hide_render = not show
    sc.render.filepath = os.path.join(out, name + ".png"); bpy.ops.render.render(write_still=True)
