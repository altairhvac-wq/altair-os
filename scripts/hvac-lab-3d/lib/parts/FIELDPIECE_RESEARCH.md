# Fieldpiece instrument research for the HVAC Lab (SC680, SDMN6, JL3PC, ST4)

Researched 2026-12-23. Every fact cites its source. **[photo]** means I read it off an official
Fieldpiece product photo or manual drawing, not from text. **UNCONFIRMED** means no source stated
it. Do not treat those items as fact.

## Sources

| Key | Document | URL |
|---|---|---|
| S1 | SC680 Operator's Manual v19 (10/2025), official | https://resources.fieldpiece.com/wp-content/uploads/2025/10/Opman-SC680-v19.pdf |
| S2 | SC680 flyer v02 (05/2026), official, with a full-colour product photo | https://resources.fieldpiece.com/wp-content/uploads/2026/05/US_SC680_Flyer_v02.pdf |
| S3 | SC680 product page, fieldpiece.com | https://www.fieldpiece.com/?p=1068 |
| S4 | SDMN6 Operator's Manual v14 (2014), official | https://resources.fieldpiece.com/wp-content/uploads/2020/11/Opman-SDMN6-v14_.pdf |
| S5 | SDMN6 box/brochure (2014), with a full-colour product photo | https://assets.testequity.com/te1/Documents/pdf/Fieldpiece/Fieldpiece_SDMN6_Brochure_0424.pdf |
| S6 | SDMN6 product page, fieldpiece.com | https://www.fieldpiece.com/?p=1050 |
| S7 | JL3PC Operator's Manual v23 (10/2025), official | https://resources.fieldpiece.com/wp-content/uploads/2025/10/Opman-JL3PC-v23.pdf |
| S8 | JL3PC box/brochure v20 (2019), with a colour photo | https://assets.testequity.com/te1/Documents/pdf/Fieldpiece/Fieldpiece_JL3PC_Brochure_0424.pdf |
| S9 | JL3PC product page, fieldpiece.com | https://www.fieldpiece.com/?p=1063 |
| S10 | ST4 product page, fieldpiece.com | https://www.fieldpiece.com/?p=1035 |
| S11 | Retailer listings for ADLS2 / ATB1 (Supplyhouse, GT Sanders) | https://www.supplyhouse.com/Fieldpiece-ATB1-ATB1-K-Type-Thermocouple , https://www.gtsanders.com/Product/FPADLS2 |

The SC680 manual and flyer are both current and official, so the SC480 and SC420 were not needed.

---

# 1. Fieldpiece SC680 Job Link System Power Clamp Meter

## 1.1 Size, weight, overall shape

- **Dimensions: 301.5 mm (H) x 79.5 mm (W) x 50.0 mm (D).** The flyer rounds this to 11.9" x 3.1" x 2.0" (302 x 80 x 50 mm). [S1 p.33, S2, S3]
- **Weight: about 480 g, including the battery.** [S1 p.33, S3]
- **Jaw opening: 1.2 in (30 mm).** [S1 p.14]
- **Layout from top to bottom** [photo S2, S1 cover]:
  1. Grey clamp jaw
  2. Yellow head, where the jaw meets the body, with "Fieldpiece" in black italic
  3. A thin red seam line across the body
  4. A small red LED window
  5. Round rotary dial
  6. Six-button keypad
  7. "SC680" in black italic
  8. Large dual-line LCD
  9. Label block
  10. Two thermocouple slots (T1, T2)
  11. TEMP slide switch between the two banana jacks, at the bottom
- **Jaw shape** [photo S2]:
  - Grey, two-part jaw with a teardrop/oval window, taller than it is wide and pointed at the top.
  - The jaws meet at the top in an overlapping, beak-like tip. Each jaw tip has a small square badge with a lightning bolt.
  - Moulded text, left jaw face: "CAT.IV 600V / CAT.III 1000V".
  - Moulded text, right jaw face: "600A~ / 600A⎓ / +" (the + marks the DC current direction).
  - A grey trigger lever sticks out on the LEFT side, below the jaw, at the shoulder of the head.
  - A grey ridged vertical tab sits on the RIGHT outer edge of the jaw. **UNCONFIRMED**: what it does.
- **Swivel head:** "swivel head AAC clamp" [S1 p.6, S3]. The flyer calls it an "AC/DC swivel clamp" [S2]. **UNCONFIRMED**: the rotation angle and where the pivot sits.
- **LED light in the jaw:** "powerful LED built into the clamp jaw" [S1 p.6]. **UNCONFIRMED**: where it sits and its colour.
- **Body taper** [photo S2]:
  - The head is the widest part, about 80 mm across the jaw. This is the 79.5 mm W in the spec.
  - Below the "Fieldpiece" logo the body narrows to a roughly parallel handle of about 52-56 mm (estimated from the photo).
  - The handle is slightly waisted around the keypad and LCD, and the bottom edge is rounded.
  - **UNCONFIRMED**: there is no dedicated textured grip zone. You hold the meter on the handle between the dial and the jacks.
- **Back** [S1 p.6, p.31; S3]:
  - Heavy-duty magnet on a magnet strap.
  - Test-lead storage in the back case.
  - Single test-lead holder.
  - Battery cover held by screws "A and B". The T1 and T2 temperature calibration pots and a J1-J2 factory switch sit under the battery cover. [S1 p.21]
  - **UNCONFIRMED**: colour of the back.
- **INRUSH button is on the RIGHT SIDE of the meter**, not on the front keypad: "Press INRUSH on the right side of meter" [S1 p.15].
- **No rubber boot/holster.** The body itself is the coloured shell [photo S2]. The supplied case is the **ANC7 Protective Padded Case** [S1 p.7]. **UNCONFIRMED**: ANC7 colour.

### Estimated feature heights (from the S2 photo, scaled to 301.5 mm; measured from the bottom edge; ±5 mm)

| Feature | Height from bottom (mm) |
|---|---|
| Jaw tip (top) | ~301 |
| Jaw window (inner) | ~195-260, about 40 mm wide x 60 mm tall inside |
| "Fieldpiece" logo | ~173 |
| Red seam line | ~163 |
| Red LED window | ~152 |
| Dial centre | ~124 (dial face about 41 mm diameter) |
| Keypad (2 rows) | ~79-99 |
| "SC680" text | ~76 |
| LCD window | ~39-72 (about 46 mm wide x 33 mm tall) |
| Label block / T1, T2 slots | ~25-36 |
| Banana jacks | ~17 (centres about 20 mm apart, estimated) |

## 1.2 Colours

All from the official flyer photo [photo S2] unless another source is cited.

| Part | Colour |
|---|---|
| Body / shell | **Fieldpiece yellow.** Saturated, slightly warm yellow, glossy-satin plastic. Suggested sRGB ~#F5C400 to #FFCC00 (**UNCONFIRMED** exact value). |
| Clamp jaws | **Mid grey,** matte. Approx #8E9093. |
| Trigger lever and right-side jaw tab | Same mid grey as the jaw. |
| Seam line at the jaw/body join | Thin **red** line. |
| LED window under the logo | **Red** lens. |
| Dial face | **Yellow** (same as the body) inside a slightly raised yellow ring. Black divider lines. All legends **black, bold**. |
| OFF segment | **Solid black wedge** with **white "OFF"** text at 12 o'clock. |
| Selector knob | **Light grey** (#B8BABC-ish) with a long pointer bar. |
| Keypad buttons | **Light/mid grey** rubber keys with **black** legends. The "ZERO ADC" and "°F °C" secondary labels are **black text printed on the yellow body** above the keys. |
| Model text "SC680" | **Black, bold italic.** |
| LCD backlight | **Blue.** "Backlight: 5 minute duration with auto-off, blue color" [S1 p.33]. In the photo the lit LCD is sky/cyan blue (#5FB4E6-ish) with **dark navy/black segments**. |
| Dial illumination | The backlight button also lights the selector dial [S1 p.31]. **UNCONFIRMED**: light colour. |
| Label block | Yellow body with black text: "TRUE RMS  JOB LINK® METER / CAT III 1000V / CAT IV 600V", "TYPE K  MAX 30V" with a warning triangle, "MAX 750VAC / 1000VDC". |
| T1 / T2 slots | Black-outlined rectangular slots. The two contact openings inside each show **red/orange**. |
| COM jack | Black-ringed socket. Label **"COM" in white on a black tag**. Pin label "L1". |
| + jack | Black outer ring with a **red inner ring/sleeve**. Label **"+" in white on a red tag**. Pin labels "L2 / L3". |
| TEMP slide switch | **White/light grey** slider in a dark slot, labelled "TEMP". |
| Body logo "Fieldpiece" | **Black, bold italic.** |

## 1.3 Rotary dial: every position, clockwise from OFF

Source: the "Measurements Dial" drawing [S1 p.8], confirmed by the colour photo [S2] and the text of
S1 pp.12-24. OFF is at 12 o'clock. There are 12 positions in total, roughly every 30°.

| # | Clock position (approx.) | Exact legend on the dial | Functions in that position | SELECT cycles |
|---|---|---|---|---|
| 0 | 12:00 | **OFF** (white text on a black wedge) | Power off | - |
| 1 | ~1:00 | **Hz / 100AAC / VAC** (three stacked lines: "Hz", "100AAC" with "100" small, "VAC" with "AC" small caps) | VAC through the leads, AAC 100 A range through the clamp, Hz through the clamp, Inrush | Yes. Default is VAC (lower display). SELECT once: AAC on top, VAC below. SELECT twice: Hz on top, VAC below [S1 p.14] |
| 2 | ~2:00 | **Hz / 600AAC / VAC** | Same as #1 on the 600 A range | Yes, same as #1 |
| 3 | ~3:00 | **VDC / ADC** (two lines) | VDC through the leads (lower display). ADC through the clamp | Yes. SELECT shows ADC on top with VDC below [S1 p.12] |
| 4 | ~4:00 | **Hz %** ("Hz" with a "%" offset below right) | Frequency through the leads, duty cycle | **UNCONFIRMED**: that SELECT toggles Hz and % (likely) |
| 5 | ~5:00 | **µADC** | Microamps DC (flame rectification) | - |
| 6 | ~6:00 | **L1L2 / L1L3** | Phase rotation test | SELECT starts a new test once one finishes [S1 p.26] |
| 7 | ~7:00 | **°F°C / T1-T2** | Dual temperature T1, T2, T1-T2 | Yes. SELECT once: T1 top, T1-T2 bottom. Again: T2 top, T1-T2 bottom. **Hold SELECT 1 s** toggles °F/°C [S1 p.20] |
| 8 | ~8:00 | **MFD** | Capacitance | - |
| 9 | ~9:00 | **NCV** | Non-contact voltage | - |
| 10 | ~10:00 | **diode symbol + continuity symbol / Ω** (diode "→|" and a beeper "•)))" on one line, "Ω" below) | Resistance, continuity, diode | Yes. SELECT once: continuity. Twice: diode [S1 p.18-19] |
| 11 | ~11:00 | **W** | Power: W, VAr, VA, W DC, PF | Yes. SELECT cycles Active W, Reactive VAr, Apparent VA, DC W. PF stays on top [S1 p.22] |

Notes:
- There are no LoZ, VAC-only, or separate AAC/VAC positions. Voltage and clamp current share positions 1-3.
- Manual ranging (RANGE) works in VAC, VDC, Hz, MFD, W and Ω [S1 p.31].
- Wireless can be switched on in any position except L1L2 and NCV [S1 p.29].
- With the knob on °F°C, do not apply more than 30 V to the thermocouple or jacks [S1 p.5].
- Temperature needs the **TEMP slide switch moved to the RIGHT**. That switch physically blocks the banana jacks, which is why "Temperature switch prevents leaving thermocouple plugged in while measuring voltage" [S1 p.2, p.7].

## 1.4 Buttons

Source: "Buttons" page [S1 p.9] and Functions page [S1 pp.30-31]. Positions are from the photo [S2]
and the cover drawing [S1 p.1].

Front keypad: two rows of three, just below the dial. Keys are trapezoid/rounded-rectangle shaped and
angled slightly inward toward the centre.

```
   [Wireless ON/OFF]    (°F °C)        (ZERO ADC)
                       [ Select ]      [  ☀  ]
   [   Range   ]                       [ H/M/m ]
```

More precisely:
- Top-left: **Wireless ON/OFF**.
- Top-right: **☀** (backlight sun icon) with "ZERO ADC" printed above it.
- Centre, larger and spanning both rows: **Select**, with "°F °C" printed above it.
- Bottom-left: **Range**.
- Bottom-right: **H/M/m**.

| Key | Legend | Press | Long press / other |
|---|---|---|---|
| Backlight | ☀ (sun icon); "ZERO ADC" printed above | Lights the display and the selector dial. The light stays on for 5 minutes, and pressing again turns it off | Hold 1 s to zero Amps DC |
| Inrush | **INRUSH** (on the right SIDE of the meter) | Turns on Inrush AAC capture. Press again to clear the captured reading | Hold 2 s to exit [S1 p.15] |
| Wireless | **Wireless ON/OFF** | Toggles Bluetooth to the Job Link app. Wait 3 s before turning the dial so the setting saves | - |
| Hold/Max/min | **H/M/m** | Cycles HOLD, MAX, MIN, then real-time (MAXMIN). Also logs a measurement to Job Link | Hold 1 s to clear and exit |
| Range | **Range** | Turns off autoranging and steps through ranges manually | Hold 1 s to return to auto. Hold while switching on to disable APO |
| Select | **Select**; "°F °C" printed above | Cycles the values shown in the current dial position | Hold 1 s in the temperature position to toggle °F/°C. Hold while switching on to toggle the high-voltage beeper ("Beep On" / "Beep Off") |

## 1.5 LCD

From the "Display Icons" page and the full-segment drawing [S1 pp.10-11], plus specs [S1 p.33].

- **10,000-count dual display** [S1 p.33, S3].
- **Two stacked lines, each with four full 7-segment digits** ("8.8.8.8"). Each line has three decimal points and a leading minus sign.
- **Segment style:** classic 7-segment with slight italic slant and chunky segments. Dark segments on a blue backlight [photo S2].
- **Over-range:** "OL" or "-OL" [S1 p.33].
- **Measurement rate:** 3.3 readings/s [S1 p.33].
- **Low battery:** battery icon blinks, "bAtt" shows, then the meter powers off [S1 p.31, p.33].
- **Auto power off:** about 30 minutes. The APO icon shows while enabled [S1 p.30].

**Where each annunciator sits on the full-segment layout** [S1 p.11]:

Top strip (above line 1), left to right:
- Continuity "•)))"
- Diode "→|"
- **INRUSH**
- **L1 L2 L3**
- Wireless "((•))" with **ON**

Left of line 1:
- **T2 T1**
- Minus sign
- **AC**
- **DC**

Right of line 1, stacked:
- **°C °F**
- **PF**
- **µA %**
- **Hz**

Left of line 2:
- **T1-T2**
- High-voltage lightning bolt
- Minus sign
- Manual-range icon (a dot in a circle)

Right of line 2, stacked:
- **°C °F**
- **kW**
- **mVAr**
- **nµmF**

Bottom strip:
- **APO** with the battery bar-graph icon at the left
- **HOLD MAX MIN**
- **M K Ω Hz** at the right

In the S2 photo, a battery icon and a wireless signal-strength icon also appear at the top right.

Full icon list [S1 p.10]:
- Battery life monitor
- APO
- High voltage warning (>30 VAC/VDC)
- Manual ranging
- HOLD, MAX, MIN
- INRUSH
- Wireless ON
- W, PF, VAr, VA
- T1, T2, T1-T2
- °F, °C
- Continuity, diode
- Hz, %, Ω, F, µA
- n, µ, m, k, M
- AC, DC

**What the LCD shows in each mode** (from S1 text):

| Mode | Top line | Bottom line | Notes |
|---|---|---|---|
| VAC (pos 1/2, default) | **UNCONFIRMED** (probably blank) | VAC, "AC" | SELECT adds AAC, then Hz, on top |
| AAC (SELECT x1) | AAC, "AC" | VAC | 100 A or 600 A range |
| Hz clamp (SELECT x2) | Hz | VAC | |
| Inrush | Captured starting amps (100 ms window), INRUSH icon | VAC | Needs more than 2 A (100 A range) or 20 A (600 A range) |
| VDC / ADC | ADC after SELECT | VDC, "DC" | Hold ☀ 1 s to zero ADC |
| µADC | **UNCONFIRMED** which line | µA, "DC" | |
| Phase rotation | "L1L2" blinks, then "L3" blinks, then **"L123"** (forward) or **"L321"** (reversed); **"Err"** on fault or timeout | Line voltage held | Step 2 must happen within 5 s of step 1 |
| Temperature | T1 | T2, or T1-T2 after SELECT | Defaults to °F. The meter beeps when a thermocouple is plugged in and double-beeps when one is pulled out |
| Capacitance | Value in nF/µF/mF; **"dIS.C"** if the cap is still charged | - | |
| NCV | Segment bar graph plus the red LED. The beep speeds from intermittent to continuous | - | |
| Ω / continuity / diode | Ω value. Continuity beeps and lights the GREEN LED below 30 Ω. Diode shows the forward voltage and "OL" in reverse | - | |
| Power (W) | **PF** | W / VAr / VA / W DC, depending on SELECT | Shown as kW |
| High voltage over 30 V (any mode) | Lightning icon, beep, **red LED** | | |

## 1.6 Input jacks (bottom)

From the photo [S2] and S1 p.7 and p.24.

- **2 banana jacks:**
  - Left: **COM**, black tag, also marked **L1** for phase rotation.
  - Right: **"+"**, red tag, also marked **L2 / L3**. The manual text also calls it the "V" port.
- **No separate µA or 10 A jack.** µADC uses the same + / COM jacks [S1 p.16].
- **TEMP slide switch** between the jacks. Slide it right to uncover the thermocouple inputs.
- **2 Type K thermocouple slots, T1 (left) and T2 (right),** in a row above the banana jacks. Marking: "TYPE K  MAX 30V" with a warning triangle.
- Under the jacks: ground symbol, warning triangle, "MAX 750VAC / 1000VDC".

## 1.7 Supplied leads and probes

From S1 p.7 and S3.

- **ADLS2 deluxe silicone test-lead kit:**
  - Gold-plated, removable probe tips with removable safety caps [S1 p.33].
  - The removable tips also connect Fieldpiece accessory heads.
  - Silicone insulation, max 302°F [S11].
  - Colours: **red and black** by the standard convention. The manual says "black common lead" and "red test lead" [S1 p.4]. **UNCONFIRMED**: the exact shade and the colour of the tips.
- **ASA2 alligator clips:** slide onto the probe tips. **UNCONFIRMED**: colours (presumably red/black).
- **RCT2 Molex probe tips:** thin tips for small Molex connectors on mini-split boards.
- **2 x ATB1 Type K bead thermocouples:**
  - Bead tip, 400°F continuous (482°F one-time) [S11].
  - The ST4 page calls them "wrap-tab bead thermocouples" [S10].
  - Flat Type K mini plug. **UNCONFIRMED**: plug colour (Type K mini plugs are usually yellow under the ANSI code).
- 2 Velcro straps, used to hold an ATB1 bead against a pipe.
- One 9 V battery (not installed). Power is 9 V (NEDA 1604 / 6F22), about 100 h typical with no wireless and no backlight [S1 p.33].

## 1.8 Measurement specifications

From S1 pp.12-25 and p.33. Accuracy is ±(% of reading + digits) at 23°C ±5°C.

| Function | Ranges | Resolution | Accuracy | Other |
|---|---|---|---|---|
| VAC True RMS (50-400 Hz) | 1000 mV, 10 V, 100 V, 750 V | 0.1 mV | ±(1.5%+10) at 50-60 Hz; ±(2.0%+10) at 60-400 Hz | Low-pass filter >1 kHz; crest factor ≤3; Zin 5 MΩ; Hi-V indicator >30 V; minimum input >20 digits |
| VDC | 1000 mV, 10 V, 100 V, 1000 V | 0.1 mV | ±(0.5%+5) | Zin 5 MΩ |
| NCV | 24-600 VAC (50-60 Hz) | - | - | Bar graph, red LED, beeper |
| AAC True RMS (50-60 Hz) | 100 A, 600 A (separate dial positions) | 0.01 A | ±(2.5%+15) 100 A; ±(2.0%+10) 600 A | Crest factor ≤3; jaw 30 mm |
| Hz through the clamp | 10-400 Hz | 0.1 Hz | ±(0.1%+5) | Needs >7 A (10-100 Hz) or >20 A (100-400 Hz) on 100 A; >25 A on 600 A |
| Inrush AAC | 100 / 600 A | - | - | 100 ms capture window |
| ADC (clamp) | 100 A, 600 A | 0.01 A | ±(2.5%+15) 100 A; ±(2.0%+10) 600 A | Zero with ☀ held 1 s |
| µADC | 1000 µA | 0.1 µA | ±(1.0%+5) | Burden 5 V |
| Hz through the leads | 100 Hz, 1000 Hz, 10 kHz, 100 kHz, 1000 kHz | 0.01 Hz | ±(0.1%+5) | Sensitivity >3.5 Vrms |
| Duty cycle | 5-95% (40 Hz-1 kHz), 10-90% (1-10 kHz), 20-80% (10-20 kHz) | 0.1% | ±(2%+10) at 5 V logic | |
| Capacitance (MFD) | 10 nF, 100 nF, 1000 nF, 10 µF, 100 µF, 1000 µF, 10 mF | 0.01 nF | ±(3%+15) 10 nF; ±(3%+5) 100 nF-1000 µF; ±(5%+5) 10 mF | "dIS.C" if charged. **UNCONFIRMED**: measuring time (not stated) |
| Resistance | 100 Ω, 1000 Ω, 10 kΩ, 100 kΩ, 1000 kΩ, 10 MΩ, 50 MΩ | 0.01 Ω | ±(1.0%+15) 100 Ω; ±(1.0%+5) 1 k-100 k; ±(1.5%+5) 1000 k; ±(3.0%+5) 10-50 MΩ | Open-circuit voltage -1.1 VDC typical (-3.2 V on the 100 Ω range) |
| Continuity | 100 Ω | 0.01 Ω | - | Beep plus green LED below 30 Ω; 100 ms response |
| Diode | - | - | ±(1.5%+5) | Test current about 0.8 mA; open-circuit 3.2 VDC; beep below 0.05 V; green LED; "OL" in reverse |
| Temperature (T1, T2, T1-T2) | -58 to 2372°F (-50 to 1300°C) | 0.1° | ±1°F 32-120°F after field calibration; ±(1%+2°F) 32-932°F; ±(2%+6°F) outside that | Type K; 30 V overload |
| Active power W | 1000 W, 10 kW, 100 kW, 450 kW | 0.1 W | ±(5.0%+5) >10 A | Works over 2-600 A and 80-750 VAC |
| Reactive VAr / Apparent VA | 1000-450 k | 0.1 | ±(5%+5) | |
| DC power W | 1000 W - 600 kW | 0.1 W | ±(5%+5) >10 A | |
| Power factor | -1.00 to -0.30, 0.30 to 1.00 | 0.01 | ±(5.0%+5) >10 A | Shown on the top line |
| Phase rotation | 80±5 VAC to 600 VAC, 50-80 Hz | 0.1 V | ±(1.5%+10) | Shows L123 / L321 / Err |

More facts:
- **True RMS** applies to VAC and AAC [S1, S3].
- **There is no LoZ mode**: it is not mentioned anywhere in S1 or S3.
- Wireless: BLE, 2.4 GHz, up to 1000 ft (305 m) line of sight [S1 p.29, S2].
- Safety rating: CAT IV 600 V / CAT III 1000 V [S1, S2].

---

# 2. Fieldpiece SDMN6 Dual Port Manometer and Pressure Switch Tester

The SDMN6 is still listed as current on fieldpiece.com, and no replacement is named [S6].

- **Shape** [photo S5]:
  - Tall handheld, roughly 2.3:1 height to width.
  - **Yellow** front face set into a **dark grey/black rubber boot** that wraps the sides and back. The brochure lists a "Rugged rubber boot" [S5].
  - The body pinches in slightly at the waist below the keypad, like a dog-bone or hourglass.
  - Three ports stick up from the top edge:
    - **P1** (left): metal barb.
    - **PUMP** (centre): a **yellow** plastic nipple.
    - **P2** (right): metal barb.
  - Magnetic hanger on the back [S5].
- **Size and weight: UNCONFIRMED.** Retailers give inconsistent figures (about 11.5 x 6.5 x 3 in and about 1.9 lb, which looks like packaging).
- **Colours** [photo S5]:
  - Yellow face; dark grey/black boot.
  - Light grey rubber keys with black legends.
  - Black printed text on yellow: "P1 PUMP P2", "Dual Port Manometer and Pressure Switch Tester", the Fieldpiece logo, "SDMN6".
  - **Blue backlit LCD** with dark segments.
- **Ports and jacks** [S4]:
  - P1 and P2 take 4.5-8 mm ID tubing.
  - PUMP takes 5 mm (3/16") ID tubing.
  - **2 banana jacks** for the pressure-switch continuity leads. **UNCONFIRMED**: where they sit, probably the bottom edge.
- **Two small LEDs** under the LCD [photo S5, S4]:
  - Left: **PUMP** (blinks when the pump is on, per the display legend).
  - Right: **CLOSED**, red, lights when the switch closes. It blinks rapidly if the switch is faulty.

**Buttons, top to bottom** [photo S5; functions from S4 pp.4-5]:

| Row | Left key | Right key |
|---|---|---|
| 1 | **P1/P2** ("AUTO-OFF" printed below) | **Power/backlight** (sun icon), "PRESS FOR 1 SECOND" |
| 2 | **TEST**, wide centre key | |
| 3 | **▲** (pump speed up, "InC") | **HOLD** |
| 4 | **▼** (pump speed down, "dEC") | **UNIT** ("BATTERY CHECK" printed below) |
| 5 | **ZERO**, wide centre key ("PRESS FOR 1 SECOND") | |

What each key does [S4]:
- **Power/backlight:** hold 1 s for power; press to toggle the backlight.
- **P1/P2:** selects which port shows on the top line. Hold it while powering on to disable APO.
- **TEST:** enters switch-test mode and starts the pump after a warm-up. Press again to stop.
- **▲ / ▼:** change pump speed. Holding the key changes it faster.
- **HOLD:** freezes the reading. In TEST mode it enters auto-capture, and HOLD blinks until the switch changes state.
- **UNIT:** cycles inWC, mmWC, mbar, psi. Hold it to show % battery.
- **ZERO:** hold 1 s to zero both P1 and P2.

**Display** [S4 p.4, photo S5]:
- Two lines: a large top line showing P1 or P2, and a smaller bottom line showing **P1-P2**. In test mode the bottom line shows "InC" or "dEC".
- A small arrow under the LCD points to "P1" or "P2" to show which port is on top.
- Annunciators:
  - APO
  - HOLD (solid when held, blinking in auto-capture)
  - Pump-on indicator (blinks)
  - Leads continuity indicator
  - Pump speed limit
  - Low battery
  - Unit label (inWC / mmWC / mbar / psi)
- Over-range shows "OL" / "-OL".

**Specifications** [S4 p.6, S5]:
- Range: **-60.0 to +60.0 inWC**. Resolution: **0.01 inWC**.
- Accuracy in each unit:
  - inWC: ±0.02 on 0 to ±2.00, ±1.5% FS above that.
  - mmWC: ±0.5 on 0 to ±51.0, ±1.5% FS up to ±1500.
  - mbar: ±0.05 on 0 to ±5.00, ±1.5% FS up to ±150.0.
  - psi: ±0.001 on 0 to ±0.07, ±1.5% FS up to ±2.000.
- Pressure-switch test range: about -0.10 to -5 inWC [S5].
- Maximum pressure: 900 inWC (17.4 psi). Above that the sensors are damaged.
- APO after 15 min.
- 9 V battery: 200 h as a manometer only; 12 h of switch testing.

**Accessories** [S5, S6]:
- 3 hoses with a Y-splitter (the manual mentions 2 yellow hoses plus a white hose to the switch)
- 2 hoses with brass screw fittings
- 2 static pressure probes (ASP2). Red arrows on the probes point into the airflow [S4 p.7].
- Quick-connect leads
- Pump bleed accessory
- Slide-on gas adapter (5/16" to 3/16")
- ANC1 soft case

---

# 3. Fieldpiece JL3PC Job Link Premium Pipe Clamp Probe (wireless)

- **Shape** [photo S8, S7 cover]:
  - Spring clamp shaped like a large clothes-peg or alligator clip, with a **narrow, pointed "needle-nose" jaw** [S9].
  - The upper arm is a long handle with a **black rubberized grip pad** embossed "Fieldpiece". This pad is also the "top rubberized battery cover", held by a single screw [S7].
  - The lower arm is a shorter **yellow** lever with a ribbed underside.
  - A metal pivot pin sits at the hinge.
  - **Pipe diameters are etched into the sides of the clamp** [S7].
  - Metal Rapid Rail contacts sit at the jaw tip.
- **Colours** [photo S8]:
  - Body: **Fieldpiece yellow**.
  - Grip / battery cover: **black** rubber.
  - Jaw-tip contacts: **silver metal**.
  - A small round **power button** sits on the yellow body where the grip ends.
- **Suction/liquid indicator switch:** **blue = suction (low side)**, **red = liquid (high side)** [S7 p.6, S8].
- **Display: NONE.** The JL3PC has no LCD. Readings go only to the Job Link app (or SM380V/SM480V manifolds) [S7, S9].
- **Feedback** [S7]:
  - One LED plus a beeper.
  - Green slow blink: normal.
  - Yellow blink plus a double beep: open thermocouple circuit (poor pipe contact).
  - Green plus a single beep: circuit closed.
  - Red slow blink: battery low.
  - Solid green: logging setup. Blue slow blink: waiting for the logging start time.
- **Button:** a single power button. Hold 1 s for on/off. Tap twice to toggle APO. Hold 5 s to enter data-logging mode [S7].
- **Specifications** [S7]:
  - Range: -50 to 257°F (-46 to 125°C).
  - Accuracy: ±1.0°F (±0.6°C).
  - Stabilization: about 3 s.
  - Pipe size: 1/4" to 1-3/8" OD (6.4-34.9 mm), electrically conductive pipe only.
  - Sensor: Rapid Rail Type K. The pipe itself completes the junction.
  - Power: 2 x AAA, about 150 h.
  - APO after 2 h.
  - Weight: 150 g (0.33 lb).
  - Water resistance: IP54 in manual v23. The brochure says "Designed to IP55" [S8].
  - Wireless: 1000 ft (305 m) in manual v23. The 2019 brochure says 350 ft [S8].
- **Dimensions: UNCONFIRMED.**

### Alternative with a display: ST4 Dual Temperature Meter (brief)

[S10]
- **3.5-digit, 2000-count LCD** showing T1, T2 and T1-T2. Over-range shows "OL" / "-OL".
- Separate **MIN/MAX** and **HOLD** buttons. °F/°C selection.
- **Two front-face calibration pots.**
- An LED shows when a probe is disconnected.
- Two Type K inputs.
- Range: -58 to 2000°F (-50 to 1300°C). Resolution: 0.1°.
- Accuracy:
  - ±(0.3%+2°F) from 32 to 1100°F.
  - ±4°F from -58 to 32°F.
  - ±1°F from 30 to 120°F after field calibration.
- 2.5 readings/s.
- 9 V battery, about 200 h.
- Comes with 2 ATB1 thermocouples and an ANC6 clear-front bag with a magnetic hanger.
- **UNCONFIRMED**: shape, colours and dimensions.

---

# Open items to confirm (for example, with a real unit or a high-resolution photo)

1. SC680: colour of the back case, magnet strap and lead-storage clips; the exact yellow and grey values.
2. SC680: what the grey ridged tab on the right of the jaw is, the swivel angle, and where the jaw LED sits.
3. SC680: whether the top LCD line is blank in the default VAC mode, and which line shows µADC.
4. SC680: whether SELECT toggles Hz and % in position 4.
5. SC680: capacitance measuring time.
6. SDMN6 dimensions and weight, and where the banana jacks sit.
7. JL3PC dimensions.
8. Exact colours of the ADLS2, ASA2 and ATB1 plugs.
