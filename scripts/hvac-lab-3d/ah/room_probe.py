"""
Renders the room's light as the Lab's 3D view sees it: a 360-degree Cycles panorama (equirectangular, linear HDR) from
the floor in front of the air handler. Stage3D lights the real-time model with it (image-based lighting), so the
model picks up the room's real light: the windows bright on one side, the high-bays overhead, the green wainscot and
red-oxide beams bouncing their colour, instead of a white studio box.

  blender -b ah_lab.blend --python room_probe.py -- <out.hdr> [width] [samples]
"""
import bpy, math, sys

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
width = int(args[1]) if len(args) > 1 else 1024
samples = int(args[2]) if len(args) > 2 else 256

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
sc.cycles.use_denoising = True
# The day lighting, as the pictures use it.
for o in bpy.data.objects:
    if o.type == "LIGHT" and o.name in ("L_win_dusk", "L_win_night"):
        o.hide_render = True
cam = bpy.data.objects.new("PROBE_CAM", bpy.data.cameras.new("PROBE_CAM"))
sc.collection.objects.link(cam)
cam.data.type = "PANO"
try:
    cam.data.panorama_type = "EQUIRECTANGULAR"
except AttributeError:
    cam.data.cycles.panorama_type = "EQUIRECTANGULAR"
# The open floor in front of the unit's access side, at eye height; looking along +y (the unit's length), z up.
cam.location = tuple(float(v) for v in args[3].split(",")) if len(args) > 3 else (-0.6, -1.6, 1.5)
cam.rotation_euler = (math.pi / 2, 0, 0)
sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y = width, width // 2
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "HDR"
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print("PROBE", out)
