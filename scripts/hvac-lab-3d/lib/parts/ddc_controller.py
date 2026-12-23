"""
DDC unit controller, DIN-rail: the controller in the air handler, rooftop and IntelliPak panels. Laid out to the Trane
Tracer UC600 drawing (8.50 x 4.00 x 2.17 in, 1.73 in body above the clip) [REFERENCES S29 p.4, S30 p.33]:

- top edge, left to right: the IMC connector; 24 VAC XFMR (the controller's own supply, two terminals); 24 VAC OUT;
  MBUS - +; 24 VAC OUT; +24 VDC OUT x2; LINK - + (BACnet MS/TP); IMC - +; +24 VDC; the right IMC connector;
- the second row: UI1-UI4 and UI5-UI8, each input with its common, and the P1 pressure-input header;
- the face: the UC600 badge and the brand; BO1-BO4 lights (yellow = relay energized) and the three ADDRESS rotary
  switches (x100 x10 x1); TX (green) RX (yellow) LINK ACT lights; the LINK, MBUS and IMC lights; the SERVICE button and
  the USB service-tool port;
- bottom edge: AO1/UI9 .. AO6/UI14 each with its common, "RELAYS 0.5 A MAX" BO1-BO4 (form A, two terminals each), and
  the Ethernet jack.
Each terminal is a rising-cage screw in a removable black plug: the screw on the face, the wire entry on the plug's edge.

Terminals (meter spots): XFMR_24V XFMR_COM, OUT1_24V OUT1_COM, UI1 .. UI8 and UI1C .. UI8C, AO1 .. AO6 and AO1C ..
AO6C, BO1A BO1B .. BO4A BO4B, LINK_M LINK_P, MBUS_M MBUS_P, and the PWR light.

  build(frame, pid, wired=False) -> kit.Part      frame origin: the housing's lower-left corner, on the rail side
"""
from mathutils import Vector

from . import kit
from .kit import mat

W, H, D = 215.9, 101.6, 55.0
PITCH = 5.08


def build(frame, pid="UC1", wired=False, collection=None, brand="TRANE", model="UC600"):
    p = kit.Part(pid, "ddc_uc600", frame, collection)
    housing = mat("abs_white")
    plug = mat("phenolic_black")
    grey_ink = mat("ink_grey")
    # ---------------------------------------------------------------- the housing: rail base, face, terminal decks
    p.box("base", 0, 0, 0, W, H, 24.0, housing, round=1.2, segments=2)
    p.box("face", 2.0, 22.0, 24.0, W - 4.0, 57.0, 20.0, housing, round=1.6, segments=3)
    p.box("deck_top", 0.5, 79.0, 24.0, W - 1.0, 22.0, 8.0, housing, round=1.0)
    p.box("deck_bot", 0.5, 0.5, 24.0, W - 1.0, 21.5, 8.0, housing, round=1.0)
    p.box("rail_clip", W / 2 - 8.0, -3.5, 0, 16.0, 5.0, 6.0, housing, round=0.8)
    p.box("seam", 2.0, 66.0, 43.95, W - 4.0, 0.4, 0.1, mat("hole"))
    terms = {}

    def plug_row(name, u0, v0, w0, labels, up=True, label_v=None):
        """A removable plug: one black block, a rising-cage screw per terminal on its face, the wire entries on its edge."""
        n = len(labels)
        bw = n * PITCH + 1.6
        p.box(f"plug_{name}", u0, v0, w0, bw, 8.6, 9.0, plug, round=0.6)
        for k, lab in enumerate(labels):
            u = u0 + 0.8 + PITCH * (k + 0.5)
            p.cyl(f"plug_{name}_screw_{k}", (u, v0 + 3.0, w0 + 9.0), "w", 1.5, 0.6, mat("zinc"), segments=16)
            p.box(f"plug_{name}_slot_{k}", u - 1.2, v0 + 2.8, w0 + 9.55, 2.4, 0.4, 0.1, mat("hole"))
            ev = v0 + 8.6 if up else v0
            p.box(f"plug_{name}_entry_{k}", u - 1.4, ev - (0.15 if up else 0.15), w0 + 2.2, 2.8, 0.3, 3.0, mat("hole"))
            if lab:
                terms[lab] = Vector((u, v0 + 3.0, w0 + 9.7))
                p.term(lab, tuple(terms[lab]))
        return bw

    # top row (v 92 - 101): supply and buses
    plug_row("xfmr", 18.0, 92.4, 30.0, ("XFMR_COM", "XFMR_24V"), True)
    plug_row("out1", 34.0, 92.4, 30.0, ("OUT1_COM", "OUT1_24V"), True)
    plug_row("mbus", 66.0, 92.4, 30.0, ("MBUS_M", "MBUS_P"), True)
    plug_row("out2", 82.0, 92.4, 30.0, ("OUT2_COM", "OUT2_24V"), True)
    plug_row("dc", 135.0, 92.4, 30.0, ("DC1", "DC2"), True)
    plug_row("link", 152.0, 92.4, 30.0, ("LINK_M", "LINK_P", "LINK_SH"), True)
    plug_row("imc", 174.0, 92.4, 30.0, ("IMC_M", "IMC_P", "DC3"), True)
    for u0 in (0.8, W - 10.8):
        p.box(f"imc_conn_{u0:.0f}", u0, 82.0, 30.0, 10.0, 18.0, 10.0, mat("abs_grey"), round=0.6)
        for k in range(4):
            p.box(f"imc_conn_pin_{u0:.0f}_{k}", u0 + 3.6, 84.0 + k * 3.8, 39.95, 2.8, 2.0, 0.2, mat("hole"))
    # second row (v 83 - 91): universal inputs, each signal and its common
    ui = []
    for k in range(1, 9):
        ui += [f"UI{k}C", f"UI{k}"]
    plug_row("ui1_4", 30.0, 82.6, 28.0, tuple(ui[:8]), True)
    plug_row("ui5_8", 78.0, 82.6, 28.0, tuple(ui[8:]), True)
    p.box("p1_header", 193.0, 83.0, 28.0, 10.0, 7.0, 8.0, mat("abs_white"), round=0.4)
    for k in range(3):
        p.box(f"p1_pin_{k}", 194.6 + k * 2.54, 85.6, 35.9, 0.64, 0.64, 1.2, mat("tin"))
    # bottom rows: AO/UI 9-14 with commons, the four relays, the Ethernet jack
    ao = []
    for k in range(1, 7):
        ao += [f"AO{k}", f"AO{k}C"]
    plug_row("ao1_3", 26.0, 11.8, 28.0, tuple(ao[:6]), False)
    plug_row("ao4_6", 66.0, 11.8, 28.0, tuple(ao[6:]), False)
    bo = []
    for k in range(1, 5):
        bo += [f"BO{k}A", f"BO{k}B"]
    plug_row("bo", 138.0, 1.6, 28.0, tuple(bo), False)
    p.box("rj45", 196.0, 9.0, 24.0, 14.0, 12.0, 13.0, mat("tin"), round=0.6)
    p.box("rj45_mouth", 198.0, 8.95, 27.0, 10.0, 0.2, 8.0, mat("hole"))
    # ---------------------------------------------------------------- silk: every group's legend, printed on the decks
    leg = (("24 VAC XFMR", 24.0, 90.6), ("24 VAC OUT", 40.0, 90.6), ("MBUS  -  +", 72.0, 90.6), ("24 VAC OUT", 88.0, 90.6),
           ("+24 VDC OUT", 141.0, 90.6), ("LINK  -  +", 160.0, 90.6), ("IMC  -  +", 182.0, 90.6))
    for k, (body, u, v) in enumerate(leg):
        p.text(f"leg_top_{k}", body, (u, v, 32.05), 1.05, grey_ink, extrude=0.01, font=kit.font("bold"))
    for k in range(8):
        u = (30.0 if k < 4 else 78.0) + 0.8 + PITCH * (2 * (k % 4) + 1)
        p.text(f"leg_ui_{k}", f"UI{k + 1}", (u, 80.9, 32.05), 1.05, grey_ink, extrude=0.01, font=kit.font("bold"))
    for k in range(6):
        u = (26.0 if k < 3 else 66.0) + 0.8 + PITCH * (2 * (k % 3) + 0.5)
        p.text(f"leg_ao_{k}", f"AO{k + 1}/UI{k + 9}", (u + 1.6, 21.3, 32.05), 0.95, grey_ink, extrude=0.01, font=kit.font("bold"))
    for k in range(4):
        u = 138.0 + 0.8 + PITCH * (2 * k + 1)
        p.text(f"leg_bo_{k}", f"BO{k + 1}", (u, 11.4, 32.05), 1.05, grey_ink, extrude=0.01, font=kit.font("bold"))
    p.text("leg_relays", "RELAYS 0.5 A MAX", (158.0, 14.2, 32.05), 1.05, grey_ink, extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- the face
    p.text("badge", model, (5.0, 73.5, 44.05), 2.6, grey_ink, align="LEFT", extrude=0.01, font=kit.font("bold"))
    p.cyl("brand_mark", (W / 2 - 14.0, 71.0, 44.0), "w", 3.0, 0.15, mat("ink_red"), segments=24)
    p.text("brand", brand, (W / 2, 70.0, 44.05), 3.2, mat("ink_black"), extrude=0.02, font=kit.font("bold"))
    # BO lights and the address switches in their window
    p.box("addr_window", 5.0, 25.0, 43.9, 42.0, 36.0, 0.2, mat("abs_grey"), round=1.2)
    for k in range(4):
        p.cyl(f"bo_led_{k}", (12.0 + k * 9.0, 56.0, 44.0), "w", 1.1, 0.8, mat("glass_led_amber"), segments=12)
        p.text(f"bo_led_lbl_{k}", f"BO{k + 1}", (12.0 + k * 9.0, 59.4, 44.15), 1.0, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    p.text("addr_lbl", "ADDRESS", (26.0, 49.0, 44.15), 1.2, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    for k, lab in enumerate(("x100", "x10", "x1")):
        u = 14.0 + k * 12.0
        p.cyl(f"addr_{lab}", (u, 37.0, 44.0), "w", 4.2, 1.6, mat("abs_black"), segments=24)
        p.box(f"addr_{lab}_slot", u - 0.5, 33.6, 45.55, 1.0, 6.8, 0.2, mat("zinc"))
        p.text(f"addr_{lab}_lbl", lab, (u, 29.5, 44.15), 1.1, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    # comms lights, service button, USB
    for k, (lab, col) in enumerate((("TX", "glass_led_green"), ("RX", "glass_led_amber"), ("LINK", "glass_led_green"), ("ACT", "glass_led_amber"))):
        p.cyl(f"led_{lab}", (W - 18.0, 62.0 - k * 4.2, 44.0), "w", 1.0, 0.8, mat(col), segments=12)
        p.text(f"led_lbl_{lab}", lab, (W - 21.5, 61.6 - k * 4.2, 44.15), 1.0, mat("ink_black"), align="RIGHT", extrude=0.01, font=kit.font("bold"))
    for k, lab in enumerate(("LINK", "MBUS", "IMC")):
        p.cyl(f"bus_led_{lab}", (W - 18.0 + k * 5.0, 64.8, 44.0), "w", 0.9, 0.8, mat("glass_led_green"), segments=12)
    p.cyl("pwr_led", (W - 8.0, 64.8, 44.0), "w", 1.1, 0.8, mat("glass_led_green"), segments=12)
    p.term("PWR", (W - 8.0, 64.8, 45.0), kind="light")
    p.cyl("service_btn", (W - 7.0, 53.0, 44.0), "w", 1.8, 1.0, mat("abs_black"), segments=16)
    p.text("service_lbl", "SERVICE", (W - 7.0, 56.0, 44.15), 0.9, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    p.box("usb", W - 22.0, 27.0, 43.5, 12.0, 11.0, 0.8, mat("tin"), round=0.6)
    p.box("usb_mouth", W - 20.5, 28.5, 44.25, 9.0, 8.0, 0.1, mat("hole"), round=0.6)
    p.text("usb_lbl", "SERVICE TOOL", (W - 16.0, 40.0, 44.15), 0.9, mat("ink_black"), extrude=0.01, font=kit.font("bold"))
    # ---------------------------------------------------------------- wiring
    if wired:
        def land(lab, colour, up, g=1.6, num=None, reach=40.0, spread=0.0):
            t = terms[lab]
            sv = 1 if up else -1
            entry = Vector((t.x, t.y + sv * 5.6, t.z - 6.2))
            p.ferrule(f"fer_{lab}", entry + Vector((0, sv * 9.8, 0)), "-v" if up else "v", g, colour="grey" if g < 1.9 else "black")
            s0 = entry + Vector((0, sv * 10.0, 0))
            if num:
                p.sleeve(f"num_{lab}", s0 + Vector((0, sv * 1.0, 0)), "v" if up else "-v", g, num)
            p.wire(f"w_{lab}", [s0, s0 + Vector((0, sv * 14, 1)), s0 + Vector((spread, sv * reach, 3)), s0 + Vector((spread * 1.6, sv * (reach + 40), 0))], g, colour)
        land("XFMR_24V", "red", True, 2.0, "24V", 30)
        land("XFMR_COM", "blue", True, 2.0, "COM", 30, -4)
        # UI1: discharge-air sensor on 18/2 (two conductors); UI2 likewise; leads numbered with their points
        for k, (lab, col) in enumerate((("UI1", "white"), ("UI1C", "black"), ("UI2", "white"), ("UI2C", "black"))):
            land(lab, col, True, 1.3, None, 26, (k - 1.5) * 2.0)
        for k, lab in enumerate(("BO1A", "BO1B", "BO2A", "BO2B")):
            land(lab, "red", False, 1.6, f"{300 + k}", 26, (k - 1.5) * 3.0)
        for k, (lab, col) in enumerate((("AO1", "white"), ("AO1C", "black"))):
            land(lab, col, False, 1.3, None, 24, k * 2.0)
        land("LINK_P", "white", True, 1.3, None, 28, 4)
        land("LINK_M", "blue", True, 1.3, None, 28, 2)
    return p
