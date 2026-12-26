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
`LabCrew.tsx` (inside a call), `adoptBench` in `engine/bench.ts`.

- One player makes a room and gets a five-letter key (no I, L, O, 0 or 1). Up to four join with the key, a link
  (`/hvac-lab?join=KEY`) or the scan code. The first in the room hosts and picks the call.
- The call opens for the whole crew: the same unit with the same fault, each on their own screen and their own clock.
- **Every reading anyone takes goes into everyone's notebook**, tagged with who took it, and counts as proof for all
  of them (`adoptBench`). A crew can split the work the way two techs would.
- Words between players are picked from a fixed list (`SAYINGS`). Nobody can type onto another player's screen.
- An answer is announced as right or wrong, proven or not. Never which part.

**How it travels.** A Supabase Realtime broadcast channel with presence, on the site's own project, with the public
anon key and no session. Nothing is written to the database and there is no table, migration or account. The
library loads only when someone makes or joins a room. Each player in a room is one Realtime connection, which
counts against the Supabase plan's limits (connections at once, and messages); a reading is about 700 characters and
a player sends at most one message every 1.5 seconds.

**What is trusted.** Nothing that arrives. `readEvent`, `readMate` and `unpackEntry` check every message's shape and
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
node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-analytics.mjs
```

`verify-hvac-lab-room.mjs` takes about a minute: on all ten units it proves a call by its own walkthrough, sends the
readings across as a room would, and checks a mate who took no readings is proven by them.

By hand, in a browser:

1. `/hvac-lab?view=app`: title, Start, board, a unit, a call, back out the same way. Then at phone width.
2. Your card: type a call sign, pick a badge and a color, reload, and it is still there. Share the card.
3. Finish a call, share it, open the link in a private window: the score to beat is said as the call opens.
4. Two browsers (one private): make a room in one, join with the link in the other, start a call, take a reading in
   one and find it in the other's readings with the name on it. Say something. Leave.
5. `/hvac-lab` with no `view`: the web page, exactly as before.

Only a real installed app proves the first screen: install the Lab app and open it. A Chrome window started with
`--app=<address>` reports itself as installed and shows the same thing.

## Not built yet

- One shared unit that every player's hands are on at once. Today each player has their own copy of the unit.
- Scores kept anywhere but the player's own device (no accounts, no leaderboard).
