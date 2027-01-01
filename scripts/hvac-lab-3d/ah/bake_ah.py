"""
Bakes the air handler's room for the Lab's real-time 3D view: the film render's light (the high-bays, the windows,
every shadow and the light bounced off the walls, the floor and the unit) into two lightmaps, one for the room and a
sharper one for the unit, then exports the model with them (export_glb.py). The 3D view multiplies each part's own
colour by its lightmap, so it looks lit the way the pictures are instead of evenly lit and flat (owner 2026-12-23:
"the 3D mode isn't colored its basically all white").

  blender -b ah_lab.blend --python bake_ah.py -- <out.glb> [unit_px] [room_px] [samples]

How it works: every visible surface big enough to carry light (not the screws and labels, not the unit's insides,
which you see only with a door open) gets its own UV layout ("bake"), one patch per part sized by its surface, packed
into its atlas. Cycles bakes the light reaching each patch (diffuse, direct and bounced, no surface colour); the patches
are smoothed inside themselves and the gaps filled from the nearest light so the GPU's smaller copies stay lit.

Lessons from the first try (site/hvac-lab-3d-baked-coils, 2026-12-22): a glTF model's UVs read the image with its top
row first, so the 3D view must not flip the lightmap (flipY false); faces must point outward or they bake black; each
part must be unwrapped on its own or the small ones collapse; the doors must be closed and shown for the bake, the way
the 3D view first shows them.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
PREFIX = os.path.splitext(os.path.basename(OUT))[0]   # ah.glb -> ah_lm_unit.webp
UNIT_PX = int(args[1]) if len(args) > 1 else 4096
ROOM_PX = int(args[2]) if len(args) > 2 else 4096
SAMPLES = int(args[3]) if len(args) > 3 else 256

sc = bpy.context.scene
sc.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
except Exception:
    pass
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
# The day lighting, as the pictures and the room probe use it.
for o in bpy.data.objects:
    if o.type == "LIGHT" and o.name in ("L_win_dusk", "L_win_night"):
        o.hide_render = True

# ------------------------------------------------------------------ the doors, closed and shown, as the 3D view opens
for o in bpy.data.objects:
    if o.get("door") and o.type == "MESH":
        if o.get("is_open"):
            hx, hy = o["hinge"]
            o.matrix_world = Matrix.Translation((hx, hy, 0)) @ Matrix.Rotation(math.radians(-o["open_deg"]), 4, "Z") @ Matrix.Translation((-hx, -hy, 0)) @ o.matrix_world
            o["is_open"] = 0
        o.hide_render = False
bpy.context.view_layer.update()

# ------------------------------------------------------------------ what gets baked
FILTER_OBJS = {"AHU__AH_prefilter_frames", "AHU__AH_prefilter_media", "AHU__AH_final_filter_frames", "AHU__AH_final_filter_media"}
# The unit's insides: seen only with a door open; their fins and tubes would take the whole image. Real-time lit.
INSIDE = ("_fins", "_tubes", "return_bends", "_liner", "_core", "_supports", "blankoff", "_pool", "coil_water", "wheel", "inlet_cone",
          "isolators", "fan_plenum", "_floor_", "fan_bulkhead", "drain_pan", "coil_casing", "base_cross", "filter_", "HW_coil_casing", "motor_", "belt", "sheave")


def emissive_or_clear(o):
    for sl in o.material_slots:
        m = sl.material
        if not m or not m.use_nodes:
            continue
        for n in m.node_tree.nodes:
            if n.type == "EMISSION":
                return True
            if n.type == "BSDF_PRINCIPLED":
                if not n.inputs["Emission Strength"].is_linked and n.inputs["Emission Strength"].default_value > 0.01 and tuple(n.inputs["Emission Color"].default_value)[:3] != (0, 0, 0):
                    return True
                t = n.inputs.get("Transmission Weight")
                if t is not None and not t.is_linked and t.default_value > 0.5:
                    return True
                if not n.inputs["Alpha"].is_linked and n.inputs["Alpha"].default_value < 0.99:
                    return True
    return False


def surface(o):
    s = o.matrix_world.to_scale()
    k = abs(s.x * s.y * s.z) ** (2 / 3)
    if o.type == "MESH":
        return sum(f.area for f in o.data.polygons) * k
    return 0.05


picked = []
for o in sc.objects:
    if o.type not in ("MESH", "CURVE") or o.hide_render or o.name.startswith("CP_") or o.name in FILTER_OBJS or o.get("nobake"):
        continue
    if o.get("group") or o.get("fuse") or o.name.startswith("LAB_fuse_"):   # the drive's cover and the fuses: small, and they come off
        continue
    if any(k in o.name for k in INSIDE) and not o.get("door"):
        continue
    if any(k in o.name for k in ("_lbl", "_label", "_txt", "LAB_lbl")):
        continue
    if emissive_or_clear(o):
        continue
    picked.append(o)

# Curves become meshes (pipes, wires, conduit); a mesh shared by two parts gets its own copy.
bpy.ops.object.select_all(action="DESELECT")
curves = [o for o in picked if o.type == "CURVE"]
for o in curves:
    o.select_set(True)
if curves:
    bpy.context.view_layer.objects.active = curves[0]
    bpy.ops.object.convert(target="MESH")
for o in picked:
    if o.data.users > 1:
        o.data = o.data.copy()
picked = [o for o in picked if o.type == "MESH" and len(o.data.polygons) and surface(o) >= 0.012]

# Parts near each other joined into chunks (a metre's cube or so), so Cycles bakes a few dozen objects instead of
# hundreds: it bakes one object at a time, ~15 s each, and 700 parts took the MSI over two hours (2026-12-23). Doors
# stay on their own (they swing in the 3D view).
def chunked(objs, tag):
    groups = {}
    for o in objs:
        if o.get("door"):
            groups[("door", o.name)] = [o]
            continue
        w = [o.matrix_world @ Vector(c) for c in o.bound_box]
        cx, cy, cz = (sum(p_.x for p_ in w) / 8, sum(p_.y for p_ in w) / 8, sum(p_.z for p_ in w) / 8)
        groups.setdefault((tag, math.floor(cx / 1.2), math.floor(cy / 1.2), math.floor(cz / 1.5)), []).append(o)
    out = []
    for key, members in groups.items():
        if len(members) == 1:
            out.append(members[0])
            continue
        head = members[0]
        with bpy.context.temp_override(active_object=head, object=head, selected_objects=members, selected_editable_objects=members):
            bpy.ops.object.join()
        out.append(head)
    return out


for o in picked:
    o.hide_viewport = False
    o.hide_set(False)
# Split before any join: a join removes the merged objects, and reading their names afterward fails (MSI 2026-12-24).
def of_unit(o):
    return o.name.startswith(("AHU__", "LAB_", "VFD1")) or bool(o.get("unit"))


unit_objs = [o for o in picked if of_unit(o)]
room_objs = [o for o in picked if not of_unit(o)]
unit = chunked(unit_objs, "unit")
room = chunked(room_objs, "room")
picked = unit + room
print("BAKE unit", len(unit), "room", len(room), flush=True)

# Faces turned outward (a backward face gathers its light from inside the part: black).
for o in picked:
    bm_ = bmesh.new()
    bm_.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
    bm_.to_mesh(o.data)
    bm_.free()

# ...but "outward" means nothing to a flat sheet: a floor stain, a scuff, a plate, a single-skin panel. The recalculation
# turned many of those to face into the floor or the unit, they baked black, and the gap fill painted them in coarse
# blocks (bake5, 2026-12-24: the floor in front of the unit and the unit's end panels). So each face is also tested
# with rays: if the side it faces is shut in (a floor 1 mm below a stain, the unit's insides behind a panel) and its
# back side is open room, it is turned around. The rays see everything that renders, the unit's insides too.
from mathutils.bvhtree import BVHTree


def world_bvh():
    verts, polys = [], []
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in sc.objects:
        if ob.type not in ("MESH", "CURVE") or ob.hide_render or ob.name.startswith("CP_"):
            continue
        ev = ob.evaluated_get(dg)
        try:
            me_ = ev.to_mesh()
        except Exception:
            continue
        if me_ is None:
            continue
        M_ = ob.matrix_world
        base_ = len(verts)
        verts.extend(M_ @ v.co for v in me_.vertices)
        polys.extend([base_ + i for i in p.vertices] for p in me_.polygons)
        ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys, all_triangles=False, epsilon=0.0)


RAYS = []
for i in range(12):
    a_, r_ = 2 * math.pi * (i + 0.5) / 12, math.sqrt(((i * 5) % 12 + 0.5) / 12) * 0.9
    RAYS.append((math.sqrt(1 - r_ * r_), r_ * math.cos(a_), r_ * math.sin(a_)))


def open_room(bvh, p, n, cap=4.0):
    """Mean free distance over a cone of rays around n: a few millimetres against a floor, metres into the room."""
    t = n.orthogonal().normalized()
    b = n.cross(t)
    s = 0.0
    for z_, x_, y_ in RAYS:
        d = (n * z_ + t * x_ + b * y_).normalized()
        hit = bvh.ray_cast(p + d * 0.0002, d, cap)
        s += hit[3] if hit[0] is not None else cap
    return s / len(RAYS)


bvh = world_bvh()
turned = 0
for o in picked:
    M = o.matrix_world
    N3 = M.to_3x3().inverted().transposed()
    bm_ = bmesh.new()
    bm_.from_mesh(o.data)
    flip = []
    for f in bm_.faces:
        if f.calc_area() * abs(M.determinant()) ** (2 / 3) < 2e-6:
            continue
        c = M @ f.calc_center_median()
        n = (N3 @ f.normal).normalized()
        ahead = open_room(bvh, c, n)
        if ahead < 0.5 and ahead * 2.5 < open_room(bvh, c, -n):
            flip.append(f)
    if flip:
        bmesh.ops.reverse_faces(bm_, faces=flip)
        bm_.to_mesh(o.data)
        turned += len(flip)
    bm_.free()
print("TURNED", turned, "faces toward the open room", flush=True)

# ------------------------------------------------------------------ the layouts: each part unwrapped on its own
# (Blender only edits a part shown in the viewport: the ones hidden there are shown, which changes no render.)
for o in picked:
    o.hide_viewport = False
    o.hide_set(False)
    for c in o.users_collection:
        c.hide_viewport = False
for o in picked:
    me = o.data
    for nm in [u.name for u in me.uv_layers]:
        me.uv_layers.remove(me.uv_layers[nm])
    uv = me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    uv.active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.02, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
print("UNWRAPPED", len(picked), flush=True)


def pack(objs, size):
    """Shelf-packs one square patch per part, its side following its surface (the same pixels per metre everywhere), never
    under 10 pixels across. Each part's own layout is stretched into its patch."""
    area = {o.name: max(2e-4, surface(o)) for o in objs}
    order = sorted(objs, key=lambda o: -area[o.name])
    pad = 3.0 / size

    def shelf(k):
        x = y = row = 0.0
        out = {}
        for o in order:
            side = max(k * math.sqrt(area[o.name]), 10.0 / size)
            if x + side > 1:
                x, y, row = 0.0, y + row + pad, 0.0
            if side > 1 or y + side > 1:
                return None
            out[o.name] = (x, y, side)
            x += side + pad
            row = max(row, side)
        return out

    best, lo, hi = None, 0.0, 10.0
    for _ in range(40):
        k = (lo + hi) / 2
        got = shelf(k)
        if got:
            best, lo = got, k
        else:
            hi = k
    best = best or shelf(0.0)
    print("PACKED %d parts at about %.0f px per metre" % (len(best), lo * size), flush=True)
    for o in objs:
        x0, y0, side = best[o.name]
        data = o.data.uv_layers["bake"].data
        xs = [d.uv.x for d in data]
        ys = [d.uv.y for d in data]
        ux, uy = min(xs), min(ys)
        span = max(max(xs) - ux, max(ys) - uy, 1e-9)
        inner = side * 0.94
        for d in data:
            d.uv = (x0 + side * 0.03 + (d.uv.x - ux) / span * inner, y0 + side * 0.03 + (d.uv.y - uy) / span * inner)
    return best


def soften(a, m, r):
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


def fill(a, m):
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


PLAIN = bpy.data.materials.new("BAKE_plain")
PLAIN.use_nodes = True


PLAIN_METAL = bpy.data.materials.new("BAKE_plain_metal")
PLAIN_METAL.use_nodes = True
_pm = PLAIN_METAL.node_tree.nodes.get("Principled BSDF")
_pm.inputs["Base Color"].default_value = (0.45, 0.46, 0.47, 1)


def stand_in(m):
    """The solid material a part bakes with, or None to bake with its own. A see-through decal gathers almost no light,
    and a metal none at all (it only reflects; a diffuse bake reads zero): both baked black and the gap fill blocked
    them in (bake5: the floor's stains, the galvanized duct and boxes above the unit). The 3D view draws them solid
    and mostly matte, so they bake as plain surfaces, a metal as mid grey so its bounce stays modest."""
    if not (m and m.use_nodes):
        return None
    if any(n.type == "BSDF_TRANSPARENT" for n in m.node_tree.nodes):
        return PLAIN
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            mt = n.inputs["Metallic"]
            if mt.is_linked or mt.default_value > 0.3:
                return PLAIN_METAL
    return None


def bake(name, objs, size):
    best = pack(objs, size)
    img = bpy.data.images.new(f"BAKE_{name}", size, size, alpha=False, float_buffer=True)
    # See-through and metal parts bake with a plain stand-in (stand_in); their own materials come back for the export.
    swapped = []
    for o in objs:
        for slot in o.material_slots:
            sub = stand_in(slot.material)
            if sub is not None:
                swapped.append((slot, slot.material))
                slot.material = sub
    for o in objs:
        if not o.material_slots:
            o.data.materials.append(PLAIN)
        for slot in o.material_slots:
            if slot.material is None:
                slot.material = PLAIN
            m = slot.material
            m.use_nodes = True
            n = m.node_tree.nodes.get("BAKE_TARGET") or m.node_tree.nodes.new("ShaderNodeTexImage")
            n.name = "BAKE_TARGET"
            n.image = img
            for x in m.node_tree.nodes:
                x.select = False
            n.select = True
            m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4, use_clear=True)
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    L = px.reshape(size, size, 4)[:, :, :3].copy()
    cover = L.max(axis=2) > 0
    print("BAKED %s: max %.3f median %.4f covered %.3f" % (name, L.max(), float(np.median(L[cover])) if cover.any() else 0, cover.mean()), flush=True)
    # Each patch smoothed on its own (the sampling grain), then the gaps filled from the nearest light.
    for o in objs:
        x0, y0, side = best[o.name]
        a_, b_ = int(x0 * size), min(size, int((x0 + side) * size) + 1)
        c_, d_ = int(y0 * size), min(size, int((y0 + side) * size) + 1)
        sub, msk = L[c_:d_, a_:b_], cover[c_:d_, a_:b_]
        if msk.any():
            L[c_:d_, a_:b_] = np.where(msk[:, :, None], soften(soften(sub, msk, 1), msk, 1), sub)
    L = fill(L, cover)
    scale = float(np.percentile(L[cover], 99.7)) if cover.any() else 1.0
    v = np.clip(L / scale, 0, 1)
    enc = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    lm = bpy.data.images.new(f"LM_{name}", size, size, alpha=False)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = enc
    lm.pixels.foreach_set(rgba.ravel())
    # Saved lossless (PNG), with the light itself as float16 beside it: a lossy WebP straight from here turned the
    # floor's smooth, dark gradients into 16 px blocks that the viewer's scale-up made plain (2026-12-24). The web copy
    # (ah_lm_<name>.webp, the name the model refers to) is encoded from the PNG afterward, where its quality can be
    # chosen and checked without baking again.
    fn = f"{PREFIX}_lm_{name}.webp"
    here = os.path.dirname(os.path.abspath(OUT))
    path = os.path.join(here, f"{PREFIX}_lm_{name}.png")
    lm.filepath_raw = path
    lm.file_format = "PNG"
    lm.save()
    np.save(os.path.join(here, f"{PREFIX}_lm_{name}_float16.npy"), L.astype(np.float16))
    print("SAVED", path, "scale %.4f" % scale, flush=True)
    for o in objs:
        o["lightmap"] = fn
        o["lm_scale"] = scale
        for slot in o.material_slots:
            n = slot.material.node_tree.nodes.get("BAKE_TARGET") if slot.material and slot.material.use_nodes else None
            if n is not None:
                slot.material.node_tree.nodes.remove(n)
    for slot, m in swapped:
        slot.material = m
    print("STAND-INS FOR THE BAKE", len(swapped), "see-through or metal slots", flush=True)


bake("unit", unit, UNIT_PX)
bake("room", room, ROOM_PX)

# The baked scene, kept beside the model, so a later change to the export needs no new bake.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(OUT)), f"{PREFIX}_baked.blend"), copy=True)
sys.argv = [sys.argv[0], "--", OUT]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "export_glb.py"), encoding="utf-8").read(), {"__name__": "__main__", "__file__": "export_glb.py"})
