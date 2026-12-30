# IronStone THREE — P10 to P13: the cast speaks, mods, visitors, finish

December 28, 2026 — approved. It takes the place of the sections P10 to P13 of the [implementation plan](impl-initial.md), whose text was written
before P6 to P9 were built. The ground rules ([§4](impl-initial.md#4-ground-rules)) stay. How each part is meant is in the [technical
design](design-technical.md) and the [world design](design-world.md).

| Phase, in this order | Repositories | State |
| --- | --- | --- |
| [Step 0: gaps that exist today](#step-0-gaps-that-exist-today) | mr-moqui, mr-mantle, mr-three | Built and reviewed December 28, 2026; in the full run of December 29 |
| [P11 The cast speaks](#p11-the-cast-speaks) | mr-moqui, mr-three | Built and reviewed December 28, 2026; in the full run of December 29 |
| [Browser privacy](#browser-privacy), beside P11 | mr-moqui, mr-three | Built and reviewed December 28, 2026; in the full run of December 29 |
| [P12 Mods opened](#p12-mods-opened) | mr-three, mr-marble, the example component | Built and reviewed December 28, 2026; in the full run of December 29 |
| [P10 Visitors](#p10-visitors) | mr-moqui, mr-mantle, mr-pass, mr-three | Built and reviewed December 29, 2026; offered in Admin › Access since that day; in the full run of December 29 |
| [The visitors' specialist](#the-visitors-specialist) | mr-moqui, mr-three | Both halves built, reviewed for security, and off as shipped, December 29, 2026 ([design](impl-visitors-specialist.md)); in the full run of December 29 |
| [P13 Finish](#p13-finish) | mr-three, mr-l10n | Built and reviewed December 29, 2026; what is left is the owner's, below |

## Where it stands

December 29, 2026: all four batches below are done. Nothing is left to build; what is left is under *For the owner*, below the table.

*What batch 1 brought*, December 29, 2026:

- **Grok answers visitors** on his card, in the room as text, in the terminal and in plain HTML. With a local model (Qwen4 35B) he was right in all he answered; the first question to a model that is not
  loaded can end as "unavailable". Articles are found by their titles and texts: of 27 questions that the search was not fitted to 14 came out right, of a reviewer's 25 20. Titles in the words of customers help the most.
- **Admin › Access** gives the visitors' group to a customer's account, for an instance administrator, and finds who just registered. Whose account may have it is one rule of Mantle's, held where a membership is written.
- **The limits** of questions hold over two servers' connections on PostgreSQL.
- **The crowd** (P13.1): 200 people for 3 minutes, no errors, the town open in 101 ms (p95 177), a position with the others within about 200 ms, 0.9 cores, 905 MB. On the way a fault of the framework's rooms was
  found and fixed, by which lost requests kept everybody out.
- **Long texts** (P13.2, first half) were looked at on all pages, and `build/texts.mjs` lists the 2,096 texts to translate.
- *Open:* the boards of a room have no limit in number; right after a server's start several searches at once took up to 14 s until one article had been opened.

*What batch 2 brought*, the same day:

- **Spanish and Chinese**: about 1,820 rows each in mr-l10n. The second readers changed 207 of the Spanish and 98 of the Chinese. Some fifty words that mean something else in other apps (Map, Square, Gate...) have
  keys of the town's own (`Map##Town`). No native speaker has read either. *Open:* dates in cards and slips have one English pattern in every language, and "Campaign starts" no row.
- **Documents**: README, guides, designs, attack surface and HEMP say what is built. The village guide was followed on a new server up to a sign, a mod and the counters. Letting a visitor in from *Register* on was not, as
  the demo site mails nothing.
- **Upstream's Media** was merged. An account from outside puts nothing into an old library of its own either.

*What batch 3 brought*, the same day: about 5,600 numbers of the town agree with the pages they lead to, for all 167 staff of the demo. Found and fixed:

- THREE's setup data, loaded a second time, stopped its two general rooms for good: it set the number of their last event back to 0.
- Whoever signed in again on the page stayed unseen in the street. The page's connection is made anew now (`NotificationClient.renew()`), for voices and chat too.
- BOSS's page of open bank lines failed for an organization without a bank account.
- The store's work summary asked the database 5,179 times with 40,000 orders, and does so 8 times for what the town shows.
- Dates and times follow the user's language, there and in Commons' *Your day*.

*Open:* the Commons room reads all tasks of a person to count the open ones. The client specs take 12.4 s of a budget of 10. A page hidden for long, a laptop that slept, an idle session that ended, and a slow line were not tried. Once a meeting's page showed no *Join* for 30 s; it was there in eight
  other openings, and the cause was not found.

*What batch 4 brought*, the same day:

- **The full run** ran once on all of it. The lints and the client apps passed; the package check, `test-framework` and `test-apps` found four faults of the code and six of tests, all corrected and rechecked with
  focused tests: a line typed ahead of `sh` at the `moqui>` prompt ran there; three upload services did not say that they write files; the demo's shared login had `AgentAudit`; Media's notices were declared by no app.
- **The whole acceptance suite** of mr-three ran once: of 139 features 8 failed. Two were faults of the product. Who came into a meeting at the same moment as another could stay "Someone" without a figure, as an older
  answer took the place of a newer view of the call: this was in the framework, for every call. And a level of detail that was chosen while the town measured the device was told and not drawn. Five were of the specs: what
  one left for the next, a day counted in two time zones, a wait that ended too soon. The last is a limit, for the owner. The specs concerned ran again and pass.
- *Not in a full run:* what was corrected after it, and upstream's Media (albums, music, sharing, trusted households), which was merged at the end with the specs of what it touched.

*Open:* a room's page can get a level of detail less, untold, on a slow device that opens it within the second in which the town measures. In BOSS, *Projects › Work items* rendered with all rows at once draws no find bar and logs an
error. A server on which one spec renders very many pages can run out of the script engine's memory, which the page then says as a number that is not known.

*The way to the end*, in batches. Each package is built by one agent in a worktree of its own, at most three at a time. When a batch is done, agents who
built none of it review it; what they find is fixed and read again before it is merged. Focused tests only, until the full run.

| Batch | Package | What it is | State |
| --- | --- | --- | --- |
| 1 | A Grok answers visitors | 3.2 of the [design](impl-visitors-specialist.md), with its tests and documents | Built, reviewed |
| | B Access and the staff's page | The visitors' `CapabilityBundle` and the guide; `System/Llm/OutsideQuestions.xml`, made anew, as the branch it was on is not on this machine; the limits tried on PostgreSQL with two servers' worth of connections | Built, reviewed |
| | C Crowd and gaps | `TownCrowd.load.js`, measured once; the long-text pictures and what does not fit; `Map.qvue` for a visitor; calls the shell should not make for a visitor; the time of `Mods` | Built, reviewed |
| | Fixes | What the reviews found, in three rounds, and by the owner's decisions of that day: articles found by their text; no captures, drives or notes of an account from outside | Built, reviewed; on master |
| 2 | D, E Texts | Spanish and Chinese in mr-l10n, trade names as they are | Built, read through by a second reader each; on master |
| | F Documents | Designs, README, guides, release notes, HEMP, `plans/README.md` of mr-moqui | Built, tried by following them; on master |
| | Review | The words of each language, and the documents against the code | Done |
| 3 | The whole of THREE | Read by two who built none of it: the engine and page, the services and data. Then the fixes, and those read again. Its security as a whole is not part of this: that is unit E8, for which the owner has other means | Done; on master |
| 4 | The full run | Lints, package check, `./moq test-framework`, `./moq test-apps`, `./moq test-clients`, once; then the acceptance suite of mr-three, once | Done, corrected, reviewed; on master |

*For the owner:* the devices and people of [§13](impl-initial.md#13-verification); a native reader of the Spanish and the Chinese; the review of the security of the whole (E8); turning on `<outside-answers>`.

*For the owner to decide:*

- What a meeting's room loads: 2,119,521 bytes, 1.1 % over the 2 MiB of `VenuePictures`, mostly since P12's registry and themes. The spec fails until the limit is raised or a room without a mod loads less; all else in it passes.
- The time of the client specs, 12.4 s against a budget of 10. (That of the server specs was raised from 12 to 18 on December 29, with the owner's agreement.)

## Decisions

The owner decided on December 28, 2026:

- The gaps that reading the code found are closed first. Then P11, P12, P10, the visitors' specialist, P13.
- All seven specialists answer, for staff. Visitors may ask one of them, as the last step of the building.
- P12 is built as designed, with theme packs, patches, HUD slots, messages and mods per person.
- An office and warehouse look is a [later plan of its own](#later-the-office-and-warehouse-look).
- PASS pages open in a new tab. An installation can choose to show the safe ones in the village's window (Q3).
- A visitor is "Visitor", or the name recorded for them if they choose to show it, and then to everyone.
- The browser records nothing in the village for telemetry. The server's traces of requests stay, and the promise says so.
- Visitors carry `EXTERNAL_USER` (Q10). Assist stays closed to them.
- December 29: every account from outside is refused `files/capture` and `wiki/capture` under `/rest/s1/moqui`, as one account could fill the disk. Project clients
  and guests lose *Keep this page* and sharing to Files in the desktop and phone apps by it. The whole acceptance suite of mr-three may run once, at the end.
  The same day: they get no drive and no notes of their own either, so a guest of HOME makes no board of their own; Grok finds articles by their text; `ADMIN` has `AgentAudit`; and a name that a
  customer types once at the checkout may be shown in the village, always with "(visitor)". Only staff
  enter the venues, as built; everybody else who may join such a call has the ordinary call page.
- THREE is in the 0.1.0 release. So each phase ends in a state that can be released, and what is not finished is off or not there. The security review of the
  whole component before the release is unit E8 of the framework's `plans/Security-Review2.md`; the reviews of these phases do not take its place.

**What the code says that the old plan did not**

- A PASS customer is not "external" to the framework today. In a group without `EXTERNAL_USER` they would even count as staff in forums and Smithy.
  So visitors get a group of their own that carries it, and the code requires it.
- The framework's name rule gives outsiders staff **usernames**. It has to change before a visitor stands in the street.
- The street has voices since P9. Admitted as they are, visitors would hear staff.
- Personal readings at a counter need the site to be in this server's database, not on its host. There are ten counters, not nine.
- PASS registration asks for no real name. "Registered real name" can only be the Person name the organization recorded.
- `AgentDefinition.usePermissionId` exists already, for presenters only. It becomes the rule for who is offered an agent.
- An agent's role groups do not limit which screens it reads. A specialist needs its own list of screen paths.
- A source without a guarding screen is refused by the framework already. No framework change is needed for messages between mods.

## Step 0: gaps that exist today

First the focused specs of mr-three on the pulled code, as they have not run on it yet.

One rule in moqui-core, "an outside account": it holds `EXTERNAL_USER`, or is in no group besides `ALL_USERS`. A failed read counts as outside.

1. **Presence:** `get#UserStatuses` tells an outside account only its own status, and the pushes of `core/service/chat.rs` leave it out by the same
   rule. `publish#UserStatus` reads unfiltered, or a customer who hangs up would leave a colleague shown as "in a call" (so today for project
   clients).
2. **Constitution:** all four read services refuse it (`crates/moqui-llm/src/constitution/services.rs`).
3. **Terminal:** refused where all its clients start, `/termws` and `apps` and `agent-apps` over SSH, and its menu entry goes. HOME guests and
   project clients lose the terminal by this.
4. **Venue:** `Entry.isOutside` in mr-three uses the same rule, as a PASS customer without a group passes it today.
5. **A household's events in the town** (mr-three): since today a business's Today and its badge leave out an event of a household's calendar. The
   card of the day in Commons' house and the bunting in the street read the calendar themselves and still count it. They ask the same rule,
   `eventsElsewhere` of mr-mantle's `service/mantle/work/WorkScope.js`.

One test each, shown to fail without the fix. The attack-surface files and `plans/Security-Review2.md` name the commits.

*Found on the way, also fixed here (mr-mantle):* Support's account card counts cases that a plain contact may not list, and those of other
organizations (`SupportPortal.js`, `accountCard`). P10 needs that count to be right.

## P11: the cast speaks

**11.1 Framework** (mr-moqui; steps a to c side by side)

- a. **Who is offered an agent (M).** `AgentDef::offered_to(user)` by `usePermissionId`, asked wherever an agent is listed or started:
  `surface_agents`, `turn_agent`, `start_run` (the guard that counts), `lost_standing`, chat, A2A, MCP. Two new fields on `AgentDefinition`:
  `isListed` (N keeps it out of the general picker, still reachable by name) and `screenPaths` (the screens it may read, checked in
  `tools/screen.rs` before and after each step). Runs of presenters, workers and service users are left as they are, and the grant is read without
  what the user withheld from agents, or a run would start and then fail.
- b. **`moqui.assist.openAt(agentId, {text, state})` (S)** in `WebrootAssist.js`: a new conversation, the question filled in and not sent. It keeps
  a typed draft, and answers false rather than open another agent.
- c. **Terminal (S):** the same through `assistAgent=<id>` on a link.

**11.2 The seven** (mr-three, M): `mod/cast/<name>/station.json`, `data/ThreeAgentData.xml`, and new staff briefs for Counterfoil (receivables),
Grok (cases and returns) and Hai (where a matter is discussed in Commons). The other four briefs get small corrections. Touchmark's gains one: a
merge request may wait for an approval of protected files, by a maintainer or by a group. It repeats what the page says and does not guess who is in
the group. Briefs name a place by its app and house number and take its trade name from the page they read, since names change with a look in P12.
Each agent has `screen`, `ask` and `data:artifact` at read level, then `*` never: it can change nothing. `startPath` stays empty.

**11.3 In the world** (mr-three, M): `script/Cast.js` decides who is offered Ask, in one place, from the app that must be open and `AgentUse`.
**Ask** comes first on the character's card, as a link in the room's text and the terminal, and in a new directory list, "Who can be asked", which
also brings the two street figures into the directory.

Tallystick goes first through all of it, then the other six.

***Built*, 11.2 and 11.3.** As planned, and in these points otherwise or more closely:

- `script/Cast.js` has the framework's rule of who is offered an agent a second time, since no service answers it. It only decides what is shown.
- Ask is one button, without a question in it: the questions are the agent's suggested prompts, which the drawer shows and fills in.
- Hai's Ask needs Commons to be open, which he reads. The Swallow's needs the village alone. A character's goes with the app of its house.
- Where Assist does not open, a character's card has the page to read instead (`fallback` in `station.json`). The two in the street have their links.
- The plain HTML client and paper have no Ask, as they have no Assist.
- The rules of what an agent may use are `seed`, so that an upgrade never brings the agents alone.
- The figures make no sign of their own while one is asked.


**Usable when:** from the station and from the directory the same person reaches the same specialist with a private answer. An agent whose
permission is withdrawn ends at its next step. A screen outside its list tells it nothing. A paused run keeps its Constitution.

*What the reviews found.* Four reviewers who had built none of it raised 14 points, and a second reading confirmed 11, all of them fixed: among them that a
visit kept a meeting's id, that the Swallow offered what it cannot see (which meeting room one may join), and that a replay began again with the town behind a
page. `CastAsk` (acceptance) asks each of the seven in the live client. In a business the staff needs `AgentUse` besides the village's grant.

*Asked live* on Claude Sonnet 5.6 on December 28, 2026 (`test/agent`, run by hand with a model): all seven answer right from their screens and change nothing. For
it the Swallow now reads the directory before each answer, Hai and Grok link only what they have opened, and the framework writes the address of a page with
words in it so that it can be linked. Open: a list wider than a terminal's 100 columns is cut at the right, so a due date can be missing from an answer, and is
then said to be; the screen tool has no width to ask for.

## Browser privacy

The follow-ups of PR 327 are in, and this design was made on them. It shares no file with P11, so it runs beside it, and staff have the promise
sooner. No visitor is admitted before it is done.

- Conf names private paths (`<telemetry><private-path path="/apps/village"/>`, also the venue and `/threestatic`), matched as `/qapps/village` too,
  by whole parts of the path.
- The page records nothing there and stops a replay for the rest of that page load. The server drops such records too, since a page's word is not
  enough. The records of forms and attempts, which name no page today, get one, and without it the server refuses them.
- The venue's chat room id is cut out of traced addresses. `concept.md`, `Village.md` and the attack surface say what the server's traces hold.

## P12: mods opened

**One rule holds it together: ground and skin.** *Ground* is what people walk on and stand in: houses, lots, slots, patches, rooms, zones. It
belongs to the installation and is the same for all. *Skin* is looks, names, sounds, HUD and walks. It is each person's own. So two people in one
world can see different looks and still stand in the same place, which is what the office mod needs.

**12.0 First, one agent (M)**

- One bad walk or `world.json` no longer stops the others (it does today).
- `build/look-digest.mjs`: a hash of every drawn piece, to prove that the village looks the same after the refactoring.
- One registry, `js/pure/theme.mjs`, for packs and mods alike, with today's builders as its base layer.
- Lot B moves: a house on it would hide the clock from the gate. The check tests lots against the views as well. mr-three draws the coach emblem.
- The entities, and every hook line in the shared files (`Town.js`, `village.mjs`, `Town.qvue`, `Presence.js`), so that afterwards each has one
  owner.

**12.1 Three agents side by side**

| Server | Engine | Page and content |
| --- | --- | --- |
| `script/Mods.js`: finds `mod/*/mod.json` in every component, small check, lots, merged layout | Town and room builders drawn through the registry | HUD slots, small panel, labels, small-map markers |
| `WorldModSetting`, `WorldModState` (both keyed by world), `SettingsMods.xml`, choice per person | `js/mods.mjs`: each mod's `api`, its undo, its failures kept to itself | Map roofs and page colors from the pack |
| Rooms, readings, walks, acts, message words and specialists from mods; all of them go when the mod is off | Events, messages, emotes, all sounds, a guard around drawing | **Example mod** in `dev/example`, off by default, with a small second app of its own (the gallery has house 23) |
| `Themes.js`, `Words.js`: pack and names by person; the installation's default look and a pack's settings | Loading and switching a pack while in town | `theme-check.mjs` and the plain test pack, once the builders are through |
| Slots and patches, with their checks | A pack's own kit and figures | **Coach house** in mr-marble, on lot A; `docs/Mods.md`, attack surface |

**How it works**

- **Enabling:** an add-on's mod is off until an administrator enables it, with an audit trail. Its lot is stored then, so houses never move later.
  mr-three's own content has no switch.
- **A theme pack** is one `theme.json` (colors, light, building parameters, trades, names, sounds, page colors, settings), and optionally a module
  with builders, since an office cannot be made from house parameters. A pack with a module comes with a component only.
- **A pack cannot change the ground.** `checkTheme` compares it with the village: same footprints and doors, nothing standing where people walk,
  something drawn on everything solid, a limit on height, landmarks in view, tables under what lies on them. Builders bring their own camera blocks
  and click boxes, which the engine has fixed for some of Millrace's today. States, path marks and the late tag stay the engine's, so meaning never
  changes with a look.
- **Figures:** a pack may redraw a body or a hat by its id, so an office does not fill with straw hats. Others still get only the id.
- **Names** follow the person's pack through a word table, on the page, in the directory and in the terminal. Between people only ids travel. The
  directory finds a house by any enabled pack's name.
- **Messages** use words named `mod.<mod>.<word>` that `Presence.js` allows, at most 40 in all. A mod with an app speaks only in its own house.
- **Hidden apps:** where the app is hidden from a person, its house is the bare lot. No id, number, stop or mod name is sent, neither by a pack's
  names, the search nor the version of the layout.
- **Marble's door** asks per queue whether it is shared with the person, so somebody who only buys is not told of Sell's orders.
- `build/rooms.mjs` furnishes a room in any component, for whoever writes a mod.

**Different from the design:** no `api.physics` (there is no physics to bind to), one `theme.json` in place of twelve files, no scan at start, no
split into `core` and `lot-*`, and rooms are generated when built, not at run time. Interface version 1 may change until 0.1.0.

**Usable when:** enabling the example adds a building, a source, a look, a walk and a specialist, and disabling removes them. A broken mod is named
and left out. A source without a screen is refused. Two people with different looks walk in the same town, one changes theirs while there, and a
mod's message passes between them. Whoever may not know of Marble gets the same answer as where it is not installed; whoever may finds the coach
house with their own queues. A test pack of plain boxes passes the check, and one fault per rule is named.

*What the reviews found.* Five reviewers who had built none of it raised 38 points, and a second reading confirmed every one; three more read the fixes and
raised 16, some of them brought in by the fixes. All are fixed. Among them: a text of a look was run as a script on the server, one wrong part of a look kept the
town from opening, a mod's name was never seen in the street, and what needs a hidden mod told that it is there. For an app that is hidden one place now says
which houses and rooms there are (`script/Town.js`), and every answer about one asks it.

*Seen and asked.* `ModsVisit` (acceptance) turns on both mods for two people, of whom one takes another look while there; `TownLooks` does the same with the look
of plain boxes; with `--param shots=true` both save pictures, which were looked at. The example's Folding Rule answered a question right three times of three on Claude
Sonnet 5.6 (`dev/example/test/agent`).

*Open.* The rooms to meet in do not wear a person's look. That a change reaches
the other servers of a cluster is not tested. A mod's static files answer anybody, so they can tell that the component is installed. The server specs take 14 to 16 s
on a machine with other work, against a budget of 12.

**Who owns what in 12.1**, as 12.0 left it. A hook is in its file already and answers as without mods. One agent writes in a file; another asks its owner.

| Owner | File | The hook in it |
| --- | --- | --- |
| Server | `script/Mods.js`, `script/Themes.js` | All answers about mods and packs; every function takes the world and refuses to do without. Empty now |
| | `script/Town.js` | `whole` (merge), `mods.shownTo` and the version in `view`, `room` (locate, patches), `meetingRoom` and `venues`, `mods` and `theme` of the view |
| | `script/Walks.js`, `script/Cast.js`, `script/Acts.js`, `script/Room.js` | Directories of walks and of specialists; `known` acts; a reading without words is called by its key |
| | `service/.../RoomSources.js`, `Presence.js`, `Space.js`, `Tracker.js`, `ModServices.xml`; `screen/village/Town.xml` | `placeOf` (rooms/<app>.js of a mod); `saysAt(ground, space)`; `reading`; the transition `reading` |
| | entities, setup data, `MoquiConf.xml`, `SettingsMods.xml`, `Words.js`, `Directory.js`, `Meetings.js` | `WorldModSetting`, `WorldModState`, `WorldModScope` and the grant of `ModServices.(get\|store)#.*` are there |
| Engine | `js/mods.mjs`, `js/pure/theme*.mjs` | `ModHost`; the registry and Millrace as its base |
| | `js/village.mjs` | `theme`, `mods`; `load` before the stage is made; `told`, `framed`, `routed`, `heard`, `changed`, `close` |
| | `js/world.mjs` | `draw` with `onFault`: a picture that throws is tried once more after `clearScene` |
| | `js/inside.mjs`, `js/venue-world.mjs`, `js/town-stage.mjs`, `js/room-stage.mjs`, `js/sounds.mjs`, `js/presence.mjs`, `js/pure/` but for the page's | The theme of the rooms, put in with the first; `theme` of both stages and of the sounds. `say` has no `text` yet |
| Page | `screen/village/Town.qvue`, `js/mod-hud.mjs`, `js/tracker.mjs`, `js/pure/minimap.mjs`, `js/pure/plan.mjs`, css | Four slots, `ModPanel`, labels among the names (`withLabels`), `markers` of `paint`; hears `"mods"` |
| | `docs/Mods.md`, the example, the coach house | The emblem `coach` is drawn |

**What they hold each other to**

- `mod.json`: `mod`, `title`, `api` (1), `world`, `app`, `requires` {components, mods}, `optional` ("user"), `static`, `client` [.mjs], `houses` [{id, title,
  meeting, district, emblem, build}], `sources` [name], `acts` {name: {title, takes, needs}}, `words` {word: {spaces, text, seconds}}, `state`
  {space: "app"}. Beside it `world/<house>.json`, `rooms/<app>.js`, `walks/`, `patch/<space>.json`, `cast/<id>/`, `theme/<themeId>/theme.json`,
  `venues/<worldId>/`. Ids are `^[a-z][a-z0-9-]{1,39}$`.
  One house for a mod, as `lotId` is one. `sources` are `<app>.hud.<what>`, and of its own app for a mod with one, which also has no `venues/`: either would
  tell somebody from whom the app is hidden that the mod is there.
- A slot of a room's layout: {id, zone, area: [x, z, wide, deep], takes: ["station", "character"], most}. A patch: {slot, app, stations, decorations, characters},
  in metres from the corner of the slot and without a zone. Its readings are `<app>.<key>` in that room, the app in lower case.
- `theme.json` has a member `mods`, {modId: {words, buildings, trades}}, for what a pack says of another mod's house. The server lays it over the
  rest for who may know of that mod and never sends it. `data.settings` is sent as {name: value}, and a color with a `role` is in `data.roles` already.
- More of `Town/`: `modState` GET (`mod`, `scope` user, space or world, `space`, `key`) answers {values}, and POST with `value` as JSON keeps one; `look` POST
  (`theme`) answers {theme} as `view.theme`; `mods` is the server's own question.
- `view.mods`: [{id, client: [address with its version], words: ["cheer"], settings: {}}], those the person has on; none is `[]`. `view.theme`: {id, data (the
  theme.json), modules: {town, rooms}} or null for Millrace. The server names both, the engine loads both. A page that changes the look gives the
  answer to `village.wear(theme)`; a look that cannot be loaded is `null` in `village.view.theme` from then on.
- `village.mods.hud`, for the page: `slots` {map, tracker, satchel, talk}, each [{mod, id, component, props}]; `labels` [{id, mod, title, at: [x, z]}];
  `markers` [{mod, id, at}]; `panel` {mod, id, title, component, props} or null. The host puts another object there and tells `"mods"`. The page calls
  `failed(mod, err)`, `choose(id)` and `closePanel()`.
- A mod's `api`: `THREE`, `node(space)`, `decor.define`, `build.define`, `build.mesh`, `on`, `source`, `act`, `open`, `travel`, `label`, `panel`, `toast`, `hud.slot`,
  `hud.marker`, `ask`, `state`, `prefs`, `net.send`, `net.on`, `figure.emote`, `audio.cue`, `audio.define`, `has`, and `settings`, which it had no way to
  read. The head of `js/mods.mjs` has the arguments of each. `ask` takes an agent that the person can ask where they are, but none of the town's
  own (`three-...`). `act` and `open` work only right after the person pressed something. What it defines is named `<mod>.<name>`, a gesture by its word,
  goes into `theme.add("mod", slots, mod)`, and out by what that answers.
- A word between pages is `mod.<mod>.<word>`: 8 for a mod, 40 in all, `seconds` 2 or more, never `crosses`.
- Every shared function has the world as an argument. `Town.js` exports the `WORLD` it is of.

## P10: visitors

**10.1 Who comes in (M).** Group `THREE_WORLD_VISITORS` with `THREE_WORLD_VISIT` and `EXTERNAL_USER`, given by an administrator per account.
`Entry.js` keeps `mayEnter` for staff alone and gains `mayVisit`: it requires both permissions and a confirmed address, and refuses guarded
accounts, people of a household, project clients and whoever works here. Each screen, transition and service opts in by name; the rest stays closed.
No acts, tracker, general meeting rooms, knocking, viewers or voices, and of mods nothing but the look. An add-on's message in the street carries no
text to a visitor. `accountSite` in mr-mantle leaves the new group out of account, or these customers would lose the PASS links in their mails.

**10.2 What they see (M, half in mr-moqui)**

- `room.rs` and `rights.rs`: a person from outside is told by the name they chose or none, never by user id, username or tab label, also to
  administrators. An outside viewer is told a name only of who shares a chat with them. Everyone else is an unnamed figure.
- Behind the glass a visitor is sent nothing at all. Staff without the app get moving marks there, which say how many are in and when.
- `room.rs`: a service can say that its list of words is the whole list. Today point, follow and knock pass anyway. A visitor may wave, nod, shrug
  and ring a counter's bell, at nobody in particular.
- `THREE_SHOW_NAME`, set by the visitor alone, off at first, offered only where a Person name is recorded. A visitor always has a mark.
- Houses with a working counter are open as far as the front. All others are gardens, whatever `locked-doors` says.
- The shell: the village is their start page, with a way to their account. The app list has one tile.

**10.3 Counters (M)**

- `get#PortalCounts` in mr-mantle beside the lists of Billing, Sales, Support and Supplier, by the same filter as each list. Counts only, no titles
  or amounts. Cashier, quotes, help and suppliers first.
- mr-three reads them apart from the access gate (`FrontSources.js`), with a fixed list of services. Whoever acts for nobody sees nothing.
- The window, opt-in: `pass@frame-origins` and an allowlist of pages in mr-pass, `three@pass-window` and a page `Counter` in mr-three with "Open in
  a new tab" always there. Never framed: sign-in, account, payment, checkout, and any address with a token. The guide recommends sibling hosts of
  one domain. The desktop and mobile apps keep the new tab.

**10.4 Security review** of all that an outside account reaches, mods included, by agents who did not build it, before the group is offered in Admin
› Access. A lost second factor is an administrator's work at first, as for every account in a group.

**Usable when:** a customer with the grant walks to the cashier, sees how many invoices are open and opens them. They learn nothing of a back room,
of whether anyone is in it, of staff they share no chat with, or of another visitor who has not chosen to show a name. (The spec publishes a PASS
site with invoices of its own customer, and is skipped without mr-pass.)

*As built.* A visitor's transitions are the staff's own, told less by the server, and open by name in two places: the rows of the group and the list
`VISITS` of `script/Entry.js`. The framework says who is from outside, by the account and not by what the service answers. Four services of mr-mantle count
what waits at a counter, by the filter of the list it leads to. `VisitorAccess` (acceptance) asks every page, transition and service as four kinds of account,
and `Visitor` walks with two visitors and one of staff; its last step, the page in a window, needs `moqui_conf__three__pass_window=true`.

*What the reviews found.* Three reviewers who had built none of it tried to break it. None found a way to learn of a back room or of staff. What they found
is fixed: an account of staff without a person could count as a visitor; a long name cut off what says that somebody is one; a hand-made message could put
the bell's flag into the staff's room; the list of cases could name one that did not open. The gravest was older than the village: the framework's wiki
took every account that is signed in for one of ours, so somebody from outside could read and change what no space restricts. For them every space is
restricted now, but by a row of their own or a room's rights.

*Open.* A visitor who loses their second factor asks an administrator. The page of the public site in a window was seen, but not with somebody signed in
there. A cluster of two servers was not tried. `Map.qvue` has no regression test for a visitor. The shell asks for calls that a visitor may not have, and
is refused.

## The visitors' specialist

**Grok**, at the help counter. It does not open Assist: `models_refused` and the list of agent permissions stay as they are, so outside accounts are
refused there without exception. Instead one service answers one question from the published help articles:

- `org.moqui.agent.OutsideServices.ask#Question` in mr-moqui, with a permission of its own (`AgentAskOutside`), no tools and no memory. The prompt
  holds fixed rules, a brief written for visitors (`VISITOR.md`) and the articles. It has no Constitution text and nothing of the organization, as a
  visitor could get all of it out.
- The model gives the answer and picks among links the server offers; it writes no address. Without a matching article no model is asked.
- Local model only, unless conf names another. Off by default. Limits per person and for the whole site; a limit that cannot be checked refuses.
- The page says that a machine answers, that questions are kept 14 days and that staff can read them.
- Who may ask is checked by reads that refuse when they fail, and never a guarded account. The one service goes to the model by a way of its own,
  which nothing else can use.

It has its own security review.

**Usable when:** a visitor asks Grok and gets an answer with a link to the article it came from. A question that no article fits reaches no model.
The same visitor is still refused Assist in every other way.

## P13: finish

1. **50 people at once:** `test/load/TownCrowd.load.js` with 50 accounts of its own. Measured once, then the owner sets the limit.
2. **Texts:** about 1,200 in Spanish and Chinese in mr-l10n, after everything above. First the long-text pictures, to find what does not fit.
3. **Documents:** designs, README and guides say what is built. `plans/README.md` in mr-moqui and the release notes.
4. **Review** of the whole by agents who built none of it.
5. **The whole acceptance suite, once.** Only with the owner's permission for that run.
6. The touch comparison of `impl-initial.md` §13 stays open for a real phone, as do the other checks on devices and with people.
7. A journey and a surface lock for mr-three only if the owner asks for them: they are locked files, and none is recorded unasked.
8. The full run of the regression suites.

## Later: the office and warehouse look

A plan of its own, not begun. The same layout as Millrace, drawn as a modern office and warehouse, with names such as "Accounting office". Each
person picks it, in the same world. It is the test of P12's packs, HUD slots, panels, markers, cues and settings with real use. P12 prepares it with
the ground-and-skin rule, `checkTheme` and the plain test pack. HOME's own world stays a separate later plan; `world` is a key everywhere from the
start for its sake.

## Verification

- **Each phase:** its "Usable when" as an acceptance spec, run alone, and one regression test per access rule, shown to fail without the rule. Then
  `moqui check`, `lint` and `lint --screens`, `build/plan.mjs --check` and `build/rooms.mjs --check`, a review by others than who built it (of security
  for 11.1, the server's part of 12.1, P10 and the visitors' specialist), and pictures looked at.
- **P11:** the scripted provider of the framework's tests, and a table spec over the seven. One live question per specialist, with the owner's agreement.
- **P12:** the look digest before and after each step, then `TownBuilt` and the picture specs.
- **P10:** a walk over every screen, transition and service of the village as a visitor, an account without a group, a project client and a child.
- The framework's `plans/Security-Review2.md` names every commit its last pass has to read.
- Not possible on the machine this is built on: real phones, Safari, Firefox, Linux and Android.
