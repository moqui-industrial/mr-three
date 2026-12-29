/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The mods of this installation: what a component adds to a world in mod/<modId>/mod.json and beside it. All that asks for something of a mod asks here,
// each time with the world it is of, as an installation may have more than one. By now none is looked for (plan/impl-cast-mods-visitors.md, P12), so every
// answer is that of an installation without one, and the village is as it is written in this component.
//
// A house, a patch and a venue are ground: they are there for everybody or for nobody (`enabled`). What a mod looks, sounds and says like, and its walks,
// are each person's own (`forUser`).

// hemp: mr-three:outline/TownDirectory
/** Nothing is asked of a mod without its world. */
function named(worldId) {
    if (!worldId) throw new Error("A mod is asked for with the world it is of")
    return worldId
}

/** Every mod there is in a component and is as it has to be: [{id, place, manifest}], place its directory and manifest its mod.json. */
const found = () => []
/** Those that were left out: [{id, place, fault}], for the page of the administrator. */
const problems = () => []
/** Those of a world that an administrator turned on, as `found` has them with their `lotId` and `settings` (WorldModSetting), in their order. */
function enabled(worldId) {
    const world = named(worldId)
    return found().filter(({manifest}) => manifest.world === world)
}

/** The town with what the mods build in it, houses on their lots: {json, hash} as Files.js has the file. The same one where nothing is added. */
const merge = (town, worldId) => (named(worldId), town)
/** That town for somebody: a house whose app is hidden from them is the bare lot again, with nothing left of its mod, and the hash is of what is left.
 *  isHidden(house) is whether it is. */
const shownTo = (town, isHidden, worldId) => (named(worldId), town)
/** A room, {json, hash}, with the patches of the mods in its slots. */
const patched = (house, room, worldId) => (named(worldId), room)

/** Where a mod has something of which there is one by its id: "room" of a house and "app" (the readings of a room, as rooms/<app>.js) are files, "venue"
 *  is a directory. Null where no mod that is on has it. */
const locate = (kind, id, worldId) => (named(worldId), null)
/** The directories in which mods have several of something: "walks", "cast" and "venues". With sri only those of mods that the user has not turned off. */
const places = (kind, worldId, sri = null) => (named(worldId), [])

/** What the browser of the user is to load, as `mods` of the town: [{id, client: [address], words: [word], settings}]. */
const forUser = (sri, worldId) => (named(worldId), [])
/** The acts of the mods by name, in the shape of Acts.js. */
const acts = worldId => (named(worldId), {})
/** The words that pages of the user may send each other in a space ("street" or a house), as the framework takes them: {"mod.<modId>.<word>": {text,
 *  seconds}}. Forty in all at the most: a place with more than fifty words is refused whole, and everybody would be out of it. */
const words = (worldId, space) => (named(worldId), {})
/** The sources that a mod's part of the page may read by name (api.source). */
const sources = worldId => (named(worldId), [])

;({found, problems, enabled, merge, shownTo, patched, locate, places, forUser, acts, words, sources})
