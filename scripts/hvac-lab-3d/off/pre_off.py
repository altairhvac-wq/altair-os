"""
The disconnects in their OFF position (lockout, 2026-12-24). Runs before a unit's own shoot script on its lab scene, so
the camera and the light are the published picture's; only the switch's own area is rendered (a render border).

  blender -b <unit>_lab.blend --python pre_off.py --python <unit>/shoot_<unit>.py -- <outdir> outdoor full disconnect
  python scripts/hvac-lab-3d/off/publish_off.py <renders dir>

Pull-outs (ac, hp, ms, gp): the head and its fuses are out, the four jaws it plugs into are empty, and the box has the
hasp the lock goes through. The rooftop: its handle turned from horizontal (ON) to vertical (OFF), as its label says.
"""
import bpy, math
from mathutils import Matrix, Vector

sc = bpy.context.scene
col = sc.collection


def border(x0, y0, x1, y1):
    """The area to render, in the picture's own fractions (y down)."""
    sc.render.use_border, sc.render.use_crop_to_border = True, False
    sc.render.border_min_x, sc.render.border_max_x = x0, x1
    sc.render.border_min_y, sc.render.border_max_y = 1 - y1, 1 - y0


def box(name, size, loc, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("bevel", "BEVEL"); b.width = 0.0006; b.segments = 2
    o.data.materials.append(m)
    return o


pull = bpy.data.objects.get("LAB_pullout")
if pull:
    caps = [o for o in bpy.data.objects if o.name.startswith("LAB_fusecap")]
    copper = caps[0].data.materials[0]
    galv = bpy.data.objects["LAB_disc_side_r"].data.materials[0]
    dark = pull.data.materials[0]
    c = sum(((pull.matrix_world @ Vector(v)) for v in pull.bound_box), Vector()) / 8
    for o in caps:
        p = sum(((o.matrix_world @ Vector(v)) for v in o.bound_box), Vector()) / 8
        # one jaw of the base: two copper blades with the slot the head's stab goes into
        for dx in (-0.0052, 0.0052):
            box("LAB_jaw", (0.0036, 0.017, 0.02), (p.x + dx, p.y + 0.0135, p.z), copper)
        box("LAB_jaw_foot", (0.018, 0.003, 0.024), (p.x, p.y + 0.024, p.z), copper)
    # not deleted: the shoot script looks for the pull-out by name to place its point
    for o in [pull] + [o for o in bpy.data.objects if o.name.startswith("LAB_fuse")]:
        o.location.x += 50
    side = bpy.data.objects["LAB_disc_side_r"]
    s = [side.matrix_world @ Vector(v) for v in side.bound_box]
    x1, y0 = max(p.x for p in s), min(p.y for p in s)
    # the hasp: a tab on the box's front edge with a hole for the shackle
    hasp = box("LAB_hasp", (0.026, 0.003, 0.03), (x1 + 0.011, y0 + 0.0015, c.z), galv)
    hole = box("LAB_haspcut", (0.011, 0.02, 0.011), (x1 + 0.015, y0, c.z), dark)
    b = hasp.modifiers.new("hole", "BOOLEAN"); b.object = hole; b.operation = "DIFFERENCE"
    hole.location.x += 0; hole.hide_viewport = False
    for m in list(hasp.modifiers):
        if m.type == "BEVEL": hasp.modifiers.remove(m)
    bpy.context.view_layer.objects.active = hasp
    bpy.ops.object.modifier_apply(modifier="hole")
    bpy.data.objects.remove(hole)
    border(0.27, 0.14, 0.78, 0.86)
