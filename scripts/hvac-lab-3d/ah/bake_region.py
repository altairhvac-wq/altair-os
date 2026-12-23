"""
Bakes one region of the air handler's lab scene (its film-quality lighting: the room's lights, the windows, shadows and
bounce light) into a lightmap, for the Lab's real-time 3D view. The region's
objects get their own UV layout ("bake", each part a patch sized by its area), Cycles bakes the light reaching them into one image (no surface colour), and
export_glb.py writes the whole scene, the lightmapped parts grouped apart with the lightmap's name on them.

  blender -b ah_lab.blend --python bake_region.py -- <region> <size> <samples> <out.glb>
  region: coils (for now)

STATUS 2026-12-22 (not live): the lightmap image itself comes out right (smooth, soft light on the panels), but in the
3D view the pipes show bright and dark streaks and one panel bakes black. Open questions: which way up three.js reads
this image (Stage3D's tex.flipY), why the pipes' strips disagree, and whether open doors in the scene shade the skin.
Next: a test scene of one lit box and one pipe, baked and viewed, to settle the image orientation; then 512 samples.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
region, size, samples, out = args[0], int(args[1]), int(args[2]), args[3]
REGIONS = {
    # The coil sections, their valves and piping, the freezestat, the filters beside them (room metres, z up).
    "coils": ((-0.8, -2.62, -0.05), (3.6, 0.38, 2.3)),
}
lo, hi = (Vector(v) for v in REGIONS[region])

sc = bpy.context.scene
sc.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
except Exception:
    pass
sc.cycles.samples = samples
sc.cycles.use_denoising = False
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"


def inside(o):
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(p.x for p in w), min(p.y for p in w), min(p.z for p in w)))
    mx = Vector((max(p.x for p in w), max(p.y for p in w), max(p.z for p in w)))
    return all(mn[i] <= hi[i] and mx[i] >= lo[i] for i in range(3))


picked = [o for o in sc.objects if o.type in ("MESH", "CURVE", "FONT") and not o.hide_render and o.name.startswith(("AHU__", "LAB_")) and inside(o)]
# Ducts and pipes that only pass through the region still bake whole: they are long, so leave the big risers out.
picked = [o for o in picked if not o.name.startswith(("LAB_supply_riser", "LAB_return_riser", "LAB_oa_", "LAB_relief", "LAB_ahu_pad"))]
# Inside the casing, out of sight: the coils' fins and tubes have so much surface they would take the whole image and
# leave the outside a speck each. They keep their plain colour.
INSIDE = ("_fins", "_tubes", "return_bends", "_liner", "_core", "_supports", "blankoff", "_pool", "coil_water", "wheel", "inlet_cone", "isolators", "fan_plenum")
picked = [o for o in picked if not any(k in o.name for k in INSIDE)]
# Hidden from every view (the sections' floors, the filters behind their doors, the coil casing inside the skin), and
# the printed labels: left out. Still in the scene, so they still cast their shadows.
HIDDEN = ("_floor_", "fan_bulkhead", "drain_pan", "coil_casing", "base_cross", "filter_media", "filter_frames", "filter_tracks", "HW_coil_casing", "LAB_lbl", "_lbl_", "_label", "_txt")
picked = [o for o in picked if o.type != "FONT" and not any(k in o.name for k in HIDDEN)]


def surface(o):
    sc_ = o.matrix_world.to_scale()
    if o.type != "MESH":
        return 0.05
    return sum(f.area for f in o.data.polygons) * abs(sc_.x * sc_.y * sc_.z) ** (2 / 3)


# Small parts (screws, nuts, little fittings) are too small for their light to vary across them: they keep the
# real-time lighting, and the image goes to the surfaces you see.
picked = [o for o in picked if surface(o) >= 0.012]
print("BAKE", region, len(picked), "objects")
bpy.ops.object.select_all(action="DESELECT")
for o in picked:
    o.select_set(True)
bpy.context.view_layer.objects.active = picked[0]
# Curves and text become meshes; a mesh shared by two parts gets its own copy (they would share texels). Done one by
# one: make_single_user over the whole selection duplicated objects in place, and a copy sitting inside its original
# bakes black (the original's surface blocks every ray).
bpy.ops.object.select_all(action="DESELECT")
curves = [o for o in picked if o.type in ("CURVE", "FONT")]
for o in curves:
    o.select_set(True)
if curves:
    bpy.context.view_layer.objects.active = curves[0]
    bpy.ops.object.convert(target="MESH")
for o in picked:
    if o.data.users > 1:
        o.data = o.data.copy()
bpy.ops.object.select_all(action="DESELECT")
for o in picked:
    o.select_set(True)
bpy.context.view_layer.objects.active = picked[0]
# Faces turned outward. A render flips a backward face toward the camera, so a mirrored part looks fine in the
# pictures; a bake has no camera, and a backward face gathers its light from inside the unit: black.
for o in picked:
    bm_ = bmesh.new()
    bm_.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
    bm_.to_mesh(o.data)
    bm_.free()
for o in picked:
    me = o.data
    uv = me.uv_layers.get("bake") or me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    # The bake writes through the render UV map, not the one selected for editing: make the bake layout both.
    uv.active_render = True
# Each part unwrapped on its own, then given its own patch of the image, sized by its surface area (Blender's packer
# keeps each object's islands in its own 0-1 square, so they would all land on top of each other).
# Unwrapped one part at a time: all together, Blender packs every part into one square, the small ones shrink past
# what a float can hold, and their layouts collapse to nothing (zero area: no pixels to bake into).
for o in picked:
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
# Each part's share of the image follows its surface, up to a cap, so one big panel can't crowd out the small parts.
area = {o.name: max(2e-4, sum(f.area for f in o.data.polygons) * abs(o.matrix_world.to_scale().x * o.matrix_world.to_scale().y * o.matrix_world.to_scale().z) ** (2 / 3)) for o in picked}
order = sorted(picked, key=lambda o: -area[o.name])
PAD = 2.0 / size


def shelf(k, f):
    """Shelf-pack squares sized by surface (k*sqrt(area)), never under f pixels across. Returns placements, or None if
    they overflow the unit square."""
    x = y = row = 0.0
    out = {}
    for o in order:
        side = max(k * math.sqrt(area[o.name]), f / size)
        if x + side > 1:
            x, y, row = 0.0, y + row + PAD, 0.0
        if side > 1 or y + side > 1:
            return None
        out[o.name] = (x, y, side)
        x += side + PAD
        row = max(row, side)
    return out


# Every surface at the same sharpness (pixels per metre), a part never under f pixels across.
best = None
f = 12.0
lo_k, hi_k = 0.0, 10.0
for _ in range(40):
    k = (lo_k + hi_k) / 2
    got = shelf(k, f)
    if got: best, lo_k = got, k
    else: hi_k = k
best = best or shelf(0.0, f)
print("PIXELS PER METRE about %.0f" % (lo_k * size))
for o in picked:
    x0, y0, side = best[o.name]
    data = o.data.uv_layers["bake"].data
    # Blender scales all the parts' layouts together; each is stretched back to fill its own patch (aspect kept).
    xs = [d.uv.x for d in data]
    ys = [d.uv.y for d in data]
    if not xs:
        continue
    ux, uy = min(xs), min(ys)
    span = max(max(xs) - ux, max(ys) - uy, 1e-9)
    inner = side * 0.94
    for d in data:
        d.uv = (x0 + side * 0.03 + (d.uv.x - ux) / span * inner, y0 + side * 0.03 + (d.uv.y - uy) / span * inner)
print("PACKED", len(best), "parts, scale", round(lo_k, 4))

# The target image: float, so the light isn't clipped.
img = bpy.data.images.new(f"BAKE_{region}", size, size, alpha=False, float_buffer=True)
PLAIN = bpy.data.materials.new("BAKE_plain")
PLAIN.use_nodes = True
for o in picked:
    if not o.material_slots:
        o.data.materials.append(PLAIN)
    for slot in o.material_slots:
        if slot.material is None:
            slot.material = PLAIN
        m = slot.material
        if not m.use_nodes:
            m.use_nodes = True
        n = m.node_tree.nodes.get("BAKE_TARGET") or m.node_tree.nodes.new("ShaderNodeTexImage")
        n.name = "BAKE_TARGET"
        n.image = img
        for x in m.node_tree.nodes:
            x.select = False
        n.select = True
        m.node_tree.nodes.active = n
# The light alone (a lightmap): how much light reaches each point of each surface, from the room's lights, the windows
# and the bounce off everything around, with every shadow, but none of the surface's own colour. The 3D view multiplies
# it by each part's own colour, so the parts keep their colours exactly and only gain the light (no grain or grime
# baked in at a few pixels per part, which is what made the first, full-colour bake look blotchy).
# One bake for all the parts together: the scene is prepared once instead of once per part.
import numpy as np
bpy.ops.object.select_all(action="DESELECT")
for o in picked:
    o.select_set(True)
bpy.context.view_layer.objects.active = picked[0]
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4, use_clear=True)
px = np.empty(size * size * 4, dtype=np.float32)
img.pixels.foreach_get(px)
L = px.reshape(size, size, 4)[:, :, :3].copy()
cover = L.max(axis=2) > 0
print("BAKED, light: max %.3f, median %.4f, covered share %.3f" % (L.max(), np.median(L[cover]) if cover.any() else 0, cover.mean()), flush=True)


def soften(a, m, r):
    """Normalized box blur inside the mask: smooths the sampling grain without pulling in the black between patches."""
    k = 2 * r + 1
    def box(x):
        c = np.cumsum(np.pad(x, ((r + 1, r), (0, 0)) + ((0, 0),) * (x.ndim - 2), mode="constant"), axis=0)
        x = c[k:] - c[:-k]
        c = np.cumsum(np.pad(x, ((0, 0), (r + 1, r)) + ((0, 0),) * (x.ndim - 2), mode="constant"), axis=1)
        return c[:, k:] - c[:, :-k]
    mf = m.astype(np.float32)
    num = box(a * mf[:, :, None])
    den = box(mf)[:, :, None]
    return np.where(den > 0, num / np.maximum(den, 1e-6), 0)


# A report on the biggest parts: how much of each patch the part covers, and how much light it got.
for o in order[:24]:
    x0, y0, side = best[o.name]
    a_, b_ = int(x0 * size), min(size, int((x0 + side) * size) + 1)
    c_, d_ = int(y0 * size), min(size, int((y0 + side) * size) + 1)
    m_ = cover[c_:d_, a_:b_]
    print("PATCH %-48s %4dpx cover %.2f light %.3f" % (o.name[:48], b_ - a_, m_.mean(), float(np.median(L[c_:d_, a_:b_][m_])) if m_.any() else 0.0))
# Each part's patch on its own, so no part borrows its neighbour's light.
for o in picked:
    x0, y0, side = best[o.name]
    a_, b_ = int(x0 * size), min(size, int((x0 + side) * size) + 1)
    c_, d_ = int(y0 * size), min(size, int((y0 + side) * size) + 1)
    sub, msk = L[c_:d_, a_:b_], cover[c_:d_, a_:b_]
    if msk.any():
        L[c_:d_, a_:b_] = np.where(msk[:, :, None], soften(soften(sub, msk, 1), msk, 1), sub)


def fill(a, m):
    """Fills everything outside the patches from the nearest light (push-pull), so the image's smaller copies (the
    GPU's mipmaps, used for anything not close up) don't average the thin parts' light with black and turn them dark."""
    levels = [(a * m[:, :, None], m.astype(np.float32))]
    while levels[-1][1].shape[0] > 1:
        c, w = levels[-1]
        h2 = c.shape[0] // 2
        c = c[:h2 * 2, :h2 * 2].reshape(h2, 2, h2, 2, 3).sum(axis=(1, 3))
        w = w[:h2 * 2, :h2 * 2].reshape(h2, 2, h2, 2).sum(axis=(1, 3))
        levels.append((c, w))
    c, w = levels[-1]
    up = c / np.maximum(w, 1e-6)[:, :, None]
    for c, w in reversed(levels[:-1]):
        up = np.repeat(np.repeat(up, 2, axis=0), 2, axis=1)[:c.shape[0], :c.shape[1]]
        here = c / np.maximum(w, 1e-6)[:, :, None]
        up = np.where((w > 0)[:, :, None], here, up)
    return up


L = fill(L, cover)
# Stored scaled into 0-1 (sRGB-encoded for precision in the shadows); the 3D view multiplies it back by lm_scale.
scale = float(np.percentile(L[cover], 99.7)) if cover.any() else 1.0
v = np.clip(L / scale, 0, 1)
enc = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
lm = bpy.data.images.new(f"LM_{region}", size, size, alpha=False)
lm.colorspace_settings.name = "sRGB"
rgba = np.ones((size, size, 4), dtype=np.float32)
rgba[:, :, :3] = enc
lm.pixels.foreach_set(rgba.ravel())
name = f"ah_lm_{region}.jpg"
jpg = os.path.join(os.path.dirname(out), name)
lm.filepath_raw = jpg
lm.file_format = "JPEG"
sc.render.image_settings.quality = 92
lm.save()
print("SAVED", jpg, "scale %.4f" % scale)

# The parts keep their own materials; the exporter groups them apart (their "bake" layout is their only UV map) and
# tags them with the lightmap's file and scale.
for o in picked:
    me = o.data
    for nm in [u.name for u in me.uv_layers if u.name != "bake"]:
        me.uv_layers.remove(me.uv_layers[nm])
    o["lightmap"] = name
    o["lm_scale"] = scale
    for slot in o.material_slots:
        n = slot.material.node_tree.nodes.get("BAKE_TARGET") if slot.material and slot.material.use_nodes else None
        if n is not None:
            slot.material.node_tree.nodes.remove(n)

sys.argv = [sys.argv[0], "--", out]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "export_glb.py"), encoding="utf-8").read(), {"__name__": "__main__", "__file__": "export_glb.py"})
