# Millrace · IronStone THREE world atlas

Stand just inside the south gate. Ahead on the left, the clock face is a pale disc over the roofs. To the right, over the trees, a barn sticks out one dark timber like a fishing rod. To the left of it, between two roofs, shows the rim of a millwheel. A person giving directions has three good sentences already. Meet under the clock. Collect at the hoist. Make at the wheel.

![The arrival, looking north from the south gate: the clock tower on the left, the proof yard at the head of the square with the arch into the works beside it, the market hall with its striped awning and the print yard on the right, and over the roofs the coin of the counting house and the rim of the millwheel. In front are the Forum steps, a fingerpost and the map table.](millrace-arrival.jpg)

*The arrival, as it is built.* This view is what a change of the town is judged by: its silhouette, its warmth and the order in which the eye finds things. The plan sets walking distances and door locations. The camera stands close behind the person and looks nearly level, so the skyline is in view with sky above it. Keep the foreground street clear. The paintings the town began from are in the [history of this folder](https://github.com/moqui/mr-three/tree/bdfa91c0ca75e67c6b368416fa1f1cf53b3bc9a9/plan).

Two more pictures show the same arrival as a person has it in use, and all of the town from above. Use the numbered plan for the length of a walk.

| [The arrival in use](millrace-arrival-names.jpg) | [The town from above](millrace-from-above.jpg) |
| --- | --- |
| ![The same view with the page over the town: names over houses and things in view, a white dot over two houses whose names have no room, numbers in yellow at the clock house and the proof yard, the place line on the left, the small map on the right and the buttons of the view below it.](millrace-arrival-names.jpg) | ![The whole town from the gate at the bottom to the red ridge at the top: the square with the clock house on its west side, the slate roofs of the works in their walled yard behind it, the receiving barn and the wheel mill by the river on the right, and the full walk in the streets with arrows and numbers.](millrace-from-above.jpg) |
| A name says the trade and the app, and a yellow number what waits there. The nearest houses, the landmarks and those where something waits have their names first, and another house in view keeps a dot where its name has no room. | From above, roof shapes, the slate of the works and the inlays of the full walk in the paving make the ways visible. |

Millrace is the working town of the BOSS divisions, their PASS counters and the framework apps. Its streets and five of its rooms are built ([The village](../docs/Village.md) tells how they are used). This atlas says how the town looks and why, and what is still to come. The [concept](concept.md) covers the purpose and the [technical design](design-technical.md) owns rendering, services and deployment. The [building sheets](design-world-buildings.md), [first interiors and review walk](design-world-interiors.md), [Assist characters](design-world-agents.md) and [meeting venues](design-world-venues.md) are parts of this atlas.

Millrace is one world among several, drawn by a theme pack and built from mods as every later addition will be. Those three ideas are in the technical design: [worlds](design-technical.md#84-worlds), [theme packs](design-technical.md#16-theme-packs) and [mods](design-technical.md#17-mods).

## 1. Town plan

![Site plan with north up: 23 numbered buildings around the square and along eight named streets, the ridge to the north, the river to the east, six lettered gardens, the works in their walled yard behind the square, a scale and the three paths of the business with their numbered stops. The key gives each building’s name and app; the text below gives the ways between them.](millrace-plan.svg)

This plan, the map and the town in 3D are drawn from one layout, [exterior.json](../mod/millrace/world/exterior.json), so they cannot differ. `node build/plan.mjs` draws this plan and measures the walks and the paths below.

The settled ground occupies roughly 80 × 95 m. North is up. The ironstone ridge closes the north skyline, and the dome of the sky stands far outside it. The water enters from the northeast, drops at the mill, slows at the receiving landing and leaves to the southeast. All everyday destinations are on the near bank. Ridge and river are scenery, with low coping stones at the water. The town is level, without a step in any street, and nobody walks beyond the foot of the ridge.

Read the plan from the south. The gate stands open between its two towers and leads onto Market Street. The Forum steps are on the left as you come in and the print yard on the right, then Fair Lane crosses. Beyond it are the covered market to the east and a garden, lot B, to the west. Straight on is the square, with the proof yard at its head and the clock house on its west side. Quay Street leads east from there to the landing, and Mill Lane crosses it: south past the counting house and the repair shed to Fair Lane, north past the receiving barn to the wheel mill. Post Lane leads west between the clock house and the post loft to the Seal house, where Kitchen Lane turns south to Fair Lane. Ridge Row runs along the north side of the square, from the barn by the factors’ scales and the pattern store to the survey loft. Works Lane leaves it beside the proof yard, passes under an arch into the yard of the works, and comes out by another onto Mill Lane, near the mill.

**Five districts, six landmarks.** The Square has the clock, and the double chimney of the proof yard at its head. Marketside has the market arcade, and the brass coin of the counting house on Mill Lane: one at its door, and one on its ridge, to be found over the roofs from the square and the gate. Waterside has the hoist and the millwheel. The Works has its slate wall. Guildside, the guild kitchen and the Seal house west of the square, has none, and is found past the clock. People steer by these, so the other houses are quieter. Each still has one emblem of its own over the door, leaning back so that it reads from above.

| Walk from threshold to threshold | Distance along the streets | What guides the last turn |
| --- | ---: | --- |
| Gate to square centre | 36 m | The double chimney stays ahead, the clock face on the left |
| Square to Billing | 39 m | Brass coin over the roof. Along Quay Street, then right: black shutters and the coin again at the east door on Mill Lane |
| Square to Warehouse | 41 m | Empty hoist on the skyline, staff door on the landward side |
| Square to Smithy | 23 m | The double chimney, straight ahead past the fountain |
| Receiving barn to mill | 28 m | North on Mill Lane, toward the wheel |
| Square to market hall | 17 m | Two facing benches at the market arcade |

Cart streets are 4 m wide and side lanes 3 m, and a house keeps a metre clear of the street. Every door faces south, east or west, never north, where it would be in the shade and away from the camera. No house stands between the clock or the proof yard and either the gate or the square, nor between the square and the counting house, the landing and the hoist, or the mill yard and the wheel. The layout's check refuses a plan with one of these faults, or with a door nobody can walk to. Keep 2 m clear past a sign or bench, and benches out of the line of travel.

**What is in view.** The camera's pitch follows its zoom. Twelve metres behind the person it looks down by about 15°, with the clock tower and the ridge in the frame. At 45 m it is 40°, and from the farthest 60°, where the town lies there like a map. Buttons and keys turn the view an eighth of the way round, and a drag turns it freely. A room is looked into from above at about 50°, over low walls and without a roof. The camera keeps out of houses, and whatever hides the person fades. A wall fades as well where it hides the ground before them, so the yard of the works is seen from inside. A discoverable feature never depends on seeing over another building. [Camera design](design-technical.md#12-movement-camera-and-physics)

**The works wall.** Winding house, Instrument shop, Picture gallery, Drawing office and Model shed (19 to 23), the framework's own tools, stand round a yard behind the square, so what the business is built on is right behind it. A slate wall closes the yard on three sides, and the ridge on the fourth. Works Lane passes through it under two arches, one beside the proof yard and one toward Mill Lane, whose gates open and close together. Most people have no business there, and shut gates say so once, where five shuttered houses would say it five times. Nobody walks through them then, and a way to one of the five ends before the gate. Someone who may enter any of the five finds both open. The Seal house, where a business looks after its own users, stands outside the wall, at the end of Post Lane.

**Spare lots.** Six garden plots, lettered A to F on the plan, are held for buildings that arrive later: A in Marketside, B on Market Street before the square, C and D by the north end of Mill Lane in Waterside, and E and F on Kitchen Lane in Guildside. A component with an app of its own will claim one by district and house type ([lots](design-technical.md#173-lots-slots-and-generated-rooms)). An unclaimed lot stays a kitchen garden with a low fence, and so does the place of a house whose app is not installed, such as the Drawing office, 22, and the Model shed, 23. Marble's coach house is to take the first market lot.

**Three paths of the business, and one walk.** The work of the company goes from house to house, and three paths show it. *Procurement* describes a product at the pattern store, orders it at the factors’ scales, receives it at the barn and pays the bill at the counting house. *Improvement* plans what is to be better at the proof yard, designs and builds it at the drawing office, takes materials from the barn to the wheel mill, brings what was made of them back, and keeps the equipment running at the repair shed. *Distribution* starts with a campaign at the print yard, offers the goods in the market hall, takes the order at the bargain hall, ships it from the barn, invoices it at the counting house and looks after the customer at the mending porch. The *full walk* chains the three in that order, with their stops counted through.

| Path | Stops | Along the streets | Line | Number |
| --- | ---: | ---: | --- | --- |
| Procurement | 4 | 54 m | Green dots, nearest the middle of the street | In a square |
| Improvement | 6 | 157 m | Violet dashes | In a circle |
| Distribution | 6 | 122 m | Long rust-red dashes with a dot between them, nearest the edge | In a tag with a corner cut |
| Full walk | 16 | 429 m | The three, joined by a line in ink | As in its paths |

Each keeps to the right of the street, so a path that comes back by the way it went has a line for each way, and two paths on one street lie beside each other. Procurement comes along Ridge Row to the barn. Improvement goes from the head of the square through the yard of the works and out to Mill Lane, then to the barn, the mill and back, and down the lane to the repair shed. Distribution goes once around the block. All three share Mill Lane from the barn to the counting house. With the lines that join the paths, 36 % of the ground of the full walk is walked more than once, most of it on Mill Lane. Where Dev AIDE is not installed, or the gates of the works are shut for the viewer, Improvement leaves the drawing office out and goes on from the proof yard along Ridge Row to the barn. A person turns each path on and off, on the map and in the town, and none is on until they do. In the streets a path lies in the paving as inlays with a light edge, with arrowheads and a numbered plate before the door of each stop, and it is to have a [handcart](#on-the-street) at each handoff the viewer may read. The inlays teach the way of the work and execute none of it. How to change a path is in [The village](../docs/Village.md#a-path-of-the-business). The steps between and the record links live on the actual Insights maps. [Customer flow](../../mr-boss/report/insights-flowmap-customer.json) · [Supplier flow](../../mr-boss/report/insights-flowmap-supplier.json) · [Internal flow](../../mr-boss/report/insights-flowmap-internal.json)

## 2. Art direction

| Element | Direction for the artist |
| --- | --- |
| Stone, wood and cloth | Ironstone **#AB694C**, limewash **#F4E8CE**, sawn oak **#987047**, river green **#587E70**, writing ink **#243734**. Ochre roofs in the town, slate-blue ones in the works, bare planks on sheds and stores. Repeat the same cornerstone and door hardware across town. Every color is a role of one small [palette](../screen/threestatic/kits/palette.json), so a theme recolors the town by changing it. |
| Silhouette and scale | People about 1.7 m tall and stocky, about three heads high, with large hands and simple faces: they match the furniture and read from a high camera. A street door is 2.4 m high. Most eaves sit at 3–4 m. Clock tip 14 m, hoist tip 8 m, wheel 5 m across. Exaggerate the tool by which a building earns its living, and give each building one emblem that no neighbor or character repeats ([emblem register](design-world-buildings.md#emblem-register)). Let changing roof shapes do the work of extra textures. |
| Lettering | A name stands level over its house as ordinary page text, ink on opaque limewash, in the shell typeface. It says both names, the trade and the app: “Counting house · Accounting”. A person may shorten it to one. Landmarks have the larger letters. The name of the clock house stands over its door, so that it hides no dial. The nearest names come first, open houses before closed ones. A house without room for its name keeps a dot, or the number of what waits there. |
| Working screens | A plain frame, with the town around it as a still border about 48 px wide and a button beside it that leads back. On a phone the screen fills the display and the button is a bar under it. |
| Light and sky | Late-morning light from the southwest leaves door faces legible. In the shell's dark theme it is evening, with lit windows and lamps. Cloud bands drift inside the dome, except on the Low level of detail. The clock shows the person's own time. Weather has no business meaning. |
| Movement and sound | The millwheel turns for pleasure, and a pigeon sits on the counting-house roof. Each room has one small comedy, such as the sling that catches, bobs and settles. Keep motion local and brief. *Still world* and reduced motion use the settled pose and immediate travel. Water, timber creak and paper are to be optional ambience, off until a person turns it on. All speech and effects have a silent route. |

### Sign language

Seven marks tell a person what an object does before they touch it. Use them on the object, on its focus label, in the [HUD](#the-hud-and-the-minimap) action prompt and beside the directory entry.

| Mark | Means | Directory verb |
| --- | --- | --- |
| Projecting book spine | Open a screen | Open |
| Pin or dial | Read a value | Reading |
| Scalloped speech mark | Ask an Assist character | Ask |
| Blank slip under a brass weight | Start a new record, from the app's own quick-create entries | New |
| Wax seal | Something waits for this person's decision | Decide |
| Hourglass or candle | Time left before a date | Due |
| Lantern | A room to meet in | Meet |

No speech mark appears before a character can answer. Two marks are reserved for the data itself and never used for business. A striped dust sleeve with a small clock means the *reading* is stale. A folded trestle with a wrench means the *reading* failed. The age of work is an hourglass or a candle stub. A failed batch, a failed check or a bounced letter is a successful reading with its own mark.

The Titchfield hall's open ground arcade is why our market has room to talk while the road stays clear. The Lurgashall wheel drove several jobs including a sack hoist. Here the wheel means making and the waterside jib receiving. Waterside warehouses loaded directly from the boat, so the barn has its tackle on that face and its pedestrian entrance on the other. [Titchfield Market Hall](https://www.wealddown.co.uk/buildings/market-hall-from-titchfield/) · [Lurgashall Watermill](https://www.wealddown.co.uk/buildings/watermill-from-lurgashall/) · [Canal & River Trust warehouse study](https://canalrivertrust.org.uk/media/document/OxyVe7XLOA0NPhVmzYkFRA/yiOhK5j3PwcxZwUiOezx2Pbc7CbqNR6xhMgVN5T7A78/aHR0cHM6Ly9jcnRwcm9kY21zdWtzMDEuYmxvYi5jb3JlLndpbmRvd3MubmV0L2RvY3VtZW50Lw/018f9b65-60c8-76bf-9933-adfa3fecba67.pdf)

Take three gestures from the games. *Job Simulator* puts the thing you want to use within reach. Tip the nearest ledger toward the hand or focus ring. *Carry On Together* makes awkward loads funny. Let one corner of the sling catch, bob once, and settle on selection without altering a receipt. *Human Resource Machine* gives successive operations fixed places. Keep the stations of every room in the order the work passes through them, and each landmark in its own gap of the skyline. [Owlchemy Labs](https://jobsimulatorgame.com/) · [Carry On Together](https://store.steampowered.com/app/4776500/Carry_On_Together/) · [Tomorrow Corporation](https://tomorrowcorporation.com/humanresourcemachine)

### Theme packs

Everything in this section is the content of one theme pack, `millrace`: palette colors and no textures. On the Low level of detail it draws less, without clouds, tufts and far scenery. Nothing may differ by color alone, so look at every change in grayscale too. A second pack waits for someone who wants another look. An installation is to adjust a pack's settings (accent color, banner or logo, town name, clock face) without touching its art. [Theme pack structure](design-technical.md#16-theme-packs)

### Kit selection

Houses are built in code, and people and furniture come from packs whose archive holds a CC0 license text.

| Kit and selected files | Treatment | Source and license |
| --- | --- | --- |
| Built in code: the houses, the landmarks, the gate and the works wall, trees, hedges, lanterns and carts, the emblems, ledgers, slings, seals and the cast | A small builder takes a footprint, eaves, a roof, bays, a door look and an emblem. So each house fits its lot and its door exactly and needs no download, and a spare lot gets its house from the same builder. | mr-three's own |
| Furniture and goods: KayKit Furniture, Dungeon, Restaurant and Halloween Bits, and the sacks of its Medieval Hexagon Pack | Tables, seats, shelves, books, crates, barrels and sacks, in metres and in the palette's colors. | [Notices](../screen/threestatic/kits/NOTICES.md) · [files and hashes](../build/kits/sources.json) |
| People: five bodies of KayKit Adventurers with the clips of KayKit Character Animations | One skeleton for all, plain clothes and no weapons, and a simplified figure for the distance. The clips are idle, walk, run, sit, wave and hold. | The same |
| Extras for the street: Kenney Fantasy Town Kit 2.0, and the well of the Hexagon Pack | Two stalls, a fence, a fountain and a well. Nothing draws from this kit yet. | The same |

[Kits](../build/kits/README.md) tells how a pack is added.

A house stays under 2,500 triangles, a landmark under 4,000 and a near figure under 6,000. The view stays within 150 draw calls and 300,000 visible triangles. The first usable town is 2 MB of transfer at most, and an interior adds at most 2 MB. The target phone should hold 30 fps (*unverified*). Prioritize readable silhouettes over roof trim. [Rendering budgets](design-technical.md#5-rendering-core) · [Asset pipeline](design-technical.md#15-assets)

## 3. Buildings and thresholds

The [building register](design-world-buildings.md) uses the numbers on the plan. Its stations follow the current app menus and its objects cite the screens and services that supply them. An organization binding shows its banner only to members.

**A door leads to the work.** For someone who may use the app, the street door opens it at once, no slower than from the app list, and the figure gets there behind the page. Where there is a room behind the door, *Go in* is the second offer, or the first for a person who prefers it. Someone without the app goes into the front office, where the building has one.

**Three door looks.** A street door a person may use has its shutters open and its door painted in the trade color. A door they may not use has its shutters closed and a plain door. It is quiet, not barred. It says “Not open to you”, and never why, or who could open it. A lock is drawn only on a secured area inside a building the person is already in. So a warehouse worker sees one open house and a calm street, not a row of padlocks. An installation may have gardens in place of shuttered houses.

**Meeting doors.** A lantern bracket on the **street side** marks a separate meeting-room door, on those buildings where an administrator has bound a room, and on no other. The Travellers’ table and Speakers’ room, the two general ones, are bound from the start. A meeting too large for a room goes to a [venue](design-world-venues.md).

There is one village per installation, with one configured PASS site for its counters. Organization banners, room membership and app readings follow the viewer’s active scope. The [world grant](design-technical.md#91-the-world-grant) admits someone to the street and the front offices. A counter opens the configured site's PASS page, in a tab of its own for as long as the village is for staff alone. Accounts, invitations, publication and repository policy decide what the person can read there. Without such a site the counter is closed. The back door uses the staff app grant. A station holds the sections of the viewer's own menu, and one with none of them is plain furniture to that person. A house without a front office has only its street door, which is shuttered for someone who may not use the app. A garden is not in the directory.

**A room is larger inside than its house.** A house is about 7 × 5 m and its room two to three times that each way. Doors are portals, so the two never have to agree, and the street stays a short walk. Size a room from its stations and no larger. A staff house is about 16 × 12 m. A paired house is about 16 × 15 m, with a 4 m front strip holding the counter on the left, the staff portal in the middle and the meeting door on the right. The receiving barn, with its queues along the floor, is the largest at 20 × 14 m. The test for any room: all of it fits the frame on a phone held upright, and every station label reads on focus.

The privacy glass, a tinted, stippled pane beside the portal, lets staff see out. Seen from the public side the back is plain shapes of furniture, and once other people are in the town it can show anonymous moving figures. No workload-driven movement, colored status, names, work sounds or working screens cross it, and none is sent to that viewer's browser. An installation is to have the choice of an opaque one. The camera looks down over low walls, so the veil is a treatment of the whole back zone for a front-office viewer and the pane is where it shows.

**Stations.** A room holds a station for each step of its work around an open central floor, from four in a small house to eleven in the barn. A station is one piece of furniture: a receiving stand, a banking desk, a quote counter. It carries that step's live readings, a blank slip where the app offers a quick-create, and the books of the menu sections that belong to the step. Stations stand in the order the work passes through them, clockwise from the entrance. Home has the centre desk, or a board by the door where the centre is kept clear for loads. One **index cabinet** at the right-hand wall holds a labeled book for every menu section in menu order, so the whole app menu is always in one known place. Where the app offers Settings, its cupboard is beside the cabinet or across from it.

**A station's card.** The station is what a person selects first, not the single book, which on an upright phone is a few pixels wide. Its card says in sentences what waits there, each with the list it opens, and has the books and blank slips. It is the same for a pointer, a finger, the keyboard and a screen reader. [Going into a house](../docs/Village.md#going-into-a-house)

A room nobody has furnished by hand is to be generated: its stations come from the app's menu and a short grouping list, on the shared floor below. The three [furnished interiors](design-world-interiors.md) show what hand placement adds.

```text
      PAIRED HOUSE · 16 × 15 m             STAFF HOUSE · 16 × 12 m
┌───────────────────────────┐       ┌───────────────────────────┐
│ station 3      secured bay│       │ station 3      secured bay│
│ station 2  Home  station 4│       │ station 2  Home  station 4│
│ station 1    index cabinet│       │ station 1    index cabinet│
│ Settings                  │       │ Settings                  │
├── privacy glass ─────╥────┤       └────────────────────╥──────┘
│ counter         meet door │                        staff IN
└────────╥─────────────╥────┘                 separate street door → room
      public IN       room
```

## 4. Public life and navigation

The map, the gate, the counters and the directory are there. So are the guided walks, and other people who chose to be seen. Meetings are too, behind doors of the town and in venues. The sound of others is still a plan.

**On the map.** The map is a mode of its own: it needs no 3D, opens any app in one click, and does not look like a game in an open office. Every house has its fixed place, its names, its door and what waits there, and a search finds it by either name. *Walk* leads from it into the town.

**At the gate.** A person lands just inside and looks up the street, a little to the right: the proof yard ahead, the clock on the left, the coin and the wheel over the roofs on the right. A window that is higher than wide has no room for all of it and is turned to the clock. The map table stands to the right, with the town on it as the plan has it and a brass swallow on its edge. It opens the map, and Maps for someone who has that app. The shell palette works from every street and room. It finds a business app by either name, and a tool of the works by its app's name. Choosing a place takes the person there, and a long way is cut short. Close a screen and the person is at the house of its app, or in the room at the station whose card they used, with the focus where it was. [Shell navigation](design-technical.md#7-the-village-as-a-shell-layer)

**At a counter.** A PASS page opens in a tab of its own, and the village waits in the first. When visitors come it is to open in the framed window, wherever the site's policy allows framing. “Meet here” is to open the bound room if the viewer may join. A little counter bell is to offer the room or the real support/contact page. Ringing it also raises a small flag on the staff side of the pane, which tells anyone working there that a visitor is at the counter. The flag carries no name, and the bell cannot promise that a clerk is coming.

**Under the arcade.** Two people can stand at the bench and hear each other if they choose to listen and speak. Anyone in the exterior space may receive their voices, and the sound panel says so. The street meeting door leads to a separate chat room with its own call. Room sign states are Available, In session, Unavailable and Private, using the call's state only for people allowed to read it. Bind a division building's bracket to that division’s chat room, with explicit membership. A six-seat ring suggests an ordinary meeting, a twelve-seat hall a larger one. Neither number caps the call: the roster has everyone.

**In a meeting.** Everyone's face shows: a camera picture beside each figure, or on a little desk plaque for someone who joined from the ordinary call screen. All are on one roster. An empty chair means a place to sit. It makes no claim about other chat-room members. Staff use registered names. An external user chooses “Visitor” or their registered real name for everyone. Bodies, colors and hats are cosmetic. Use text plus a small badge for away, do not disturb, in a call and speaking. The microphone and listening start independently, both off. Each enclosure has its own audio. Rooms and venues share one set of [meeting furniture](design-world-venues.md#meeting-furniture). [People and sound](design-technical.md#14-audio-and-meetings)

**Working together.** Four small acts need no meeting. *Point* drops a marker on an object that others in the same zone see for a few seconds. *Walk with them* takes your figure where a colleague goes, and offers the door or the station they stand at, if it is open to you. *Knock*, at a door that is shut to you, is heard by who is in the room. A few emotes (wave, nod, shrug) say the rest. None of them carries business data. To come: the screen a colleague opens is offered to who walks with them, which needs a sign that somebody has an app open, and an answer to a knock. A person who does not want to be seen at their place, or at all, is not shown ([the promise](concept.md#7-people-sound-and-meetings)).

**On the square and on the ridge.** The Commons clock has a large readable face and a row of seven ceramic day tiles. Personal events are to appear only on the viewer's near label or inside the clock house. The square notice board is for explicitly shared dashboard panels or visible Commons items, each with its title, source and time. On the ridge a narrow terrace is to hold the town's few global readings, each drawn only for a viewer entitled to it: the banner of the active organization, a period hourglass, and a beacon basket for administrators ([street readings](#on-the-street)). The dome is the sky and the far limit and carries no system-health information. An event with a presentation is held in the [cliff theatre](design-world-venues.md#the-four-venues), whose audience chose to be there.

**On a bench or in the terminal.** The text directory has the same houses, names, door looks and numbers as the town, by district, and each room has a page in words with the same stations and sentences. Over the town the names are links and buttons of the page, nearest first, and every move of the camera has a button, so Tab, Enter and Esc cover the entire journey.

**Guided walks.** A walk is a short way with numbered stops, drawn as a ribbon on the ground and as a list in the directory, as the [paths of the business](#1-town-plan) are ([how one is written](../docs/Village.md#a-guided-walk)). Each stop has one sentence, a focused object and an optional “try it” that opens the real screen. The [four paper walks](design-world-interiors.md#four-paper-walks) are there, and one along each path of the business, with its stops and their sentences. A walk is data in a mod, so a company can write its own for a new hire. On any focus label, “What is this?” opens the Knowledge article for that station where one exists, or the local specialist.

### The HUD and the minimap

What belongs to the person rather than to a place sits in a heads-up display over the world. It lies under the shell header and never replaces it.

```text
┌ shell header: palette · tray · Assist · account ───────────────────────────┐
│ Millrace › Marketside › Counting house · Accounting        ┌─────────────┐ │
│                                                            │ small map N │ │
│            ┌────────────────┐                              │    ▲ you  + │ │
│            │ Counting house │ 3                            │           − │ │
│            │ Accounting     │                              │ Square Gate │ │
│            └───────┬────────┘                              │ Map  All    │ │
│                    │                                       │      places │ │
│                  the town                                  └─────────────┘ │
│                                                                            │
│              Enter  Open Accounting · Go in     turn ⟲ ⟳  zoom − +  ⏸  ··· │
└────────────────────────────────────────────────────────────────────────────┘
```

All but Sound are there ([how they are used](../docs/Village.md#your-day-your-way-and-your-satchel)). Sound comes with the calls.

| Element | Shows and does | Source |
| --- | --- | --- |
| Place line | World › district › building, or the street; in a room, the station. Selecting a part travels there. | The layout and the current route |
| Small map | The space around the person, described below, with ways under it: Square, Gate, Map and Directory, and the switches of the [paths of the business](#1-town-plan). In a room: Street, Map and the room as text. | The current space's layout |
| View | Turn, zoom, *Still world*, and *More*: how much is shown, the keys, the settings and Leave. | — |
| Names | Both names over each house in view, with the number of what waits. | The layout, the doors and the baskets |
| Action prompt | What Enter or a tap does here: “Open Accounting”, “Open the map”. *Go in* stands beside it. | The place the person is at |
| Scope pennant | The active organization and facility, which a station's card names too. Select it to change them with the app's own selector. | The apps' scope selection |
| Waypoint | The tracked item's name, direction and distance. A matching guide line lies on the ground to its door or station. | The item selected in the work tracker |
| Work tracker | Three lines at most, overdue first, with counts. Selecting a line opens the item and tracks it. “More” opens the tray's Today, which stays the full list. | [Shell counts](../../../base/framework/service/org/moqui/ui/ShellServices.xml) (today, overdue, approvals, notifications, chat, email, calls) and mantle.work.WorkEffortServices.get#UserTodayItems |
| Satchel | Up to five record slips the person pinned, on keys 1 to 5. A station that takes that kind of record is to offer “Open here”. No task needs it. | ironstone.shared.ChatterServices.get#RecordInfo. The pinned list is a preference of ids. |
| Sound | Listening and microphone, the name of the sound space and who can hear in it, and whether the call is being recorded. | Presence and the call |

- **It is ordinary page content over the canvas.** Text stays sharp, localized, focusable and readable by a screen reader.
- **Nothing lives only in the HUD.** Each element is a short view of something the tray, the directory or the world also has.
- **It shows the viewer's own information only**, as every reading does.
- **It gets out of the way.** A person chooses everything, the small map and the prompt, or only the names. It hides while a framed window is open, except for the way back and later the sound.
- **On a phone** the small map and the view buttons fold behind a compass, and a touch stick takes the lower corner. The compass carries the waypoint's arrow, the tracker is one line and the satchel a drawer.
- **The theme pack styles it**, and mods are to fill its named slots.

**The small map**, a minimap as games have it, is drawn from the layout of the space the person is in, in the pack's colors, so it cannot drift from the world and it works for rooms, venues and newly claimed lots.

| | |
| --- | --- |
| Shows | The person and their heading. Landmarks by their signs. Each street door as open to them or shuttered. What waits at a door, as a number or a dot. The paths of the business that are on, with the numbers of their stops where there is room. The waypoint and its line. People they are told of in full, as dots. To come: meeting rooms in session that they may join. Names are for the full map only. |
| Never shows | A veiled figure, anything behind the pane for a front-office viewer, or another person's readings. |
| Use | Select a place to travel there. Zoom from about 40 m across to the whole town. North stays up, or the map turns with the camera, as the person prefers. |
| Indoors | The room plan: stations, doors, the line of the pane, and a blank back zone for someone standing in the front. |
| In a venue | The seating plan, with the stage and who is speaking. |
| As text | The names over the town, nearest first, and the directory. |

A few personal things stay in the world. The **guide line** is a line of dots from the figure to the tracked item. To come: a **messenger pigeon** lands near the figure when a notification arrives, and selecting it opens the notification. With reduced motion it is a badge on the work tracker and nothing flies. The name over a figure has a sign for away, busy and in a call; a **pose** that says so, and one for reading (a window is open), are to come. [HUD design](design-technical.md#75-the-hud-and-the-minimap)

## 5. The village NPCs

A specialist lives where someone would naturally seek advice. At the gate a brass bird reads fingerposts. A reader at the Forum desk can find a face in the shade tree beside it. At the barn a notched tally stick counts a question off against its marks. Counterfoil is a little book tethered to the public cashier's desk with green ribbon. A mossy limestone figure shares the mending porch counter with the rack of patterns. The Smithy's proof stamp strikes a mark when asked to read a change. In the survey loft an angled mirror shows a manager where a number came from.

They take their places with the street and the rooms, as quiet landmarks with a card and links. Later each answers as an Assist agent with its own curated **AGENT.md**. Select **Ask** to address one privately. The ordinary book, door or instrument next to the character still opens its screen directly. A component will be able to add a specialist the same way. See the [cast, instruction files and binding design](design-world-agents.md).

## 6. Functional decorations

| State | What the person sees | What the directory reads |
| --- | --- | --- |
| Value | Object at a level, with shape and text for its condition | A sentence with the actual value, such as “3 shipments wait to be packed”, and its scope |
| Zero | Tidy empty cradle, exposed base and small round zero seal | “No shipment waits to be packed” |
| Missing | No variable insert. The station's books can still open the underlying screen | What has to be chosen first, such as a facility, with the way there |
| Withheld | Closed cover on a known, visible fixture | “Not shown to you”. An absent place or unseen back zone contributes no entry at all |
| Stale | Last permissible level, striped dust sleeve and small clock | The last sentence, marked “last known”, with its time |
| Failed | Folded wooden trestle with a wrench shape | “Reading unavailable”. The working screen can still be opened if permitted |

Every live object is evaluated as the viewer in the current organization, site, store, facility or repository. Personal work comes first. Each browser draws its own town, so an object on the common street can carry a private reading. The quay hoist is the example: a warehouse worker sees their receiving sling on it, and anyone else one empty sling. A permission or organization change clears old readings. The sentence is made once, on the server, so the card, the room as text and what is read aloud say the same. [State contract](design-technical.md#10-functional-decorations)

**Magnitude follows what is normal here.** A pile has three steps and the near label gives the exact value. The steps are 1 to 4, 5 to 19, and 20 or more. The source's own condition is to come before them where it gives one, and then a normal range an administrator sets for that reading. A barn that always holds forty receipts should not always look full.

### Decoration kinds

Thirteen kinds cover nearly every reading the apps offer. A building sheet binds a kind to a value, and the theme pack decides what the kind looks like in that trade. All thirteen can be drawn; the first three rooms use eight of them: stack, amount, level, progress, time left, flag, slips and model.

| Kind | Reads | Looks like | First uses |
| --- | --- | --- | --- |
| Stack | A count | A capped pile in a cradle, with the exact label | Every queue |
| Amount | A sum of money, or a quantity with a unit | A ribbon or marker that is up or down, with the exact figure on the label. Never a pile: a sum is not a number of things | Overdue receivables. A bank balance |
| Level | A value against a limit | A fill line on a cask or roll, a candle burned down | Hours this week against expected. Event registrations against capacity |
| Balance | Two amounts | A scale beam | Due in against due out, on the staff side only. Quotes to compare |
| Progress | Done out of a total | Pegs in a board, an abacus row | The period-close checklist. My work this week |
| Time left | A date | An hourglass, a candle stub | The month to close. Quotes expiring. A service clock |
| Trend | Change against the period before | A weathervane arrow | Net sales. Satisfaction |
| Flag | A status | A flag or a shutter | Projects at risk. My timer running. Channel health |
| Slips | The first few rows, each opening its record | Slips on a rack | My work items. My cases. Upcoming sends |
| Pegs | People or equipment | Coat pegs, a tool shadow board | Who is clocked in. What is out of service |
| Tray | Unread items | Letters in a tray | Email, chat, voicemail, missed calls |
| Bell | A change | One ring | A new approval. An alert firing |
| Model | Data with a shape | A tabletop miniature | The [inline viewers](concept.md#2-serious-3d-in-the-business-apps) placed in the room: racks, a packed box, a plant floor |

The last kind joins the two halves of THREE. The barn's rack table has the facility's aisles in small, each as full as its Locations tab says.

### On the street

Every street reading is drawn for the viewer alone. Nothing on the street is the same for everyone unless someone shared it on the notice board. The baskets and the quay sling are there; the others are to come.

| Fitting | What it shows | Source |
| --- | --- | --- |
| Doorstep basket | One basket on the step of each building where something waits for this person, with one to three parcels in it and the count on the house's name. From the square, and on the maps, a person sees where they are needed. A basket may count several lists, each with its own number, and selecting one opens exactly those items. | The owning app's own count of that list, read as the viewer. [What waits at each door](design-world-buildings.md#what-waits-at-each-door) |
| Handcarts on the paths | A cart at each handoff with a stack for what stands there. On Procurement: purchase orders sent and not acknowledged, orders due at the landing, receipts waiting for their bill, bills approved and unpaid. On Improvement: work orders waiting for their materials, and finished goods not yet put away. On Distribution: orders approved and waiting to be picked, shipments packed and not yet invoiced, invoices sent and unpaid. A cart is drawn only at a stop the viewer may read in its own app. | One count per stop from the app that owns it, joined by mr-three |
| Calendar dressing | Shutters closed on the houses on the organization's holidays. Bunting across the square on an event day. | The organization's working schedule, since a facility has no holidays, and calendar events the viewer may read |
| Job board in the square | Slips for unassigned work in the viewer's own queues. Taking a slip assigns it to them through the owning screen's action. | The unassigned lists of Customer Service and Maintenance |
| Ridge terrace | The banner of the active organization. An hourglass for the period to close, for someone who may read the organization's periods. The close checks stay in the counting house, since reading them runs them all. A beacon basket with one brand per readiness check that is not ready, for administrators. | Scope selection · the organization's latest month that is over and not closed · org.moqui.admin.ReadinessServices.get#Readiness |

### Common fittings

These come with the other rooms and the meetings, except for the blank slips, which are there.

| Fitting | Binding and destination |
| --- | --- |
| Personal approvals bell on the clock-house desk | The shell’s viewer-level approvals count lifts the clapper. A single tap on selection opens the approvals section of Commons/Notifications. Keep an app-specific approvals bell scoped to its own topics. [Shell counts](../../../base/framework/service/org/moqui/ui/ShellServices.xml) · [Approvals list](../../mr-boss/screen/Commons/Notifications.xml) |
| Room sign beside each meeting door | Bind the room to its chat room and read org.moqui.call.CallServices.get#RoomCalls as an eligible member. Show state and participant count only if returned for this viewer. A change of the state is pushed to the room’s members. [Meeting bindings](design-technical.md#14-audio-and-meetings) |
| Blank slip on a station | One slip for each quick-create entry the app's root offers this viewer. Selecting it opens the real create screen. [Quick create](../../../base/framework/service/org/moqui/ui/ShellServices.xml) |
| Counter flag behind the pane | Raised for a minute when the public bell is rung, for anyone in the back office. Presence only. |

### Acts with a real effect

An act in the world may travel, open a screen, start a draft, or change the person's own reversible state. Anything that posts, pays, approves, receives or ships is finished in the real form. An act runs as a change in the app that owns it, so someone who may only view the app is refused. The first acts; [which of them are there](../docs/Village.md#what-you-can-do-from-here) the guide says:

| Act | Effect |
| --- | --- |
| Ring the approvals bell | Opens the approvals list |
| Take a slip from the job board | Assigns that item to the person, with Undo on the slip |
| Hang a coat on the pegs | Offers the clock action the person's own time clock offers, after a confirmation |
| Turn the trestle sandglass | Starts or stops the person's own work timer |
| Pin a slip to the satchel | Keeps a record at hand |
| Set a crate on the cart | Opens a new receipt as a draft in the real screen |

**A state comes with every value.** A null alone cannot distinguish an unseen metric, incomplete setup and a failed read, and several Home services answer all three with one. So each reading carries its state, its scope and the time it was counted. Where the reason is not known it says “Reading unavailable” and offers the source screen. Never manufacture a zero, or give a partial result as the whole.

**Counts belong to the apps.** What waits at a door or a station is counted by the owning app's own service, as the viewer and under that app's rules and row filters, and selecting it opens the list with those rows. Where an app has no such count, one is added to that app. mr-three joins only what spans apps, such as the handcarts. The town does not borrow the similar answers of Insights, so the street works the same for someone without that app. [World-state services](design-technical.md#101-world-state-services) · [How a reading is added](../docs/Village.md#what-waits-at-a-door)

## 7. Handoff

Built are the street, the map, the directory, the first HUD, the baskets, and the three furnished [interiors](design-world-interiors.md). P6 takes the generated rooms, the other kinds, the street readings, the acts, the guided walks and the rest of the HUD. P7 supplies people, veiled figures and the acts of working together. P8 supplies meetings and the first [venue](design-world-venues.md), P9 distance sound and the other three. Visitors and PASS pages in the framed window follow in P10, the conversations of the specialists in P11 and other components' mods in P12 ([plan](impl-initial.md#3-scope-and-order)). Speed on a phone, touch, and a screen reader that speaks are *unverified*.
