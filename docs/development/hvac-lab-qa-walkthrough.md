# HVAC Lab QA walkthrough: test it the way the owner uses it

Owner, 2026-12-23: "going through the site the way I would seemed to help with finding issues. make sure we document
that." That held up. The checks and the builder's own browser tests passed, and in one evening of using the live site
the owner still found:
- pulled filters sliding out behind the camera;
- sections opening nose-to-door, with no working angle;
- the 3D view and the service laptop hidden behind URL flags;
- grey pumps;
- the camera turning through the walls;
- drive wiring that stopped in mid-air.

The builder's tests had all followed the builder's own path: a local build, known click coordinates and special flags.

So after every round of Lab fixes goes **live**, walk this list on the live site in a real browser with a real
graphics card (the desktop app's built-in browser, not only headless Playwright). Write down every problem found, fix
it, ship it, and walk the list again.

## The air handler (`https://www.altair-op.com/hvac-lab?unit=ah&start=help&3d=1`)

1. **Arrive like a tech**
   - Take the call, skip or answer the first guess.
   - Does the first screen make sense?
   - Is anything covered: banners, popups, the instructor?
2. **Every section tab in 3D** (Unit, Intake, Panel, Mixing, Coils, Fan, Drive, Duct)
   - Does it open the right door or cover and give a working angle on the whole panel?
   - Can every test point there be reached?
3. **Pull things**
   - Click and drag the filters in every track, the three fuses and the drive cover.
   - Grab each one from where the section tab puts you, without zooming first. A small part (a 10 mm fuse) must still
     take the grab; when a drag turns the view instead, the part is too small to hit or a marker covers it.
     In a script, hover with a few `pointermove`s and read the canvas cursor: `grab` over each pullable part.
   - Can you see where each one went? Put each back.
   - Does a dirty-filter call (call 8) look dirty and a clean one clean?
4. **Walk**
   - W/S, A/D turn, Q/E, Space, Shift.
   - Walk to every corner of the room. Any wall you can pass through, floating parts, or missing colour (the pumps, the tanks)?
5. **Leads**
   - Put both leads on crowded terminals (controller rows, drive terminals, TB1). Is it obvious which terminal each lead is on?
   - Do the wires and leads look like real wires (no wires merged into one port, nothing ending in mid-air)?
   - Move a lead along a wire to another part.
   - Scroll over a marker in 3D: it should come closer, not scroll the page.
   - Do it all again **while walking**, starting from the whole-unit view, the way the owner did on 2026-12-24 ("the
     leads didn't stick"). Click each of two neighbouring marks (the fuse block's line and load ends) and check that
     the lead lands on the one you clicked. In a script, read each `[data-spot]` button's `data-hit`: no two visible
     marks may have hit circles that overlap. Crowded marks show as dots; clicking one should walk you up to it.
6. **The meter**
   - Turn the dial through every position.
   - Use SELECT, HOLD and the backlight.
   - Does every reading make sense for where the leads are? On a position the unit can't read, the caption should say
     so, not keep explaining the last reading.
   - Read straight across each fuse (its two caps), live and locked out.
7. **Instructor (Ray)**
   - Get a hint, then do a full walkthrough of one call with "Put my leads there".
   - Are his words right, and does he point where he says?
   - Does he answer every new reading, not just the first? Before "name it", does he have you confirm the cause on
     the part itself?
8. **Service laptop**
   - Click the laptop on the unit.
   - Override an output, watch the unit answer, release it, reset an alarm.
9. **Finish the call**
   - Name the fault, then "Make it safe, then fix it": prove the meter, turn it off, lock and tag, try to start it, get
     rid of the stored charge, test every leg, prove the meter again. The switch in the picture must really move, and
     the lock must hang on it.
   - Do it wrong once on purpose: test it live, lock it while it is on, turn it back on with the lock hanging.
   - Make the repair, watch it run, and read the report's Lockout line.
10. **Phone width**
    - Repeat steps 1, 5 and 7 at phone size.

## After a new picture, model or bake goes live

- The site caches pictures, the 3D model and its lightmaps for a day (and serves them stale for a week). Pictures
  carry `PICTURE_REV` in their names; the model URL carries `?v=` (`units.tsx`), which its lightmaps inherit. Bump
  both on every re-render or re-export, then check on the live site that the new file is what loads.

## Other units

Before a unit's own work is called finished, walk the same steps on it: its own link, its own sections and parts.

## The Lab app as a game (2026-12-26)

The app's own front, the player's card, sharing and playing a call together have their own page, with the steps to
walk by hand: [`hvac-lab-app-game.md`](./hvac-lab-app-game.md).
