# VFD research: ABB ACH580-01, wall mount, UL Type 1 / IP21, frames R2 to R4

Research date: 2026-12-23. Drive used: **ABB ACH580-01** throughout, so no Danfoss or
Yaskawa substitute was needed. Facts come from the manufacturer documents listed
below, read page by page (page numbers are the printed page numbers). Anything I
could not confirm in a document is marked **UNCONFIRMED** or **ESTIMATE**.

## Sources

| Tag | Document | URL |
|---|---|---|
| HW-G | ABB, *ACH580-01 drives Hardware manual*, 3AXD50000044839 **Rev G**, effective 2025-06-25 (current, covers North America) | https://search.abb.com/library/Download.aspx?DocumentID=3AXD50000044839&LanguageCode=en&DocumentPartId=1&Action=Launch |
| HW-A | ABB, *ACH580-01 (0.75 to 250 kW) Hardware manual*, 3AUA0000076331 **Rev A**, 2015 (older, global/IEC, frames R0 to R9) | https://library.e.abb.com/public/b039a4daed764f3782cfb7012dac708d/ACH580-01%20HW_revA_screen_A5.pdf |
| IOM | ABB, *ACH580 Installation, Operation and Maintenance Manual* (North America, conduit wiring), Rev K | https://www.hoffman-hoffman.com/wp-content/uploads/2025/09/ACH580_Inst_Op_Maint_Rev-K.pdf |
| OT | ABB, *Switch-disconnectors OT16...4000 and OTM40...2500* catalogue, 1SCC301020C0201 | https://library.e.abb.com/public/29ab19b1ccfa4f059733ca339e8f6a04/ABB_Spinace%20OT_katEN14.pdf |
| OHY45 | ABB product data sheet, handle OHY45J6 (hosted by Farnell) | https://www.farnell.com/datasheets/2224617.pdf |
| US-DS | ABB, *Disconnect switches, non-fusible / fusible* (US brochure), 1SXU301077B0203 | https://library.e.abb.com/public/19024778622281db8525777300744f9d/1SXU301077B0203.pdf |
| CAR | Carrier 50HCQ rooftop unit installation instructions, factory non-fused disconnect (ManualsLib copy, p.18) | https://www.manualslib.com/manual/1219134/Carrier-50hcq.html?page=18 |

Note: HW-A (2015) and HW-G (2025) differ in some details (frame naming R0 vs R1,
lead-through hole sizes on R3, a separate cable box on NA R1/R2). Where they differ
I give the **HW-G / North American** value first, since that is the US product.

---

## 0. Which frame is which horsepower (480 V)

North American 460 V ratings (IOM p.28, "UL (NEC) ratings at UN = 460 V"):

| Type | Output A | Frame |
|---|---|---|
| ACH580-01-012A-4 | 12 | R1 |
| ACH580-01-014A-4 | 14 | **R2** |
| ACH580-01-023A-4 | 23 | **R2** |
| ACH580-01-027A-4 | 27 | **R3** |
| ACH580-01-034A-4 | 34 | **R3** |
| ACH580-01-044A-4 | 44 | **R3** |
| ACH580-01-052A-4 / 065A-4 / 077A-4 | 52 / 65 / 77 | **R4** |

The hp column is not in that table. HW-A p.121 (NEMA ratings at 480 V, global
type codes) gives R2 = 10 to 15 hp, R3 = 20 to 30 hp, R4 = 40 to 50 hp.
**So 10 to 25 hp at 480 V is frame R2 (10 to 15 hp) or R3 (20 to 25 hp). R4 is a
40 to 60 hp drive.** For a 10 to 25 hp air-handler fan, model the **R3** as the
main case.

---

## 1. Outside

### 1.1 Overall dimensions, UL Type 1 / IP21

From IOM p.19 (table) and HW-G dimension drawings (p.402 R2, p.408 R3, p.415 R4):

| Frame | Height | Width | Depth | Weight | Wall-mount hole spacing (H1 x W1) |
|---|---|---|---|---|---|
| R2 | 473 mm (18.62 in), **includes an 80 mm cable/conduit box** at the bottom (HW-G p.402) | 125 mm (4.92 in) | 229 mm (9.02 in) | 6.6 kg (14.6 lb) | 417 x 98 mm |
| R3 | 490 mm (19.29 in); front cover itself 454 mm (HW-G p.408) | 203 mm (7.99 in) | 229 mm (9.02 in) | 11.8 kg (26 lb) | 473 x 160 mm |
| R4 | 636 mm (25.04 in) | 203 mm (7.99 in) | 257 mm (10.13 in) | 19 kg (41.9 lb) | 619 x 160 mm (+ 98 mm lower pair) |

Mounting holes: keyhole slots at the top, open slots at the bottom of the steel back
plate. R1/R2 use M5 (#10) bolts, R3/R4 M6 (1/4 in), 4 pieces (IOM p.12-13). Keyhole
on R3/R4: 7 mm slot, 15 mm head (HW-G p.408, p.415). R4 also has 2 lifting holes
Ø16 mm at the top (HW-G p.415).

Clearances (IOM p.10): R2/R3 200 mm above, 150 (R2) or 200 (R3) mm below, 150 mm
to the side. Side by side, 0 mm between drives (IOM p.11).

### 1.2 Enclosure colour and material

* Drive enclosure: PC/ABS 3 mm, colour **NCS 1502-Y (RAL 9002 / PMS 1C Cool Grey)
  and RAL 9002**; hot-dip zinc-coated steel sheet 1.5 to 2.5 mm, colour NCS 1502-Y
  (HW-A p.146 "Materials"; HW-G p.381 "Colors"). So the whole drive is a warm
  off-white / light grey. There is no dark body colour in the spec.
* Control panel body colour: **UNCONFIRMED** (not stated in these documents).

### 1.3 Front cover shape (R3, R4)

From the HW-G p.39 isometric (R3 IP21) and the front views on HW-G p.408 / p.415:

* One-piece front cover on R3/R4. R1/R2 Type 1 have a **two-part cover** (upper 2a,
  lower 2b; HW-G p.37 item 2). R1/R2 Type 1 also have a separate **cable/conduit
  box** bolted under the drive (HW-G p.37 item 4; IOM p.14 steps 6-8).
* Cover outline: a tall rectangle with chamfered corners, sitting slightly proud of
  the steel back plate (back plate 203 mm, cover 195 mm wide on R3/R4; HW-A p.160,
  p.162).
* A raised **stepped diagonal panel** runs down the upper part of the cover: a
  narrow vertical band from the top, then a diagonal step down to the right, ending
  about two thirds of the way down (visible on all front views, HW-G p.39, p.408).
  The control panel sits in a recess at the top right of this band.
* A small **louvre block** (horizontal slots) on the right edge of the cover, below
  the yellow warning triangle (HW-G p.39, item 2 area).
* **One cover screw** at the bottom centre (HW-G p.39 item 3). Removal: loosen the
  screw (T20 Torx), lift the cover from the bottom outwards, then up (HW-G p.206
  step 1; IOM p.12 lists a T20 Torx driver for cover removal).

### 1.4 Control panel (keypad)

* Standard panel on NA drives: **ACH-AP-H Hand-Off-Auto** control panel (HW-G p.57,
  type designation basic code).
* Size on the drawings: **about 73 to 74 mm wide x 123 mm tall** (dimension "74
  [2.91]" or "73 [2.89]" and "123 [4.85]" on HW-G p.408, p.415 and HW-A p.160).
* Position, R3/R4: top edge **57 to 58 mm below the top of the back plate**, right
  edge **25 mm in from the right side** of the 203 mm back plate (HW-G p.408, p.415;
  HW-A p.160, p.162).
* Position, R2: top edge 43 mm below the top, right edge 14 mm in from the right
  side of the 125 mm back plate (HW-G p.402; HW-A p.158).
* Shape (drawings): rounded rectangle, display window in the upper half, below it
  two soft keys, a 4-way arrow cluster with a centre key, and a bottom row of keys;
  the bottom edge is a shallow V / chevron (HW-A p.160 front view).
* Removal: press the retaining clip at the top and pull the panel forward from the
  top edge (HW-A p.32).
* Under the panel, in its recess: the **PANEL PORT** connector, the CCA-01 cold
  configuration connector, and the **POWER (green) and FAULT (red) LEDs**, plus a
  small warning label (HW-G p.39 items 5, 6, 7; IOM p.38 "Power (Green) and Fault
  (Red) LEDs").

### 1.5 Vents, heatsink, fan

* Air flow is **bottom to top** (HW-A p.132).
* Side faces: long rows of **horizontal louvre slots running almost the full height**
  on R2/R3 (side views HW-G p.402, p.408; HW-A p.158, p.160). R4 has **two louvre
  groups**, one near the top and one near the bottom of the side (HW-G p.415).
* Bottom: the **main cooling fan** is visible from below, at the back (wall side)
  half of the bottom face, behind a round finger guard grille; the cable lead-through
  plate is in the front half (bottom views HW-A p.160, HW-G p.408, p.415).
* A ribbed / gridded **bottom skirt** projects at the lower front of the R3 below
  the cover (HW-G p.39, the hatched grille at the bottom of both views).
* The aluminium heatsink fins themselves are inside the housing; their exact look
  is **UNCONFIRMED**.

### 1.6 Labels

* **Type designation label: on the left side of the drive** (HW-A p.33). It carries
  type code, frame, IP/UL type, ratings, markings and serial number.
* **Yellow triangle "dangerous voltage" symbol** on the right side of the front
  cover, at about mid height (all front views; HW-G p.39).
* With the cover off: a bilingual warning label "WARNING! Risk of Electric Shock.
  Dangerous voltage may exist for 5 minutes after removing power" (English/French)
  on the left of the control board (HW-G p.39, readable in the figure). The
  installer also sticks a **residual voltage warning sticker** in the local
  language next to the control board (HW-G p.206 step 2).
* ABB logo at the top left of the stepped panel band (front views).

### 1.7 Cable entry at the bottom (lead-through plate / conduit plate)

The bottom has a metal lead-through plate with round holes. Each hole is closed by
a **rubber grommet with a cone pointing down** (cut to size for cable) or replaced
by a **conduit fitting**. All unused holes must keep a grommet, cone pointing down
(IOM p.35 step 2; HW-G p.206-207 steps 3-4 and note: "If the drive is shipped with
grommet cones pointing up they must be removed and inserted back pointing down").

Hole sizes (from the bottom views of the dimension drawings):

**R2 (HW-G p.402):** 3 x Ø22 mm (grommet takes up to Ø15 cable), 1 x Ø28 mm (up to
Ø20), 2 x Ø35 mm (up to Ø25). Layout (HW-A p.158, same hole pattern): a row of the
three Ø22 holes nearest the front, the Ø28 hole centred behind them, the two Ø35
holes in the row nearest the fan. Hole rows at about 188, 155 and 121 mm from the
wall.

**R3 (HW-G p.408, current NA drawing):**
* 3 x Ø22 mm (0.87 in), grommet up to Ø15 cable: front row, centred, outer holes
  **64 mm** apart (so a 32 mm pitch), row **190 mm** from the wall.
* 1 x Ø35 mm (1.38 in), grommet up to Ø25 cable: centre of the second row.
* 2 x Ø44 mm (1.73 in), grommet up to Ø35 cable: left and right of the Ø35 hole,
  centres **109 mm** apart, row at **144 to 149 mm** from the wall.
* (HW-A p.160, the 2015 global drawing, shows Ø28 centre + 2 x Ø35 instead.)

**R4 (HW-G p.415):** 4 x Ø22.5 mm (up to Ø18.5 cable), 1 x Ø44 mm (up to Ø39),
2 x Ø50.4 mm (up to Ø45.4). Rows at about 217, 188 and 166 mm from the wall.

What each hole is for (from the wiring figures, IOM p.36, p.38; HW-A p.75, p.96):
the **left large hole = input power (L1 L2 L3)**, the **right large hole = motor
(T1 T2 T3)**, the **centre medium hole = brake resistor (R1 to R3) or DC (R4)**,
usually left with its grommet, and the **small row = control cables**. For R6 to
R9 the manual states it in words: "the motor cable to the right and the input power
cable to the left" (HW-A p.80 step 8).

US conduit: install thin-wall conduit clamps (Type 1) or liquid-tight connectors
(Type 12) in the holes; route input power, motor and control in **separate
conduits** (IOM p.35 steps 1-3, 9; same for R3 p.37, R4 p.39). Hole equivalents
(my inference from standard knockout diameters, not stated by ABB): Ø22 = 1/2 in
trade size, Ø28 = 3/4 in, Ø35 = 1 in, Ø44 = 1-1/4 in, Ø50.4 = 1-1/2 in.

The R3 conduit figure (IOM p.38) shows: conduit lock-nut fittings in the left and
right large holes, a control cable in the centre-left small hole held by a
**P-clamp** on a tab, and a black cone grommet left in the unused centre hole.

---

## 2. With the front cover removed (R3, the main case)

Source: HW-G p.39-40 (R3 layout with numbered parts), IOM p.38 (R3 wiring), HW-A
p.27, p.30 (R0 to R3 layout and terminal list). Top to bottom:

1. **Top strip:** main housing edge; at the top left, the two **spare EMC and VAR
   screws** stored in clips (items 20, 21 "EMC & VAR SPARE"). Top right: the
   auxiliary fan connector (item 19).
2. **Upper left:** the **EMC filter grounding screw** (item 10, marked "EMC") in a
   round boss, and the bilingual warning label.
3. **Upper centre: the control unit (CCU-23 board, HW-G p.248)** with the I/O plugs
   in **one vertical column**, top to bottom:
   * **X1**, 9 positions, **green**: 1 SCR, 2 AI1, 3 AGND, 4 +10V, 5 AI2, 6 AGND,
     7 AO1, 8 AO2, 9 AGND.
   * **X2**, 3 positions, **blue**: 10 +24V, 11 DGND, 12 DCOM.
   * **X3**, 6 positions, **blue**: 13 DI1 to 18 DI6.
   * **X4 (STO)**, 5 positions, **yellow**: 34 OUT1, 35 OUT2, 36 SGND, 37 IN1,
     38 IN2 (factory jumpers fitted, HW-A p.93).
   * **X5 (EFB)**, 3 positions, **black/grey**: 29 B+, 30 A-, 31 DGND.
   * **S4 TERM / S5 BIAS** DIP switches, **red**, just below X5.
   Terminal numbering and functions: HW-A p.85; plug colours from the colour figure
   HW-G p.39 (illustration colours; not checked against a photo).
   Pitch: **5 mm stated for X5 only** (HW-G p.249). Pitch of X1 to X4 and X6 to X8
   is **UNCONFIRMED**. Wire range 0.14 to 1.5 mm² (26 to 16 AWG) for AI/AO/DI/RO/STO,
   0.2 to 2.5 mm² for +24V/DGND/DCOM; screw torque 0.5 to 0.6 N·m (HW-A p.85).
   Screwdriver-slot screw clamps, the screw heads face forward (figures HW-A p.96).
4. **Upper right:** the **panel holder recess** with PANEL PORT (item 5), CCA-01
   connector (6), POWER/FAULT LEDs (7), a "Warning! High voltage" label.
   Below it **SLOT 1** (fieldbus adapter) and, on the right edge, the **relay
   outputs X6, X7, X8**: three **orange** 3-position plugs in a vertical stack
   marked "RELAY OUT", "Relays max 250 V AC / 30 V DC / 2 A" (terminals 19 to 27:
   RO1C/A/B, RO2C/A/B, RO3C/A/B; HW-A p.85).
5. **Below the control board:** **SLOT 2** (I/O extension, a wide 2-row connector).
   Note: slot 2 on R1 to R5 is at DC-link potential (IOM p.35). Cable tie mounts
   for I/O cables are on the left of the board (item 17).
6. **Middle:** the **main cooling fan** opening with an embossed "Fan Direction"
   arrow pointing down and "Remove Panel To Install Fan" (item 18). The empty area
   right of it is a flat plate with a few screws.
7. **Lower middle: the power terminal row** (item 11), see section 2.1.
   At its upper left the **VAR (varistor) grounding screw** (item 9).
8. **Below the terminals:** the **grounding shelf** (item 14, "additional grounding
   connection"), a horizontal metal bar with the cable shield clamps (section 2.2).
9. **Bottom:** the **cable entry / lead-through plate** (item 15) with grommets,
   and the gridded bottom skirt.

R1/R2 differences (HW-G p.37; IOM p.36): narrower; the I/O column runs down the
**left** side; the control board sits higher; power terminals are **two moulded
blocks** at the bottom (left block of 3, right block of 5); the main fan is at the
**top** of R1 (HW-G p.37 item 19); there is an **8 mm stripping-length checker**
moulded into the frame near the power terminals (item 17; HW-G p.207 step 5);
the cable/conduit box hangs below.

R4 differences (HW-G p.41-43, p.209): longer housing, **two EMC screws**, no brake
chopper: terminals are **L1 L2 L3, UDC+ UDC-, T1/U T2/V T3/W**. In "R4 v2" the
EMC plate under the terminals lifts off for working room (HW-G p.208 step 7).

### 2.1 Power terminals

* **Style: screw-clamp terminals in one moulded plastic block, no lugs, no bolt
  studs, no box lugs**, for R1 to R4. Evidence: the terminal data give a "wire
  screw" torque and "terminal nut: N/A" for R0 to R7 (HW-A p.133); bare stranded
  wire is inserted (strip 8 mm on R1/R2); lugs and bolts appear only from R5 up
  (IOM p.25 note 2: "Either cable lug (R5) or clamp (R6...R9) is used for
  grounding"; HW-A p.81 for R8/R9 bolted connectors with pressure plates).
* Look (figures HW-G p.39, p.208; IOM p.38): a row of **round screw heads facing
  forward** on top of the block; below each screw, the wire enters **from below**
  into a pocket; **moulded vertical ribs/fingers** separate each wire pocket. There
  is **no separate plastic shroud** on R1 to R4 (a clip-on shroud exists only on R5
  and R6 to R9: IOM p.41 step 7; HW-A p.28 item 15, p.79 step 3).
* **Order and printed labels, R3, left to right** (HW-G p.39, p.208; IOM p.38):
  `PE` (square box-clamp screw terminal, left end) | `INPUT`: `L1 L2 L3` |
  `BRAKE RES`: `R+/UDC+  R-` | `MOTOR`: `T1/U T2/V T3/W` | ground symbol terminal
  (right end, for the motor ground). Group names are printed above the terminal
  names on the block.
* R1/R2: left block `L1 L2 L3` (INPUT); right block `R+/UDC+ R-` (BRAKE RES) then
  `T1/U T2/V T3/W` (MOTOR); PE at left, motor ground at right (HW-A p.75 figure;
  HW-G p.208).
* R4: `L1 L2 L3 | UDC+ UDC- | T1/U T2/V T3/W` (HW-G p.209).
* Screwdrivers: R1 slot 4 mm and PH1; R2 slot 4.5 mm and PH2; **R3/R4 PH2**
  (IOM p.25 note 1).
* Max wire: R2 6 AWG (16 mm²), **R3 2 AWG (35 mm² solid / 25 stranded)**, R4 1 AWG
  (50 mm²) (IOM p.25).
* Torques (HW-G p.209, p.212): phase terminals R1 1.0, R2 1.5, **R3 3.5**, R4 4.0,
  R4 v2 5.5 N·m; PE/ground R1 to R3 1.5, R4 2.9 N·m; **grounding clamp 1.2 N·m all
  frames**.
* Terminal centre-to-centre spacing: **not stated**. **ESTIMATE** scaled from the
  R3 conduit figure (IOM p.38) against the 203 mm frame width: about **12 to
  13 mm** between neighbouring phase screws, with a wider gap (about 30 mm) between
  L3 and R+. Treat as approximate.

### 2.2 PE terminal and EMC shield clamps

* **PE (power line)** terminal at the **left end** of the terminal row; **motor
  grounding terminal** at the **right end** (HW-A p.27 items 12, 13; HW-G p.39
  items 12, 13).
* **Grounding shelf** (HW-G p.39 item 14): a horizontal zinc-plated steel bar
  across the drive just below the terminals. On it are **two-screw saddle clamps**
  (drawn light blue) that press on the **bare copper shield** of each power cable
  for 360° grounding (HW-A p.74 step 8a, p.75 step 12a; HW-G p.208 step 7a). The
  torque table icon shows the clamp as a strap with two screws, 1.2 N·m (HW-G
  p.209).
* **Control cable grounding shelf**: a second, smaller shelf with its own clamps,
  installed onto the power grounding shelf (HW-A p.77 step 16; HW-G p.158 step 12
  "Frames R1...R2, R4"). On R3 the control cable clamps are part of the same shelf
  area (HW-A p.96 R3 figure, items 4 and 8).

---

## 3. A correctly installed drive (what the wiring looks like)

Figures to copy (page references, the manuals do not number figures):

* **Motor cable preparation**: HW-G p.207 (step 5 figure), HW-A p.73 (6a, 6b).
* **Motor cable on the drive, R1/R2 and R3**: HW-G p.208 (7a, 7b, 7c);
  HW-A p.74 (8a, 8b, 8c).
* **Input cable**: HW-A p.75 (steps 10, 11, 12a to 12d, both R0 to R2 and R3).
* **Control cables, R0 to R2 and R3**: HW-A p.96 (items 3 to 11).
* **Conduit versions (US)**: IOM p.36 (R1/R2), p.38 (R3), p.40 (R4).

What a correct power connection looks like (HW-G p.204 to 209, HW-A p.73 to 78):

1. **Symmetrical shielded VFD cable**: three insulated phase conductors (drawn
   brown, black, grey) around a concentric copper wire/braid shield, sometimes
   with symmetrical ground conductors (HW-G p.207 figure; HW-A p.73 6a/6b).
2. The rubber grommet is slid on the cable and seated in the lead-through hole
   (HW-G p.207 4a, p.208 step 6).
3. The outer jacket is removed **from just above the grommet**; a band of **bare
   shield** (drawn copper-orange) sits **under the saddle clamp** on the grounding
   shelf: "Ground the shield 360°" (HW-G p.208 step 7a).
4. Above the clamp the shield is **twisted into a pigtail**, marked
   **yellow-and-green**, and taken to the ground terminal (motor cable: right-hand
   ground terminal; input cable: PE terminal at left) (HW-G p.207 note, p.208 7b;
   HW-A p.75 12b).
5. The three phase conductors **fan upward** into T1/U, T2/V, T3/W (motor, right
   side) or L1, L2, L3 (input, left side), stripped 8 mm on R1/R2 (HW-G p.207).
6. Input cable: the same, plus an additional PE conductor (HW-A p.75 12c).
7. Motor shield is also grounded 360° at the motor terminal box (HW-A p.78 step 19).
8. Conduit installation: insulated conductors in conduit, conduit bonded to the
   drive's conduit box; ground conductor to the drive PE (HW-G p.204).

Control cables (HW-A p.94-96; IOM p.35-36):

* Shielded twisted-pair cable, entering through a small hole (or its own conduit,
  never with power or motor wiring: IOM p.35 step 9).
* **Outer shield grounded 360° under the control grounding clamp; the cable is kept
  unstripped as close to the terminals as possible** (HW-A p.94 step 4).
* Pair shields and drain wire go to the **SCR terminal (X1:1)** (HW-A p.94).
  US conduit practice: shield twisted into a pigtail and grounded **at the drive end
  only** (IOM p.35 step 11).
* The cable runs **up the left side of the control board** and is **tied to the
  cable tie mounts**; pairs stay twisted right up to the terminals (HW-A p.95
  step 11 and note; figure p.96 shows red/blue twisted pairs into X2/X3).
* Separate routing: control and power cables in separate ducts/conduits, motor
  cable away from other cables (HW-G "General guidelines", p.118 onwards).

---

## 4. Fused disconnect with a door-mounted rotary handle

### 4.1 Which product

ABB's US UL98 **OS fusible disconnect switches** (US-DS p.6): OS30FAJ12 (30 A, Class
J, 15 hp at 480 V) and **OS60J12 / OS60GJ12 (60 A, Class J, 30 hp at 480 V)**. For
a 10 to 25 hp drive, the OS60 class (60 A, J fuses) is the usual fit. Body size
OS60J12: **3.94 in H x 5.63 in W x 5.04 in D** (US-DS p.6). Contacts on **both sides
of the fuses**, so the fuses are dead in OFF (US-DS p.6 "Fuse isolation"). The
switch is shipped **without handle and shaft**; they are ordered separately
(US-DS p.7; OT p.46).

The switch mounts on the back panel; the **handle mounts on the door, in line with
the switch**, linked by a shaft (US-DS p.5 "Flexible installation").

### 4.2 The handle (ABB OHY pistol handle)

* **Shape:** "pistol type" handle: a **round base Ø66 mm** on the door with a
  **lever grip** projecting from it (OT p.100 dimension drawing). Lever length
  L = **45 mm (OH_45J6, for OS32-63G / OT16-125), 65 or 80 mm (OH_65J6 / OH_80J6)**
  (OT p.46, p.100; OHY45 data sheet: suitable for OS32-63G and OT16-125).
* **Colours:** OHY = **red lever on a yellow base** ("red-yellow"); OHB = black
  with a red insert; OHG = grey (OT p.46 photos and table).
* **Depth:** side view shows about 45 mm from the door face for the base/lever and
  36 mm more for the swept lever outline (OT p.100). OHY45J6 net size 78 x 66 x 45
  mm, 0.1 kg (OHY45 data sheet).
* **Markings:** "**I ON**" at 12 o'clock and "**O OFF**" at 9 o'clock on the base,
  a 90° throw (OT p.100 front view and door drilling: ON mark at the top, OFF mark
  rotated 90° to the left). OHB/OHY types carry I-0 and ON-OFF (OT p.46).
* **Ratings:** IP65, NEMA 1, 3R, 12 (OT p.46; OHY45 data sheet).
* **Door drilling:** a **Ø32 mm centre hole** for the shaft plus **two Ø7 mm
  screw holes** on the 45° diagonal, **53 mm apart** (OT p.100). Fixing screws go
  in **from the back of the door into brass inserts** in the handle; **no screws
  on the front** (OT p.46; US-DS p.7).
* **Shaft:** **6 mm square** (drawn with the square symbol "□B", B = 6) for 45 to
  80 mm handles, 12 mm for bigger switches (OT p.46, p.100). Shaft lengths OXP6X130
  to OXP6X400 (OT p.52) let the switch sit at different depths behind the door.
* **Padlocking:** padlockable with **up to three padlocks in the OFF position**,
  bail 5 to 8 mm (OT p.43, p.46; OHY45 data sheet). The switch mechanism itself can
  also be padlocked OFF when the door is open (US-DS p.2). Exact look of the padlock
  hasp on the pistol handle: **UNCONFIRMED** in these documents.

### 4.3 How the door interlocks

* "Door interlocking in ON-position means that the door can not be opened, when
  the handle is in ON-position" (OT p.43, p.46). US-DS p.2: "The handle and shaft
  provide door interlock so that the door cannot be opened when the switch is in
  the ON position."
* The interlock **can be defeated** on IP65 handles "to allow authorized personnel
  access for inspection" (OT p.46). A **door interlock bracket OHZX4** prevents
  defeating it (OT p.64, "Door interlock bracket for pistol type handles").
* Positive opening: if the contacts are welded the handle cannot reach OFF, so the
  interlock stays in force and no padlock can be fitted (US-DS p.2).
* The mechanism detail (how the shaft tip latches into the handle socket) is
  **UNCONFIRMED**; the documents only say the shaft engages the handle socket.

### 4.4 On a rooftop unit

* Carrier 50HCQ factory non-fused disconnect: the handle is screwed to the unit's
  **painted cover**, installed "horizontally with the red arrow pointing to the
  left", the switch is turned to OFF "with red arrow pointing at OFF", and the
  **shaft engages the handle socket** before the enclosure screws go back (CAR,
  steps 8 to 11). That page does not describe padlocking or a door interlock.
* Eaton and Square D through-door rotary handles were **not researched** here.
