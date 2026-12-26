# Attack surface: IronStone THREE (mr-three)

THREE draws a town behind the application shell and reads what a building shows from the app that owns it. It adds no servlet, socket, token route or public page. Sign-in, sessions and headers are the framework's ([Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md)).

## Mounts

`MoquiConf.xml` adds two screens to the framework's screen tree.

| Path | Screen | Who |
| --- | --- | --- |
| `/qapps/village`, `/apps/village` | `screen/village.xml` | A user with a grant on the artifact group `THREE_WORLD`: the groups `THREE_WORLD_USERS` and `ADMIN` (`data/ThreeSetupData.xml`) |
| `/threestatic` | `screen/threestatic.xml` | Anyone (`anonymous-view`): scripts, styles, the 3D library and the art kits (`.glb`). No data |

`screen-extend/webroot/screen/webroot/qapps.xml` adds the boot script and a setting to the shell's page, only for a user with the permission `THREE_WORLD_ENTER`, and never to a page of the password vault.

## What the village reads

| Way | What it answers | Rule |
| --- | --- | --- |
| `/apps/village/Spike/readings` GET, read only | `ironstone.three.SpaceServices.get#Readings`: each app's readings, counts with a link and no record | The grant above and `THREE_WORLD_ENTER`. The service reads nothing itself: it calls the framework's `ShellServices.call#Providers` with the hook `world-source` |
| `screen-extend/mr-boss/screen/Warehouse.xml`, the source `warehouse.queues` | `ironstone.three.WarehouseSources.get#Queues` (`allow-remote="false"`): the receiving counts of the user's selected facility | Runs as the Warehouse app in the frame of `Warehouse/Home`, with that app's grant and entity filters. A user who may not view that screen does not get the source at all |

- The grant hands nothing on: the village's screens and transitions are granted by name with `inheritAuthz` N, so an app's service called from one is refused by the framework (`test/WorldSources.spec.js`).
- A service that reads an app's data is never a member of `THREE_WORLD`. A grant of its own would stand in for the app's and drop the app's filters.
- What the browser is sent is what the user may read: there is no "hidden" building or reading in the page. The town's plan, names and art are public files.

## In the browser

The scene is drawn from static files and the readings above. Names are set as text, never as markup. The scripts are the component's own modules and the built three.js library, served from this origin with a version in each address; nothing is loaded from another host.
