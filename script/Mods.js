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
// each time with the world it is of, as an installation may have more than one. A mod counts for nothing before an administrator turns it on
// (ironstone.three.WorldModSetting), and what is wrong with one is said of it alone (ModCheck.js): the others and the town are there all the same.
// What this component has in its own mod/ has no mod.json, and so no switch.
//
// A house, a patch, a specialist and a venue are ground: they are there for everybody or for nobody (`enabled`). What a mod looks, sounds and says like,
// and its walks, are each person's own (`forUser`). And of a mod with an app that is hidden from a person (a garden, Doors.js) they are told nothing at
// all: what they get is what they would get if it were not installed.

// hemp: mr-three:outline/TownDirectory
const {kept, oneOf, leaveOut} = ec.resource.script("component://mr-three/script/Files.js"),
    check = ec.resource.script("component://mr-three/script/ModCheck.js"),
    {settle, lotFor} = ec.resource.script("component://mr-three/script/ModLayout.js"),
    {patchFault, laid} = ec.resource.script("component://mr-three/script/ModPatch.js"),
    doors = ec.resource.script("component://mr-three/script/Doors.js")
const L = text => (text ? ec.l10n.localize(text) : text)
const SETTING = "ironstone.three.WorldModSetting",
    PALETTE = "component://mr-three/screen/threestatic/kits/palette.json",
    /** The apps of the village itself and of its map table, which no mod may be of. */
    TAKEN = ["village", "venue", "maps"],
    /** The words of all mods together: a place with more than fifty is refused whole by the framework, and everybody would be out of it. */
    MOST_WORDS = 40,
    /** How much of a preference that is a list is read. */
    LONG = 1000
/** What a person chose of the mods: the ids of those they turned off for themselves. */
const OFF = "THREE_MODS"

/** Nothing is asked of a mod without its world. */
function named(worldId) {
    if (!worldId) throw new Error("A mod is asked for with the world it is of")
    return worldId
}
const isThere = location => ec.resource.getLocationReference(location).exists
const namesIn = location =>
    Array.from(ec.resource.getLocationReference(location).directoryEntries || [], ({fileName}) => String(fileName)).sort()

// ----- What there is -----

/** Where mods are looked for: in each component, in the order these are loaded. */
const everywhere = () =>
    Object.keys(ec.factory.getComponentBaseLocations()).map(component => ({component, root: `component://${component}`}))

/** The town of a world as it is written, or null for a world that is not of this component. */
function townOf(world) {
    const location = `component://mr-three/mod/${world}/world/exterior.json`
    return check.isId(world) && isThere(location) ? kept(location) : null
}
/** What a town has already, for clashOf. */
function takenIn(world) {
    const town = townOf(world)?.json,
        taken = {[`${world} app`]: new Map(TAKEN.map(app => [app, "the village"]))},
        of = (kind, value) => value && (taken[`${world} ${kind}`] ||= new Map()).set(value, "the town")
    if (!town) return taken
    for (const list of Object.values(town)) if (Array.isArray(list)) for (const {id} of list) of("id", id)
    for (const {title, meeting, emblem, app} of town.houses) {
        of("title", title.toLowerCase())
        of("meeting", meeting.toLowerCase())
        of("emblem", emblem)
        of("app", app?.toLowerCase())
    }
    return taken
}

/** Looks for the mods and keeps what is found, {mods, problems}, for a minute: so long a component that is loaded on a running server waits. */
function look(roots = everywhere()) {
    const mods = [],
        problems = [],
        taken = {},
        worlds = new Set()
    for (const {component, root} of roots)
        for (const id of namesIn(`${root}/mod`)) {
            const place = `${root}/mod/${id}`,
                file = `${place}/mod.json`
            if (!isThere(file)) continue
            let fault = null,
                manifest = null
            try {
                manifest = kept(file).json
                fault = check.faultOf(manifest, id, {
                    hasMount: name => isThere(`${root}/screen/${name}`),
                    hasModule: (name, path) => isThere(`${root}/screen/${name}/${path}`),
                    has: name => isThere(`${place}/${name}`),
                    roles: Object.keys(kept(PALETTE).json.roles)
                })
                if (!fault) {
                    if (!worlds.has(manifest.world)) Object.assign(taken, takenIn(manifest.world))
                    worlds.add(manifest.world)
                    fault = check.clashOf(manifest, taken)
                }
            } catch (error) {
                fault = error.message.replace(`${file} `, "mod.json ")
            }
            if (fault) {
                problems.push({id, place, component, fault})
                leaveOut(`the mod ${id} of ${component}`, fault)
            } else mods.push({id, place, root, component, manifest})
        }
    const scan = {mods, problems},
        cache = ec.cache.getCache("mr-three.mods"),
        stamp = ec.resource.digestText(JSON.stringify(scan))
    cache.put("scan", scan)
    cache.put("stamp", stamp)
    Object.assign(held, {stamp, scan})
    return scan
}
/** What was found last, for as long as this script is: a copy out of the cache for each question would cost more than all else here. */
const held = {}
function scanned() {
    const cache = ec.cache.getCache("mr-three.mods"),
        stamp = cache.get("stamp")
    if (stamp && held.stamp === stamp) return held.scan
    const scan = stamp && cache.get("scan")
    return scan ? Object.assign(held, {stamp, scan}).scan : look()
}
/** Every mod there is in a component and is as it has to be: [{id, place, root, component, manifest}], place its directory, root its component's and
 *  manifest its mod.json. */
const found = () => scanned().mods
/** Those that were left out: [{id, place, component, fault}], for the page of the administrator. */
const problems = () => scanned().problems

// ----- What is on -----

const mapOf = text => {
    try {
        const map = JSON.parse(text || "{}")
        return check.isMap(map) ? map : {}
    } catch (error) {
        ec.logger.error(`Village: the settings of a mod cannot be read: ${error.message}`)
        return {}
    }
}
/** What the installation said of the mods of a world, by the mod. The entity's own cache has it, which a change empties here and on every other server of a
 *  cluster. */
const saidOf = worldId =>
    new Map(
        Array.from(
            ec.entity
                .find(SETTING)
                .condition({worldId: named(worldId)})
                .useCache(true)
                .disableAuthz()
                .list(),
            row => [row.modId, row]
        )
    )
/** What a mod asks for that is not there: {components, mods}; on are the ids of those that would be on with it. */
function lacksOf({manifest: {requires = {}}}, on) {
    const components = ec.factory.getComponentBaseLocations()
    return {
        components: (requires.components || []).filter(name => !Object.hasOwn(components, name)),
        mods: (requires.mods || []).filter(id => !on.includes(id))
    }
}
/** Those of some mods that have all they ask for among themselves. */
function standing(mods) {
    const on = mods.map(({id}) => id),
        left = mods.filter(mod => Object.values(lacksOf(mod, on)).every(list => !list.length))
    return left.length === mods.length ? mods : standing(left)
}
/** Those of a world that an administrator turned on, as `found` has them with their `lotId` and `settings` (WorldModSetting), in their order.
 *  said: as saidOf has it, for who has read the rows themselves. */
function enabled(worldId, given = null) {
    const world = named(worldId),
        there = found().filter(({manifest}) => manifest.world === world)
    if (!there.length) return []
    const said = given || saidOf(world)
    return standing(
        there
            .filter(({id}) => said.get(id)?.enabled === "Y")
            .map(mod => ({...mod, lotId: said.get(mod.id).lotId || null, settings: mapOf(said.get(mod.id).settings)}))
    )
}

// ----- Whose it is -----

const isOptional = ({manifest}) => manifest.optional === "user"
/** The ids of those that the user turned off for themselves. */
const turnedOff = () =>
    String(ec.user.getPreference(OFF) || "")
        .slice(0, LONG)
        .split(",")
/** Those that the user has not turned off, less those that ask for one they did. */
function chosenOf(mods) {
    if (!mods.some(isOptional)) return mods
    const off = turnedOff()
    return standing(mods.filter(mod => !isOptional(mod) || !off.includes(mod.id)))
}
/** isHidden(house or mod.json) for who has this sri: whether its app is a garden to them. The menus are asked once, and only for a mod with an app. */
function hiding(sri) {
    const known = {}
    return ({app}) => !!app && doors.door(app, (known.apps ||= doors.apps(sri))).door === "garden"
}
/** Those of a world of which somebody may be told, isHidden(mod.json) being whether its app is hidden from them. One that needs a hidden one is not there either,
 *  as it would not be where that is not installed. */
const knownTo = (worldId, isHidden) => standing(enabled(worldId).filter(({manifest}) => !isHidden(manifest)))
/** Those of a world of which the user may be told, whatever they turned off for themselves. */
const shown = (sri, worldId, isHidden = hiding(sri)) => knownTo(worldId, isHidden)
/** Whether it hangs on an app that a mod is there for somebody: its own, or that of one it needs. Of any other nobody has to be asked. */
function hangsOnApp(id, worldId) {
    const all = enabled(worldId),
        seen = new Set(),
        hangs = one => {
            const mod = !seen.has(one) && all.find(each => each.id === one)
            seen.add(one)
            return !!mod && (!!mod.manifest.app || (mod.manifest.requires?.mods || []).some(hangs))
        }
    return hangs(id)
}
/** Those that the user has on. */
const on = (sri, worldId, isHidden) => chosenOf(shown(sri, worldId, isHidden))

/** Has the user have those of these ids on and the others off, of the mods that each may turn off and that they may know of (mayKnow). */
function choose(ids, worldId, mayKnow) {
    const all = enabled(worldId)
            .filter(mod => isOptional(mod) && mayKnow(mod.id))
            .map(({id}) => id),
        // one that is off for all just now, or hidden from them, is left as it was chosen
        others = turnedOff().filter(id => check.isId(id) && !all.includes(id))
    ec.user.setPreference(OFF, [...others, ...all.filter(id => !ids.includes(id))].join(",").slice(0, LONG))
}

// ----- The ground -----

const housesOf = mods =>
    mods.flatMap(({lotId, manifest: {houses = [], app}}) => (lotId && houses.length ? [{lotId, house: houses[0], app}] : []))
/** A town with those houses in it: {json, hash, plain}, plain being the town without a mod. */
function built(plain, mods) {
    const houses = housesOf(mods),
        json = settle(plain.json, houses)
    return json === plain.json ? plain : {json, hash: ec.resource.digestText(plain.hash + JSON.stringify(houses)), plain}
}
/** The town with what the mods build in it, houses on their lots: {json, hash} as Files.js has the file. The same one where nothing is added. */
const merge = (town, worldId) => built(town, enabled(worldId))
/** That town for somebody: a house whose app is hidden from them is the bare lot again, with nothing left of its mod, and the hash is of what is left.
 *  isHidden(house) is whether it is. */
function shownTo(town, isHidden, worldId) {
    named(worldId)
    return town.plain ? built(town.plain, knownTo(worldId, isHidden)) : town
}
/** Whether a house is a mod's, and not the town's own, which is the same in every installation. */
const isOfMod = (house, worldId) => enabled(worldId).some(({manifest}) => manifest.houses?.[0]?.id === house)

/** A file of a mod as somebody has it from whom another is hidden. What is wrong with it for them alone, or no longer is, is not said. */
function quietly(location, fault) {
    try {
        const made = kept(location)
        return check.isMap(made.json) && !fault(made.json) ? made : null
    } catch (error) {
        return null
    }
}
/** The patches of a room as it is written, {mod, app, patch}, of the mods that are on; one that is not as it has to be is left out by its name. some: only
 *  those of these mods, laid as if there were no others, so that a slot does not tell that a hidden one stands there. */
function patchesOf(house, room, worldId, some = null) {
    const found = [],
        read = some ? quietly : oneOf
    for (const {id, place, manifest} of some || enabled(worldId)) {
        const location = `${place}/patch/${house}.json`,
            app = manifest.app || null,
            file = isThere(location) && read(location, patch => patchFault(patch, room, {app, before: found}))
        if (file) found.push({mod: id, app, patch: file.json})
    }
    return found
}
/** A room, {json, hash}, with the patches of the mods in its slots, and then `plain`, as it is written. isHidden: as in shownTo, for a person's own; without
 *  it all of them are in it. */
function patched(house, room, worldId, isHidden = null) {
    named(worldId)
    if (!room.json.slots?.length) return room
    const all = enabled(worldId),
        some = isHidden ? knownTo(worldId, isHidden) : all,
        patches = patchesOf(house, room.json, worldId, some.length < all.length ? some : null)
    return patches.length ? {...room, json: laid(room.json, patches), plain: room.json} : room
}

/** Where a mod has something of which there is one by its id: "room" of a house and "app" (the readings of a room, as rooms/<app>.js) are files, "venue"
 *  is a directory. Null where no mod that is on has it. A venue is told to whoever is called to a meeting there, so one that hangs on an app has none. */
function locate(kind, id, worldId) {
    const all = enabled(worldId),
        name = String(id || ""),
        [of, path] = {
            room: [({manifest: {houses}}) => houses?.[0]?.id === name, `world/${name}.json`],
            app: [({manifest: {app}}) => app?.toLowerCase() === name, `rooms/${name}.js`],
            venue: [mod => check.isId(name) && !hangsOnApp(mod.id, worldId), `venues/${name}`]
        }[kind]
    const mod = all.find(one => of(one) && isThere(`${one.place}/${path}`))
    return mod ? `${mod.place}/${path}` : null
}
/** The directories in which mods have several of something: "walks", "cast" and "venues". With sri only those of mods that the user has on. */
const places = (kind, worldId, sri = null) =>
    (sri ? on(sri, worldId) : enabled(worldId).filter(({id}) => kind !== "venues" || !hangsOnApp(id, worldId)))
        .map(({place}) => `${place}/${kind}`)
        .filter(isThere)

// ----- For the page -----

/** The address of a module of a mod, with the version of all of them in it, as they ask for each other by relative path (Engine.js). */
function addressesOf(sri, {root, manifest: {static: mount}}, paths) {
    if (!paths.length) return []
    const versions = []
    const walk = path => {
        for (const entry of Array.from(ec.resource.getLocationReference(`${root}/screen${path}`).directoryEntries || [])) {
            const at = `${path}/${entry.fileName}`
            if (entry.isDirectory()) walk(at)
            else if (at.endsWith(".mjs")) versions.push(`${at}=${sri.assetVersion(at) || ""}`)
        }
    }
    walk(mount)
    const version = ec.resource.digestText(versions.sort().join("|")).slice(0, 16)
    return paths.map(path => `${mount}/~v=${version}/${path}`)
}

/** What the browser of the user is to load, as `mods` of the town: [{id, client: [address], words: [word], settings}]. */
const forUser = (sri, worldId, isHidden) =>
    on(sri, worldId, isHidden).map(mod => {
        const {client = [], words: said = {}} = mod.manifest,
            // what is set of its looks goes with the look (Themes.js)
            {themes, ...settings} = mod.settings
        return {id: mod.id, client: addressesOf(sri, mod, client), words: Object.keys(said), settings}
    })
/** The acts of the mods by name, in the shape of Acts.js. */
const acts = worldId =>
    Object.fromEntries(
        enabled(worldId).flatMap(({manifest: {app, acts: all = {}}}) =>
            Object.entries(all).map(([name, {title, takes = [], needs = []}]) => [
                name,
                {app, title: () => L(title), takes, needs}
            ])
        )
    )
/** How many words those mods have. */
const countOf = mods => mods.reduce((sum, {manifest}) => sum + Object.keys(manifest.words || {}).length, 0)
/** The words that pages of the user may send each other in a space ("street" or a house), as the framework takes them: {"mod.<modId>.<word>": {text,
 *  seconds}}. Those that come after the fortieth of all are not there, whoever asks and wherever. None ever crosses the glass. mayKnow(id) is whether they may be told of the mod: of one with an app
 *  they are in its house, where its words are. */
function words(worldId, space, mayKnow = () => true) {
    const all = enabled(worldId),
        some = all.filter((mod, at) => countOf(all.slice(0, at + 1)) <= MOST_WORDS)
    return Object.fromEntries(
        chosenOf(some).flatMap(({id, manifest}) =>
            Object.entries(manifest.words || {})
                .filter(([, {spaces}]) => spaces.includes(space) && (manifest.app || mayKnow(id)))
                .map(([word, {text, seconds}]) => [`mod.${id}.${word}`, {text: !!text, seconds}])
        )
    )
}
/** The sources that a mod's part of the page may read by name (api.source), of the mods that the user has not turned off: [{source, id, app}], the last two
 *  the mod's. Whether they may be told of a mod with an app is for who asks (Town.js, told). */
const sources = worldId =>
    chosenOf(enabled(worldId)).flatMap(({id, manifest: {app = null, sources: names = []}}) =>
        names.map(source => ({source, id, app}))
    )

;({
    OFF,
    MOST_WORDS,
    look,
    found,
    problems,
    saidOf,
    lacksOf,
    enabled,
    isOptional,
    turnedOff,
    quietly,
    knownTo,
    hangsOnApp,
    hiding,
    shown,
    on,
    chosenOf,
    choose,
    townOf,
    lotFor,
    merge,
    shownTo,
    isOfMod,
    patchesOf,
    patched,
    locate,
    places,
    addressesOf,
    forUser,
    acts,
    countOf,
    words,
    sources
})
