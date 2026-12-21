"""
Writes shared/lib/hvac-lab/bo/points.ts from the renders' projection data (bo/data/points-outdoor.json and
world-outdoor.json, written by shoot_bo.py): every CP_ point becomes a lab point with its picture position and its 3D
position, plus the few spots placed by hand (clamps on wires, the breaker in the house).
  python scripts/hvac-lab-3d/bo/make_points.py
"""
import json
D = "shared/lib/hvac-lab/bo/data"
pts = json.load(open(f"{D}/points-outdoor.json"))
world = json.load(open(f"{D}/world-outdoor.json"))["points"]

VIEWS = [
    ("room", "Boiler room", "Room", "The basement: the boiler, its chimney, the near-boiler piping and the expansion tank"),
    ("control", "Control", "Control", "The boiler's control with its door off: the display and the terminal strip"),
    ("burners", "Burners and gas valve", "Burners", "The burners with the jacket door off: the gas valve and its taps, the pilot and the rollout switch"),
    ("top", "Damper and draft hood", "Damper", "The vent damper, its actuator and plug, and the spill switch at the draft hood"),
    ("side", "Gauge and cutoff", "Gauge", "The left side: the pressure and temperature gauge, the low-water cutoff, the boiler sensor and the relief valve"),
    ("piping", "Piping", "Piping", "The near-boiler piping: the air separator, the expansion tank, the fill valve, the circulator, a supply valve and the aux limit"),
    ("switch", "Service switch", "Switch", "The boiler's service switch at the top of the stairs"),
    ("tstat", "Thermostat", "T-stat", "The thermostat's two-wire sub-base, cover off"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {
    "CL": T("CL", "Control strip", "L (120 V)"), "CN": T("CN", "Control strip", "N"), "CIRC1": T("CIRC1", "Control strip", "C1 (circulator)"), "CIRC2": T("CIRC2", "Control strip", "C2"),
    "T1": T("T1", "Control strip", "T"), "T2": T("T2", "Control strip", "T (return)"), "DP5": T("DP5", "Control strip", "D5 (damper out)"), "DP2": T("DP2", "Control strip", "D2 (end switch back)"), "DC": T("DC", "Control strip", "DC (damper common)"),
    "XR": T("XR", "Transformer", "24 V"), "XC": T("XC", "Transformer", "Common"),
    "PV": T("PV", "Gas valve", "PV (pilot)"), "MV": T("MV", "Gas valve", "MV (main)"), "GVC": T("GVC", "Gas valve", "C"),
    "RO1": T("RO1", "Rollout switch", "1"), "RO2": T("RO2", "Rollout switch", "2"), "SP1": T("SP1", "Spill switch", "1"), "SP2": T("SP2", "Spill switch", "2"),
    "DM5": T("DM5", "Damper plug", "5 (drive)"), "DM2": T("DM2", "Damper plug", "2 (end switch)"),
    "LWI": T("LWI", "Low-water cutoff", "Line in"), "LWO": T("LWO", "Low-water cutoff", "Line out"), "SEN1": T("SEN1", "Boiler sensor", "1"), "SEN2": T("SEN2", "Boiler sensor", "2"),
    "AL1": T("AL1", "Aux limit", "1"), "AL2": T("AL2", "Aux limit", "2"),
    "SWI": T("SWI", "Service switch", "In"), "SWO": T("SWO", "Service switch", "Out"), "JN": T("JN", "Service switch", "Neutral"),
    "ST1": T("ST1", "Thermostat", "T"), "ST2": T("ST2", "Thermostat", "T"),
    "tap_inlet": {"kind": "port", "port": "inlet", "group": "Manometer", "label": "Gas valve inlet tap"},
    "tap_manifold": {"kind": "port", "port": "manifold", "group": "Manometer", "label": "Gas valve outlet tap"},
    "gauge": {"kind": "port", "port": "boiler", "group": "Gauge", "label": "Boiler pressure gauge"},
    "rod": {"kind": "probe", "probe": "flameRod", "group": "Microamps", "label": "Flame rod lead"},
    "supplyPipe": {"kind": "probe", "probe": "supplyPipe", "group": "Pipe clamp", "label": "Supply pipe"},
    "returnPipe": {"kind": "probe", "probe": "returnPipe", "group": "Pipe clamp", "label": "Return pipe"},
    "display": {"kind": "readout", "item": "display", "group": "Codes", "label": "Control display"},
    "lwco_led": {"kind": "readout", "item": "lwco", "group": "Codes", "label": "Low-water cutoff light"},
    "lookChimney": {"kind": "look", "item": "chimneyTop", "group": "Look", "label": "Chimney and draft hood"},
    "lookGasCock": {"kind": "look", "item": "gasCock", "group": "Look", "label": "Gas cock"},
    "lookTank": {"kind": "look", "item": "expansionTank", "group": "Look", "label": "Expansion tank"},
    "lookPilot": {"kind": "look", "item": "pilotInsulator", "group": "Look", "label": "Pilot assembly"},
    "lookRollout": {"kind": "look", "item": "rolloutButton", "group": "Look", "label": "Rollout reset button"},
    "lookDamper": {"kind": "look", "item": "damperBlade", "group": "Look", "label": "Damper blade"},
    "lookRelief": {"kind": "look", "item": "reliefValve", "group": "Look", "label": "Relief valve"},
    "lookValve": {"kind": "look", "item": "supplyValve", "group": "Look", "label": "Supply valve"},
    "lookSwitch": {"kind": "look", "item": "serviceSwitch", "group": "Look", "label": "Service switch"},
}
# Placed by hand on the pictures.
HAND = [
    ("clampCirc", "piping", 0.92, 0.36, {"kind": "clamp", "wire": "circulator", "group": "Amps", "label": "Circulator wire"}),
    ("clampLine", "switch", 0.43, 0.7, {"kind": "clamp", "wire": "line", "group": "Amps", "label": "Boiler line wire"}),
    ("lookRod", "burners", 0.62, 0.42, {"kind": "look", "item": "flameRod", "group": "Look", "label": "Flame rod"}),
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
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/bo/{v}" }},' for v, l, s, a in VIEWS)
src = f'''/**
 * Where everything on the boiler is, on each picture (fractions, y down) and in its 3D scene (metres, z up).
 * Generated by scripts/hvac-lab-3d/bo/make_points.py from the renders' projection data (bo/data, shoot_bo.py); a few
 * spots are placed by hand there (clamps on wires, the flame rod).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const BO_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const BO_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];
'''
open("shared/lib/hvac-lab/bo/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
