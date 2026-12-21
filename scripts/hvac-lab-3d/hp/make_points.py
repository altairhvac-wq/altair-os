"""
Writes shared/lib/hvac-lab/hp/points.ts from the renders' projection data (hp/data/points-*.json and world-*.json,
written by shoot_hp.py): every CP_ point becomes a lab point with its picture position and its 3D position, plus the
few spots placed by hand (clamps on wires, the outdoor air, the air handler's breakers).
  python scripts/hvac-lab-3d/hp/make_points.py
"""
import json, os
D = "shared/lib/hvac-lab/hp/data"
pts = {**json.load(open(f"{D}/points-outdoor.json")), **json.load(open(f"{D}/points-indoor.json"))}
world = {**json.load(open(f"{D}/world-outdoor.json"))["points"], **json.load(open(f"{D}/world-indoor.json"))["points"]}

VIEWS = [
    ("unit", "Outside", "Unit", "The heat pump beside the house, with the disconnect on the wall"),
    ("disconnect", "Disconnect", "Disc", "The fused disconnect open: line lugs, the pull-out with two fuses, load lugs"),
    ("box", "Controls", "Box", "The control box: defrost board, contactor and dual run capacitor"),
    ("compressor", "Compressor", "Comp", "The compressor with its terminal cover off, and the true suction port on its suction stub"),
    ("valve", "Reversing valve", "Valve", "The reversing valve with its solenoid coil, and both pressure switches"),
    ("sensor", "Coil sensor", "Sensor", "The defrost board's coil sensor, clipped on the outdoor coil's feed"),
    ("valves", "Service valves", "Valves", "The service valves, gauge ports and line set"),
    ("fan", "Fan", "Fan", "The outdoor fan and motor from above, guard off"),
    ("ah", "Air handler", "AH", "The air handler with its doors off: blower, coil and filter"),
    ("heat", "Heat kit", "Heat", "The heat kit: two strip relays, limits, fusible links and elements"),
    ("board", "Air handler board", "Board", "The air handler's control board, terminal strip, fuse and line lugs"),
    ("tstat", "Thermostat", "T-stat", "The thermostat on the wall"),
    ("subbase", "Thermostat wiring", "Wires", "The thermostat's sub-base with its cover off"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {
    "DL1": T("DL1", "Disconnect, line", "L1"), "DL2": T("DL2", "Disconnect, line", "L2"),
    "DT1": T("DT1", "Disconnect, load", "L1"), "DT2": T("DT2", "Disconnect, load", "L2"), "DCHASSIS": T("DCHASSIS", "Disconnect", "Ground"),
    "CL1": T("CL1", "Contactor, line", "L1"), "CL2": T("CL2", "Contactor, line", "L2"), "CT1": T("CT1", "Contactor, load", "T1"), "CT2": T("CT2", "Contactor, load", "T2"),
    "CC1": T("CC1", "Contactor coil", "Y side"), "CC2": T("CC2", "Contactor coil", "C side"),
    "CAPH": T("CAPH", "Capacitor", "HERM"), "CAPF": T("CAPF", "Capacitor", "FAN"), "CAPC": T("CAPC", "Capacitor", "C"),
    "OCHASSIS": T("OCHASSIS", "Control box", "Ground"),
    "OR": T("OR", "Defrost board", "R"), "OC": T("OC", "Defrost board", "C"), "OY": T("OY", "Defrost board", "Y"), "OO": T("OO", "Defrost board", "O"),
    "BW": T("BW", "Defrost board", "W2 out"), "BRV": T("BRV", "Defrost board", "RV out"), "OF1": T("OF1", "Defrost board", "L1 (fan relay)"),
    "OF2": T("OF2", "Defrost board", "FAN"), "BD1": T("BD1", "Defrost board", "DFT"), "BD2": T("BD2", "Defrost board", "DFT (sense)"),
    "compC": T("COMPC", "Compressor", "C"), "compS": T("COMPS", "Compressor", "S"), "compR": T("COMPR", "Compressor", "R"),
    "RV1": T("RV1", "Reversing valve coil", "Lead 1"), "RV2": T("RV2", "Reversing valve coil", "Lead 2"),
    "HP1": T("HP1", "High pressure switch", "1"), "HP2": T("HP2", "High pressure switch", "2"),
    "LP1": T("LP1", "Low pressure switch", "1"), "LP2": T("LP2", "Low pressure switch", "2"),
    "DS1": T("DS1", "Coil sensor", "Lead 1"), "DS2": T("DS2", "Coil sensor", "Lead 2"),
    "FANCOM": T("FANCOM", "Fan motor", "Common"), "FANRUN": T("FANRUN", "Fan motor", "Run"), "FANSTART": T("FANSTART", "Fan motor", "Start"),
    "BLW1": T("BLW1", "Blower plug", "Line"), "BLW2": T("BLW2", "Blower plug", "Return"),
    "K1O": T("K1O", "Heat relay 1", "Load"), "LM1A": T("LM1A", "Limit 1", "In"), "LM1B": T("LM1B", "Limit 1", "Out"), "EL1A": T("EL1A", "Element 1", "A"), "EL1B": T("EL1B", "Element 1", "B"),
    "K2O": T("K2O", "Heat relay 2", "Load"), "LM2A": T("LM2A", "Limit 2", "In"), "LM2B": T("LM2B", "Limit 2", "Out"), "EL2A": T("EL2A", "Element 2", "A"), "EL2B": T("EL2B", "Element 2", "B"),
    "AR": T("AR", "Air handler strip", "R"), "AC": T("AC", "Air handler strip", "C"), "AY": T("AY", "Air handler strip", "Y"), "AO": T("AO", "Air handler strip", "O"),
    "AG": T("AG", "Air handler strip", "G"), "AW": T("AW", "Air handler strip", "W2"), "XFR": T("XFR", "Transformer", "24 V out (fuse)"),
    "BRO": T("BRO", "Air handler board", "BLW"), "AL1": T("AL1", "Air handler, line", "L1"), "AL2": T("AL2", "Air handler, line", "L2"), "ACHASSIS": T("ACHASSIS", "Air handler", "Ground"),
    "STR": T("STR", "Thermostat", "R"), "STC": T("STC", "Thermostat", "C"), "STY": T("STY", "Thermostat", "Y"), "STO": T("STO", "Thermostat", "O/B"),
    "STG": T("STG", "Thermostat", "G"), "STW": T("STW", "Thermostat", "W2"),
    "vapor_gauge_port": {"kind": "port", "port": "vapor", "group": "Gauges", "label": "Vapor valve port"},
    "liquid_gauge_port": {"kind": "port", "port": "liquid", "group": "Gauges", "label": "Liquid valve port"},
    "suction_gauge_port": {"kind": "port", "port": "suction", "group": "Gauges", "label": "True suction port"},
    "vaporLine": {"kind": "probe", "probe": "vaporLine", "group": "Pipe clamp", "label": "Vapor line"},
    "liquidLine": {"kind": "probe", "probe": "liquidLine", "group": "Pipe clamp", "label": "Liquid line"},
    "suctionLine": {"kind": "probe", "probe": "suctionLine", "group": "Pipe clamp", "label": "Suction line"},
    "outdoorCoil": {"kind": "probe", "probe": "outdoorCoil", "group": "Pipe clamp", "label": "Outdoor coil, at the sensor"},
    "supplyAir": {"kind": "probe", "probe": "supplyAir", "group": "Thermometer", "label": "Supply air"},
    "returnAir": {"kind": "probe", "probe": "returnAir", "group": "Thermometer", "label": "Return air"},
    "lookOutdoorCoil": {"kind": "look", "item": "outdoorCoil", "group": "Look", "label": "Outdoor coil"},
    "lookFan": {"kind": "look", "item": "fanBlade", "group": "Look", "label": "Fan blade"},
    "lookFuses": {"kind": "look", "item": "breaker", "group": "Look", "label": "Heat pump breaker"},
    "lookContacts": {"kind": "look", "item": "contacts", "group": "Look", "label": "Contacts"},
    "lookRWire": {"kind": "look", "item": "rWire", "group": "Look", "label": "Thermostat cable"},
    "lookFilter": {"kind": "look", "item": "filter", "group": "Look", "label": "Air filter"},
    "lookStrips": {"kind": "look", "item": "stripTerminals", "group": "Look", "label": "Strip terminals"},
    "lookStatMode": {"kind": "look", "item": "statMode", "group": "Look", "label": "Thermostat screen"},
    "lookStatSetting": {"kind": "look", "item": "statSetting", "group": "Look", "label": "Installer setting"},
}
# Placed by hand: clamps on wires (near the wire on its picture), the outdoor air, the air handler's breakers.
HAND = [
    ("clampComp", "compressor", 0.415, 0.62, {"kind": "clamp", "wire": "compC", "group": "Amps", "label": "C wire"}),
    ("clampFan", "fan", 0.47, 0.66, {"kind": "clamp", "wire": "fanCom", "group": "Amps", "label": "Fan common"}),
    ("clampH1", "heat", 0.27, 0.55, {"kind": "clamp", "wire": "h1Feed", "group": "Amps", "label": "Stage 1 wire"}),
    ("clampH2", "heat", 0.73, 0.56, {"kind": "clamp", "wire": "h2Feed", "group": "Amps", "label": "Stage 2 wire"}),
    ("clampBlower", "ah", 0.62, 0.33, {"kind": "clamp", "wire": "blowerHot", "group": "Amps", "label": "Blower wire"}),
    ("probeOutdoor", "unit", 0.2, 0.55, {"kind": "probe", "probe": "outdoorAir", "group": "Thermometer", "label": "Outdoor air"}),
    ("lookAhBreaker", "board", 0.58, 0.75, {"kind": "look", "item": "ahBreaker", "group": "Look", "label": "Air handler breakers"}),
]
used = set()
def ident(cp, spot):
    base = cp if not spot["kind"] == "terminal" else cp.lower()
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
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/hp/{v}" }},' for v, l, s, a in VIEWS)
src = f'''/**
 * Where everything on the heat pump and its air handler is, on each picture (fractions, y down) and in its 3D scene
 * (metres, z up). Generated by scripts/hvac-lab-3d/hp/make_points.py from the renders' projection data (hp/data,
 * shoot_hp.py); a few spots are placed by hand there (clamps on wires, the outdoor air, the air handler's breakers).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const HP_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const HP_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];
'''
open("shared/lib/hvac-lab/hp/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
