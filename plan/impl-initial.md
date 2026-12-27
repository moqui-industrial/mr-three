# IronStone THREE — Initial implementation plan

December 26, 2026 — approved. All 33 proposals of [§2](#2-for-your-approval) and the questions of
[§2.4](#24-what-the-spike-needs-from-you) are answered ([§9](#9-decisions-and-open-questions)). P0 is done on the Mac
([results](#p0-results)) and the art route is chosen. The table of [§3](#3-scope-and-order) has the state of each phase.

This plan covers THREE from a prototype spike to the full village: the viewers in the business apps, the town, its
rooms and live readings, people, meetings, sound, visitors and mods. The [concept](concept.md) and the world design
([atlas](design-world.md), [buildings](design-world-buildings.md), [interiors](design-world-interiors.md),
[venues](design-world-venues.md), [cast](design-world-agents.md)) say what is built, and the
[technical design](design-technical.md) says how. This file gives the order, what each phase delivers and when it is
done. During the build it is also the log of status, decisions and findings.

It was written against mr-moqui `a0bf6fa38`, mr-three `7944056`, mr-boss `a579c4ed`, mr-mantle `77cbebfad` and mr-pass
`d096485`. The technical design is dated November 17, and the framework has had about 7,000 commits since, so its
statements about the tree were checked again. [§10](#10-findings) lists what no longer holds. *Unverified* marks what
nobody has tried.

Sections: [1 summary](#1-summary) · [2 for approval](#2-for-your-approval) · [3 order](#3-scope-and-order) ·
[4 rules](#4-ground-rules) · [5 structure](#5-how-it-is-built) · [6 assets](#6-assets) · [7 phases](#7-phases) ·
[8 other repositories](#8-what-other-repositories-must-gain) · [9 decisions](#9-decisions-and-open-questions) ·
[10 findings](#10-findings) · [11 risks](#11-risks) · [12 later](#12-later) · [13 verification](#13-verification)

---

## 1. Summary

**The design's structure holds.** These parts were checked and stay as they are:

- three.js on WebGL2, with the world as a layer behind the qvt page and every working screen the real one at its URL.
- Layouts, theme packs and mods as separate kinds of data, and a text directory as the twin of the world.
- The world grant, the privacy glass enforced by the server, and meeting rooms as the existing calls.

**Four things had to change before anything was built on them,** and they are done; only acts get their guard with P6 (N19):

1. **The camera could not see what the atlas relies on.** At the designed 50° pitch, with an ordinary 50° lens, the clock
   and the skyline came into the frame only from so far back that the figure was a speck
   ([B1](#22-improvements-to-the-concept-and-the-world)).
2. **The town plan hid its own doors.** 8 of the 23 doors faced away from the arriving visitor, the gatehouse hid
   the figure at the arrival point, and the streets were drawn 2.3 m wide where the atlas asks for 3 to 4 (B2).
3. **The world grant would have weakened the apps' authorization.** A reading called under it could pass the framework's
   check for a user who has no right to the app, and it lost the app's row filters even for a user who has. Acts named no
   guarding screen at all (C1).
4. **Model files were refused.** From December 23 the server answered 404 for `.glb`. It serves them since N3 was
   built ([§8](#8-what-other-repositories-must-gain)).

**The largest proposed change is the art.** Build the street's houses in code and take figures, furniture and props from
KayKit. In a quick browser trial a code-built house looked closest to the
[concept paintings](https://github.com/moqui/mr-three/tree/bdfa91c0ca75e67c6b368416fa1f1cf53b3bc9a9/plan), and it needs no
art download. That is one judgement, so P0 builds a side-by-side page for you to choose from (A1).

**The order front-loads what is useful alone.** After the spike come the first viewer, a 2D map of the town that opens
every app in one click and shows what waits at seven of the doors, the 3D town, and the warehouse and packing viewers.
Rooms, people, meetings and visitors follow. After the first three rooms you decide whether to go on.

## 2. For your approval

**All approved December 26, 2026**, and the questions of §2.4 answered
([§9](#9-decisions-and-open-questions)).

Each proposal has a number, so an answer can be "yes to all but A4 and B5". The phases in [§7](#7-phases) assume yes to
all of them. In §2.1 the last column says what a no changes. In §2.2 and §2.3 a no keeps the design as written, except
for C1: no reading or act can ship without it.

### 2.1 Changes to something already decided

| # | Proposal | Decided now | Why | If no |
| --- | --- | --- | --- | --- |
| A1 | **Build the street's houses in code**, from a small parametric house builder: footprint, eaves, roof, bays, door look, quoins or timbering, one emblem each. Take figures, animation, furniture and props from KayKit. A yes means this is tried first; you choose from the page of P0b. | Art is CC0 packs; decorations are code-built (technical §22) | In the trial it looked closest to the paintings: about 1,600 triangles, one material, nothing to download. It fits each lot and door exactly, and spare lots and mod houses come from the same builder. The risk is sameness. | Hexagon pack at 8.5 times its size, or Kenney's Fantasy Town Kit; the plan's lots are redrawn to fit their footprints |
| A2 | **Accept KayKit's stocky figures**, about three heads tall. You see them in P0b too. | The paintings show near-adult proportions | They match the furniture, read better from a high camera, and come with one skeleton and free clips. No CC0 set of unarmed townsfolk with adult proportions was found in this style. | Quaternius's CC0 peasants, from before its license change: adult proportions, but a darker look and about twice the triangles. Or custom bodies, a large art task |
| A3 | **Two WebGL contexts at most:** one for the village, one shared by all inline viewers | One context per page | A three.js renderer belongs to one canvas, so sharing one means resizing the village's canvas for each viewer. Two is well inside the limits found (16 in WebKit), and losing one leaves the other. | Viewers and village share a renderer, with more code |
| A4 | **Presence as a small general "room" family on `/notws` in the framework**, with admission decided by a service the component names | A Rust crate in mr-three on a socket of its own (N1, open in technical §23) | No add-on has a crate today, and one would make THREE need a custom-built server. A new socket path also fails in installed desktop and Android apps until they are updated. The stated reason for a separate socket was that a full queue drops a call. Positions cannot fill the queue, because only the newest snapshot is kept (F9, P7). | The crate, the hook for it, and an app release |
| A5 | **PASS pages open inside the window only from the visitors phase.** Until then a counter opens its PASS page in a new tab, which takes the person out of the village. | From T3, so that the first front office keeps its visitor in the world | A PASS site on its own host has its own sign-in, so a framed page shows a signed-in staff member as signed out. | P5 also needs N10 and the PASS deployment choice (Q3) |
| A6 | **A doorstep count calls the owning app's own count service.** Where there is none, one is added to that app. mr-three's own services only join what spans apps, such as the handcarts. Still nothing from Insights. | mr-three writes its own counts over the database (your direction of November 17) | 7 of the 16 doorsteps already have a count and a matching list. The two stay equal without a second copy of the rule, and the app's own access rules and filters apply. | mr-three queries the database, each count with a test against its list |
| A7 | **Ship one look first:** palette colors only, no textures, with sky and ornament dropped on the Low tier. Keep the rule that nothing differs by color alone, checked on the pictures in grayscale: `TownPictures`, `RoomPictures` and `PagePictures` take them with `--param gray=true`. | Two packs from T1 | With palette-only scenery the "plain" pack would differ only in sky, sound and ornament. A second pack is better spent on a look someone wants. | Both packs from P3 |
| A8 | **Board walls come with the first venue**, not later. | Later, waiting for a canvas document | Whiteboards were built on November 21. | The first venue has a screen wall only |

C2, C4 and C8 below also replace rows of the design's "Decided" table. So does drawing the atlas's plan from the layout
file ([§5.3](#53-three-contracts-to-settle-first)); a no to that keeps the hand-drawn SVG, checked by eye.

### 2.2 Improvements to the concept and the world

| # | Proposal | Why |
| --- | --- | --- |
| B1 | **Let the camera's pitch follow its zoom:** about 15° close, 40° in the middle, 60° far out like a map. Interiors stay near 50°. Buttons and the Q and E keys turn the view in 45° steps; a drag turns it freely. | With a 50° lens at a 50° pitch, the top of the frame is 25° below the horizon. To see the clock from the south gate the camera would stand 93 m from the figure, which is then about 1% of the screen's height. At 15° and 12 m the whole clock tower and a ridge up to about 20 m are in view with sky above, as in the painting. |
| B2 | **Redraw the town plan before building it.** Doors face south, east or west. The gatehouse becomes two towers with an open gate, as painted. Streets get their stated 3–4 m. Anything between the camera and the figure fades. | North-facing now: Gatehouse, Market hall, Counting house, Print yard, Factors' scales, Guild kitchen, Picture gallery, Model shed. The drawn streets are 2.3 m wide, and nine houses stand less than 2 m from a street's centre line. |
| B3 | **Opening never waits for walking.** The click starts loading the screen; the figure walks or fades there behind it. Add to the concept: opening an app takes no more steps or time from the village than from the app list. Rooms are a choice (B5). | As designed a click on a distant door walks there first: about 22 s from the south gate to the Warehouse. Slow travel through a metaphor is the recorded complaint against the closest precedents, eWorld and Magic Cap. |
| B4 | **Make the 2D town map a mode of its own, and build it before the 3D town.** Every building in its fixed place, with doors, baskets, search and one-click opening. | It works while the 3D loads and where there is no WebGL, and it does not look like a game in an open office. Studies credit stable places, not depth, for finding things faster, and Gather added a plainer view of the same office. |
| B5 | **Once rooms exist, a door opens the app for someone who may use it, and offers "Go in" second.** The choice is remembered per person. Anyone else enters the front office, where the building has one. | Otherwise rooms make the village slower: a building, then a room, a station and a book where one click did before. |
| B6 | **Stations are what a person selects first, not single books.** Selecting one opens a card listing its books, readings and new-record slips. On a phone books are drawn, not picked. On a larger screen a book can also be picked up, as the concept says. | On an upright phone a 16 m room gives about 24 px per metre, so a book is 7 px wide against the 24 px minimum of WCAG 2.2. The same card serves keyboard and screen reader users. |
| B7 | **Show both names everywhere:** "Counting house · Accounting". A person may shorten it. | Factors' scales, Seal house and Survey loft do not say Purchasing, Admin or Insights. |
| B8 | **Make the atlas's own guides the primary landmarks** (clock, hoist, wheel, brass coin, double chimney, market arcade), in four or five named districts. The other houses are quieter, and each emblem must read from above. | The authors of one wayfinding study call two to eight landmarks easy to master. From a high camera the roof is the landmark. |
| B9 | **The world stops drawing while a screen is open**, keeping its last frame, except in a venue. The open screen is nearly full width, so during work the village is a still border about 48 px wide. A "Still world" switch stops scenery at any time. | The shell lays screens out by the window's width, so a much narrower frame would misplace them. The design stops drawing only when a window covers the world entirely, and a framed one never does. WCAG 2.2 also asks for a way to stop motion that starts by itself. |
| B10 | **Start with the eight decoration kinds the first three rooms use** (stack, amount, slips, flag, time left, progress, level, model) **and bring doorstep baskets forward:** the seven that are ready appear on the 2D map in P2. A basket may hold several parcels, each with its own count and list. | Baskets answer "where am I needed" at a glance and are the strongest functional idea in the atlas. 5 of the 16 buildings have two or three lists and no combined one. |
| B11 | **Accessibility decides when P3 is done.** Nearby places get real, focusable labels over the canvas; every camera move has a button; a keyboard user and a screen reader user reach the doors of the four paper walks. P5 finishes the walks that go inside. | The directory is a good twin but a separate view, and rotation is only by drag or keys today, which WCAG 2.2 does not accept. |
| B12 | **State a privacy promise in the concept.** Presence is never stored or reported, and use is never counted per person. A person chooses to be shown with their place, shown only as in town, or not shown. The village is never forced on anyone. | A figure in a building shows what someone is working on. Being watched and being made to play are recurring complaints about products like this. |
| B13 | **Meetings show faces, and one venue comes first** (the Clock-face room, which has both a screen wall and a board wall). Everyone's camera picture shows, on a plaque or beside the figure. | In a four-month study, mostly of VR meetings, 13 of 15 people wanted ordinary video back, and missing faces was a main reason. Workrooms has closed, and Mesh continues only as an event type inside Teams. |
| B14 | **Test with people at three points:** the names before any art, speed when the town works, and four weeks of voluntary use before P6, after which you decide. | In one interview study teams left Gather over tool policy, cost and lost novelty, and no independent data was found on how long such places stay in use. [§13](#13-verification) has the tests. |

### 2.3 Better technical approaches

| # | Proposal | In place of | Why |
| --- | --- | --- | --- |
| C1 | **One access gate for everything the world calls.** Each source and act is declared on the root of the app that owns it, by a small `screen-extend`, with the screen that guards it. The framework leaves out one whose screen does not open for the user and runs the rest as that app (N19). An entry without a screen is refused. | The guarding screen asked through a call that inherits the world grant, and acts with no guard | Services called under the world grant inherit it. A service with no grant of its own then passes for a user without the app, and for everyone else it loses the app's row filters, such as those on restricted tasks and payroll. The framework met this fault in its own providers and fixed it this way; THREE reuses that path instead of adding a check. |
| C2 | **Door states from the menu data the shell already holds**, with the access gate's screen check for places outside the menu | `isPermitted` in a new door service | `isPermitted` inherits the world grant and can answer yes wrongly. The menu data also applies conditions a layout cannot repeat. |
| C3 | **Load THREE with a `screen-extend` of `qapps.xml`** | Theme rows, then a `shell-layer` provider (N2) | About ten lines and no framework change. Theme rows would be lost in every alternative theme. |
| C4 | **Vendor libraries with the standard component JS build** (`build/js-build.json`, `./moq build-js`) | A `tools/refresh.mjs` and a manifest test of our own | Added on November 23. Building, verifying, auditing and updating come with it. OpenLayers is the pattern to copy. |
| C5 | **Serve the engine as plain ES modules under a version in the path** | Relative imports checked by ETag | A file without a version is cached for a day, so half an edit could load. A `~v=` path segment gives every module a new URL. *Unverified*; an esbuild bundle is the fallback. |
| C6 | **Kits hold geometry and palette coordinates only**, and the palette is a separate small image. The pipeline refuses a source whose archive has no CC0 text. | Textures inside kits; trust in a creator's name | One small image recolors the town. Quaternius, one of the three named creators, added a license on August 28 that forbids redistribution. |
| C7 | **Each reading has its own refresh interval**, and one answer is shared per user and scope. The access gate is asked before a kept answer is given too, and a session narrowed for agents shares none. | Once a minute for everything | Several Home services run reports or scan open invoices. A room left open on a wall screen would run them all day. |
| C8 | **Keep the `mod/` layout but leave scanning, enabling, patches and the frozen interface to P12.** | A mod scan in T1 | Only mr-three uses it until then, and each part adds entities, routes and tests. |
| C9 | **Distance sound by volume alone at first**, through a WebAudio gain on iPhones, where a page cannot set an element's volume | WebAudio with panning | Sound played through WebAudio can escape a browser's echo canceller. Chrome on desktop now handles it, but Android, Safari and Firefox are untested, so panning waits for a loudspeaker test. |
| C10 | **Compute a real packing arrangement.** The MIT library `binpackingjs` was proposed; P4 has a packer of its own, `Packer.js`, and no library | Items drawn without a placement | Seeing whether it fits needs a placement. The label says "arrangement found" or "none found, may still fit". The library has no rule for support; the packer lets each piece down onto what is under it. |
| C11 | **Turn on software WebGL for the test client only**, if P0 shows that it is needed | Unknown today | The test browser starts with the GPU off. The PDF engine shares those switches and must not get this one. |

### 2.4 What the spike needs from you

| # | Question | Recommendation |
| --- | --- | --- |
| Q1 | May N3 (serving `.glb`), N14 (a framed page, about 20 lines) and N19 (one new provider kind, for the access gate) land in mr-moqui before 0.1.0, with N2 or N16 if the spike shows the need? | Yes, all are small and general. Without N19 the spike skips P0d, and P2 waits. Everything touching sockets, calls or PASS waits until after 0.1.0, because its security review has just read those areas. |
| Q2 | May converted kits be committed to mr-three? | Yes, with a cap of 4 MB in all. Source archives stay out of git, recorded by URL and SHA-256. The cap is an estimate until P0 measures it. |
| Q5 | Which devices are the targets? | The Mac desktop first, in the browser and the desktop app; then Linux and Android on another machine. Everything else by community feedback. |
| Q6 | May the spike download its art? | Yes: single files from KayKit's GitHub at pinned commits, and `kenney_fantasy-town-kit_2.0.zip` from OpenGameArt. Two CC0 packs are only on itch.io, so you would download those: KayKit's Character Animations 1.1, and Quaternius's Universal Animation Library 2 for the carry clip. |
| Q11 | Who tests, and on which installation? | The names test: anyone who knows the business, before P2 fixes the layout. The four-week test needs an installation in daily use, and today the suites run on development machines with no real data. Until there is one, you decide after P5 from your own use. |

Q7 and Q8 are answered too; Q3, Q4, Q9 and Q10 can wait for later phases ([§9](#9-decisions-and-open-questions)).

## 3. Scope and order

| Phase | Delivers | Design phase | Repositories | Size | Status |
| --- | --- | --- | --- | --- | --- |
| P0 Spike | Yes or no on every unproven point; the art route chosen from a picture | before T0 | mr-three, mr-moqui (N3, N14, N16, N19) | M | Built and measured on the Mac on December 26, 2026 ([results](#p0-results)); the art route is chosen, Linux and Android wait for another machine |
| P1 Foundation | The component, library build, `m-three-view`, box type viewer | T0, part of T2 | mr-three | M | Built on December 26, 2026 ([what was built](#p1--foundation)) |
| P2 The town on paper | Exterior layout, map mode, directory, doors, the world grant, the access gate, the seven baskets that are ready | part of T1 | mr-three | L | Built on December 26, 2026 ([what was built](#p2--the-town-on-paper)); the generated plan waits for your approval |
| P3 The town | World mode, houses, camera, figure, first HUD | rest of T1 | mr-three | L | Built on December 26, 2026 ([what was built](#p3--the-town)); its look, landmarks and names wait for your approval, the speed test needs people |
| P4 Viewers | Warehouse racks, product size, packing | rest of T2 | mr-three; mr-boss, mr-mantle (the reads) | M | Built on December 26, 2026 ([what was built](#p4--viewers)) |
| P5 Three rooms | Receiving barn, counting house, proof yard; the station card; the other baskets | first half of T3 | mr-three; mr-boss, mr-mantle, mr-moqui (N17) | L | Built on December 26, 2026 ([what was built](#p5--three-rooms)) |
| **Use test** | Four weeks of voluntary use, then you decide whether P6 onward goes ahead | | | | |
| P6 Every room and the street | Generated rooms, remaining kinds, signs, handcarts on the paths, rest of the HUD, guided walks | second half of T3 | mr-three; mr-boss, mr-moqui (N17) | L | |
| P7 People | Presence rooms, figures of others, point, follow, the glass | T4 | mr-moqui (N1, N11), mr-three | L | |
| P8 Meetings | Bound meeting rooms, the first venue with big screen and board | part of T5 | mr-moqui (N4, N6, N13, N15), mr-three | M | |
| P9 Sound and venues | Distance sound; the other three venues | rest of T5 | mr-moqui (N4, N15), mr-three | M | |
| P10 Visitors | Front counters with PASS pages in the window; external users | T6 | mr-pass (N10), mr-three | M | |
| P11 The cast speaks | The seven specialists answer through Assist | Later in the design | mr-moqui (N18), mr-three | M | |
| P12 Mods opened | Scanning, enabling, lots, patches, interface version 1, an example mod | T7 | mr-three | L | |
| P13 Finish | Acceptance, load, documentation, review | — | all | M | |

- **Dependencies.**
  - P1 needs only checks S1, S6 and S7 of P0. P2 and P4 need only P1.
  - P3 needs P2. P5 needs P3 and P4, because the barn's rack table is P4's viewer.
  - P6, P7 and P8 need P5. P7 and P8 do not need each other: before P7 everyone in a meeting room is a plaque.
  - P9 needs P7 and P8. P10 needs P6 for the counters and P7 for the glass.
  - P11 starts with Tallystick after P5; two of the seven specialists wait for rooms of P6. P12 needs P6, P7 and P11.
- **P4 can run beside P2 and P3.** When one thing is built at a time, take it before P3: the viewers are the concept's
  reason to install THREE in a business.
- **After P5 you decide** whether to go on. If it stops there, the viewers, the map and the baskets stay and are
  finished. They are useful without the 3D town.
- **Size** compares the phases with each other. It is not a duration.

## 4. Ground rules

- **The shared rules hold:** mr-moqui's [AGENTS.md](../../../../../AGENTS.md), the application
  [practices](../../../../../docs/dev/Practices-App-Dev.md) and
  [impl-drawers-commons §4](../../mr-boss/plan/impl-drawers-commons.md#4-ground-rules). Those that shape this build
  most:
  - Settings are attributes of a `<three>` element in `MoquiConf.xml`, never a property. The design's
    `three_locked_doors` becomes `three@locked-doors`.
  - Services check permissions, never group names. The world grant is therefore two things given together to a user
    group: the artifact group `THREE_WORLD`, which opens the village's own screens and services, and the permission
    `THREE_WORLD_ENTER`, which services check.
  - Every transition names its HTTP method. Every screen works in qvt and tui.
  - One failing layout, source, room or viewer is logged by name and the rest go on.
- **Nothing reaches an app except through the access gate** (C1). The world grant is an allow, never an always-allow,
  and no app data is read under it: each call runs as the app that owns the source, so that app's grant and row
  filters apply.
- **No business rule lives in mr-three.** A missing count or status is added to the Mantle or BOSS service that owns it.
- **No task needs 3D,** and nothing 3D loads on a page that shows none.
- **Opening an app is never slower than from the app list** (B3). Ten standard tasks are timed from P2 on.
- **three.js is contained.** Only drawing modules use it, through one module, `kit.mjs`. It is pinned exactly and
  upgraded in a commit of its own. No custom shaders, so a later move to WebGPU stays cheap.
- **Look at it.** Shape and taste cannot be asserted, so a script opens a layout at fixed camera positions and saves
  pictures, and every change to art or layout is checked against them.
- **Done for a phase** means:
  - its regression specs pass within the budget, with one test per access rule;
  - `moqui lint --screens` and `--scripts` are clean, and `moqui check --extensions` finds every screen THREE extends;
  - its "usable when" walk is written as an acceptance test; running it is not part of Done;
  - what it made reachable is in the attack surface file of each repository it changed, mr-three's own among them;
  - its row in [§3](#3-scope-and-order) and a **Built** note here are written.

## 5. How it is built

### 5.1 The page

```text
z-index 1000 and up   tray, drawers, header, calls, floats       the shell, unchanged
z-index 0             the page, drawn as a framed window         .m-layout-page, with N14; on the town's own page it
                                                                 holds the HUD and the place labels, and has no frame
z-index -1            the world's canvas                         fixed, full window
```

- The frame goes on `.m-layout-page`, not `#m-canvas`, which also holds the tray and the call dock. It is nearly full
  width, about 48 px in from the window's edges, because the shell lays screens out by the window's width.
- The open window is one layer of `moqui.back`, so Esc and Android's Back close it after any dialog. In a field that
  was typed in they do nothing, and where something else was typed they ask first; `setUrl` has no guard of its own for unsaved edits.
- A vault screen, a theme change or a new sign-in reloads the page. The world, place and return route are kept per tab
  and the world is rebuilt behind the page.

### 5.2 Files

| Path in mr-three | Holds |
| --- | --- |
| `MoquiConf.xml` | The `<three>` settings; the mounts of `threestatic`, the village app and, in P8, the venue |
| `build/` | `js-build.json`, npm locks, the three.js bundle script; `kits/` with the art pipeline, run by hand |
| `screen-extend/` | `qapps.xml` (adds the boot script), the injected viewers, each app's sources on its root, the App List entry |
| `screen/threestatic/` | Mounted without sign-in, so nothing private: `libs/`, `js/`, `css/`, `kits/` |
| `screen/village.xml`, `screen/village/` | The town and the map with their `.qvue`; the directory and a room as text, which are what the terminal gets; settings. `screen/venue.xml` comes in P8 |
| `service/ironstone/three/` | What waits at the doors and what a room reads (`DoorSources.js`, `RoomSources.js`, `Space.js`, `Kept.js`), the views of the viewers, and the packer. The layouts are checked by `checkLayout` and `checkRoom` of `screen/threestatic/js/pure/`, in the specs |
| `mod/millrace`, `mod/cast` | Layouts and characters, read by services and never served as files. The palette is public, `screen/threestatic/kits/palette.json` |
| `script/` | What the screens' actions work out: doors, the town, a room, the directory |
| `data/`, `entity/` | The grant and its capability rows; an entity only in the phase that uses it |
| `test/`, `hemp/`, `docs/` | Specs; a small HEMP set (Q8); guides |

The engine's modules fall into three groups, and the first is tested without a browser's GPU:

- **Pure:** layout reading, walk grid and paths, camera curve, map shapes, level mapping, and the house builder, which
  returns arrays of positions and color roles.
- **Drawing:** `kit.mjs` and everything that imports it: renderer, town, figures, viewers.
- **Page:** `three-view.js`, a small script on the `/qapps` page of every signed-in user that registers `m-three-view`;
  `three-boot.js`, sent only to a user the server says may enter a world, the town by the grant and a venue by its call;
  and the HUD.

### 5.3 Three contracts to settle first

**The exterior layout.** The design gives a format for interiors only, though the map, the walk grid and the house
builder all read the exterior. P2 fixes it, starting from this shape:

```json
{ "space": "exterior", "kind": "exterior", "version": 1,
  "districts": [ { "id": "market", "title": "Market" } ],
  "streets":   [ { "id": "market-street", "width": 4, "line": [[0, 50], [2, 14]] } ],
  "water":     [ { "id": "millrace", "width": 6, "line": [[55, -50], [58, 40]] } ],
  "houses":    [ { "id": "accounting", "title": "Counting house", "app": "Accounting", "district": "market",
                   "at": [-13, 20], "size": [7, 5], "front": "east", "emblem": "coin",
                   "build": { "walls": "stone", "roof": "gable", "eaves": 3.2, "bays": 3 } } ],
  "lots":      [ { "id": "A", "district": "market", "at": [30, 32], "takes": ["staff", "paired"] } ],
  "walls":     [ { "id": "works", "line": [[-48, -40], [-48, 42]], "arches": ["proof-lane"] } ],
  "anchors":   [ { "id": "gate", "at": [0, 48], "face": "north" } ] }
```

A check refuses a street narrower than its rule, a house outside its lot, a door that faces north, and a door the walk
grid cannot reach. The atlas's plan is then generated from this file, so the two cannot differ.

**A reading.** Every source, basket and handoff answers a list of these:

```json
{ "key": "waiting", "state": "ok", "value": 12, "unit": "count", "scope": {"facilityId": "..."},
  "asOf": "2026-12-25T10:00:00Z", "screen": "Warehouse/Receiving/Receipts", "parameters": {} }
```

`state` is one of the design's six. A source declares its service, the guarding screen, its scope, its refresh interval
and its zone.

**The access gate.** A source is one element on the root of the app that owns the data: its name, its service and the
screen that guards it. `call#Providers` leaves out a source whose screen does not open for the user, resolved as the
menu resolves it, and runs the rest as that app. Baskets, handoffs and acts are declared the same way. Doors and the
zones of presence ask only whether a screen opens. Three rules keep it sound:

- A source's service is never named in the world grant's artifact group. A grant of its own would replace the app's, and
  the app's filters with it.
- An act runs as a change, so a user who may only view the app is refused.
- A source of an app that sets up a scope first, as Commerce does for a store's staff, makes that setup call itself.

Two specs prove it: a service with no checks of its own is refused to a user who holds only the world grant, and a user
whom the app's filters limit gets the same count as the app's own list.

## 6. Assets

### 6.1 Sources

| Use | First choice | Fallback | Checked |
| --- | --- | --- | --- |
| Houses, walls, roofs, gate | Built in code | None: decided after P0 | Seen in the town trial |
| Landmarks: clock, hoist, wheel, the emblems | Built in code | Kenney's waterwheel, 600 triangles | The other landmarks are in no kit found |
| Trees and shrubs | Built in code, instanced | Kenney Nature Kit, KayKit Forest Nature | Trial: 748 triangles, close to the play-view picture |
| Figures | Two of KayKit's Adventurers 1.0, the Rogue and the Mage, without their weapons | The free mannequin | Their 23 joints are those of the clips |
| Animation | KayKit Character Animations 1.1: idle, walk, run, sit, wave, and to carry the arms of its hold over the legs of its walk | None is needed so far | In use. There is no clip to talk or to push |
| Furniture and props | KayKit Furniture, Dungeon, Restaurant and Halloween Bits at 0.773 times | Kenney Furniture Kit | On GitHub at pinned commits, CC0 text in each |
| Ledgers, slings, pegs, seals, the cast | Built in code | — | In no kit found |
| Sound | Kenney RPG sounds for book, door and creak | Single CC0 items for water, bell and paper | Water, bell and paper still to be chosen. MP3 or WebM only; `.ogg` is not served |

- **Not used:** AI-generated meshes (dense, no shared grid or skeleton, rights hard to state), Quaternius packs under
  its new license, Synty, and the Sonniss sound bundle.
- **Credit.** KayKit asks, without requiring it, that unmodified copies are not resold. Ship recolored subsets and name
  every creator in `NOTICES.md`.

### 6.2 The pipeline and its limits

`build/kits/` runs by hand on Node with glTF-Transform and meshoptimizer. It checks each source's SHA-256 and CC0 text,
takes only the listed pieces, maps their colors to palette roles through a table checked by eye, scales them to metres,
joins and compresses them, and writes one `.glb` per kit with an index of hashes.

| Limit | Target |
| --- | --- |
| Triangles: house, near figure, distant figure, prop | 2,500 · 6,000 · 1,500 · 500 |
| In view | 150 draw calls, 300,000 triangles |
| First usable town | 2 MB, with the rest to 5 MB in the background |
| An interior | 2 MB more; physics, when it comes, has its own line |

Figures cost more triangles than buildings: twenty at 6,000 triangles are 120,000, and 23 code-built houses
are about 36,000. The distant figure is therefore needed as soon as other people are.

## 7. Phases

### P0 — Spike

The spike answers questions; it builds nothing to keep except what passes. It lives in mr-three on a `Spike` screen for
administrators, which P3 replaces, and it creates the world grant in its final form, since P0d proves nothing about
another. The shell checks come first because they need no art.

**P0a, the shell.** A spinning box behind real screens.

| # | Check | If no |
| --- | --- | --- |
| S1 | three.js, built by `./moq build-js`, loads by `import()` on `/qapps` | Copy OpenLayers' loader exactly |
| S2 | The `qapps.xml` extension adds the boot script once for a user with the grant, and enables nothing for one without | A `shell-layer` provider (N2 as designed) |
| S3 | A canvas at z-index -1 shows behind the page in light, dark and two other themes, and takes clicks outside the frame | A slot in the shell's root template |
| S4 | With N14, Accounting, Chat, Mail, Files and Maps are fully usable in the frame at 1280 and 1440 px with the tray, Assist, a float and a call open | Widen the frame |
| S5 | The route and the place follow each other both ways, through the palette, Back and a pasted link | The figure follows the route only; walking changes no address |
| S6 | Modules load once under a `~v=` path in the browser and the desktop app, also after an edit; on Linux and Android with their checks | An esbuild bundle |
| S7 | The test client gives a WebGL2 context on macOS as it starts now; on Linux with its checks | N16 |

**P0b, the art.** One page, seen at 15° and 50°, close and far. It shows the same house three ways (built in code,
KayKit hexagon, Kenney), the receiving barn with its hoist, three trees, one furnished station, and a figure that
idles, walks, sits, waves and carries. **You choose the art route from this page.**

| # | Check |
| --- | --- |
| S8 | The pipeline takes a KayKit piece from its source to a recolored, compressed `.glb` that loads with a content version |
| S9 | One palette image recolors all of it |
| S10 | The clips play on the chosen body, and carry looks right |
| S11 | The total size of the converted kits, against the cap in Q2 |

**P0c, the town at speed.** 23 plain houses of the route you chose, at the atlas's present positions; the camera curve,
click to open, labels, one figure that walks straight to a click, and up to 50 more on fixed paths. Path finding and
fading wait for P3. The pass values are fixed before measuring:

| Measure | Pass |
| --- | --- |
| Frame rate over a one-minute walk, on the Mac at High, and on Android at Medium when it is picked up | 30 a second at the median; 95 of 100 frames under 50 ms |
| The same with 20 figures, then 50 | Recorded; decides how many are shown |
| Drawing once nobody does anything, and while a screen is open | A few frames a second at most, and none |
| Click on a distant building to its screen usable | No slower than from the app list |
| Transfer to the first usable town | 2 MB |
| Labels of 23 buildings on a phone | Readable, none over another; a merging rule if not |
| WebGL2 in the desktop app and in Android WebView | Present, at the phone's pass value |

Touch is settled with the Android checks: one-finger drag pans, against one-finger drag rotates, each with and without a
stick. The scene is kept as a file so mr-game can use it for its own comparison.

**P0d, one real reading.** The warehouse sling on `queueRows` of the Warehouse Home, called through the access gate
(N19). Warehouse's service refuses strangers by itself, so the two specs of
[§5.3](#53-three-contracts-to-settle-first) run on a test service with no checks. This step also finds whether any of
the first sources needs the filters of a section rather than of its app, and records how long each Home service takes
on demo data.

**Usable when:** every row above has a written result in [P0 results](#p0-results), and you have chosen the art route
and confirmed or changed the plan. If P0a fails at S3 or S4, or P0c misses its frame rate on Low as well as Medium, the
world layer is reconsidered before P3. The map of P2 and the viewers of P1 and P4 do not depend on it.

### P1 — Foundation

- The component as an installed one: conf, mounts, library build, a small HEMP set, budget file, attack surface file.
- `m-three-view`, modelled on `m-map`: a thin component with a text fallback that loads the renderer when it mounts. The
  second renderer draws on demand and copies into each viewer's canvas.
- The `box` preset, and the box type viewer on Warehouse › Locations › Box types and on the facility's box types.
- An example screen in mr-three. The framework's gallery is not changed.
- Tests: the pure modules offline; box and unit conversion; the text twin.
- What the art route settles: the art page and the kits' houses go, one-storey eaves are 3.7 m (F36), and the kits' and
  builders' tests run in the test client (F34).
- The town trial of P0 stays, though P0 said that P1 deletes it: the checks on Linux and Android
  ([§13](#13-verification)) need it. P3's town replaces it.

**The viewer's data.** A service of mr-three turns the rows of the host screen into one *view*. The picture, the text
under it, the terminal and the print all show that view, so they cannot differ:

```json
{ "preset": "box", "title": "Box types to scale",
  "items": [ { "id": "BOX_M", "label": "Medium carton", "size": [0.3048, 0.2286, 0.1524],
               "sizeText": "12 × 9 × 6 in", "metricText": "30.5 × 22.9 × 15.2 cm", "volumeText": "10.6 L", "note": "" } ],
  "reference": { "height": 1.7, "label": "A person, 1.7 m tall" }, "more": 0 }
```

`size` is length, width and height in metres, or null when one is missing, is not above zero or has a unit without a
conversion; `note` then says which. Lengths are converted by the framework's `UomConversion` rows. The host screen's own
actions read the rows, so its access rules decide what a viewer can show.

**Usable when:** a box type shows at true proportion beside a reference figure, a missing size says so, the terminal
shows the same facts, and other pages load nothing 3D.

**Built, December 26, 2026.** The walk above is `test/acceptance/client/BoxTypeViewer.spec.js`. How a component uses the
viewer is in [docs/Viewers.md](../docs/Viewers.md).

- A viewer is `m-three-view` with the view as a plain attribute, so no text of a record is compiled as code. Its text
  stands from the start and stays when there is no picture. One renderer draws all the viewers of a page.
- `three-view.js` is on every signed-in page (14 KB, no 3D in it). Working out the engine's version for it costs about
  1 ms a page in a release build.
- A service that is refused or fails takes the viewer away and leaves the host page whole. The first version did not:
  `ignore-error` does not hold back a refusal, `optional` does.
- After a failed load the engine is asked for at another address, because a browser keeps a module that failed. The town
  had the same fault.
- Seven of the 26 length units have no conversion to metres, the hand and the mil among them: their rows lead only to
  inches, miles or points. Such a box says so.
- P1 needed no `<three>` setting; the first comes with P2.
- **Not tried:** another browser than Chromium, a phone, a screen reader that speaks, translated texts.

### P2 — The town on paper

- **The exterior layout** of [§5.3](#53-three-contracts-to-settle-first): the format, its check, and a redrawn
  `exterior.json` (B2, B8). The atlas's plan is generated from it. **You approve the generated plan, its landmarks and
  its district names** before P3 draws them.
- **The map mode** (B4) and **the directory**: 23 buildings with both names, districts, search and one-click opening.
  The directory is what tui renders.
- **The access gate** with its two specs, and **doors** from the menu data (C2) in the design's three looks. A house
  whose component is not installed is a garden and is not in the directory.
- **The seven baskets that are ready**, on the map and in the directory: Clock house, Market hall, Counting house, Print
  yard, Mending porch, Wheel mill and Repair shed. Market hall and Print yard count the whole store's or organization's
  work, not the person's, and say so. The Wheel mill's is counted from its rows.
- **The world grant's** filters and capability rows, so Admin › Access can give it. Until P10 the server refuses it to
  an external or public account.
- Entry points: the App List, the account menu, the launcher, and the existing start app setting in place of
  `THREE_START`.
- Maps gets its place at the map table by the gatehouse; the app is built now.

The names test (B14) uses only the existing drawing, so it runs before the layout is fixed.

**Usable when:** a user opens any of their apps from the map in one click; each basket opens exactly the rows it
counted; a building that is not theirs is shuttered and says only that it is not open to them, naming nobody; a user
without the grant sees nothing of it; and all of it works in the terminal.

**Built, December 26, 2026.** The walk above is `test/acceptance/client/VillageVisit.spec.js`, and that each basket counts
its list is `test/acceptance/BasketLists.spec.js`.

- The town is one file, `mod/millrace/world/exterior.json`, with its check in `js/pure/layout.mjs`. The map and the atlas's
  plan are drawn from it by the same module, and `build/plan.mjs` writes the plan. The town in 3D (P3) is drawn from it too.
- All 14 buildings that can have a basket have one, not only the seven. An answer is kept on the server for the source's own
  time, 60 seconds or more, and says when it was counted.
- **What waits never moves a name.** Every open house has room kept for its number, and the places of the names do not
  depend on the answer. Where a name has no room its house shows the number, or a dot. So a house with a basket stays by its
  number, not by its name as first meant.
- Names of open houses come before those of closed ones, and a closed house's name stands by its own house or is left
  out. An open one may cover a closed door, never an open one.
- An installation can hide the houses of apps that are not open to a user: `three@locked-doors`.
- **What changed from the plan:** the Print yard counts the person's own unread approvals and not the organization's campaigns, as the
  baskets of the Factors' scales and, for some, of the Guild kitchen do. A notice that was read leaves the count, also when nothing is
  decided yet.
- **Open:** your approval of the plan, its landmarks and its district names; the names test (B14); the ten timed tasks (B3).
  In one run in a debug build the map came as fast as the App List, not faster.
- **Not tried:** another browser than Chromium, a touch screen, a screen reader that speaks, translated texts.

### P3 — The town

- **World mode:** the canvas behind the shell, the framed page (N14), the return bar on phones, back order, reload.
- **The town drawn** from the layout: house builder with an emblem each, terrain, water, trees, ridge and sky, with
  scenery merged by district.
- **Camera, movement and figure:** the curve of B1, steps and buttons, walk grid, doors as portals, run and instant
  travel, fading, touch as P0 settled it.
- **The first HUD:** place line, minimap from the same shapes as the map, action prompt, travel, Still world.
- **Access** (B11): focusable labels over nearby places, synced with the directory.
- Quality tiers with their start-up measurement, and staged loading: map, then plain houses, then the rest.
- The Brass Swallow and Hai Ikthiss stand at their places as landmarks with links.
- In this phase a door opens its app. There are no rooms yet.

**Usable when:** the four paper walks can be done as far as the doors by mouse, touch, keyboard and screen reader; the
minimap matches the layout; P0's pass values hold on the target devices; and the speed test (B14) is recorded.

**Built, December 26, 2026.** How it is used and extended is in [docs/Village.md](../docs/Village.md). The walks above are
`test/acceptance/client/TownWalks.spec.js`, by pointer and by keyboard, and `TownPictures` takes the pictures to judge it by. The
trial walk and its screen are gone.

- **A door opens its app at once** (B3); the figure goes there behind the page, and a long way is cut short. From the town an app
  opened as fast as from the App List: 209 to 260 ms against 216 to 270 ms for most, and about a second for the two slow ones
  either way.
- **Drawing**, measured with layout E on December 26, 2026, with three.js 0.188.0, at High and with all paths on (the limits are 150 calls
  and 300,000 triangles):
  - at most 113 calls and 273,672 triangles in 30,720 views of the whole town by day, and 110 and 276,044 in 13,260 in the evening;
  - on the Mac's M1 Pro, in Chrome at 1440 x 900 with two pixels to a point: 60 frames a second over a walk of a minute, 95 of 100 within
    16.8 ms and one of 3,589 over 50 ms. Without the display's limit a frame takes 2.8 ms, and 5 with 50 people;
  - with 20 people and with 50 it is still 60 a second, though the picture then has 134 calls and 425,000 triangles, and 178 and 630,000:
    the limits hold for the town itself and not for a crowd, which P7 has to bring under them for slower devices;
  - the first picture is there 0.9 s after the engine, 1.2 s after the page was asked for, from a server on the same machine. For it
    0.45 MB of the town's own files are loaded and 0.63 MB until all of it stands, where 2 MB were allowed;
  - at rest two frames in ten seconds, and none behind a page, once the person has walked the last 14 m to its door.
- **How fast the device is** was judged too low where other windows covered the town as it opened, since macOS gives such a window a frame
  a second; the town then stayed at Low. It is judged when the window gets the focus now.
- **What changed from the plan:** what stands in the streets is merged into three strips from west to east, not by district, and each house
  is drawn alone so that it can fade. While the town loads one sees the land with plain houses, and the map is a link and no stage of
  its own.
- **At rest:** about 20 seconds after the last input the scenery slows down over two seconds, and then nothing is drawn; until then, and
  after each input, it is drawn at about 30 frames a second. What changes meanwhile, as the minute, what waits or the evening, is one
  frame. The small comedies of a room play only while somebody does something.
- **The camera** keeps out of houses, comes nearer or rises where it must, and whatever hides the person fades: houses, trees, the
  fountain, the wall. In 1,236 views on the graphics card the person was hidden in three: twice among the trees at the edge of the
  town, and once from near, behind the eaves of Customer Service. More than half of them was covered in three others.
- **The arrival** is 3 m further in than the plan had it, so the gate's towers no longer stand before the street. From there one looks
  up the street to the proof yard and sees the clock on the left, the awning, the coin over the roofs, the wheel between two roofs and
  the roof of the barn. The hoist's tip lies under the small map in a wide window. An upright window is turned to the clock.
- **The day** is light or evening by the shell's theme, with lit windows and lamps in the evening.
- **Without WebGL 2**, or when the drawing is lost twice, the map opens and says why.
- **The paths of the business** came after it, at your request: Procurement, Improvement, Distribution and the full walk that chains
  them, each turned on and off by itself, on the map, the small map and in the streets, and as text in the directory
  ([how they are used](../docs/Village.md#the-paths-of-the-business)). They take the place of the two trade routes of the first plan. The
  full walk was 464 m, with 59 % of its ground walked more than once, most of it between the barn and the counting house. So houses
  changed places, as you chose from three tries: Accounting across from the barn on Mill Lane, and Purchasing where Maintenance was. That
  made it 326 m, and 47 %. `node build/plan.mjs` measures each try. The counting house stands 3.5 m farther down Mill Lane than lot B did, so
  that the wheel is still seen from the gate, and has a coin on its ridge too, since the square sees it from behind.
- **The works came to the square** (layout E), so that Improvement could begin with Projects and Dev AIDE and end with Maintenance:
  Projects at the head of the square, the framework's tools round a walled yard behind it, the clock on the west side beside Comms, and
  Admin at the end of the lane between them. You chose it from four plans for how it shows the structure of the business and how its
  parts fit together. It is not the shortest: with six stops in place of three Improvement is 157 m, and the full walk 429 m, 36 % of
  its ground walked more than once; two of the others had 364 and one 367 m. With it came gates that nobody walks through while they
  are shut, a ridge nobody climbs, and walls with corners.
- **Open:** the ten timed tasks with people (B14); how the feet stand, which slip by about 0.3 to 0.6 m/s at a walk, on a real screen;
  the names over the town, which jump more than 30 px about once in 36 frames of a walk.
- **Not tried:** another browser than Chromium, a phone or a finger, a screen reader that speaks, Linux, Android and the desktop app
  ([§13](#13-verification)).

### P4 — Viewers

Each viewer is injected with a `screen-extend` and has a text twin. The host screens stay as they are.

| Viewer | Host | Shows |
| --- | --- | --- |
| Warehouse racks, first | The facility's Locations tab | Racks from area, aisle, section, level and position; find a location; color by stock, holds or open work; a 2D plan and 3D on one switch; selecting a bin opens the location |
| Product size | Product 360, Dimensions | The product, or its shipping size, beside a familiar object |
| Packing | Warehouse › Shipping › Pack | The items arranged in the box, a step slider, volume and weight used, and the same steps as text (C10) |

- Sizes come from `ProductUomDimension`; the design's `ProductDimension` is retired. Shipping sizes are preferred, each
  value in its own unit.
- Racks lead because warehouse vendors ship the same thing. They are for supervisors and slotting, not for picking: on
  AR glasses, a 2025 study found a plain location code faster than a 2D or 3D map.
- **Demo data is part of this phase.** No demo product has three dimensions and only 21 demo locations have a rack
  address, so a missing size is also the state to design first.

**Usable when:** a warehouse manager finds a location and sees which aisle is full, and a packer sees an arrangement
for a demo shipment or is told none was found.

**Built, December 26, 2026** ([Viewers](../docs/Viewers.md)). The walks are `WarehouseRacks`, `PackingPlan` and `ProductSizeViewer` in
`test/acceptance/client/`.

- **One mechanism for all viewers.** A viewer is a *preset* of the component `m-three-view`: a panel (its controls and text, without
  three.js) and a view (the picture). The box viewer moved onto it.
- **Racks** answer in words first: "Full: Area 01 · Aisle 03 (92%)", then a table by aisle, then the picture. An aisle is full from
  90 % of its recorded capacity, and the sentence says of how many locations that is known. States differ in shape as well as color.
  The 2D plan loads no three.js. One click chooses a location; a double click, or Enter on the one that is chosen, opens its stock. The
  terminal, plain HTML and paper list the locations on hold or with open work one by one, at most 30. mr-boss's new `get#LocationMap`
  reads up to 3,000 locations at once, in about 0.3 s with a product in each.
- **Packing**: the packer in `Packer.js` lets each piece down onto what is under it, so its order can be followed by hand. It says
  "cannot" only when a side, the volume or the weight proves it, and else "none found". The plan holds while it is carried out,
  since it counts what is packed together with what is left. mr-boss's new `get#PackSizes` reads the sizes.
- **Product size**: the shipping size, else the product's own, never a mix of the two; beside a person, a chair, a book, a cup or a
  coin. A missing side is named and added with the tab's own dialog. A service or a download asks for no size.
- **Demo data**: aisle 03 of the Biziwork Retail Warehouse is 92 % full, shipment `BOSS_WH_SHIP_BOXES` fits the Medium carton, and
  four products have sizes.
- **Known limits:** the packer knows nothing of what must stay upright (the page says so) or of what a carton bears; above about 70 %
  fill with 25 or more mixed pieces it rarely finds an arrangement that may exist; the picture of the racks is of standard racks, not
  to scale, since no size of a rack is recorded.
- **Not tried:** a real phone, another browser than Chromium, a screen reader that speaks, a sheet from a real printer, a real
  translation. Print was looked at as PDF, the server's and the browser's, in both themes, and longer texts with made-up German ones at
  1280 and 375 px.

### P5 — Three rooms

Before it starts, a small batch in the owning apps (N17) gives rows a stable key and a state where they have only a
translated title.

- **The source registry and `get#SpaceState`** behind the access gate, with the six states and an interval per source.
- **The other baskets**, and all of them at the doors of the town:

  | Buildings | State |
  | --- | --- |
  | Post loft, Bargain hall, Factors' scales, Proof yard | Two or three parcels each |
  | Guild kitchen | One, by what the person decides: what waits in My team, or unread approvals for someone without a team |
  | Receiving barn, Seal house | After a small filter in the owning app |
  | Pattern store, Survey loft | Empty: nothing records who is finishing a product, and no list shows firing alerts |

- **The interior template:** zones, stations, index cabinet, secured bays, the glass drawn. Books come from the live
  menu, with the layout naming only the special ones, because 6 of the 222 section names in the sheets are already
  gone.
- **The station card** (B6), "Open" and "Go in" (B5), and blank slips from quick create.
- **The receiving barn, counting house and proof yard** with the eight kinds of B10. The close pegs are read once on
  entering the bay, since that checklist runs every close check. Tallystick, Counterfoil and Touchmark stand in them
  with their links.
- **One comic motion of its own in each room**, such as the sling that bobs before it settles, held still by Still world
  and reduced motion.
- Front strips are furnished. A counter opens its page, on the site named by `three@pass-site`, in a new tab (A5).
  With no site named there is no counter.

**Usable when:** a receipt entered in Warehouse changes the sling within its interval; each basket opens exactly the
rows it counted; every state has a look and a sentence; the four paper walks can be finished inside by keyboard and
screen reader; and a user without Accounting sees the counting house's back room as plain shapes, with nothing sent to
the browser.

**Built, December 26, 2026.** How a room is used, and how one is added, is in [docs/Village.md](../docs/Village.md#going-into-a-house). The
walks are `RoomWalks`, `RoomLists` and `RoomPictures` in `test/acceptance/`.

- **A room is a layout** (`mod/millrace/world/<house>.json`) with zones, doors, stations, decorations, lights and one character. The
  barn has 14 stations, the counting house 10 and the proof yard 12. A house with such a file has *Go in*; the street is kept as it
  was meanwhile.
- **33 readings from 25 sources**, each read through the owning app's own service as the user. The sentence is made once, on the
  server, and is the same on the card, in the live region and in the room as text (`village/Room`). `RoomLists` compares each number
  with the page it opens.
- **What a person may not see is not in the answer**: the back of the counting house is an area and plain shapes to someone without
  Accounting. `test/Rooms.spec.js` searches the whole answer for it.
- **The Period Close bay** is read as one goes in, and as one comes back to it from a page.
- **A receipt entered in Warehouse** is in the sling within its interval of 60 seconds, without loading the page again: 44 s after it was
  entered and 54 s after it was received, in the walk `SlingWalk`. A kept answer says how many seconds are left of it, so no window is
  two intervals behind.
- **The barn's rack table** has a small rack for each aisle up to twelve, and of more the twelve fullest, as its card says.
- **What changed from the plan:** quarantine and stock on hold stand in a roped cage of their own, since their page is Inventory and not
  Inspection. The hourglass of the bay is always run out, because Accounting names a month only once it is over. The bank
  balance is what the last statements come to, and says so. The hooks for check tags hang empty and lead to the site's merge requests,
  each of which lists its checks.
- **Drawn at High:** 113 calls and 43,000 triangles at most in software (the limits are 120 and 150,000); 60 frames a second on the M1 Pro.
  Going in takes 0.4 to 0.5 s the first time and about 0.25 s after.
- **Known limits:** a door and the station behind it can differ in a number for up to a minute, and in the weeks to approve for up to
  ten; the sources of a room are asked one after the other, so a slow one holds up the first answer; on a phone the whole room is in
  view but small.
- **How long the sources take** with the demo data, release build, on the M1 Pro, in the middle of three rounds: all 23 of the doors
  together 0.35 s, half of it Admin's checks; all of the barn's 0.12 s, of the proof yard's 0.16 s and of the counting house's 0.48 s,
  a third of it the aging of what is owed.
- **The pages behind the counters** were opened in the demo shop as a visitor and as a customer: each link leads to the right one
  (`CounterPages`).
- **Not tried:** a real phone, another browser than Chromium, a screen reader that speaks.

**Then the use test** of [§13](#13-verification), and your decision.

### P6 — Every room and the street

- Generated rooms for the other 18 staff houses, from the building sheets as grouping files. The Drawing office's sheet
  is rewritten first, because Dev AIDE's menu was rebuilt.
- The remaining kinds: balance, trend, pegs, tray and bell; and an administrator's normal range for a reading.
- Signs bound to dashboards (`WorldSign`) with the page that binds them, and the notice board.
- The bodies of Grok the Rock and Survey Glass in their rooms.
- The street: handcarts on the paths of the business (which are drawn, [P3](#p3--the-town)), job board, calendar dressing,
  ridge terrace. Holidays come from an organization's working schedule, since facilities have none.
- The acts with a real effect, each run as the app that owns it, so that a view-only grant refuses it, and each finished
  in the real form where it posts, pays or ships.
- The rest of the HUD: scope pennant, work tracker (from the apps' existing Today sources), waypoint and satchel. The
  room plan on the small map came with P5.
- Ambience and effect sounds, off until a person turns them on.
- The four guided walks, and one along each path of the business, as data: Procurement, Improvement, Distribution and the full
  walk have their stops and a sentence for each.

**Usable when:** every building has a room, the counts along each path match the lists they open, a user who may only
view an app is refused its act, and a new hire can follow Distribution from end to end.

### P7 — People

- **In the framework (A4):** a `room` family on `/notws`. A service named in conf admits a socket for a minute at a
  time and answers the name others see, the zone, and which zones the member sees in full. The server refuses a
  position outside those zones and limits the rate and size of what a browser sends. It sends about five snapshots a
  second, and a new one replaces one not yet sent, so it never fills the queue.
- **Across a cluster,** nodes exchange a room's snapshots only when both have people in it. On the `notify` transport,
  which may keep messages in the database, people see only those on their own node. The design allowed two snapshots a
  second there.
- **Two audiences from the start:** back-room figures go to a front-room member only as veiled shapes.
- Figures of others, the distant figure, people on the minimap, cosmetics, identity rules, and the three visibility
  choices of B12 as an explicit first choice.
- **Many people in view** go over the limits of a picture as the figures are today: 7,000 to 8,000 triangles for each, with its
  shadow (P3). The distant figure and figures without a shadow have to bring that down.
- Selecting a person offers talk and follow without walking to them. Point, emotes and the counter flag.

**Usable when:** two browsers see each other move, a front-room browser never receives a name or status from the back
room even when its script is changed, a person who loses an app stops receiving its back room within a minute, an
invisible person is not sent at all, and closing the last tab leaves nothing stored.

### P8 — Meetings

- **Quiet start** (N4, N6): the first person into a room starts its call without ringing anyone, and the room's members
  see its state. Everyone enters with microphone and camera off; the call page turns both on unless told otherwise, and
  a click on a door must not put someone live.
- Bound rooms (`WorldRoom`) with the page that binds them, door signs, knocking, and a plaque with a camera picture for
  everyone. With P7, those who walked in stand as figures.
- **The Clock-face room** as the first venue, opened with "Join in 3D" or through a door in the town.
- The big screen follows the call's stage, which was built after the design: a shared screen or browser as video, a
  board as its picture, a followed screen as a card with "Open here". Following, raised hands, laser and ink are the
  call's own.
- The board wall shows the whiteboard's saved picture first, then a live one (N13).
- The rest of the meeting furniture: the recording quill, agenda, sandglass, speaking order and notes desk.

**Usable when:** someone on the ordinary call page and someone who walked in are in one meeting and see each other's
faces, a shared screen opens flat from the wall, and a call member without the world grant enters the venue and not the
town.

### P9 — Sound and venues

- Distance sound by volume (C9), listening and microphone both off at first, one call per enclosure, and the HUD's
  sound panel. It says plainly that anyone in the place may hear. Someone who chose not to be shown can neither listen
  nor speak.
- A **space call** (part of N4). Only someone the server has in that place may join. It has no host and cannot be
  recorded, captioned or transcribed, because the first passer-by would otherwise hold those rights over the street.
  It writes no call log and does not set a person's status to "in a call".
- The Summit table, Great hall and Cliff theatre, at the call's limit of 50.

**Usable when:** two people outdoors fade with distance on loudspeakers without echo; nothing is
heard through a door; a browser outside a room is refused its sound; and an afternoon of walking leaves call histories
empty.

### P10 — Visitors

- Needs Q3, how PASS is deployed beside the village.
- **N10:** PASS names the origins that may frame it, none by default, and never for its sign-in, account security or
  payment pages.
- The nine front counters: PASS pages in the window, and personal readings where the site shares the village's host,
  with "open in a new tab to sign in" where it does not. A personal reading goes through the PASS operation its page
  uses, not the access gate, because PASS screens ask for no sign-in and the operation decides what a customer may see.
- External users with the grant, "Visitor" or their registered name. They see staff as unnamed figures unless they
  share a call or a chat with them, as the framework's own rule has it.
- What `/qapps` shows someone whose only app is the village.
- A focused security review of the grant, the access gate, the glass and the relay before any external account gets
  access. It also settles second-factor recovery: an account in any user group loses PASS's own and needs an
  administrator.

**Usable when:** a customer with the grant walks to the cashier and opens their own invoices, and learns nothing of
another visitor, of a back room, or of which employees are in it.

### P11 — The cast speaks

- Tallystick first, end to end, then the other six. Their bodies already stand at their places with ordinary screen
  links.
- Visitors can ask a specialist only if Q10 is settled that way.
- Needs **N18**: a function to open Assist at a chosen agent, and per-user control of agents. Today every enabled drawer
  agent is offered to everyone who may use Assist, so seven specialists would appear in every user's list.

**Usable when:** the binding checks of [design-world-agents](design-world-agents.md#assist-binding) pass from the
station and from the directory.

### P12 — Mods opened

- The scan of `mod/` in every component, enabling with an audit trail, lots, slots and patches, and user-optional mods.
- A mod's `static/` directory is mounted like any other static directory, so types, caching and path safety come from
  the framework.
- The interface frozen as version 1 and documented; the administrator's page of mods and theme settings.
- An example mod in the development set: a building, a source, a look, a walk and a specialist.
- Marble's coach house as the first real one.

**Usable when:** enabling the example adds all of its parts, disabling it removes them, a broken mod is named and left
out, and a mod's source without a guarding screen is refused.

### P13 — Finish

- The acceptance suite run whole, with your permission: walks, both access audiences, two browsers, one meeting.
- 50 users in town at once, with the time of the street call and of each source.
- A review by someone who did not build it; the designs corrected to what was built; guides under `docs/`; Spanish and
  Chinese texts (Q9); `plans/README.md` and the release notes. Before the texts are translated, `LongTexts` with `PagePictures --param
  locale=de` shows where a longer one does not fit.

## 8. What other repositories must gain

This replaces the table of technical §20. N14 to N19 are new.

| # | Need | Where | Phase it blocks | State today |
| --- | --- | --- | --- | --- |
| N1, N11 | A `room` family on `/notws` with a latest-value lane; short messages in it | mr-moqui | P7 | Missing. `watch` and `form`, added December 24, are templates |
| N2 | Now optional: a slot in the shell's root for a layer, and a "shell is ready" hook | mr-moqui | none; P3 is simpler with it | Missing. The header's plugin list works in the meantime |
| N3 | Serve `.glb` as `model/gltf-binary` | mr-moqui | any release with models | **Built** (P0) |
| N4, N6 | Start a room's call quietly and push its state to members; a space call with no log or status | mr-moqui | P8, P9 | Quiet joining exists; quiet starting does not |
| N5 | Audio per publisher in the media server | mr-moqui | none | Missing; also frees bandwidth for cameras in large calls |
| N7 | — | — | — | Dropped: a link in a small panel opens the page window, which is what THREE wants. mr-game still needs a screen without the shell |
| N8 | Positions and sizes of locations and placed assets | mr-mantle | none; editing and true rack positions | Missing |
| N9 | A 3D model as product content | mr-mantle | none; product model viewer | Missing: one enumeration row and serving checks |
| N10 | Allowed frame origins, as a `pass` conf attribute | mr-pass | P10 | Missing; `preview-frame-origins` is the pattern |
| N12 | An audience role for calls above 50 | mr-moqui | none | Missing |
| N13 | Export the whiteboard's canvas drawing from its bundle | mr-moqui | none; live board walls | Boards are built; this one export is not |
| N14 | A framed page: a body class honored where `m-layout-open` is, in three places | mr-moqui | **P0a**, P3 | **Built** (P0): `body.m-page-framed` |
| N15 | Hooks on `moqui.call`: volume per person, wanted video layer | mr-moqui | P8, P9 | Missing |
| N16 | Software WebGL switches for the test client | mr-moqui | none; drawn checks | **Built** (P0), since S7 found no WebGL there |
| N17 | Small additions to app services. For P5: keys and states on Accounting's work rows, the latest open period, a not-ready count, work assigned to me in Warehouse. For P6: numbers on Manufacturing's measures, a list of firing alerts | mr-boss, mr-mantle, mr-moqui | P5, P6 | For P5 **built**; for P6 missing |
| N18 | Open Assist at a chosen agent; agents offered per user | mr-moqui | P11 | The behavior exists inside the drawer only |
| N19 | A `world-source` provider kind in `shell-providers`: a name, a service and the screen that guards it, for readings and acts | mr-moqui | **P0d**, P2 | **Built** (P0) for readings; acts come with P6 |

## 9. Decisions and open questions

**Decisions**

| Date | Decision |
| --- | --- |
| December 26, 2026 | All of A1–A8, B1–B14 and C1–C11 are approved, and with them that the atlas's plan is drawn from the layout file. A6 replaces the direction of November 17 that mr-three writes its own counts. |
| December 26, 2026 | **Three paths of the business and a full walk**, Procurement, Improvement and Distribution in that order, in place of the two trade routes, each turned on and off by itself. |
| December 26, 2026 | **Layout B:** Accounting moves to lot B on Mill Lane, across from the barn, and Purchasing and Maintenance trade places, so the full walk is 326 m and no longer 464 m. |
| December 26, 2026 | **Layout E:** Projects stands at the head of the square, the works round a walled yard behind it, the clock house on the west side beside Comms, and Improvement also goes by Projects, Dev AIDE and Maintenance. It shows best how the parts of the business fit together, which counts for more than the shorter walk of the other plans: the full walk is 429 m. The street Proof Lane is Post Lane, and its district Guildside. |
| December 26, 2026 | **three.js 0.188.0** at once, nine days before the 14-day rule for new releases allows it: an exception for mr-three alone, which is in early development. |
| December 26, 2026 | **The art route:** houses and landmarks are built in code, people and furniture are KayKit's. The kits keep no houses, only extras for the street (A1, A2). |

The questions answered so far, December 26, 2026:

| # | Answer |
| --- | --- |
| Q1 | Yes: N3, N14 and N19 land in mr-moqui before 0.1.0, with N2 or N16 if the spike shows the need. |
| Q2 | Yes: converted kits are committed to mr-three, 4 MB in all. |
| Q5 | The first device is the Mac desktop, an M1 Pro. Linux and Android are planned here and picked up on another machine ([§13](#13-verification)). iPhone, Windows and integrated-GPU laptops rely on community feedback and GitHub issues for now. |
| Q6 | Yes: from KayKit's GitHub and OpenGameArt. The two itch.io packs are downloaded by hand. |
| Q7 | Yes: server 12 s and client 10 s. For the review after P5: on the M1 Pro, with the release build, the server specs take 5.4 to 6.1 s and the client specs 9.1 s, once 2 s of waste were out of them. The proposal is to leave both as they are for P6, whose rooms are mostly data that the same specs check. |
| Q8 | Yes: a small HEMP set, from P1 on (`hemp/`). |
| Q11 | You for now, with community feedback. After P5 you decide from your own use, unless a team works in IronStone by then. |

Two choices inside that approval are still yours to make: the redrawn town with its landmarks and district names
([the plan](millrace-plan.svg), or the town itself at `/qapps/village/Town`; B2, B8), and whether to go on after P5 (B14).

The concept and the designs say what these decisions and the findings of [§10](#10-findings) made of them.

**Open questions that can wait:**

| # | Question | Recommendation | Needed by |
| --- | --- | --- | --- |
| Q3 | Is the PASS site on the village's host, or on its own? | Support both: personal pages in the window on one host, a new tab on two | P10 |
| Q4 | Buy KayKit Series 6 for two unarmed townsfolk? | Yes, if you like P0's figures. It is CC0, listed at $19.99 and shown at $13.39 on December 25. The town has two of the free Adventurers without their weapons, which is enough to go on | whenever other people walk there, P7 |
| Q9 | Spanish and Chinese texts while THREE is outside a release series? | Write texts so they can be translated, and translate at P13. Keep trade names as proper names; the app name beside them is translated | P13 |
| Q10 | Do external visitors also hold `EXTERNAL_USER`? | Yes, though it costs something the concept promises. It hides other users' presence, and it withholds every agent permission, so visitors could not ask the five specialists who stand where visitors go; those would only open screens for them. Letting a visitor ask one chosen agent needs a rule of its own in the framework. A no shows visitors the staff's presence | P7 |

## 10. Findings

What was found against the designs, and what the spike measured. Those without a proposal number are corrections of fact
and need no decision.

| # | Where | Finding | Handled by |
| --- | --- | --- | --- |
| F1 | atlas, arrival; technical §12 | At 50° the skyline is out of view from any useful distance | B1 |
| F2 | atlas §1 and its SVG | 8 north-facing doors, the gatehouse over the arrival point, streets of 2.3 m. The [painting](https://github.com/moqui/mr-three/blob/bdfa91c0ca75e67c6b368416fa1f1cf53b3bc9a9/plan/millrace-arrival-painting.jpg) the atlas then had shows an open gate and doors facing the viewer, so the plan and the picture disagreed | B2 |
| F3 | technical §2, §15, N3 | `.glb` is refused, not sent as octet-stream (since December 23) | N3 |
| F4 | technical §9, §10, §17 | An inherited world grant passes the check of a service called under it, and row filters come from the grant that let the call in, so the app's own are lost. An act has no guard at all | C1, N19 |
| F5 | technical §9.2 | `isPermitted` inherits the caller's grant, so it does not ask the menu's question | C2 |
| F6 | technical §7.2 | `#m-canvas` holds the tray and call dock as well as the page | §5.1 |
| F7 | technical §12 | Esc would close a half-filled form without asking | §5.1 |
| F8 | technical §4, §19 | Components have a standard JS build since November 23; the manifest test is not needed | C4 |
| F9 | technical §13 | A full queue drops presence-like frames. Only a notification that finds it full closes the socket, and a call survives that for a minute | A4 |
| F10 | technical §2, §14.3, N13; venues | Whiteboards, the call's stage, follow and ink are built | P8 |
| F11 | concept §2; technical §6.3 | Maps is built | P2 |
| F12 | concept §2; technical §6.2 | `ProductDimension` is retired; sizes are `ProductUomDimension` rows | P4 |
| F13 | technical §18 | `/qapps` has a script policy: own origin only, WASM and blob workers allowed. No change is needed; code from a CDN or a blob URL is refused | S1, S6 |
| F14 | technical §9.2 | `three_locked_doors` is a property-style name, which the boot refuses | §4 |
| F15 | technical §14.3 | A shared screen has one encoding, so asking for a low or middle layer gives no smaller picture; only on or off matters | P8 |
| F16 | technical §17.1 | A file sent by `sendResourceResponse` is cached for a day and an `.mjs` gets a type browsers refuse | P12 |
| F17 | buildings 10 | The catalog summary has no `missingPrice`; use `incomplete` as the Pattern store's reading | P6 |
| F18 | buildings 06, 13, 17, 18 | Accounting's rows have no key, Manufacturing's measures no number, alerts no list of what is firing, and readiness attention is cut at ten | N17 |
| F19 | buildings 22, 19 | Dev AIDE's menu was rebuilt; System's Instance is now Instances | P6 |
| F20 | technical §10.1 | The close checklist needs a period and runs every check, so it leaves the street; only the hourglass stays there | P6 |
| F21 | agents | Agents are listed for everyone who may use Assist, not per person | N18 |
| F22 | technical §7.3 | The shell's start app setting does what `THREE_START` would | P2 |
| F23 | atlas, kit selection | The hexagon pack does hold up at walking scale. Its limits are variety and footprint | A1 |
| F24 | technical §4 | Rapier's WASM has doubled to about 1.2 MB compressed, more than half an interior's budget | §6.2 |
| F25 | buildings, What waits at each door | Market hall's counts are the work of all the person's stores, not theirs alone, and the basket says so. Print yard's was to be the organization's; it counts the person's own unread approvals. The Wheel mill's service gives rows without a count | P2 |
| F26 | technical §10 | A PASS screen asks for no sign-in, so no screen check can guard a customer's reading; the PASS operation does | P10 |
| F27 | technical §14.2 | Whoever starts a call is its host and may record it, and a call joins with microphone and camera on by default | P8, P9 |

### P0 results

Run on December 26, 2026 on the Mac (Apple M1 Pro, 2560 x 1600 pixels drawn), in the Chromium of the desktop app's
browser pane, with a debug server on the same machine and the demo data. `/qapps/village` shows the town and the art
page.

| Check | Result |
| --- | --- |
| S1 | **Yes.** three.js 0.187.0, built by `./moq update-js` and loaded by `import()`. Since the same day it is 0.188.0, with the rooms the same to the pixel |
| S2 | **Yes.** A user with the grant gets the script and the setting once; one without gets neither, and 403 for the village's screen. A vault page never gets it |
| S3 | **Yes,** in light, dark, the Paper and the Green Screen theme, with real clicks beside the frame, menus, the tray and the search palette. The first try took no click: the page's root lies over the canvas and has to let the pointer through (`three-world.css`) |
| S4 | **Yes.** Accounting, Chat, Mail, Files and Maps are usable in the frame at 1280 and 1440, also with the tray, Assist and a float, and with a real video call open: docked, in its window and on its own page (`FramedCall`). Two things were fixed for it: the way back lay under the call and is at the left now, and the town and a room are fitted to the part of the window beside the call. A page scrolled 5 px for nothing, also beside floats without the village; fixed in the shell's style |
| S5 | **Yes.** Route to building, building to route, the palette, Back, Esc and a pasted link |
| S6 | **Yes in the browser:** 27 files, none loaded twice, a new `~v=` after an edit. **Not tried:** the desktop app |
| S7 | **No, so N16 was needed.** The test client's browser had no WebGL. One switch, `--enable-unsafe-swiftshader`, gives WebGL 2 in software; it is in the test client only, not in the PDF browser |
| S8 | **Yes.** 59 pieces from seven packs, and the clips from an eighth, each file pinned by SHA-256 and each license text read. Two builds give the same bytes. Served as `model/gltf-binary` with a content version |
| S9 | **Yes.** One 32 by 8 image colors every piece, built or converted. It must be read with linear filtering, or shades show as bands |
| S10 | **Yes.** Idle, walk, run, sit, wave and carry play on both bodies. The clips are those of KayKit Character Animations 1.1, whose 23 joints are the Adventurers' own. Carry is the arms of one clip over the legs of another. Quaternius' library is not needed and not used |
| S11 | **510 KB** in four kits, of the 4 MB in Q2 |
| Frame rate, High | **Pass.** 120 a second at the median, 95 of 100 frames under 9.3 ms, none over 50 ms, over 15 seconds of walking alone |
| With 20 and 50 figures | 120 a second in both, 20 over 15 seconds and 50 over the full minute: 95 of 100 under 9.3 ms, the worst 18 and 24. The engine's own work is 0.7 and 1.3 ms a frame. So the number shown is decided by what reads well, not by speed, until a phone is measured |
| At rest | **0 frames** in 3 seconds, in the town and behind an open screen |
| Click to screen | 26 to 88 ms later than the same screen opened in the plain shell (214 to 1,033 ms against 188 to 945). One pass over four apps, each opened before |
| Transfer | **376 KB** to the town with its people, of 2 MB: three.js is 172 KB of it, the people 128 KB |
| Labels on a phone | 375 px wide: names stay apart, those that would overlap are left out, and nothing scrolls sideways |
| P0d | **Yes.** The hoist shows the receiving count of the user's facility through `world-source`: 1 waiting, 1 late, as Warehouse › Home shows. 0.2 to 0.3 s in the service. No source needed a section's filters |
| The gate | Specs: no world grant, no reading; the world grant alone opens no source and no service of Warehouse; a Warehouse user reads what the app shows them. Rust: a source runs under its screen's grant, is left out where the screen would not open, and finds only the rows the app's filters leave, with a service that checks nothing |

What the spike changes for the phases:

| # | Finding | Handled by |
| --- | --- | --- |
| F28 | A screen's grant is handed on to everything it calls, so in the first version of the world grant an app's service called from the village was refused only by its own check. The village's screens are now granted by name and hand nothing on | Done, P2 keeps it |
| F29 | A camera behind the person stands inside the next house in narrow streets. It now moves closer or higher until it sees the person, and turns to a door's front on arrival | Done; roofs that fade stay P3 |
| F30 | The barn stood with its hoist over the street. It now faces the river, with its staff door on the street, so an arrival and a view of the hoist are two places | Done; P2's layout keeps it |
| F31 | The mill's wheel is on its side wall and turns nearly edge-on to the gate; it is no landmark until the mill is turned | P2's layout |
| F32 | Fronts to the north lie in shade all day. The sky light is stronger now; 8 of 23 doors face north | B2's layout |
| F33 | Trees hid the hoist. None stands within 5 m of the way out of a door or of a part that moves | Done |
| F34 | `./moq` runs no `node --test` file of a component. The engine's rules run as offline specs in the test client (`test/client/VillageEngine.spec.js`); the kits' and builders' tests are still run by hand | Done in P1: both are client specs, and only the pipeline's own test is run by hand |
| F35 | If the village fails to open, the shell is as without it: seen when a build lacked a class | Done |
| F36 | At 50 degrees a one-storey house is mostly roof: eaves of 3.6 to 3.8 m, or a flatter roof, would show more wall | Done in P1: 3.7 m |
| F37 | A row filter of an app never applies to the framework's own entities (`moqui.*`), in the village or out of it. A source that reads those must check for itself | §5.3, each source of P2 |
| F38 | At walking scale the hexagon pack's houses hold and its props do not (a barrel of 2.7 m), so goods come from the furniture packs | Done in P1: the kits keep one piece of that pack, a well |

## 11. Risks

| Risk | Where it shows | Answer |
| --- | --- | --- |
| The village is liked and then not used | The use test after P5 | The map, baskets and viewers are built first and stand alone |
| The world grant opens more than it should | P0d, P2, P6, P7, P9, P10, P12 | One access gate that runs each call as the owning app. No phase ships before its refusal test: equal counts (P2), a viewer's act (P6), a changed browser (P7), a room's sound (P9), the review (P10), a mod's source (P12) |
| Frame rate or battery on phones | P0c | Measured before the town is designed further; the map is the fallback |
| Code-built houses look alike or blocky | P0b | You choose from a side-by-side page; kits are the fallback, and layouts do not name a source |
| three.js changes with every release | Each upgrade | An exact pin, one module that imports it, upgrades alone in a commit |
| Home services too slow for a room | P0d | An interval per source, lighter services where they exist |
| Echo in distance sound | P9 | Volume only, and a loudspeaker test before panning |
| One person maintains it with agents | Always | Pure modules with offline tests, pictures for the rest, and no mod interface to support before P12 |

## 12. Later

Panned and server-side distance sound (N5) · an audience role (N12) · props with physics · editing racks and yards
(N8) · the product model viewer and PASS (N9) · 3D layers for Maps · BOSS's assembly viewer · equipment and plant view
· the messenger pigeon · a second theme pack and uploaded packs · a world editor · scoring · WebGPU, once three.js
recommends it over WebGL2. Each needs its own design.

**Live screens on distant signs** may become possible. HTML-in-Canvas shipped in Chrome 157 in November 2026, and
three.js supports it experimentally from 0.188.0. Safari has started on it, Firefox has given no signal, and our desktop
app is still on 156. Signs are drawn summaries until more browsers have it.

**mr-game.** Its [proposal](../../../../../plans/proposals/Bevy-Game.md) follows THREE's layouts, doors and presence.
Tell it when the layout format (P2) and the room family (P7) are settled; nothing here waits for it.

## 13. Verification

**How this plan was checked, December 25 and 26, 2026.** All of it was done by agents reading. Five compared the
designs with the current tree, three researched three.js, art and comparable products, and one checked the ten
findings that matter most again at their source. Five more then reviewed the first draft, for facts in the tree, facts
from outside, coverage, security and sense. They found 110 problems, some of them the same; most led to a change,
above all in the access gate, the order of the phases and the camera figures. The camera and plan figures were
computed from `millrace-plan.svg`. Candidate kits were rendered in a browser from public files. Nothing was built or
run in the project and no phone was measured, so every *unverified* mark stands until P0.

**P0, December 26, 2026.** The spike ran on the Mac; what it found is in [P0 results](#p0-results). Two builders and a
second agent for each made and checked the kits and the houses. To see it: a user in `ADMIN` or `THREE_WORLD_USERS`
opens `/qapps/village`. Its art page went once the route was chosen. Specs: `moqui test mr-three --spec
WorldSources`, `moqui test-client mr-three --offline --spec VillageEngine,VillageBuilders,VillageKits`. By hand in
`build/kits`: `node kits.mjs --check` and `npm test`.

**To pick up on another machine** (Q5). Each needs only a checkout with mr-three and the town's page with its measurements,
`/qapps/village/Town?measure=1`, and its result goes in [§10](#10-findings).

| Where | Checks |
| --- | --- |
| Mac desktop app | S6 and WebGL2, once a desktop build has the framework changes |
| Linux desktop, browser and desktop app | S3 and S4 in both; S6; S7, since the test client starts Chromium with the GPU off there too; P0c's frame rate on its GPU, and once with software rendering |
| Android, browser and app | S6; the frame rate of P0c at Medium, with 20 figures and with 50; WebGL2 in the WebView; labels on an upright phone; the touch comparison (below); heat and battery after ten minutes of walking, and after ten in which the phone only lies there with the town open, without `?measure=1`, with which it never rests |

**The touch comparison.** Open `/qapps/village/Town?measure=1` on the phone, held upright. The panel offers *One finger: turns | pans* and
*Stick: shown | hidden*; nothing is kept: a reload puts both back to the first, and after an app was opened, or a reload in a room, the
panel is gone until the address with `?measure=1` is opened again. Try the four pairs with the same three tasks: from the gate find the
receiving barn and stand at its door; look at what is behind the market hall without walking there; go into the counting house and to the
banking desk. Do them once near, as the town opens, and once from higher up. With *pans* two fingers zoom and turn, and the view comes
back as one walks; without the stick one walks by a tap. Note which tasks took a second try, whether the view was lost, and which pair the
person would keep. Then keep that one and take the other out. A finger that pans slips a little on the ground where the camera rises over
a roof.

**Tests with people** (B14). The values are judgement, not published standards. They inform your decision; they do not
make it.

| When | Test | Suggested value |
| --- | --- | --- |
| As soon as there are people for it; it was meant for before P2's layout, and can still change names | 8 to 12 people who know the business say where they would go for 15 tasks, seeing trade names, app names or both | 80% right at first with both names |
| End of P3 | Ten tasks by palette, app list, map and walking, in a first and a fifth session | By the fifth neither the map nor the town is slower than the app list |
| After P5, for four weeks | 10 to 20 volunteers, no reminders after the first week, who note the days they used it (Q11) | A third of them use it on two or more days in week four, for a reason beyond looking |
| With each | Five seconds of the town: what needs attention, and where? Would you leave this on your screen when a customer walks by? | Recorded |

**Tests in code.** Regression specs cover the access gate, doors, the glass, layouts, readings and the pure modules.
Walks, sweeps, two-browser and load tests are acceptance tests, run when asked. What each phase ran is in its *Built* notes in
[§7](#7-phases).
