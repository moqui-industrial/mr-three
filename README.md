# IronStone THREE

> **Read this first.** THREE is an add-on for you to customize, not a finished product. There is no company behind it,
> and no assurance that it is fit or safe for your use: whether to run it is your decision and your responsibility.
> Each part of THREE was reviewed as it was built; the security review of the whole component has not been done. More
> on that, and on security, is in [MR Moqui's README](https://github.com/moqui/mr-moqui#read-this-first). Until 0.1.0
> the data model and stored data change without migrations: use development machines and demo data only, off the
> public internet.

IronStone THREE (*Three-d Hosted-Roleplay Enterprise Ensuite*) is a three.js add-on for
[MR Moqui](https://github.com/moqui/mr-moqui), the Moqui framework in Rust. It brings 3D into business screens where
shape and size matter, and gives the same applications a second front door in a market town called **Millrace**.

![Millrace from the south gate, as it is built: the clock tower on the left, the proof yard at the head of the square with the arch into the works beside it, the market hall with its striped awning and the print yard on the right, and over the roofs the coin of the counting house and the rim of the millwheel. In front are the Forum steps, a fingerpost and the map table.](plan/millrace-arrival.jpg)

## A walk through Millrace

Meet under the clock. From the square, you can follow a supplier’s delivery down to the receiving barn, then
cross to the counting house to settle the bill. The timber hoist over the water is a landmark anyone can see.
Inside the barn, its twin tells a warehouse worker how many receipts are waiting. Select the sling and the
real Warehouse screen opens. A customer who visits reads at the front counter of the counting house how many of their own invoices
are open. The staff ledger stays behind the privacy glass.

Some of the furniture talks. **Touchmark**, the proof stamp at the Smithy, is an Assist specialist you can ask
about a change under review. It can tell you whether a check failed or whether one has yet to report. Seven of
them stand in the town, and each only reads.
Walking is optional. The directory takes you straight to the same desks, screens and specialists.

![Town plan of Millrace, north up: 23 numbered buildings around a square, the river to the east, the works round a walled yard behind the square to the north, and three paths of the business with numbered stops: procurement, improvement and distribution, joined into one full walk.](plan/millrace-plan.svg)

*All three paths share the road between the receiving barn and the counting house.* [Explore the world atlas](plan/design-world.md)

## 3D at the workbench

In ordinary BOSS screens, the same foundation draws previews you can turn in your hand.
A packer looks inside a proposed shipping box before taping it shut. Someone setting up a product sees
its dimensions beside a familiar object. Every picture has the same facts beside it as text.

## Looks, mods and venues

Any component can add to the town by a [mod](docs/Mods.md), a directory of files: a house for its app with a room behind the door, what waits
there, a guided walk, somebody to ask, a script, or a look of the whole town. Each person chooses their look, and
two with different ones walk in the same town. Marble ERP has a coach house that way, and mr-moqui's `example` component one
to copy. Beyond the town are [venues](plan/design-world-venues.md), rooms for a meeting with a big screen for what is shared.

To *moq* is to make by customizing or extending, and a mod is how the town is moqed. The business screens around it are
changed as any other app's: [Moq your apps](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Customizing.md).

## State

Built, and there for whoever has the rights:

| What | Where | For whom |
| --- | --- | --- |
| [Viewers](docs/Viewers.md) of box types, racks, packing and a product's size | In Warehouse and in Product 360, Dimensions & units | Who may read the screen they are on |
| The village as a map and as a directory, the same in the browser, the terminal and on paper | `/qapps/village` | Administrators, and staff in the group `THREE_WORLD_USERS` |
| The town in 3D, with a room behind the door of each house, guided walks, and the others who are there: to see, and where the server has voices to talk to | *Walk* on the map, `/qapps/village/Town` | The same |
| [Seven specialists](docs/Village.md#who-can-be-asked) who answer from the pages of their app | *Ask* on their card, in the room as text and in the directory | The same, with Assist and that app |
| [Meetings in 3D](docs/Village.md#meetings): the call of a chat room with a room around it | `/qapps/venue`, and behind doors of the town | Staff who may join the call, with or without the village |

Off as shipped, until somebody turns it on:

| What | How |
| --- | --- |
| [Visitors](docs/Village.md#visitors), customers and suppliers in the village | Their account goes into the group `THREE_WORLD_VISITORS` |
| The counters in the rooms, which open pages of a public site of [IronStone PASS](https://github.com/moqui/mr-pass) | `three@pass-site` names the site; `three@pass-window` shows some of the pages in the village |
| [Grok answers a visitor](docs/Village.md#a-visitor-asks-grok) from the published help articles | `llm-facade/outside-answers@enabled`, and a model |
| [Mods](docs/Village.md#mods-on-the-server), also those that are installed | *Settings › Mods* of the village |

Not there: editing in 3D, 3D on the public pages of PASS, a second look with the product, and glasses (WebXR). Nobody has tried THREE on a real phone, in Safari or
Firefox, or with a screen reader that speaks.

THREE depends on [IronStone BOSS](https://github.com/moqui/mr-boss), whose apps it decorates. Its texts are in English, and in Spanish and
simplified Chinese with [mr-l10n](https://github.com/moqui/mr-l10n).

## Documents

- [The village](docs/Village.md): how to use it, let people in, set it up, and add to it.
- [Mods](docs/Mods.md) and [viewers](docs/Viewers.md): for who writes a component.
- [Attack surface](docs/security/Attack-Surface-Apps-THREE.md): what the component serves and to whom.
- [Concept](plan/concept.md), [world atlas](plan/design-world.md) and [technical design](plan/design-technical.md): what THREE is for, the town, and how it is made.
  The demo data loads `plan/` as the Knowledge space *Plans: mr-three*.
- The plans it was built by, with what was found on the way: [the first](plan/impl-initial.md), [rooms, people and venues](plan/impl-rooms-people-venues.md),
  [the cast, mods and visitors](plan/impl-cast-mods-visitors.md) and [the visitors' specialist](plan/impl-visitors-specialist.md).
- [Kits](build/kits/README.md): how the CC0 art becomes the committed `.glb` files.
- `hemp/`: why THREE exists, its stories, requirements and outlines, for Dev AIDE.

## Get it

In an [mr-moqui](https://github.com/moqui/mr-moqui#quick-start) checkout:

```sh
./moq component-get mr-three   # With mr-boss and mr-mantle, which it depends on
./moq component-get mr-pass    # Optional: the pages behind the counters of the town
./moq build
./moq load                     # The setup and demo data, into the development database
./moq run
```

Then open `https://localhost:8443/qapps/village` as `john.doe`, one of the demo data's users, and choose *Walk*. The counters open once a public site is
published and named ([setting it up](docs/Village.md#setting-it-up)).

A new database has THREE's setup data from its first start. For one that was made before THREE was there, stop the server and run
`moqui load components=mr-three` once. After an upgrade, load only the seed: `moqui load components=mr-three types=seed`.

A load puts what it names back as shipped, and leaves the rest as it is, such as the messages and members of the rooms, a specialist that you
disabled and the job when you paused it:

- Seed: the village's permissions and grants, the texts and tool rules of the specialists, the times of the job that keeps the two general
  rooms, and how often a visitor may press *Ask*.
- The whole command, besides: the names, topics and doors of the two general rooms, the page a visitor starts in, what *Admin › Access* says of the
  two groups, and the filters of the village's grants.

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
| `VillageVisit`, `TownWalks`, `RoomWalks` | Walks on the map, in the town and in the rooms, by pointer and by keys. They stand on the people and the public site of `WalkPeople` |
| `NewHire` | Someone new with ordinary rights follows the guided walk Distribution by the keyboard alone and opens each list it counts; one who may only look is refused a case |
| `TownPeople` | The others in the town, with made-up people: listed and met by the keyboard, walked with, and a place pointed at |
| `CastAsk` | *Ask* from the directory and from the card in the room comes to the same specialist, with no model |
| `ModsVisit` | The mods of `example` and Marble are turned on, visited by two people and turned off again |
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
| `TownLooks` | Another look, of plain boxes, put on and taken off in the town and in a room |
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
