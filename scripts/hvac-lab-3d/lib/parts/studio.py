"""
A product studio for the parts library: an empty scene, a seamless grey sweep, a soft key, fill and rim light, and a
camera that frames whatever was built. Every library part is shown here the same way, so parts can be judged side by
side (and the owner sees each one at its best before it goes into a unit).

  blender -b --factory-startup --python render_part.py -- <part> <out.png> [view] [samples]
"""
import math
import bpy
from mathutils import Vector


def empty_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    return sc


def setup(sc, samples=96, res=(1600, 1200)):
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
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "PNG"
    # A soft grey world: the fill everything sees in its reflections.
    w = bpy.data.worlds.new("STUDIO")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.52, 0.54, 0.57, 1)
    bg.inputs["Strength"].default_value = 0.32
    sc.world = w


def bounds(objs):
    pts = []
    for o in objs:
        if o.type in ("MESH", "CURVE", "FONT"):
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def area(name, loc, target, size, power, colour=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.size = size
    d.energy = power
    d.color = colour
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def stage(objs, view="three_quarter", lens=85, margin=1.05, floor=True, frame_objs=None):
    """Lights and a camera around the built objects. The part faces -Y (its face toward the camera at view "front")."""
    sc = bpy.context.scene
    mn, mx = bounds(frame_objs or objs)
    fmn, _ = bounds(objs)
    c = (mn + mx) / 2
    r = max((mx - mn).length / 2, 0.01)
    # The sweep: a floor curving up into a back wall behind the part, matte grey.
    if floor:
        mat = bpy.data.materials.new("STUDIO_sweep")
        mat.use_nodes = True
        p = mat.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (0.36, 0.37, 0.39, 1)
        p.inputs["Roughness"].default_value = 0.65
        bpy.ops.mesh.primitive_plane_add(size=1)
        fl = bpy.context.active_object
        fl.name = "STUDIO_floor"
        fl.scale = (r * 40, r * 40, 1)
        fl.location = (c.x, c.y + r * 6, fmn.z - 0.0005)
        fl.data.materials.append(mat)
        bpy.ops.mesh.primitive_plane_add(size=1)
        wall = bpy.context.active_object
        wall.name = "STUDIO_wall"
        wall.scale = (r * 40, r * 40, 1)
        wall.rotation_euler = (math.radians(90), 0, 0)
        wall.location = (c.x, mx.y + r * 3.0, fmn.z + r * 20)
        wall.data.materials.append(mat)
    views = {
        "front": (0, -1, 0.12),
        "three_quarter": (-0.62, -1, 0.42),
        "right": (0.75, -1, 0.3),
        "top": (-0.25, -0.6, 1.1),
        "close": (-0.45, -1, 0.3),
    }
    d = Vector(views[view]).normalized()
    cam_d = bpy.data.cameras.new("STUDIO_cam")
    cam_d.lens = lens
    cam = bpy.data.objects.new("STUDIO_cam", cam_d)
    sc.collection.objects.link(cam)
    # Far enough that the part's bounding sphere fills the frame's shorter side, times the margin.
    fov = 2 * math.atan(cam_d.sensor_width / (2 * lens)) * min(1.0, sc.render.resolution_y / sc.render.resolution_x)
    dist = r * margin / math.sin(fov / 2)
    cam.location = c + d * dist
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_d.clip_start = dist * 0.02
    cam_d.dof.use_dof = True
    cam_d.dof.focus_distance = dist
    cam_d.dof.aperture_fstop = 11.0
    sc.camera = cam
    # Key (warm, big, upper left), fill (cool, low right), rim (behind, above), all soft.
    k = r * 9
    # Power grows with the square of the distance, so a part of any size is lit the same.
    area("STUDIO_key", c + Vector((-1.1, -1.0, 1.25)).normalized() * k, c, r * 5, 34 * k * k, (1.0, 0.96, 0.9))
    area("STUDIO_fill", c + Vector((1.2, -0.9, 0.3)).normalized() * k, c, r * 6, 10 * k * k, (0.9, 0.95, 1.0))
    area("STUDIO_rim", c + Vector((0.4, 1.3, 1.1)).normalized() * k, c, r * 3, 30 * k * k, (1.0, 1.0, 1.0))
    return cam


def render(out):
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("RENDERED", out)
