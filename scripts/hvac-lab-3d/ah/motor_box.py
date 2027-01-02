"""
The supply fan motor's terminal box (owner 2027-01-02: "there is no way to test the blower motor"). On the box's face
(the motor's conduit box, facing the fan section door): a lift-off cover (group "motor_box", opened when you go to the
Fan section), under it a terminal board with the motor's three leads on studs T1, T2, T3 (brown, orange, yellow, the
drive's output colours) and a green ground screw. Points mt1, mt2, mt3, mgnd and the clamp on the T1 lead sit on them.

Run on the lab scene and on a bake's scene before exporting (idempotent: it replaces its own parts):
  blender -b ah_lab.blend --python motor_box.py -- [--save]
build_ah.py runs it too, so a rebuilt scene keeps the box.
"""
import math
import sys

import bpy
from mathutils import Vector

PREFIX = "LAB_mbox_"
# The box face: x 1.65 (facing -x, toward the door), y 0.445-0.52, z 0.785-0.875 (measured on AHU__AH_fan_motor).
FACE_X = 1.65
# Seen from the door, +y is to the left: T1 on the left, T3 on the right.
STUD_Y = (0.503, 0.4825, 0.462)
STUD_Z = 0.845
# Where the points go, in Blender's coordinates (the 3D view and the pictures read them from world-ah.json).
POINTS = {
    "mt1": (1.6355, STUD_Y[0], STUD_Z),
    "mt2": (1.6355, STUD_Y[1], STUD_Z),
    "mt3": (1.6355, STUD_Y[2], STUD_Z),
    "mgnd": (1.6405, 0.462, 0.806),
    "ampMotorBox": (1.6395, STUD_Y[0], 0.818),
    # The belt checks on the belt guard's face toward the door, and the motor's own look.
    "lkBelts": (2.05, 0.655, 1.02),
    "lkBeltTension": (2.25, 0.655, 0.95),
    "lkMotor": (1.708, 0.398, 0.722),
}


def mat(name):
    return bpy.data.materials.get(name)


def link(o, coll):
    coll.objects.link(o)
    return o


def box(name, p0, p1, m, coll):
    me = bpy.data.meshes.new(name)
    (x0, y0, z0), (x1, y1, z1) = p0, p1
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(v, [], f)
    me.materials.append(m)
    return link(bpy.data.objects.new(name, me), coll)


def cyl_x(name, x0, x1, y, z, r, m, coll, n=16):
    """A cylinder along x (a stud, a screw head)."""
    me = bpy.data.meshes.new(name)
    ring = [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r) for i in range(n)]
    v = [(x0, y + a, z + b) for a, b in ring] + [(x1, y + a, z + b) for a, b in ring]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    me.from_pydata(v, [], f)
    me.materials.append(m)
    return link(bpy.data.objects.new(name, me), coll)


def lead(name, pts, r, m, coll):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
    cu.materials.append(m)
    return link(bpy.data.objects.new(name, cu), coll)


def label(name, body, y, z, m, coll, size=0.0065):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.materials.append(m)
    o = link(bpy.data.objects.new(name, cu), coll)
    # Face -x: the text's +z normal turned to -x, reading left to right as seen from the door (toward -y).
    o.location = (FACE_X - 0.0049, y, z)
    o.rotation_euler = (math.radians(90), 0, math.radians(-90))
    return o


def build():
    for o in [o for o in bpy.data.objects if o.name.startswith(PREFIX)]:
        bpy.data.objects.remove(o, do_unlink=True)
    motor = bpy.data.objects.get("AHU__AH_fan_motor")
    coll = motor.users_collection[0] if motor else bpy.context.scene.collection
    board_m, tin, zinc, grey = mat("LIB_phenolic_black"), mat("LIB_tin"), mat("LIB_zinc"), mat("AH_MOTOR")
    ink = mat("AH_LABEL") or tin
    colours = [mat("LAB_wire_brown"), mat("LAB_wire_orange"), mat("LAB_wire_yellow")]
    # The terminal board, on the box face.
    box(PREFIX + "board", (FACE_X - 0.0045, 0.450, 0.795), (FACE_X, 0.515, 0.866), board_m, coll)
    for i, (y, m) in enumerate(zip(STUD_Y, colours)):
        n = i + 1
        cyl_x(f"{PREFIX}stud{n}", FACE_X - 0.0045, FACE_X - 0.016, y, STUD_Z, 0.0028, tin, coll)
        cyl_x(f"{PREFIX}nut{n}", FACE_X - 0.0105, FACE_X - 0.0145, y, STUD_Z, 0.0055, zinc, coll, n=6)
        # The lead's ring lug on the stud, then down along the board and into the box.
        lead(f"{PREFIX}lead{n}", [(FACE_X - 0.009, y, STUD_Z - 0.004), (FACE_X - 0.010, y, 0.822), (FACE_X - 0.007, y, 0.803), (FACE_X - 0.001, y, 0.798)], 0.0032, m, coll)
        label(f"{PREFIX}lbl{n}", f"T{n}", y, STUD_Z + 0.013, ink, coll)
    # The ground screw, green, bottom right (as seen from the door).
    cyl_x(PREFIX + "gnd", FACE_X - 0.0045, FACE_X - 0.0095, 0.462, 0.806, 0.0042, mat("LAB_wire_green"), coll, n=12)
    label(PREFIX + "lblg", "GND", 0.478, 0.806, ink, coll, size=0.0052)
    # The cover: a shallow lid that lifts off (a "cover" group, set down on the floor in front).
    cov = box(PREFIX + "cover", (FACE_X - 0.024, 0.443, 0.783), (FACE_X - 0.0005, 0.522, 0.877), grey, coll)
    screws = [cyl_x(f"{PREFIX}cscrew{i}", FACE_X - 0.024, FACE_X - 0.027, y, z, 0.0032, zinc, coll, n=10) for i, (y, z) in enumerate(((0.450, 0.790), (0.515, 0.790), (0.450, 0.870), (0.515, 0.870)))]
    for o in [cov, *screws]:
        o["group"] = "motor_box"
        o["kind"] = "cover"
        # Lifted off and set down on the motor's base rail in front of the motor (Blender coordinates, its middle).
        o["drop"] = [1.50, 0.30, 0.47]
        # Off in the pictures, the way the fan section is worked on (as the drive's cover is).
        o.hide_render = True
    # The points' empties (shoot_ah.py projects CP_<id> onto each picture).
    for pid, p in POINTS.items():
        e = bpy.data.objects.get("CP_" + pid)
        if e is None:
            e = bpy.data.objects.new("CP_" + pid, None)
            e.empty_display_size = 0.01
            coll.objects.link(e)
        e.location = p
    bpy.context.view_layer.update()
    print("MOTOR_BOX built", len([o for o in bpy.data.objects if o.name.startswith(PREFIX)]), "parts")


if __name__ == "__main__":
    build()
    if "--save" in sys.argv:
        bpy.ops.wm.save_mainfile()
