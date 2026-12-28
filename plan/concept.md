# IronStone THREE — Concept

IronStone THREE brings 3D to the IronStone business applications in two ways. In their screens it draws what has a size
or a place. Beside them stands Millrace, a small medieval village in which every application is a house. This page says
what both are for and how they should feel; the [README](../README.md#state) says what runs today.

Sections: [1 purpose](#1-purpose) · [2 serious 3D](#2-serious-3d-in-the-business-apps) ·
[3 the village](#3-the-village-what-it-is-and-is-not) · [4 principles](#4-design-principles) ·
[5 the world](#5-the-world) · [6 screens](#6-screens-in-the-world) · [7 people](#7-people-sound-and-meetings) ·
[8 references](#8-reference-games) · [9 not goals](#9-not-goals) · [10 themes, mods and worlds](#10-themes-mods-and-worlds) ·
[11 documents and order](#11-documents-and-order) · [12 open](#12-open)

---

## 1. Purpose

**IronStone THREE (Three-d Hosted-Roleplay Enterprise Ensuite)** brings 3D to MR Moqui with three.js. It sits beside
IronStone BOSS, PASS and HOME as the `mr-three` component: an add-on that depends on the apps it decorates and injects
itself into them, so they gain 3D without depending on it. The libraries, the art and anything else bulky live in
mr-three; the framework gains only the small, mostly reusable pieces THREE needs from it.

It has two sides:

1. **Serious 3D for business applications**, inline in the screens where the third dimension says something a table
   cannot.
2. **The village.** An alternative, game-like way to use the whole system: each application is a building, the state of
   the business is visible in the things lying around, and people can meet and talk as they walk. It is an experiment
   in making business systems less intimidating.

The first is the reason to have it in a business installation. The second is the reason it is fun to build, and where
the idea is new.

## 2. Serious 3D in the business apps

**Rule: 3D only where the third dimension carries information.** A chart, an org chart or a Gantt chart does not
become better by gaining depth. These do. The first four are in use ([Viewers](../docs/Viewers.md)).

| Use | Where it appears | What it shows | Data it starts from |
| --- | --- | --- | --- |
| Boxes | Warehouse › Locations › Box types, and a facility's Box types tab | Box types at true proportion beside a person | `ShipmentBoxType` sizes |
| Warehouse racks | Warehouse › Locations, a facility's Locations tab | Which aisle is full; the racks, with stock, holds or open work by color and shape | `FacilityLocation` area, aisle, section, level, position and capacity; rack sizes and coordinates are new data |
| Packing preview | Warehouse › Shipping › Pack | One way to pack what is left into a box, a step at a time, or that none was found | `ShipmentBoxType`, `ProductUomDimension` |
| Product size and model | Product 360 › Dimensions & units; later the PASS Shop product page | A product at true proportion beside something everyone knows; later its 3D model | `ProductUomDimension`; a 3D model content type is new |
| Assembly instructions | Manufacturing › Shop floor | The AssemblyViewer BOSS already designs: a model, steps, parts and annotations, always with a text equivalent | [design-manufacturing](../../mr-boss/plan/design-manufacturing.md) AssemblyViewer |
| Equipment and plant | Maintenance › Equipment and Facilities | Assets placed in their facility, colored by status and open work | `Asset`, `Facility`, maintenance work orders; positions are new data |
| Maps in 3D | Maps | Terrain and extruded buildings under the same layers; a facility or yard placed on the map | [Maps](../../../../../docs/tools/Maps.md) keeps the 2D app and its data; mr-three adds only this |

Previews come first because they are safe: they change nothing. Editing follows once a preview has proved useful and
the data to edit exists. Every viewer has a text or table equivalent, so nobody depends on a 3D canvas.

## 3. The village: what it is and is not

It is not exactly a game and not exactly a render mode. It is an alternative UI laid over the qvt UI that uses the
real 2D screens whenever it needs them: opened in a frame over the village for full use, with an easy swap back into
the "game". It has three faces with the same houses, doors and numbers: a **map** that needs no 3D, the **town** one
walks in, and a **directory** in words, for a terminal and paper too.

It is "gamification" in one sense only: the UI looks and feels like a modern resource-management game. It does not try
to turn ERP work into a game with cheap scores and prize animations. Some scoring will probably come later, with the
caution IronStone HOME already states about leaderboards, penalties and streaks.

Each application is more or less a business division that could be a small business of its own, so each is a
building. Someone who wants to make something goes to the factory, and to the maintenance shed to fix something. The
little accounting office has all the old-style, stereotypical accounting decoration.
Many BOSS "back office" apps have "front office" features in PASS (a customer's invoices, a support desk), and the
village shows that literally: the front office is the front of the same building ([§5](#5-the-world)).

**Why medieval.** Business systems are intimidating, and a modern or science-fiction setting would make them more
so. A low-tech village shows that even complex modern business ideas fit in a world anyone understands: a ledger is
a ledger, a warehouse is a barn with shelves, a purchase order is a letter to a supplier.

## 4. Design principles

- **Functional decoration is where the teeth are.** As many decorations as possible represent access to something
  or the state of something: in the system or in the business. The design question for every space is how much of
  the existing functionality it can show. A pile of crates is the receiving queue.
- **Never slower than the app list.** Opening an app takes no more steps and no more time from the village than from
  the app list. The screen opens at once and the figure gets there behind it. Walking is pleasant and optional.
- **Both names, everywhere.** A house says its trade and its app: "Counting house · Accounting". A person may shorten
  it to one of them.
- **Low stress.** Soft angles, comical style, amusing animation. Sloppy but lenient: things wobble and fall over
  without damage, success is easy, and the work still gets done.
- **Beautiful, not fancy.** Space is well filled where nobody walks and open where they do. Stylized decoration and
  lettering throughout. One small palette of colors, no textures, and low polygon counts, with art made for low poly.
- **Real screens look different on purpose.** A working screen lies in a frame nearly as wide as the window, with the
  village standing still around it as a border. It stays as functional as it was designed to be.
- **Authorization is visible.** What a person may not open looks closed, as a disabled control does in a 2D screen, and
  says no more than that. Nobody wanders into a room and then gets an error.
- **Open to everyone.** The keyboard, a finger and a screen reader reach whatever a pointer does. Nothing differs by
  color alone, and anyone can have the world stand still.
- **It runs on ordinary hardware.** A mid-range modern phone, and a laptop or desktop with a small integrated GPU,
  get a reasonable frame rate (*unverified* on both). This limits the art before it limits anything else.
- **Familiar, not original.** Controls and conventions are the norm of popular online 3D games.

## 5. The world

- **A dome.** The sky is a dome over the whole world, as in "Under the Dome" or "The Truman Show". It bounds what is
  drawn at a distance.
- **Terrain.** The village is level, with hills around it. The ridge to the north is scenery, with room for functional
  decorations of the global kind.
- **Buildings.** One per division, in five named districts. The outside says what the division does. A few are
  landmarks seen from afar (a clock, a hoist, a wheel), and the others are quieter. For someone who may use the app the
  door opens it, and going into the room behind is the second offer, or the first for a person who wants it so.
- **Front office and back office.** Inside a building whose division has public-facing functions, the first room is
  the front office: open to everyone in the world, holding what PASS offers the public for that division. Behind it
  is the back office, the BOSS app, closed to all but those authorized for it. A building with no public-facing
  functions has only a back office.
- **Privacy glass.** Between the two is a privacy window. From the front, a person sees that people are moving
  about in the back, and no details: no faces or names, no numbers, nothing readable. None of that is sent to their
  browser. From the back it is mostly transparent, and still looks like a privacy window, so staff know they are seen
  only as shapes.
- **Interiors.** Each interior is a separate space. The back office has a large open center with the parts of the
  application laid out around it as stations, one for each step of the work. Secured areas have doors, and a person
  without the authorization sees them clearly closed.
- **Doors never open.** A door is passed through, not swung: a person who may enter steps up to it and is on the other
  side. There is never an open doorway, so nothing is seen or heard through one.
- **Meeting rooms.** Reachable from the front of each building: general ones, and ones plainly meant for a particular
  organization.
- **More than one world.** The village is the main world. A small set of others are places to meet: a table
  somewhere impossible for a few people, a hall or an open-air theatre for many. Each is an ordinary meeting with
  a place around it, and a big screen showing the app the presenter is using. The first is a room behind the face of a
  great clock, with a whiteboard wall.
- **A heads-up display.** What belongs to the person rather than to a place (where they are, what waits for
  them, a minimap, what they carry, their sound) sits over the world as in any game.
- **A third-person view.** Close behind the person the camera looks nearly level, so the skyline and the landmarks are
  in view. Farther out it looks down more steeply, until the village lies there like a map.

## 6. Screens in the world

What is simple enough to do as a game-like interaction is done in the 3D world. The rest uses the real screens:

- **Stations** are what a person selects first: the receiving stand, the banking desk. A card says in sentences what
  waits there, and lists the books and the blank slips for something new.
- **Magic books** hold a working screen: pick one up and the 2D screen opens. On a phone they are picked from the card.
- **Magic signs** show something openly: a meeting room's status by its door, a dashboard on a wall. Selecting one opens
  the real 2D screen behind it.
- **The framed window** shows any screen over the world, and closes back to where the person stood. Meanwhile the world
  stops drawing, except in a venue.

## 7. People, sound and meetings

- **Who is there.** Entering the village takes a grant of its own, given by an administrator in Admin › Access: to staff
  at first, and later to customers, suppliers and community members too. Being in the world opens no app; each back
  office still needs its own authorization. A venue admits a signed-in user who may join its bound call.
- **A promise of privacy.** A figure in a building shows what someone is working on. So each person decides whether they
  are shown with their place, only as being in town, or not at all. Where someone is or walks is never stored or reported.
  The browser reports nothing of what anyone does in the village: no clicks, times, errors or recordings. The server traces
  requests for the village's pages as it does for every page, to find faults. A trace can name the account and the time, and
  is deleted with the others. A session's visit has the first page it asked for, here without the room or the meeting, and is kept as every
  visit is. The village makes no count of anyone's use. Nobody is ever made to use it.
- **Avatars and names.** People in the village see each other walking about. Staff appear under their names. An external
  user is "Visitor" unless they choose to show the real name registered with their account. There is no third choice.
- **Distance audio.** Outdoors, people who choose to listen hear those near them who turned their microphone on, louder when closer. Nothing of it is recorded or kept.
- **Enclosed spaces are separate for sound, completely.** A front office, a back office, a secured area and a
  meeting room each have their own. Nothing passes a wall, a door or the privacy glass, in either direction.
- **Private audio in meeting rooms.** The village's meeting rooms are the system's existing ones, so someone who joined
  from the 2D meeting screen and someone who walked in are in one meeting.
- **Meetings show faces.** Everyone's camera picture shows, beside their figure or on a plaque, however they joined.
- **The speaking furniture.** The village NPCs stand where someone would ask: a brass swallow at the gate, an
  intelligent book at Billing, a tally stick at receiving, and four more. They take their places first. Later each is an
  Assist agent with a curated `AGENT.md`, answering privately and with the viewer's access.
  [The cast](design-world-agents.md)

## 8. Reference games

Job-like games with functional-looking UIs are what people already know. None is a model to copy.

| Game | What is interesting |
| --- | --- |
| Job Simulator | The classic. Style more than domain: everyday work as cheerful, exaggerated objects |
| Office Simulator | Cleaner and more serious in look; task-oriented but amusing, with art to match |
| Carry On Together | Physics-based co-op moving and delivery. Slapstick accidents without damage: a good tone for animating business activities |
| Human Resource Machine | Programming as a puzzle; a possible pattern for the service editor in Dev AIDE |
| Database Detective | Teaches SQL by use. Its look is far too old-Windows, but the idea could serve built-in help in Tools and Dev AIDE |

## 9. Not goals

- A game engine, or a game with a win condition.
- A general virtual world, or spaces a person builds from inside the running world. An installation shapes its
  own village another way, with mods and theme packs ([§10](#10-themes-mods-and-worlds)).
- A replacement for the qvt UI. Every screen keeps working without mr-three, and the village leans on those screens.
- Any business task that can only be done in 3D.
- A way to watch people at work.
- A modern or science-fiction theme from mr-three itself. Theme packs make another look someone else's choice.
- Photorealism, textures or effects that need a discrete GPU.

## 10. Themes, mods and worlds

Games and business applications share three needs, and THREE is designed for all three from the start.

- **Themes.** How the world looks and sounds is a theme pack: data, with no code in it. There is one at first,
  Millrace; a second waits for someone who wants another look. A company adjusts a pack's colors, banner and names
  without touching its art.
- **Mods.** The village is to be highly moddable. An add-on component contributes buildings for its own apps, live
  decorations, characters, guided walks and acts through a `mod` directory, with the whole framework behind it. The
  village itself lies in one, so the interface is one that is used. It is opened to other components last.
- **Worlds.** Millrace is the first world. Meeting venues are the next. Others can follow as mods.

## 11. Documents and order

| Document | Holds |
| --- | --- |
| [design-world.md](design-world.md) | The world atlas: the plan, the art, the HUD and the functional decorations of Millrace. With it the [buildings](design-world-buildings.md), the [first interiors](design-world-interiors.md), the [cast](design-world-agents.md) and the [venues](design-world-venues.md) |
| [design-technical.md](design-technical.md) | How it is built, from the shell to presence and sound, and what the framework must gain |
| [impl-initial.md](impl-initial.md) | The order of the work and what each phase delivers |
| [impl-rooms-people-venues.md](impl-rooms-people-venues.md) | The phases P6 to P9 in detail |
| [The village](../docs/Village.md), [Viewers](../docs/Viewers.md) | How what is built is used and extended |

What is useful alone comes first: the viewers, the map with what waits at each door, the town, and the first of its rooms.
The rest follows in [this order](impl-initial.md#3-scope-and-order).

People test it at three points: whether they find their work by the names, whether the town is as fast as the app list,
and whether anyone comes back in four weeks of voluntary use after the first rooms. Then it is decided whether the rest
is built. Editing and any scoring come later.

## 12. Open

| Question | Recommendation |
| --- | --- |
| Whether staff see who a private "Visitor" is | No: a private visitor is "Visitor" to everyone. Staff learn who someone is from the business they do (a case, an invoice, a meeting they join), as they do in PASS |
| One village per installation, or one per organization | One per installation, as built, with organization shown by the rooms and banners a person sees; the active organization scopes data as it does in the apps |
| How much of System, Tools and Dev AIDE | A building each with signs and books at first; game-like interactions only where one is obviously simple (a failed job to retry, a service to restart) |
| Scoring | Later, opt-in, and never by default for a person's individual activity |
