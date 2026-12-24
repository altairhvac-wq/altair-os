"""
The HVAC Lab parts library's toolkit (owner 2026-12-22: "build the parts to the highest quality one time we can make
them re-usable ... everything that we would be metering out and have wires running to").

Every library part is built through this toolkit, so all of them share one look and one terminal standard:

- A Frame places a part anywhere: u runs to the right as you face the part, v up, w out of its face toward you. A part
  is written once in its own millimetres and lands on any panel, wall or door at any angle.
- Geometry goes straight into meshes with bmesh (no bpy.ops: fast, and it works in background Blender), with real
  rounded edges where molded or stamped parts have them.
- Shared hardware: Phillips pan-head and combination screws, 6.3 mm (1/4 in.) quick-connect tabs, ring and spade
  connectors, ferrules, wire-number sleeves, and wires that bend like wire.
- One set of materials (LIB_*): molded plastics, zinc and tin plating, copper, brass, solder mask, silk-screen ink,
  paper labels; procedural, so nothing to license.
- One terminal standard: a part registers each terminal under the name printed beside it (part.term("X1", ...)); the
  unit then wires that terminal to a circuit node. Each terminal leaves an empty "CP_<part>_<name>" where a meter lead
  touches it, the same CP_ convention the units' points generators read.

Units: the toolkit works in metres (Blender's); parts are written in millimetres through MM.
"""
import math
import bmesh
import bpy
from mathutils import Matrix, Vector

MM = 0.001


# ------------------------------------------------------------------ materials
_MATS = {}


def _principled(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    return m, m.node_tree.nodes["Principled BSDF"], m.node_tree


def _noise_roughness(nt, p, base, amount=0.08, scale=900.0):
    """A little variation in the roughness: molded and plated surfaces are never uniform."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 6.0
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = max(0.0, base - amount)
    mr.inputs["To Max"].default_value = min(1.0, base + amount)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], p.inputs["Roughness"])


def mat(key):
    """The library's materials, made once per file."""
    if key in _MATS and _MATS[key].name in bpy.data.materials:
        return _MATS[key]
    spec = {
        # molded plastics
        "abs_black": ((0.018, 0.018, 0.019), 0.0, 0.42, 0.06),
        "phenolic_black": ((0.014, 0.014, 0.015), 0.0, 0.32, 0.07),
        "ink_teal": ((0.0, 0.32, 0.36), 0.0, 0.5, 0.0),
        "abs_grey": ((0.32, 0.33, 0.34), 0.0, 0.45, 0.06),
        "abs_beige": ((0.62, 0.58, 0.48), 0.0, 0.5, 0.06),
        "abs_white": ((0.78, 0.78, 0.75), 0.0, 0.48, 0.05),
        "nylon_natural": ((0.72, 0.68, 0.58), 0.0, 0.55, 0.05),
        "phenolic_brown": ((0.16, 0.08, 0.035), 0.0, 0.4, 0.05),
        "din_grey": ((0.42, 0.43, 0.42), 0.0, 0.5, 0.05),
        "din_blue": ((0.05, 0.16, 0.45), 0.0, 0.48, 0.05),
        "din_green_yellow": ((0.25, 0.48, 0.08), 0.0, 0.48, 0.05),
        "rubber_black": ((0.02, 0.02, 0.02), 0.0, 0.8, 0.05),
        # metals
        "zinc": ((0.62, 0.64, 0.66), 1.0, 0.32, 0.08),
        "zinc_yellow": ((0.72, 0.62, 0.32), 1.0, 0.3, 0.08),
        "tin": ((0.78, 0.78, 0.76), 1.0, 0.25, 0.06),
        "steel_dark": ((0.16, 0.16, 0.17), 0.9, 0.45, 0.08),
        "hole": ((0.008, 0.008, 0.008), 0.0, 0.9, 0.0),
        "abs_charcoal": ((0.075, 0.077, 0.08), 0.0, 0.45, 0.06),
        "steel_painted_grey": ((0.42, 0.43, 0.45), 0.2, 0.45, 0.06),
        "steel_painted_black": ((0.025, 0.025, 0.027), 0.25, 0.42, 0.08),
        "copper": ((0.78, 0.42, 0.25), 1.0, 0.28, 0.06),
        "brass": ((0.78, 0.6, 0.3), 1.0, 0.3, 0.06),
        "can_aluminium": ((0.72, 0.73, 0.75), 1.0, 0.33, 0.08),
        "aluminium": ((0.8, 0.81, 0.82), 1.0, 0.35, 0.06),
        "silicon_steel": ((0.055, 0.058, 0.062), 0.6, 0.55, 0.1),
        # electronics
        "fr4_green": ((0.03, 0.22, 0.09), 0.0, 0.32, 0.05),
        "fr4_blue": ((0.03, 0.08, 0.28), 0.0, 0.32, 0.05),
        "solder": ((0.82, 0.82, 0.8), 1.0, 0.2, 0.04),
        "ink_white": ((0.88, 0.88, 0.86), 0.0, 0.55, 0.0),
        "ink_black": ((0.025, 0.025, 0.025), 0.0, 0.55, 0.0),
        "ink_red": ((0.6, 0.05, 0.04), 0.0, 0.5, 0.0),
        "ink_grey": ((0.22, 0.23, 0.24), 0.0, 0.55, 0.0),
        "glass_lcd": ((0.55, 0.62, 0.52), 0.0, 0.15, 0.0),
        "ink_lcd": ((0.04, 0.06, 0.04), 0.0, 0.5, 0.0),
        "label_paper": ((0.86, 0.85, 0.8), 0.0, 0.6, 0.04),
        "label_beige": ((0.62, 0.52, 0.36), 0.0, 0.45, 0.03),
        "label_silver": ((0.7, 0.71, 0.72), 0.8, 0.35, 0.04),
        "label_yellow": ((0.85, 0.66, 0.05), 0.0, 0.5, 0.04),
        "wirenut_yellow": ((0.8, 0.6, 0.02), 0.0, 0.45, 0.04),
        "wirenut_orange": ((0.75, 0.22, 0.02), 0.0, 0.45, 0.04),
        "paper_kraft": ((0.55, 0.38, 0.18), 0.0, 0.7, 0.05),
        "enamel_copper": ((0.62, 0.28, 0.1), 0.7, 0.25, 0.04),
        "glass_led_green": ((0.1, 0.8, 0.2), 0.0, 0.15, 0.0),
        "glass_led_red": ((0.9, 0.08, 0.05), 0.0, 0.15, 0.0),
        "glass_led_amber": ((1.0, 0.55, 0.05), 0.0, 0.15, 0.0),
        # wire insulation (NFPA 79 / UL 508A practice and thermostat cable colours)
        "wire_black": ((0.02, 0.02, 0.02), 0.0, 0.42, 0.04),
        "wire_white": ((0.82, 0.82, 0.78), 0.0, 0.42, 0.04),
        "wire_red": ((0.42, 0.012, 0.01), 0.0, 0.52, 0.04),
        "wire_blue": ((0.015, 0.06, 0.32), 0.0, 0.4, 0.04),
        "wire_green": ((0.05, 0.35, 0.08), 0.0, 0.42, 0.04),
        "wire_yellow": ((0.62, 0.45, 0.012), 0.0, 0.52, 0.04),
        "wire_orange": ((0.62, 0.16, 0.01), 0.0, 0.5, 0.04),
        "wire_brown": ((0.1, 0.04, 0.015), 0.0, 0.5, 0.04),
        "wire_purple": ((0.3, 0.08, 0.4), 0.0, 0.42, 0.04),
        "wire_grey": ((0.35, 0.36, 0.37), 0.0, 0.42, 0.04),
        "wire_copper": ((0.78, 0.42, 0.25), 1.0, 0.3, 0.06),
        "label_white": ((0.84, 0.84, 0.82), 0.0, 0.45, 0.03),
        "rib_grey": ((0.36, 0.37, 0.38), 0.0, 0.5, 0.05),
        "band_black": ((0.03, 0.03, 0.035), 0.0, 0.45, 0.03),
        "print_blue": ((0.02, 0.17, 0.55), 0.0, 0.45, 0.02),
    }[key]
    rgb, metal, rough, vary = spec
    m, p, nt = _principled("LIB_" + key)
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if vary:
        _noise_roughness(nt, p, rough, vary)
    if key.startswith("glass_led"):
        p.inputs["Emission Color"].default_value = (*rgb, 1)
        p.inputs["Emission Strength"].default_value = 2.0
    _MATS[key] = m
    return m


# ------------------------------------------------------------------ the frame
class Frame:
    """A part's own axes in the world: u right, v up, w out of its face; origin at the part's datum (its bottom-left
    mounting corner, unless the part says otherwise). Lengths given to a part are millimetres."""

    def __init__(self, origin, right=(1, 0, 0), up=(0, 0, 1), scale=MM):
        self.o = Vector(origin)
        self.u = Vector(right).normalized()
        self.v = Vector(up).normalized()
        self.w = self.u.cross(self.v).normalized()
        self.s = scale

    def P(self, u, v, w=0.0):
        return self.o + (self.u * u + self.v * v + self.w * w) * self.s

    def D(self, u, v, w):
        """A direction (no origin), unit length."""
        return (self.u * u + self.v * v + self.w * w).normalized()

    def matrix(self):
        return Matrix((
            (self.u.x, self.v.x, self.w.x, self.o.x),
            (self.u.y, self.v.y, self.w.y, self.o.y),
            (self.u.z, self.v.z, self.w.z, self.o.z),
            (0, 0, 0, 1),
        ))

    def sub(self, u, v, w=0.0):
        """A frame for a sub-assembly at (u, v, w) of this one, same axes."""
        return Frame(self.P(u, v, w), self.u, self.v, self.s)

    def turned(self, deg):
        """The same frame turned about w (in its own face)."""
        a = math.radians(deg)
        u = self.u * math.cos(a) + self.v * math.sin(a)
        v = -self.u * math.sin(a) + self.v * math.cos(a)
        return Frame(self.o, u, v, self.s)


# ------------------------------------------------------------------ the part
class Part:
    """One placed library part: its objects (in its own collection) and its terminals by their printed names."""

    def __init__(self, pid, kind, frame, collection=None):
        self.id = pid
        self.kind = kind
        self.f = frame
        parent = collection or bpy.context.scene.collection
        self.coll = bpy.data.collections.new(f"PART_{pid}")
        parent.children.link(self.coll)
        self.terms = {}
        self.objects = []

    # -------------------------------------------------- terminals
    def term(self, name, at, lead_dir=None, kind="screw"):
        """Registers a terminal. `at` is where a meter lead touches it (part mm, a (u, v, w) tuple). Leaves the empty
        CP_<part>_<name>."""
        p = self.f.P(*at)
        e = bpy.data.objects.new(f"CP_{self.id}_{name}", None)
        e.location = p
        e.empty_display_size = 0.004
        e["part"] = self.id
        e["terminal"] = name
        e["terminal_kind"] = kind
        self.coll.objects.link(e)
        self.terms[name] = p
        return p

    # -------------------------------------------------- geometry (all in part millimetres)
    def _obj(self, name, bm, material):
        me = bpy.data.meshes.new(f"{self.id}_{name}")
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = False
        me.materials.append(material)
        o = bpy.data.objects.new(f"{self.id}_{name}", me)
        o.matrix_world = self.f.matrix() @ Matrix.Scale(self.f.s, 4)
        self.coll.objects.link(o)
        self.objects.append(o)
        return o

    def box(self, name, u0, v0, w0, du, dv, dw, material, round=0.0, segments=2):
        """An axis-aligned box in part mm from corner (u0, v0, w0), size (du, dv, dw), its edges rounded by `round` mm."""
        bm = bmesh.new()
        r = bmesh.ops.create_cube(bm, size=1.0)
        for v in r["verts"]:
            v.co = Vector((u0 + (v.co.x + 0.5) * du, v0 + (v.co.y + 0.5) * dv, w0 + (v.co.z + 0.5) * dw))
        if round > 0:
            rr = min(round, du / 2.05, dv / 2.05, dw / 2.05)
            bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=rr, segments=segments, affect="EDGES", profile=0.5)
        return self._obj(name, bm, material)

    def obox(self, name, c, x, y, size, material, round=0.0, segments=2):
        """A box centred at c (part mm) along axes x and y (vectors; z = x cross y), size (sx, sy, sz)."""
        x = Vector(x).normalized()
        y = Vector(y).normalized()
        z = x.cross(y)
        bm = bmesh.new()
        r = bmesh.ops.create_cube(bm, size=1.0)
        if round > 0:
            for v in r["verts"]:
                v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            rr = min(round, size[0] / 2.05, size[1] / 2.05, size[2] / 2.05)
            bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=rr, segments=segments, affect="EDGES", profile=0.5)
            m = Matrix(((x.x, y.x, z.x, c[0]), (x.y, y.y, z.y, c[1]), (x.z, y.z, z.z, c[2]), (0, 0, 0, 1)))
        else:
            m = Matrix(((x.x * size[0], y.x * size[1], z.x * size[2], c[0]), (x.y * size[0], y.y * size[1], z.y * size[2], c[1]),
                        (x.z * size[0], y.z * size[1], z.z * size[2], c[2]), (0, 0, 0, 1)))
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        return self._obj(name, bm, material)

    def qc_tab(self, name, root, out, flat, length=7.9, width=6.35, thick=0.8, material="tin"):
        """A 1/4 in (6.35 x 0.8 mm) male quick-connect tab: from root (part mm) pointing along `out`, its wide face
        normal to `flat`; with the locking dimple hole a female disconnect snaps over. Returns the tip (a meter lead's
        spot)."""
        out = Vector(out).normalized()
        flat = Vector(flat).normalized()
        side = flat.cross(out).normalized()
        c = Vector(root) + out * (length / 2)
        self.obox(name, c, out, side, (length, width, thick), mat(material), round=0.25, segments=1)
        self.cyl(f"{name}_dimple", Vector(root) + out * (length * 0.55) - flat * (thick * 0.7), flat, width * 0.17, thick * 1.4, mat("steel_dark"), segments=14)
        return Vector(root) + out * (length - 0.6)

    def female_disconnect(self, name, tip, out, flat, colour="red", wire_colour=None, gauge=2.0, lead=None):
        """A vinyl-insulated female disconnect pushed over a tab (tip = the tab's tip, `out` the tab's direction): the
        coloured vinyl sleeve over the tab, the crimped barrel, and the wire leaving through `lead` (part-mm points
        after the barrel). Red = 22-18 AWG, blue = 16-14, yellow = 12-10."""
        out = Vector(out).normalized()
        flat = Vector(flat).normalized()
        side = flat.cross(out).normalized()
        tip = Vector(tip)
        sleeve = {"red": "wire_red", "blue": "wire_blue", "yellow": "wire_yellow"}[colour]
        self.obox(f"{name}_sleeve", tip - out * 3.2, out, side, (11.5, 8.2, 3.6), mat(sleeve), round=1.1, segments=3)
        self.cyl(f"{name}_barrel", tip + out * 2.2, out, gauge * 1.15, 8.0, mat(sleeve), segments=20, r2=gauge * 0.8)
        end = tip + out * 10.2
        pts = [end] + [Vector(p) for p in (lead or [end + out * 25])]
        self.wire(f"{name}_wire", pts, gauge, wire_colour or "black")
        return end

    def cyl(self, name, c, axis, r, length, material, segments=32, r2=None, chamfer=0.0):
        """A cylinder (or a cone frustum, r2) in part mm: base centre c (u, v, w), along axis "u" | "v" | "w" (or a
        vector), radius r, length."""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r, radius2=r if r2 is None else r2, depth=length)
        for v in bm.verts:
            v.co.z += length / 2
        ax = {"u": Vector((1, 0, 0)), "v": Vector((0, 1, 0)), "w": Vector((0, 0, 1))}.get(axis) if isinstance(axis, str) else Vector(axis).normalized()
        rot = Vector((0, 0, 1)).rotation_difference(ax).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(c)) @ rot, verts=bm.verts)
        if chamfer > 0:
            caps = [e for e in bm.edges if all(abs((Vector(vv.co) - Vector(c)).dot(ax)) < 1e-6 or abs((Vector(vv.co) - Vector(c)).dot(ax) - length) < 1e-6 for vv in e.verts) and len(e.link_faces) == 2]
            bmesh.ops.bevel(bm, geom=caps, offset=chamfer, segments=1, affect="EDGES")
        return self._obj(name, bm, material)

    def text_wrapped(self, name, body, centre_v, radius, size, material, angle_deg=0.0, extrude=0.02, font=None, axis_uw=(0.0, 0.0)):
        """Text printed on a cylinder standing along v (a capacitor's can, a pipe): centred at angle_deg (0 = facing the
        viewer, +w), its baseline at height centre_v, wrapped round the radius so every letter lies on the surface."""
        cu = bpy.data.curves.new(f"{self.id}_{name}_tmp", "FONT")
        cu.body = body
        cu.size = size * 1.4
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        cu.extrude = extrude
        if font:
            cu.font = font
        tmp = bpy.data.objects.new("tmp_text", cu)
        bpy.context.scene.collection.objects.link(tmp)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp, do_unlink=True)
        bpy.data.curves.remove(cu)
        a0 = math.radians(angle_deg)
        for v in me.vertices:
            x, y, z = v.co
            th = a0 + x / radius
            rr = radius + z + extrude
            v.co = (axis_uw[0] + rr * math.sin(th), centre_v + y, axis_uw[1] + rr * math.cos(th))
        me.materials.append(material)
        o = bpy.data.objects.new(f"{self.id}_{name}", me)
        o.matrix_world = self.f.matrix() @ Matrix.Scale(self.f.s, 4)
        self.coll.objects.link(o)
        self.objects.append(o)
        return o

    def wrapped_panel(self, name, v0, v1, radius, angle_deg, span_deg, material, thick=0.08, segments=48):
        """A printed panel on a cylinder standing along v: from height v0 to v1, centred at angle_deg (0 = +w), span_deg
        round, standing thick proud of the radius."""
        bm = bmesh.new()
        a0 = math.radians(angle_deg - span_deg / 2)
        da = math.radians(span_deg) / segments
        rows = []
        for r_ in (radius, radius + thick):
            ring = []
            for k in range(segments + 1):
                a = a0 + k * da
                ring.append((bm.verts.new((r_ * math.sin(a), v0, r_ * math.cos(a))), bm.verts.new((r_ * math.sin(a), v1, r_ * math.cos(a)))))
            rows.append(ring)
        inner, outer = rows
        for k in range(segments):
            bm.faces.new((outer[k][0], outer[k + 1][0], outer[k + 1][1], outer[k][1]))
            bm.faces.new((inner[k][1], inner[k + 1][1], inner[k + 1][0], inner[k][0]))
            bm.faces.new((inner[k][0], inner[k + 1][0], outer[k + 1][0], outer[k][0]))
            bm.faces.new((outer[k][1], outer[k + 1][1], inner[k + 1][1], inner[k][1]))
        for k in (0, segments):
            bm.faces.new((inner[k][0], outer[k][0], outer[k][1], inner[k][1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._obj(name, bm, material)

    def text(self, name, body, at, size, material, align="CENTER", rot_deg=0.0, extrude=0.03, font=None, face="w"):
        """Printed or moulded text on the face, in part mm: baseline centre at (u, v, w), cap height ~ size. face "v":
        on a top surface, read from the front."""
        cu = bpy.data.curves.new(f"{self.id}_{name}", "FONT")
        cu.body = body
        cu.size = size * 1.4
        cu.align_x = align
        cu.align_y = "CENTER"
        cu.extrude = extrude
        if font:
            cu.font = font
        cu.materials.append(material)
        o = bpy.data.objects.new(f"{self.id}_{name}", cu)
        a = math.radians(rot_deg)
        local = Matrix.Translation(Vector(at)) @ Matrix.Rotation(a, 4, "Z")
        if face == "v":
            local = Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(-90), 4, "X") @ Matrix.Rotation(a, 4, "Z")
        o.matrix_world = self.f.matrix() @ Matrix.Scale(self.f.s, 4) @ local
        self.coll.objects.link(o)
        self.objects.append(o)
        return o

    # -------------------------------------------------- hardware
    def screw(self, name, c, r=1.75, head="pan", drive="phillips", material="zinc", normal="w"):
        """A screw head at c (u, v, w on the surface), facing `normal`: pan or binding head (dome), with a Phillips
        cross or a combination (cross + slot) drive cut into it."""
        n = {"w": Vector((0, 0, 1)), "-w": Vector((0, 0, -1)), "u": Vector((1, 0, 0)), "-u": Vector((-1, 0, 0)), "v": Vector((0, 1, 0)), "-v": Vector((0, -1, 0))}[normal]
        h = r * (0.62 if head == "pan" else 0.5)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=r, radius2=r * 0.82, depth=h)
        for v in bm.verts:
            v.co.z += h / 2
        top = [f for f in bm.faces if f.normal.z > 0.9]
        bmesh.ops.inset_region(bm, faces=top, thickness=r * 0.08, depth=r * 0.06)
        rot = Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(c)) @ rot, verts=bm.verts)
        head_o = self._obj(f"{name}_head", bm, mat(material))
        # the drive: dark recesses (the cross, and the slot for a combination head)
        ink = mat("hole")
        cut = Vector(c) + n * (h + r * 0.06 + 0.02)
        # the drive's arms square to the part (u and v for a screw facing w)
        side = Vector((1, 0, 0)) if abs(n.x) < 0.9 else Vector((0, 1, 0))
        side = (side - n * side.dot(n)).normalized()
        side2 = n.cross(side).normalized()
        recesses = [(side, r * 1.0, r * 0.17), (side2, r * 1.0, r * 0.17)]
        if drive == "combo":
            recesses = [(side, r * 1.62, r * 0.15), (side2, r * 0.95, r * 0.17)]
        for k, (d, ln, wd) in enumerate(recesses):
            bm2 = bmesh.new()
            rr = bmesh.ops.create_cube(bm2, size=1.0)
            m = Matrix((
                (d.x * ln, (n.cross(d)).x * wd, n.x * 0.02, cut.x),
                (d.y * ln, (n.cross(d)).y * wd, n.y * 0.02, cut.y),
                (d.z * ln, (n.cross(d)).z * wd, n.z * 0.02, cut.z),
                (0, 0, 0, 1)))
            bmesh.ops.transform(bm2, matrix=m, verts=rr["verts"])
            self._obj(f"{name}_drive{k}", bm2, ink)
        return head_o

    def tab(self, name, c, length=8.0, width=6.35, thick=0.8, along="v", material="tin"):
        """A 6.3 mm (1/4 in.) quick-connect tab standing out of the face at c, its blade running `along`, with the
        dimple and the hole of the real part."""
        ax = {"u": Vector((1, 0, 0)), "v": Vector((0, 1, 0))}[along]
        side = Vector((0, 1, 0)) if along == "u" else Vector((1, 0, 0))
        bm = bmesh.new()
        rr = bmesh.ops.create_cube(bm, size=1.0)
        m = Matrix((
            (side.x * width, ax.x * thick, 0, c[0]),
            (side.y * width, ax.y * thick, 0, c[1]),
            (0, 0, length, c[2] + length / 2),
            (0, 0, 0, 1)))
        bmesh.ops.transform(bm, matrix=m, verts=rr["verts"])
        o = self._obj(name, bm, mat(material))
        self.cyl(f"{name}_hole", (c[0], c[1] - thick * 0.6, c[2] + length * 0.62) if along == "u" else (c[0] - thick * 0.6, c[1], c[2] + length * 0.62),
                 "v" if along == "u" else "u", width * 0.16, thick * 1.2, mat("steel_dark"), segments=16)
        return o

    def wire(self, name, pts_mm, gauge_mm, colour, material=None, poly=False):
        """A wire through points (part mm), its insulation `gauge_mm` across, bending smoothly through each point."""
        cu = bpy.data.curves.new(f"{self.id}_{name}", "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = gauge_mm / 2
        cu.bevel_resolution = 4
        cu.use_fill_caps = True
        if poly:
            # straight runs (wires laid in a duct), each corner eased with two close points so it bends, not kinks
            pts = [Vector(q) for q in pts_mm]
            eased = [pts[0]]
            for i in range(1, len(pts) - 1):
                a_, b_, c_ = pts[i - 1], pts[i], pts[i + 1]
                r = min(4.0 * gauge_mm, (b_ - a_).length / 2.5, (c_ - b_).length / 2.5)
                eased += [b_ + (a_ - b_).normalized() * r if (a_ - b_).length > 1e-6 else b_, b_ + (c_ - b_).normalized() * r if (c_ - b_).length > 1e-6 else b_]
            eased.append(pts[-1])
            sp = cu.splines.new("POLY")
            sp.points.add(len(eased) - 1)
            for pt, q in zip(sp.points, eased):
                pt.co = (q.x, q.y, q.z, 1.0)
        else:
            sp = cu.splines.new("BEZIER")
            sp.bezier_points.add(len(pts_mm) - 1)
            for bp, p in zip(sp.bezier_points, pts_mm):
                bp.co = Vector(p)
                bp.handle_left_type = bp.handle_right_type = "AUTO"
        cu.materials.append(material or mat(f"wire_{colour}"))
        o = bpy.data.objects.new(f"{self.id}_{name}", cu)
        o.matrix_world = self.f.matrix() @ Matrix.Scale(self.f.s, 4)
        self.coll.objects.link(o)
        self.objects.append(o)
        return o

    def wire_striped(self, name, pts_mm, gauge_mm, base, stripe, normal=(0, 0, 1), poly=False):
        """A wire with a tracer stripe (white/black, white/blue ...): the base insulation and a thin stripe along its
        side facing `normal`."""
        self.wire(name, pts_mm, gauge_mm, base, poly=poly)
        n = Vector(normal).normalized() * gauge_mm * 0.36
        self.wire(f"{name}_stripe", [Vector(q) + n for q in pts_mm], gauge_mm * 0.42, stripe, poly=poly)

    def ferrule(self, name, c, axis, gauge_mm, colour="grey"):
        """An insulated wire ferrule: the coloured collar and the tinned barrel."""
        a = {"u": Vector((1, 0, 0)), "-u": Vector((-1, 0, 0)), "v": Vector((0, 1, 0)), "-v": Vector((0, -1, 0)), "w": Vector((0, 0, 1)), "-w": Vector((0, 0, -1))}[axis]
        c = Vector(c)
        self.cyl(f"{name}_collar", c, a, gauge_mm * 0.9, 4.0, mat(f"wire_{colour}"), segments=20, r2=gauge_mm * 0.75)
        self.cyl(f"{name}_barrel", c + a * 4.0, a, gauge_mm * 0.55, 6.0, mat("tin"), segments=16)

    def sleeve(self, name, c, axis, gauge_mm, number):
        """A white wire-number sleeve with its number."""
        a = {"u": Vector((1, 0, 0)), "-u": Vector((-1, 0, 0)), "v": Vector((0, 1, 0)), "-v": Vector((0, -1, 0))}[axis]
        self.cyl(f"{name}_sleeve", Vector(c), a, gauge_mm * 0.85, 9.0, mat("abs_white"), segments=20)
        mid = Vector(c) + a * 4.5 + Vector((0, 0, gauge_mm * 0.86))
        self.text(f"{name}_num", str(number), tuple(mid), gauge_mm * 0.9, mat("ink_black"), rot_deg=0 if axis in ("u", "-u") else 90, extrude=0.01)

    def ring_terminal(self, name, c, axis, stud_r, colour="red"):
        """A crimped ring terminal under a screw: the ring, the barrel and its coloured insulation."""
        a = {"u": Vector((1, 0, 0)), "-u": Vector((-1, 0, 0)), "v": Vector((0, 1, 0)), "-v": Vector((0, -1, 0))}[axis]
        c = Vector(c)
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=28, radius=stud_r * 1.9)
        bmesh.ops.translate(bm, vec=c, verts=bm.verts)
        ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
        bmesh.ops.translate(bm, vec=Vector((0, 0, 0.6)), verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
        self._obj(f"{name}_ring", bm, mat("tin"))
        self.cyl(f"{name}_insul", c + a * stud_r * 2.2 + Vector((0, 0, 0.3)), a, stud_r * 1.15, 7.0, mat(f"wire_{colour}"), segments=20, r2=stud_r * 0.95)


_FONTS = {}


def clear(key="clear_pc"):
    """Clear moulded polycarbonate (a relay's cover): glass-like, slightly tinted."""
    if key in _MATS and _MATS[key].name in bpy.data.materials:
        return _MATS[key]
    m, p, nt = _principled("LIB_" + key)
    p.inputs["Base Color"].default_value = (0.92, 0.95, 0.97, 1)
    p.inputs["Roughness"].default_value = 0.08
    p.inputs["IOR"].default_value = 1.58
    tw = p.inputs.get("Transmission Weight") or p.inputs.get("Transmission")
    tw.default_value = 1.0
    _MATS[key] = m
    return m


def font(kind="regular"):
    """Real type for printed labels and silk-screen: Arial (regular, bold, narrow) when Windows has it, else Blender's."""
    if kind in _FONTS and (_FONTS[kind] is None or _FONTS[kind].name in bpy.data.fonts):
        return _FONTS[kind]
    import os
    files = {"regular": ("arial.ttf",), "bold": ("arialbd.ttf",), "narrow": ("ARIALN.TTF", "arialn.ttf", "bahnschrift.ttf", "arial.ttf"),
             "narrow_bold": ("ARIALNB.TTF", "arialnb.ttf", "bahnschrift.ttf", "arialbd.ttf")}
    f = None
    for fn in files.get(kind, ("arial.ttf",)):
        path = os.path.join("C:/Windows/Fonts", fn)
        if os.path.exists(path):
            try:
                f = bpy.data.fonts.load(path, check_existing=True)
                break
            except Exception:
                f = None
    _FONTS[kind] = f
    return f


def clear_collection(name):
    """Removes a collection and everything in it (for re-building a part in the studio)."""
    c = bpy.data.collections.get(name)
    if not c:
        return
    for o in list(c.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(c)
