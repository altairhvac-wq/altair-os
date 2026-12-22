"""
Circuit boards for the HVAC Lab's 3D scenes (owner, 2026-12-22: a board "looks like a thrown together board without
details"; the Lab is to reach video-game quality). A board is built in its own 2D frame (u across, v up, in metres)
on a front face, with real board furniture: the solder-masked laminate with its copper showing through as traces,
tinned pads, white silkscreen (outlines, reference designators, ratings), mounting screws, and parts at their real
sizes: SMD resistors and capacitors, ICs and a QFP microcontroller, electrolytic capacitors with vented tops, relays,
a switching transformer, a regulator on a finned heatsink, a fuse in clips, a varistor, an X2 film capacitor, a common
mode choke, a crystal, LEDs, and wired connectors with their harnesses.

    import pcb
    b = pcb.Board("ms_in", origin=(x, y, z), normal=(0, -1, 0), width=0.16, height=0.12, collection=col, seed=3)
    b.elcap(0.03, 0.08, 0.008, 0.018, rating="470uF 16V")
    p = b.connector(0.12, 0.02, pins=3, ref="CN-FAN", wires=["red", "white", "black"])   # returns each pin's 3D point
    ...

Everything a board makes is named "<name>_pcb_..."; it returns 3D points for the lab's test points. Pure Blender API
(no roomlib), so any unit scene can use it.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix


def _mesh_object(name, build):
    """A new object from a bmesh recipe, without bpy.ops: an operator call per part slows a scene of thousands of
    parts to a crawl (each one updates the whole scene), where building the mesh data directly does not."""
    bm = bmesh.new(); build(bm)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return bpy.data.objects.new(name, me)


def new_box(name, size):
    """A box of size (x, y, z), centred on its origin."""
    return _mesh_object(name, lambda bm: bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1))))


def new_cylinder(name, r, depth, verts=32):
    """A capped cylinder along z, centred on its origin."""
    return _mesh_object(name, lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r, radius2=r, depth=depth))


def new_sphere(name, r, segments=16, rings=8):
    return _mesh_object(name, lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=r))

_MATS = {}


def _mat(name, rgb, metal=0.0, rough=0.5, bump=0.0, noise=0.0, emit=None, transmit=False):
    key = f"PCB_{name}"
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.get(key) or bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if transmit:
        b.inputs["Transmission Weight"].default_value = 1.0; b.inputs["IOR"].default_value = 1.5
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 3.0
    if noise or bump:
        tc = nt.nodes.new("ShaderNodeTexCoord"); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 900; n.inputs["Detail"].default_value = 4
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        if noise:
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs["Factor"].default_value = noise
            mix.inputs["A"].default_value = (*rgb, 1); mix.inputs["B"].default_value = (rgb[0] * 0.75, rgb[1] * 0.75, rgb[2] * 0.75, 1)
            nt.links.new(n.outputs["Fac"], mix.inputs["Factor"]); nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
        if bump:
            bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump
            nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _MATS[key] = m
    return m


def mats():
    return {
        "mask": _mat("mask_green", (0.02, 0.17, 0.07), 0.0, 0.32, bump=0.012, noise=0.12),
        "trace": _mat("trace", (0.05, 0.3, 0.12), 0.0, 0.28),
        "fr4": _mat("fr4_edge", (0.55, 0.5, 0.3), 0.0, 0.7),
        "tin": _mat("tin", (0.78, 0.78, 0.76), 1.0, 0.3),
        "silk": _mat("silk", (0.93, 0.93, 0.9), 0.0, 0.6),
        "black": _mat("epoxy_black", (0.025, 0.025, 0.027), 0.0, 0.45, noise=0.05),
        "tan": _mat("ceramic_tan", (0.55, 0.42, 0.25), 0.0, 0.5),
        "sleeve_black": _mat("sleeve_black", (0.03, 0.03, 0.035), 0.0, 0.35),
        "sleeve_blue": _mat("sleeve_blue", (0.04, 0.09, 0.3), 0.0, 0.35),
        "stripe": _mat("sleeve_stripe", (0.55, 0.55, 0.55), 0.0, 0.4),
        "alu": _mat("aluminium", (0.7, 0.71, 0.72), 0.9, 0.32),
        "relay_blue": _mat("relay_blue", (0.06, 0.18, 0.55), 0.0, 0.35),
        "relay_black": _mat("relay_black", (0.04, 0.04, 0.045), 0.0, 0.4),
        "ferrite": _mat("ferrite", (0.13, 0.13, 0.135), 0.2, 0.6, bump=0.02),
        "bobbin": _mat("bobbin_black", (0.05, 0.05, 0.05), 0.0, 0.5),
        "tape": _mat("tape_yellow", (0.85, 0.65, 0.08), 0.0, 0.45),
        "copper": _mat("copper_wire", (0.85, 0.42, 0.2), 1.0, 0.25),
        "heatsink": _mat("heatsink", (0.62, 0.63, 0.65), 1.0, 0.45),
        "glass": _mat("fuse_glass", (0.95, 0.97, 0.98), 0.0, 0.03, transmit=True),
        "varistor": _mat("varistor_blue", (0.03, 0.1, 0.32), 0.0, 0.3),
        "resistor": _mat("resistor_beige", (0.72, 0.6, 0.42), 0.0, 0.45),
        "disc": _mat("disc_orange", (0.8, 0.42, 0.08), 0.0, 0.4),
        "band_brown": _mat("band_brown", (0.25, 0.12, 0.05), 0.0, 0.5), "band_black": _mat("band_black", (0.02, 0.02, 0.02), 0.0, 0.5),
        "band_red": _mat("band_red", (0.6, 0.05, 0.04), 0.0, 0.5), "band_orange": _mat("band_orange", (0.85, 0.35, 0.03), 0.0, 0.5),
        "band_yellow": _mat("band_yellow", (0.85, 0.7, 0.05), 0.0, 0.5), "band_gold": _mat("band_gold", (0.75, 0.6, 0.25), 0.8, 0.35),
        "film_yellow": _mat("film_yellow", (0.85, 0.7, 0.1), 0.0, 0.4),
        "conn_white": _mat("connector_white", (0.92, 0.9, 0.84), 0.0, 0.42),
        "conn_red": _mat("connector_red", (0.6, 0.08, 0.06), 0.0, 0.42),
        "conn_blue": _mat("connector_blue", (0.1, 0.2, 0.55), 0.0, 0.42),
        "terminal_green": _mat("terminal_green", (0.08, 0.35, 0.15), 0.0, 0.45),
        "led_red": _mat("led_red", (0.9, 0.08, 0.05), 0.0, 0.1),
        "led_green": _mat("led_green", (0.1, 0.8, 0.2), 0.0, 0.1),
        "led_amber": _mat("led_amber", (1.0, 0.55, 0.05), 0.0, 0.1),
        "wire_red": _mat("wire_red", (0.55, 0.04, 0.03), 0.0, 0.45),
        "wire_black": _mat("wire_black", (0.02, 0.02, 0.02), 0.0, 0.45),
        "wire_white": _mat("wire_white", (0.85, 0.85, 0.82), 0.0, 0.45),
        "wire_blue": _mat("wire_blue", (0.04, 0.12, 0.45), 0.0, 0.45),
        "wire_yellow": _mat("wire_yellow", (0.75, 0.6, 0.05), 0.0, 0.45),
        "wire_brown": _mat("wire_brown", (0.22, 0.11, 0.05), 0.0, 0.45),
        "wire_orange": _mat("wire_orange", (0.8, 0.35, 0.05), 0.0, 0.45),
        "wire_green": _mat("wire_green", (0.05, 0.3, 0.07), 0.0, 0.45),
        "wire_gray": _mat("wire_gray", (0.35, 0.35, 0.36), 0.0, 0.45),
    }


class Board:
    """A board on a face: `origin` is its lower-left corner on the front of the laminate, `normal` the way its parts face."""

    def __init__(self, name, origin, normal, width, height, collection, seed=1, thickness=0.0016, up=(0, 0, 1)):
        self.name, self.col, self.w, self.h = name, collection, width, height
        self.o = Vector(origin); self.n = Vector(normal).normalized(); self.v_axis = Vector(up).normalized()
        self.u_axis = self.v_axis.cross(self.n).normalized()
        self.rng = random.Random(seed); self.M = mats(); self.k = 0
        # The laminate: front face at the origin plane, its thickness behind.
        self.box("laminate", 0, 0, width, height, -thickness, self.M["mask"], bevel=0.0004)
        self._edge(thickness)
        self.keepout = []

    # ------------------------------------------------------------ geometry in the board's frame
    def P(self, u, v, h=0.0):
        return self.o + self.u_axis * u + self.v_axis * v + self.n * h

    def _name(self, what):
        self.k += 1
        return f"{self.name}_pcb_{what}_{self.k}"

    def _link(self, o, m):
        for c in o.users_collection: c.objects.unlink(o)
        self.col.objects.link(o)
        if m is not None: o.data.materials.clear(); o.data.materials.append(m)
        return o

    def _place(self, o, loc, extra=None):
        """Put an object built in local axes (x = u, y = v, z = out of the board) at a 3D point in the board's frame."""
        R = Matrix((self.u_axis, self.v_axis, self.n)).transposed().to_4x4()
        o.matrix_world = Matrix.Translation(loc) @ R @ (extra if extra is not None else Matrix.Identity(4))
        return o

    def box(self, what, u, v, du, dv, dh, m, h0=0.0, bevel=0.0):
        """A box from (u, v) of size (du, dv), from height h0 to h0 + dh above the board."""
        lo, hi = min(h0, h0 + dh), max(h0, h0 + dh)
        o = new_box(self._name(what), (du, dv, hi - lo))
        if bevel:
            mod = o.modifiers.new("bevel", "BEVEL"); mod.width = bevel; mod.segments = 2
        self._link(o, m)
        return self._place(o, self.P(u + du / 2, v + dv / 2, (lo + hi) / 2))

    def cyl(self, what, u, v, r, h, m, h0=0.0, verts=32, axis="n"):
        """A cylinder standing up from the board (axis "n"), or lying along u ("u") or v ("v")."""
        o = new_cylinder(self._name(what), r, h, verts)
        self._link(o, m)
        if axis == "n":
            return self._place(o, self.P(u, v, h0 + h / 2))
        return self._place(o, self.P(u, v, h0), Matrix.Rotation(math.radians(90), 4, "Y") if axis == "u" else Matrix.Rotation(math.radians(-90), 4, "X"))

    def text(self, body, u, v, size, m=None, h=0.00009, align="CENTER", rot=0.0):
        cu = bpy.data.curves.new(self._name("silk"), "FONT"); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = "CENTER"; cu.extrude = 0.00003
        o = bpy.data.objects.new(cu.name, cu); self.col.objects.link(o); cu.materials.append(m or self.M["silk"])
        return self._place(o, self.P(u, v, h), Matrix.Rotation(rot, 4, "Z"))

    def outline(self, u, v, du, dv, w=0.0003):
        for (a, b, c, d) in ((u, v, du, w), (u, v + dv - w, du, w), (u, v, w, dv), (u + du - w, v, w, dv)):
            self.box("silkline", a, b, c, d, 0.00009, self.M["silk"])

    def pad(self, u, v, r=0.0009):
        self.cyl("pad", u, v, r, 0.00012, self.M["tin"], verts=16)
        # A solder fillet: a low dome on the pad.
        o = new_sphere(self._name("solder"), r * 0.8, 12, 6); self._link(o, self.M["tin"])
        self._place(o, self.P(u, v, 0.00012), Matrix.Diagonal((1, 1, 0.45, 1)))

    def _edge(self, t):
        # The bare laminate shows at the edge.
        e = 0.0003
        for (u, v, du, dv) in ((-e, -e, self.w + 2 * e, e), (-e, self.h, self.w + 2 * e, e), (-e, 0, e, self.h), (self.w, 0, e, self.h)):
            self.box("edge", u, v, du, dv, -t, self.M["fr4"], h0=-0.00002)

    # ------------------------------------------------------------ board furniture
    def traces(self, count=60, width=0.00055):
        """Copper under the mask: Manhattan runs with 45-degree jogs, lighter green, a hair proud of the board."""
        r = self.rng
        for _ in range(count):
            u, v = r.uniform(0.006, self.w - 0.006), r.uniform(0.006, self.h - 0.006)
            for _ in range(r.randint(2, 5)):
                if r.random() < 0.5:
                    du = r.uniform(-0.03, 0.03); nu = min(self.w - 0.004, max(0.004, u + du))
                    self.box("trace", min(u, nu), v - width / 2, abs(nu - u) + width, width, 0.00004, self.M["trace"]); u = nu
                else:
                    dv = r.uniform(-0.025, 0.025); nv = min(self.h - 0.004, max(0.004, v + dv))
                    self.box("trace", u - width / 2, min(v, nv), width, abs(nv - v) + width, 0.00004, self.M["trace"]); v = nv
            self.cyl("via", u, v, 0.0006, 0.00009, self.M["tin"], verts=12)

    def ground_pour(self, u, v, du, dv):
        self.box("pour", u, v, du, dv, 0.00005, self.M["trace"])

    def screws(self, inset=0.004, corners=("bl", "br", "tl", "tr")):
        at = {"bl": (inset, inset), "br": (self.w - inset, inset), "tl": (inset, self.h - inset), "tr": (self.w - inset, self.h - inset)}
        for (u, v) in (at[c] for c in corners):
            self.cyl("screw_head", u, v, 0.0028, 0.0018, self.M["tin"], verts=24)
            self.box("screw_slot", u - 0.0022, v - 0.0003, 0.0044, 0.0006, 0.00025, self.M["black"], h0=0.0017)

    def label(self, body, u, v, size=0.0022, align="CENTER"):
        return self.text(body, u, v, size, align=align)

    # ------------------------------------------------------------ parts
    def smd_field(self, u, v, du, dv, count=24):
        """A scatter of 0603/0805 resistors and capacitors along a grid, each with its two tinned ends."""
        r = self.rng
        for i in range(count):
            x, y = u + r.uniform(0, du), v + r.uniform(0, dv)
            horiz = r.random() < 0.6
            L, W = (0.0021, 0.0013) if r.random() < 0.6 else (0.0017, 0.0009)
            body = self.M["black"] if r.random() < 0.55 else self.M["tan"]
            if horiz:
                self.box("smd", x - L / 2, y - W / 2, L, W, 0.0005, body)
                self.box("smd_end", x - L / 2 - 0.0001, y - W / 2, 0.0004, W, 0.00052, self.M["tin"]); self.box("smd_end", x + L / 2 - 0.0003, y - W / 2, 0.0004, W, 0.00052, self.M["tin"])
            else:
                self.box("smd", x - W / 2, y - L / 2, W, L, 0.0005, body)
                self.box("smd_end", x - W / 2, y - L / 2 - 0.0001, W, 0.0004, 0.00052, self.M["tin"]); self.box("smd_end", x - W / 2, y + L / 2 - 0.0003, W, 0.0004, 0.00052, self.M["tin"])

    def ic(self, u, v, pins=8, ref="U1", part="", pitch=0.00127, wide=0.0039):
        """An SOIC: black body, gull-wing leads on two sides, a pin-1 dot, its reference and part number."""
        n = pins // 2; L = pitch * n + 0.0008
        self.box("ic", u, v, L, wide, 0.0015, self.M["black"], bevel=0.0002)
        for i in range(n):
            x = u + 0.0004 + pitch * (i + 0.5)
            for side in (v - 0.0009, v + wide):
                self.box("lead", x - 0.0002, side, 0.0004, 0.0009, 0.0002, self.M["tin"], h0=0.0002)
        self.cyl("pin1", u + 0.0009, v + 0.0009, 0.0003, 0.00005, self.M["stripe"], h0=0.0015)
        if part: self.text(part, u + L / 2, v + wide / 2, 0.0008, self.M["stripe"], h=0.00155)
        self.label(ref, u + L / 2, v - 0.0024, 0.0016)

    def qfp(self, u, v, size=0.012, pins_side=16, ref="U2", part=""):
        """The microcontroller: a square QFP with leads on four sides."""
        self.box("qfp", u, v, size, size, 0.0014, self.M["black"], bevel=0.0002)
        p = (size - 0.002) / pins_side
        for i in range(pins_side):
            t = 0.001 + p * (i + 0.5)
            self.box("lead", u + t - 0.00013, v - 0.0012, 0.00026, 0.0012, 0.00018, self.M["tin"], h0=0.0002)
            self.box("lead", u + t - 0.00013, v + size, 0.00026, 0.0012, 0.00018, self.M["tin"], h0=0.0002)
            self.box("lead", u - 0.0012, v + t - 0.00013, 0.0012, 0.00026, 0.00018, self.M["tin"], h0=0.0002)
            self.box("lead", u + size, v + t - 0.00013, 0.0012, 0.00026, 0.00018, self.M["tin"], h0=0.0002)
        self.cyl("pin1", u + 0.0015, v + size - 0.0015, 0.0005, 0.00005, self.M["stripe"], h0=0.0014)
        if part: self.text(part, u + size / 2, v + size / 2, 0.0011, self.M["stripe"], h=0.00145)
        self.label(ref, u + size / 2, v - 0.0032)

    def elcap(self, u, v, r, height, ref="C1", rating="", sleeve="sleeve_black"):
        """An electrolytic capacitor: sleeve with its polarity stripe, aluminium top with the K vent, rating on the sleeve."""
        self.pad(u - r * 0.4, v); self.pad(u + r * 0.4, v)
        self.cyl("ecap", u, v, r, height, self.M[sleeve], h0=0.0004, verts=40)
        self.cyl("ecap_top", u, v, r * 0.93, 0.0003, self.M["alu"], h0=0.0004 + height, verts=40)
        # The vent: a K scored in the top.
        top = 0.0007 + height
        self.box("vent", u - r * 0.6, v - 0.00015, r * 1.2, 0.0003, 0.00008, self.M["black"], h0=top)
        for ang in (45, -45):   # the K: two arms from the bar
            d = Vector((math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0)) * r * 0.32
            self.box("vent", u + d.x - 0.00015, v + d.y - r * 0.3, 0.0003, r * 0.6, 0.00008, self.M["black"], h0=top)
        # The minus stripe down one side.
        self.box("stripe", u - r - 0.00005, v - r * 0.35, 0.0002, r * 0.7, height * 0.92, self.M["stripe"], h0=0.0006)
        # Its outline (with the minus side hatched) and reference.
        self.label(ref, u, v - r - 0.0024)
        if rating: self.label(rating, u, v + r + 0.0018, 0.0014)

    def relay(self, u, v, w=0.0155, d=0.0102, h=0.0122, ref="RY1", body="relay_blue", rating="12VDC 10A 250VAC"):
        self.box("relay", u, v, w, d, h, self.M[body], bevel=0.0004)
        # The printed side plate: a lighter label with its rating.
        self.text(rating, u + w / 2, v + d / 2, 0.0011, self.M["silk"], h=h + 0.00002)
        self.text("SRD", u + w / 2, v + d / 2 + 0.0022, 0.0018, self.M["silk"], h=h + 0.00002)
        self.outline(u - 0.0006, v - 0.0006, w + 0.0012, d + 0.0012)
        self.label(ref, u + w / 2, v - 0.0026)

    def transformer(self, u, v, w=0.02, d=0.016, h=0.017, ref="T1"):
        """A switching transformer: EE ferrite core around a black bobbin, yellow tape over the windings."""
        self.box("bobbin", u, v, w, d, h * 0.82, self.M["bobbin"], bevel=0.0003)
        self.box("tape", u + w * 0.18, v - 0.0002, w * 0.64, d + 0.0004, h * 0.7, self.M["tape"], h0=0.0008)
        self.box("core", u + w * 0.08, v + d * 0.2, w * 0.84, d * 0.6, h, self.M["ferrite"], bevel=0.0002)
        self.box("core_gap", u + w * 0.08, v + d * 0.49, w * 0.84, 0.0002, h + 0.00005, self.M["black"])
        for i in range(4):
            self.pad(u + 0.002 + i * (w - 0.004) / 3, v - 0.0015); self.pad(u + 0.002 + i * (w - 0.004) / 3, v + d + 0.0015)
        self.label(ref, u + w / 2, v - 0.0042)

    def regulator_on_heatsink(self, u, v, ref="IC3", part="7805"):
        """A TO-220 regulator bolted to a finned aluminium heatsink."""
        hw, hd, hh = 0.016, 0.009, 0.024
        self.box("hs_base", u, v, hw, 0.0016, hh, self.M["heatsink"])
        for i in range(6):
            self.box("hs_fin", u + i * (hw - 0.0012) / 5, v + 0.0016, 0.0012, hd, hh * 0.95, self.M["heatsink"])
        self.box("to220", u + hw / 2 - 0.005, v - 0.0046, 0.010, 0.0046, 0.0155, self.M["black"], h0=0.004)
        self.box("to220_tab", u + hw / 2 - 0.005, v - 0.0013, 0.010, 0.0013, 0.0062, self.M["tin"], h0=0.0175)
        self.text(part, u + hw / 2, v - 0.0047, 0.0016, self.M["stripe"], h=0.012)
        for i in range(3): self.box("leg", u + hw / 2 - 0.0026 + i * 0.0026, v - 0.0035, 0.0007, 0.0004, 0.004, self.M["tin"])
        self.label(ref, u + hw / 2, v - 0.0075)

    def fuse(self, u, v, length=0.02, ref="F1", rating="T3.15A 250V"):
        """A 5 x 20 mm glass fuse in two spring clips, lying along u. Returns its two end-cap points."""
        r = 0.0026
        for s in (u + 0.002, u + length - 0.004):
            self.box("clip", s, v - r - 0.0005, 0.002, 2 * r + 0.001, 0.0058, self.M["tin"])
        self.cyl("fuse_glass", u + length / 2, v, r, length - 0.008, self.M["glass"], h0=r + 0.0006, axis="u")
        for s in (u + 0.003, u + length - 0.003):
            self.cyl("fuse_cap", s, v, r + 0.0002, 0.006, self.M["tin"], h0=r + 0.0006, axis="u")
        self.cyl("fuse_wire", u + length / 2, v, 0.00012, length - 0.012, self.M["copper"], h0=r + 0.0006, axis="u")
        self.outline(u, v - r - 0.0012, length, 2 * r + 0.0024)
        self.label(ref, u + length / 2, v + r + 0.0028)
        self.label(rating, u + length / 2, v - r - 0.0028, 0.0013)
        return self.P(u + 0.003, v, r + 0.0006 + r), self.P(u + length - 0.003, v, r + 0.0006 + r)

    def varistor(self, u, v, r=0.0055, ref="ZNR1"):
        # A radial disc standing on its legs, its face toward the board's top edge.
        self.cyl("mov", u, v + 0.003, r, 0.004, self.M["varistor"], h0=r + 0.0012, axis="v")
        for s in (-0.0025, 0.0025): self.box("leg", u + s - 0.0003, v + 0.0027, 0.0006, 0.0006, 0.0014, self.M["tin"])
        self.label(ref, u, v - 0.0016)

    def x2cap(self, u, v, w=0.018, d=0.008, h=0.014, ref="CX1"):
        self.box("x2", u, v, w, d, h, self.M["film_yellow"], bevel=0.0004)
        self.text("X2 0.1uF 275VAC", u + w / 2, v + d / 2, 0.0011, self.M["black"], h=h + 0.00002)
        self.label(ref, u + w / 2, v - 0.0024)

    def choke(self, u, v, w=0.016, d=0.012, h=0.014, ref="LF1"):
        """A common-mode choke: two copper windings on a black frame."""
        self.box("choke_frame", u, v, w, d, h * 0.3, self.M["black"])
        for s in (0.2, 0.62):
            self.cyl("winding", u + w * (s + 0.09), v + d / 2, d * 0.42, w * 0.32, self.M["copper"], h0=h * 0.55, axis="u")
        self.label(ref, u + w / 2, v - 0.0024)

    def crystal(self, u, v, ref="X1"):
        self.box("xtal", u, v, 0.011, 0.0045, 0.0035, self.M["alu"], bevel=0.0012)
        self.label(ref, u + 0.0055, v - 0.0022)

    def led(self, u, v, color="led_green", ref="LED1"):
        self.cyl("led", u, v, 0.0015, 0.0035, self.M[color], h0=0.0003, verts=20)
        o = new_sphere(self._name("led_dome"), 0.0015, 16, 8); self._link(o, self.M[color]); self._place(o, self.P(u, v, 0.0038))
        self.label(ref, u, v - 0.0032)

    def connector(self, u, v, pins, ref="CN1", wires=None, pitch=0.0025, housing="conn_white", wire_dir=(0, -1), wire_len=0.05, name=None, label_at="above", wire_drop=False, positions=None):
        """A JST-style header with its plug and harness. Returns each populated pin's point on the plug's back, for the lab's leads.
        wire_drop: the harness turns back toward the board as it leaves (it runs down inside a box, not out into the room).
        positions: which positions carry a pin (a high-voltage plug leaves every other one empty, for creepage)."""
        w = pitch * pins + 0.002
        dd = 0.0058 * (pitch / 0.0025) ** 0.5   # a bigger pitch is a bigger housing
        self.box("header", u, v, w, dd, 0.0065, self.M[housing], bevel=0.0002)
        self.box("header_wall", u, v + dd - 0.001, w, 0.001, 0.0095, self.M[housing])
        self.box("plug", u + 0.0004, v + 0.0006, w - 0.0008, dd - 0.0016, 0.0115, self.M[housing], h0=0.0004, bevel=0.0003)
        yc = v + 0.0006 + (dd - 0.0016) / 2
        pts = []; k = 0
        for i in range(pins):
            x = u + 0.001 + pitch * (i + 0.5)
            if positions is not None and i not in positions:
                self.box("plug_blank", x - 0.0005, yc - 0.0005, 0.001, 0.001, 0.0002, self.M["black"], h0=0.0119)
                continue
            self.box("plug_slot", x - 0.0007, yc - 0.0013, 0.0014, 0.0026, 0.0003, self.M["black"], h0=0.0119)
            pts.append(self.P(x, yc, 0.0124))
            if wires:
                c = wires[k % len(wires)]; k += 1
                a = self.P(x, yc, 0.0119)
                bend = self.P(x + wire_dir[0] * 0.004, yc + wire_dir[1] * 0.004, 0.0165)
                spread = (i - pins / 2) * 0.0006
                if wire_drop:
                    mid = self.P(x + wire_dir[0] * wire_len * 0.45 + spread * 0.5, yc + wire_dir[1] * wire_len * 0.45, 0.0115 + 0.0008 * (i % 2))
                    end = self.P(x + wire_dir[0] * wire_len + spread, yc + wire_dir[1] * wire_len, -0.002)
                    self._wire(f"wire_{c}", [a, bend, mid, end], 0.00085, self.M[f"wire_{c}"])
                else:
                    end = self.P(x + wire_dir[0] * wire_len + spread, yc + wire_dir[1] * wire_len, 0.012 + 0.002 * (i % 2))
                    self._wire(f"wire_{c}", [a, bend, end], 0.00085, self.M[f"wire_{c}"])
        ly = v + dd + 0.0024 if label_at == "above" else v - 0.0028
        if name:
            self.label(name, u + w / 2, ly, 0.0026)
            self.label(ref, u + w / 2, ly + (0.0026 if label_at == "above" else -0.0024), 0.0014)
        else:
            self.label(ref, u + w / 2, ly, 0.0016)
        return pts

    def screw_terminal(self, u, v, poles, ref="TB1", labels=None, pitch=0.0075):
        w = pitch * poles
        self.box("tb", u, v, w, 0.008, 0.0105, self.M["terminal_green"], bevel=0.0003)
        pts = []
        for i in range(poles):
            x = u + pitch * (i + 0.5)
            self.cyl("tb_screw", x, v + 0.004, 0.0021, 0.0008, self.M["tin"], h0=0.0102, verts=24)
            self.box("tb_slot", x - 0.0016, v + 0.0037, 0.0032, 0.0006, 0.0002, self.M["black"], h0=0.0109)
            pts.append(self.P(x, v + 0.004, 0.0115))
            if labels: self.label(labels[i], x, v - 0.0024, 0.0018)
        self.label(ref, u + w / 2, v + 0.0105)
        return pts

    def _wire(self, what, pts, r, m):
        cu = bpy.data.curves.new(self._name(what), "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
        o = bpy.data.objects.new(cu.name, cu); self.col.objects.link(o); cu.materials.append(m)
        return o

    # ------------------------------------------------------------ more board furniture
    def block(self, u, v, du, dv, h, m="black", ref="", marking="", text_m="silk"):
        """A plain moulded part (bridge rectifier, optocoupler, sensor): body, its marking, its reference."""
        self.box("block", u, v, du, dv, h, self.M[m], bevel=0.0003)
        if marking: self.text(marking, u + du / 2, v + dv / 2, min(0.0012, dv * 0.35), self.M[text_m], h=h + 0.00002)
        if ref: self.label(ref, u + du / 2, v - 0.0022, 0.0015)

    def buzzer(self, u, v, r=0.006, h=0.0095, ref="BZ1"):
        self.cyl("buzzer", u, v, r, h, self.M["black"], verts=40)
        self.cyl("buzzer_hole", u, v, r * 0.18, 0.0002, self.M["sleeve_black"], h0=h, verts=16)
        self.text("+", u - r * 0.55, v + r * 0.45, 0.0016, self.M["silk"], h=h + 0.00002)
        self.label(ref, u, v - r - 0.002, 0.0015)

    def jumper(self, u, v, length, along="u", ref=""):
        """A bare tinned wire link standing over the board."""
        a = (u, v); b = (u + length, v) if along == "u" else (u, v + length)
        self.pad(*a, r=0.0007); self.pad(*b, r=0.0007)
        self._wire("jumper", [self.P(a[0], a[1], 0.0001), self.P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0011), self.P(b[0], b[1], 0.0001)], 0.00028, self.M["tin"])
        if ref: self.label(ref, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (0.0018 if along == "u" else 0), 0.0012)

    def bus(self, u, v, length, n=4, pitch=0.0012, along="u", width=0.0006):
        """Parallel copper runs, the way signal buses leave a chip."""
        for i in range(n):
            if along == "u": self.box("bus", u, v + i * pitch, length, width, 0.00004, self.M["trace"])
            else: self.box("bus", u + i * pitch, v, width, length, 0.00004, self.M["trace"])

    def dashed(self, u0, u1, v, dash=0.002, gap=0.0012, w=0.0004):
        """A dashed silkscreen line across the board (the high-voltage boundary)."""
        u = u0
        while u < u1:
            self.box("silkdash", u, v, min(dash, u1 - u), w, 0.00009, self.M["silk"]); u += dash + gap

    def axial(self, u, v, length=0.009, r=0.0012, bands=("brown", "black", "orange", "gold"), ref="R1"):
        """An axial resistor lying along u: beige body, its colour bands, legs bent down to the board."""
        body = length * 0.62
        self.cyl("res", u + length / 2, v, r, body, self.M["resistor"], h0=r + 0.0003, axis="u")
        for i, bnd in enumerate(bands):
            x = u + length / 2 - body / 2 + body * (0.18 + 0.18 * i) + (body * 0.12 if i == len(bands) - 1 else 0)
            self.cyl("band", x, v, r * 1.03, body * 0.09, self.M[f"band_{bnd}"], h0=r + 0.0003, axis="u")
        for s, e in ((u, u + (length - body) / 2), (u + length - (length - body) / 2, u + length)):
            self.cyl("leg", (s + e) / 2, v, 0.00025, e - s, self.M["tin"], h0=r + 0.0003, axis="u")
        for x in (u, u + length):
            self.box("leg", x - 0.00025, v - 0.00025, 0.0005, 0.0005, r + 0.0003, self.M["tin"]); self.pad(x, v, 0.0008)
        self.label(ref, u + length / 2, v + r + 0.0016, 0.0013)

    def disc(self, u, v, r=0.0025, ref="C5", marking="103"):
        """A ceramic disc capacitor standing on its legs."""
        self.cyl("disc", u, v + 0.0012, r, 0.0018, self.M["disc"], h0=r + 0.0012, axis="v")
        for s in (-0.0012, 0.0012): self.box("leg", u + s - 0.00025, v + 0.001, 0.0005, 0.0005, 0.0013, self.M["tin"])
        self.label(ref, u, v - 0.0016, 0.0013)

    def spade(self, u, v, ref="U", wire="red", wire_dir=(0, 1), wire_len=0.02, label=None, label_at="below"):
        """A 6.3 mm tab soldered upright, a crimped female connector pushed on, its insulated sleeve and wire. Returns the
        point on the connector's barrel where a meter lead touches."""
        self.pad(u, v, 0.0016)
        self.box("tab", u - 0.00315, v - 0.0004, 0.0063, 0.0008, 0.009, self.M["tin"])
        self.box("receptacle", u - 0.0038, v - 0.0012, 0.0076, 0.0024, 0.006, self.M["tin"], h0=0.004, bevel=0.0003)
        sleeve = f"wire_{wire}"
        self.box("sleeve", u - 0.0045, v - 0.0018, 0.009, 0.0036, 0.0065, self.M[sleeve], h0=0.0098, bevel=0.0008)
        a = self.P(u, v, 0.0163)
        b = self.P(u + wire_dir[0] * 0.006, v + wire_dir[1] * 0.006, 0.019)
        e = self.P(u + wire_dir[0] * wire_len, v + wire_dir[1] * wire_len, -0.004)
        self._wire(f"wire_{wire}", [a, b, e], 0.0016, self.M[f"wire_{wire}"])
        if label_at == "left": self.text(label or ref, u - 0.0065, v, 0.003, align="RIGHT")
        else: self.label(label or ref, u, v - 0.0042, 0.003)
        return self.P(u, v - 0.0013, 0.0075)

    def heatsink_module(self, u, v, w, d, h, ref="IPM1", marking="IPM 15A 600V", fins=9):
        """The power module under a finned heatsink: the module's black body peeking out in front, its pins soldered in a row."""
        self.box("ipm", u + 0.003, v - 0.006, w - 0.006, 0.008, 0.004, self.M["black"], bevel=0.0003)
        self.text(marking, u + w / 2, v - 0.002, 0.0016, self.M["silk"], h=0.00402)
        for i in range(14):
            self.box("ipm_pin", u + 0.006 + i * (w - 0.012) / 13 - 0.0003, v - 0.0085, 0.0006, 0.0025, 0.0005, self.M["tin"])
        self.box("hs_base", u, v, w, d, 0.004, self.M["heatsink"])
        for i in range(fins):
            self.box("hs_fin", u + i * (w - 0.0015) / (fins - 1), v, 0.0015, d, h, self.M["heatsink"], h0=0.004)
        self.label(ref, u + w / 2, v - 0.0115, 0.0024)

    def blade_fuse(self, u, v, amps="3", color=(0.42, 0.14, 0.62), ref="F1"):
        """An ATO blade fuse standing in its PCB socket, its top (the two test points and the rating) facing out. Returns
        the two test points."""
        m = _mat(f"blade_{amps}", color, 0.0, 0.2)
        self.box("fuse_socket", u, v, 0.022, 0.0085, 0.006, self.M["black"], bevel=0.0004)
        self.box("fuse_body", u + 0.0015, v + 0.0017, 0.019, 0.0051, 0.0115, m, h0=0.004, bevel=0.0006)
        pts = []
        for x in (u + 0.0045, u + 0.0175):
            self.box("fuse_testpt", x - 0.0012, v + 0.0031, 0.0024, 0.0023, 0.0003, self.M["tin"], h0=0.0155)
            pts.append(self.P(x, v + 0.00425, 0.016))
        self.text(amps, u + 0.011, v + 0.00425, 0.003, self.M["silk"], h=0.01555)
        self.label(ref, u + 0.011, v - 0.0024, 0.0018)
        return pts
