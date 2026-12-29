# Mods and looks

A mod is a part of any component that adds to the town: a house for its app with a room behind the door, what waits there, a guided walk, somebody to
ask, a part of the page, a word that people send each other, or a look of the whole town. It is a directory of files, `mod/<mod id>/`, and most of them
need no code. This page is for who writes one. The town itself is in [Village.md](Village.md).

The example is `runtime/components/dev/example/mod/example-yard` of mr-moqui, one small file of each kind with comments: copy it. A mod without any code is
Marble's coach house, `mod/coach-house` of mr-marble.

## Turning one on

A mod does nothing until an administrator of the village turns it on, for everybody, at `/qapps/village/SettingsMods`. The page says what each adds, what it
lacks, and what is wrong with one that was left out.

**A script of a mod runs in the page of each person who has it on, with all that they may do themselves.** It can read what they can read and press what
they can press; nothing here can prevent that. Turn on only what you trust as you trust the component it came with. A mod without `client`, without `modules` in a
look, and so without a script, is data alone.

A mod is made of two kinds of things:

| Ground, the same for all                                                                  | Each person's own                                                        |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| The house and its room, what stands in the slots of other rooms, who can be asked, venues | The script and what it shows, the look, the sounds, the walks, the words |

A person can turn off their part of a mod whose `optional` is `"user"`, in the settings of the village. The house stays: they would walk through what the others see.

**An app that is hidden stays hidden.** With `three@locked-doors` on `hide`, somebody who may not open the app of a mod gets exactly the town that they would get
if the mod were not installed: the bare lot, without a name, a number, an entry in a list or a word. The files under `static` are public all the same,
as those of every component, so write nothing in them that nobody may know.

## The directory

```text
mod/example-yard/
    mod.json                      what it is
    world/exampleyard.json        the room of its house, by the house's id
    rooms/exampleyard.js          what the room says, by the app's name in small letters
    walks/example-yard.json       guided walks
    cast/folding-rule/            somebody to ask: AGENT.md and station.json
    theme/blueprint/theme.json    a look
    patch/<house>.json            what it puts into the slots of another room
    venues/<id>/                  a place to meet in
    build/exampleyard.json        what the room is made from; only the tool reads it
```

`mod.json`, of which only the first four are needed:

| Field              | Says                                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mod`              | Its id, the name of the directory: small letters, digits and `-`, 2 to 40 of them                                                                                     |
| `title`            | Its name, for people                                                                                                                                                  |
| `api`              | `1`. It may change until 0.1.0                                                                                                                                        |
| `world`            | The world it is for, `millrace`                                                                                                                                       |
| `app`              | The app of the mod, by the screen's name under `/apps`. Without it the mod is for everybody in the village                                                            |
| `requires`         | `{"components": [...], "mods": [...]}`: without one of them it is off. A mod that needs one with an app is there only for who may know of that app, and has no venues |
| `optional`         | `"user"`: each person may turn it off for themselves                                                                                                                  |
| `static`, `client` | Where the component mounts its files for the browser, and up to four modules (`.mjs`) below it                                                                        |
| `houses`           | One: `{id, title, meeting, district, emblem, build}`, below                                                                                                           |
| `sources`          | The sources that its script may read, `<app>.hud.<what>`                                                                                                              |
| `acts`             | `{"<app>.act.<what>": {title, takes, needs}}`: what can be done at its house, [as an app's own](Village.md#what-can-be-done-from-here)                                |
| `words`            | `{"cheer": {"spaces": ["exampleyard"], "text": true, "seconds": 5}}`: what its scripts send each other, below                                                         |
| `state`            | `{"space": "app"}`: its script may keep something in its own house for all who have the app                                                                           |

A field that is not in this list is refused, as it is a misspelled one as a rule.

## A house

The house gets a lot when the mod is turned on, one in its `district` where there is one, and keeps it. The town has six; the mod does not choose. `title`, `meeting` (what the
room behind its meeting door is called) and `emblem` may be nobody else's. `build` has the parameters of the ordinary house: `walls`, `roof`, `eaves`, `door`,
`chimneys` and others, at the top of `js/pure/house.mjs`. `emblem` is one of `js/pure/emblems.mjs`, or one of the look.

What waits there is a **source**, an entry of `shell-providers` on the root screen of the app, with a service of the app:

```xml
<world-source name="exampleyard.door.open" service="example.YardServices.get#OpenWork" screen="exampleYard/Work"/>
```

The name is `<app>.door.<what>` for the door, `<app>.room.<what>` for the room and `<app>.hud.<what>` for the script, the app in small letters. **`screen` is the page that
guards it**: whoever may not open that page is not asked for. The framework refuses a source without one. The service runs as the app, with its filters, and answers

```js
{refreshSeconds: 60, readings: [{key: "open", kind: "stack", label: "Open examples", state: "ok", value: 11, unit: "count",
    screen: "exampleYard/Work", path: "exampleYard/Work", parameters: {isOpen: "Y"},
    rows: [{title: "Oak door", path: "exampleYard/Piece", parameters: {exampleId: "100"}}]}]}
```

-   `state` is `ok`, `zero`, `missing` (it cannot be known) or `failed`. Only `ok` and `zero` have a number.
-   `screen` is what a door takes and `path` what a room takes; give both, and one service does for both.
-   **A number is that of exactly the rows on the page it leads to.** Count as the page finds. Where you cannot, give none.
-   A part of the readings that is not for the person is left out, not answered as zero: Marble's coach house asks of each queue whether it is shared with them.

None of this needs mr-three, and none of it is called where that is not installed. The app and its files are the component's own: its `MoquiConf.xml` mounts the screen of the app
below `apps.xml` and that of `static` below `webroot.xml`, and an `artifactGroups` record says who may open the app, as for every app. The example has all three.

What can be done there is a **`world-act`** beside the sources, with a service of the app, and the same name in `acts` of `mod.json`:

```xml
<world-act name="orchard.act.pick" service="orchard.TreeServices.pick#Tree" screen="orchard/Ripe"/>
```

The service checks what it is asked and answers `text`, what was done in words, and may answer `undo`, the act that takes it back (`{act, parameters}`, one of `acts` too). A script does it by `api.act`.

## A room

`world/<house>.json` is a layout as those of the town's own rooms ([A room behind a door](Village.md#a-room-behind-a-door)). Do not write it by hand. Write `build/<house>.json`, which
names the stations and the pages each has, and let the tool furnish it. Many a `.gitignore` has `build/`: write `/build/` there, or the file is not committed:

```sh
node runtime/components/addon/mr-three/build/rooms.mjs --mod <mod dir>            # writes world/<house>.json
node runtime/components/addon/mr-three/build/rooms.mjs --mod <mod dir> --check    # says whether it is as the build file has it
```

`rooms/<app>.js` answers `({sources, words, characters})`: the sources of the room with their readings, what each reading is called with its sentence for none, one and
many, and what the card of who stands there says. A `look` of a reading that the mod's script draws has its name with the mod's before it, `example-yard.planks`,
and its `size` in the build file. Without the script it is drawn as the plain one of its kind.

Each entry of `words` is a list, the name and then the sentences or functions that make them; a character is `{text, pages: [name]}`. What fails there
costs the readings of the mod alone, and the page Mods names it.

Another mod's things can stand in a room that has `slots`: the wheel mill, the repair shed, the drawing office and the post loft have one, `floor`, 3 × 2.2 m. `patch/<house>.json` is `{slot, app, stations, decorations, characters}`, in metres from the corner of the slot. It
stays inside, and its stations open pages of the mod's own app.

## A walk, and somebody to ask

`walks/<id>.json` is a [guided walk](Village.md#a-guided-walk). `cast/<id>/` is a specialist as the seven of the town ([Who can be asked](Village.md#who-can-be-asked)): `AGENT.md`, the brief, and
`station.json`, where they stand and what one may ask. The agent is a record of the component's own data, with the rules of what it may use. Have it read and
change nothing, as these do: what it is told comes from pages that others write.

## The script

A module of `client` has one default export, which gets `api`. It is called when the town opens, and all that it did by `api` is undone when it goes. What it does
past that, such as a timer, a listener on `window` or a request that goes on, is its own to end: answer a function from the default export, and it is called then.

What it throws is caught and named in the console, and the town goes on. What its start throws puts the script away at once, with all it had put in; of what runs later, the
third failure does. What a member refuses, such as a name with a space in it, it throws.

Events and words come only after the default export has ended, or what it answers has resolved, so it must not wait for one: ask for them by `on` and `net.on`, and go on there.
A start that has not ended after ten seconds is named in the console.

| Member                                                | Does                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`                                            | What the administrator set of the mod, a map                                                                                                                                                                                                                                                                                                          |
| `decor.define(name, {kind, size, draw})`              | What a reading of that kind looks like whose `look` is `<mod>.<name>`. `size` is `[wide, high, deep]` in metres; `draw(mesh, {level, value, ...})` draws it with palette colors, `level` from 0, the tidy empty place, to 3. What is late, failed or withheld the town marks itself                                                                   |
| `build.define(what, name, draw)`                      | A `fitting`, a `cast` or a `motion` that the layout of a room calls `<mod>.<name>`. In the build file a fitting then says its `shape`, `wide` and `deep`, has no readings on it, nobody stands on it, and a motion there needs its `at`. The things of the street and the emblems are the town's and the look's                                       |
| `build.mesh(draw)`                                    | What `draw(mesh)` draws, as a `cast` and a `motion` have to answer it: `() => ({still: null, moving: api.build.mesh(draw)})`                                                                                                                                                                                                                          |
| `on(event, [of], run)`                                | `world.enter`, `space.enter`, `space.leave`, `place.near`, `place.focus`, `place.select`, `reading`, `route`, `presence.join`, `presence.leave`, `call.state`, `tick`. `of` narrows it to one place or reading                                                                                                                                        |
| `source(name)`                                        | Resolves to what a source of `sources` answers, to the reading of that key where the person is, or to null                                                                                                                                                                                                                                            |
| `act(name, parameters, {title, confirm, house})`      | Does an act of `acts`, right after the person pressed something. The person is asked first, unless `confirm` is false                                                                                                                                                                                                                                 |
| `open(path, parameters)`, `travel(place)`             | Opens a page of an app, right after the person pressed something; walks to a house, a thing or a point                                                                                                                                                                                                                                                |
| `label(id, {title, at, space, run})`                  | A name at a point, among those of the houses. `at` is `[x, z]`, in metres as the layout of the room and the plan of the town have it, here and wherever a point is asked for; `space` the id of a house or `street`, and without it where the person is as it is called. `run` is what a click does                                                   |
| `hud.slot(place, component, {id, props})`             | A part of the page, a component of Vue: under the small map (`map`), above the day (`tracker`), above the satchel (`satchel`) or in _Talk_ (`talk`)                                                                                                                                                                                                   |
| `hud.marker(id, {at, space})`                         | A dot on the small map. It has no text, so put a label there too                                                                                                                                                                                                                                                                                      |
| `panel({id, title, component, props, closed})`        | A card at the bottom, one at a time; `panel(null)` closes it                                                                                                                                                                                                                                                                                          |
| `toast(text)`, `ask(agentId, state)`                  | A line to the person; Assist at the mod's specialist, where they can be asked                                                                                                                                                                                                                                                                         |
| `state`, `prefs`                                      | `get(key)` and `set(key, value)` on the server, 50 values of 4,000 characters each: `prefs` for the person; `state` in the mod's own house, for who has its app (`state` in `mod.json`), or with `{scope: "world"}` as the last argument for everybody who has the mod, which administrators of the village alone write. Never keep where somebody is |
| `net.send(word, data, {to, at})`, `net.on(word, run)` | A word of `words` to who is there, and what runs as one comes. True says that it was sent, not that somebody heard it                                                                                                                                                                                                                                 |
| `figure.emote(word, {seconds, like, bends})`          | What a figure does as its person says that word, `like` one the town has, such as `wave`, or `bends`, a list of `[bone, "x", "y" or "z", seconds => radians]`                                                                                                                                                                                         |
| `audio.define(name, parts)`, `audio.cue(name)`        | A sound, made of tones and noise, played where the person wants sounds                                                                                                                                                                                                                                                                                |
| `THREE`, `node(space)`                                | three.js, and a group in the street or in a room for what is drawn freely. A click goes through it: what is to be pressed is a label or a station                                                                                                                                                                                                     |
| `has(name)`                                           | Whether there is such a member                                                                                                                                                                                                                                                                                                                        |

`label`, `hud.slot`, `hud.marker`, `on` and the `define`s answer a function that takes back what they did.

-   **What comes by `net.on` was written by somebody else's page.** `{data, from, name, toMe, at}` has a name from the server; `data` may be anything. Compare it with what
    you know, and show it as text, never as markup. Send an id or a number and let each read the words in their own language, as the example does.
-   A word reaches others only in a place of its `spaces`, no more often than its `seconds` allow, and `data` only where the word has `"text": true` in `mod.json`. Anything else is
    dropped on the way, and nobody is told. Whoever is alone is sent to nobody.
-   `data` is 80 characters of JSON at most. Everybody in the place receives it, those without the mod too, so a mod with an app has words in its own house alone.
-   A slot has to be read at 375 px, in the dark, and by keyboard and screen reader: use the shell's own components (`q-btn` and others), which are all of that. The tracker and the
    satchel are there only while all is shown over the town, on a phone and in a room behind the button of the day; _Talk_ is there only where the server has voices.
-   Whatever the picture says has to be on the page in words too.
-   Do not import a file of the engine: a second copy would be loaded.

## A look

`theme/<id>/theme.json` is how the town looks and is called. It changes no place: a door stays where it is.

| Field                   | Says                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `theme`, `title`, `api` | Its id, the name of the directory; its name; `1`                                                                                                                                                                                                                                                                                         |
| `extends`, `fits`       | The look below it, whose settings it has too, `millrace` where none is said; and the worlds it is for. A look on top of one of a mod with an app is offered only to who may know of that app                                                                                                                                             |
| `roles`                 | `{"limewash": "#EEF3F8"}`: colors by the role of the palette, `kits/palette.json`                                                                                                                                                                                                                                                        |
| `light`                 | `{"day": {"sky": "#DCE8F5"}}`: `day` and `dark` for the town, `room/day`, `cloud/dark` and others for the rooms                                                                                                                                                                                                                          |
| `buildings`             | `{"repair": {"roof": "hip"}}`: parameters by house of the town, `*` for all; a mod's house goes under `mods`. The map draws these roofs too                                                                                                                                                                                              |
| `trades`, `cues`        | The style of the rooms by trade, and the sounds                                                                                                                                                                                                                                                                                          |
| `words`                 | `{"Repair shed": "Tool store"}`: what the town calls something. No two houses may have one name. The search finds both. A `${name}` in it stands for something only where the town's own text has the same one; with any other the look is refused. The server says them: they are not in the `theme` that a look's modules get |
| `chrome`                | The colors of what lies over the town, below                                                                                                                                                                                                                                                                                             |
| `settings`              | `{"accent": {"type": "color", "title": "Accent", "role": "doorBlue", "default": "#1F4E86"}}`: what an administrator may set; `type` is `color`, `number` (with `min` and `max`), `flag` or `choice` (with `options`). A color with a `role` colors that role; every setting reaches the builders of `modules` as `settings`, by its name |
| `mods`                  | `{"example-yard": {"words": {...}}}`: `words`, `buildings` and `trades` for what a mod brought. It is told only to who may know of that mod, so say nothing of one above                                                                                                                                                                 |
| `modules`               | `{"town": "js/town.mjs", "rooms": "js/rooms.mjs"}`: scripts that build things themselves, below                                                                                                                                                                                                                                          |

`chrome` names `--m-town-paper`, `-ink`, `-soft`, `-straw`, `-person` and `-ground`, and under `dark` the same for the dark theme. Lines and halos follow from them. Texts have to
be readable: where ink, soft or person is below a contrast of 4.5 on the paper, or straw is too dark for the dark numbers on it (`#22302C`), all colors of that theme are left out and the console says so.

A module of `modules`, a file below the `static` of the mod, has one default export. It gets what it draws with, and the look's settings as they are now, and answers builders by slot and
by what they build:

```js
export default ({meshOf, settings}) => ({
    object: {
        bollard: () => meshOf(mesh => mesh.box(0, 0, 0, 0.3, settings.height, 0.3, [settings.wood, 4]))
    }
})
```

`mesh.box(x, y, z, width, height, depth, [color, shade])` stands on `y` with its middle at `x` and `z`; the other forms are in `js/pure/mesh.mjs`. A color is a role of the palette and the
shade 0 to 7. The slots, their names and what each builder gets and answers are at the top of `js/pure/theme.mjs`, what a module gets in `helpersOf` of `js/pure/pack.mjs`: `town` may build
`building`, `front`, `object`, `caster`, `standing`, `shade`, `ground` and `emblem`, `rooms` `fitting`, `look`, `cast`, `motion`, `shell`, `piece` and `outside`, and both `plan`, `light`,
`cue`, `trade`, `hat` and `body`. What it does not build looks as in the look below. The script of a mod draws with the same `mesh`.

**What is wrong in the file leaves out the whole look**: a field, role, color, name or setting that is none, or a look below it that is not there. It is then not among those to
choose, the log names the fault, and whoever wore it has Millrace. What only the browser can judge is left out piece by piece, and the rest holds: a light, the
parameters of a house, a sound, page colors that cannot be read, a builder that fails. Ask before the town does:

```sh
node runtime/components/addon/mr-three/build/theme-check.mjs <mod dir>/theme/<id>            # the faults: rule, piece, what is wrong
node runtime/components/addon/mr-three/build/theme-check.mjs <mod dir>/theme/<id> --missing  # and what still looks as in Millrace
```

A look draws what is there and what waits. What failed, is late, is old or is nothing the town draws itself, so that it means the same in every look; and a builder that draws nothing for what waits is passed over.

The file is looked at as the server does, and what it builds is held beside Millrace, piece by piece. A look that it `extends` is laid below it where that is of the same mod; of another mod's a line says
that it was not looked at.

| Rule                    | What is refused                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `file`                  | What the server refuses of `theme.json` and `mod.json`: the look is not there at all           |
| `data`, `built`         | A color, light, parameter or sound that is none, two houses of one name; a builder that failed |
| `footprint`, `door`     | A house not as large as its place, or with its door or gate elsewhere; a body that is too broad |
| `walk`, `solid`         | Something where people walk; nothing drawn where nobody can                                    |
| `height`, `landmark`    | A house or a body higher than there may be; one that hides what people find the way by         |
| `table`, `anchor`       | Nothing under what lies on a station; a station without a place for its books or slips         |
| `triangles`, `material` | More than a view has room for; colors that are not the palette's                               |

A look's own `body`, by the id of the clothes a person chose, is `{bones, parts}`: `bones` is somebody near by, each builder drawn where it is with the arms out to the sides and moved with the bone
it is named for (`BONES` in `js/pure/figures.mjs`), and `parts` one of a crowd, drawn as `CROWD` there is, with an arm and a leg about their joint. The check refuses (`built`) a bone or a part that there is not and a
body that draws nothing; (`height`) one over 1.95 m or whose feet are not on the ground; (`footprint`) one broader than 1.9 m or with a part for far off that is not where somebody has it; and (`triangles`) more than
4,500 near by or 600 far off. What it leaves out of the two is drawn as Millrace has it.

The seal of a zero, the tag of what is late and the look of what failed cannot be changed: they say the same in every look. A module imports nothing, since a second
copy of the engine would be loaded; it gets what it needs. `test/client/BoxPack.mjs` is a small one that builds everything.

## What is refused

| Where                                                                        | What happens                                                                                                                                   |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `mod.json` is wrong, or its house, app, emblem or name is somebody's already | The mod is left out and named, on the page where it is turned on and in the log. The others and the town are there                             |
| A walk, a patch, the file of a look or a specialist is wrong                 | That file is left out and named in the log                                                                                                     |
| A source without `screen`, or one that the mod did not declare               | It is not asked                                                                                                                                |
| The script fails, or a part it shows                                         | It is caught and named in the console and the part is gone; a failure of its start, or the third one later, takes all of the mod's script away |
| A picture cannot be drawn with what the mods put in                          | It is drawn again without them                                                                                                                 |

An endless loop in a script stops the page. Nothing can prevent that.

## Testing one

`moqui check <component>`, then specs of the component's own: `test/ExampleYard.spec.js` of the example compares the reading with the page it leads to, asks as somebody without
the app, and checks that what the files name is there. `test/acceptance/client/ModsVisit.spec.js` here turns the example on, visits it with two people and turns it off again.
