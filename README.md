# IronStone THREE

> **Being built, and not ready for production (before 0.1.0).** THREE is a design with its first
> parts built: this repository has the plans, the characters' briefs, viewers of boxes, racks, packing and product sizes
> in the business screens, the town as a map, a directory and in 3D, and meetings in 3D.
> [MR Moqui](https://github.com/moqui/mr-moqui#readme) and the IronStone suites it builds on are in early development:
> their data model changes without migrations, and a security review is under way, which has not read THREE yet. Run them
> only on development machines, with no real data or credentials, and not exposed to the internet. The full
> notice is at the top of the [mr-moqui README](https://github.com/moqui/mr-moqui#readme).

IronStone THREE (*Three-d Hosted-Roleplay Enterprise Ensuite*) is a three.js add-on for
[MR Moqui](https://github.com/moqui/mr-moqui), the Moqui framework in Rust. It brings 3D into business screens where
shape and size matter, and gives the same applications a second front door in a market town called **Millrace**.

![Millrace from the south gate, as it is built: the clock tower on the left, the proof yard at the head of the square with the arch into the works beside it, the market hall with its striped awning and the print yard on the right, and over the roofs the coin of the counting house and the rim of the millwheel. In front are the Forum steps, a fingerpost and the map table.](plan/millrace-arrival.jpg)

## A walk through Millrace

This is the town as it is designed, told as a visit.

Meet under the clock. From the square, you can follow a supplier’s delivery down to the receiving barn, then
cross to the counting house to settle the bill. The timber hoist over the water is a landmark anyone can see.
Inside the barn, its twin tells a warehouse worker how many receipts are waiting. Select the sling and the
real Warehouse screen opens. A customer at the counting house sees their own invoices at the front counter.
The staff ledger stays behind the privacy glass.

Some of the furniture talks. **Touchmark**, the proof stamp at the Smithy, is an Assist specialist you can ask
about a change under review. It can tell you whether a check failed or whether one has yet to report. Seven of
them stand in the town, and each only reads ([docs/Village.md](docs/Village.md#who-can-be-asked)).
Walking is optional. The directory takes you straight to the same desks, screens and specialists.

![Town plan of Millrace, north up: 23 numbered buildings around a square, the river to the east, the works round a walled yard behind the square to the north, and three paths of the business with numbered stops: procurement, improvement and distribution, joined into one full walk.](plan/millrace-plan.svg)

*All three paths share the road between the receiving barn and the counting house.* [Explore the world atlas](plan/design-world.md)

## 3D at the workbench

In ordinary BOSS screens, the same foundation draws previews you can turn in your hand.
A packer looks inside a proposed shipping box before taping it shut. Someone setting up a product sees
its dimensions beside a familiar object. The shop's product page in PASS comes later, and so does editing. Every
task keeps a 2D route.

## Themes, mods and other worlds

Any component can add to the town by a [mod](docs/Mods.md), a directory of files: a house for its app with a room behind the door, what waits
there, a guided walk, somebody to ask, a script, or a look of the whole town, with palette colors and no textures. Each person chooses their look, and
two with different ones walk in the same town. An administrator turns a mod on. Marble ERP has a coach house that way, and mr-moqui's `example` component one
to copy. The role briefs of the town's own seven characters are in [mod/cast](mod/cast). Beyond the town are [venues](plan/design-world-venues.md), small worlds for a meeting, with a
big screen for the app being shown.

## State

The first parts are built and the rest is design, whose documents are drafts. Four things run:

- **The viewers**, for everyone who may read the screens they are on, each with the same facts as text. `/qapps/village/Viewers`
  shows them on samples.
  - *Boxes*: Warehouse › Locations › Box types and a facility's Box types tab show the boxes at true proportion beside a person.
  - *Racks*: a facility's Locations tab says which aisle is full, finds a location, and shows stock, holds or open work on a plan
    or in 3D.
  - *Packing*: Warehouse › Shipping › Pack says whether what is left fits a box, and how to pack it, one step at a time.
  - *Product size*: Product 360 › Dimensions & units shows a product beside something everyone knows, or names the sides that
    are not recorded, with a way to add them.
- **The village on paper**, at `/qapps/village`, for administrators and the staff they add to the group
  `THREE_WORLD_USERS`: a map on which each house opens its app and shows how much waits there for the user, the directory,
  which is the same as text in the browser, the terminal and on paper, and settings for the names and for starting here.
  An app that is not open to the user is a shuttered house, or a garden where the setting `three@locked-doors` is `hide`.
  *Paths* shows how the work goes from house to house: procurement, improvement, distribution, and the full walk that chains
  them, each turned on and off by itself, here and in the town ([docs/Village.md](docs/Village.md#the-paths-of-the-business)).
- **The town in 3D**, at `/qapps/village/Town` and from *Walk* on the map: the same houses to walk among with a figure, by pointer,
  touch or keys. A house opens its app over the town; closing it leads back to the door. Some houses can be gone into, such as the
  Receiving barn and the Counting house: at each place in them a card says what waits there and leads to its list ([docs/Village.md](docs/Village.md#going-into-a-house)).
  Who walks there at the same time sees each other, where each of them chose to be seen ([docs/Village.md](docs/Village.md#others-in-the-town)),
  and can talk to who is near where the server has voices ([docs/Village.md](docs/Village.md#talking-to-who-is-near)).
- **Seven of the cast answer**, for who has Assist and the app they stand in: *Ask* on their card, in the room as text and in the directory opens Assist at
  them. They read a few screens as the person who asks, and change nothing ([docs/Village.md](docs/Village.md#who-can-be-asked)).
- **Meetings in 3D**, at `/qapps/venue` and behind doors of the town: a chat room's call with a room around it, and the same as text beside it. Whoever may join
  the call may enter, with or without the village ([docs/Village.md](docs/Village.md#meetings)).

The demo data loads `plan/` as the Knowledge space *Plans: mr-three*. THREE depends on
[IronStone BOSS](https://github.com/moqui/mr-boss), whose apps it decorates, with
[IronStone PASS](https://github.com/moqui/mr-pass) optional. What comes next, and in which order, is in the
[implementation plan](plan/impl-initial.md#3-scope-and-order).

- [Concept](plan/concept.md): what THREE is for and what it is not.
- [World atlas](plan/design-world.md): the town, its [buildings](plan/design-world-buildings.md), the
  [first three interiors and the review walk](plan/design-world-interiors.md), its
  [characters](plan/design-world-agents.md) and the [venues](plan/design-world-venues.md).
- [Technical design](plan/design-technical.md): how rendering, permissions, shared spaces, theme packs and mods fit
  together.
- [Implementation plan](plan/impl-initial.md): the phases, what the spike found, and the open decisions.
- [Rooms, people, meetings, sound and venues](plan/impl-rooms-people-venues.md): the plan of the phases P6 to P9.
- [The cast, mods and visitors](plan/impl-cast-mods-visitors.md): the plan of the phases P10 to P13.
- `hemp/`: why THREE exists, its stories, requirements and outlines, for Dev AIDE.
- [The village](docs/Village.md): its map, town and directory: the keys, the settings, and how to add a house or what waits at one.
- [Viewers](docs/Viewers.md): the viewers in use, and how a component puts one on a screen.
- [Kits](build/kits/README.md): how the CC0 art becomes the committed `.glb` files.
- [Attack surface](docs/security/Attack-Surface-Apps-THREE.md): what the component serves and to whom.

## Get it

In an [mr-moqui](https://github.com/moqui/mr-moqui#quick-start) checkout:

```sh
./moq component-get mr-three   # With mr-boss and mr-mantle, which it depends on
./moq component-get mr-pass    # Optional: the pages behind the counters of the town
```

## Tests

```bash
./moq test mr-three                      # test/: the rules on the server, such as the access gate
./moq test-client mr-three --offline     # test/client/: the engine, houses, kits and viewers, in the test browser
node --test runtime/components/addon/mr-three/build/kits/kits.test.mjs   # what the kits' pipeline refuses
```

One live question to each of the specialists, with a model and its key: `moqui test mr-three --agents --llm-profile claude-sonnet` (`test/agent/`).

The acceptance specs run when asked, one at a time with `./moq accept mr-three --spec <name>`:

| Spec | What it does |
| --- | --- |
| `BoxTypeViewer`, `WarehouseRacks`, `PackingPlan`, `ProductSizeViewer` | Walks with the viewers, on the business screens they are on |
| `VillageVisit`, `TownWalks`, `RoomWalks` | Walks on the map, in the town and in the rooms, by pointer and by keys |
| `NewHire` | Someone new with ordinary rights follows the guided walk Distribution by the keyboard alone and opens each list it counts; one who may only look is refused a case |
| `TownPeople` | The others in the town, with made-up people: listed and met by the keyboard, walked with, and a place pointed at |
| `StreetWalk` | A sign and a usual amount from their pages into the town, and a handcart from its card to its list and back |
| `SlingWalk` | A receipt entered and received in Warehouse shows in the sling of the barn; about two minutes of waiting |
| `Venue` | A meeting of three browsers with made-up cameras: walked into without a ring, its shared screen and boards on the wall and flat, out by the door, over another page, loaded again, in two tabs of one person, and from the page of the call by *Join in 3D*; `--param shots=true` takes its pictures |
| `TwoPeople` | Two people in the town, each in a browser: asked first, then seen; a mark behind the glass whatever a script asks for; a right that ends; two tabs of one; and nothing of it in the database or the log |
| `Visitor` | Two customers from outside and one of staff, each in a browser: the village as they start in it, by what name they are read, what waits for them at a counter and the page it opens, and that nothing they are sent tells of who is behind the glass. The page in the village itself is walked with `moqui_conf__three__pass_window=true` in the environment |
| `VisitorHelpLive` | Three questions of a visitor to Grok, answered by a real model; the answers are printed for a person to read. Skipped where no model is bound to `outside-answer` (how to name one is at the top of the file) |
| `VisitorAccess` | Every page, transition and service of the village asked by a visitor, a customer without the group, a project's client and a child, against one table |
| `TwoVoices` | Two people who talk there, with made-up microphones over the server's media: what each hears by distance, behind a door, after a block, a lost line or a call, and with a changed page; and nothing of it in the database or the log; two and a half minutes |
| `FramedCall` | The apps over the town, a room and the street with a call open |
| `CounterPages` | The pages of the public site behind the counters of the rooms, for a visitor and for a customer |
| `BasketLists`, `RoomLists`, `StreetLists` | What each house, each station of a room and each thing in the street says, against the page it opens |
| `ViewerPages` | The business screens with a viewer and the example screen as the server writes them, for the browser and the terminal |
| `TownBuilt`, `BoxPictures` | The whole town as it is built, each thing of it sound, within what a view may cost and with a way to every door; and a box to the pixel, on paper too. Both without a server |
| `TownPictures`, `RoomPictures`, `VenuePictures`, `PagePictures` | Pictures of the town, of the rooms, of the rooms to meet in, and of the village's pages and the viewers, by day and in the evening or the dark theme, to look at after a change to how they are drawn |
| `LongTexts` | Every text of mr-three made longer, in German, for the pictures |

Fifty people in the town at once, against a server of your own on its [load test conf](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Load-Runner.md), a minute at a time:
`MOQUI_TEST_ADMIN_PASSWORD=<password> ./moq test-load mr-three --script TownCrowd -p <port>`
(`test/load/`). Its first lines say what it makes, removes and leaves, and how late the others are seen is in the rows `seen ... ms late`.

`node build/texts.mjs` lists every text that a translation has to have (`moqui.basic.LocalizedMessage.original`), `--new <file>` those that are not in a list made before, and `--left` what no translation can reach, which is to be nothing.

Parameters are those of `moqui test-client`, which `./moq accept` does not take:
`target/debug/moqui test-client mr-three --acceptance --serve --spec PagePictures --param gray=true --out target/page-pictures`.

- `--param gray=true` takes any of the pictures without color: what differs by color alone looks alike in them.
- `--param paper=true` has `PagePictures` print each page that has a print of its own to a PDF, and `--param paper=browser` every page as
  the browser prints it.
- `--param locale=de` shows its pages in German, with texts as long as a translation's where the server has the database of
  `LongTexts`, whose first lines say how to start it.
- `--param people=50` puts made-up people into `TownPictures` and `RoomPictures`, and `--param gathered=true` all of them into view.
- `RoomPictures`, `TownBuilt` and `BoxPictures` need no server: `target/debug/moqui test-client mr-three --acceptance --offline --spec RoomPictures`.

The third command of the block above is run by hand, with the pipeline. After a change to its sources or pieces, `node kits.mjs --check` in
[build/kits](build/kits/README.md) tells whether the committed kits are what the sources give. After a change to the town's layout
or to a path of the business (`mod/millrace/world/exterior.json`), `node build/plan.mjs` draws the atlas's plan again and says how long
each path is; `VillageLayout` fails until it has. After a change to what a room holds (`build/rooms/<house>.json`) or
a venue with rows of seats (`build/venues/<venue>.json`), or to what makes them, `node build/rooms.mjs` makes the layouts again; `Rooms` fails until it has.
`node build/look-digest.mjs --check` names each piece of the town and the rooms that is drawn otherwise than `build/look-digest.txt` says: after a
change that is to change no look it says nothing else, and after one that is, the file is written again without `--check`.

## License and Contributing

[CC0 1.0 Universal with a Grant of Patent License](LICENSE.md). To contribute code, sign
[AUTHORS.md](AUTHORS.md) in a commit from the account that submits the pull request; its Contributing
section has the details.
