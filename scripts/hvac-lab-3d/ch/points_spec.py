"""
The chiller plant's points: every spot a technician can put a lead, a clamp, a gauge, a thermometer or an eye on, per
picture. build_ch.py puts a CP_<id> empty at each; shoot_ch.py projects them; make_points.py writes points.ts.
"""
VIEWS = [
    ("plant", "Plant room", "Plant", "The chiller plant: the chiller, its drive cabinet, the pumps and the piping"),
    ("panel", "Controller", "Panel", "The chiller's controller on the drive cabinet's door: its screen, lights and buttons"),
    ("drive", "Drive cabinet", "Drive", "Inside the drive cabinet: the main breaker and feeder, the drive's output to the motor, the control transformer and its fuse, the oil pump contactor"),
    ("terminals", "Field terminals", "Terms", "The cabinet's field terminal strip: the controller's outputs, the flow switch inputs and the leaving water sensor"),
    ("chwPump", "Chilled water pump", "CHW pump", "The chilled water pump: its motor's terminal box open, the flow switch on its discharge, its valve"),
    ("cwPump", "Condenser water pump", "CW pump", "The condenser water pump: its motor's terminal box open, the flow switch and the strainer"),
    ("oil", "Oil system", "Oil", "The compressor's oil system: the oil pump's box, the heater, the filter, the gauge"),
    ("comp", "Compressor", "Comp", "The compressor: the guide vane actuator, the motor cooling line, the refrigerant level"),
    ("evap", "Water side", "Water", "The chiller's water connections: thermometers and gauges on both vessels, the leaving water sensor, the pressure transducer"),
    ("tower", "Cooling tower", "Tower", "The cooling tower on the roof: its fan, its piping and the motorized bypass valve"),
    ("mcc", "Tower fan starter", "MCC", "The plant's motor control center, a door open: the cooling tower fan's two-speed starter"),
]

# (id, view, group, label, spot) with spot = ("terminal", node) | ("clamp", wire) | ("port", port) | ("probe", probe)
# | ("readout", item) | ("look", item)
POINTS = [
    # the controller
    ("display", "panel", "Controller", "Screen", ("readout", "display")),
    # the drive cabinet
    ("ml1", "drive", "Main breaker, line", "L1", ("terminal", "ML1")),
    ("ml2", "drive", "Main breaker, line", "L2", ("terminal", "ML2")),
    ("ml3", "drive", "Main breaker, line", "L3", ("terminal", "ML3")),
    ("dl1", "drive", "Main breaker, load", "L1", ("terminal", "DL1")),
    ("dl2", "drive", "Main breaker, load", "L2", ("terminal", "DL2")),
    ("dl3", "drive", "Main breaker, load", "L3", ("terminal", "DL3")),
    ("t1", "drive", "Drive output to the motor", "T1", ("terminal", "T1")),
    ("t2", "drive", "Drive output to the motor", "T2", ("terminal", "T2")),
    ("t3", "drive", "Drive output to the motor", "T3", ("terminal", "T3")),
    ("h1", "drive", "Control transformer", "H1 (480 V)", ("terminal", "H1")),
    ("h2", "drive", "Control transformer", "H2 (480 V)", ("terminal", "H2")),
    ("x1", "drive", "Control transformer", "X1 (120 V)", ("terminal", "X1")),
    ("x2", "drive", "Control transformer", "X2 (neutral)", ("terminal", "X2")),
    ("f1a", "drive", "Control fuse", "In", ("terminal", "F1A")),
    ("f1b", "drive", "Control fuse", "Out", ("terminal", "F1B")),
    ("ok1", "drive", "Oil pump contactor, load", "T1", ("terminal", "OK1")),
    ("ok2", "drive", "Oil pump contactor, load", "T2", ("terminal", "OK2")),
    ("ok3", "drive", "Oil pump contactor, load", "T3", ("terminal", "OK3")),
    ("ground", "drive", "Cabinet", "Ground", ("terminal", "G")),
    ("ampMotorA", "drive", "Motor leads", "T1 lead", ("clamp", "motorA")),
    ("ampMotorC", "drive", "Motor leads", "T3 lead", ("clamp", "motorC")),
    ("lkFeeder", "drive", "Look", "Main breaker", ("look", "feeder")),
    ("lkFuses", "drive", "Look", "Feeder (its fuses at the switchgear)", ("look", "mainFuses")),
    ("lkRotation", "drive", "Look", "Phase rotation", ("look", "rotation")),
    ("lkCtrlFuse", "drive", "Look", "Control fuse holder", ("look", "ctrlFuse")),
    # the field terminal strip
    ("tbX2", "terminals", "Field terminals", "X2 (neutral)", ("terminal", "X2")),
    ("ocp", "terminals", "Field terminals", "CHW pump output", ("terminal", "OCP")),
    ("odp", "terminals", "Field terminals", "CW pump output", ("terminal", "ODP")),
    ("otl", "terminals", "Field terminals", "Tower fan low", ("terminal", "OTL")),
    ("oth", "terminals", "Field terminals", "Tower fan high", ("terminal", "OTH")),
    ("oop", "terminals", "Field terminals", "Oil pump output", ("terminal", "OOP")),
    ("oht", "terminals", "Field terminals", "Oil heater output", ("terminal", "OHT")),
    ("v24", "terminals", "Field terminals", "24 V supply", ("terminal", "V24")),
    ("inc", "terminals", "Field terminals", "Input common", ("terminal", "INC")),
    ("in1", "terminals", "Field terminals", "CHW flow input", ("terminal", "IN1")),
    ("in2", "terminals", "Field terminals", "CW flow input", ("terminal", "IN2")),
    ("lw1", "terminals", "Field terminals", "LCW sensor", ("terminal", "LW1")),
    ("lw2", "terminals", "Field terminals", "LCW sensor common", ("terminal", "LW2")),
    # the chilled water pump
    ("pc1", "chwPump", "CHW pump motor", "T1", ("terminal", "PC1")),
    ("pc2", "chwPump", "CHW pump motor", "T2", ("terminal", "PC2")),
    ("pc3", "chwPump", "CHW pump motor", "T3", ("terminal", "PC3")),
    ("fc1", "chwPump", "CHW flow switch", "Common", ("terminal", "FC1")),
    ("fc2", "chwPump", "CHW flow switch", "NO (to the input)", ("terminal", "FC2")),
    ("ampChw", "chwPump", "CHW pump motor", "Motor lead", ("clamp", "chwPump")),
    ("lkChwPump", "chwPump", "Look", "Pump and motor", ("look", "chwPump")),
    ("lkChwValve", "chwPump", "Look", "Discharge valve", ("look", "chwValve")),
    ("lkChwSwitch", "chwPump", "Look", "Flow switch", ("look", "chwSwitch")),
    # the condenser water pump
    ("pd1", "cwPump", "CW pump motor", "T1", ("terminal", "PD1")),
    ("pd2", "cwPump", "CW pump motor", "T2", ("terminal", "PD2")),
    ("pd3", "cwPump", "CW pump motor", "T3", ("terminal", "PD3")),
    ("fd1", "cwPump", "CW flow switch", "Common", ("terminal", "FD1")),
    ("fd2", "cwPump", "CW flow switch", "NO (to the input)", ("terminal", "FD2")),
    ("ampCw", "cwPump", "CW pump motor", "Motor lead", ("clamp", "cwPump")),
    ("lkCwPump", "cwPump", "Look", "Pump and motor", ("look", "cwPump")),
    ("lkStrainer", "cwPump", "Look", "Strainer", ("look", "strainer")),
    # the oil system
    ("op1", "oil", "Oil pump motor", "T1", ("terminal", "OP1")),
    ("op2", "oil", "Oil pump motor", "T2", ("terminal", "OP2")),
    ("op3", "oil", "Oil pump motor", "T3", ("terminal", "OP3")),
    ("oh1", "oil", "Oil heater", "Lead 1", ("terminal", "OH1")),
    ("oh2", "oil", "Oil heater", "Lead 2", ("terminal", "OH2")),
    ("ampOil", "oil", "Oil pump motor", "Motor lead", ("clamp", "oilPump")),
    ("ampHeater", "oil", "Oil heater", "Heater lead", ("clamp", "oilHeater")),
    ("gaugeOil", "oil", "Oil", "Oil pressure (net)", ("port", "oil")),
    ("probeOil", "oil", "Oil", "Oil sump", ("probe", "oilSump")),
    ("lkOilPump", "oil", "Look", "Oil pump", ("look", "oilPump")),
    ("lkOilFilter", "oil", "Look", "Oil filter", ("look", "oilFilter")),
    ("lkOilSump", "oil", "Look", "Oil sump (touch)", ("look", "oilSump")),
    # the compressor
    ("lkVanes", "comp", "Look", "Guide vane actuator", ("look", "vanes")),
    ("lkMotorCooling", "comp", "Look", "Motor cooling line", ("look", "motorCooling")),
    ("lkSightGlass", "comp", "Look", "Refrigerant level", ("look", "sightGlass")),
    # the water side
    ("probeEcw", "evap", "Chilled water", "Entering (return)", ("probe", "ecw")),
    ("probeLcw", "evap", "Chilled water", "Leaving (supply)", ("probe", "lcw")),
    ("probeEcdw", "evap", "Condenser water", "Entering (from the tower)", ("probe", "ecdw")),
    ("probeLcdw", "evap", "Condenser water", "Leaving (to the tower)", ("probe", "lcdw")),
    ("gaugeEvapWater", "evap", "Chilled water", "Pressure drop across the evaporator", ("port", "evapWater")),
    ("gaugeCondWater", "evap", "Condenser water", "Pressure drop across the condenser", ("port", "condWater")),
    ("gaugeEvap", "evap", "Refrigerant", "Evaporator pressure", ("port", "evap")),
    ("gaugeCond", "evap", "Refrigerant", "Condenser pressure", ("port", "cond")),
    ("lws", "evap", "LCW sensor", "Sensor lead (at the well)", ("terminal", "LWS")),
    ("et5", "evap", "Evaporator transducer", "+5 V", ("terminal", "ET5")),
    ("ets", "evap", "Evaporator transducer", "Signal", ("terminal", "ETS")),
    ("etg", "evap", "Evaporator transducer", "Ground", ("terminal", "ETG")),
    ("lkLcwSensor", "evap", "Look", "Leaving water sensor", ("look", "lcwSensor")),
    ("lkTransducer", "evap", "Look", "Evaporator transducer", ("look", "transducer")),
    ("lkEvapTubes", "evap", "Look", "Evaporator tubes (heads off)", ("look", "evapTubes")),
    ("lkCondTubes", "evap", "Look", "Condenser tubes (heads off)", ("look", "condTubes")),
    # the tower fan's two-speed starter
    ("tl1", "mcc", "Tower fan, low speed", "T1", ("terminal", "TL1")),
    ("tl2", "mcc", "Tower fan, low speed", "T2", ("terminal", "TL2")),
    ("tl3", "mcc", "Tower fan, low speed", "T3", ("terminal", "TL3")),
    ("tw1", "mcc", "Tower fan, high speed", "T11", ("terminal", "TW1")),
    ("tw2", "mcc", "Tower fan, high speed", "T12", ("terminal", "TW2")),
    ("tw3", "mcc", "Tower fan, high speed", "T13", ("terminal", "TW3")),
    ("ampTower", "mcc", "Tower fan", "Starter feed lead", ("clamp", "towerFan")),
    ("lkTowerFan", "tower", "Look", "Tower fan", ("look", "towerFan")),
    ("lkBypass", "tower", "Look", "Tower bypass valve", ("look", "bypass")),
]


def ts_spot(spot):
    kind, value = spot
    key = {"terminal": "node", "clamp": "wire", "port": "port", "probe": "probe", "readout": "item", "look": "item"}[kind]
    return '{ kind: "%s", %s: "%s" }' % (kind, key, value)


def write_points(path, placed, note):
    """placed: id -> (x, y, world or None)."""
    lines = [
        "/**",
        " * Where everything on the chiller plant is, on each picture (fractions, y down) and in its 3D scene (metres, z up).",
        f" * {note}",
        " * Do not edit by hand: change the scene or scripts/hvac-lab-3d/ch/points_spec.py and run the generator again.",
        " */",
        'import type { Point, View } from "@/shared/lib/hvac-lab/kit";',
        "",
        "export const CH_VIEWS: readonly (View & { readonly picture: string })[] = [",
    ]
    for vid, label, short, alt in VIEWS:
        lines.append(f'  {{ id: "{vid}", label: "{label}", short: "{short}", alt: "{alt}", picture: "/marketing/hvac-lab/ch/v2/{vid}" }},')
    lines += ["];", "", "export const CH_POINTS: readonly Point[] = ["]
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
    write_points(path, placed, "STUB: laid out on a grid until the chiller plant's scene is built (points_spec.py write_stub).")


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    write_stub(os.path.join(here, "..", "..", "..", "shared", "lib", "hvac-lab", "ch", "points.ts"))
