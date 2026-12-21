"""
HVAC Lab rooftop: the Gold 40-ton rooftop (voyager-rtu _assembled, read-only) set on the rooftop lessons' roof (sky, sun,
parapet and neighbours from video/tools/rooftop_env.py), with what the lab needs marked on the real parts: the disconnect's
line and load lugs, the phase monitor, the control transformer and its breaker, the three compressor contactors (line,
load, coil), the controller's shutdown input and 24 V, the adapter board's compressor outputs, each high pressure switch,
the compressor terminal boxes, condenser fans 1 and 2, the drive's output and the fan motor's leads, the air sensors, the
condensate switch, the economizer actuator's terminals, and the manometer and gauge ports. The asset's own CP_ empties
are renamed ASSET_CP_; every lab test point is a CP_ empty.
Run:  blender -b voyager_rtu_assembled.blend --python build_rt.py -- <out.blend>
"""
import bpy, sys, math, os
from mathutils import Vector

out = sys.argv[-1]
TOOLS = r"C:\Users\User\Desktop\Blender-Chiller\gold_assets\production\projects\voyager-rtu\video\tools"
sys.path.insert(0, TOOLS)

for o in list(bpy.data.objects):
    if o.name.startswith("CP_"): o.name = "ASSET_" + o.name

col = bpy.data.collections.new("LAB_ADDED"); bpy.context.scene.collection.children.link(col)

def mat(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    return m

def link(o, m=None):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)
    if m: o.data.materials.clear(); o.data.materials.append(m)
    return o

def box(name, size, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return link(o, m)

def cyl(name, r, depth, loc, axis, m):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=20, location=loc)
    o = bpy.context.object; o.name = name
    o.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler()
    return link(o, m)

def text(name, body, loc, size, m, rot):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = 0.0002
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; col.objects.link(o); cu.materials.append(m)
    return o

def mark(name, p):
    e = bpy.data.objects.new(f"CP_{name}", None); e.location = Vector(p); col.objects.link(e)

def bounds(name):
    o = bpy.data.objects.get(name)
    if not o: return None
    w = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector([min(p[i] for p in w) for i in range(3)]); mx = Vector([max(p[i] for p in w) for i in range(3)])
    return (mn + mx) / 2, mn, mx

INK = mat("LAB_ink", (0.93, 0.93, 0.9), 0, 0.5)
DARK = mat("LAB_ink_dark", (0.04, 0.04, 0.04), 0, 0.5)
BLOCK = mat("LAB_term_block", (0.06, 0.06, 0.065), 0, 0.5)
TAB = mat("LAB_spade", (0.8, 0.78, 0.7), 1, 0.25)
BRASS = mat("LAB_brass", (0.72, 0.52, 0.2), 1, 0.3)
TUBE = mat("LAB_tube", (0.9, 0.9, 0.88), 0, 0.5)
FACE = (math.radians(90), 0, 0)          # text standing up, read from the service side (-y)
BACK = (math.radians(90), 0, math.pi)    # read from the back (+y)

def lug(node, p, label=None, size=0.006, back=False):
    """A terminal facing the service side (or the back), its node marked in front of it."""
    n = Vector((0, 1 if back else -1, 0))
    box(f"LAB_tab_{node}", (size, 0.003, size), p + n * 0.002, TAB)
    mark(node, p + n * 0.006)
    if label: text(f"LAB_lbl_{node}", label, p + n * 0.0045 + Vector((0, 0, size * 1.5)), size * 0.95, INK, BACK if back else FACE)

def strip(prefix, nodes_labels, start, step, z, y, size=0.006, plate=True, back=False):
    """A row of terminals on a dark strip."""
    xs = [start + i * step for i in range(len(nodes_labels))]
    if plate:
        box(f"LAB_strip_{prefix}", (abs(step) * len(nodes_labels) + 0.01, 0.004, size * 3.2), Vector(((xs[0] + xs[-1]) / 2, y + (0.003 if not back else -0.003), z + size * 0.4)), BLOCK)
    for x, (node, lbl) in zip(xs, nodes_labels):
        lug(node, Vector((x, y, z)), lbl, size, back)

# ------------------------------------------------------------------ the control panel (faces the service side, -y)
FRONT_Y = 0.26
d = bounds("rtu_panel.disc")
if d:
    c, mn, mx = d
    for k, x in enumerate((mn.x + 0.03, c.x, mx.x - 0.03)):
        lug(f"DL{k+1}", Vector((x, FRONT_Y - 0.01, mx.z - 0.015)), f"L{k+1}", 0.007)
        lug(f"DT{k+1}", Vector((x, FRONT_Y - 0.01, mn.z + 0.015)), f"T{k+1}", 0.007)
    mark("lookDisconnect", Vector((c.x, FRONT_Y - 0.03, c.z)))
g = bounds("rtu_panel.gnd")
if g: lug("GND", Vector((g[0].x, FRONT_Y + 0.08, g[0].z)), "GND", 0.006)
pm = bounds("rtu_panel.phm")
if pm: mark("phm", Vector((pm[0].x, pm[1].y - 0.004, pm[0].z)))
t1 = bounds("rtu_panel.tns1")
if t1:
    c, mn, mx = t1
    # on the edges of the transformer's body (its bounds include the bracket): far enough apart for a thumb
    body, mid = 0.026, c.x - 0.008
    lug("XP1", Vector((mid - body, mn.y - 0.002, mx.z - 0.01)), "H1", 0.006)
    lug("XP2", Vector((mid + body, mn.y - 0.002, mx.z - 0.01)), "H4", 0.006)
    lug("XR", Vector((mid - body, mn.y - 0.002, mn.z + 0.014)), "X1", 0.006)
    lug("XC", Vector((mid + body, mn.y - 0.002, mn.z + 0.014)), "X2", 0.006)
    # the breaker on its left side: a black button, and its load side below it
    cyl("LAB_xfmr_breaker", 0.008, 0.012, Vector((mn.x - 0.006, mn.y - 0.004, c.z + 0.02)), (0, -1, 0), DARK)
    lug("XB", Vector((mn.x - 0.006, mn.y - 0.002, c.z - 0.025)), "CB", 0.006)
    mark("xfmrBreaker", Vector((mn.x - 0.006, mn.y - 0.012, c.z + 0.02)))
for k in (1, 2, 3):
    b = bounds(f"rtu_panel.cc{k}")
    if not b: continue
    c, mn, mx = b
    for leg, dx in ((1, -0.032), (2, 0.0), (3, 0.032)):
        lug(f"C{k}L{leg}", Vector((c.x + dx, mn.y - 0.002, mx.z - 0.01)), f"L{leg}" if k == 1 else None, 0.0045)
        lug(f"C{k}T{leg}", Vector((c.x + dx, mn.y - 0.002, mn.z + 0.01)), f"T{leg}" if k == 3 else None, 0.0045)
    lug(f"HP{k}", Vector((mn.x - 0.004, mn.y - 0.002, c.z)), "A1", 0.0042)
    mark(f"lookContactor{k}", Vector((c.x, mn.y - 0.012, c.z)))
ctl = bounds("rtu_panel.controls.controller")
if ctl:
    c, mn, mx = ctl
    strip("J18", [("XB2", "24V"), ("XC2", "COM"), ("ES1", "ES1"), ("ES2", "ES2"), ("CS1", "CO1"), ("CS2", "CO2")], mn.x + 0.02, 0.026, mn.z + 0.016, mn.y - 0.002, 0.0045)
lcd = bounds("controller_lcd")
if lcd: mark("display", Vector((lcd[0].x, lcd[1].y - 0.003, lcd[0].z)))
ad = bounds("rtu_panel.controls.adapter")
if ad:
    c, mn, mx = ad
    strip("J5", [("OUT1", "C1"), ("OUT2", "C2"), ("OUT3", "C3")], c.x - 0.03, 0.03, mn.z + 0.014, mn.y - 0.002, 0.0045)
kp = bounds("rtu_panel.controls.vfd_keypad")
if kp: mark("drive", Vector((kp[0].x, kp[1].y - 0.003, kp[0].z)))
# the sensors' leads land on the controller's analog inputs (shown as a small strip on the backpan, left of the controller)
if ctl:
    c, mn, mx = ctl
    strip("AI", [("OA1", "OAT"), ("OA2", ""), ("DA1", "DAT"), ("DA2", "")], mn.x - 0.11, 0.022, mx.z - 0.02, mn.y + 0.012, 0.0042)
    mark("static", Vector((mn.x - 0.06, mn.y, mn.z + 0.03)))
    mark("history", Vector((c.x + 0.03, mn.y - 0.003, c.z + 0.02)))
    mark("leakSensor", Vector((c.x - 0.03, mn.y - 0.003, c.z + 0.02)))
    mark("mainL1", Vector((0, 0, 0)))  # replaced below (clamp on the L1 feed under the disconnect)
if d:
    bpy.data.objects["CP_mainL1"].location = Vector((d[1].x + 0.03, FRONT_Y - 0.012, d[1].z - 0.04))

# ------------------------------------------------------------------ the compressors (service side)
for k in (1, 2, 3):
    p = bpy.data.objects.get(f"ASSET_CP_cpr{k}_power")
    if not p: continue
    base = p.location.copy()
    box(f"LAB_tbox_{k}", (0.09, 0.006, 0.035), base + Vector((0, -0.006, 0)), BLOCK)
    for leg, dx in ((1, -0.028), (2, 0.0), (3, 0.028)):
        lug(f"K{k}T{leg}", base + Vector((dx, -0.01, 0.004)), f"T{leg}", 0.0055)
        mark(f"clamp{k}{leg}", base + Vector((dx, -0.03, -0.05)))
    mark(f"compShell{k}", base + Vector((0, -0.05, 0.18)))
    h = bpy.data.objects.get(f"ASSET_CP_hpc{k}")
    if h:
        lug(f"OUT{k}b", h.location + Vector((-0.012, -0.04, 0)), "HPC", 0.004)
        lug(f"HP{k}b", h.location + Vector((0.012, -0.04, 0)), None, 0.004)
if bpy.data.objects.get("ASSET_CP_cpr3_power"):
    b3 = bpy.data.objects["ASSET_CP_cpr3_power"].location
    mark("lookComp3Box", b3 + Vector((0, -0.04, 0.05)))
# gauge ports on the suction and discharge lines, and line thermometer spots
lp = bpy.data.objects.get("ASSET_CP_lpc")
if lp:
    cyl("LAB_port_suction", 0.006, 0.03, lp.location + Vector((0.12, -0.3, 0.0)), (0, -1, 0), BRASS)
    mark("portSuction", lp.location + Vector((0.12, -0.32, 0.0)))
    cyl("LAB_port_discharge", 0.006, 0.03, lp.location + Vector((0.4, -0.3, 0.25)), (0, -1, 0), BRASS)
    mark("portDischarge", lp.location + Vector((0.4, -0.32, 0.25)))
    mark("suctionLine", lp.location + Vector((-0.12, -0.3, 0.0)))
dr = bounds("rtu_comp.piping.filter_drier")
if dr:
    c, mn, mx = dr
    mark("liquidLine", Vector((mx.x + 0.03, mn.y - 0.01, c.z)))
    mark("drierOut", Vector((mn.x - 0.03, mn.y - 0.01, c.z)))
    mark("lookDrier", Vector((c.x, mn.y - 0.01, c.z)))

# ------------------------------------------------------------------ condenser fans (on the roof of the unit)
for f in (1, 2):
    p = bpy.data.objects.get(f"ASSET_CP_fan{f}_power")
    if not p: continue
    for leg, dx in ((1, -0.03), (2, 0.0), (3, 0.03)):
        mark(f"F{f}T{leg}", p.location + Vector((dx, 0, 0.05)))
    mark(f"clampFan{f}", p.location + Vector((0.0, 0.06, 0.05)))
fan1 = bounds("rtu_cond.fan_motors.fan1")
if fan1: mark("lookFan1", Vector((fan1[0].x, fan1[0].y, fan1[2].z + 0.03)))
fd = bounds("rtu.condenser.fan_deck")
if fd: mark("lookCondCoil", Vector((fd[2].x, fd[0].y, fd[1].z - 0.35)))

# ------------------------------------------------------------------ supply fan, motor, belt (service side)
sp = bpy.data.objects.get("ASSET_CP_supply_fan_power")
if sp:
    box("LAB_motor_box", (0.07, 0.006, 0.04), sp.location + Vector((0, -0.25, 0.02)), BLOCK)
    for ph, dx in (("U", -0.022), ("V", 0.0), ("W", 0.022)):
        lug(f"M{ph}", sp.location + Vector((dx, -0.255, 0.024)), {"U": "T1", "V": "T2", "W": "T3"}[ph], 0.005)
    mark("clampMotor", sp.location + Vector((0, -0.26, -0.03)))
drv = bounds("rtu_air.supply_fan.drive")
if drv: mark("lookBelt", Vector((drv[0].x, drv[1].y - 0.01, drv[0].z)))
so = bpy.data.objects.get("ASSET_CP_supply_air_outlet")
if so:
    cyl("LAB_static_tap_duct", 0.005, 0.03, so.location + Vector((0, -0.45, -0.1)), (0, -1, 0), TUBE)
    mark("portDuct", so.location + Vector((0, -0.47, -0.1)))
    mark("lookStaticTube", so.location + Vector((0.08, -0.45, -0.05)))
    mark("lookFireDamper", so.location + Vector((0.25, -0.45, -0.35)))

# ------------------------------------------------------------------ filters, coil, drain pan, leak sensor (service side)
fr = bounds("rtu_air.filters.rack")
if fr:
    c, mn, mx = fr
    cyl("LAB_tap_filter_in", 0.004, 0.025, Vector((mn.x - 0.05, mn.y - 0.01, c.z)), (0, -1, 0), TUBE)
    cyl("LAB_tap_filter_out", 0.004, 0.025, Vector((mx.x + 0.05, mn.y - 0.01, c.z)), (0, -1, 0), TUBE)
    mark("portFilters", Vector((c.x, mn.y - 0.02, c.z)))
    mark("lookFilters", Vector((c.x, mn.y - 0.02, c.z + 0.3)))
    mark("mixedAir", Vector((mn.x - 0.12, mn.y - 0.02, c.z - 0.25)))
co = bounds("rtu_air.evaporator.frostat")
if co:
    c, mn, mx = co
    mark("portCoil", Vector((mn.x + 0.1, mn.y - 0.02, c.z - 0.2)))
    mark("lookEvapCoil", Vector((mn.x + 0.06, mn.y - 0.02, c.z + 0.08)))
    mark("lookCoilHeaders", Vector((mn.x + 0.35, mn.y - 0.02, c.z + 0.2)))
ov = bounds("rtu_air.drain_pan.overflow_switch")
if ov: mark("lookDrainTrap", Vector((ov[0].x + 0.06, ov[1].y - 0.05, ov[0].z + 0.16)))
ls = bpy.data.objects.get("ASSET_CP_leak_sensor_lead")
if ls: mark("leakSensorHead", ls.location + Vector((0, -0.03, 0.14)))

# ------------------------------------------------------------------ the hood end: outdoor sensor, dampers, actuator
oas = bounds("rtu_econ.oas.sensor")
if oas: mark("outdoorAir", Vector((oas[0].x + 0.04, oas[1].y - 0.02, oas[0].z)))
eca = bounds("rtu_econ.actuator.eca")
if eca:
    c, mn, mx = eca
    strip("ECA", [("A24", "24V"), ("ACOM", "COM"), ("AY", "Y"), ("AU", "U")], c.x - 0.045, 0.03, mx.z - 0.1, mn.y - 0.004, 0.006)
    mark("lookActuator", Vector((c.x, mn.y - 0.01, c.z)))
    mark("lookHarness", Vector((c.x, mn.y - 0.01, mn.z + 0.08)))
oa = bounds("rtu_econ.oa_damper.assembly")
if oa: mark("lookOutdoorDamper", Vector((oa[2].x + 0.05, oa[0].y, oa[0].z)))

# ------------------------------------------------------------------ the drive (its door is on the back, +y)
vo = bpy.data.objects.get("ASSET_CP_vfd_output")
if vo:
    box("LAB_vfd_out_block", (0.14, 0.006, 0.05), vo.location + Vector((0, 0.11, 0.07)), BLOCK)
    for ph, dx in (("U", 0.045), ("V", 0.0), ("W", -0.045)):
        lug(f"V{ph}", vo.location + Vector((dx, 0.115, 0.072)), ph, 0.011, back=True)
vi = bpy.data.objects.get("ASSET_CP_vfd_power_in")
if vi: mark("clampDriveIn", vi.location + Vector((0, 0.13, 0.0)))
dts = bpy.data.objects.get("ASSET_CP_dts")
if dts: mark("dischargeAir", dts.location + Vector((0, 0.03, 0)))


# ------------------------------------------------------------------ the roof, the sky, the sun (the lessons' "day" look)
import rooftop_env
sc = bpy.context.scene
w = bpy.data.worlds.new("LAB_RT_WORLD"); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes["Background"]; sky = nt.nodes.new("ShaderNodeTexSky")
AZ, EL = -28, 44
a_ = math.radians(AZ)
for k, v in (("sky_type", "MULTIPLE_SCATTERING"), ("sun_disc", False), ("sun_elevation", math.radians(EL)), ("sun_rotation", math.atan2(-math.cos(a_), math.sin(a_))),
             ("altitude", 1500.0), ("air_density", 1.0), ("aerosol_density", 1.5)):
    try: setattr(sky, k, v)
    except Exception as e: print("[sky]", k, e)
nt.links.new(sky.outputs["Color"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 0.07
sd = bpy.data.lights.new("LAB_SUN", "SUN"); sd.energy = 6.5; sd.angle = math.radians(1.2); sd.color = (1.0, 0.96, 0.9)
so = bpy.data.objects.new("LAB_SUN", sd); sc.collection.objects.link(so)
src = Vector((math.sin(a_) * math.cos(math.radians(EL)), -math.cos(a_) * math.cos(math.radians(EL)), math.sin(math.radians(EL))))
so.rotation_euler = (-src).to_track_quat("-Z", "Y").to_euler()
rooftop_env.build("day")
# the cabinet paint the lessons settled on (a mid grey, not white)
pm = bpy.data.materials.get("MAT_rtu_paint")
if pm and pm.use_nodes:
    b = pm.node_tree.nodes.get("Principled BSDF")
    if b: b.inputs["Base Color"].default_value = (0.2, 0.208, 0.214, 1)
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out, len([o for o in bpy.data.objects if o.name.startswith("CP_")]), "points")
