"""
Writes shared/lib/hvac-lab/gp/points.ts from the renders' projection data (gp/data/points-outdoor.json and
world-outdoor.json, written by shoot_gp.py): every CP_ point becomes a lab point with its picture position and its 3D
position, plus the few spots placed by hand (clamps on wires, the breaker in the house).
  python scripts/hvac-lab-3d/gp/make_points.py
"""
import json
D = "shared/lib/hvac-lab/gp/data"
pts = json.load(open(f"{D}/points-outdoor.json"))
world = json.load(open(f"{D}/world-outdoor.json"))["points"]

VIEWS = [
    ("unit", "Outside", "Unit", "The gas pack on its pad beside the house, ducts into the wall, the disconnect on the wall"),
    ("disconnect", "Disconnect", "Disc", "The fused disconnect open: line lugs, the pull-out with two fuses, load lugs"),
    ("controls", "Control box", "Box", "The control box with its door off: contactor, transformer, ignition board and dual run capacitor"),
    ("board", "Ignition board", "Board", "The ignition control: the thermostat strip, the 3 A fuse, the red and amber lights"),
    ("burners", "Burners and gas valve", "Gas", "The heating section, door off: the gas valve and its pressure taps, the burners, the spark igniter and flame sensor, the rollout switch"),
    ("inducer", "Inducer", "Draft", "The inducer, the pressure switch and its hose, and the primary limit"),
    ("compressor", "Compressor", "Comp", "The compressor section, door off: the compressor's terminals, the gauge ports and the pressure switches"),
    ("fan", "Condenser fan", "Fan", "The condenser fan from above, guard off"),
    ("blower", "Blower", "Blower", "The blower section from the back, panel off: the blower, the indoor coil and the filter rack"),
    ("tstat", "Thermostat", "T-stat", "The thermostat's sub-base on the hallway wall, cover off"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {
    "DL1": T("DL1", "Disconnect, line", "L1"), "DL2": T("DL2", "Disconnect, line", "L2"),
    "DT1": T("DT1", "Disconnect, load", "L1"), "DT2": T("DT2", "Disconnect, load", "L2"),
    "CL1": T("CL1", "Contactor, line", "L1"), "CL2": T("CL2", "Contactor, line", "L2"), "CT1": T("CT1", "Contactor, load", "T1"), "CT2": T("CT2", "Contactor, load", "T2"),
    "CC1": T("CC1", "Contactor coil", "Y side"), "CC2": T("CC2", "Contactor coil", "C side"),
    "CAPH": T("CAPH", "Capacitor", "HERM"), "CAPF": T("CAPF", "Capacitor", "FAN"), "CAPC": T("CAPC", "Capacitor", "C"),
    "XP1": T("XP1", "Transformer", "Primary L1"), "XP2": T("XP2", "Transformer", "Primary L2"), "XR": T("XR", "Transformer", "24 V R"), "XC": T("XC", "Transformer", "24 V C"),
    "BR": T("BR", "Board strip", "R"), "BC": T("BC", "Board strip", "C"), "BY": T("BY", "Board strip", "Y"), "BW": T("BW", "Board strip", "W"), "BG": T("BG", "Board strip", "G"),
    "FU1": T("FU1", "Board fuse", "In"), "FU2": T("FU2", "Board fuse", "Out"),
    "BIND": T("IND1", "Board", "Inducer out"), "BBLW": T("BLW1", "Board", "Blower out"), "BGV": T("GVM", "Board", "Gas valve out"),
    "GVM": T("GVM", "Gas valve", "M"), "GVH": T("GVH", "Gas valve", "HI"), "GVC": T("GVC", "Gas valve", "C"),
    "RO1": T("RO1", "Rollout switch", "1"), "RO2": T("RO2", "Rollout switch", "2"), "LM1": T("LM1", "Limit", "1"), "LM2": T("LM2", "Limit", "2"),
    "PS1": T("PS1", "Pressure switch", "1"), "PS2": T("PS2", "Pressure switch", "2"),
    "IND1": T("IND1", "Inducer", "Lead 1"), "IND2": T("IND2", "Inducer", "Lead 2"),
    "COMPC": T("COMPC", "Compressor", "C"), "COMPR": T("COMPR", "Compressor", "R"), "COMPS": T("COMPS", "Compressor", "S"),
    "HP1": T("HP1", "High pressure switch", "1"), "HP2": T("HP2", "High pressure switch", "2"), "LP1": T("LP1", "Loss of charge switch", "1"), "LP2": T("LP2", "Loss of charge switch", "2"),
    "FANC": T("FANC", "Fan motor", "Common"), "FANR": T("FANR", "Fan motor", "Run"), "BLW1": T("BLW1", "Blower motor", "Line"), "BLW2": T("BLW2", "Blower motor", "Return"),
    "STR": T("STR", "Thermostat", "R"), "STC": T("STC", "Thermostat", "C"), "STY": T("STY", "Thermostat", "Y"), "STW": T("STW", "Thermostat", "W"), "STG": T("STG", "Thermostat", "G"),
    "tap_inlet": {"kind": "port", "port": "inlet", "group": "Manometer", "label": "Gas valve inlet tap"},
    "tap_manifold": {"kind": "port", "port": "manifold", "group": "Manometer", "label": "Gas valve outlet tap"},
    "tap_draft": {"kind": "port", "port": "draft", "group": "Manometer", "label": "Pressure switch tube (teed)"},
    "port_suction": {"kind": "port", "port": "suction", "group": "Gauges", "label": "Suction port"},
    "port_liquid": {"kind": "port", "port": "liquid", "group": "Gauges", "label": "Liquid port"},
    "sensor": {"kind": "probe", "probe": "flameSensor", "group": "Microamps", "label": "Flame sensor lead"},
    "suctionLine": {"kind": "probe", "probe": "suctionLine", "group": "Pipe clamp", "label": "Suction line"},
    "liquidLine": {"kind": "probe", "probe": "liquidLine", "group": "Pipe clamp", "label": "Liquid line"},
    "outdoorAir": {"kind": "probe", "probe": "outdoorAir", "group": "Thermometer", "label": "Outdoor air"},
    "led_red": {"kind": "readout", "item": "red", "group": "Codes", "label": "Red diagnostic light"},
    "led_amber": {"kind": "readout", "item": "amber", "group": "Codes", "label": "Amber flame light"},
    "lookFlue": {"kind": "look", "item": "flueHood", "group": "Look", "label": "Flue hood"},
    "lookOutdoorCoil": {"kind": "look", "item": "outdoorCoil", "group": "Look", "label": "Outdoor coil"},
    "lookGasCock": {"kind": "look", "item": "gasCock", "group": "Look", "label": "Gas cock"},
    "lookDuct": {"kind": "look", "item": "ductCurb", "group": "Look", "label": "Supply duct"},
    "lookFuses": {"kind": "look", "item": "disconnect", "group": "Look", "label": "Disconnect pull-out"},
    "lookContacts": {"kind": "look", "item": "contacts", "group": "Look", "label": "Contactor contacts"},
    "lookElectrode": {"kind": "look", "item": "electrode", "group": "Look", "label": "Spark electrode"},
    "lookHose": {"kind": "look", "item": "psHose", "group": "Look", "label": "Pressure switch hose"},
    "lookFilter": {"kind": "look", "item": "filter", "group": "Look", "label": "Filter"},
}
# Placed by hand on the pictures.
HAND = [
    ("clampComp", "compressor", 0.28, 0.2, {"kind": "clamp", "wire": "compC", "group": "Amps", "label": "Compressor C wire"}),
    ("clampFan", "fan", 0.44, 0.6, {"kind": "clamp", "wire": "fanC", "group": "Amps", "label": "Fan wire"}),
    ("clampInducer", "inducer", 0.36, 0.72, {"kind": "clamp", "wire": "inducer", "group": "Amps", "label": "Inducer wire"}),
    ("clampBlower", "blower", 0.38, 0.62, {"kind": "clamp", "wire": "blower", "group": "Amps", "label": "Blower wire"}),
    ("probeSupply", "blower", 0.2, 0.25, {"kind": "probe", "probe": "supplyAir", "group": "Thermometer", "label": "Supply air"}),
    ("probeReturn", "blower", 0.86, 0.3, {"kind": "probe", "probe": "returnAir", "group": "Thermometer", "label": "Return air"}),
    ("lookBreaker", "disconnect", 0.5, 0.06, {"kind": "look", "item": "breaker", "group": "Look", "label": "Breaker in the house"}),
    ("lookStatCable", "controls", 0.82, 0.72, {"kind": "look", "item": "statCable", "group": "Look", "label": "Thermostat cable entry"}),
    ("lookRod", "burners", 0.2, 0.5, {"kind": "look", "item": "sensorRod", "group": "Look", "label": "Flame sensor rod"}),
]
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
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/gp/{v}" }},' for v, l, s, a in VIEWS)
src = f'''/**
 * Where everything on the gas pack is, on each picture (fractions, y down) and in its 3D scene (metres, z up).
 * Generated by scripts/hvac-lab-3d/gp/make_points.py from the renders' projection data (gp/data, shoot_gp.py); a few
 * spots are placed by hand there (clamps on wires, the registers, the breaker, the cable entry, the sensor rod).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const GP_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const GP_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];
'''
open("shared/lib/hvac-lab/gp/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
