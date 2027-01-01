"""
Exports the air handler's lab scene (ah_lab.blend, built by build_ah.py) as one real-time model for the Lab's 3D view:
every visible mesh, curve and text, converted to meshes in world space, its procedural material reduced to one
real-time colour (the colour its node tree averages to; a part bake_region.py baked keeps its baked light), joined by material so a phone draws a few hundred batches
instead of thousands of objects, written as a Draco-compressed glTF (+Y up, so a Blender point (x, y, z) is (x, z, -y)).

  blender -b ah_lab.blend --python export_glb.py -- <out.glb>
"""
import bpy, bmesh, sys
from collections import defaultdict

out = sys.argv[-1]


# ------------------------------------------------------------------ one colour per material
def factor_of(sock):
    """How much of a mix's second colour shows, on average: its own value, or (driven by a texture through a map range,
    the way dust, chips and grime are laid on) the middle of the map range's output; a mask we can't read counts as a
    light overlay (0.2), so the base colour wins, as it does to the eye."""
    if sock is None:
        return 0.5
    if not sock.is_linked:
        v = sock.default_value
        return float(v if not hasattr(v, "__len__") else v[0])
    n = sock.links[0].from_node
    if n.type == "MAP_RANGE":
        lo = n.inputs["To Min"].default_value if not n.inputs["To Min"].is_linked else 0.0
        hi = n.inputs["To Max"].default_value if not n.inputs["To Max"].is_linked else 1.0
        lo = float(lo if not hasattr(lo, "__len__") else lo[0])
        hi = float(hi if not hasattr(hi, "__len__") else hi[0])
        return max(0.0, min(1.0, (lo + hi) / 2 * 0.6))
    if n.type == "VALTORGB":
        return 0.25
    # Edge wear and scuff masks built from math on a texture: thin lines on the paint, a small share of it.
    if n.type == "MATH":
        return 0.08
    return 0.2


def evaluate(sock, depth=0):
    """The colour a socket averages to (r, g, b), following the nodes behind it."""
    if depth > 12:
        return (0.5, 0.5, 0.5)
    if not sock.is_linked:
        v = sock.default_value
        try:
            return (v[0], v[1], v[2])
        except TypeError:
            return (float(v), float(v), float(v))
    link = sock.links[0]
    n, out_sock = link.from_node, link.from_socket
    t = n.type
    if t == "RGB":
        v = n.outputs[0].default_value
        return (v[0], v[1], v[2])
    if t == "VALTORGB":
        els = n.color_ramp.elements
        return tuple(sum(e.color[i] for e in els) / len(els) for i in range(3))
    if t in ("MIX_RGB", "MIX"):
        ins = [s_ for s_ in n.inputs if s_.type == "RGBA" and s_.enabled]
        fac = next((s_ for s_ in n.inputs if s_.name in ("Fac", "Factor") and s_.enabled), None)
        f = factor_of(fac)
        if len(ins) >= 2:
            a, b = evaluate(ins[0], depth + 1), evaluate(ins[1], depth + 1)
            blend = getattr(n, "blend_type", "MIX")
            if blend == "MULTIPLY":      # an ambient-occlusion or grime multiply: darkens by b, never lightens
                return tuple(a[i] * (1 - f + f * b[i]) for i in range(3))
            if blend in ("SCREEN", "ADD", "LIGHTEN"):
                return tuple(min(1.0, a[i] + f * b[i] * (1 - a[i])) for i in range(3))
            return tuple(a[i] * (1 - f) + b[i] * f for i in range(3))
    if t in ("HUE_SAT", "BRIGHTCONTRAST", "GAMMA", "INVERT", "CURVE_RGB", "AMBIENT_OCCLUSION", "BUMP"):
        c = next((s for s in n.inputs if s.type == "RGBA"), None)
        if c is not None:
            return evaluate(c, depth + 1)
    if t == "GROUP":
        c = next((s for s in n.inputs if s.type == "RGBA"), None)
        if c is not None:
            return evaluate(c, depth + 1)
    return (0.5, 0.5, 0.5)


def describe(mat):
    """(base colour, roughness, metallic, emission colour or None, alpha)"""
    if mat is None or not mat.use_nodes:
        c = mat.diffuse_color if mat else (0.6, 0.6, 0.6, 1)
        return (c[0], c[1], c[2]), 0.5, 0.0, None, 1.0
    nodes = mat.node_tree.nodes
    pr = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    em = next((n for n in nodes if n.type == "EMISSION"), None)
    if pr is None:
        if em is not None:
            c = evaluate(em.inputs["Color"])
            return c, 0.5, 0.0, c, 1.0
        return (0.6, 0.6, 0.6), 0.5, 0.0, None, 1.0
    base = evaluate(pr.inputs["Base Color"])
    rough = pr.inputs["Roughness"].default_value if not pr.inputs["Roughness"].is_linked else 0.5
    metal = pr.inputs["Metallic"].default_value if not pr.inputs["Metallic"].is_linked else 0.0
    emission = None
    es = pr.inputs.get("Emission Strength")
    if es is not None and (es.is_linked or es.default_value > 0.01):
        emission = evaluate(pr.inputs["Emission Color"])
        if max(emission) < 0.02:
            emission = None
    trans = pr.inputs.get("Transmission Weight") or pr.inputs.get("Transmission")
    alpha = 0.35 if trans is not None and not trans.is_linked and trans.default_value > 0.5 else 1.0
    if pr.inputs["Alpha"].default_value < 0.99 and not pr.inputs["Alpha"].is_linked:
        alpha = min(alpha, pr.inputs["Alpha"].default_value)
    return base, float(rough), float(metal), emission, alpha


simple = {}


def set_materials(me, mats):
    """Gives a mesh its materials, keeping each face's slot. Blender 5.2's materials.clear() sets every face back to
    slot 0, so a part with several materials (a chunk bake_ah.py joined) came out all one colour: the disconnect's light
    backplate went out in the base rail's near-black (2026-12-24)."""
    idx = [0] * len(me.polygons)
    me.polygons.foreach_get("material_index", idx)
    me.materials.clear()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", idx)


def simple_mat(mat):
    key = mat.name if mat else "_none"
    if key in simple:
        return simple[key]
    base, rough, metal, emission, alpha = describe(mat)
    m = bpy.data.materials.new("RT_" + key)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = max(0.05, min(1.0, rough))
    p.inputs["Metallic"].default_value = max(0.0, min(1.0, metal))
    if emission is not None:
        p.inputs["Emission Color"].default_value = (*emission, 1)
        p.inputs["Emission Strength"].default_value = 1.0
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    simple[key] = m
    return m


# ------------------------------------------------------------------ meshes in world space, joined by material
dg = bpy.context.evaluated_depsgraph_get()
scene = bpy.context.scene
by_mat = defaultdict(list)
import math
from mathutils import Matrix
doors = []
covers = defaultdict(list)
# The filters (owner 2026-12-23: "we need to be able to take air filters out"): each bank's frames and media are one
# object apiece in the scene; they go out as one piece per filter, so each slides out of its track on its own.
FILTER_OBJS = {"AHU__AH_prefilter_frames": "pre", "AHU__AH_prefilter_media": "pre", "AHU__AH_final_filter_frames": "final", "AHU__AH_final_filter_media": "final"}
# The disconnect's fuses: each fuse and its two end caps go out as one piece that pulls out of its clips.
fuses = defaultdict(list)
for o in list(bpy.data.objects):
    if o.name in FILTER_OBJS:
        continue
    # the library fuse block's fuses carry their pole number (build_ah tags barrel, caps and printing alike)
    if o.get("fuse") and o.type in ("MESH", "CURVE", "FONT") and not o.hide_render:
        fuses[str(o["fuse"])].append(o)
        continue
    if o.type == "MESH" and o.name.startswith("LAB_fuse_") and not o.hide_render:
        tail = o.name[len("LAB_fuse_"):]
        idx = tail.split("_")[-1][0] if tail.startswith("cap_") else tail
        fuses[idx].append(o)
        continue
    # A cover's parts (the cover, its screws, its label) go out as one piece that lifts off.
    if o.get("group") and o.type in ("MESH", "CURVE", "FONT"):
        covers[o["group"]].append(o)
        continue
    # Doors go out on their own, closed, with their hinge (the player opens them); a door the pictures hide still goes.
    if o.get("door") and o.type == "MESH":
        doors.append(o)
        continue
    if o.type not in ("MESH", "CURVE", "FONT") or o.hide_render or o.name.startswith("CP_"):
        continue
    if not o.visible_get():
        pass
    e = o.evaluated_get(dg)
    try:
        me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=False, depsgraph=dg)
    except Exception:
        continue
    if not me.polygons:
        bpy.data.meshes.remove(me)
        continue
    me.transform(o.matrix_world)
    # one mesh per material slot
    # A baked part keeps its baked texture; everything else gets its one real-time colour.
    mats = [(s.material if o.get("baked") else simple_mat(s.material)) for s in o.material_slots] or [simple_mat(None)]
    set_materials(me, mats)
    by_mat_index = defaultdict(list)
    for poly in me.polygons:
        by_mat_index[min(poly.material_index, len(mats) - 1)].append(poly.index)
    for idx in by_mat_index:
        # A part bake_ah.py lightmapped joins only parts on the same lightmap, keeping its layout.
        lm = o.get("lightmap")
        by_mat[(mats[idx].name, lm or "", float(o.get("lm_scale", 0)) if lm else 0.0)].append((me, idx))

out_coll = bpy.data.collections.new("RT_EXPORT")
scene.collection.children.link(out_coll)
for o in doors:
    hx, hy = o["hinge"]
    closed = o.matrix_world.copy()
    if o.get("is_open"):
        closed = Matrix.Translation((hx, hy, 0)) @ Matrix.Rotation(math.radians(-o["open_deg"]), 4, "Z") @ Matrix.Translation((-hx, -hy, 0)) @ closed
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
    me.transform(closed)
    mats = [simple_mat(sl.material) for sl in o.material_slots] or [simple_mat(None)]
    set_materials(me, mats)
    ob = bpy.data.objects.new("DOOR_" + str(o["door"]), me)
    # The hinge in the 3D view's own coordinates (y up): Blender (x, y) -> three (x, -y).
    ob["door"] = str(o["door"]); ob["hinge"] = [float(hx), float(-hy)]; ob["open_deg"] = float(o["open_deg"])
    if o.get("kind"):   # a panel that lifts off (a furnace's access door): where it is set down, in the 3D view's axes
        ob["kind"] = str(o["kind"])
        d = o["drop"]
        ob["drop"] = [float(d[0]), float(d[2]), -float(d[1])]
    if o.get("lightmap"):
        ob["lightmap"] = o["lightmap"]; ob["lm_scale"] = float(o["lm_scale"])
    else:
        for u in list(me.uv_layers):
            me.uv_layers.remove(u)
    out_coll.objects.link(ob)
print("DOORS", len(doors))
for group, parts in covers.items():
    bm = bmesh.new()
    mats = []
    for o in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
        me.transform(o.matrix_world)
        base = len(mats)
        mats += [simple_mat(sl.material) for sl in o.material_slots] or [simple_mat(None)]
        for poly in me.polygons:
            poly.material_index += base
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new("COVER_" + group)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new("DOOR_" + group, me)
    ob["door"] = group; ob["kind"] = "cover"
    drop = parts[0].get("drop")
    if drop:   # Blender (x, y, z) -> the 3D view's (x, z, -y)
        ob["drop"] = [float(drop[0]), float(drop[2]), -float(drop[1])]
    out_coll.objects.link(ob)
print("COVERS", len(covers))

# ------------------------------------------------------------------ the filters, one piece each
# Side-access tracks: 3 filters across the unit (x), 2 high (z), slid in from the access door at x = 1.38. A filter
# slides out along its track (-x) through the door and is stood on the floor beside the unit; the one nearest the
# door comes out first (order 0).
FILTER_DOOR_X = 1.38
cells = defaultdict(lambda: bmesh.new())
cell_mats = defaultdict(list)
for name, bank in FILTER_OBJS.items():
    o = bpy.data.objects.get(name)
    if not o:
        continue
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
    me.transform(o.matrix_world)
    src = bmesh.new()
    src.from_mesh(me)
    bpy.data.meshes.remove(me)
    src.verts.ensure_lookup_table()
    mat = simple_mat(o.material_slots[0].material if o.material_slots else None)
    # loose parts, each to the cell its centre falls in
    seen = set()
    for v0 in src.verts:
        if v0.index in seen:
            continue
        comp, stack = [], [v0]
        seen.add(v0.index)
        while stack:
            x = stack.pop()
            comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index)
                    stack.append(y)
        cx = sum(v.co.x for v in comp) / len(comp)
        cz = sum(v.co.z for v in comp) / len(comp)
        col = 0 if cx < 2.1 else 1 if cx < 2.7 else 2
        row = 0 if cz < 0.827 else 1
        key = (bank, row, col)
        if mat not in cell_mats[key]:
            cell_mats[key].append(mat)
        mi = cell_mats[key].index(mat)
        ids = {v.index for v in comp}
        faces = [f for f in src.faces if all(v.index in ids for v in f.verts)]
        dst = cells[key]
        vmap = {}
        for v in comp:
            vmap[v.index] = dst.verts.new(v.co)
        for f in faces:
            try:
                nf = dst.faces.new([vmap[v.index] for v in f.verts])
                nf.material_index = mi
            except ValueError:
                pass
    src.free()
for (bank, row, col), bm in sorted(cells.items()):
    me = bpy.data.meshes.new(f"FILTER_{bank}_{row}_{col}")
    bm.to_mesh(me)
    bm.free()
    for m in cell_mats[(bank, row, col)]:
        me.materials.append(m)
    xs = [v.co.x for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    cx, cy, cz = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2
    ob = bpy.data.objects.new(f"DOOR_filter_{bank}_{row}_{col}", me)
    ob["door"] = f"filter_{bank}_{row}_{col}"
    ob["kind"] = "filter"
    ob["track"] = f"{bank}_{row}"
    ob["order"] = col
    # Along the track and out through the door (three's x is Blender's x).
    ob["slide"] = [-(max(xs) - FILTER_DOOR_X + 0.12), 0.0, 0.0]
    # Laid flat on the floor in front of the unit, in stacks where you can see them (owner 2026-12-23: a pulled filter
    # vanished behind the camera): the 2 in. pre-filters in one stack in front of the filter door, the deep finals in two
    # stacks of three beside it.
    k = row * 3 + col
    depth = max(ys) - min(ys)
    if bank == "pre":
        bx, by, bz = 0.85, -2.24, depth / 2 + 0.002 + k * (depth + 0.004)
    else:
        bx, by, bz = (0.85 if k < 3 else 0.32), -2.95, depth / 2 + 0.002 + (k % 3) * (depth + 0.004)
    ob["drop"] = [bx, bz, -by]
    # Turned to lie flat: the filter's depth (Blender y, the 3D view's z) stands up.
    ob["rot"] = [1.5708, 0.0, 0.0]
    out_coll.objects.link(ob)
print("FILTERS", len(cells))

# ------------------------------------------------------------------ the fuses, one piece each
for idx, parts in sorted(fuses.items()):
    bm = bmesh.new()
    mats = []
    for o in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False, depsgraph=dg)
        me.transform(o.matrix_world)
        for u in list(me.uv_layers):
            me.uv_layers.remove(u)
        base = len(mats)
        mats += [simple_mat(sl.material) for sl in o.material_slots] or [simple_mat(None)]
        for poly in me.polygons:
            poly.material_index += base
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(f"FUSE_{idx}")
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    ob = bpy.data.objects.new(f"DOOR_fuse_{idx}", me)
    ob["door"] = f"fuse_{idx}"
    ob["kind"] = "fuse"
    # Straight out of its clips toward you (the disconnect faces -x), then laid on the floor below it.
    ob["slide"] = [-0.07, 0.0, 0.0]
    ob["drop"] = [cx - 0.42, 0.016, -cy]
    ob["lean"] = -1.5708
    out_coll.objects.link(ob)
print("FUSES", len(fuses))
import bmesh
count = 0
for (mname, lm, lm_scale), items in by_mat.items():
    bm = bmesh.new()
    for me, idx in items:
        tmp = bmesh.new()
        tmp.from_mesh(me)
        for f in [f for f in tmp.faces if f.material_index != idx]:
            tmp.faces.remove(f)
        for f in tmp.faces:
            f.material_index = 0
        m2 = bpy.data.meshes.new("tmp")
        tmp.to_mesh(m2)
        tmp.free()
        bm.from_mesh(m2)
        bpy.data.meshes.remove(m2)
    tag = ("LM_" if lm else "RT_") + mname
    joined = bpy.data.meshes.new(tag)
    bm.to_mesh(joined)
    bm.free()
    if not lm:
        for u in list(joined.uv_layers):
            joined.uv_layers.remove(u)
    joined.materials.append(bpy.data.materials[mname])
    ob = bpy.data.objects.new(tag, joined)
    if lm:
        ob["lightmap"] = lm
        ob["lm_scale"] = lm_scale
    out_coll.objects.link(ob)
    count += 1
print("JOINED", count, "meshes")

# only the joined meshes go out
for o in scene.objects:
    o.select_set(o.users_collection and o.users_collection[0] == out_coll)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_lights=False, export_cameras=False, export_extras=True, export_materials="EXPORT",
    export_image_format="JPEG", export_jpeg_quality=88,
)
print("EXPORTED", out)
