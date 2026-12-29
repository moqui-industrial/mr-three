# IronStone THREE — P6 to P9: rooms, people, meetings, sound and venues

December 27, 2026 — approved. It takes the place of the sections P6 to P9 of the [implementation plan](impl-initial.md), which keeps what
is built (P0 to P5), the ground rules ([§4](impl-initial.md#4-ground-rules)) and the phases after these. At the end every house has a
room, the street shows the work moving, people see each other, meetings can be walked into, and sound fades with distance. How each part
is meant is in the [technical design](design-technical.md) and the [world design](design-world.md).

| Phase | Repositories | State |
| --- | --- | --- |
| [P6 Every room and the street](#p6-every-room-and-the-street) | mr-three, mr-boss, mr-mantle, mr-moqui | Built and reviewed December 27, 2026; in the full run of December 28, 2026 |
| [P7 People](#p7-people) | mr-moqui, mr-three | Built and reviewed December 27, 2026; in the full run of December 28, 2026 |
| [P8 Meetings](#p8-meetings) | mr-moqui, mr-three | Built December 28, 2026; in the full run of that day |
| [P9 Sound and venues](#p9-sound-and-venues) | mr-moqui, mr-three | Built December 28, 2026; in the full run of that day |

## Decisions

The owner decided from December 26 to 28, 2026:

- P6 to P9 go on now, in place of the four-week use test.
- The socket and call changes in mr-moqui go on master now. Each gets its own security review, since the review for 0.1.0 is not
  closed and will have to read them.
- Layout E, the landmarks and all names are approved.
- Free CC0 figures only.
- A person sees others only where they are shown themself (P7).
- Entering a meeting room or a venue opens a join view, with microphone and camera off; "Join" takes the person into the meeting, rings
  nobody and puts nobody live (P8).
- Nobody in a meeting is hidden: who has no figure there, by choice or as they joined elsewhere, has a plaque and stands in the roster (P8).
- Each tab is somebody of its own, with the first four characters of its random id as a label where two of one user are seen: a figure in the town (built after
  P7), and in a meeting its own picture, microphone, hand and seat (P8). *Move to this device* stays beside it.
- In the chat only what is live has the label: who is typing and who is in the room, one's own other tabs included. A message has none, as it is kept and the
  label says nothing once the tab is closed (P8).
- Listening and the microphone are two choices, both off at first, and nothing of the voices in a place is recorded, logged or kept. Each tab has its own, and is
  silent to one's own others (P9).
- IronStone HOME is to have a world of its own, apart from the village, and children are welcome there. The village is the business's, and a guarded account (a child's) does not
  enter it, also where the child works for the business. That is the village's rule (`script/Entry.js`). The places, the voices and the engine, which the
  world of HOME can use as well, have none: each world says who comes in. Nothing of that world is planned yet.
- The test budgets stay at 12 s (server) and 10 s (browser). They are raised only with the owner's agreement and measured numbers.

**What reading the code changed** against the phases as written in `impl-initial.md`

- All 18 building sheets match today's menus. The Drawing office sheet needs no rewrite.
- Reading keys are global today (`counts`, `returns`, `receiving`), so 18 more rooms would collide. They become per app first.
- `world-source` can already run a change. Acts need a mark that sets them apart from readings, and the mr-three side.
- Holidays exist already (`mantle.work.ResourceServices.get#PartyCapacity`). No list of firing alerts exists.
- The media server already sends each voice separately, so volume by distance works in the browser without N5.
- `CallSession`, `CallParticipant` and `CallLeg` rows are kept. A street call would have to delete its own, or it would record who was where; so P9 has no call and
  no row, as a deleted one is still in the database's log and its backups.
- Away from the call page the call dock turns off all but one camera, so N15 is required for faces in P8, not optional.
- The people kit already has a body for the distance.

## P6: every room and the street

**6.0 The test runner's wait** after each browser feature was made short in mr-moqui on December 26, 2026, before this began.

**6.1 Foundation** (first, one agent)

- **A room generator run at build time**, `build/rooms.mjs`: it reads a short grouping file per house (stations, their sections,
  readings with kind and look) and writes an ordinary `mod/millrace/world/<house>.json`, with `--check` as `build/plan.mjs` has.
  Room checks, the cut of what a person may not see, and hand tuning then work as they do now. Generating at run time waits for P12.
- Generic fittings and trade styles in `js/pure/fittings.mjs` and `room-shell.mjs`; the five missing kinds (balance, trend, pegs,
  tray, bell) in `room.mjs`, `decorations.mjs` and `looks.mjs`.
- Keys, sources and sentences per app: `RoomSources.js` and the word tables of `script/Room.js` are split into one file per app.

**6.2 Owning apps and framework** (beside 6.1)

- `find#FiringAlerts` with a `firing` filter on the Alerts page (`ReportAlerts.js`, `ReportServices.xml`).
- Manufacturing's `kpi.value` passed on in its `HomeServices.xml`; Marketing's registrations as numbers.
- List filters where a count has none (short and high-priority work orders), and a technician taking a work order themself.
- The mark for acts in `shell.rs` and the XSD.

**6.3 Rooms** (after 6.1, two agents)

- 6.3a: Commons, Comms, Commerce, Sales, Marketing, Customer Service with Grok the Rock.
- 6.3b: Products, Purchasing, Manufacturing, Maintenance, People, Insights with Survey Glass, Admin, and the five works houses.
- System and Dev AIDE get readings; Tools, Dashboards and Gallery hold books only, at most a bell for firing alerts.
- A reading is offered only where its link opens exactly what it counted (`RoomLists` compares them); otherwise it opens the page
  without a count. No pay figures anywhere. Each room has one small motion of its own.

**6.4 Street, HUD and acts** (beside 6.3, one agent)

- Handcarts at the stops of the paths, each with a count and its list. "Packed, not invoiced" is left out: no service counts it.
- Job board, holiday and calendar dressing, ridge terrace, notice board.
- Signs: entity `WorldSign`, a settings page, number cards from `ReportServices.render#Dashboard`. Entity `WorldSourceNormal` for
  normal ranges.
- HUD: scope pennant, work tracker (three lines from Commons' today sources), waypoint, satchel.
- Acts through one service, `SpaceServices.do#Act`, by POST: take a case (with Undo), take a work order, clock in or out, stop a timer.
  A refusal is said in words. What posts, pays or ships only opens its real form.
- The four guided walks, and one along each path, as data. Effect sounds from CC0 sources, off at first.

**Where it is built otherwise**

- "Take it" is on the job board alone. The Unclaimed basket (Mending porch) and the Hook board (Repair shed) count the same work and
  lead to its list, where the app's own button takes it: a station says how many there are, and the act needs one record.
- The effect sounds are made in the browser (`js/sounds.mjs`), with no file, so no CC0 source is needed for them.
- The active organization is chosen in Accounting, as everywhere in the apps. Someone who works in several and does not have Accounting,
  as a buyer, sees all of theirs and is told how many; a choice of their own would have to come from the shell.

**Usable when:** every house has a room; the counts along each path match the lists they open; a user who may only view an app is
refused its act; a new hire can follow Distribution from end to end.

## P7: people

**7.1 A `room` family on `/notws`** (mr-moqui, one agent)

- New `crates/moqui-host/src/notws/room.rs`, modeled on `form.rs`. A slot in `notws.rs` holds the newest snapshot, so positions never
  fill the queue that calls and notifications share. About five snapshots a second, the nearest 50 people, own size and rate limits.
- **Admission** by a new conf provider kind, `socket-room`, run as the user with authorization on. It is asked again within a minute,
  and an error never extends it. The server checks coordinates against the zones, not the zone a browser claims.
- **The glass:** someone without the app gets positions behind it under an id that changes at every crossing, with no name or figure.
- **Names** follow the framework's own rule (`watch/names.rs`): full names within an organization, usernames across, none for the
  invisible. This replaces the plan's "staff under their display name".
- Short messages: point, follow, knock, emote, counter flag. Only the flag crosses the glass, without identity.
- **Cluster:** nodes announce rooms with people in them and send snapshots directly, replacing one not yet sent. Nothing goes over the
  `notify` transport.

**7.2 In mr-three** (two agents): the admission service (`Presence.js`, reusing `Entry.js`, `Doors.js`, `Room.js`), `js/presence.mjs`,
smooth movement, more looks from the free figures, the distant body and figures without a shadow to stay within 300,000 triangles,
people on the small map, talk and follow. Being shown (with place, only in town, not at all) is asked of each person first; until they
answer they are not shown. External accounts are refused until P10.

A person sees others only where they are shown themself. Someone who is not shown sees nobody there either, so nobody watches unseen;
the page says so beside the setting.

*Built, and where it is otherwise than planned* (how it works is in the [guide](../docs/Village.md#others-in-the-town), the framework's part in
its guide [Comms, Rooms](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Comms.md#rooms)):

- *Positions have a state of their own beside the socket's queue (`room/latest.rs`), and what a place says is asked on workers of its own, so no
  crowd of joins puts anybody out. A mark behind the glass and its person are told a second apart, both ways. Who watches the border can still
  often tell whose mark it is.*
- *One word crosses the glass, the bell of a counter, and it says of nobody who rang.*
- *"In the streets only" shows nothing while any app is open, one without a house included. "In the streets and in the houses" shows the person at
  the house of the app they have open, and the question says so.*
- *Whether they are shown is set by the person alone, whichever way the preference is written: mr-moqui has `own-preference` in the conf for it.
  An agent, a key, or an administrator who signed in as them can only choose that nobody sees them.*
- *Who signed in as somebody else, and a presenter, are in no place. The framework's socket refuses them, as the admission service cannot tell.*
- *A look is six ids of `kits/figures.json`, chosen in the settings, or drawn by random text the server keeps for the user until they are away for half a day. No word of a person's own goes to
  others by it.*
- *Everything about the others is in one menu, People (O): who is here or why nobody can be told of, signs to all, who sees the person, and
  the way to the same as text. On a phone it is behind the compass, and in More where there is no small map.*
- *Each tab of a user is a person in a place, with a label where somebody sees two of them, and keeps its id there through a reload or a lost connection (asked for
  by the owner after the phase; at first a user was one person at the page used last). Two with a block of the
  chat between them are not told of each other. Who stands in a bay that others may not know of sees nobody who is not to know.*
- *"In the streets only" leaves the figure in the street where it stood while an app is open, as the door it came out at would tell the app.*
- *Not there: a sign that somebody has an app or the same page open, as a page says where its person stands and nothing of what they read, and with it the
  opened screen offered to who walks along; a pose for reading, in a call and away, which the name's sign says; an answer to a knock; and sitting down
  on a bench.*
- *Added after the phase, with the owner's yes to the download: three more bodies of the same free pack, a jacket, a bearded one with a broad belt and a
  hooded one. They are without weapons, and a hood takes no hat.*

**Usable when:** two browsers see each other move; a changed script in a front room learns no name from the back; a lost app ends its
back room within a minute; someone not shown is not sent at all; closing the last tab leaves nothing stored.

## P8: meetings

**8.1 Calls** (mr-moqui, `Calls.js`, `CallServices.xml`, `WebrootCall.js`)

- **Quiet start:** `start#Call` gains `quiet`: nobody is rung and no missed calls are written. The chat room row is locked so that two
  people walking in together make one call. The first person in is host, but a room that keeps transcripts starts none until someone
  asks for it.
- **State for members:** a push with the number of people inside, merged in large rooms, and `get#RoomCalls` for door signs.
- **Client hooks (N15):** join listening only, without a microphone error; add a microphone later; volume per person; the wanted video
  layer; mute and raised hands told to late joiners, with their order.
- **Whiteboard (N13):** `exportToCanvas` from the bundle and a read-only live board, loaded only for a wall in view.

**8.2 In mr-three**

- `WorldRoom` with its settings page, door signs and knocking, two seeded general rooms, `world.json`, and `/qapps/venue?chatRoomId=<id>`.
- The **Clock-face room**: screen wall, board wall, plaques with camera pictures (only those in view, small layers), "Open here" for a
  followed screen, and the furniture: quill, agenda, sandglass, speaking order, notes desk.
- "Join in 3D" on the call window, and on a calendar event whose link names a call. Mantle gets no new field.
- Joining goes by the venue screen's own transitions, the calls' template with the right to join that call asked first, so someone without
  Comms can join.

*Built, and where it is otherwise than planned* (how it works is in the guide, [Meetings](../docs/Village.md#meetings), [A room to meet
in](../docs/Village.md#a-room-to-meet-in) and [A meeting](../docs/Village.md#a-meeting); the framework's part in [A room's
meeting](https://github.com/moqui/mr-moqui/blob/master/docs/interfaces/WebRTC.md#a-rooms-meeting)):

- *The right to a meeting is the right to join its call, asked in one place (`script/Meetings.js`) for the venue, its place, the doors and the
  directory. The venue's screen names the requests of the call one by one. Those that reach people or numbers outside the chat room are not
  among them, and the call's own window does not offer them while the meeting goes on in 3D.*
- *The two general rooms are kept by a follower of the grant and a job, as a chat room has members and no rule. An account that cannot sign in for the
  moment keeps its place in them. Who has `THREE_WORLD_ADMIN` moderates them.*
- *A knock is told to people of ours in the meeting and to nobody from outside, and whoever knocks is not told whether anybody is there.*
- *"Not now", or going elsewhere while one joins, leaves the call as soon as it has answered, with both devices off at once.*
- *A figure is joined to its plaque by the user id, which the framework tells of everybody in a meeting's place and of nobody elsewhere without the chat's
  rule (`memberIds`): the call has told these ids to the same people already. Without it somebody whom one may not write to had a figure and a plaque.*
- *Seats, pictures and hands go by the leg of the call, and what is counted is persons. A figure finds its leg by the tab where both have one.*
- *The stage is brought up to date before each picture and not after it, or every change would cost a second one. While the page is hidden nothing is
  received, and on a poor network a shared screen leaves initials in place of the cameras, as the call receives no other video then.*
- *That a meeting is recorded is said by a lamp in the room and in the text, and in a line of its own while something covers both, another page too.*
- *Each browser tab is somebody of its own in a meeting, with one id for the town, meetings, calls and the chat (`moqui.tab`). The view before the meeting asks who is in it by
  another tab whether this one comes in too or in its place. The server says which leg is the asking tab's, so the page keeps no note of a meeting over a reload; the note
  was good for two minutes and the tab's id is for ten seconds, so who comes back to the page later is told of a page without a connection instead.*
- *One's own other tab is silent until asked for, with the control beside its name in the text.*
- *What the venue has no request for is said as the call is joined, and the call's window leaves it out by itself (`without`).*
- *Not there: a camera and a screen of one person received apart, as the media server takes one layer for a leg; the pictures inside a board, for who has not
  the Comms app, which serves them; the laser and ink on the wall, which are where the screen lies flat; an end-to-end encrypted meeting in an app window of the
  desktop client, which goes on in its main window, where the keys are.*

**Usable when:** someone on the ordinary call page and someone who walked in see each other's faces in one meeting; a shared screen
opens flat from the wall; a call member without the world grant enters the venue and not the town.

## P9: sound and venues

- **Space call** (mr-moqui): a call kind of its own, joined only through the P7 socket for the place the server has the person in.
  Audio only, enforced in the media server. No host, recording, captions, stage or transfer; no log and no status. Its rows are deleted
  as people leave. An incoming call leaves it.
- **Distance sound** (mr-three): full within 3 m, silent at 15 m. Listening and microphone are both off at first. One call per
  enclosure, the front and back of a house apart. The sound panel says plainly that anyone in the place may hear, because each browser
  receives every voice there. Someone not shown can neither listen nor speak.
- **Summit table, Great hall, Cliff theatre**, for 50 people at most.

*Built, and where it is otherwise than planned* (how it works is in the guide, [Talking to who is near](../docs/Village.md#talking-to-who-is-near); the framework's part in
[Comms, Voices in a place](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Comms.md#voices-in-a-place) and
[WebRTC](https://github.com/moqui/mr-moqui/blob/master/docs/interfaces/WebRTC.md#voices-in-a-place)):

- *There is no space call. The places of `/notws` say at each turn who may hear whom, and tell it to an engine of its own in the media server, on a thread of its own: no row, no
  host, and no way for a recorder, captions, an agent or a phone to reach a voice. It fails closed: not known is silent.*
- *A page has one connection for all places, through every door, with eight lines to hear on. Of those it may hear, the nearest eight who talk are sent; the page makes them louder or
  quieter. A voice passes only between two who are each told of the other.*
- *The microphone is turned on for one place by a press, and is off behind each door, as an app opens and as a call rings; it is on again by itself only after a lost connection that is back within ten
  seconds. One microphone of a person is on at a time. Listening goes on by itself.*
- *One server only: with another live member of a cluster there is no Talk. Two members that disagree about who left would be up to ten seconds of a listener
  nobody sees; that is a step with a security review of its own.*
- *50 people with a line in one space, and 100 lines on a server, which take 59% of a core of an M1 Pro when all talk. Linux was not measured.*
- *The grounds are level, as the walk and the places know no height: what rises behind the last row is scenery. The Great hall stands in a park. The Cliff theatre's screen
  stands over the stage, and is not the town's dome.*
- *A layout can be `open`, have high walls (`high`) and lie in a city, clouds, a park or by the sea (`outside`). Rows of seats are made by `build/rooms.mjs`, whose `--check` reads every venue.
  High screens are seen through from behind.*
- *At most 16 cameras are received at once (9 at Medium, 4 at Low), as 48 are more than a browser decodes.*
- *Not there: an audience beyond 50, a range kept by the server (N5), muffling, left and right, a sign of who talks just now, not hearing one person without a block, and voices for link
  guests, agents and programs with a login key.*
- *Left for people: two loudspeakers in one room, an iPhone, Safari and Firefox, and a network with TURN alone.*

**Usable when:** two people outdoors fade with distance; nothing is heard through a door; a browser outside a place is refused its
sound; an afternoon of walking leaves call histories empty.

## How the work runs

- At most three agents at a time, in worktrees under `target/sec-wt`, one Rust build at a time. Agents run focused tests only.
- After each phase: a review by other agents, with a separate security review for 6.4's acts, 7.1, 8.1 and the voices of P9; the
  findings fixed; pictures looked at; the plan, guides and attack-surface files updated; commits on master; and a report to the owner.
- **Documents of mr-moqui that change:** `docs/security/Attack-Surface-{Routes,Comms,Cluster-Edge}.md`, `docs/tools/Comms.md`,
  `docs/interfaces/WebRTC.md`, `docs/Privacy.md`, `docs/ui/Qvt-Client.md`, and a line in `plans/Security-Review2.md` naming the commits
  its last pass has to read.
- New texts are written so that they can be translated; Spanish and Chinese stay in P13.

## Verification

- **Each phase:** the "Usable when" sentence as an acceptance spec, run alone. One regression test per access rule, shown to fail without
  the rule. `moqui check`, `check --hemp`, `lint --screens`, `lint --scripts`, `build/plan.mjs --check` and `build/rooms.mjs --check`.
- **P6:** `Rooms` checks every layout as data but builds only one room per style, to stay within the budget. `RoomLists` covers all
  readings, and `RoomPictures` every room, by day, in the dark and in gray. Limits per room stay at 120 calls and 150,000 triangles.
  The time of each Home service is measured; dear ones are kept 5 to 10 minutes.
- **P7:** Rust tests beside `form_tests.rs`, with a cluster of two members; a walk with two browsers; the town measured with 20 and
  50 people.
- **P8 and P9:** two browsers with Chromium's fake camera and microphone, as `CallFlow` does; the media server's own tests; the rows of
  calls are counted before and after people talked in the town.
- **At the end:** the full run of the suites, which goes by all commits since the last one.
- **Not possible on the build machine:** echo on real loudspeakers, an iPhone's volume, real phones, Safari and Firefox.
