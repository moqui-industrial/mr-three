# The village

Millrace is a second way to the apps a user already has: a town in which each house is an app. It has three pages, which
show the same houses with the same names, the same doors and the same numbers of what waits.

| Page | What it is |
| --- | --- |
| `/qapps/village/Map` | The town from above. It needs no 3D |
| `/qapps/village/Town` | The town in 3D, walked with a small figure |
| `/qapps/village/Directory` | All places as a list. A terminal, plain HTML and paper show it in place of the other two |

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

### Settings

`/qapps/village/Settings` keeps these for the user, on every device:

| Setting | Preference | Values |
| --- | --- | --- |
| Name a house by | `THREE_NAMES` | `both`, `trade`, `app` |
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
| `js/town-data.mjs` | The plan and what waits, read in one way for the map and the town, and only while the town is seen |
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
- The canvas is hidden from a screen reader. Whatever the picture says has to be on the page in words too.

`/qapps/village/Town?measure=1` shows how fast the town is drawn, and puts up to 50 people on the streets, to check a
machine.
