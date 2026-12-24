"""
The rooftop's outside disconnect handle, close up, OFF (upright) and ON (turned to horizontal), as the switch's own
label says. After shoot_rt.py has set its "roof" camera without rendering (its "manifest" mode):
  blender -b rt_lab.blend --python rt/shoot_rt.py --python off/post_rt.py -- <outdir> outdoor manifest roof
Three times the picture's own resolution, only the handle's area, so it stays sharp when the Lab zooms in on it.
"""
import bpy, math, os, sys
from mathutils import Matrix, Vector
out = sys.argv[sys.argv.index("--") + 1]
sc = bpy.context.scene
x0, y0, x1, y1 = 0.66, 0.43, 0.79, 0.57
sc.render.use_border, sc.render.use_crop_to_border = True, True
sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0
sc.render.resolution_percentage = 260; sc.cycles.samples = 128
o = bpy.data.objects["rtu.doors.disconnect_handle"]
P = [o.matrix_world @ v.co for v in o.data.vertices]
mn = Vector([min(p[i] for p in P) for i in range(3)]); mx = Vector([max(p[i] for p in P) for i in range(3)])
hub = Vector(((mn.x + mx.x) / 2, 0, mn.z + (mx.x - mn.x) / 2)); print("HUB", hub, mn, mx)
for name, deg in (("roof-off", 0), ("roof-on", 90)):
    if deg:
        o.parent = None
        o.matrix_world = Matrix.Translation(hub) @ Matrix.Rotation(math.radians(deg), 4, "Y") @ Matrix.Translation(-hub) @ o.matrix_world
        bpy.context.view_layer.update()
    sc.render.filepath = os.path.join(out, name + ".png"); bpy.ops.render.render(write_still=True)
