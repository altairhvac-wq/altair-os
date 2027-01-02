"""
The air handler's points: every spot a technician can put a lead, a clamp, a manometer, a thermometer or an eye on, per
picture. build_ah.py puts a CP_<id> empty at each; shoot_ah.py projects them; make_points.py writes points.ts.
"""
# The pictures' revision, in their file names (publish_pictures.py): the site caches a picture for a day and serves a
# stale one for a week, so a re-render under the same name left browsers showing old pictures under new points (QA
# 2026-12-24). Bump it with every re-render.
PICTURE_REV = "r1224c"

# In the order a tech works the call (fe7d1374, 2027-01-01): the controls and power first, then the air path.
VIEWS = [
    ('unit', 'Air handler', 'Unit', "The air handler in its mechanical room: the outdoor air and return ducts, the coils' piping, the fan section"),
    ('panel', 'Control panel', 'Panel', "The unit's control panel, door open: the 24 V transformer, the Tracer UC600 controller and its display, the fan start relay"),
    ('disc', 'Fused disconnect', 'Power', "The fused disconnect, door open: its line lugs, the fuses in their clips, the load lugs and the ground bar"),
    ('drive', 'Drive', 'Drive', "The fan's drive, an ABB ACH580 with its cover off: the keypad, the control terminals, the power terminals and its cables"),
    ('fan', 'Fan section', 'Fan', 'The fan section, door open: the motor and belts, the fan-proving switch'),
    ('intake', 'Outdoor and return air', 'Intake', 'The outdoor air duct with its sensor, and the return air riser'),
    ('mixing', 'Mixing box and filters', 'Mixing', "The mixing box: the outdoor air damper's actuator and linkage, the mixed air sensor, the filter gauge, the filters"),
    ('coils', 'Coils and valves', 'Coils', 'The coil sections: the hot and chilled water valves and their actuators, the strainer, the freezestat, the test ports'),
    ('duct', 'Supply duct', 'Duct', 'The supply duct: the duct smoke detector, the supply air sensor, the static transducer and its tube'),
]

# (id, view, group, label, spot) with spot = ("terminal", node) | ("clamp", wire) | ("port", port) | ("probe", probe)
# | ("readout", item) | ("look", item)
POINTS = [
    # the unit
    ("lkChwSupply", "unit", "Look", "Chilled water supply pipe", ("look", "chwSupply")),
    # outdoor and return air
    ("probeOat", "intake", "Air", "Outdoor air (in the intake duct)", ("probe", "oat")),
    ("probeRat", "intake", "Air", "Return air", ("probe", "rat")),
    ("lkOatSensor", "intake", "Look", "Outdoor air sensor", ("look", "oatSensor")),
    ("oatT1", "intake", "Outdoor air sensor", "T1", ("terminal", "OAS")),  # the sensor side of its splice
    ("oatT2", "intake", "Outdoor air sensor", "T2 (common)", ("terminal", "AC")),
    # the control panel
    ("display", "panel", "Controller", "Screen", ("readout", "display")),
    ("h1", "panel", "24 V transformer", "Gray lead (480 V)", ("terminal", "H1")),
    ("h2", "panel", "24 V transformer", "Black lead (common)", ("terminal", "H2")),
    ("x1", "panel", "24 V transformer", "24V terminal", ("terminal", "X1")),
    ("x2", "panel", "24 V transformer", "COM terminal", ("terminal", "X2")),
    ("lkTransformer", "panel", "Look", "Transformer's breaker", ("look", "transformer")),
    ("bo1", "panel", "Controller terminals", "BO1 (24 VAC out to the fan start relay)", ("terminal", "BO1")),
    ("ribCoil", "panel", "Fan start relay (RIB)", "White/blue (coil, from BO1)", ("terminal", "BO1")),
    ("ribCom", "panel", "Fan start relay (RIB)", "White/yellow (coil common)", ("terminal", "X2")),
    ("boc", "panel", "Fan start relay (RIB)", "Yellow C (the drive's +24 V)", ("terminal", "BOC")),
    ("bon", "panel", "Fan start relay (RIB)", "Orange N.O. (to the drive's DI1)", ("terminal", "BON")),
    ("bi1", "panel", "Controller terminals", "UI8 (fan status)", ("terminal", "BI1")),
    ("bi3", "panel", "Controller terminals", "UI13 (low limit)", ("terminal", "BI3")),
    ("bi4", "panel", "Controller terminals", "UI14 (drive fault)", ("terminal", "BI4")),
    ("x1c", "panel", "Controller terminals", "24 VAC XFMR hot", ("terminal", "X1")),
    ("x2c", "panel", "Controller terminals", "24 VAC XFMR common", ("terminal", "X2")),
    ("ao1", "panel", "Controller terminals", "AO1 (fan speed)", ("terminal", "AO1")),
    ("ao2", "panel", "Controller terminals", "AO2 (CHW valve)", ("terminal", "AO2")),
    ("ao3", "panel", "Controller terminals", "AO3 (HW valve)", ("terminal", "AO3")),
    ("ao4", "panel", "Controller terminals", "AO4 (OA damper)", ("terminal", "AO4")),
    ("fb2", "panel", "Controller terminals", "UI5 (CHW valve feedback)", ("terminal", "FB2")),
    ("fb3", "panel", "Controller terminals", "UI6 (HW valve feedback)", ("terminal", "FB3")),
    ("fb4", "panel", "Controller terminals", "UI7 (OA damper feedback)", ("terminal", "FB4")),
    ("sp", "panel", "Controller terminals", "UI4 (duct static)", ("terminal", "SP")),
    ("sa", "panel", "Controller terminals", "UI1 (supply air sensor)", ("terminal", "SA")),
    ("ma", "panel", "Controller terminals", "UI2 (mixed air sensor)", ("terminal", "MA")),
    ("oa", "panel", "Controller terminals", "UI3 (outdoor air sensor)", ("terminal", "OA")),
    ("ac", "panel", "Controller terminals", "UI common", ("terminal", "AC")),
    # the mixing box and filters
    ("da1", "mixing", "OA damper actuator", "1 (24 V common)", ("terminal", "X2")),
    ("da2", "mixing", "OA damper actuator", "2 (24 V)", ("terminal", "X1")),
    ("da3", "mixing", "OA damper actuator", "3 (command)", ("terminal", "AO4")),
    ("da5", "mixing", "OA damper actuator", "5 (feedback)", ("terminal", "FB4")),
    ("lkDamperActuator", "mixing", "Look", "Outdoor air damper actuator", ("look", "damperActuator")),
    ("lkLinkage", "mixing", "Look", "Outdoor air damper linkage", ("look", "linkage")),
    ("lkMatSensor", "mixing", "Look", "Mixed air sensor", ("look", "matSensor")),
    ("matT1", "mixing", "Mixed air sensor", "T1", ("terminal", "MA")),
    ("matT2", "mixing", "Mixed air sensor", "T2 (common)", ("terminal", "AC")),
    ("probeMat", "mixing", "Air", "Mixed air (test port)", ("probe", "mat")),
    ("gaugeFilter", "mixing", "Filters", "Across the filters", ("port", "filter")),
    ("lkFilters", "mixing", "Look", "Filters", ("look", "filters")),
    # the coils
    ("cv1", "coils", "CHW valve actuator", "1 (24 V common)", ("terminal", "X2")),
    ("cv2", "coils", "CHW valve actuator", "2 (24 V)", ("terminal", "X1")),
    ("cv3", "coils", "CHW valve actuator", "3 (command)", ("terminal", "AO2")),
    ("cv5", "coils", "CHW valve actuator", "5 (feedback)", ("terminal", "FB2")),
    ("hv1", "coils", "HW valve actuator", "1 (24 V common)", ("terminal", "X2")),
    ("hv2", "coils", "HW valve actuator", "2 (24 V)", ("terminal", "X1")),
    ("hv3", "coils", "HW valve actuator", "3 (command)", ("terminal", "AO3")),
    ("hv5", "coils", "HW valve actuator", "5 (feedback)", ("terminal", "FB3")),
    ("fz1", "coils", "Freezestat", "LINE 2 (from the drive's +24 V)", ("terminal", "FZ1")),
    ("fz2", "coils", "Freezestat", "M2 (opens when cold, to the smoke detector)", ("terminal", "FZ2")),
    ("fz3", "coils", "Freezestat", "LINE 1 (alarm pole, 24 VAC in)", ("terminal", "X1")),
    ("fz4", "coils", "Freezestat", "M1 (alarm pole, closes when cold, to UI13)", ("terminal", "BI3")),
    ("lkChwActuator", "coils", "Look", "CHW valve actuator", ("look", "chwActuator")),
    ("lkChwValve", "coils", "Look", "CHW valve (listen)", ("look", "chwValve")),
    ("lkHwActuator", "coils", "Look", "HW valve actuator", ("look", "hwActuator")),
    ("lkHwValve", "coils", "Look", "HW valve (feel)", ("look", "hwValve")),
    ("lkStrainer", "coils", "Look", "CHW strainer", ("look", "strainer")),
    ("lkFreezestat", "coils", "Look", "Freezestat", ("look", "freezestat")),
    ("probePht", "coils", "Temperatures", "Air leaving the preheat coil", ("probe", "pht")),
    ("probeChwIn", "coils", "Temperatures", "Chilled water in", ("probe", "chwIn")),
    ("probeChwOut", "coils", "Temperatures", "Chilled water out", ("probe", "chwOut")),
    ("probeHwIn", "coils", "Temperatures", "Hot water in", ("probe", "hwIn")),
    ("probeHwOut", "coils", "Temperatures", "Hot water out", ("probe", "hwOut")),
    # the fan section
    ("fp1", "fan", "Fan-proving switch", "COM (24 V)", ("terminal", "FP1")),
    ("fp2", "fan", "Fan-proving switch", "NO (to UI8)", ("terminal", "FP2")),
    ("gaugeFan", "fan", "Fan", "Across the fan (the switch's tubes)", ("port", "fan")),
    ("lkProofTube", "fan", "Look", "Fan-proving switch", ("look", "proofTube")),
    ("lkBelts", "fan", "Look", "Fan belts (guard off)", ("look", "belts")),
    ("lkBeltTension", "fan", "Look", "Belt tension (press mid-span)", ("look", "beltTension")),
    ("lkMotor", "fan", "Look", "Fan motor (listen, feel)", ("look", "motor")),
    # the motor's terminal box, its cover off (motor_box.py, 2027-01-02): the leads from the drive, and its ground
    ("mt1", "fan", "Motor terminal box", "T1 (brown)", ("terminal", "MT1")),
    ("mt2", "fan", "Motor terminal box", "T2 (orange)", ("terminal", "MT2")),
    ("mt3", "fan", "Motor terminal box", "T3 (yellow)", ("terminal", "MT3")),
    ("mgnd", "fan", "Motor terminal box", "Ground screw", ("terminal", "MG")),
    ("ampMotorBox", "fan", "Motor terminal box", "T1 lead (clamp)", ("clamp", "fanMotor")),
    # the drive and its disconnect
    ("ml1", "disc", "Disconnect switch, line", "1 (L1)", ("terminal", "ML1")),
    ("ml2", "disc", "Disconnect switch, line", "3 (L2)", ("terminal", "ML2")),
    ("ml3", "disc", "Disconnect switch, line", "5 (L3)", ("terminal", "ML3")),
    ("ft1", "disc", "Fuses", "L1 fuse, line end", ("terminal", "FT1")),
    ("ft2", "disc", "Fuses", "L2 fuse, line end", ("terminal", "FT2")),
    ("ft3", "disc", "Fuses", "L3 fuse, line end", ("terminal", "FT3")),
    ("fl1", "disc", "Fuses", "L1 fuse, load end (T1)", ("terminal", "DL1")),
    ("fl2", "disc", "Fuses", "L2 fuse, load end (T2)", ("terminal", "DL2")),
    ("fl3", "disc", "Fuses", "L3 fuse, load end (T3)", ("terminal", "DL3")),
    ("ground", "disc", "Disconnect", "Ground", ("terminal", "G")),
    ("dlv1", "drive", "Drive power", "L1 (in)", ("terminal", "DL1")),
    ("dlv2", "drive", "Drive power", "L2 (in)", ("terminal", "DL2")),
    ("dlv3", "drive", "Drive power", "L3 (in)", ("terminal", "DL3")),
    ("t1", "drive", "Drive power", "T1 (to the motor)", ("terminal", "T1")),
    ("t2", "drive", "Drive power", "T2 (to the motor)", ("terminal", "T2")),
    ("t3", "drive", "Drive power", "T3 (to the motor)", ("terminal", "T3")),
    ("ai1", "drive", "Drive control", "2 AI1 (speed in)", ("terminal", "AI1")),
    ("agnd", "drive", "Drive control", "3 AGND", ("terminal", "AGND")),
    ("d24", "drive", "Drive control", "10 +24 V", ("terminal", "D24")),
    ("dcom", "drive", "Drive control", "12 DCOM", ("terminal", "DCOM")),
    ("di1", "drive", "Drive control", "13 DI1 (start)", ("terminal", "DI1")),
    ("di4", "drive", "Drive control", "16 DI4 (interlock)", ("terminal", "DI4")),
    ("r25", "drive", "Drive control", "25 RO3 (fault relay)", ("terminal", "R25")),
    ("r26", "drive", "Drive control", "26 RO3 (to UI14)", ("terminal", "R26")),
    ("keypad", "drive", "Drive", "Keypad", ("readout", "keypad")),
    ("ampMotor", "drive", "Drive power", "Motor lead (T1)", ("clamp", "fanMotor")),
    ("lkDriveMode", "drive", "Look", "Keypad mode", ("look", "driveMode")),
    ("lkFuses", "disc", "Look", "Disconnect's fuses", ("look", "fuses")),
    ("lkSpeedCable", "drive", "Look", "Speed signal cable", ("look", "speedCable")),
    # the supply duct
    ("sd1", "duct", "Smoke detector", "6 (AUX A, C)", ("terminal", "SD1")),
    ("sd2", "duct", "Smoke detector", "16 (AUX A, N.C., to DI4)", ("terminal", "SD2")),
    ("lkSmoke", "duct", "Look", "Duct smoke detector", ("look", "smoke")),
    ("lkSatSensor", "duct", "Look", "Supply air sensor", ("look", "satSensor")),
    ("lkStaticTube", "duct", "Look", "Static tube", ("look", "staticTube")),
    ("lkTransducer", "duct", "Look", "Static transducer", ("look", "transducer")),
    ("probeSat", "duct", "Air", "Supply air (test port)", ("probe", "sat")),
    ("satT1", "duct", "Supply air sensor", "T1", ("terminal", "SA")),
    ("satT2", "duct", "Supply air sensor", "T2 (common)", ("terminal", "AC")),
    ("spV", "duct", "Static transducer", "24V", ("terminal", "X1")),
    ("spC", "duct", "Static transducer", "COM", ("terminal", "AC")),
    ("spO", "duct", "Static transducer", "OUT (0-10 V)", ("terminal", "SP")),
    ("gaugeStatic", "duct", "Duct", "Duct static (the transducer's tap)", ("port", "static")),
]

def ts_spot(spot):
    kind, value = spot
    key = {"terminal": "node", "clamp": "wire", "port": "port", "probe": "probe", "readout": "item", "look": "item"}[kind]
    return '{ kind: "%s", %s: "%s" }' % (kind, key, value)


def write_points(path, placed, note):
    """placed: id -> (x, y, world or None)."""
    lines = [
        "/**",
        " * Where everything on the air handler is, on each picture (fractions, y down) and in its 3D scene (metres, z up).",
        f" * {note}",
        " * Do not edit by hand: change the scene or scripts/hvac-lab-3d/ah/points_spec.py and run the generator again.",
        " */",
        'import type { Point, View } from "@/shared/lib/hvac-lab/kit";',
        "",
        "export const AH_VIEWS: readonly (View & { readonly picture: string })[] = [",
    ]
    for vid, label, short, alt in VIEWS:
        lines.append(f'  {{ id: "{vid}", label: "{label}", short: "{short}", alt: "{alt}", picture: "/marketing/hvac-lab/ah/{vid}-{PICTURE_REV}" }},')
    lines += ["];", "", "export const AH_POINTS: readonly Point[] = ["]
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
    write_points(path, placed, "STUB: laid out on a grid until the air handler's scene is built (points_spec.py write_stub).")


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    write_stub(os.path.join(here, "..", "..", "..", "shared", "lib", "hvac-lab", "ah", "points.ts"))
