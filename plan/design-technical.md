# IronStone THREE — Technical design

How IronStone THREE is built on MR Moqui. The town in 3D and as a map, its directory, the inline viewers and the first
three rooms are built and are described in the present tense. The other rooms, the street's life, people, meetings,
sound, visitors, the speaking cast and mods from other components are plans. The [concept](concept.md) is this file's
fixed input; the [world design](design-world.md) decides what the spaces contain; the
[implementation plan](impl-initial.md) has the phases. What is built is described for its users and extenders in
[The village](../docs/Village.md), [Viewers](../docs/Viewers.md) and the
[attack surface](../docs/security/Attack-Surface-Apps-THREE.md). A name marked *proposed* does not exist yet; behavior
marked *unverified* has not been tried.

Sections: [1 decisions](#1-scope-and-decisions) · [2 foundations](#2-existing-foundations) ·
[3 component](#3-component-layout) · [4 libraries](#4-libraries-and-vendoring) · [5 rendering](#5-rendering-core) ·
[6 inline 3D](#6-inline-3d) · [7 shell layer](#7-the-village-as-a-shell-layer) · [8 world data](#8-world-data) ·
[9 authorization](#9-authorization-and-locked-doors) · [10 decorations](#10-functional-decorations) ·
[11 screens](#11-screens-in-the-world) · [12 movement](#12-movement-camera-and-physics) ·
[13 presence](#13-presence) · [14 audio](#14-audio-and-meetings) · [15 assets](#15-assets) ·
[16 theme packs](#16-theme-packs) · [17 mods](#17-mods) ·
[18 clients](#18-clients) · [19 testing](#19-testing) · [20 needs](#20-framework-and-data-needs) ·
[21 phases](#21-phases) · [22 decided](#22-decided) · [23 open](#23-open)

---

## 1. Scope and decisions

- **One component, two consumers of one core.** One library bundle and one way to load it serve both the inline viewers
  and the village. Neither loads until used.
- **three.js on WebGL 2.** WebGPU is a later option, not a baseline ([§4](#4-libraries-and-vendoring)).
- **The village is a layer of the shell, not a screen and not a render mode.** The 3D canvas sits behind the qvt
  page; the page becomes a framed window over it. Every 2D screen is the real one at its real URL
  ([§7](#7-the-village-as-a-shell-layer)).
- **The world is data.** A space is a layout document naming buildings, doors, stations and decorations. The engine
  draws any layout; [design-world](design-world.md) decides the layouts ([§8](#8-world-data)).
- **Four parts, kept apart.** The engine draws. A *world* says what exists and where. A *theme pack* says how it looks
  and sounds, as data only. A *mod* adds new kinds of thing and new behavior, as component code. The layouts and the
  cast's briefs already lie in the directories of a mod; the pack's format and the interface for other components come
  with P12 ([§16](#16-theme-packs), [§17](#17-mods)).
- **More than one world.** Millrace is the town, one per installation. Venues are small worlds for meetings,
  one instance per chat room ([§14.3](#143-venues)).
- **A HUD over the world**, as ordinary page content under the shell header, with a small map drawn from the layout
  ([§7.5](#75-the-hud-and-the-minimap)).
- **Entering the town takes its own grant**, given by an administrator. It opens the exterior and the front offices and
  no app, and what is called under it hands nothing on ([§9](#9-authorization-and-locked-doors)).
- **Front office, privacy glass, back office.** A building's front office holds the division's PASS functions and is
  open to everyone in the world; its back office is the BOSS app, behind a door and a privacy window that the server
  enforces, not only the renderer ([§9.3](#93-front-office-back-office-and-the-glass)).
- **Authorization is the apps' own.** A door has the answer of the user's own menu, and every reading runs as the app
  that owns it, for the person looking at it ([§9.2](#92-doors), [§10](#10-functional-decorations)).
- **The framework stays light.** It gains small, mostly reusable pieces ([§20](#20-framework-and-data-needs)); the
  JavaScript libraries, the art, the engine and anything else bulky live in mr-three.
- **Meetings are the existing calls.** A village meeting room is a chat room with its call, so 2D and 3D
  participants share one meeting. Distance audio is built on the same media server ([§14](#14-audio-and-meetings)).
- **Houses and landmarks are built in code; people, furniture and props are CC0 models** recolored to one palette
  ([§15](#15-assets)).
- **Maps stays in the [framework](../../../../../docs/tools/Maps.md).** mr-three adds the in-world map table and, later,
  3D layers ([§6.3](#63-3d-for-maps)).
- **Nothing requires 3D.** Each viewer has a text twin. The town has a map of its own that opens every app without
  WebGL, and a text directory that is also its terminal and paper rendering.

## 2. Existing foundations

What there is to build on, and what each lacks for this use. Paths are from the mr-moqui root; `webroot/` is
`runtime/components/base/webroot/screen/webroot/`.

| Foundation | Reuse | Lacks |
| --- | --- | --- |
| Static files beside a screen | A component mounts a static directory under the root screen, as dev-aide mounts `devstatic`. Files get ETags, byte ranges, and a year's caching for a `.min.` name or a `?v=` that names their content (`crates/moqui-core/src/screen/static_files.rs`); a `~v=` path segment gives a whole directory a new address. `.glb` goes out as `model/gltf-binary` | Only listed types are served: `.gltf`, `.bin`, `.ktx2` and `.ogg` are not found. A setting can add types; mr-three needs none |
| Lazy libraries | A component's browser libraries are built by the standard JavaScript build from `build/js-build.json` with `./moq build-js` ([Build-Test](../../../../../docs/Build-Test.md)). Pages load ES modules by dynamic `import()`; components that arrive late register with `qvt.registerLate` | No import maps at run time, so the addons, which import `three` by bare name, are bundled |
| A widget in another app's screen | `screen-extend` with `widgets-extend`, and `ext-panel` / `ext-action` slots ([Qvt-Client](../../../../../docs/ui/Qvt-Client.md)); a component used through `render-mode` text with a `tui` twin, as `m-chart` is | A new XML element needs the framework (XSD, every mode's macros); an add-on cannot add one |
| The shell | A `screen-extend` of `qapps.xml` adds scripts and settings to every page; `body.m-page-framed` frames the page ([Qvt-Client](../../../../../docs/ui/Qvt-Client.md)); `moqui.back`, `moqui.keymap`, floats, the tray, the palette, the Assist drawer and the live call window; `shell-providers` on an app root | No slot of its own for a layer behind the page and no "shell is ready" hook (N2). Neither blocks: the canvas is an element of the body |
| A screen in a container | `m-dynamic-container` and `m-dynamic-dialog` load any screen into an element and give it `mScreen`; the tray's tabs are these | A link inside one goes to the page, which is what the village wants of it |
| Menu and app data | `GET /shellData`, `GET /menuData/<path>` and `sri.getMenuItems` | They leave out what the user may not view, by design; "installed and not open to you" takes a second look at the menu ([§9.2](#92-doors)) |
| Readings of other apps | The `world-source` kind of `shell-providers`: a name, a service and the screen that guards it, run by `org.moqui.ui.ShellServices.call#Providers` with the owning app's grant and filters ([JS-Framework-Services](../../../../../docs/dev/JS-Framework-Services.md)) | Reads only; an act is a `world-act`, with the same guard ([§11](#11-screens-in-the-world)) |
| Live state | Each BOSS app's own count and find services; `get#ShellCounts` and its `shellCounts` push; `org.moqui.report.ReportServices.render#Dashboard` and `get#AlertState`, which run as the viewer ([Monitoring](../../../../../docs/tools/Monitoring.md)) | A list of the alerts that fire, numbers on Manufacturing's measures (N17) |
| Pushes to the browser | One socket per page, `/notws`, with `moqui.NotificationClient`; a service can send to a topic of its own with `ec.makeNotificationMessage()` | Browser-to-server frames are fixed families (`collab`, `calc`, `form`, `watch`, `rtc`) in `crates/moqui-host/src/notws/`; cluster topics are a fixed list (`crates/moqui-core/src/notify/topic.rs`). Presence needs one more family (N1) |
| Calls | An SFU in the server on str0m (`crates/moqui-rtc`), signaling on `/notws`, the client store `moqui.call` (`webroot/js/WebrootCall.js`), services in `org.moqui.call.CallServices` ([WebRTC](../../../../../docs/interfaces/WebRTC.md), [Comms](../../../../../docs/tools/Comms.md)) | Audio goes to every peer in a room (only video is subscribed per publisher); one call per page; a room's call start rings its members; whoever starts a call is its host; 50 legs per room |
| Native code in a component | A crate beside `component.xml` registers services, tools and resources ([Native-Components](../../../../../docs/dev/Native-Components.md)) | mr-three has none, so that it runs on the packaged server |
| Preferences | `UserPreference` through `ec.user.getPreference` / `setPreference`, `$root.setPreference` and `config.preferences` in the client; `moqui.scopedKey()` for per-account browser storage | Nothing |
| Finding files in every component | `ec.factory.getComponentBaseLocations()` lists components in load order, and `ec.resource.getLocationReference(loc)` gives `exists`, `getDirectoryEntries()` and `getText()` ([JS-Core-API](../../../../../docs/dev/JS-Core-API.md)). `component.xml` `depends-on` orders loading and leaves out a component whose dependency is missing | The framework scans a few directories of its own. No add-on defines a directory other components contribute to; `mod/` will be the first |
| A package of data, validated | The Shop theme package ([Themes](../../../../../docs/ui/Themes.md)): a manifest, typed settings with a schema, locales, assets by digest; Mantle keeps drafts at `dbresource://` and pins a release (`mr-mantle/service/mantle/public/Themes.js`) | That renderer is for pages. THREE reuses the conventions, not the code |
| Stored documents with history | `DbResource` files with versions, diffs and a change log through the resource reference ([Revision-Management](../../../../../docs/data/Revision-Management.md)) | Nothing |
| The shell's colors | `ScreenColorScheme` tokens per light and dark mode as CSS variables ([Qvt-Client](../../../../../docs/ui/Qvt-Client.md)) | Nothing; the page over the world reads the same variables, and dark mode is the town's evening |
| A call's stage | One presenter at a time shares a screen, a whiteboard or a followed screen, with ink and a laser over it; each viewer turns a publisher's video on or off ([WebRTC, Presenting in a call](../../../../../docs/interfaces/WebRTC.md#presenting-in-a-call)) | A shared screen has one encoding, so there is no smaller picture of it. No listen-only role for a large audience |
| Whiteboards | A wiki page type co-edited over `collab`, shown in rooms and on a call's stage ([Comms, Whiteboards](../../../../../docs/tools/Comms.md#whiteboards)); its saved picture can be drawn on a wall | The bundle does not export its canvas drawing, which a live board wall needs (N13) |

## 3. Component layout

Following a component's directories in [Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md):

| Path | Contents |
| --- | --- |
| `component.xml` | Depends on `mr-boss` (and through it Mantle). PASS is optional: a counter without a site is closed |
| `MoquiConf.xml` | The `<three>` settings (`locked-doors`, `pass-site`), the mounts of `threestatic` and of the village app, the cache of kept answers |
| `screen/village.xml`, `screen/village/` | The village's app root and its pages: the map, the town, the directory, a room as text, the settings, samples of the viewers |
| `screen/venue.xml` | The sibling screen for a meeting. Resolves the bound chat room and checks the signed-in user's right to join its call |
| `screen/threestatic.xml`, `screen/threestatic/` | Static files, mounted without sign-in, so nothing private: `libs/` (the built bundle), `js/` (the engine's modules), `css/`, `kits/` |
| `screen-extend/` | The boot scripts on `qapps.xml`, each app's sources on its root (`screen-extend/mr-boss/screen/<App>.xml`), the viewers in BOSS screens, the App List entry |
| `script/` | What the screens and services share: entry, doors, the town, rooms and what is cut from them, the engine's version |
| `service/ironstone/three/` | Readings (`SpaceServices`, and `DoorSources`, `RoomSources` and `WarehouseSources` for each app's), kept answers (`Kept.js`), the viewers' data and the packer |
| `template/` | The viewers' widgets, shared by their host screens |
| `mod/` | `millrace/world/` with the layouts, `millrace/walks/` with the guided walks, `cast/<name>/` with the specialists' briefs. Read by services and never served as files. `core`, the theme pack and the venues are to come ([§17.5](#175-the-built-in-mods)) |
| `data/` | The world grant, its user group and its row in Admin › Access. `entity/` comes with the first entity of [§8.3](#83-installation-state) |
| `build/` | The library build, the plan's drawing (`plan.mjs`), the furnishing of the rooms (`rooms.mjs`, from `rooms/<house>.json`) and the art pipeline (`kits/`), run by hand |
| `test/`, `hemp/`, `plan/`, `docs/` | Specs ([§19](#19-testing)), requirements, these documents, the guides |

Services are XML Actions first and JavaScript where they must be. There is no crate and no entity. Every screen works in
`qvt` and `tui`: a terminal has the directory in place of the map and the town.

## 4. Libraries and vendoring

| Library | Use | License | Loaded |
| --- | --- | --- | --- |
| three.js core | Scene, WebGL 2 renderer, materials, animation | MIT | Any 3D |
| three.js addons: `GLTFLoader`, the meshopt decoder, `SkeletonUtils` | Reading the kits, cloning rigged figures | MIT | With the first kit: the village, and a viewer with a person in it |
| Rapier (Rust compiled to WASM) | Rigid bodies for props that are carried, stacked and knocked over | Apache-2.0 | Later, and only in spaces with such props. Its WASM is about 1.2 MB compressed, more than half an interior's budget, so it gets a budget of its own |
| glTF-Transform, meshoptimizer, pngjs | Processing the art packs: subset, recolor, merge, compress | MIT | By hand only (`build/kits/`) |
| esbuild | Making the library bundle | MIT | `./moq build-js` only |

Versions are pinned in `build/`, and the licenses are in the `NOTICES.md` beside the bundle and beside the kits.

- **The standard JavaScript build.** `build/js-build.json` names the project, `./moq build-js` builds it,
  `./moq verify-js` checks it against its manifest, and auditing and updating come with it. The libraries stay in
  mr-three, so an installation without it carries none of them.
- **One bundle in two parts.** The core is one part and the model loader the other, which comes with the first kit: in
  the village, and with a viewer that sets a person beside what it shows. `js/kit.mjs` is the only module that imports
  three.js; every other one gets it there.
- **The engine is not bundled.** Its modules are plain ES files with relative imports, served under
  `/threestatic/~v=<version>/`, where the version is a hash over all of them. An edit gives every module a new address,
  so no page mixes two versions.
- **Loading.** A dynamic `import()`, once per page. Nothing 3D is fetched by a page that shows nothing 3D.
- **Not taken.** Draco and KTX2/Basis (there are no textures but the palette, and meshopt is enough); three-mesh-bvh
  (picking tests boxes, not triangles); a text-rendering library (names are ordinary page text); a navigation-mesh
  library (the walk grid of [§12](#12-movement-camera-and-physics) needs only A*); a post-processing stack; an
  entity-component framework.
- **WebGL 2 now, WebGPU later.** One code path for current browsers, the CEF desktop shell and Android WebView. WebGPU
  is taken up once three.js recommends its renderer over the WebGL 2 one.

## 5. Rendering core

Two small classic scripts stand on the `/qapps` pages. `three-view.js` is there for every signed-in user and registers
`m-three-view` ([§6](#6-inline-3d)). `three-boot.js` is there only for a user who may enter the village and defines
`moqui.three` with `enter()` and `leave()` ([the page over the town](../docs/Village.md#the-page-over-the-town)). Each
loads the rest on demand.

- **Two WebGL contexts per page at most.** The village has one canvas of its own. All viewers share a second renderer,
  which draws each at its size and copies the picture into the viewer's own 2D canvas. A renderer belongs to one canvas,
  so sharing one with the village would resize the town for each viewer; and losing one context leaves the other.
- **Render on demand.** A viewer draws when its view or data changes. The village draws a frame only when something
  moves: at the screen's rate while the person or the camera does, about 30 a second for scenery alone, none in a still
  world, in a hidden tab, or while a page lies over it. The world then keeps its last frame, except in a venue, whose
  screens go on.
- **Drawing at rest.** About 20 seconds after the last input (the pointer, a key, the focus, a walk) the scenery comes to rest:
  the time it is given runs out over two seconds, so no part jumps, and then nothing is drawn. The next input lets it go on
  as gently. What changes at rest is one frame each: the clock's hands with the minute, a number or a mark, day and evening,
  a resize, a path turned on, a page that opens or closes. A reading that changes in a room plays its short motion, and the
  room's small comedy waits until someone does something. While the drawing is measured it does not rest.
- **Still world** stops all scenery, by the person's switch or the system's setting for reduced motion.
- **Levels of detail**, measured once on a device when the town first opens there and kept in that browser, not with the
  user. A person can choose another in the settings:

  | Level | Resolution | Shadows | Left out |
  | --- | --- | --- | --- |
  | High | Device pixel ratio capped at 2 | One map, 2048 pixels, around the person | Nothing |
  | Medium | Capped at 1.5 | 1024 pixels | Tufts of grass |
  | Low | 1, no smoothing of edges | None | Also clouds, far trees and roofs; simpler trees |

- **Budgets.** In view: 150 draw calls and 300,000 triangles in the town, 120 and 150,000 in a room. To load: 2 MB for
  the first usable town with the rest to 5 MB behind it, and 2 MB more for an interior. Specs hold what is in view.
  While one walks, the Mac desktop holds 30 frames a second at High, and a mid-range phone at Medium in under 64 MB of
  GPU memory (the phone is *unverified*). Scenery is merged, in one material and one palette image; trees are instances.
- **Staged.** The land, the streets and plain houses stand first; trees, ornament and the things of the streets follow a
  little at a time, so that the page stays free.
- **The sky** is a dome around the camera. Far roofs, trees, ridges and haze end the view before the camera's own limit.
- **When WebGL 2 is missing or the context is lost:** a viewer shows its text, and the village opens the map with a
  sentence that says so ([§7.3](#73-the-village-screen-and-the-directory)). A lost context is waited for once; a second
  loss falls back.

## 6. Inline 3D

### 6.1 The viewer component

`m-three-view` is a Vue component registered with `qvt.registerLate`. It takes a view, as a plain attribute or from a
read-only transition of the host screen, and shows a canvas with buttons to turn, tilt, zoom and fill the screen. The
page scrolls under a plain wheel. The view names a preset: a *panel*, which checks the view and has its controls and its
text and no three.js, and a *view*, which draws. Screens use it as they use `m-chart`, with `tui` and `html` text
holding the same facts. The data comes from the host screen's own actions and transitions, so the host's authorization
decides what a viewer can show. How to put one on a screen is in [Viewers](../docs/Viewers.md).

| Preset | Draws | Input |
| --- | --- | --- |
| `box` | One or more boxes at true proportion, a person beside them, dimension labels | Sizes with units |
| `product` | A product at its shipping size, else its own, beside a familiar object | The product's size rows |
| `packing` | A container box with the items arranged in it, a step at a time | Box type and items with sizes |
| `racks` | Racks from location identifiers, colored by a value per location; a plan from above without WebGL | Locations with identifiers, values |
| `model` | Later: a glTF model with optional steps, part highlights and annotations | A model URL and step data |
| `site` | Later: objects placed on a floor or yard plan, colored by status | Placements and statuses |

### 6.2 First viewers

mr-three injects each with a `screen-extend` on the owning screen, so a host screen has nothing it has to know about.
The reads a viewer needs beyond the screen's own are the owning app's services. The first four are built.

| Viewer | Preset | Host screen | Data today | Needs |
| --- | --- | --- | --- | --- |
| Box type | `box` | Warehouse › Locations › BoxTypes; `Shared/FacilityDetail/BoxTypes` | `mantle.shipment.ShipmentBoxType` sizes | None |
| Product size | `product` | `Shared/Product360/Dimensions` | `mantle.product.ProductUomDimension` rows: the shipping size, else the product's own, never a mix | None |
| Packing plan | `packing` | `Warehouse/Shipping/Pack`, beside its package editor | Box type, what is packed and what is left; `ironstone.warehouse.PackingServices.get#PackSizes` | None. The packer computes an arrangement and says "none found" where it finds none; it says "cannot" only when a side, the volume or the weight proves it ([the packing plan](../docs/Viewers.md#the-packing-plan)) |
| Warehouse racks | `racks` | `Shared/FacilityDetail/Locations` | `mantle.facility.FacilityLocation` area, aisle, section, level, position; `ironstone.warehouse.FacilityServices.get#LocationMap` | Racks are generated from identifiers and not to scale; true positions need N8 |
| Product model | `model` | `Shared/Product360`; later the PASS Shop product page | None | A 3D model content type, N9; PASS delivery, [§23](#23-open) |
| Assembly | `model` | Manufacturing's AssemblyViewer ([design-manufacturing](../../mr-boss/plan/design-manufacturing.md)), when BOSS builds it | The proposed production instruction services | BOSS's own needs for that screen; mr-three supplies its canvas |
| Equipment and plant | `site` | `Shared/EquipmentDetail`, `Shared/FacilityDetail` | `mantle.product.asset.Asset` with its facility and location | Placement data, with N8 |

**PASS pages** send a strict policy (`script-src 'self'`, no WASM, no `blob:`; `mr-pass/screen/Shared/Headers.js`)
and a PASS host refuses framework routes, so the product viewer there must be served by PASS itself and use only
the core bundle (uncompressed or JavaScript-decoded models). That is a later step with its own design.

### 6.3 3D for Maps

[Maps](../../../../../docs/tools/Maps.md) owns the Maps app, the `map-view` widget, sources and geographic data, on
OpenLayers. The map table by the gatehouse, on which the town is drawn from the layout, opens the town's map and links
Maps. Later mr-three adds:

- **A 3D view of a map extent:** terrain and extruded building footprints (Maps' optional
  [Overture buildings](../../../../../docs/tools/Maps.md#overture-places-and-buildings)) under the same saved view, as
  an alternative display of that screen, not a second map system.
- **A record on a map:** a facility's `site` view placed at its `GeoPoint`.
- **The organization's facilities as models** on the map table.

Maps needs nothing from mr-three.

## 7. The village as a shell layer

### 7.1 Why a layer

The concept asks for an overlay on the qvt UI that uses its 2D screens and swaps easily between them and the
world. If the village were a screen, opening any other screen would navigate away and destroy the 3D scene. If 2D
screens were embedded copies inside the village, their links, breadcrumbs, record context and Assist would all
need a second implementation. So the world sits behind the shell, and the shell keeps working as it does today.

### 7.2 How it sits in the page

- **The world canvas** is an element of the body, behind the shell's layout, created by `moqui.three.enter()`. It
  survives navigation because the shell never reloads the page.
- **World mode** is on while the town stands behind the page. The town's own page holds the HUD; any other is drawn as a
  framed window over the town: the framework's `body.m-page-framed` insets `.m-layout-page`, about 48 px from the
  window's sides, because the shell lays screens out by the window's width
  ([Qvt-Client](../../../../../docs/ui/Qvt-Client.md)). The frame is not on `#m-canvas`, which also holds the tray and
  the call dock. The header stays as it is.
- **A screen is its URL.** Opening a door, a book or a sign calls the root's `setUrl` with the real path
  (`/qapps/Accounting/Receivables`). The page loads into the window exactly as it does without mr-three. Closing it
  returns to the active world's own page: the town at `/qapps/village/Town`, a room of it at the same address with
  `?room=<house>`, and later a venue at `/qapps/venue?chatRoomId=<id>`.
- **So everything in the shell still works** in world mode: the palette, quick create, the tray (Today, Chat,
  Notifications), the Assist drawer and its screen context, floats, the live call window, the browser's back
  button, a link pasted to a colleague.
- **In town, place follows route both ways.** Choosing a door opens its app at once and the figure goes there behind the
  page; opening never waits for walking. When the route changes by any other means (the palette, a notification, Assist
  following along), the figure is moved to the house of that app. The palette is therefore the fast travel.
- **Closing asks first.** Esc and the Back of a phone are one layer of `moqui.back`. They do nothing from a field that
  was typed in, and a page with changes asks before it goes.
- **A reload** at an app's URL shows the screen in its window at once and loads the town behind it when the page is
  idle; that, the place and the way back are kept per tab.
- **Phones:** below 600 px the window is the full screen with a return bar. After a reload of an app's page the town
  waits until the person goes back to it.

### 7.3 The village screen and the directory

`/qapps/village` is an ordinary app root. The world grant of [§9.1](#91-the-world-grant) opens it, and with it the
launcher tile, the map, the town and the directory. The proposed venue screen beside it checks the named call's
admission and offers that meeting's directory. Inline viewers load on their host screens and need no grant.

- **The map** (`Map`) is a mode of its own, not a fallback: every building in its fixed place, with its door, what waits
  there, search and one-click opening. It needs no WebGL and is the default page. The **town** (`Town`) is the default
  for a person who was there last (`THREE_VIEW`).
- **The directory** is the world as text: each house with both names, its door and what waits, and a link for each; the
  room behind a door has a page of its own (`Room`). It is what `tui` and print render in place of the map and the town.
  Meeting rooms with who is inside, and signs, are added with them. It reads the same services the world does.
- **Entry points:** the launcher tile, an `account-menu-item`, the palette by a house's name, and the shell's own start
  app (`SHELL_START_APP`), which a switch in the village's settings sets.

### 7.4 Getting into the shell

A `screen-extend` of `qapps.xml` adds the two scripts and the world's styles to the shell's page, and tells the page
whether the user may enter and where the engine is ([§5](#5-rendering-core)). No theme can drop it, and it adds nothing
to a vault's page, whose policy allows no other script. A slot in the shell's root (N2) would make the boot script
simpler and is not needed.

### 7.5 The HUD and the minimap

What belongs to the person rather than to a place is shown in a heads-up display. [The atlas](design-world.md#the-hud-and-the-minimap)
decides its elements and layout; this section decides how it is built.

- **DOM, not WebGL.** The HUD is the content of the town's page (`screen/village/Town.qvue`), over the canvas and under
  the shell header. Text is the shell's own: sharp, localized, focusable, read by a screen reader. Pointer events pass
  through its empty areas to the world. Under a framed page only the way back remains.
- **Names over the houses are ordinary links and buttons**, put over the canvas after each frame. The nearest come first
  in the order of the Tab key; where there is no room, an open house's name comes before a closed one's. Every move of
  the camera has a button. So keyboard and screen reader reach the doors without the directory (a screen reader that
  speaks is *unverified*).
- **It does not fork the shell.** The header keeps the palette, tray, Assist and account. The work tracker shows three
  lines and hands off to the tray's Today. *Talk* drives `moqui.voice`. The scope pennant opens the app's own
  scope selector.
- **Elements and their data.**

  | Element | Data | From |
  | --- | --- | --- |
  | Place line | Town, district, house or street | The layout and where the figure is |
  | Small map | Doors, what waits, landmarks, the person, and the paths of the business that are on | The layout, the doors and the baskets |
  | Paths | A switch for each path of the business, beside the small map | The layout and the doors; `THREE_PATHS` |
  | Action prompt | What Enter does here, with "Go in" second where the house has a room | The layout and the doors |
  | Station card | A station's readings, books, blank slips | The room as the server cut it ([§9.3](#93-front-office-back-office-and-the-glass)) |
  | Scope pennant | Active organization, facility | `TrackerServices.get#HudState`: the apps' own choice, and the page where each is made |
  | Work tracker, waypoint | Counts; the first items; the tracked item's place | `get#HudState`: Commons' today view over the apps' Today sources, kept five minutes and asked anew as `get#ShellCounts` pushes another count; the house that owns the item's route |
  | Talk | Listening, microphone, the sound space's name and audience | Presence and `moqui.voice` ([§14.2](#142-distance-audio)) |
  | Satchel | Up to five record references | `THREE_SATCHEL`: a JSON list of `[entity, id]`; the title and the page are read as the person each time. No server store beyond the preference. *Proposed*: a station offers "open here" for a type it declares |

- **How much is shown** is `THREE_HUD`: `full`, `minimal` or `off`, which leaves the names and the menu.
  `THREE_MAP_ROTATE` turns the small map with the camera.
- **Keys** are the world's `moqui.keymap` scope ([§12](#12-movement-camera-and-physics)); 1 to 5 are for the satchel.
- **The small map (the minimap) is generated, not drawn by hand.** One pure module (`js/pure/plan.mjs`) turns the layout
  into 2D shapes and draws the map, the small map and the [plan](millrace-plan.svg) of the atlas, so none can drift from
  the world. The small map paints them once onto a 2D canvas and draws its marks over that. It makes no second 3D render
  and costs no WebGL context.
- **The paths of the business** ([the atlas](design-world.md#1-town-plan)) are data of the layout and are worked out in the browser.
  `js/pure/paths.mjs` says which there are for someone, what is drawn for a choice, where each runs (from door to door over the walk grid,
  and drawn in a lane of its own at the right of the street's middle, narrower where a house stands near) and what it looks like, and the
  big map, the small one, the town in 3D and the atlas's plan all have them from it. The switches are one component, `js/path-list.mjs`,
  and the choice is one preference, `THREE_PATHS`, so the map and the town show the same. Nothing is asked of the server for a path. The
  ways are found once, when the first path is shown or the switches are opened, and again if gates open or are shut. The directory works
  out the same stops on the server (`script/Directory.js`).
- **In the streets** they are one flat mesh, of about 5,400 triangles with the full walk on and 3,800 seen from above, made in 10 to 20 ms
  (`js/pure/ribbon.mjs`), one draw call in all. Its pieces are painted in the order of its triangles, over the paving and before anything
  see-through, and are drawn a little nearer than they are, so nothing in it flickers from any distance. By day shadows fall on it; in the
  evening it is drawn unlit, to be read as well. From above about 40 m it has broader lines and larger plates.
- **What a marker may be.** The small map draws only what this browser already holds: the doors, what waits, the tracked
  item, and presence records. Of a back zone's people a front-office viewer gets only veiled records
  ([§13](#13-presence)); the small map draws no veiled record at all, and leaves a back zone blank for a viewer whom the
  app does not admit. It asks the server for nothing of its own.
- **Indoors** the same module draws the room's plan from its layout, and in a venue the seating plan (P8).
- **Phones.** Below 600 px the small map is behind a compass button, the tracker one line, the satchel a drawer.
- **Slots.** The HUD gets named slots (beside the tracker, above the satchel, in *Talk*) and the small map
  extra marker layers; both are how a mod adds to it ([§17.2](#172-scripts)).
- **Text twin.** Everything in the HUD is in the tray or the directory.

## 8. World data

### 8.1 Layout documents

A space is one JSON document in a mod's `world/` directory, owned by its component as code is. There are two kinds. The
formats are written at the top of the modules that read and check them: `js/pure/layout.mjs` for the exterior and
`js/pure/room.mjs` for a room. The town is `mod/millrace/world/exterior.json`, and a room is `<house>.json` beside it.
In short:

```json
{
  "space": "counting", "kind": "interior", "version": 1, "of": "Accounting", "size": [16, 15],
  "zones": [
    { "id": "front", "access": "front", "area": [0, 11, 16, 4] },
    { "id": "back", "access": "back", "area": [0, 0, 16, 11] },
    { "id": "close", "access": "bay", "area": [0, 0, 4.6, 3.4] }
  ],
  "partitions": [ { "kind": "glass", "line": [[0, 11], [8.4, 11]] } ],
  "portals": [ { "id": "staff", "from": "front", "to": "back", "at": [7.6, 11] } ],
  "stations": [
    { "id": "receivables", "zone": "back", "build": "receivables", "at": [0.95, 9.1], "size": [1.4, 2.1],
      "face": "east", "screens": ["Receivables"], "create": true }
  ],
  "decorations": [
    { "id": "arOverdue", "station": "receivables", "kind": "amount", "look": "ruled-book", "reading": "arOverdue",
      "at": [-0.55, 1.02, 0.2] }
  ],
  "counters": [ { "id": "invoices", "station": "cashier", "app": "Billing" } ],
  "anchors": [ { "id": "entry", "at": [9.6, 13.8], "face": "north" } ]
}
```

- **Units are metres**, from the north-west corner of a room, and from a point in the middle of the town, with south
  positive. The walk grid falls out of the layout. A room is sized from its stations: 16 × 15 for a paired house with a
  front strip of about 4 m, 20 × 14 for the barn, about 16 × 12 for a plain staff house, and never the size of the house
  in the street. A door is a portal, so the two need not agree.
- **A layout names no file.** `build` names a function that draws the piece, `kind` and `look` are a decoration kind and
  one of its named looks ([§10](#10-functional-decorations)). In a theme pack each can be mapped to another form
  ([§16](#16-theme-packs)).
- **Stations.** A station is a piece of furniture for one step of the work. It lists the sections of the app whose books
  it holds, may offer the app's quick-create entries (`create`), and owns the decorations that name it. The titles come
  from the user's own menu. The station of kind `index` is the cabinet with a book for every section.
- **Zones** divide an interior into its front office, its back office and secured bays. Glass, solid wall and grille are
  partitions between them. Every station, decoration and character belongs to a zone.
- **Enclosures.** A zone, a bay and a meeting room are enclosures: walled, entered only by a door, and each its own
  sound space ([§14.2](#142-distance-audio)). The exterior is the one open space.
- **A door is a portal** with a spot on each side, and is never drawn open ([§12](#12-movement-camera-and-physics)).
- **`screens` are sections of the app by their screen's name**, never a component location or a URL from elsewhere.
  **`app`** of a counter is the name of a PASS app, resolved to a page of the site the installation names.
- **`reading` is a key that a source answers** ([§10](#10-functional-decorations)); a layout never names a service, an
  entity or a query.
- **The exterior** holds districts, streets, squares, water, houses with their app, emblem and front, lots held for
  buildings that arrive later, the works wall, objects, the paths of the business and views. A house has a room when there is a
  document of its id. A wall is a line from corner to corner with its arches and the ids of the houses behind it, and `ridge` is the
  z of the ridge's foot, beyond which nobody walks.
- **Places.** A room to meet in says in `places` where its meeting shows something: the screen, the board, a plaque at each
  seat and the furniture ([§14.3](#143-venues)). A venue's layouts are in `mod/venues/<world>/`.
- **Slots**, areas where another mod's patch may add a station or a decoration, are added with mods
  ([§17.3](#173-lots-slots-and-generated-rooms)), and meeting rooms with [§14.1](#141-meeting-rooms).

### 8.2 Validation

A layout that is wrong fails a spec and does not surprise someone in the world. The check of the exterior refuses a
street narrower than its rule, a door that faces north, a house too near a street or another house, a door or an anchor
the walk grid cannot reach, a landmark hidden from where it has to be seen, and a repeated id, number, emblem or app. It
refuses a wall that runs aslant, that a street crosses without an arch, or that names other houses than those behind it.
The check of a room refuses a station nobody can walk to, a thing in another's place, and a kind, look or build nobody
can draw; a server spec checks that every section, reading and page it names is there. The checks are the engine's own
functions. One bad document is reported by name and the others still load. With mods,
`ironstone.three.LayoutServices.check#Layouts` (*proposed*, P12) runs the same checks over every component's documents
and patches.

### 8.3 Installation state

Layouts are code. What an installation changes is little. The component has no entity yet; each of these comes with the
phase that uses it (*proposed*, package `ironstone.three`):

| Entity | Holds |
| --- | --- |
| `WorldSign` (P6) | A sign place bound by an administrator to a dashboard panel or a playlist: `spaceId`, `placeId`, `definitionId`, `panelId`, `title` |
| `WorldSourceNormal` (P6) | The normal range an administrator sets for one reading, from which its levels are stepped: `sourceName`, `valueName`, scope fields, `lowValue`, `highValue` |
| `WorldRoom` | A chat room bound to a place to meet: `chatRoomId`, then `placeId` (a building of the town that gets a meeting door), `worldId` (a venue to instantiate for it, [§14.3](#143-venues)), or both. A building with no row has no meeting door |
| `WorldModSetting` (P12) | Whether an installed mod is enabled, and its installation settings as JSON: `modId`, `enabled`, `settings` |
| `WorldModState` (P12) | A small key-value store for mods that need no entity of their own: `modId`, `scopeEnumId` (world, space or user), `scopeId`, `stateKey`, `stateValue` (JSON, size-limited) |

Two settings are the installation's: `three@locked-doors` ([§9.2](#92-doors)) and `three@pass-site`, the one PASS site
the counters open ([§11](#11-screens-in-the-world)).

A person's own state is [preferences](../docs/Village.md#settings): how houses are named, where a door leads, how much
lies over the town, Still world, the walk, the small map, the paths of the business that are on, and the last page used.
`THREE_FIGURE` has the look of their figure.
*Proposed* beside them: whether and how one is shown ([§13](#13-presence)),
`THREE_AUDIO`, `THREE_THEME`, and `THREE_MODS` for the optional mods a person has turned off or on. Where the figure stood is kept per tab, and the
level of detail in the browser, since both belong to a device.

An installation's settings for a theme pack (accent color, banner image, town name) will be a document at
`dbresource://three/theme/<themeId>/settings.json`, with the store's own revisions.

Editing layouts in the installation (a world editor) is later. When it comes it writes an *installation mod*:
the same directory shape as any mod, kept under `dbresource://three/mod/` with revisions, holding patches and
layouts and no scripts, and validated by the same service. There is no second storage design.

### 8.4 Worlds

A world is a set of spaces with one way in. Millrace is the only one, and the engine knows its entry and its rooms from
its layouts. With the first venue (P8) a world is declared by a `world.json` beside its layouts:

```json
{
  "world": "millrace", "title": "Millrace", "kind": "town",
  "entry": { "space": "exterior", "anchor": "gate" },
  "themes": ["millrace"], "sound": "ambient", "capacity": 50
}
```

| Kind | Instances | Bound to | Entered with |
| --- | --- | --- | --- |
| `town` | One per installation; its instance is its world | The apps, through houses and stations | The world grant ([§9.1](#91-the-world-grant)) |
| `venue` | One per chat room that names it in `WorldRoom`; the instance is the `chatRoomId` | That room's call | The right to join that call ([§14.3](#143-venues)) |

- **The engine holds one world at a time**, on one canvas. The street stays as it is while a person is in a room, so
  stepping out is immediate; a room is given back on leaving. Entering another world disposes the scene and keeps the
  kits and the libraries, and `enter` then takes the world and the instance.
- **A world's URL.** `/qapps/village/Town` is the town. `/qapps/venue?chatRoomId=<id>` is a venue instance. The two sibling
  screens share the page window, HUD and directory components. The active world supplies their data.
- **Presence and sound are keyed by world instance and space**, so two meetings in the same venue template
  never see or hear each other.
- **Themes.** A world lists the packs that fit it. A pack fits when it maps every piece and look the world's
  layouts use; validation checks it.
- **Where a person was.** Leaving a venue returns to the place in the town, or to the screen, that the person came from.
- **Which worlds exist** is whatever the enabled mods declare: `millrace` and four venues
  ([design-world-venues](design-world-venues.md)).

## 9. Authorization and locked doors

Three layers, each the answer of a check that exists or is ordinary security data. What each answer is made of, request
by request, is in the [attack surface](../docs/security/Attack-Surface-Apps-THREE.md).

| Layer | Opens | Decided by |
| --- | --- | --- |
| The world grant | The exterior, every front office, the general meeting rooms | Membership of the world's user group and being staff; for a visitor, that of the visitors' group and being a customer with a verified address, and then the exterior and the front offices with an open counter alone |
| An app's authorization | That building's back office | The app's place in the user's own menu, as in the 2D apps |
| A section's authorization | A secured bay inside a back office | The section's place in that menu, and its permission |

### 9.1 The world grant

- **A user group of its own**, `THREE_WORLD_USERS`, with two things: the artifact group `THREE_WORLD` over the village's
  screens and services, and the permission `THREE_WORLD_ENTER`, which services check. Nobody has it by default except
  administrators. It is given in Admin › Access, the same place that manages every other group.
- **It hands nothing on.** The village's screens and transitions are granted by name with `inheritAuthz` N, so an app's
  service called from one is refused by the framework. A service that inherited the world grant would pass for a user
  without the app and would lose the app's row filters for everyone else. A service that reads an app's data is
  therefore never a member of `THREE_WORLD`.
- **It opens no app.** With only the grant a person can walk the exterior, enter front offices, use general meeting
  rooms they are a member of, and see closed doors. Everything else needs what it needed before.
- **Visitors have a grant of their own** (P10). `mayEnter` refuses external users, project clients and accounts without an
  organization, as before. A PASS public account (a customer, a supplier contact) is let in by the group
  `THREE_WORLD_VISITORS`, whose permission `THREE_WORLD_VISIT` and artifact group open a list of pages, transitions and
  services by name, and never that of the staff. `mayVisit` decides it: an account of its owner alone, with a verified
  address, of no household and no organization of ours. A second lock, the list `VISITS` in `script/Entry.js`, holds
  whatever is granted besides. The group is a framework user group, not a PASS site role, because the world is not a site.
- **A visitor is told less by the same transitions**, not by others: the town, a room and its state are made for them on the
  server, and the page has one switch (`village.isVisit`) for what it neither asks for nor shows.
- **Checked by the server**, on the village screen before any screen or transition under it runs, in its services, and
  later on joining town presence. One script (`script/Entry.js`) decides all of it, the menu and the boot script
  included. The venue screen, venue services and venue presence check admission to the named call.

**One exception: the counters.** Under the world grant, and without an app's, the village reads four services of Mantle that count what waits for
the person on the public site. That is no way around a grant: the numbers are the person's own, which the site shows them without any app; they are
asked for the signed-in user alone; and the table that names service, page and words is fixed in `FrontSources.js`. Their keys are `front.*`; they
stand in no layout, and the app's own readings stay behind the app's grant.

### 9.2 Doors

- **Doors come from the menu.** `script/Doors.js` works out which apps are open to the user as the App List does, from
  the menu under `/apps` as that user. So menu conditions apply, and the world grant cannot answer for an app. The
  client only draws the answer; forcing a closed door is a request for the real screen, which the server refuses.
- **Three answers:** open; shuttered, when the app is installed but not open to this user; and a garden, when it is not
  installed or is hidden from the menu
  ([what each tells the browser](../docs/security/Attack-Surface-Apps-THREE.md#what-a-door-says)). A shuttered house
  says "Not open to you" and never why, which grant or who gives it. So someone with one app sees one open house and a
  quiet street. An installation that prefers silence sets `three@locked-doors` to `hide`, and each becomes a garden.
- **The works wall** has an arch where Works Lane enters and where it leaves. Their gates are open together when any
  building inside is. When none is they are shut, and closed cells of the walk grid: a click on a house inside leads as far
  as the gate, one word stands for the works, and a path of the business leaves out a stop inside. All of this is worked
  out from the doors above (`setDoors` and `shutGate` in `js/pure/layout.mjs`); the wall has no authorization of its own.
- **Inside a house** the same rule goes on. A station has the books of those sections that are in the user's menu. One
  with no section left is a plain covered shape without a name, and so is a secured bay that is not theirs; only a bay's
  door is drawn with a lock. Sections and bays are worked out only for someone who has the app.

### 9.3 Front office, back office and the glass

The privacy window is a rule about data first and a material second. What a browser is not sent, it cannot show.

| | Seen from the front office | Seen from the back office |
| --- | --- | --- |
| People in the back | Plain figures: a position, moving or still. No identity, figure style, name or status | In full |
| People in the front | In full, under the identity rules of [§13](#13-presence) | In full, through a tinted pane |
| Back-office stations and decorations | A plain shape: its form, place and size. No title, level, color or text | In full |
| Back-office screens and signs | Nothing | In full |
| Sound | None passes | None passes ([§14.2](#142-distance-audio)) |

- **The server keeps the glass.** It cuts the room's layout to what the user may see before it is sent
  (`script/RoomCut.js`), and answers no reading of a back zone to someone without the app. Presence will send a
  front-office member only veiled records of back-office figures. A modified browser sees shapes behind the glass and
  nothing more.
- **The renderer draws it.** For a viewer in the front, what is behind the pane is drawn in one flat tone. For a viewer
  in the back, it is a mostly clear pane with a visible tint, so it reads as a privacy window from both sides. Which
  look is used follows the viewer's own authorization, not where their camera is.
- **"Things happening"** behind the glass are veiled people and static furnishings. Data-driven movement is visible only
  inside its authorized zone. An installation may set the glass opaque (*proposed*).
- **A house without a front** is the staff's alone: nobody else goes in, and the server says of its room what it says of
  one that does not exist.

### 9.4 What is secret and what is not

- **Art is not secret; layouts and state are not public.** The engine and the kits are static files, readable without
  sign-in, and show a generic accounting office. Layouts are read by the server and sent cut to the user. Everything
  that reflects data comes from services that run as the person and the app that owns them, organization filters
  included.
- **Front offices show a person their own business** (P10). A front-office decoration ("your unpaid invoices") reads
  through the PASS operation its page uses, not through the access gate: a PASS screen asks for no sign-in, so no screen
  check can guard a customer's reading, and the operation decides what a customer may see.
- **Organization.** The village runs `mantle.party.PartyServices.setup#UserOrganizationInfo` first, as the apps do, so a
  member of staff sees their organizations' state and no other. A source of an app that sets up a scope of its own, as
  Commerce does for a store's staff, makes that call itself. Rooms for an organization are offered to its members
  ([§14](#14-audio-and-meetings)).

## 10. Functional decorations

- **One access gate.** Every source is declared on the root of the app that owns the data, by a small `screen-extend`:
  its name, its service and the screen that guards it. The framework leaves out one whose screen does not open for the
  user and runs the rest in the frame of that screen, with that app's grant and row filters; one that names no screen is
  refused.

  ```xml
  <world-source name="accounting.door.bills" service="ironstone.three.DoorSources.get#AccountingBills"
          screen="Accounting/Payables/Bills" sequence="10"/>
  ```

  A name is `<app>.<place>.<what>`, where the place is `door`, `room` or `street`. The services shape an app's answer
  into readings and are never remote. A browser never supplies a service name. Acts are declared the same way
  ([§11](#11-screens-in-the-world)), and a component with an app of its own adds its sources so
  ([what waits at a door](../docs/Village.md#what-waits-at-a-door)).
- **A reading** has a key, a kind, a state, a value with its unit, the time it was made, and the screen and parameters
  that open what it counted. Its sentence is made once, on the server, and is the same on the card, in the live region
  and in the room as text.
- **Decoration kinds.** A decoration binds a reading to a *kind*, which is a data contract and a way of drawing. The
  thirteen of [the atlas](design-world.md#decoration-kinds) are built. A kind has named *looks*, such as a sling or a ruled
  book.
- **One call per space.** `ironstone.three.SpaceServices.get#SpaceState` runs each source of a room once, as the current
  user, `get#Baskets` those of the doors and `get#Readings` those of the street. Each reading has a state:

  | State | Meaning | Drawn as |
  | --- | --- | --- |
  | `ok` | A value, with an as-of time | The decoration at its level |
  | `zero` | The source answered and there is nothing | The decoration empty, tidy, with a seal |
  | `missing` | There is no such value, or a facility or an organization has to be chosen first; a note says which | The decoration absent |
  | `withheld` | This person may not read it | Covered |
  | `stale` | The source fails and the last answer is known | The last level, in a dust sleeve with a small clock |
  | `failed` | The source failed and nothing is known | A "being repaired" look; the error is logged, never shown as a value |

  BOSS's dashboard widgets distinguish the same states ([design-crosscut](../../mr-boss/plan/design-crosscut.md)). One
  failing source does not fail the call.
- **State follows the zone.** A source used only by back-zone decorations is not run for someone without the app, and
  nothing is returned for it, not even `withheld`: through the glass there is no state to draw
  ([§9.3](#93-front-office-back-office-and-the-glass)).
- **Mapping to a level.** A stack has three steps, for up to 4, up to 19 and more, and never shows an exact number. A
  status becomes a flag, a date an hourglass. The exact value is always on the label. With P6 the steps come, in order,
  from the source's own condition where it returns one, from the `WorldSourceNormal` range an administrator set for that
  reading and scope, and from the kind's defaults.
- **Two marks belong to the data, never to the business.** Stale and failed describe the *reading*. A business failure
  (a failed batch, a failed check, a bounced delivery) is an `ok` reading with its own value and look. The age of work
  is a time-left decoration. Every state and look differs from every other by shape or text, never by color alone. The
  check of a pack or a mod (P12) refuses a look that reuses the two marks.
- **Street readings are per viewer.** Each browser draws its own scene, so an exterior decoration is bound and read
  exactly as an interior one is: as the viewer, under their scope, with nothing for everyone else.
- **Each reading has its own interval.** A count is asked again after a minute, a dear one after five, and a few after
  ten. It is asked at once when a `shellCounts` push says something changed and when the person comes back from a page,
  and never while a page lies over the world or the window is not seen. What takes long to work out, such as the checks
  of the period close, is read only as one goes in.
- **Kept answers are shared per user and scope** (`Kept.js`): the organization, facility, groups, permissions, language
  and time zone are in the key, so a change of any of them counts anew. The gate is asked before a kept answer is given.
  A session narrowed for an agent or a token shares none
  ([what is kept](../docs/security/Attack-Surface-Apps-THREE.md#what-is-kept)).
- **Signs** (P6). A sign bound in `WorldSign` shows a dashboard panel's value, title and as-of time drawn to a canvas
  texture; selecting it opens the dashboard. A panel the person may not read comes back "Not available" from the report
  service, which is the `withheld` state.
- **The dome** in the town is the sky and the far limit and carries no reading. A presentation is shown on the screens
  of a venue ([§14.3](#143-venues)), to people who joined that meeting. A dashboard anywhere in the world is sign-style
  number cards only.

### 10.1 World-state services

Some state belongs to the world, not to one room: what waits at each door, how much stands at each handoff of a path
of the business, what day it is in town, the few readings on the ridge. The owning apps answer it, each for its own part, and
mr-three's own services only join what spans apps.

- **What waits at a door** is a basket on the step of each open building. A basket holds one or more parcels, each a
  count with the list it opens. The source calls the count or find service that the app's own list calls, with the same
  parameters; where an app had none, one was added to that app. So there is no second copy of a rule, and the app's
  access and filters apply. What each door counts is in the
  [building sheets](design-world-buildings.md#what-waits-at-each-door). A building where nothing countable is recorded
  has an empty step.
- **The rest of the street** comes with P6, in one call beside the baskets, in which one part that fails leaves the
  others in place:

  | Part | Holds | Read from |
  | --- | --- | --- |
  | `handoffs` | Per stop of the paths of the business the viewer may read: a count and its list | One source per stop, of the app that owns it; mr-three joins them to a path. The stops are data in the layout, so a path can gain one without engine work |
  | `jobs` | The first few unassigned items in the viewer's own queues, each with its record link | One source per app that has queues: Customer Service and Maintenance at first |
  | `day` | Whether today is a holiday for the viewer's organization, and the events of today they may read | Mantle's working schedules and work efforts |
  | `terrace` | The active organization; the month to close as an hourglass; the readiness checks not ready | Scope selection; the latest month that is over and not closed; `org.moqui.admin.ReadinessServices.get#Readiness` with `state` `notReady`, each only for a viewer it answers |

  The close checklist is not read for the street: it needs a period and runs every check. It is read in the counting
  house's Period Close bay.
- **The rules every such service keeps:**
  1. *It reads as the viewer, through the gate.* It runs in its app's frame with that app's organization, facility and
     store filters, and not at all for a building that is not open to them.
  2. *It counts and nothing else.* No write, no status change, no business rule. It decides nothing an app decides.
  3. *It opens what it counted.* It returns the app's screen and the parameters that list exactly those rows. A count
     that cannot be opened as a list is not offered.
  4. *It is checked against that list.* The specs `BasketLists` and `RoomLists` compare each count with the page it
     opens, for the same user and scope ([§19](#19-testing)).
  5. *It says why a value is absent.* It returns one of the six states with its scope and as-of time, never a bare null.
  6. *It is cheap, or it is kept longer.* A count uses the find's own total and asks for one row; a dearer one has a
     longer interval. The street call has a time budget: a part that exceeds it answers `stale` or `failed`, alone.
  7. *It depends on the owning app and the framework, not on Insights.* Insights' attention registry and flow maps are
     one app's internals; the Survey loft reads them, as any room reads its app.
- **Rooms follow the same rules.** A station reads its app's Home service where that is cheap and says enough.

## 11. Screens in the world

| Distance | What is shown | How |
| --- | --- | --- |
| Far | A summary: a number, a level, a status | Names and counts in the page, and code-built pieces from space state |
| Near | The station's card: its readings as sentences, its books, its blank slips | Page content over the world |
| Open | The real screen | The page window of [§7.2](#72-how-it-sits-in-the-page) |

- **One mechanism.** Books, signs, desks and doors all end in the page window at a real URL.
- **A station is what a person selects first**, not a single book: on a phone a book is a few pixels wide. Its card
  lists its books, readings and slips, and serves keyboard and screen reader users too. With a mouse a book can also be
  picked itself.
- **A door opens the app** for someone who may use it, and offers "Go in" second; `THREE_DOOR` turns that round. So a
  room is a choice, and opening an app takes no more steps than from the app list. Anyone else enters the front office,
  where the building has one.
- **Counters open PASS pages in a new tab** until the visitors' phase. The page is of the one site that
  `three@pass-site` names, and only while it is published; without a site the counter is closed. PASS screens are
  server-rendered pages in the site's own shell, often on a host with its own sign-in, and refuse framing
  (`frame-ancestors 'none'`). With P10, PASS names the origins that may frame it (N10), none by default and never for
  its sign-in, account security or payment pages, and a counter then opens its page in the window, with a new tab
  wherever a site does not allow it.
- **Acts with a real effect** are few and explicit. One rule governs them: an act in the world may travel, open a
  screen, start a draft, or change the person's own reversible state. Anything that posts, pays, approves, receives or
  ships is finished in the real form. Each act is declared as a source is, on the root of the app that owns it, with its
  service and the screen that guards it (N19). It runs as a change in that app, so a user who may only view the app is
  refused, and the service makes its own permission checks. The village screen's one `act` transition
  looks it up by name and checks that it is one of the house it is done in. mr-three holds no business rule.
  The first acts are in [the atlas](design-world.md#acts-with-a-real-effect).
- **Create.** A station with `create` shows a blank slip for each `quick-create` entry of the app's shell
  providers that `org.moqui.ui.ShellServices.offer#QuickCreate` offers the viewer. Selecting one opens that
  entry's own screen in the window.
- **Small panels in place.** A notice board or a room's sign may show a panel screen (the tray's Today, a room's roster)
  in a float or a small anchored panel, using `m-dynamic-container` as the tray does. A link inside one opens the page
  window, which is what the village wants.
- **Not done: DOM in 3D perspective.** Projecting live screens onto surfaces with CSS 3D transforms blurs text,
  breaks focus and input on phones, and makes a working screen worse. A screen in use is always flat and framed.

### 11.1 Specialist stations and Assist

The seven specialists' briefs are in `mod/cast/<name>/AGENT.md` and are never served. Tallystick, Counterfoil and
Touchmark stand in the first three rooms, and the Brass Swallow and Hai Ikthiss in the street, each with a card and
links to ordinary screens. Since P11 staff can ask all seven
([who can be asked](../docs/Village.md#who-can-be-asked)); what follows is the design that was made before.

A specialist's station then gets an `agentId` binding (*proposed*) beside its ordinary links. The directory and the
world resolve **Ask** through the same authorized place. It reuses Assist's list of offered agents and its choice of an
agent for a new conversation. A small shell function must open the drawer at an offered specialist with the station's
context, and agents must be offered per user (N18): today every agent of the drawer is offered to everyone who may use
Assist. Each definition points its `instructionsLocation` at its brief. Assist resolves the requester's Constitution for
each new run and keeps its snapshot through a pause. Read and navigation tools run as the viewer. Zone and source grants
are checked again when a conversation is resumed away from the station. A PASS record needs a site-scoped read adapter
or a link into the real page. Local speech poses reflect the viewer's conversation only. A mod declares a specialist by
a `station.json` beside its brief. [Cast, bindings and limitations](design-world-agents.md)

## 12. Movement, camera and physics

- **Camera.** High third person, behind and above the figure. Its pitch follows its zoom: about 12° close by, 15° at
  12 m, 40° at 45 m and 60° far out, like a map. With one steep pitch the skyline would be out of view from any useful
  distance. A drag turns it freely, and buttons and the Q and E keys in steps of 45°. It keeps out of houses and comes
  nearer or rises where it must, and what hides the person fades. A wall is built and fades from corner to corner, and
  does so also where it hides the ground within 5 m before them. Interiors have no roof and low near walls, and are looked
  into from above, at 34° to 56°.
- **One finger** turns the view, and pulls it nearer and farther. That it moves the view over the ground instead, as on a map, is
  built to be compared with it on a phone, each with and without the stick, and is offered with the measurements alone
  ([`?measure=1`](../docs/Village.md#the-page-over-the-town)). Moved so, the view goes at most 8 m and 0.8 of its distance from
  the person, fades nothing for them once they are out of the picture, and comes back as they walk.
- **Moving.** Click or tap a spot to walk there (A* on the walk grid, then smoothed); click a house, a station or a
  thing to go to it and use it; arrow keys or WASD, or a touch stick, and later a gamepad. A person walks at 2.1 m/s and
  runs at 5.2. A way longer than 40 m is cut short with a brief fade, unless the person chose to walk it (`THREE_WALK`).
- **Fast travel.** The palette, the map, the small map and the list of all places move the figure; so does any
  navigation that changes the route ([§7.2](#72-how-it-sits-in-the-page)).
- **Keys.** While the world has focus its keys are a `moqui.keymap` scope
  ([the keys](../docs/Village.md#using-the-town)); with a window open the keys are the screen's, as they are today. Esc
  closes what was opened last, and asks where something was typed ([§7.2](#72-how-it-sits-in-the-page)).
- **The guide line.** Tracking an item in the HUD draws the walk-grid path from the figure to the item's door or
  station as a dotted ribbon on the ground, redrawn when the figure leaves it. A guided walk is drawn as
  a path of the business is ([§7.5](#75-the-hud-and-the-minimap)), with a numbered plate at each stop.
- **Doors.** Walls and doors are closed cells of the walk grid. A figure that reaches a door it may use is moved to the
  door's far side with a short fade; the door itself does not animate open, so there is never an open doorway to draw,
  see through or hear through. Entering a building from the street is the same act, with the interior loaded during the
  fade.
- **Collision** is the walk grid, in cells of half a metre: a figure cannot enter a blocked cell or a closed area, pass
  shut gates or climb the ridge. No physics library is needed for walking.
- **Physics** (Rapier) is later, for the comical life of a space: props that are carried, stacked, dropped and knocked
  over without harm. It is loaded only in spaces that have such props, runs at a fixed step, and is local to each
  browser at first: what one person knocks over, others do not see fall. Sharing it is later still, and optional. Until
  physics comes, each room has one comic motion of its own.

## 13. Presence

Seeing other people needs each browser to send its position and receive the others', several times a second. It comes
with P7.

- **A small general `room` family on `/notws`, in the framework** (N1). It is one more family beside `watch` and `form`,
  its templates, and any add-on can use it. mr-three needs no crate for it, so it runs on the packaged server, and the
  installed desktop and mobile apps need no new socket path.
- **It cannot crowd out a call.** Each member has a slot for the latest snapshot, and a new one replaces one not yet
  sent, so positions never fill the queue. A full queue drops presence-like frames anyway; only a notification that
  finds it full closes the socket, and a call survives that for a minute.
- **Admission is a service's answer.** A service that the component names in the conf admits a person to a place for a
  minute at a time, and answers whether they are shown, how they look, and which zones they enter and see in full. A person who
  loses an app so stops receiving its back room within a minute. The framework itself refuses who is not that person: an agent, a key
  of one use, a presenter, an administrator who signed in as them.
- **Rooms.** A presence room is a space of a world instance ([§8.4](#84-worlds)). The town's exterior is one
  room and each interior is one; each venue instance has its own. Joining a room of the town needs the world
  grant ([§9.1](#91-the-world-grant)); joining a venue's needs the right to join its call.
- **Short messages between people.** Besides positions the family carries small typed messages to the others in a room
  (N11): the built-in ones are *point* (a marker on a place for a few seconds), *follow* (an offer to walk together and
  to open the same screen), *knock* (a request to the members of a meeting room), an emote, and the counter bell's flag.
  A mod sends its own through `api.net`. The server stamps the sender, limits size and rate, and delivers by zone
  exactly as it delivers positions: a message sent in a back zone reaches only those authorized for the app. The counter
  flag is the one message that crosses the glass, front to back, and it carries no identity.
- **Two audiences in an interior.** Each member is in the front zone or the back zone, and the server admits a
  position in the back zone only from someone authorized for the app. A member authorized for the app receives
  everyone in full. Anyone else receives front-zone figures in full and back-zone figures veiled: a position and
  a moving flag under an identifier that changes at each crossing, at a lower rate, with no user, name, figure or
  status ([§9.3](#93-front-office-back-office-and-the-glass)).
- **Being shown is a choice** of the person alone, asked at first: in the streets and in the houses, in the streets only, or nowhere.
  With the first they are seen at the house of the app they have open; with the second nobody sees them while any app is open, and the figure stays where it stood. **Who is not
  shown somewhere is told of nobody there**, nor is who stands in a zone of anybody who may not know of it, so nobody watches unseen, and can neither listen nor speak ([§14.2](#142-distance-audio)).
  Presence is never written to the database, never reported, and never counted per person.
- **Identity.** Staff have the names the framework's own rule gives each viewer: in full within an organization, the username across
  two, and none where they may not know it, which reads *Someone*. An external user (P10) appears to everyone as
  "Visitor" unless they turn on `THREE_SHOW_NAME`, which shows the first and last name recorded on the person of their account,
  always with the word that they are one and a paper tag over the head, which no look can take away. There
  is no other name to enter. A visitor sees staff as unnamed figures unless they share a call or a chat with them, as
  the framework's own rule for presence has it. The server writes the name into each record; a browser never supplies
  one, and a visitor's user is not in the records others receive. A visitor is told nothing of who is behind the glass, and is
  told that they are seen from there.
- **Who moves the figure.** The browser does, and reports; the server relays. The server sets the identity (user,
  name, and the look they chose, six ids of a fixed list), limits the rate and the size of what a browser sends, and refuses
  positions inside a zone that is closed to that user. Nothing of value depends on a position, so this is enough.
- **Rates.** A browser reports while its figure moves and sends a heartbeat while it stands. The server sends each
  member about five snapshots of the room a second: a compact array per figure (id, x, z, heading, animation). Browsers
  interpolate between snapshots.
- **Limits.** 50 figures shown per space, the nearest first, with a count of the rest; the same number as the media
  server's legs per room. Far ones are the crowd of [§15](#15-assets).
- **Not there yet.** A sign that somebody has the same screen open: a member's frames say where they stand and nothing of what they read, so
  the offer to who walks with somebody is of the door or the station they stand at. To sit down on a bench: a figure that is told to sit is drawn so,
  and the walker has no such state.
- **One tab, one figure.** Each tab of a user is there by itself, by an id that lasts a visit, and has the first four characters of its random id as a label where somebody sees two of them. Two with a block of
  the chat between them do not see each other.
- **Status.** Away, do not disturb and in-a-call show on the figure, from the `userStatus` pushes that chat already
  sends; one whose status is invisible is not shown.
- **Cluster.** Nodes exchange a room's snapshots only when both have people in it, on a cluster topic of the family. On
  the Postgres `notify` transport, which may keep messages in the database, people see only those on their own node.

## 14. Audio and meetings

### 14.1 Meeting rooms

- **A village meeting room is a chat room.** `WorldRoom` binds a room place to a `ChatRoom`; its meeting is that
  room's `CallSession`. Someone in Comms' Calls screen and someone who walked through the door are legs of the same call
  on the same media server. Who may enter is who may join that room's call today.
- **Only bound rooms have doors.** A place with no `WorldRoom` row draws no bracket and no door. mr-three seeds the two
  general rooms; an administrator binds the rest.
- **Kinds of room.** General rooms are chat rooms seeded by mr-three whose members are those with the world grant:
  membership is explicit, follows the grant, and the rooms are bound to a record, so an external account cannot read them. The village's
  administrators moderate them.
  A building's front room is a room for that app's people. A room for an organization is offered to its members;
  binding it to the organization's party record as a record room is the likely form (*unverified*).
- **Walking in** joins the call (`org.moqui.call.CallServices.join#Call`, or starts it when nobody is there), with
  microphone and camera off: a click on a door must not put someone live. It first shows who is inside and the devices, and only *Join* joins.
  Starting by a door rings nobody (`quiet`).
- **Who is inside.** `get#Call` lists participants. Those with a figure in the room are shown where they stand; those
  who joined from 2D or by phone have a plaque and a roster entry, so nobody in the meeting is invisible. Everyone's
  camera picture shows, on the plaque or over the figure. Each leg of the call is one there, so a second window or a phone of a
  person has its own; what is counted is persons.
- **The door sign** shows free or in session and how many are inside, to people who may join, from `get#RoomCalls` and its push to members.
  To others it is a shut door that says nothing of the call. They can knock: who of ours is inside is told their name and answers in words, which lets nobody in.
- **Encrypted meetings** work unchanged, since the browser decrypts a track before it plays it. Recording and captions
  follow the meeting's own rules.
- **One call per page.** `moqui.call` holds a single call. While one rings or goes on, the voices of the town are silent, and
  who listened to them hears them again after it.

### 14.2 Distance audio

- **Every enclosure is its own sound space, completely.** All the streets are one. In a house each zone that a person may enter
  (the front office, the back office, a secured bay) is one of its own. A meeting has none, as it has its call. Nothing passes a
  wall, a door or the glass in either direction; there is no muffling or partial sound.
- **It is no call.** The places of [§13](#13-presence) say at each turn, and with each step over a border, who may hear whom, by where the
  *server* has everybody: both are shown, in one space, told of each other, with no block between them and in no call. An engine
  of its own in the media server passes a voice on only then
  ([WebRTC, Voices in a place](../../../../../docs/interfaces/WebRTC.md#voices-in-a-place)). So there is no host, and no way
  for a recording, captions or an agent to reach a voice. There is no row, no line in the log and no status, as a space call that deletes its rows would still
  leave them in the database's log and its backups.
- **One connection a page**, from the first press to the last and through every door. A new one at each door would leave a trail of times at a TURN
  server that logs, and more silence.
- **A person's choice.** Listening and the microphone are both off at first and are two choices. Listening goes on by itself
  behind a door; the microphone is on only for the space it was pressed in, and goes off as an app opens and as a call rings. A figure shows whether
  its person listens and has the microphone on.
- **Volume alone.** The server sends a page the eight nearest who talk. The browser sets each one's volume from the distance between figures
  (full within 3 m, silent from 15 m), on its audio element, or through a WebAudio gain on an iPhone, where a page cannot set an
  element's volume. There is no stereo pan: sound played through WebAudio can escape a browser's echo
  canceller, so panning waits for a test with loudspeakers.
- **What that means for privacy, stated in the UI.** Distance only sets the volume, and a modified browser can hear
  the whole space. So the panel says "anybody in this place can hear you, however far away they stand", and private talk belongs in a meeting room.
- **Limits.** 50 people with a line in one space and 100 lines on a server, both settings of the framework. There are voices on one server only: with another live
  member of a cluster nothing offers them.
- **Later: a range kept by the server** (N5). It has the positions, so it could leave out who is too far away. That
  would make range a real boundary.

### 14.3 Venues

A venue is a world of kind `venue` ([§8.4](#84-worlds)), instantiated for one chat room. Its meeting is that room's
call, so everything in [§14.1](#141-meeting-rooms) holds: 2D and 3D participants are one meeting, and those without a
figure have a plaque. [The atlas](design-world-venues.md) describes the four. All are built, the Clock-face room first,
since it has both a screen wall and a board wall.

- **Binding.** A `WorldRoom` row with a `worldId` in place of a room place. A door in the town bound to such a
  room travels to the venue. So does "Join in 3D", an `ext-action` mr-three adds to the call window and to a
  calendar event's join action through the shell's `meetings-source`.
- **Admission is the call's.** Any signed-in user who may join the call may enter its venue; the world grant is not
  asked, because a venue shows no app and no town. Its sibling screen, services and presence check the named room's
  venue binding and call admission. A guest who joined by `CallLink` has no `/qapps` session and stays in the ordinary
  call page, shown in the venue as a plaque.
- **Sound** is a meeting room's: everyone hears everyone. A venue goes on drawing while a page lies over it.
- **The big screen follows the call's stage.** A place of kind `screen` shows what the stage has: a shared screen or
  browser as video, painted onto a canvas, a whiteboard as its picture, a followed screen as a card with "Open here". With an empty
  stage it shows the active speaker's camera, else a title card drawn to a canvas. All screen places of a venue show the
  same.
  - The browser already receives the track as a call member. A shared screen has one encoding, so there is no smaller
    picture to ask for: the wall turns the track on while a screen is in view and off when none is. The hook for the
    wanted video on `moqui.call` is N15.
  - Selecting a screen opens the same track flat in the page window. That is where it is read; the texture on the wall
    is a sign ([§11](#11-screens-in-the-world)).
  - Presenting, following the presenter, raised hands, the laser and ink are the call's own. Nothing new is captured,
    and the presenter keeps working in their page window.

- **Meeting furniture** (roster, recording, agenda, time left, speaking order, notes) reads `get#Call`, the call's
  recording state, and the calendar event or `CallLink` bound to the room. The speaking order is the one new piece of
  state: a list kept in the presence room for the life of the call, never stored.
- **Limits.** `max_legs_per_room` is 50 and there is no listen-only role, so a hall or theatre holds 50 in all.
  At most 16 of their cameras are received at once (9 at Medium, 4 at Low): who speaks, who has a hand up, then the nearest.
  An audience beyond that needs a receive-only role and a higher limit for it (N12).
- **The board.** A place of kind `board` binds to a [whiteboard](../../../../../docs/tools/Comms.md#whiteboards) of the
  room, which the framework has as a wiki page type with co-editing. The wall shows its saved picture first, and the live one while
  somebody is near and looks at it. The bundle paints a board onto a canvas it is given (N13), which is a `CanvasTexture`.
  Editing is in the page window, and drawing on the wall itself is a later step.
- **The dome** of the town shows nothing. A town-wide presentation is given in the cliff theatre, to people who chose
  it.

## 15. Assets

- **Built in code:** the houses and landmarks with their emblems, streets, land, water, trees, sky, the rooms' shells
  and trade pieces, the decorations and the cast. A small parametric builder makes a house from its `build` entry in the
  layout. So each fits its lot and door, mods' houses come from the same builder, and there is nothing to download.
- **From CC0 packs:** people, furniture and goods, of KayKit's. The figures are stocky, match the furniture, and share
  one skeleton and one set of clips. The sources and what was not taken are in
  [the atlas kit selection](design-world.md#kit-selection).
- **The pipeline** (`build/kits/`, Node, by hand; [its guide](../build/kits/README.md)):
  1. Fetches each pinned source and checks its SHA-256. It refuses a source whose archive has no CC0 text: a creator's
     name is not enough, since a creator can change the license. Source archives are not committed.
  2. Takes only the pieces listed.
  3. Maps their colors to roles of the palette through a table checked by eye.
  4. Scales to metres, joins and compresses with meshopt into one `.glb` per kit.
  5. Writes the index (pieces, sizes, hashes) and the notices with each creator and license.
- **A kit holds geometry and palette coordinates only.** The palette is one small image, drawn from `kits/palette.json`,
  that code-built and kit pieces share, so one file recolors the town and all scenery draws with one material.
- **Kits.** `people` (five bodies and a distant one of each, with idle, walk, run, sit, wave, hold, point and reach), `furniture`, and `street`
  (stalls, a fence, a fountain, a well, most of them Kenney's), which no scene uses yet. Figures are cloned with their
  skeleton. A look is a body, a coat, skin, hair, a hat and a cloak
  (`kits/figures.json`): the palette columns of the body are rewritten, and hats and cloaks are built in code. The nearest
  few others are such figures, as many as the place leaves calls and triangles for; the rest are one crowd in one mesh, written anew for each
  picture (`js/crowd.mjs`), with a third of the triangles for who is over 22 m away.
- **Limits**, checked by the pipeline and by specs: 2,500 triangles for a house, 4,000 for a landmark, 6,000 for a near
  figure, 1,500 for a distant one, 500 for a prop unless its entry says why, one material, and 4 MB for all kits, which
  are committed.
- **Serving.** `/threestatic/kits/<kit>.glb?v=<hash>` goes out as `model/gltf-binary` and is kept for a year.
- **Sound**: the effects of the town are made in the browser (`js/sounds.mjs`), with no file. One that has a file is `.mp3` or `.webm`, since `.ogg` is not served; the sources are in the
  [implementation plan](impl-initial.md#61-sources).
- **With theme packs** ([§16](#16-theme-packs)) a kit belongs to a pack, whose `kits/<kit>.json` is the pipeline's piece
  list. Layouts never name a kit.

## 16. Theme packs

A theme pack is how a world looks and sounds, as data. It holds no script. Millrace has one look today: palette colors
only and no textures, with the palette in `kits/palette.json` and the light and the looks in the engine. The format
below comes with P12, when others may bring a pack. A pack lives in a mod, at `mod/<modId>/theme/<themeId>/`, and
follows the conventions of the Shop theme package ([Themes](../../../../../docs/ui/Themes.md)): a manifest, typed
settings with a schema, locales, and assets named by digest.

| File | Holds |
| --- | --- |
| `theme.json` | `{theme, title, schemaVersion, vocabulary, extends, kits, tiers}`: the pack's identifier, the piece vocabulary version it maps, the pack it extends, its kits, and what each level of detail drops |
| `palette.json` | Named color roles (stone, wash, wood, water, ink, roofs by district), the state colors and the colors of the paths of the business, which `LOOKS` of `js/pure/paths.mjs` has today. The palette image is drawn from this file, so a recolor is one small image and no kit is reprocessed |
| `materials.json` | Per role: flat or textured, a pattern, roughness |
| `pieces.json` | Vocabulary piece → a builder of the engine, or a kit and node, with a fallback piece |
| `marks.json` | The emblem glyph of each building, the seven action marks, the six state looks, as sanitized SVG paths drawn to canvas textures and reused by the HUD and the directory |
| `decor.json` | Per decoration kind and look: the unit piece, the container, default steps, the cap, the motion on change |
| `light.json` | Sun direction and color, ambient, fog, the dome's treatment, by day and evening and per level of detail |
| `sound.json` | Ambience loops and a cue per event name. Every entry is optional |
| `figures.json` | Bodies, the clip map onto the shared skeleton, cosmetics |
| `chrome.css` | World-mode CSS variables: the window frame, label face, the HUD, and the small map's colors. It reads the shell's own scheme variables, so the framed screen keeps the person's light or dark choice |
| `settings.schema.json`, `settings.json` | What an installation may adjust, typed as Shop settings are (`color`, `image`, `text`, `enum`, `boolean`, `number`), and the defaults |
| `locales/<locale>.json` | Texts the pack owns |
| `kits/<kit>.json` | The pipeline's piece list for each kit ([§15](#15-assets)); the `.glb` files are in the mod's `static/kits/` |

- **The vocabulary** is the list of piece identifiers and decoration looks that layouts may name. `mod/core`
  owns the common ones (walls, doors, desks, books, the kinds' default looks); a world's mod adds its own
  (`sling`, `ruled-book`). A pack *fits* a world when it maps everything that world's layouts name.
- **`extends`.** A pack may extend one other and replace whole files or single entries, to a depth of four.
- **One pack ships**, `millrace`, the art direction of [the atlas](design-world.md#2-art-direction). On the Low level it
  drops the clouds and what is far, so it needs no plain twin. A second pack is made when someone wants another look.
- **Nothing differs by color alone.** Every state, mark and look differs from every other by geometry or text, and the
  state and path colors stay distinct in grayscale, which is checked on the pictures.
- **Settings an installation changes** (accent color, a banner or logo image, the town's name, the clock face)
  are values against the pack's schema, kept at `dbresource://three/theme/<themeId>/settings.json` with
  revisions. An uploaded image is an asset by digest, as in the Shop package. The art itself is not edited in
  the installation.
- **Choosing.** A world lists the packs that fit it and names its default. An installation may set another default. A
  person chooses with `THREE_THEME` among those that fit.
- **Validation.** `ironstone.three.ThemeServices.check#Themes` (*proposed*): the manifest and every file against their
  schemas; every vocabulary entry mapped or given a fallback; each kit within its budgets; assets present at their
  digests; SVG marks cleaned with `ec.resource.theme.sanitizeSvg`; the grayscale rule above. One bad pack is reported by
  name and the others load.
- **Served** as any art is ([§9.4](#94-what-is-secret-and-what-is-not)), with no state in it.
- **Later.** Uploading a whole pack into an installation, with draft and pinned release as Mantle keeps Shop
  themes. Nothing in the format prevents it, since a pack is only data.

## 17. Mods

A mod adds to the world: a building, a venue, a character, a kind of decoration, a walk, a look, an act. It is a
directory in a component, read by mr-three. mr-three keeps its own content in that layout, so the interface an add-on
uses will be the one the town runs on. Finding mods in other components, enabling them, lots, patches and the frozen
interface come with P12; until then mr-three reads its own directories by name.

### 17.1 The directory

```text
mod/<modId>/
  mod.json            the manifest
  world/              one layout per space, with a world.json     (§8)
  patch/<space>.json  additions to another mod's space, in its slots
  room/<app>.json     station groupings for a generated room     (§17.3)
  theme/<themeId>/    a theme pack                               (§16)
  <specialist>/       AGENT.md and station.json                  (§11.1)
  walks/<walkId>.json a guided walk: stops, sentences, places
  static/             all that a browser may fetch: js/, kits/, audio/, img/
```

- **Found by scanning.** At start, and when a component is deployed, `ironstone.three.ModServices.load#Mods`
  (*proposed*) walks `ec.factory.getComponentBaseLocations()` and reads each component's `mod/*/mod.json`
  through `ec.resource.getLocationReference`. Components load in dependency order, so a mod sees the mods it
  requires. A manifest that does not parse, requires something absent, or names an unknown API version is
  logged by name and left out; the rest load.
- **Inert without mr-three.** A `mod/` directory is files nobody else reads. A component may ship one without
  depending on mr-three, as long as its services do not call mr-three's. One that does declares the
  dependency in `component.xml`.
- **Only `static/` reaches a browser.** The component mounts it as `devstatic` and `threestatic` are mounted, so types,
  caching and path safety are the framework's. (`ec.web.sendResourceResponse` would keep a file for a day and give an
  `.mjs` a type browsers refuse.) Manifests, layouts, station files and packs are read on the server and returned as
  data, and Assist reads each role brief through its definition.

The manifest:

```json
{
  "mod": "acme-fleet", "title": "Fleet yard", "version": "1.0.0", "api": 1,
  "requires": { "mods": ["core", "millrace"], "components": ["acme-fleet"] },
  "optional": false, "static": "/fleetstatic",
  "actions": { "fleet.act.claim": { "places": ["station"], "confirm": false } },
  "lots": [ { "world": "millrace", "district": "water", "house": "staff", "app": "Fleet", "space": "fleet" } ],
  "client": ["js/fleet.mjs"]
}
```

### 17.2 Scripts

**On the server a mod is its component.** It has services, entities, SECA and EECA rules, scheduled jobs and the whole
of `ec`, in the component's ordinary directories. What the world may reach of it goes through the access gate of
[§10](#10-functional-decorations):

- *Sources* are `world-source` entries on the root of the component's own app, each with its service and guarding
  screen, named `<app>.<place>.<what>`. One of the place `door` is what waits at that building's door
  ([§10.1](#101-world-state-services)). A building without one has an empty step. A source without a guarding screen is
  refused.
- *Acts* are declared the same way ([§11](#11-screens-in-the-world)); the manifest adds only which places offer one and
  whether it asks first. The browser sends the act's name and the place; the server finds the service.
- A mod that needs to remember a little without an entity of its own uses `WorldModState`
  ([§8.3](#83-installation-state)) through `ironstone.three.ModServices.get#State` and `store#State`.

**In the browser a mod is an ES module** listed in `client`, loaded when a world that uses the mod is entered.
It exports one function and receives the API:

```js
export default function (api) {
  api.decor.define("fleet.keys", {
    kind: "pegs",
    create(node, look) { /* build three.js objects under node */ },
    update(reading) { /* {state, values, asOf, scope} */ }
  })
  api.on("place.select", "fleet-board", place => api.act("fleet.act.claim", { place: place.id }))
}
```

| Part of the API | Gives a mod |
| --- | --- |
| `api.THREE`, `api.node(space)` | three.js itself, and a scene node of its own in each space. A mod builds what it likes under its node |
| `api.decor.define(look, def)` | A renderer for a decoration kind or a new look of one. Its declaration (values, states, directory sentence) is in the manifest, so the directory can read it |
| `api.on(event, [place], fn)` | `world.enter`, `space.enter`, `space.leave`, `place.near`, `place.focus`, `place.select`, `reading` (a source changed), `route`, `presence.join`, `presence.leave`, `call.state`, `tick` (budgeted, and skipped when the world is idle) |
| `api.source(name)` | The viewer's latest reading of a source, with its state |
| `api.act(name, params)` | Runs an act on the server as the viewer |
| `api.open(path, params)`, `api.travel(place)` | The page window at a screen under the apps root; fast travel |
| `api.label`, `api.panel`, `api.toast` | A focus label, a small anchored panel holding a panel-archetype screen, a brief notice |
| `api.hud.slot(name, component)`, `api.hud.marker(layer, items)` | A component in a named HUD slot; a marker layer on the small map ([§7.5](#75-the-hud-and-the-minimap)) |
| `api.ask(agent, context)` | Opens Assist at one of the mod's specialists (N18) |
| `api.prefs`, `api.state` | The person's preferences in the mod's own namespace; `WorldModState` |
| `api.net.send(type, data)`, `api.net.on(type, fn)` | Short messages to the others in the space, by zone (N11) |
| `api.figure` | Emotes, poses and cosmetics registered for figures |
| `api.audio.cue(name)`, `api.physics` | A sound cue from the pack; later the physics world, in spaces that load it |

- **The glass holds.** A mod gets readings only through the access gate, which runs a source only for someone who may
  open its screen, and its messages are relayed by zone. So a mod cannot leak a back office by accident. Its own service
  can return anything to its own module, as any component's can; that is the component's responsibility
  ([§17.4](#174-trust-enabling-and-versions)).
- **Every kind has a text twin.** A decoration kind without a directory sentence fails validation, a walk is a
  list in the directory, and a HUD slot's content must also be reachable from the tray or the directory.
- **One mod's failure is its own.** A client module that throws while loading or in a handler is logged with the mod's
  name and turned off for that page; the world goes on without it. A source or act that fails affects its own decoration
  alone.
- **Budgets.** A mod's kits and modules count against the budgets of the spaces they appear in
  ([§5](#5-rendering-core)); validation adds them up.

### 17.3 Lots, slots and generated rooms

- **Lots.** The town's exterior declares six spare lots, A to F, each with a district, a place, a size and a front. A
  mod's `lots` entry asks for a district and a house type for one app. `load#Mods` assigns the first free lot that fits,
  in mod order, and an administrator may pin an assignment in the mod's settings. A mod with no free lot is listed in
  the directory's Other apps and logged. A building comes from the same builder as the town's own houses, with the mod's
  emblem and the app's title.
- **Conditional buildings.** A house whose app is not installed is a garden. The Drawing office (Dev AIDE) and the Model
  shed (the gallery) have their own numbered places on the plan and are such houses. Marble's coach house is the first
  building a mod sets on a lot, a market one.
- **Slots.** A space declares the areas where others may add ([§8.1](#81-layout-documents)). A `patch` adds a
  station or a decoration to a named slot. Two patches wanting one slot are placed in mod order, and the one
  that does not fit is logged and left out.
- **Generated rooms** (P6). `ironstone.three.LayoutServices.generate#Room` (*proposed*) makes an interior for an app
  that has none. It reads the app's menu as an administrator has it, the optional `room/<app>.json` (stations, the
  sections each holds, the readings bound to each, in work order), and the house type. It places the stations clockwise
  on the shared floor, the Home desk at the centre, the index cabinet and Settings by the exit, and a front strip when
  the app has a PASS counter. With no grouping file it makes one station per top-level section. The result is an
  ordinary layout document. The [building sheets](design-world-buildings.md) are the grouping files for the 18 staff
  rooms nobody has furnished by hand.

### 17.4 Trust, enabling and versions

- **A mod is component code.** It is installed by whoever installs components, runs with what any component runs with,
  and is not sandboxed on the server or in the browser: `/qapps` runs any script of its own origin, and a component's
  client code is already fully trusted. A user never uploads a mod. This is the same trust as `screen-extend`.
- **A theme pack is not code**, which is why an installation may adjust one and may later upload one.
- **Enabling.** Village settings, for an administrator, list each found mod with its component, version, state and any
  load error, and enable or disable it (`WorldModSetting`), with a record of who did. mr-three's own mods are on by
  default; `core` cannot be turned off. A mod that declares `"optional": "user"` (a pet, an alternate ambience) also
  appears in each person's village settings (`THREE_MODS`).
- **Versions.** `api` is the interface version a mod was written for. The interface is version 0 and internal while
  mr-three's own mods are its only users; it is frozen as version 1, documented under `docs/`, and offered to other
  components with P12 ([§21](#21-phases)). A mod naming a version the engine does not offer is left out with a logged
  reason.
- **Tests.** A mod's layouts, patches, packs and manifest are checked by the same validation specs as
  mr-three's, in the mod's own component.

### 17.5 The built-in mods

`millrace` and `cast` have their directories, with the layouts and the briefs in them. The rest is planned.

| Mod | Holds |
| --- | --- |
| `core` | The piece vocabulary, the seven marks and six states, the decoration kinds and their default renderers, the common fittings (approvals bell, room sign, blank slip, counter flag, notice board, map table), the meeting furniture, the HUD's standard slots |
| `millrace` | The town: its exterior, the three furnished interiors, the room groupings for the rest, the guided walks, the pack `millrace` |
| `cast` | The seven specialists |
| `venues` | The four meeting worlds and their packs |
| `lot-dev-aide`, `lot-gallery`, `lot-marble` | One building each, present with its component |

## 18. Clients

- **Browsers.** The policy on `/qapps` allows scripts of its own origin, WASM, and workers. That is all the village
  needs. A script from another host or from a blob URL is refused, so mr-three serves everything itself.
- **Desktop and Android.** The Tauri clients show the server's own `/qapps` in app windows under the server's policy
  ([Mobile-Desktop](../../../../../plans/archive/Mobile-Desktop.md)), so the village should run there as on the web.
  That, and WebGL 2 in CEF and in Android WebView, is *unverified*. The bundled shell has a strict policy and a list of
  libraries it may load; mr-three is not added to it, and a viewer on a screen the bundled shell would draw opens in an
  app window.
- **Target devices.** The Mac desktop first, in the browser and the desktop app, then Linux and Android. Other systems
  and browsers rely on what the community reports.
- **Phones.** Touch controls, the Low or Medium level, the window as the full screen. The village is meant to be usable
  on a phone (a real one is *unverified*); long work in a screen is better outside world mode, which one tap leaves.
- **Terminal and print.** The directory for the village; each viewer's text twin.
- **External users** (P10). A PASS public account with the world grant signs in at the village on a host that serves
  `/qapps`, the static mount, `/notws` and call signaling. PASS hosts refuse framework routes, so an installation that
  exposes only PASS hosts must also expose the village's, and a village at an edge node needs presence and media there
  ([§23](#23-open)). What the `/qapps` shell shows a user whose only app is the village (an empty tray, no palette
  sources) is *unverified* and is checked before any external grant is given.

## 19. Testing

Under the two suites of [Build-Test](../../../../../docs/Build-Test.md). What each kind of check guards:

- **Server specs** (`test/`): who may enter and what each kind of user is sent; the doors for users with and without an
  app, and with `hide`; that an app's service called from the village is refused, and that a user whom the app's filters
  limit gets the app's own count; the glass, by a search of the whole answer; each state of a reading, with a source
  that fails; that every section, reading and page a room's layout names is there; the viewers' data and the packer.
- **Client specs** (`test/client/`): the pure parts of the engine, which have no WebGL in them (layouts and their
  checks, walk grid, path finding, camera, builders, looks, the map's shapes), and the pages offline. A few draw the
  town, the rooms and the kits in software and count calls and triangles. Software WebGL 2 is on for the test client
  alone, whose browser has no GPU.
- **No sweep.** Each village page is rendered once in `qvt` and, where it has a text of its own, once in `tui`, with all
  checks on that render.
- **Acceptance** (`test/acceptance/`, run only when asked or when changed): the walks through the town and the rooms by
  pointer and by keyboard; the viewers on their host screens; every basket and reading against the list it opens;
  pictures to judge by eye.
  Two browsers see each other walk, with a changed script in the front (`TwoPeople`), hear each other (`TwoVoices`), and meet (`Venue`).
- **To come with mods:** the scan finds a mod in another component and leaves out a broken one by name; only
  `static/` is served; a source without a guarding screen is refused; a patch outside a slot is refused; lot assignment
  is stable; a generated room validates with and without a grouping file; a pack that fails the grayscale rule is
  caught.
- **The budget** is in `test/budget`. The built libraries are checked by the standard JavaScript build.

## 20. Framework and data needs

What the framework, Mantle, BOSS and PASS must gain, where each stands and which phase it blocks is the table of
[the implementation plan, section 8](impl-initial.md#8-what-other-repositories-must-gain). The framework gains what
THREE needs where the piece is small, and reusable where it can be. The libraries, art and engine stay in mr-three.

Built are the needs of what is built: model files (N3), the framed page (N14), software WebGL for the test client (N16),
the app services of the first three rooms (N17) and the access gate for readings (N19); the `room` family with its short messages (N1, N11), and in it the
voices of a place, which took the place of the space call of N4; a room's call started quietly and told to its members (N4, N6), a board painted onto a canvas (N13)
and the hooks on `moqui.call` (N15). N7, navigation inside an
embedded screen, is not needed: a link in a small panel opens the page window. What the others have to do:

| # | Need | Shape | Done when |
| --- | --- | --- | --- |
| N2 | A slot for a layer in the shell's root, and a "shell is ready" hook | Optional; the boot script does without | — |
| N5 | Audio by range in the media server | For the voices of a place: whom a page may hear is cut by distance in `crates/moqui-host/src/notws/room/voice.rs`, where it is only ordered by it today. For calls: an audio "wanted" set beside the video one in `crates/moqui-rtc/src/sfu/peer.rs` | Somebody out of range receives no packet of the voice |
| N8 | Positions and sizes for facility locations and placed assets | A companion entity to `mantle.facility.FacilityLocation` in Mantle with position, size and rotation; the same for an asset's place in a facility | Defaults are generated from identifiers; edited values are kept |
| N9 | A 3D model as product content | A `ProductContent` type for a glTF model in Mantle | A model is uploaded and served with the product's access rules |
| N10 | PASS pages framed by the village | Allowed frame origins as a `pass` attribute, in the pattern of `preview-frame-origins` | A counter's page opens in the window for a named origin and refuses every other framer; sign-in, account security and payment pages refuse all |
| N12 | An audience in a call | A receive-only participant role beside Host, Member, Guest and Forward, with its own higher leg limit | An audience leg receives and cannot publish; the member limit is unchanged |
| N17 | Small additions to app services, for the other rooms | Numbers on Manufacturing's measures, a list of firing alerts | Each reading has a key and a state |
| N18 | Assist opened at a chosen agent; agents offered per user | A shell function, and a rule per agent | A specialist is in the list only of those it is offered to |
| N19 | Acts behind the access gate | A change declared and guarded as a reading is | A user who may only view the app is refused |

## 21. Phases

The order, what each phase delivers and when it is usable are in the implementation plan:
[scope and order](impl-initial.md#3-scope-and-order), [the phases](impl-initial.md#7-phases) and
[what is later](impl-initial.md#12-later). The town, its map, the viewers and the first three rooms (P1 to P5) are
built. A "(P6)" and the like in this file names the phase that brings the thing.

## 22. Decided

Numbers such as A4 are the [proposals](impl-initial.md#2-for-your-approval) of the implementation plan, all approved
December 26, 2026.

| Decision | Notes |
| --- | --- |
| The suite is IronStone THREE (Three-d Hosted-Roleplay Enterprise Ensuite) in the `mr-three` component | Services and entities in `ironstone.three`, preferences and groups `THREE_*`, the static mount `threestatic`; "the village" is the world mode's everyday name |
| Entering the town needs the world grant, for internal and external users, given in Admin › Access | It opens the exterior and front offices and no app. External users by a group of their own ([§9.1](#91-the-world-grant)) |
| One access gate for everything the world reads or does | Each source and act is declared on its app's root with the screen that guards it; the world grant hands nothing on (C1, [§10](#10-functional-decorations)) |
| Doors come from the user's own menu: open, shuttered or a garden | Installations may turn shuttered houses into gardens; a lock is drawn only inside (C2, [§9.2](#92-doors)) |
| A building is a PASS front office open to the world and a BOSS back office behind a door and privacy glass | The glass is enforced by what the server sends ([§9.3](#93-front-office-back-office-and-the-glass)) |
| The framework gains small, reusable pieces as needed; libraries, art and anything bulky stay in mr-three | [§20](#20-framework-and-data-needs) |
| An external user is "Visitor" or their registered real name, by their own choice; nothing else | Decided November 17, 2026 ([§13](#13-presence)) |
| Presence is a small general `room` family on `/notws` in the framework | mr-three has no crate (A4, [§13](#13-presence)) |
| Presence is never stored, reported or counted, and being shown is a choice | B12 ([§13](#13-presence)) |
| Enclosed spaces are separate sound spaces, and doors are portals that never open | No sound or sight through a doorway; one sound space per enclosure ([§12](#12-movement-camera-and-physics), [§14.2](#142-distance-audio)) |
| The village is a shell layer with the page as a window | Not a screen and not a render mode; real URLs and the whole shell keep working. The header stays as it is, and a `screen-extend` of `qapps.xml` brings THREE in (C3, [§7](#7-the-village-as-a-shell-layer)) |
| Opening never waits for walking, and a door opens its app; "Go in" is second | B3, B5 ([§11](#11-screens-in-the-world)) |
| The map in 2D is a mode of its own | B4 ([§7.3](#73-the-village-screen-and-the-directory)) |
| A working screen is always flat and framed | No DOM in 3D perspective ([§11](#11-screens-in-the-world)) |
| WebGL 2 with three.js; two contexts per page at most | One for the village, one shared by all viewers (A3, [§5](#5-rendering-core)) |
| The world stops drawing while a screen is open, except in a venue | It keeps its last frame; Still world stops the scenery at any time (B9, [§5](#5-rendering-core)) |
| The camera's pitch follows its zoom | B1 ([§12](#12-movement-camera-and-physics)) |
| Libraries come from the standard JavaScript build, and the engine is plain ES modules under a versioned path | C4, C5 ([§4](#4-libraries-and-vendoring)) |
| Layouts are code in a component's mod; installation state is a few small entities and preferences | A world editor is later and writes an installation mod ([§8.3](#83-installation-state)) |
| Engine, world, theme pack and mod are separate | Layouts name pieces and decoration kinds, never files ([§8](#8-world-data), [§16](#16-theme-packs), [§17](#17-mods)) |
| One directory, `mod/<modId>/`, in any component | The layout is in use; scanning, enabling, patches and the frozen interface wait for P12. Only `static/` is served (C8, [§17.1](#171-the-directory)) |
| A theme pack is data only; one look ships first | Palette colors only. Nothing differs by color alone, checked in grayscale (A7, [§16](#16-theme-packs)) |
| Mod client code gets three.js unsandboxed | It is component code like any other; a user never uploads one. Decided November 17, 2026 ([§17.4](#174-trust-enabling-and-versions)) |
| Worlds are a town and venues; a venue is instantiated per chat room | A venue admits any signed-in user who may join its call, without the world grant. Decided November 17, 2026 ([§8.4](#84-worlds), [§14.3](#143-venues)) |
| Venues are modeled on natural and ancient landmarks only | Anything modern is a generic look-alike without its name. Decided November 17, 2026 |
| Meetings show faces, and the Clock-face room comes first | B13 ([§14.3](#143-venues)) |
| Big screens show the call's stage, and open flat; board walls come with the first venue | A saved picture first, a live one with N13 (A8, [§14.3](#143-venues)) |
| A HUD as DOM under the shell header | Its work tracker is three lines that hand off to the tray's Today, so the shell is not forked. Decided November 17, 2026 ([§7.5](#75-the-hud-and-the-minimap)) |
| The map, the small map and the atlas's plan are drawn from the layout | One module draws all three ([§7.5](#75-the-hud-and-the-minimap)) |
| Names over the houses are links, every camera move has a button, both names are shown | B7, B11 ([§7.5](#75-the-hud-and-the-minimap)) |
| Rooms are stations in work order with one index cabinet, generated where not hand-made | A station is what a person selects first (B6, [§11](#11-screens-in-the-world), [§17.3](#173-lots-slots-and-generated-rooms)) |
| Street readings are per viewer | Each browser draws its own town ([§10.1](#101-world-state-services)) |
| The built-in cast has seven specialists at local stations | The [cast register](design-world-agents.md#the-cast) names each place, body and brief |
| A count is the owning app's own, as its list makes it; mr-three's own services only join what spans apps | Nothing from Insights (A6, [§10.1](#101-world-state-services)) |
| Eight decoration kinds first, and baskets that may hold several parcels | B10 ([§10](#10-functional-decorations)) |
| Each reading has its own interval, and an answer is shared per user and scope | The gate is asked before a kept answer; a session narrowed for agents shares none (C7, [§10](#10-functional-decorations)) |
| Walking uses the walk grid; physics is for props, later, and loads only where they are | Keeps the first download small |
| Meeting rooms are chat rooms and their calls | One meeting for 2D and 3D participants |
| Distance audio is the browser's, by volume alone, and is described honestly as audible to the whole space | Panning waits for a test with loudspeakers; a range kept by the server is N5 (C9, [§14.2](#142-distance-audio)) |
| PASS pages open in a new tab until the visitors' phase | A5 ([§11](#11-screens-in-the-world)) |
| Houses and landmarks are built in code; people, furniture and goods are KayKit's | Kits hold geometry and palette coordinates only, and a source needs a CC0 text in its archive (A1, A2, C6, [§15](#15-assets)) |
| The packing viewer computes a real arrangement | C10 ([§6.2](#62-first-viewers)) |
| Software WebGL is on for the test client only | C11 ([§19](#19-testing)) |
| Maps stays in the framework | mr-three adds 3D layers later ([§6.3](#63-3d-for-maps)) |

## 23. Open

Questions of the deployment, the tests with people and the devices are in the
[implementation plan](impl-initial.md#9-decisions-and-open-questions).

| Question | Recommendation |
| --- | --- |
| Who owns location positions and sizes (N8) | Mantle, as optional data: picking routes and capacity checks can use them too, and Mantle already owns the location |
| How external users reach the village | On the installation's main host at first, signing in with their PASS account; a village served at an edge node or under a PASS host is a later design |
| Whether external visitors also hold `EXTERNAL_USER` | Yes: it hides other users' presence. It also withholds every agent permission, so letting a visitor ask one chosen specialist needs a rule of its own in the framework |
| Whether a call guest without an account can enter a venue | Not at first: guests stay in the ordinary call page and show as plaques. Revisit with the external visitors |
| How lots are assigned when more mods ask than there are lots | In mod order, the rest in Other apps; a second district of lots is a layout change, not an engine one |
| Where the satchel's record types come from | The shell's `record-link` providers; a station declares the types it takes. Confirm the providers cover the BOSS record kinds before P6 |
| The product viewer on PASS pages | After the BOSS viewer: served by PASS from the site's own assets, core bundle only, with PASS's policy unchanged if possible |
