"""
Writes shared/lib/hvac-lab/rt/points.ts from the renders' projection data (rt/data/points-outdoor.json and
world-outdoor.json, written by shoot_rt.py): every CP_ point becomes a lab point with its picture position and its 3D
position, plus the few spots placed by hand (clamps on wires, the breaker in the house).
  python scripts/hvac-lab-3d/rt/make_points.py
"""
import json
D = "shared/lib/hvac-lab/rt/data"
pts = json.load(open(f"{D}/points-outdoor.json"))
world = json.load(open(f"{D}/world-outdoor.json"))["points"]

VIEWS = [
    ("roof", "Rooftop unit", "Roof", "The 40-ton rooftop unit on the library roof, service side"),
    ("power", "Control panel: power", "Power", "The control panel's power side: the disconnect, the phase monitor, the control transformer and the compressor contactors"),
    ("controls", "Control panel: controller", "Controller", "The controller and its display, the adapter board's compressor outputs, the drive's keypad and the sensor inputs"),
    ("compressors", "Compressors", "Compressors", "The three scroll compressors with their terminal boxes, the high pressure switches, the gauge ports and the filter drier"),
    ("condenser", "Condenser fans", "Condenser", "The four condenser fans from above, with fan 1 and fan 2's leads"),
    ("fan", "Supply fan", "Supply fan", "The supply fan, its motor and belt, and the duct static port"),
    ("filters", "Filters and coil", "Filters", "The filters and the evaporator coil with their pressure taps, the drain pan and the leak sensor"),
    ("economizer", "Economizer", "Economizer", "The economizer: the outdoor air damper, its actuator and the outdoor air sensor"),
    ("drive", "Drive", "Drive", "The supply fan's drive, its bypass contactors and its output terminals, from the back of the unit"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {}
for k in (1, 2, 3):
    MAP[f"DL{k}"] = T(f"DL{k}", "Disconnect", f"Line L{k}")
    MAP[f"DT{k}"] = T(f"DT{k}", "Disconnect", f"Load T{k}")
MAP.update({
    "GND": T("GND", "Cabinet ground", "Ground"), "XP1": T("XP1", "Control transformer", "H1 (208 V)"), "XP2": T("XP2", "Control transformer", "H4 (208 V)"),
    "XR": T("XR", "Control transformer", "X1 (24 V)"), "XC": T("XC", "Control transformer", "X2 (common)"), "XB": T("XB", "Control transformer", "Breaker, load side"),
    "XB2": T("XB", "Controller", "24 V in"), "XC2": T("XC", "Controller", "Common"), "ES1": T("ES1", "Controller", "Shutdown out"), "ES2": T("ES2", "Controller", "Shutdown return"),
    "CS1": T("CS1", "Controller", "Condensate switch out"), "CS2": T("CS2", "Controller", "Condensate switch in"),
    "OA1": T("OA1", "Sensor inputs", "Outdoor air"), "OA2": T("OA2", "Sensor inputs", "Outdoor air (return)"), "DA1": T("DA1", "Sensor inputs", "Discharge air"), "DA2": T("DA2", "Sensor inputs", "Discharge air (return)"),
    "MU": T("MU", "Supply fan motor", "T1"), "MV": T("MV", "Supply fan motor", "T2"), "MW": T("MW", "Supply fan motor", "T3"),
    "VU": T("VU", "Drive output", "U"), "VV": T("VV", "Drive output", "V"), "VW": T("VW", "Drive output", "W"),
    "A24": T("A24", "Economizer actuator", "24 V"), "ACOM": T("ACOM", "Economizer actuator", "Common"), "AY": T("AY", "Economizer actuator", "Y (2-10 V command)"), "AU": T("AU", "Economizer actuator", "U (2-10 V feedback)"),
})
for k in (1, 2, 3):
    for l in (1, 2, 3):
        MAP[f"C{k}L{l}"] = T(f"C{k}L{l}", f"Compressor {k} contactor", f"L{l}")
        MAP[f"C{k}T{l}"] = T(f"C{k}T{l}", f"Compressor {k} contactor", f"T{l}")
        MAP[f"K{k}T{l}"] = T(f"K{k}T{l}", f"Compressor {k} terminals", f"T{l}")
        MAP[f"clamp{k}{l}"] = {"kind": "clamp", "wire": f"c{k}T{l}", "group": "Amps", "label": f"Compressor {k}, T{l} lead"}
    MAP[f"HP{k}"] = T(f"HP{k}", f"Compressor {k} contactor", "Coil A1")
    MAP[f"OUT{k}"] = T(f"OUT{k}", "Adapter board", f"Compressor {k} output")
    MAP[f"OUT{k}b"] = T(f"OUT{k}", f"Compressor {k} high pressure switch", "From the board")
    MAP[f"HP{k}b"] = T(f"HP{k}", f"Compressor {k} high pressure switch", "To the coil")
    MAP[f"lookContactor{k}"] = {"kind": "look", "item": f"contactor{k}", "group": "Look", "label": f"Compressor {k}'s contactor"}
    MAP[f"compShell{k}"] = {"kind": "look", "item": f"comp{k}Box", "group": "Look", "label": f"Compressor {k}'s terminal box"}
for f in (1, 2):
    for l in (1, 2, 3):
        MAP[f"F{f}T{l}"] = T(f"F{f}T{l}", f"Condenser fan {f}", f"T{l}")
    MAP[f"clampFan{f}"] = {"kind": "clamp", "wire": f"fan{f}", "group": "Amps", "label": f"Condenser fan {f} lead"}
MAP.update({
    "clampMotor": {"kind": "clamp", "wire": "motor", "group": "Amps", "label": "Supply fan motor lead"},
    "clampDriveIn": {"kind": "clamp", "wire": "driveIn", "group": "Amps", "label": "Drive's line lead"},
    "mainL1": {"kind": "clamp", "wire": "mainL1", "group": "Amps", "label": "Unit's L1 feed"},
    "portSuction": {"kind": "port", "port": "suction", "group": "Gauges", "label": "Suction port"},
    "portDischarge": {"kind": "port", "port": "discharge", "group": "Gauges", "label": "Discharge port"},
    "portDuct": {"kind": "port", "port": "duct", "group": "Manometer", "label": "Supply duct static"},
    "portFilters": {"kind": "port", "port": "acrossFilters", "group": "Manometer", "label": "Across the filters"},
    "portCoil": {"kind": "port", "port": "acrossCoil", "group": "Manometer", "label": "Across the coil"},
    "suctionLine": {"kind": "probe", "probe": "suctionLine", "group": "Thermometer", "label": "Suction line"},
    "liquidLine": {"kind": "probe", "probe": "liquidLine", "group": "Thermometer", "label": "Liquid line, before the drier"},
    "drierOut": {"kind": "probe", "probe": "drierOut", "group": "Thermometer", "label": "Liquid line, after the drier"},
    "mixedAir": {"kind": "probe", "probe": "mixedAir", "group": "Thermometer", "label": "Mixed air"},
    "outdoorAir": {"kind": "probe", "probe": "outdoorAir", "group": "Thermometer", "label": "Outdoor air"},
    "dischargeAir": {"kind": "probe", "probe": "dischargeAir", "group": "Thermometer", "label": "Discharge air"},
    "display": {"kind": "readout", "item": "display", "group": "Controller", "label": "Controller display"},
    "history": {"kind": "readout", "item": "history", "group": "Controller", "label": "Alarm history"},
    "static": {"kind": "readout", "item": "static", "group": "Controller", "label": "Controller's duct static"},
    "leakSensor": {"kind": "readout", "item": "leakSensor", "group": "Controller", "label": "Leak sensor reading"},
    "drive": {"kind": "readout", "item": "drive", "group": "Drive", "label": "Drive keypad"},
    "phm": {"kind": "readout", "item": "phaseMonitor", "group": "Phase monitor", "label": "Phase monitor lights"},
    "lookFan1": {"kind": "look", "item": "fan1", "group": "Look", "label": "Condenser fan 1"},
    "lookCondCoil": {"kind": "look", "item": "condCoil", "group": "Look", "label": "Condenser coil"},
    "lookBelt": {"kind": "look", "item": "belt", "group": "Look", "label": "Supply fan belt"},
    "lookStaticTube": {"kind": "look", "item": "staticTube", "group": "Look", "label": "Static sensor tubing"},
    "lookFireDamper": {"kind": "look", "item": "fireDamper", "group": "Look", "label": "Fire damper (in the duct)"},
    "lookFilters": {"kind": "look", "item": "filters", "group": "Look", "label": "Filters"},
    "lookEvapCoil": {"kind": "look", "item": "evapCoil", "group": "Look", "label": "Evaporator coil face"},
    "lookCoilHeaders": {"kind": "look", "item": "coilHeaders", "group": "Look", "label": "Coil headers and joints"},
    "lookDrainTrap": {"kind": "look", "item": "drainTrap", "group": "Look", "label": "Drain pan and trap"},
    "lookHarness": {"kind": "look", "item": "harness", "group": "Look", "label": "Economizer harness"},
    "lookOutdoorDamper": {"kind": "look", "item": "outdoorDamper", "group": "Look", "label": "Outdoor air damper"},
})
# Placed by hand on the pictures.
HAND = []
used = set()
def ident(cp, spot):
    base = cp if spot["kind"] != "terminal" else cp.lower()
    i, out = 1, base
    while out in used: i += 1; out = f"{base}{i}"
    used.add(out)
    return out
lines = []
for view, *_ in VIEWS:
    for cp, (x, y) in pts.get(view, {}).items():
        m = MAP.get(cp)
        if not m: continue
        spot = {k: v for k, v in m.items() if k not in ("group", "label")}
        sp = ", ".join(f'{k}: "{v}"' for k, v in spot.items())
        w = world.get(cp)
        ws = f", world: [{w[0]}, {w[1]}, {w[2]}]" if w else ""
        lines.append(f'  {{ id: "{ident(cp, m)}", view: "{view}", group: "{m["group"]}", label: "{m["label"]}", x: {x}, y: {y}, spot: {{{sp}}}{ws} }},')
for pid, view, x, y, m in HAND:
    spot = {k: v for k, v in m.items() if k not in ("group", "label")}
    sp = ", ".join(f'{k}: "{v}"' for k, v in spot.items())
    used.add(pid)
    lines.append(f'  {{ id: "{pid}", view: "{view}", group: "{m["group"]}", label: "{m["label"]}", x: {x}, y: {y}, spot: {{{sp}}} }},')
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/rt/{v}" }},' for v, l, s, a in VIEWS)
src = f'''/**
 * Where everything on the rooftop unit is, on each picture (fractions, y down) and in its 3D scene (metres, z up).
 * Generated by scripts/hvac-lab-3d/rt/make_points.py from the renders' projection data (rt/data, shoot_rt.py); a few
 * spots are placed by hand there (none yet).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const RT_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const RT_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];
'''
open("shared/lib/hvac-lab/rt/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
