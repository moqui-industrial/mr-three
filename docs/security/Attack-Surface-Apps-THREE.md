# Attack surface: IronStone THREE (mr-three)

THREE draws a town behind the application shell and reads what a building shows from the app that owns it. It also draws viewers on business screens, from the rows those screens have read. It adds no servlet, socket, token route or public page. Sign-in, sessions and headers are the framework's ([Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md)).

## Mounts

`MoquiConf.xml` adds two screens to the framework's screen tree.

| Path | Screen | Who |
| --- | --- | --- |
| `/qapps/village`, `/apps/village` | `screen/village.xml` | A user with a grant on the artifact group `THREE_WORLD`: the groups `THREE_WORLD_USERS` and `ADMIN` (`data/ThreeSetupData.xml`) |
| `/threestatic` | `screen/threestatic.xml` | Anyone (`anonymous-view`): scripts, styles, the 3D library and the art kits (`.glb`). No data |

`screen-extend/webroot/screen/webroot/qapps.xml` adds to the shell's page, and never to a page of the password vault:

- for every signed-in user, `threestatic/js/three-view.js`, which registers the component `m-three-view`, and the setting `three`: `base`, where the engine's files are (a path of this origin), and `world`, whether this user may enter the village. Neither says anything of an app;
- for a user with the permission `THREE_WORLD_ENTER` only, the town's boot script and its styles.

## What the village reads

| Way | What it answers | Rule |
| --- | --- | --- |
| `/apps/village/Spike/readings` GET, read only | `ironstone.three.SpaceServices.get#Readings`: each app's readings, counts with a link and no record | The grant above and `THREE_WORLD_ENTER`. The service reads nothing itself: it calls the framework's `ShellServices.call#Providers` with the hook `world-source` |
| `screen-extend/mr-boss/screen/Warehouse.xml`, the source `warehouse.queues` | `ironstone.three.WarehouseSources.get#Queues` (`allow-remote="false"`): the receiving counts of the user's selected facility | Runs as the Warehouse app in the frame of `Warehouse/Home`, with that app's grant and entity filters. A user who may not view that screen does not get the source at all |

- The grant hands nothing on: the village's screens and transitions are granted by name with `inheritAuthz` N, so an app's service called from one is refused by the framework (`test/WorldSources.spec.js`).
- A service that reads an app's data is never a member of `THREE_WORLD`. A grant of its own would stand in for the app's and drop the app's filters.
- What the browser is sent is what the user may read: there is no "hidden" building or reading in the page. The town's plan, names and art are public files.

## What the viewers show

`template/ViewerWidgets.xml` puts a viewer on a screen, and `ironstone.three.ViewerServices.get#BoxView` makes what it draws ([Viewers](../Viewers.md)).

| Screen | What a viewer is given | Rule |
| --- | --- | --- |
| `/qapps/Warehouse/Locations/BoxTypes` | The names and sizes of the box types in the screen's own list | The rows the screen has read for this user. The extension finds nothing itself, and adds no transition and no parameter |
| `FacilityDetail/BoxTypes`, wherever an app mounts it | The same, of the facility's box types | The same. Only the Warehouse app's tab reads rows |
| `/qapps/village/Viewers` | Fixed sample boxes | A user with a grant on `THREE_WORLD` |

- The service is `allow-remote="false"` and reads the units and their conversions only. It has a row of its own in `THREE_WORLD`, since the village's screens hand nothing on. That opens no data: what it answers is made of what its caller gives it.
- It runs with the grant of the screen that calls it, so a user of Warehouse needs no grant of THREE.
- A record's name reaches the browser as JSON in a plain attribute, HTML-escaped with `{` among the characters, and never in a bound attribute, so it is neither markup nor an expression (`test/BoxView.spec.js`). The html, print and terminal texts escape it in their own way.

## In the browser

The scenes are drawn from static files, the readings and the views above. Names are set as text, never as markup. The scripts are the component's own modules and the built three.js library, served from this origin with a version in each address; nothing is loaded from another host.
