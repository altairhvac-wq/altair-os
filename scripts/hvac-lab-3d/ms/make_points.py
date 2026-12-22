"""
Writes shared/lib/hvac-lab/ms/points.ts from the renders' projection data (ms/data/points-*.json and world-*.json,
written by shoot_ms.py): every CP_ point becomes a lab point with its picture position and its 3D position, plus the
few spots placed by hand (clamps on wires, the breaker in the house, the flares, the head's terminal colors).
  python scripts/hvac-lab-3d/ms/make_points.py
"""
import json
D = "shared/lib/hvac-lab/ms/data"
pts = {**json.load(open(f"{D}/points-outdoor.json")), **json.load(open(f"{D}/points-indoor.json"))}
world = {**json.load(open(f"{D}/world-outdoor.json"))["points"], **json.load(open(f"{D}/world-indoor.json"))["points"]}

VIEWS = [
    ("unit", "Outside", "Unit", "The mini split's outdoor unit beside the house, with the disconnect on the wall"),
    ("disconnect", "Disconnect", "Disc", "The fused disconnect open: line lugs, the pull-out with two fuses, load lugs"),
    ("terminals", "Outdoor terminals", "Terms", "The outdoor unit's terminal block: L1, L2, S1, S2, S3"),
    ("valves", "Service valves", "Valves", "The service valves with the cover off: the one service port, the flares and the line set"),
    ("board", "Inverter board", "Board", "The inverter board, lid off: the input fuse, the DC bus tabs, the LED, the compressor terminals and every plug"),
    ("compressor", "Compressor", "Comp", "The inverter compressor's U, V and W pins and its discharge line"),
    ("head", "Indoor head", "Head", "The wall head and its remote"),
    ("inside", "Inside the head", "Inside", "The head with its front panel off: filters, coil and drain pan"),
    ("box", "Indoor board", "Board in", "The head's main board, cover off: the fuse, the fan motor plug, the room and coil sensor plugs"),
    ("terminalsIn", "Head terminals", "Terms in", "The head's S1, S2, S3 terminal block, cover off"),
    ("remote", "Remote", "Remote", "The remote control's screen"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {
    "DL1": T("DL1", "Disconnect, line", "L1"), "DL2": T("DL2", "Disconnect, line", "L2"),
    "DT1": T("DT1", "Disconnect, load", "L1"), "DT2": T("DT2", "Disconnect, load", "L2"),
    "OL1": T("OL1", "Outdoor terminals", "L1"), "OL2": T("OL2", "Outdoor terminals", "L2"),
    "OS1": T("OS1", "Outdoor terminals", "S1"), "OS2": T("OS2", "Outdoor terminals", "S2"), "OS3": T("OS3", "Outdoor terminals", "S3"),
    "OFU1": T("OFU1", "Inverter board fuse", "In"), "OFU2": T("OFU2", "Inverter board fuse", "Out"),
    "BUSP": T("BUSP", "DC bus", "+"), "BUSN": T("BUSN", "DC bus", "-"),
    "CU": T("CU", "Compressor plug", "U"), "CV": T("CV", "Compressor plug", "V"), "CW": T("CW", "Compressor plug", "W"),
    "FU": T("FU", "Fan plug", "U"), "FV": T("FV", "Fan plug", "V"), "FW": T("FW", "Fan plug", "W"),
    "RV1": T("RV1", "Reversing valve plug", "1"), "RV2": T("RV2", "Reversing valve plug", "2"),
    "LVR": T("LVR", "LEV plug", "Red (common)"), "LVA": T("LVA", "LEV plug", "A"), "LVB": T("LVB", "LEV plug", "B"),
    "TA1": T("TA1", "Ambient thermistor", "1"), "TA2": T("TA2", "Ambient thermistor", "2"),
    "TD1": T("TD1", "Discharge thermistor", "1"), "TD2": T("TD2", "Discharge thermistor", "2"),
    "TF1": T("TF1", "Defrost thermistor", "1"), "TF2": T("TF2", "Defrost thermistor", "2"),
    "compU": T("CU", "Compressor", "U"), "compV": T("CV", "Compressor", "V"), "compW": T("CW", "Compressor", "W"),
    "IS1": T("IS1", "Head terminals", "S1"), "IS2": T("IS2", "Head terminals", "S2"), "IS3": T("IS3", "Head terminals", "S3"),
    "IFU1": T("IFU1", "Indoor board fuse", "In"), "IFU2": T("IFU2", "Indoor board fuse", "Out"),
    "IFV": T("IFV", "Indoor fan plug", "300 V"), "IFS": T("IFS", "Indoor fan plug", "Speed"), "IFG": T("IFG", "Indoor fan plug", "Ground"),
    "TR1": T("TR1", "Room thermistor", "1"), "TR2": T("TR2", "Room thermistor", "2"),
    "TI1": T("TI1", "Coil thermistor", "1"), "TI2": T("TI2", "Coil thermistor", "2"),
    "service_port": {"kind": "port", "port": "service", "group": "Gauges", "label": "Service port"},
    "vaporLine": {"kind": "probe", "probe": "vaporLine", "group": "Pipe clamp", "label": "Vapor line"},
    "liquidLine": {"kind": "probe", "probe": "liquidLine", "group": "Pipe clamp", "label": "Liquid line"},
    "discharge": {"kind": "probe", "probe": "discharge", "group": "Pipe clamp", "label": "Discharge line"},
    "outdoorAir": {"kind": "probe", "probe": "outdoorAir", "group": "Thermometer", "label": "Outdoor air"},
    "supplyAir": {"kind": "probe", "probe": "supplyAir", "group": "Thermometer", "label": "Supply air"},
    "returnAir": {"kind": "probe", "probe": "returnAir", "group": "Thermometer", "label": "Room air"},
    "lamp": {"kind": "readout", "item": "lamp", "group": "Codes", "label": "Operation lamp"},
    "led": {"kind": "readout", "item": "led", "group": "Codes", "label": "Inverter board LED"},
    "lookOutdoorCoil": {"kind": "look", "item": "outdoorCoil", "group": "Look", "label": "Outdoor coil"},
    "lookFuses": {"kind": "look", "item": "disconnect", "group": "Look", "label": "Disconnect pull-out"},
    "lookValves": {"kind": "look", "item": "valves", "group": "Look", "label": "Service valves"},
    "lookLouver": {"kind": "look", "item": "louver", "group": "Look", "label": "Louver vane"},
    "lookFilters": {"kind": "look", "item": "filters", "group": "Look", "label": "Filters"},
    "lookDrain": {"kind": "look", "item": "drain", "group": "Look", "label": "Drain pan and line"},
    "lookRemote": {"kind": "look", "item": "remote", "group": "Look", "label": "Remote screen"},
}
# Placed by hand on the pictures.
HAND = [
    ("clampWhip", "terminals", 0.33, 0.72, {"kind": "clamp", "wire": "whip1", "group": "Amps", "label": "L1 wire"}),
    ("clampComp", "compressor", 0.43, 0.2, {"kind": "clamp", "wire": "compU", "group": "Amps", "label": "U lead"}),
    ("lookBreaker", "disconnect", 0.5, 0.06, {"kind": "look", "item": "breaker", "group": "Look", "label": "Breaker in the house"}),
    ("lookFlares", "valves", 0.36, 0.38, {"kind": "look", "item": "flares", "group": "Look", "label": "Flare nuts"}),
    ("lookHeadTerms", "terminalsIn", 0.66, 0.4, {"kind": "look", "item": "headTerminals", "group": "Look", "label": "Wire colors, both ends"}),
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
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/ms/{v}" }},' for v, l, s, a in VIEWS)
src = f'''/**
 * Where everything on the mini split is, on each picture (fractions, y down) and in its 3D scene (metres, z up).
 * Generated by scripts/hvac-lab-3d/ms/make_points.py from the renders' projection data (ms/data, shoot_ms.py); a few
 * spots are placed by hand there (clamps on wires, the breaker, the flares, the head's terminal colors).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const MS_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const MS_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];
'''
open("shared/lib/hvac-lab/ms/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
