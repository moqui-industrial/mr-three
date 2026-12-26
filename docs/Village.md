# The village

Millrace is a second way to the apps a user already has: a town in which each house is an app. Its pages show the same houses
with the same names, the same doors and the same numbers of what waits.

| Page | What it is |
| --- | --- |
| `/qapps/village/Map` | The town from above. It needs no 3D |
| `/qapps/village/Town` | The town in 3D, walked with a small figure |
| `/qapps/village/Town?room=<house>` | The room behind a door, in 3D: `barn`, `counting` or `proofyard` |
| `/qapps/village/Directory` | All places as a list. A terminal, plain HTML and paper show it in place of the map and the town |
| `/qapps/village/Room?house=<house>` | A room as text, with the same sentences. A terminal and paper show it too |

`/qapps/village` opens the map, or the town for a user who was there last. The village is for administrators and for the
staff in the group `THREE_WORLD_USERS`
([who may enter](security/Attack-Surface-Apps-THREE.md#who-may-enter)). No task needs it: whatever a house opens is an
ordinary screen of its app, with that app's rules.

## Using the town

Choose a name, and its app opens at once; the figure goes to the house meanwhile. To walk instead, click the ground or a
house, or use the arrow keys. A long way is cut short, unless *Walk all the way* is chosen in the settings.

| Key | Does |
| --- | --- |
| Enter | What the prompt at the bottom says: open the app, look at a thing, open the map |
| Arrow keys, W A S D | Walk; with Shift, run |
| Q, E | Turn the view |
| +, - | Nearer, further |
| G | Go into the house you are at, and out again |
| M | The map |
| Tab | The names near you, the nearest first. The view turns to each |
| Esc | Close what is open over the town, the last first |
| ? | The list of the keys |

With the pointer a drag turns the view and the wheel zooms; on a touch screen there is a stick to walk with, a pinch
zooms, and the compass at the top opens the small map and the rest.

- **The line at the top** says where you are: the town, the district, and the house or street. Each part leads there.
- **The small map** shows the doors, what waits and the landmarks. Click a place on it to go there, or pick one with the
  arrow keys and press Enter.
- **All places** has every house, also those far from you, whose names are not over the town.
- **An open app** lies over the town. The button beside it, or under it on a phone, leads back to the house.
- **More** (…) chooses how much lies over the town, and has the keys, the settings and the way out.

Names stand over the houses you can see. Where there is no room for all, those of open houses come first; one without room is
a dot, or the number of what waits.

A house with closed shutters is an app that is installed and not open to you. A garden is a lot with no house on it.

### Going into a house

The Receiving barn (Warehouse), the Counting house (Accounting) and the Proof yard (Projects) have a room. *Go in* is beside
*Open* in the prompt, and is the small door on the house's name, here and on the map. The door at the front of the room leads
out, and so do Back, G and *Street* under the small map: you are then before that house. The address is the room's, so a page
that is loaded again is in the same place.

The pieces of furniture are **stations**. The number on a name is how many wait: the first of the station's counts that is not
zero. A name stands over its own station, so where many are close together a station has only its dot or its number, and the
name comes as you point at it or come to it by the Tab key.

- **Its card.** Click a station or its name, or walk to it and press Enter. The card says in sentences what waits there. A
  sentence opens the list with just what was counted; where the page shows more than that, it has a link of its own under the
  sentence. Below are the station's *Books*, which are sections of the app, and its *Blank slips*, the forms for something new. The
  Index cabinet has all sections.
- **With a mouse** a book or a mark on a station can be picked itself. What it is stands beside the pointer.
- **And back.** A list or a book lies over the room. Closing it leads back to the card, to the link you used; closing the card,
  with Esc or a click beside it, leads back to the station. On a phone the card comes from below and leaves you in view.
- **Doors inside** lead from the front to the staff's side and to the Period Close bay. The checks of the bay take long, so they
  are read only as you go in, and as you come back from a page to it. Its card names those that are not clear.
- **A counter** at the front has a link to the public site, which opens in a tab of its own. Without such a site it is closed.

Someone without the app can go into the front of the Counting house and of the Proof yard. What is behind the glass is plain
shapes to them, and its door says that it is not open. The barn is the staff's alone.

What a room says is read as you come in, then about once a minute, and at once when you come back from a page; never while a
page lies over it or the window is not seen. What takes long to work out is asked for less often: the sums and the ledger's
counts in the Counting house are five minutes old at most, how full the racks are and what a manager looks after in Projects
ten. Coming back, nothing is older than ten seconds. An answer that fails leaves what was known, with its time. Where a facility
or an organization has to be chosen in the app first, the room says so, with the way there.

### Settings

`/qapps/village/Settings` keeps these for the user, on every device:

| Setting | Preference | Values |
| --- | --- | --- |
| Name a house by | `THREE_NAMES` | `both`, `trade`, `app` |
| A door leads | `THREE_DOOR` | `app`, or `room`: *Go in* comes first where there is a room, and the app second |
| Shown over the town | `THREE_HUD` | `full`, `minimal`, `off` (the names and *More* stay) |
| Still world | `THREE_STILL` | `Y`: nothing moves by itself, and the figure is at once where it is sent |
| Walk all the way | `THREE_WALK` | `Y`: a long way is not cut short |
| Small map turns with the view | `THREE_MAP_ROTATE` | `Y` |
| Start in the village | `SHELL_START_APP` | `village` |

`THREE_VIEW` (`map` or `town`) is the page the user opened last. A system set to reduce motion has the still world, whatever
is chosen. *Detail on this device* is kept in the browser and not for the user: `high`, `medium` or `low`, measured when the
town first opens.

Where the browser has no WebGL 2, or the drawing is lost and does not come back, the map opens with a sentence that says so.

## Extending it

### A house for an app

The town's plan is `mod/millrace/world/exterior.json`. A house there names its `app` (the screen's name under `/apps`), its
`title`, `district`, place, size and `emblem`. Nothing else has to know of it: the map, the town, the directory, the small
map and the search read the plan, and `script/Doors.js` works out from the user's own menu whether its door is open. After a
change run `node build/plan.mjs` and the spec `VillageLayout`.

### What waits at a door

An app says what waits by a source of the hook `world-source`, in a `screen-extend` of its own screen, named
`<app>.door.<what>`. It answers a count with the list it opens, and runs with the app's own grant and filters. The ones in use
are in `screen-extend/mr-boss/`, made by `service/ironstone/three/DoorSources.js`;
[the rules](security/Attack-Surface-Apps-THREE.md#what-the-village-reads) say what one may answer. The number is then on the
map, over the town, on the small map and in the directory. The acceptance spec `BasketLists` compares each with its list.

### A room behind a door

A room is `mod/millrace/world/<house>.json`, by the id of its house in the plan. Its format is at the top of
`js/pure/room.mjs`: zones, partitions, doors, stations, what else stands there, decorations, lights and where one arrives. A
house with such a file has *Go in*. Two specs check every layout there is: `Rooms` (`test/client/`), that each station can be walked to, that
nothing stands in another thing's place, and that what is to be drawn can be; and `RoomLayouts` (`test/`), that the sections, readings and
pages it names are there.

| To add | Do |
| --- | --- |
| A station | An entry of `stations` in the layout. `screens` are sections of the app by their screen's name; the server gives their titles, and only those the user's own menu has. `create` lets it have the matching entries of the shell's quick create. A station none of whose sections a user has is plain furniture to them |
| A piece of furniture | A function by the name of `build` in `js/pure/fittings-<trade>.mjs`, from the parts of `js/pure/fitting.mjs` |
| What a station says | A reading in a source `<app>.room.<what>` of `service/ironstone/three/RoomSources.js`, named in the app's file in `screen-extend/mr-boss/`; its sentence for none, one and many in `script/Room.js`; and a decoration of the layout with its key as `reading`, at a station that holds the page it is read for: who has no section of a station does not find it. The acceptance spec `RoomLists` compares each number with its list |
| A look for a reading | A look of its kind in `js/pure/looks.mjs` (`js/pure/looks-stack.mjs` for a `stack`), named by `look` in the layout. It draws the kind and the state and no number |
| A counter | An entry of `counters` in the layout, and in `script/Room.js` its page in `SITE_PAGES` and the text of its station's card, by the station's id, in `COUNTERS`. The site is the setting `three@pass-site` |
| A character | An entry of `characters` in the layout; its figure in `CAST` of `js/pure/cast.mjs`, by the entry's `build`; and in `script/Room.js` the text of its card and the sections it knows, by its id, in `CHARACTERS` |

A reading is one of eight kinds and is in one of six states: `ok`, `zero`, `missing`, `withheld`, `stale` or `failed`. Its
sentence is made once, on the server, and is the same on the card, in the live region and in the room as text. A `missing` one is
not drawn. The number on a station's name is the first of its counts that is not zero, in the order of its decorations: the readings of
a station overlap, so they are not added up.

What a user may not see is not sent to the browser
([what a room says](security/Attack-Surface-Apps-THREE.md#what-a-room-says)), so nothing here has to hide anything.

### A thing with a card

An object of the plan is drawn, named and answers by its `kind`, which stands in four places:

| Place | Gives |
| --- | --- |
| `OBJECTS` in `js/pure/scenery.mjs` | What is drawn (the ceiba is `greatTree` there) |
| `TALL` in `js/town-stage.mjs` | Its height, and with it what a click finds |
| `THINGS` in `js/village.mjs` | What Enter and a click do there, and the words of the prompt |
| `THINGS` in `js/pure/places.mjs` | Its name over the town, and the text of its card |

The links of a card are in `card` of `screen/village/Town.qvue`.

### The page over the town

The town is drawn on one canvas behind the shell, and stays while screens open and close over it. The page is ordinary HTML
over it. All paths below are under `screen/threestatic/`.

| File | What it does |
| --- | --- |
| `js/three-boot.js` | `moqui.three`: starts the town when its page opens, and keeps the level of detail |
| `js/village.mjs` | `moqui.three.village`: the state, the ways (`goTo`, `visit`, `act`, `look`, `turn`, `zoom`) and what it tells (`on`) |
| `js/pure/blocks.mjs`, `js/lone-trees.mjs` | What can stand between the view and the person, and how one tree of many fades there |
| `js/reader.mjs` | When an answer is asked for again: by its seconds, after a change of the shell's counts, and only while it is seen |
| `js/town-data.mjs`, `js/room-data.mjs` | What is asked: the plan and what waits, for the map and the town; a room and what it reads |
| `js/inside.mjs` | The village while the user is in a room: doors, stations, where they are and what the prompt says |
| `js/room-stage.mjs`, `js/pure/room.mjs` | How a room looks, and where one can walk in it |
| `js/pure/station.mjs` | The card, the names, the place line and what is said of a station, worked out of the server's answer |
| `js/labels.mjs`, `js/pure/places.mjs` | Where the names go, which are left out, how far and which way a place is |
| `js/pure/minimap.mjs` | The small map: the drawing of `js/pure/plan.mjs`, painted once, with the marks over it |
| `js/basket.mjs` | The number of what waits, and its menu |
| `js/hud.mjs` | The way back from an open app, and the stick |
| `css/three-world.css` | The styles; the colors are those of the map, `css/three-map.css` |

- An element that takes the pointer needs `data-three-controls`; without it a click goes through to the town.
- An element that names should not lie under needs `data-three-cover`.
- An element that uses the arrow keys itself needs `data-three-keys`.
- Enter does what the prompt says only while the focus is on nothing that takes Enter itself; the prompt shows the key only
  then. A click on a control, and walking by the keys, let go of the focus.
- The street is kept while the user is in a room: it is not drawn, moved or read for, and is there at once on the way out. A room is
  given back as they leave. Its files are asked for with the first visit.
- `goTo`, `look`, `act` and the state are the same inside. There, `state.space` is the id of the house, and `state.zone`,
  `state.station` and `state.portal` say where in it the user is.
- The canvas is hidden from a screen reader. Whatever the picture says has to be on the page in words too.

`/qapps/village/Town?measure=1` shows how fast the town is drawn, and puts up to 50 people on the streets, to check a
machine.
