# HVAC Lab multiplayer: master roadmap

Owner's brief, 2027-01-02: turn "Play together" into a full multiplayer training and entertainment platform
(working name for the lobby: Altair Live), starting by finding out why an invite failed on a live stream the night
before. This file is the plan of record. Update the status lines as phases land; do not start a phase's paid service,
destructive migration, architecture replacement or production deploy without the owner's yes.

Rules that hold for every phase:

- Single player stays fast, free, and needs no account.
- Nothing fake: no bots or recordings shown as live players, no placeholder shown as working.
- One multiplayer layer for every unit. A new unit gets multiplayer by being a `LabKit`, not by new room code.
- Real HVAC behaviour: the simulation is the same one the single-player bench runs.
- No recurring cost without the owner's yes. Everything built so far costs nothing beyond the site's own Supabase project.
- Ship behind the smallest switch that protects what is live (a hidden link, a draft PR and its preview).

---

## Where things stand (2027-01-02)

### What is already built and live

| Piece | File | What it does |
| --- | --- | --- |
| Room rules | `shared/lib/hvac-lab/room.ts` | Five-letter key, the crew of four, who hosts, every message's shape and size checked, a reading packed for the wire. Pure module. |
| Room connection | `shared/components/resources/hvac-lab/roomClient.ts` | One Supabase Realtime channel per room (broadcast + presence) opened with the public key. No database writes, no sign-in. |
| Room screen | `LabRoom.tsx` | Make a room, join with a key, share it (link, copy, text, email, QR), the host picks unit and call. |
| In-call crew | `LabCrew.tsx` | One shared unit: switches, lifted wires, locks, pause and speed cross; readings cross into everyone's notebook; eight fixed things to say. |
| Shared unit engine | `shared/lib/hvac-lab/engine/bench.ts` ("one unit, shared by a crew") | `rev` + `by` settle two changes made at once the same way everywhere; a browser that fell behind is brought up by whoever is ahead. |
| Checks | `scripts/verify-hvac-lab-room.mjs`, `verify-hvac-lab-shared-unit.mjs` | Keys, crew order, message checking, evidence crossing on all units, shared unit convergence. |
| Browser walk | `scripts/walk-hvac-lab-room.mjs` | Separate visitors on a running site: link, sync, mid-call join, wrong clock, typed key, empty key, full room, reloads, dropped line, invite from a call. |

### Why the owner's invite failed (evidence, live site, 2027-01-02)

The plain path works on the live site: two separate browsers, host makes a room, guest opens the link, both are in
the call in under a second; the same from the installed app's address to a phone. So the failure was in a path
nobody had walked. Five were found by reproducing them on the live site (`scripts/walk-hvac-lab-room.mjs` now keeps
them fixed):

1. **A dropped connection was permanent.** Host offline for 40 seconds, then back: the room screen stayed on
   "Couldn't reach the room" and, in a call, the crew's unit stopped crossing for the rest of the session, while the
   list of who was there looked fine. On a PC that is streaming, a blip like this is likely. *Most probable cause.*
2. **A wrong or old key made a new empty room, silently.** Guest opens a key nobody is in: "Nobody else is here yet.
   Give someone the key", as if they were the host. Host and guest each wait alone. A key read out on a stream and
   typed by a viewer is exactly this.
3. **A reload dropped the host out with nothing said.** The room lived only in the page's memory; the address had no
   key. The guest kept working a call nobody hosted.
4. **Host went by each device's clock.** A guest whose clock was three minutes behind was taken for the first in the
   room: it got the host's panel, and never got the call the real host had started.
5. **There was no way to invite someone into a call already being worked.** The only path was to leave the call, make
   a room and start a new one. "Invite another person into my session" had no button.

Also found: a fifth player was told to check their connection (the room was full).

Not known: which of these the owner hit. The Lab's counts would narrow it (Platform > Analytics > HVAC Lab: "Made a
room", "Joined someone's room", "Played a call together" for that evening), but reading them needs the owner signed
in. From now on the room also counts "Got into a room with someone else in it", "Joined a key nobody was using",
"Was told the room is full", "Could not connect", "Reconnected", "Came back after a reload" and "Invited from
inside a call", and writes `[lab-room]` notes to the browser console (never the key, never a call sign).

### Is the current architecture right for the long run?

For co-op and mentoring: yes, keep it. Browsers pass small messages over one managed channel; there is nothing to
host, it costs nothing at our size, and the shared-unit engine already converges.

For ranked battles, leaderboards that mean something, paid coaching and classrooms: no, and it cannot be patched to
be. Every browser holds the whole simulation, including the fault, and nothing outside the players decides who was
first or what was true. Those phases need a small authoritative service and accounts (Phase 1b below). That is a new
piece beside the current one, not a rewrite of it: the engine is a pure module that runs the same on a server.

---

## Phase 0: audit and repair — status: built, on a preview, waiting for go-live

Done in PR 363 (`lab/multiplayer-repair`):

- Reconnect: a room that was open is `reconnecting` until it is back, on its own; the bench says "Connection lost.
  Reconnecting to your crew", then "Back with your crew"; whoever is ahead brings the other's unit up; readings taken
  meanwhile are sent when the line is back. The keep-alive runs in a worker so a background tab is not dropped.
- Empty key: "Nobody is in this room right now..." with no invite to send; the guest is let in the moment someone is
  there, or can open the room themselves (a class told to meet at a key).
- Full room: "This room is full (4 of 4)"; let in when a seat opens.
- Join order: a player joins after whoever is already there (`joinAt`), whatever their clock says.
- Reload: the tab keeps its seat for ten minutes (session storage: key, player id, place in line, the call) and
  comes back to the same call as the same player; a host stays the host.
- A call started while a player's line was down reaches them from the unit's own messages.
- Invite, on the bench: opens a room on the call being worked, as it stands, without starting it over; the sheet
  shows the key, the link, a QR code and who has arrived. Inside a crew call the crew panel has Invite too.
- Diagnostics: `[lab-room]` console notes and seven new counts. Never the key.

Acceptance (all automated in `scripts/walk-hvac-lab-room.mjs`; run it against the preview, then against the live site
after go-live): two independent visitors join the same deployed session, flip a switch each way, survive a reload
each, survive a dropped line, and a guest invited from inside a call lands on the unit as it stands.

Still needs a person (the two-device test, below): two real devices on two networks, an iPhone's Safari, and the
installed app as host.

Known limits after Phase 0:

- A room exists only while someone is in it. There is no "this session has expired": an old key is an empty room.
- If everyone's page is closed the call is gone; nothing is stored.
- A host who is alone and reloads gets the call back from its start (nobody was there to hand the unit back).
- Playwright's Firefox and WebKit are not installed on the build PC, so those engines are not walked automatically.

### The two-device test (owner, about five minutes, after go-live)

1. PC on home internet: open the Lab, start any call, press **Invite** on the bench. A key and a link appear.
2. Phone on **mobile data** (Wi-Fi off): open the link. You should land in the same call within a few seconds.
3. On the PC flip the power switch. The phone's switch should follow within two seconds, with a line saying who did it.
   Flip it back on the phone. The PC should follow.
4. On the phone, turn on airplane mode for 20 seconds, then off. The phone should say "Connection lost. Reconnecting
   to your crew" and then "Back with your crew", with no reload.
5. Reload the page on the PC. You should come back to the same call, still the one who picks calls.

If any step fails, send: which step, what the screen said, and (on the PC) the lines starting `[lab-room]` from the
browser console (F12 > Console). They carry no key.

---

## Phase 1: universal multiplayer foundation

### 1a. What already holds (reuse)

- Independent of any one unit: the room and the crew code know a `LabKit`, never a furnace.
- Shared state vs a player's own: the unit (state, controls, lifted wires, locks, pause, speed) is shared; the meter,
  leads, open panels, camera and notebook are each player's own; readings are shared on purpose.
- Ordering and conflicts: `rev` / `by`; duplicate and out-of-date messages are dropped; a reconnect resyncs.
- Checking: every message is checked for shape, size and sender; a mate can send 40 messages in 5 seconds at most.
- Lifecycle today: make, invite, join, start, active, reconnecting, closed. Roles today: host, player.

### 1b. What is missing, and the proposed way

| Need | Why the current way can't | Proposed |
| --- | --- | --- |
| A session that outlives its players, expires, and can be ended | Nothing is stored | A `lab_sessions` table (id, key, unit, call, mode, host, status, created/ended, last state), written by route handlers with the service role after checks; rows cleaned by a daily cron. **New migration: needs the owner.** |
| One authority for scoring and hidden faults | The fault is in every browser | Battles only: the server picks the fault and keeps it; the browser gets the unit without its `parts`, sends actions, and the server runs the same pure engine and answers with readings. Co-op keeps the cheap browser-to-browser path. |
| Roles: mentor, instructor, spectator, moderator | Only "first in line hosts" | A `role` on the presence record, granted by the host (or by the session row for classrooms); spectators are not counted in the crew of four and send nothing to the unit. |
| Ready / start / completed states | The host just starts | A small session state machine in `room.ts` (pure), carried in the host's "this is the call" message; later in the session row. |
| Identity for rankings and public rooms | No accounts in the Lab | Optional Lab accounts through Supabase Auth (email link or Google), only when a player wants ranked play, a public room, or to coach. Guests keep private co-op with a call sign. |

Acceptance for 1b: a battle where neither browser ever holds the fault's name; a session row that a reload, a
second device and a spectator all agree on; a unit added to the Lab gets co-op, battle and spectate with no new
multiplayer code.

Cost: a server-checked action is one route call (Vercel function) and one row write. At our size that is inside
the current plans; see the cost table.

## Phase 2: Altair Live lobby

Status: not started. Reuse: the app's game front (`LabAppShell`), room cards from `LabRoom`, the share row.
Needs Phase 1b's session table for public rooms (a list has to be stored somewhere); private rooms, friends'
links and "create a room with options" (unit, fault or random, level, player limit, spectators, password, host
approval) can ship before it on the current channel.
Empty-lobby risk: the first lobby screen leads with things that work alone (daily call, a recorded opponent shown as
recorded, "invite a friend") and shows public rooms only when there are any. Never a fake count.
Acceptance: make a private room with options in under three taps; a public room shows up on a second device within
five seconds and disappears when it empties.

## Phase 3: real-time communication

Status: fixed phrases only (on purpose: the Lab is used in classrooms). Text chat between strangers needs moderation
first (mute, block, report, host removal, rate limit), so order is: pings and highlights, then voice, then chat.

- Pings, component highlighting, shared readings, shared notes: on the current channel, no new service.
- Voice, recommended: browser-to-browser audio (WebRTC) for the crew of four, set up over the room's own channel,
  Cloudflare STUN, and Cloudflare TURN for the pairs that cannot connect directly. Push-to-talk and open mic, mic
  pick, per-player volume, mute, deafen, speaking rings. Voice never blocks joining. No recording.
  **Needs the owner:** a TURN key in the Cloudflare account (free allowance below) and one server route to hand out
  short-lived TURN passwords.
- Voice, alternative: LiveKit Cloud (rooms, selective forwarding, easier past four players). Better for creator
  events and spectators with audio; a paid service past its free allowance. **Needs the owner's yes.**
- Younger users: voice off by default in class sheets and classrooms; an instructor turns it on.

Acceptance: two devices on two networks talk within five seconds of joining, with one of them behind a network that
blocks direct connections; muting is instant; leaving voice never leaves the call.

## Phase 4: co-op troubleshooting (first polished mode)

Status: working core (shared unit, shared readings, locks, invite from a call). Missing: a shared diagnostic
workspace (complaint, shared notes, suspects, repairs made, verification), a crew report at the end (the fault, how
the crew found it, what each measured, missed chances, unneeded actions, safety), pings on the picture, and a crew
walk-through of the lockout. Start on the furnace and the air handler (the two most finished units), then every unit
through the kit. No new service.
Acceptance: two players split a call (one on line voltage, one on low voltage), prove it between them, and the
report names what each did.

## Phase 5: mentorship

Status: not started. A mentor is a role that sees the apprentice's leads, tool and readings live (their own bench
mirrors the apprentice's), can point, pause and explain, assign a fault, and write feedback. Free and
community-run first. The coaching marketplace (profiles, verified experience, rates, scheduling, payments, payouts,
refunds, disputes, a platform fee the owner sets) is designed for but not built: it needs accounts, Stripe Connect
and identity checks, each its own decision.

## Phase 6: battle arena

Status: not started. Needs Phase 1b (server-held fault and scoring). First modes: unranked 1v1 race and an
asynchronous daily challenge (works with nobody online), then ranked. Scoring order: right cause, repair, verified
operation, safety, efficiency, time; random part swapping and unsafe steps cost more than time saves; a critical
safety step missed can disqualify. Rubrics come from each call's `evidence` (already in every kit), which accepts
more than one sound path. Ranks are game ranks, never licenses. Nothing to buy that helps you win.

## Phase 7: creator and streamer mode

Status: not started. Streamer mode (hide keys, names and notices; clean capture; audio controls), a read-only
spectator view and an OBS browser overlay (scoreboard, timer, names) built on the spectator role; creator rooms with
a public event link; result cards with a link back to the Lab; replays from the session's own event log (needs 1b).
Consent before anyone's name or voice goes on a stream.

## Phase 8: community and retention

Status: daily call, ranks, dares and player cards are live. Add: async challenges against a recorded run (labelled
as recorded), weekly boards, scheduled events, friends and recent crew (accounts), groups for schools and shops.

## Phase 9: classrooms and commercial training

Status: class sheets are live (no accounts). Add: private classrooms, instructor dashboard, assigned scenarios,
progress and reports, instructor-set faults, live demonstration (mentor role at class size), shop seats. Org
permissions are separate from community ones. This is the B2B line; it rides on accounts and the session table.

## Phase 10: security, performance, scale

- Only meaningful changes are sent: a unit message on a change, a small "where my unit is" beat every 2.5 seconds,
  readings a few at a time. Never a frame stream.
- Today's limits to remember: anyone with the key can join (keys are 5 of 31 letters, about 28 million); messages
  are checked but not signed; the anon key is public by design.
- Before public rooms: per-IP limits on session routes, host removal, block and report, passworded rooms, and the
  Realtime channel made private (Supabase "private channels" with a short-lived token) so a key alone is not enough.
- Load: `scripts/walk-hvac-lab-room.mjs` for behaviour; a headless message soak for 50 to 500 players before any
  public launch.

### What it costs (checked 2027-01-02; re-check the linked pages before deciding)

What a player uses today: one Realtime connection while in a room. In a call each player sends about 25 messages a
minute (a beat every 2.5 seconds, plus changes and readings). Counting each message once when sent and once for each
player it is delivered to (how Supabase's usage page counts Broadcast, as I read it: confirm there), that is about
50 a player-minute in a room of two and 100 in a room of four; 75 is used below. A two-player half-hour call is
roughly 3,000 messages; four players about 12,000.

| Players in rooms at once, 2 h every day | Realtime connections | Messages a month | Supabase Realtime |
| --- | --- | --- | --- |
| 2 | 2 | about 0.5 million | inside Free (200 connections, 2 million messages) |
| 10 | 10 | about 2.7 million | over Free's messages; inside Pro ($25 a month: 500 connections, 5 million messages) |
| 50 | 50 | about 13.5 million | Pro plus about $21 (8.5 million over at $2.50 per million) |
| 100 | 100 | about 27 million | Pro plus about $55 |
| 500 | 500 | about 135 million | Pro plus about $325; at the Pro connection line |
| 1,000 | 1,000 | about 270 million | Pro plus about $660 messages and about $5 to $10 connections ($10 per 1,000 over) |

Those message figures are a ceiling from today's chatty beat; halving the beat halves them, and it should be done
before 100 players. Which Supabase plan the project is on was not checked (needs the dashboard).

Voice, browser-to-browser with Cloudflare: STUN is free; TURN's first 1,000 GB a month is free, then $0.05 per GB.
Voice is about 15 MB an hour per relayed stream, and only some pairs need the relay, so 1,000 GB is tens of
thousands of player-hours. Voice through LiveKit Cloud: the free plan lists 5,000 WebRTC minutes a month and 100
people connected at once; four players for one hour is 240 minutes, so about 20 such hours a month before it costs.

Sources: supabase.com/docs/guides/realtime/pricing, supabase.com/docs/guides/realtime/limits,
developers.cloudflare.com/realtime/sfu/pricing, developers.cloudflare.com/realtime/turn/faq, livekit.com/pricing.

## Phase 11: analytics and validation

Live now (Platform > Analytics > HVAC Lab, "around the calls"): rooms made, joined, calls played together, and from
PR 363 the join result (met someone, empty key, full, could not connect), reconnects, reload returns and invites
from a call. Join success rate = "Got into a room with someone else in it" over "Joined someone's room".
To add with later phases: time to join, session length, players per session, voice use, co-op and battle
completion, returning multiplayer players, visitors arriving from a shared link, cost per active session.

---

## Order of work

1. Phase 0 go-live, then the live walk and the owner's two-device test.
2. Phase 4 polish on the current channel: crew workspace, crew report, pings.
3. Phase 3 voice (needs the owner's Cloudflare TURN key, or a yes to LiveKit).
4. Private rooms with options and the first Altair Live screen (Phase 2, no stored list yet).
5. Phase 1b (session table, server-held battles, optional accounts): a migration and an architecture addition, each
   with the owner's yes.
6. Battles, mentorship, creator tools, classrooms on top of 1b.
