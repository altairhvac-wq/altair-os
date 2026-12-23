"""
The small parts that make a control board read as a real board, for the library's boards (on top of lib/pcb.py):
through-hole resistors with their colour bands, rectifier diodes with the cathode band, TO-92 transistors, film
capacitors, test points, solder fillets round every pin and spade, silk-screen outlines and reference designators, and
the copper traces toned down to the faint lighter green they are under a real solder mask.

All positions are in the board's millimetres; B(u, v, w) maps them to the part (the board's own helper).
"""
import math
import random
from mathutils import Vector

from . import kit
from .kit import mat

BANDS = {0: (0.02, 0.02, 0.02), 1: (0.25, 0.1, 0.03), 2: (0.6, 0.03, 0.02), 3: (0.85, 0.35, 0.02), 4: (0.85, 0.7, 0.03),
         5: (0.05, 0.4, 0.08), 6: (0.03, 0.12, 0.5), 7: (0.35, 0.08, 0.45), 8: (0.4, 0.4, 0.4), 9: (0.9, 0.9, 0.88)}


def _band_mat(digit):
    key = f"band_{digit}"
    m = kit._MATS.get(key)
    if m is None or m.name not in __import__("bpy").data.materials:
        m, pr, nt = kit._principled("LIB_" + key)
        pr.inputs["Base Color"].default_value = (*BANDS[digit], 1)
        pr.inputs["Roughness"].default_value = 0.4
        kit._MATS[key] = m
    return m


def soften_traces(part):
    """The traces lib/pcb.py draws are a bright green line; under a real mask they're a faint lighter green."""
    m = kit._MATS.get("trace_soft")
    if m is None:
        m, pr, nt = kit._principled("LIB_trace_soft")
        pr.inputs["Base Color"].default_value = (0.03, 0.2, 0.08, 1)
        pr.inputs["Roughness"].default_value = 0.3
        kit._MATS["trace_soft"] = m
    for o in part.coll.all_objects:
        if o.type == "MESH" and "_pcb_trace_" in o.name:
            o.data.materials.clear()
            o.data.materials.append(m)
        if o.type == "MESH" and "_pcb_laminate_" in o.name:
            # a glossier mask: real boards shine
            for s in o.material_slots:
                if s.material and "Principled BSDF" in s.material.node_tree.nodes:
                    s.material.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.22


def resistor(p, B, name, u, v, angle=0.0, code=(1, 0, 3), length=6.3, ref=None):
    """A 1/4 W axial resistor lying on the board, its legs bent down into the board, four colour bands (the last gold)."""
    a = math.radians(angle)
    d = Vector((math.cos(a), math.sin(a), 0))
    c = Vector(B(u, v, 1.4))
    p.cyl(f"{name}_body", c - d * length / 2, d, 1.2, length, mat("label_beige"), segments=20, chamfer=0.35)
    for k, digit in enumerate(code):
        p.cyl(f"{name}_band{k}", c - d * (length / 2 - 1.2 - k * 1.0), d, 1.24, 0.5, _band_mat(digit), segments=20)
    p.cyl(f"{name}_tol", c + d * (length / 2 - 1.3), d, 1.24, 0.5, mat("brass"), segments=20)
    for s in (-1, 1):
        end = c + d * s * (length / 2 + 2.2)
        p.cyl(f"{name}_lead{s}", c + d * s * length / 2, d * s, 0.3, 2.2, mat("tin"), segments=8)
        p.cyl(f"{name}_leg{s}", end, (0, 0, -1), 0.3, 1.4, mat("tin"), segments=8)
        p.cyl(f"{name}_fillet{s}", end - Vector((0, 0, 1.4)), "w", 0.9, 0.35, mat("solder"), segments=12, r2=0.35)
    if ref:
        p.text(f"{name}_ref", ref, B(u, v - 3.0, 0.02), 1.1, mat("ink_white"), extrude=0.01, font=kit.font("bold"))


def diode(p, B, name, u, v, angle=0.0, ref=None):
    """A 1N4007: black body, the silver cathode band, legs into the board."""
    a = math.radians(angle)
    d = Vector((math.cos(a), math.sin(a), 0))
    c = Vector(B(u, v, 1.4))
    p.cyl(f"{name}_body", c - d * 2.6, d, 1.35, 5.2, mat("abs_black"), segments=20, chamfer=0.3)
    p.cyl(f"{name}_band", c + d * 1.6, d, 1.38, 0.7, mat("label_silver"), segments=20)
    for s in (-1, 1):
        p.cyl(f"{name}_lead{s}", c + d * s * 2.6, d * s, 0.4, 2.4, mat("tin"), segments=8)
        end = c + d * s * 5.0
        p.cyl(f"{name}_leg{s}", end, (0, 0, -1), 0.4, 1.4, mat("tin"), segments=8)
        p.cyl(f"{name}_fillet{s}", end - Vector((0, 0, 1.4)), "w", 1.0, 0.35, mat("solder"), segments=12, r2=0.4)
    if ref:
        p.text(f"{name}_ref", ref, B(u, v - 3.0, 0.02), 1.1, mat("ink_white"), extrude=0.01, font=kit.font("bold"))


def to92(p, B, name, u, v, ref=None, part="2N3904"):
    """A TO-92 transistor: the half-round black body standing on three legs."""
    c = Vector(B(u, v, 3.0))
    p.cyl(f"{name}_body", c, "w", 2.3, 4.6, mat("abs_black"), segments=24)
    p.box(f"{name}_flat", *B(u - 2.4, v - 2.4, 3.0), 4.8, 1.2, 4.6, mat("abs_black"))
    for k in (-1, 0, 1):
        p.box(f"{name}_leg{k}", *B(u + k * 1.27 - 0.2, v - 0.2, 0.0), 0.4, 0.4, 3.0, mat("tin"))
    p.text(f"{name}_mark", part, B(u, v - 1.1, 7.62), 0.6, mat("ink_white"), extrude=0.01, font=kit.font("narrow"))
    if ref:
        p.text(f"{name}_ref", ref, B(u, v - 4.2, 0.02), 1.1, mat("ink_white"), extrude=0.01, font=kit.font("bold"))


def film_cap(p, B, name, u, v, w=7.5, d=4.5, h=9.5, ref=None, marking="104J 250V"):
    """A boxed polyester film capacitor (the blue / red box)."""
    p.box(f"{name}_body", *B(u - w / 2, v - d / 2, 0.4), w, d, h, mat("din_blue"), round=0.5)
    p.text(f"{name}_mark", marking, B(u, v, h + 0.42), 0.8, mat("ink_white"), extrude=0.01, font=kit.font("narrow"))
    if ref:
        p.text(f"{name}_ref", ref, B(u, v - d / 2 - 1.8, 0.02), 1.1, mat("ink_white"), extrude=0.01, font=kit.font("bold"))


def test_point(p, B, name, u, v, label=None):
    """A test point: a tinned ring pad with its silk label, where a meter probe lands."""
    p.cyl(f"{name}_pad", B(u, v, 0.0), "w", 1.4, 0.12, mat("solder"), segments=20)
    p.cyl(f"{name}_hole", B(u, v, 0.1), "w", 0.6, 0.05, mat("hole"), segments=12)
    if label:
        p.text(f"{name}_lbl", label, B(u, v + 2.6, 0.02), 1.0, mat("ink_white"), extrude=0.01, font=kit.font("bold"))


def fillet(p, B, name, u, v, r=1.6):
    """A solder fillet round a pin or spade foot where it goes through the board."""
    p.cyl(name, B(u, v, 0.0), "w", r, 0.45, mat("solder"), segments=16, r2=r * 0.45)


def outline(p, B, name, u, v, du, dv, t=0.25):
    """A silk-screen outline round a part's footprint."""
    ink = mat("ink_white")
    for k, (a, b, c, d) in enumerate(((u, v, du, t), (u, v + dv - t, du, t), (u, v, t, dv), (u + du - t, v, t, dv))):
        p.box(f"{name}_{k}", *B(a, b, 0.0), c, d, 0.03, ink)


def scatter_smd(p, B, name, u, v, du, dv, count=10, seed=3):
    """0805 chip resistors and capacitors in tidy rows, tinned ends, the odd one rotated."""
    r = random.Random(seed)
    cols = max(1, int(math.sqrt(count * du / max(dv, 1))))
    for k in range(count):
        cu = u + (k % cols + 0.5) * du / cols + r.uniform(-0.3, 0.3)
        cv = v + (k // cols + 0.5) * dv / max(1, math.ceil(count / cols))
        horiz = r.random() < 0.75
        L, Wd = 2.0, 1.25
        body = mat("abs_black") if r.random() < 0.6 else mat("label_beige")
        if horiz:
            p.box(f"{name}_{k}", *B(cu - L / 2 + 0.35, cv - Wd / 2, 0.0), L - 0.7, Wd, 0.5, body)
            for s in (-1, 1):
                p.box(f"{name}_{k}_e{s}", *B(cu + s * (L / 2 - 0.2) - 0.2, cv - Wd / 2, 0.0), 0.4, Wd, 0.52, mat("solder"))
        else:
            p.box(f"{name}_{k}", *B(cu - Wd / 2, cv - L / 2 + 0.35, 0.0), Wd, L - 0.7, 0.5, body)
            for s in (-1, 1):
                p.box(f"{name}_{k}_e{s}", *B(cu - Wd / 2, cv + s * (L / 2 - 0.2) - 0.2, 0.0), Wd, 0.4, 0.52, mat("solder"))
