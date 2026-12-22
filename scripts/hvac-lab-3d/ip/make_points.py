"""
Writes shared/lib/hvac-lab/ip/points.ts from the renders' projection data (ip/data/points.json and world.json, written
by shoot_ip.py): every CP_ point becomes a lab point with its picture position and its 3D position. The TD7's screen
corners go out separately, for drawing the live screen on the picture.
  python scripts/hvac-lab-3d/ip/make_points.py
"""
import json
D = "shared/lib/hvac-lab/ip/data"
pts = json.load(open(f"{D}/points.json"))
world = json.load(open(f"{D}/world.json"))["points"]

VIEWS = [
    ("unit", "Unit", "Unit", "The IntelliPak rooftop unit, service side: the outdoor air hood, the air handler doors and the condenser"),
    ("controls", "Control panel", "Panel", "The air handler control panel: power supply 6TA4, the LLIDs, and the humidity LLID 6KF20 with its J4 and J5"),
    ("intake", "OA intake", "Intake", "Inside the outdoor air intake: the outdoor humidity sensor 6BM1 (an RHPX), the temperature sensor 6BT1, and the plug 6XP100 / 6XJ100"),
    ("rhpx", "RHPX open", "RHPX", "The RHPX with its lid off: its terminal block (VIN-, VIN+, OUT 1, OUT 2, TEMP+, TEMP-) and its five DIP switches"),
    ("return", "Return", "Return", "The return air humidity sensor 6BM2 with its cover off: its + and - terminals"),
    ("td7", "TD7", "TD7", "The main control box: the Symbio 800 controller and the TD7 touchscreen"),
]

T = lambda node, group, label: {"kind": "terminal", "node": node, "group": group, "label": label}
MAP = {
    "TA": T("TA", "6TA4 power supply", "J2-1, 27 V AC A"), "TB": T("TB", "6TA4 power supply", "J2-2, 27 V AC B"), "TG": T("TG", "6TA4 power supply", "J2-3, ground"),
    "PS24": T("PS24", "6TA4 power supply", "J4-1, +24 V DC"), "PSG": T("PSG", "6TA4 power supply", "J4-2, GND"),
    "J52": T("J52", "6KF20 humidity LLID", "J5-2, 24 V DC (outdoor)"), "J53": T("J53", "6KF20 humidity LLID", "J5-3, 24 V DC (return)"),
    "J41": T("J41", "6KF20 humidity LLID", "J4-1, 4-20 mA in (outdoor)"), "JG": T("JG", "6KF20 humidity LLID", "J4-2, GND"), "J43": T("J43", "6KF20 humidity LLID", "J4-3, 4-20 mA in (return)"),
    "PP1": T("PP1", "Plug 6XP100 (sensor side)", "Pin 1, black 509B"), "PP2": T("PP2", "Plug 6XP100 (sensor side)", "Pin 2, blue 508B"),
    "PJ1": T("PJ1", "Plug 6XJ100 (unit side)", "Pin 1, black 509A"), "PJ2": T("PJ2", "Plug 6XJ100 (unit side)", "Pin 2, blue 508A"),
    "SVM": T("SVM", "RHPX (6BM1)", "1, VIN-"), "SVP": T("SVP", "RHPX (6BM1)", "2, VIN+"), "SO1": T("SO1", "RHPX (6BM1)", "3, OUT 1"),
    "RP": T("RP", "Return sensor (6BM2)", "+"), "RM": T("RM", "Return sensor (6BM2)", "-"),
    "c508a": {"kind": "clamp", "wire": "c508a", "group": "mA clamp", "label": "Blue 508A at J5"},
    "c509a": {"kind": "clamp", "wire": "c509a", "group": "mA clamp", "label": "Black 509A at J4"},
    "c508b": {"kind": "clamp", "wire": "c508b", "group": "mA clamp", "label": "Blue 508B at the sensor"},
    "c509b": {"kind": "clamp", "wire": "c509b", "group": "mA clamp", "label": "Black 509B at the sensor"},
    "c510": {"kind": "clamp", "wire": "c510", "group": "mA clamp", "label": "Blue 510 at the return sensor"},
    "rhOutdoor": {"kind": "probe", "probe": "outdoor", "group": "Hygrometer", "label": "Outdoor air"},
    "rhReturn": {"kind": "probe", "probe": "return", "group": "Hygrometer", "label": "Return air"},
    "alarms": {"kind": "readout", "item": "alarms", "group": "TD7", "label": "Active alarms"},
    "status": {"kind": "readout", "item": "status", "group": "TD7", "label": "Outdoor air and economizer status"},
    "history": {"kind": "readout", "item": "history", "group": "TD7", "label": "Alarm history"},
    "lookTerminals": {"kind": "look", "item": "terminals", "group": "Look", "label": "The RHPX's terminals"},
    "lookSwitches": {"kind": "look", "item": "switches", "group": "Look", "label": "The RHPX's DIP switches"},
    "lookPlug": {"kind": "look", "item": "plug", "group": "Look", "label": "Plug 6XP100 / 6XJ100"},
    "lookConduit": {"kind": "look", "item": "conduit", "group": "Look", "label": "Where the wires leave the conduit"},
    "lookBoard": {"kind": "look", "item": "board", "group": "Look", "label": "The humidity LLID 6KF20"},
}
# The TD7's readouts sit where Trane's screen has them (BAS-SVX080E): the alarm table, the Historic Alarms button and
# the Reports tab, as fractions of the screen.
td = pts.get("td7", {})
if "td7TL" in td and "td7BR" in td:
    (l, t), (r, b) = td["td7TL"], td["td7BR"]
    at = lambda fx, fy: [round(l + (r - l) * fx, 4), round(t + (b - t) * fy, 4)]
    td["alarms"] = at(0.55, 0.45); td["history"] = at(0.31, 0.81); td["status"] = at(0.38, 0.93)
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
views = "\n".join(f'  {{ id: "{v}", label: "{l}", short: "{s}", alt: "{a}", picture: "/marketing/hvac-lab/ip/{v}" }},' for v, l, s, a in VIEWS)
doors = pts.get("unit", {})
td = pts.get("td7", {})
tl, br = td.get("td7TL", [0.4, 0.3]), td.get("td7BR", [0.6, 0.5])
src = f'''/**
 * Where everything on the IntelliPak is, on each picture (fractions, y down) and in its 3D scene (metres, z up).
 * Generated by scripts/hvac-lab-3d/ip/make_points.py from the renders' projection data (ip/data, shoot_ip.py).
 * Do not edit by hand: change the scene or the generator and run it again.
 */
import type {{ Point, View }} from "@/shared/lib/hvac-lab/kit";

export const IP_VIEWS: readonly (View & {{ readonly picture: string }})[] = [
{views}
];

export const IP_POINTS: readonly Point[] = [
{chr(10).join(lines)}
];

/** Where the home picture's doors are (the section each opens), as projected. */
export const IP_DOORS: Readonly<Record<string, readonly [number, number]>> = {json.dumps({k: v for k, v in doors.items()})};

/** The TD7's screen on the td7 picture: its top-left and bottom-right corners. */
export const IP_TD7_SCREEN = {{ left: {tl[0]}, top: {tl[1]}, right: {br[0]}, bottom: {br[1]} }} as const;
'''
open("shared/lib/hvac-lab/ip/points.ts", "w", encoding="utf-8").write(src)
print("points", len(lines), "views", len(VIEWS))
