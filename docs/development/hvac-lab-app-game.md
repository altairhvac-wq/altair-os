# The HVAC Lab app as a game

Owner, 2026-12-26: the installed Lab app should bring you in "like how you would enter a video game", not look like
the website; with score tracking you can make your own, a lot of ways to share, and a way to play a call together
with an invite key. These are the end-state guidelines; this page says what is built and how to check it.

Nothing here changes the Lab's web page at `/hvac-lab` in a browser tab. It stays as it is for search.

## The app's own front

`shared/components/resources/hvac-lab/LabAppShell.tsx`, drawn over the page by `LabHome` when `useInLabApp()` is true.

| Screen | What it is |
|--------|------------|
| Title | The Lab's emblem and name, the player's strip (once they have played or picked a call sign), Start or Continue |
| Service board | Rank, Call of the Day, missed calls, Play together, and every unit with its progress |
| Unit | The unit's picture and call, Watch and Start, and its parts to practice |
| Your card | Call sign, badge, color, career points, each unit's score, the last calls |
| Play together | Make a room, or join one with a key |

- **When it shows.** In an installed app window on `/hvac-lab` (`runningApp() === "lab"`), from a link into a room
  (`?join=K7X9Q`), from the Lab's web page (Play together, or the rank that opens the player's card:
  `openGameFront` in `LabAppCover.tsx`), or with `/hvac-lab?view=app`. In a browser tab the title screen has a
  Website button that closes it (`closeGameFront`); `?view=web` does the same. The app's own counts
  (`lab-app-*`) are sent only from the real app, never from a browser tab.
- **No flash of the website.** The page draws `LabAppCover` itself, shown only by `@media (display-mode: standalone)`
  (`LabApp.module.css`), so an app window shows the title picture before any script runs. It takes itself away in the
  business software's app window.
- **The website underneath** is locked while the front is up: no scrolling, `inert`.
- **Back** (a phone's, the mouse's) walks the screens: each is a step in `window.history`. A call opened from any
  screen closes back to that screen.
- The bench, the calls, the rank and the saved progress are the Lab's own, unchanged.
- **The web page does not carry the game.** The front and the room load on demand (`next/dynamic` in `LabHome`).
  What every visitor loads is small and kept in its own files: `LabAppCover.tsx` (the cover, the title picture and
  `useInLabApp`), `PlayerBadge.tsx` (the badge and `usePlayer`) and `labActions.ts` (`labLink`, `countAction`).
  Keep it that way: importing a screen from one of those, or from `LabHome`, puts it back in the page.

## The player's card and score tracking

`shared/lib/hvac-lab/player.ts` (rules and the browser's copy), `LabPlayerCard.tsx`.

- Kept in the player's own browser: `altair_hvac_lab_player_v1` (call sign, badge, color, hints on or off, sound on
  or off, last unit) and `altair_hvac_lab_log_v1` (the last 40 finished calls). Nothing is sent anywhere.
- **Career points** are the best score on every call ever scored, added up (`careerStats`). They only go up.
- **Call signs**: letters, digits, spaces and `. _ -`, 16 characters, and a short list of words no word of it may
  start or end with (`nameAllowed`). A call sign never goes into an analytics label.
- The hints switch and the bench's sound switch are remembered, on the web page too.

## Sharing

`LabShare.tsx` (`ShareRow`): the phone's share sheet, copy, text, email, and a code to scan (`react-qr-code`).
Shared links always use the website's address (`labLink` in `labActions.ts`), never the installed app's own, so they
open for anyone.

- **Player card picture**: `playerCard.ts`, drawn in the browser, never uploaded.
- **Dares** (`shared/lib/hvac-lab/dare.ts`): a scored call's link carries `beat=<0-100>` and `by=<call sign>`. The
  friend is told the score as the call opens, and the report says whether they beat it. Both values come from a link
  and are treated as untrusted. A link never says what the call's problem is.

## Playing a call together

`shared/lib/hvac-lab/room.ts` (the rules, pure), `roomClient.ts` (the connection), `LabRoom.tsx` (the lobby),
`LabCrew.tsx` (inside a call), `adoptBench` and `adoptUnit` in `engine/bench.ts`.

- One player makes a room and gets a five-letter key (no I, L, O, 0 or 1). Up to four join with the key, a link
  (`/hvac-lab?join=KEY`) or the scan code. The first in the room hosts and picks the call.
- **Invite, on the bench** (2027-01-02): opens a room on the call being worked, as it stands, without starting it
  over. Whoever joins lands on that unit. Inside a crew call the crew panel has Invite too.
- **What the room says about itself** (2027-01-02, after the owner's invite failed on a stream; every state has
  words, never a silent wait). `RoomStatus` in `roomClient.ts`:
  - `reconnecting`: a room that was open and lost its line comes back on its own. The call carries on; the bench
    says so; whoever is ahead brings the other's unit up when it is back. A room that was open is never `failed`.
  - `empty`: the key is good but nobody is in that room (mistyped, or everyone left). The guest is let in the moment
    someone is there, or opens it themselves.
  - `full`: four are in. Let in when a seat opens.
  - `failed`: could not connect at all; it keeps trying.
- **A reload keeps the seat.** The tab keeps its key, player id, place in line and call for ten minutes
  (`SavedRoom` in `room.ts`, session storage) and comes back as the same player on the same call.
- **Who hosts never goes by a device's clock**: a player joins after whoever is already there (`joinAt`).
- The room writes `[lab-room]` notes to the console and counts join results (never the key, never a call sign).
- The plan for everything after this (lobby, voice, battles, mentors, creators, classrooms, what each costs):
  [`hvac-lab-multiplayer-roadmap.md`](./hvac-lab-multiplayer-roadmap.md). The browser walk that keeps this working:
  `node scripts/walk-hvac-lab-room.mjs [BASE]`.
- The call opens for the whole crew on **one unit**: each player has their own screen, meter and leads, and the unit
  underneath is the same one. A switch one player flips, a wire they lift, a pause or a speed they set happens on
  every screen, with a line saying who did it ("Sam: Disconnect pulled."). See "One shared unit" below.
- **Every reading anyone takes goes into everyone's notebook**, tagged with who took it, and counts as proof for all
  of them (`adoptBench`). A crew can split the work the way two techs would.
- Words between players are picked from a fixed list (`SAYINGS`). Nobody can type onto another player's screen.
- An answer is announced as right or wrong, proven or not. Never which part.

### One shared unit

What crosses is the unit, never a player's meter: its state, its controls, whether it is paused, its speed, how long
it has looked this way, and the wires each player has lifted (`SharedUnit`, about 2,000 characters packed).

- **Who wins.** Every change to the unit counts up its `rev` and names who made it (`by`). A browser takes a unit
  that is newer than its own (a higher `rev`; at the same `rev`, the higher `by`), so two changes made at the same
  moment end the same way everywhere. The player whose change lost has their switch flipped again on top, so both
  changes are kept (`useBench` `adoptUnit`).
- **Keeping in step.** Each browser runs the unit itself between changes (it is the same unit from the same state, so
  they run the same). Every 2.5 seconds each says where its unit is (a `beat`: rev, by, the unit's own clock). A
  browser that is ahead of a beat sends its whole unit to bring the other up. That covers a player who had a sheet
  open (the unit waits for them, then catches up), a hidden tab, and a late joiner. There is no host for this: the
  player furthest along leads.
- **The first to close the customer's call starts the unit.** The others join it where it is.
- **Lifted wires** are kept per player. The unit has all of them off; power coming back on puts them all back.
- **A lock holds for the whole crew** (one lock for each person). When a player hangs their lock in the lockout
  panel it goes on the shared unit (`BenchRun.lock`, sent as `SharedUnit.locks`). While any lock is on a switch
  nobody can turn it on: not from the tray, the picture or a reset (`holdLocks`, run after every change), and the
  player who tried is told whose lock it is. The lock and tag hang on the switch in every player's picture and the
  tray shows a red lock with the name. With two locks on it, it stays off until both are off.
  - A player's own lock is theirs to say: if a unit arrives without it (two changes crossed), their browser puts it
    back, puts the switch back off, and sends the unit on (`adoptUnit` returns `again`).
  - It comes off with that player's repair, when they leave the call, or when they leave the room (the rest of the
    crew drops a lock whose owner is gone, `crewIs`).
  - The lockout panel follows the switch as it really stands: if a mate turns it back on before this player's lock
    is on, the steps after the switch have to be done again.
- **A repair is the player's own.** After a player names the part and repairs it, they are on their own repaired unit
  and take nothing more from the crew; the rest keep working. Their lock comes off, and any power switch they turned
  off to make it safe goes back on for the crew with the repair, unless a mate's lock is still on it.
- **Not trusted.** A unit from another browser is checked for its outline (`unpackUnit`), then against this bench's
  own unit (the same kinds of values in the same places, only wires and controls this unit has), then tried for one
  step with everything the screen asks of a unit, before any of it is kept (`adoptUnit`). What a mate did is said in
  the Lab's own words from the unit's own switch labels.
- **No words of their own.** Some of a unit's words reach the screen as they are (a fault code, an alarm). Every word
  a real unit holds is one short code ("lockout", "E10", "FANFAIL"), so that is all a mate's unit may carry: letters
  and digits only, no spaces, 24 at most, past the same filter as a call sign (`sharedWordOk`). A control that is a
  word (a mode) can only be set to a value the unit's own calls and switches use. This is the same bar as a call
  sign, not a higher one: a short made-up code can still be sent by someone who writes their own messages.

**How it travels.** A Supabase Realtime broadcast channel with presence, on the site's own project, with the public
anon key and no session. Nothing is written to the database and there is no table, migration or account. The
library loads only when someone makes or joins a room. Each player in a room is one Realtime connection, which
counts against the Supabase plan's limits (connections at once, and messages); a reading is about 700 characters and
a player sends at most one readings message every 1.5 seconds, one beat every 2.5 seconds, and the unit when they
change it (at most four a second).

**What is trusted.** Nothing that arrives. `readEvent`, `readMate`, `unpackEntry` and `unpackUnit` check every message's shape and
sizes; a mate's readings are graded as a batch and dropped if the unit's own rules can't make sense of them; each
mate is limited to 40 messages in 5 seconds. Anyone who has a room's key can join it and could send made-up
readings to that room's crew. There is no leaderboard, so the only people it touches are the ones who shared a key.

## What is counted

`shared/lib/hvac-lab/analytics.ts`. All ride on the existing `calculator_used` engagement event; no database change.

- `lab-app-start`, `lab-app-pick-<unit>`: Start pressed on the title screen, and the unit picked, in the app.
- `lab-do-<action>` (`LAB_ACTIONS`): the player card, a call sign set, each kind of share, dares sent, opened and
  beaten, rooms made and joined, calls played together. From the app and from a browser.
- Shown at Platform > Analytics > HVAC Lab: "The installed Lab app" and "The game around the calls".

## Checks

```bash
node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-player.mjs
node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-room.mjs
node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-shared-unit.mjs
node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-analytics.mjs
```

`verify-hvac-lab-room.mjs` takes about a minute: on all ten units it proves a call by its own walkthrough, sends the
readings across as a room would, and checks a mate who took no readings is proven by them.
`verify-hvac-lab-shared-unit.mjs` takes about 15 seconds: on all eleven units two benches share one unit through
every switch, a clash, a pause, lifted wires, locks, a player who fell behind, and units that are not well made.

By hand, in a browser:

1. `/hvac-lab?view=app`: title, Start, board, a unit, a call, back out the same way. Then at phone width.
2. Your card: type a call sign, pick a badge and a color, reload, and it is still there. Share the card.
3. Finish a call, share it, open the link in a private window: the score to beat is said as the call opens.
4. Two browsers (one private): make a room in one, join with the link in the other, start a call, take a reading in
   one and find it in the other's readings with the name on it. Say something. Flip a switch in one and watch it
   flip in the other, with the line saying who did it. Name the part in one, make it safe and hang the lock: in the
   other the power switch shows a red lock, the lock hangs on the picture, and it can't be turned on. Leave.
5. `/hvac-lab` with no `view`: the web page, exactly as before.

Only a real installed app proves the first screen: install the Lab app and open it. A Chrome window started with
`--app=<address>` reports itself as installed and shows the same thing.

## Not built yet

- Seeing where a mate's leads are on the picture.
- Scores kept anywhere but the player's own device (no accounts, no leaderboard).
