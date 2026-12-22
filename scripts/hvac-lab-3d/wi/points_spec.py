"""
The walk-in's points: every spot a technician can put a lead, a clamp, a gauge or an eye on, per picture.
make_points.py places each on its picture from the scene's projection data; until the scene exists, write_stub()
lays them out on a grid so the engine and the planner can be checked.

    python -I scripts/hvac-lab-3d/wi/points_spec.py   (writes the stub shared/lib/hvac-lab/wi/points.ts)
"""
VIEWS = [
    ("box", "Walk-in box", "Box", "The walk-in freezer's front in the restaurant kitchen: the door, its frame and gasket, and the controller's display beside it"),
    ("panel", "Breaker panel", "Panel", "The kitchen's breaker panel, cover off, with the walk-in's two-pole breaker"),
    ("electrical", "Unit control box", "Controls", "The packaged unit's control box: the terminal block, the controller's outputs and probe inputs, and both contactors"),
    ("condensing", "Condensing section", "Condensing", "The unit's condensing section on the box's roof: the compressor's terminals, the capacitors, the overload, the high pressure switch, the condenser fan and coil, and the gauge ports"),
    ("evaporator", "Evaporator inside the box", "Evaporator", "The evaporator hanging inside the box: the fan, the coil and its defrost heaters, the heater limit, the probes and the drain line"),
]

# (id, view, group, label, spot) with spot = ("terminal", node) | ("clamp", wire) | ("port", port) | ("probe", probe)
# | ("readout", item) | ("look", item)
POINTS = [
    ("display", "box", "Controller", "Display", ("readout", "display")),
    ("df1", "box", "Door heater junction", "Lead 1", ("terminal", "DF1")),
    ("df2", "box", "Door heater junction", "Lead 2", ("terminal", "DF2")),
    ("kitchen", "box", "Kitchen", "Air by the box", ("probe", "kitchen")),
    ("lkDoor", "box", "Door", "Door", ("look", "door")),
    ("lkGasket", "box", "Door", "Gasket", ("look", "gasket")),
    ("lkFrame", "box", "Door", "Door frame", ("look", "doorFrame")),

    ("pl1", "panel", "Walk-in breaker", "Line 1 in", ("terminal", "PL1")),
    ("pl2", "panel", "Walk-in breaker", "Line 2 in", ("terminal", "PL2")),
    ("bl1", "panel", "Walk-in breaker", "Line 1 out", ("terminal", "BL1")),
    ("bl2", "panel", "Walk-in breaker", "Line 2 out", ("terminal", "BL2")),
    ("lkBreaker", "panel", "Walk-in breaker", "Breaker", ("look", "breakerPanel")),

    ("tb1", "electrical", "Terminal block", "L1", ("terminal", "TB1")),
    ("tb2", "electrical", "Terminal block", "L2", ("terminal", "TB2")),
    ("gnd", "electrical", "Terminal block", "Ground", ("terminal", "G")),
    ("ampLine", "electrical", "Terminal block", "L1 supply wire", ("clamp", "line")),
    ("k1", "electrical", "Controller", "Compressor output", ("terminal", "K1")),
    ("k2", "electrical", "Controller", "Defrost output", ("terminal", "K2")),
    ("k3", "electrical", "Controller", "Fan output", ("terminal", "K3")),
    ("s1", "electrical", "Controller", "Box probe input", ("terminal", "S1")),
    ("s2", "electrical", "Controller", "Defrost probe input", ("terminal", "S2")),
    ("gn", "electrical", "Controller", "Probe common", ("terminal", "GN")),
    ("cca", "electrical", "Compressor contactor", "Coil", ("terminal", "CCA")),
    ("ccb", "electrical", "Compressor contactor", "Coil common", ("terminal", "CCB")),
    ("ct1", "electrical", "Compressor contactor", "T1", ("terminal", "CT1")),
    ("ct2", "electrical", "Compressor contactor", "T2", ("terminal", "CT2")),
    ("dca", "electrical", "Defrost contactor", "Coil", ("terminal", "DCA")),
    ("dcb", "electrical", "Defrost contactor", "Coil common", ("terminal", "DCB")),
    ("dh", "electrical", "Defrost contactor", "Heater hot out", ("terminal", "DH")),
    ("dn", "electrical", "Defrost contactor", "Heater L2 out", ("terminal", "DN")),
    ("lkContactor", "electrical", "Compressor contactor", "Compressor contactor", ("look", "contactor")),
    ("ampHeaters", "electrical", "Defrost contactor", "Heater supply wire", ("clamp", "heaters")),

    ("cmc", "condensing", "Compressor", "C (common)", ("terminal", "CMC")),
    ("cmr", "condensing", "Compressor", "R (run)", ("terminal", "CMR")),
    ("cms", "condensing", "Compressor", "S (start)", ("terminal", "CMS")),
    ("ampCommon", "condensing", "Compressor", "Common lead", ("clamp", "common")),
    ("ol1", "condensing", "Overload", "In", ("terminal", "OL1")),
    ("ol2", "condensing", "Overload", "Out", ("terminal", "OL2")),
    ("rca", "condensing", "Run capacitor", "Terminal R", ("terminal", "RCA")),
    ("rcb", "condensing", "Run capacitor", "Terminal S", ("terminal", "RCB")),
    ("sca", "condensing", "Start capacitor", "Terminal 1", ("terminal", "SCA")),
    ("scb", "condensing", "Start capacitor", "Terminal 2", ("terminal", "SCB")),
    ("hp1", "condensing", "High pressure switch", "Terminal 1", ("terminal", "HP1")),
    ("hp2", "condensing", "High pressure switch", "Terminal 2", ("terminal", "HP2")),
    ("cf1", "condensing", "Condenser fan", "Lead 1", ("terminal", "CF1")),
    ("cf2", "condensing", "Condenser fan", "Lead 2", ("terminal", "CF2")),
    ("ampCondFan", "condensing", "Condenser fan", "Fan lead", ("clamp", "condFan")),
    ("suction", "condensing", "Gauge ports", "Suction", ("port", "suction")),
    ("discharge", "condensing", "Gauge ports", "Discharge", ("port", "discharge")),
    ("suctionLine", "condensing", "Lines", "Suction line at the compressor", ("probe", "suctionLine")),
    ("liquidLine", "condensing", "Lines", "Liquid line", ("probe", "liquidLine")),
    ("lkCondFan", "condensing", "Condenser fan", "Condenser fan", ("look", "condFan")),
    ("lkCondCoil", "condensing", "Condenser coil", "Condenser coil", ("look", "condCoil")),
    ("lkStartCap", "condensing", "Start capacitor", "Start capacitor", ("look", "startCap")),
    ("lkSight", "condensing", "Lines", "Sight glass", ("look", "sightGlass")),
    ("lkDrier", "condensing", "Lines", "Filter drier", ("look", "drier")),

    ("ef1", "evaporator", "Evaporator fan", "Lead 1", ("terminal", "EF1")),
    ("ef2", "evaporator", "Evaporator fan", "Lead 2", ("terminal", "EF2")),
    ("ampEvapFan", "evaporator", "Evaporator fan", "Fan lead", ("clamp", "evapFan")),
    ("hl1", "evaporator", "Heater limit", "In", ("terminal", "HL1")),
    ("hl2", "evaporator", "Heater limit", "Out", ("terminal", "HL2")),
    ("hb", "evaporator", "Defrost heaters", "Heater bus", ("terminal", "HB")),
    ("h1a", "evaporator", "Defrost heaters", "Heater 1 lead", ("terminal", "H1A")),
    ("dnE", "evaporator", "Defrost heaters", "Heater L2 bus", ("terminal", "DN")),
    ("dr1", "evaporator", "Drain line heater", "Lead 1", ("terminal", "DR1")),
    ("dr2", "evaporator", "Drain line heater", "Lead 2", ("terminal", "DR2")),
    ("pb1", "evaporator", "Box probe", "Probe lead", ("terminal", "PB1")),
    ("boxAir", "evaporator", "Box", "Air entering the coil", ("probe", "boxAir")),
    ("coil", "evaporator", "Evaporator coil", "Coil fins", ("probe", "coil")),
    ("lkEvapFan", "evaporator", "Evaporator fan", "Evaporator fan", ("look", "evapFan")),
    ("lkEvapCoil", "evaporator", "Evaporator coil", "Evaporator coil", ("look", "evapCoil")),
    ("lkProbe", "evaporator", "Defrost probe", "Defrost probe", ("look", "defrostProbe")),
    ("lkHeaters", "evaporator", "Defrost heaters", "Heater elements", ("look", "heaters")),
    ("lkProbeWire", "evaporator", "Defrost probe", "Probe wire", ("look", "probeWire")),
    ("lkDrain", "evaporator", "Drain", "Drain pan and line", ("look", "drainLine")),
]


def ts_spot(spot):
    kind, value = spot
    key = {"terminal": "node", "clamp": "wire", "port": "port", "probe": "probe", "readout": "item", "look": "item"}[kind]
    return '{ kind: "%s", %s: "%s" }' % (kind, key, value)


def write_points(path, placed, note):
    """placed: id -> (x, y, world or None)."""
    lines = [
        "/**",
        " * Where everything on the walk-in is, on each picture (fractions, y down) and in its 3D scene (metres, z up).",
        f" * {note}",
        " * Do not edit by hand: change the scene or scripts/hvac-lab-3d/wi/points_spec.py and run the generator again.",
        " */",
        'import type { Point, View } from "@/shared/lib/hvac-lab/kit";',
        "",
        "export const WI_VIEWS: readonly (View & { readonly picture: string })[] = [",
    ]
    for vid, label, short, alt in VIEWS:
        lines.append(f'  {{ id: "{vid}", label: "{label}", short: "{short}", alt: "{alt}", picture: "/marketing/hvac-lab/wi/{vid}" }},')
    lines += ["];", "", "export const WI_POINTS: readonly Point[] = ["]
    for pid, view, group, label, spot in POINTS:
        x, y, world = placed[pid]
        w = "" if world is None else ", world: [%.3f, %.3f, %.3f]" % tuple(world)
        lines.append(f'  {{ id: "{pid}", view: "{view}", group: "{group}", label: "{label}", x: {x:.4f}, y: {y:.4f}, spot: {ts_spot(spot)}{w} }},')
    lines += ["];", ""]
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))


def write_stub(path):
    placed, count = {}, {}
    for pid, view, *_ in POINTS:
        i = count.get(view, 0)
        count[view] = i + 1
        placed[pid] = (0.1 + 0.16 * (i % 6), 0.12 + 0.13 * (i // 6), None)
    write_points(path, placed, "STUB: laid out on a grid until the walk-in's scene is built (points_spec.py write_stub).")


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    write_stub(os.path.join(here, "..", "..", "..", "shared", "lib", "hvac-lab", "wi", "points.ts"))
