# HVAC Lab chiller plant: the scene plan

Base: the owner-approved plant room `D:/Altair-Work/backgrounds/ENV_chiller_plant_v4.blend` (blue, lowered compressor;
APPROVAL_v4.json), opened untouched; the lab adds what the meter needs and a CP_ empty per test point (build_ch.py), and
the views are cameras (shoot_ch.py). Chiller A (collection ENV_chiller_A, objects `chA_*`) is the subject.

## What is already there (world metres, z up, the cabinet faces -y)
- Drive cabinet (a unit-mounted VFD, like Carrier's LiquiFlo option): x 0.55-2.15, y -1.58 (door plane) to -1.10 (back),
  z 0.22-2.17. Left door closed with the touch screen `chA_ucp_scr` (x 0.68-1.20, z 1.45-1.80), pilot lights, selector.
  Right door open: feeder lugs `chA_feeder_lug_0..2` (x 1.45-1.64, z 1.97-2.00, y -1.22), line and pre-charge contactors
  (`chA_k_line`, `chA_k_pre`, z 1.67-1.86), rectifier/IGBT/gate boards (x 1.45-1.55, z 1.14-1.42), reactor (z 0.72-0.96),
  controller board `chA_ctrl_pcb` (x 1.86-2.01, z 1.12-1.44) with five plugs, wire ducts (z 1.02-1.09, 1.48-1.56),
  control transformer `chA_xfmr` (x 1.42-1.56, z 0.29-0.44), DIN rail z 0.50 with 48 terminal blocks `chA_tb_0..47`
  (x 1.41-2.01, 12.5 mm pitch, faces at y -1.19).
- Compressor oil system (front, y ~ -0.6): oil tank x -1.23..-0.68 z 1.96-2.16, oil pump motor `chA_oilpump_motor` with its
  junction box `chA_oilpump_jbox` (x -1.14..-1.06, z 2.11-2.16), heater head `chA_comp__CC_oil_heater_head` (x -1.30, z 2.0),
  oil filter canister (x -0.59..-0.50, y -0.94, z 2.22-2.37), sight glasses, oil cooler.
- Guide vane actuator `chA_comp__CC_igv_actuator_body` (x 0.23-0.34, y -0.86, z 2.81-2.93) and its rod.
- Transducers with junction boxes: evap `chA_xdcr_evap_*` (x -1.85..-1.68, y -0.5, z 1.49-1.63), cond, oil, discharge.
- Motor cooling line sight glass `chA_mc_sight__*`, drier `chA_mc_drier__*`.
- Pumps (gold): chw0-2 at x -8.7..-7.1, y -4.9 / -3.5 / -2.1; cw0-2 at y 1.6 / 3.0 / 4.4; motor conduit boxes at x -7.6..-7.4.
- Wall starters (front wall, y -6.25): `starter_0` x 4.2-5.8 with door handles `starter_handle_0_*` (z 1.15-1.45).

## Views (draft) and their points
1. plant: the wide room (looks: pumps, valves, sight glass).
2. panel: the cabinet's left door: the touch screen (readout `display`), selector, pilot lights.
3. drive: the right compartment: feeder lugs ML1-3 (line side), a three-pole disconnect added under them (DL1-3 load
   side), the drive's output lugs T1-T3 (added), the control transformer H1/H2 X1/X2 and its secondary fuse F1A/F1B (added
   on the DIN rail by the transformer), the oil pump contactor OK1-3 (added on the rail).
4. terminals: the field strip `chA_tb_*`, lettered: X2, OCP, ODP, OTL, OTH, OOP, OHT, V24, INC, IN1, IN2, LW1, LW2, ET5,
   ETS, ETG (points on the blocks' screws), with the field wires leaving downward.
5. chwPump: chw pump 0's motor conduit box opened (PC1-3), the chilled water flow switch on its discharge (FC1/FC2), the
   isolation valve (look).
6. cwPump: cw pump 0's box (PD1-3), the condenser water flow switch (FD1/FD2), the strainer (look).
7. oil: the oil pump's junction box (OP1-3), the heater head (OH1/OH2), filter, sight glass (looks), oil gauge.
8. evap: the evaporator's water end: thermometers (ECW/LCW/ECDW/LCDW probes), the leaving water sensor's well (LWS), the
   evaporator transducer's junction box (ET5/ETS/ETG on its connector), water pressure gauges (evapWater/condWater),
   refrigerant gauges (evap/cond).
9. tower: a cooling tower (gold if the library has one, from building_v3) on the roof: the fan motor's box (TW1-3), the
   bypass valve (look). Optional for the first link.
10. switchgear: the wall starter_0's door open: the feeder breaker (look `feeder`), the main fuses (look), ML1-3 again?
    (decide: ML on the cabinet feeder lugs, fuses here as a look).

## Model notes to settle while building
- The cabinet is a VFD: T1-T3 volts should follow the drive's output (V/Hz), not a fixed 480; unit.ts says "wye-delta".
  Settle on the VFD (Carrier offers it on the 19XR) and change the comment + T volts = 480 x speed.
- Point spacing on the 12.5 mm terminal strip: the terminals view must be close (and crowded zoom set).

## Found 2026-12-22 (framing pass, f0 test renders) - settled placements
- Main breaker `chA_breaker` (x 1.42-1.67, y -1.27, z 1.62-1.98; toggle `chA_breaker_toggle` z 1.80-1.85) under the feeder
  lugs: ML1-3 = the feeder lugs (its line side). Add three input fuses under it (DL1-3 on their load ends) => the model's
  `mainOff` is this breaker OFF + tagged (ML live, DL dead) and `phaseLost` a blown input fuse (look: indicator popped).
  The circuit must change to match (mainOff kills DL only). The `switchgear` view is dropped.
- Drive output lugs T1-T3: add a block top-right inside (x 1.90-2.08, z 2.00-2.08) where the motor flex leaves the roof.
- CPT `chA_xfmr` (x 1.42-1.56, z 0.29-0.44): H1/H2/X1/X2 on its terminals; add the secondary fuse F1A/F1B beside it.
- Oil pump contactor OK1-3: a small gold contactor on the backplate, right of the reactor (check the render).
- Field strip points every other block (25 mm apart): X2 b2, OCP b4, ODP b6, OTL b8, OTH b10, OOP b12, OHT b14, V24 b18,
  INC b20, IN1 b22, IN2 b24, LW1 b28, LW2 b30, ET5 b34, ETS b36, ETG b38 (block i at x 1.41+0.0125*i, screw z 0.545).
- Water side (all existing): evap in/out pressure dials `chA_evap_in_g_dial` (-3.1, -0.5, 1.12) / `_out_g_dial` (z 1.51),
  thermometer dials `chA_evap_in_t_dial` (-3.23, -0.77, 0.85) / `_out_t_dial` (z 1.24); the same for the condenser at y +0.5;
  the evaporator outlet nozzle's sensor well (-2.1, -0.5, 1.4) = the leaving water sensor LWS; evap transducer jbox
  (-1.71, -0.5, 1.6) = ET5/ETS/ETG; cond transducer (-1.71, 0.5, 1.83).
- Pumps: open the motor conduit lid (hide `pump_chw0__CP_motor_conduit_lid*`), add three studs (PC1-3); a paddle flow switch
  on the discharge riser (FC1/FC2); the same on cw pump 0 (PD1-3, FD1/FD2).
- Tower fan starter (TW1-3): the wall starter_0 as the plant's MCC, a door open, a starter bucket inside (view `mcc`).
- Views to retune: oil (lower: cam (-0.9,-1.75,2.15) at (-0.95,-0.6,2.1)), terminals (pull back to y -1.75), add `comp`
  (vanes actuator x 0.3 z 2.85, motor cooling sight glass) and `mcc`.

## Gold pass, 2027-01-02 (owner: "ready to use", the one to get right; no washed-out pictures)
- Drive cabinet rebuilt in drive_cabinet.py (the room's placeholder objects hidden): main breaker, line and pre-charge
  contactors, power stack, control board, DC bus capacitors, reactor, 24 V supply, fuses, gateway, named field strip,
  control transformer, oil pump contactor, ground bar, ducts.
- Tower fan starter (mcc.py): a two-speed, two-winding starter, as the controller's OTL/OTH outputs call it: protector,
  LOW and HIGH contactors interlocked, an overload each. Low speed leads T1-T3 (TL1-3 in the circuit), high speed
  T11-T13 (TW1-3). The clamp is on the feed lead, which carries either speed.
- Cooling tower (build_tower.py): its own scene on the rooftop room, the library's gold tower appended whole (its *_CUT
  twins hidden), condenser water piping, the motorized bypass valve, the fan disconnect. Points: two looks.
- Standby chiller's cabinet door shut; the door-pocket drawings hidden (they hung in the air).
- Lighting: mcc and tower views pulled down in exposure; check with brightness stats (nothing above 250 except lamps).
- Pictures publish to public/marketing/hvac-lab/ch/v2 (browsers keep pictures a day, so new points need new names).
- Assumed, not from a manual: every printed rating and label (illustrative), the starter's layout, the tower piping and
  valve, the fan disconnect. The rooftop room is not yet owner approved.
