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
// The theme packs of the mods that are on (mod/<modId>/theme/<themeId>/theme.json, ThemeCheck.js), and which of them the user has a world in: what it looks
// like, sounds like and how its houses are called. Millrace is built in and no pack. A pack is each person's own, and whoever is told of one is told
// nothing by it of a mod whose app is hidden from them.

// hemp: mr-three:outline/VillageSettings
const {kept, oneOf, leaveOut} = ec.resource.script("component://mr-three/script/Files.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    {themeFault, fits, twinsOf} = ec.resource.script("component://mr-three/script/ThemeCheck.js")
const BUILT_IN = "millrace",
    /** The person's own choice; none is what the installation has (three@default-theme). */
    CHOSEN = "THREE_THEME",
    PALETTE = "component://mr-three/screen/threestatic/kits/palette.json"
/** How many looks may stand on each other. */
const DEEP = 4
/** The members of a pack that lie over those of the look below it, name by name. */
const LAYERS = ["roles", "light", "buildings", "trades", "words", "cues", "chrome", "mods"]

const isMap = value => !!value && typeof value === "object" && !Array.isArray(value)
/** One map over another, and maps in it likewise. */
const over = (lower = {}, upper = {}) => ({
    ...lower,
    ...Object.fromEntries(
        Object.entries(upper).map(([name, value]) => [
            name,
            isMap(value) && isMap(lower[name]) ? over(lower[name], value) : value
        ])
    )
})

/** The packs for a world as they are written, {id, mod, json}, but for those that cannot be used, which are left out by their name. */
function written(worldId) {
    const packs = [],
        town = Array.from(mods.townOf(worldId)?.json.houses || []),
        houses = town.map(({title}) => title),
        ids = town.map(({id}) => id)
    for (const mod of mods.enabled(worldId))
        for (const {fileName} of Array.from(ec.resource.getLocationReference(`${mod.place}/theme`).directoryEntries || [])) {
            const id = String(fileName),
                location = `${mod.place}/theme/${id}/theme.json`
            if (!ec.resource.getLocationReference(location).exists) continue
            const mount = mod.manifest.static,
                file = oneOf(location, json =>
                    packs.some(pack => pack.id === id)
                        ? `theme: ${id} is a look of another mod already`
                        : themeFault(json, id, {
                              roles: Object.keys(kept(PALETTE).json.roles),
                              houses,
                              ids,
                              hasModule: path =>
                                  !!mount && ec.resource.getLocationReference(`${mod.root}/screen${mount}/${path}`).exists
                          })
                )
            if (file && (file.json.fits || [worldId]).includes(worldId)) packs.push({id, mod, json: file.json})
        }
    return packs
}
/** A pack with what is below it: {id, mod, of, data, modules}, `of` the ids of the mods of all these, and modules by town and rooms the path of each and the mod
 *  it is of. Or {id, mod, fault} for one that cannot be worn. */
function whole(pack, all, houses) {
    const chain = [pack]
    while ((chain[chain.length - 1].json.extends || BUILT_IN) !== BUILT_IN) {
        const below = all.find(({id}) => id === chain[chain.length - 1].json.extends)
        if (!below || chain.length === DEEP)
            return {
                id: pack.id,
                mod: pack.mod,
                fault: `extends: ${chain[chain.length - 1].json.extends} is not there, or stands on too many others`
            }
        chain.push(below)
    }
    const data = {settings: {}},
        modules = {}
    for (const {id, mod, json} of chain.reverse()) {
        for (const name of LAYERS) if (json[name]) data[name] = over(data[name], json[name])
        for (const [name, path] of Object.entries(json.modules || {})) modules[name] = {mod, path}
        // what the administrator set of this one, where it still is one that may be
        const said = mod.settings.themes?.[id] || {}
        for (const [name, one] of Object.entries(json.settings || {})) {
            const value = fits(one, said[name]) ? said[name] : one.default
            data.settings[name] = value
            if (one.role) data.roles = {...data.roles, [one.role]: value}
        }
    }
    const twins = twinsOf(data.words || {}, houses)
    if (twins) return {id: pack.id, mod: pack.mod, fault: `words: ${twins.houses.join(" and ")} are both called ${twins.name}`}
    return {id: pack.id, mod: pack.mod, of: chain.map(({mod}) => mod.id), json: pack.json, title: pack.json.title, data, modules}
}
function wholes(worldId) {
    const all = written(worldId),
        houses = all.length ? mods.townOf(worldId).json.houses.map(({title}) => title) : []
    return all.map(pack => whole(pack, all, houses))
}
/** The packs that there are for a world: [{id, mod, of, title, data, modules}]. */
const packs = worldId =>
    wholes(worldId).flatMap(({fault, ...pack}) => (fault ? leaveOut(`the look ${pack.id}`, fault) || [] : [pack]))
/** Those that are written as they have to be and cannot be worn, {id, mod, fault}, for the administrator. */
const lost = worldId => wholes(worldId).filter(({fault}) => fault)

/** The id of the look that the user has: their own choice, else the installation's. It may be of one that is not there. */
const chosen = () => String(ec.user.getPreference(CHOSEN) || ec.factory.getConfValue("three@default-theme") || BUILT_IN)

/** Whether a pack is there for somebody who may know of these mods: the look below it says what it is, and is of a mod as well. */
const isKnown = (there, {of}) => of.every(one => there.some(({id}) => id === one))
/** The same for who may turn some off for themselves: that of the look below may be off. */
const isTheirs = (there, pack) => isKnown(there, pack) && mods.chosenOf(there).some(({id}) => id === pack.mod.id)
/** The looks that the user may choose from, {id, title}, the one that is built in first. */
function offered(sri, worldId, isHidden) {
    if (!mods.enabled(worldId).length) return [{id: BUILT_IN, title: "Millrace"}]
    const there = mods.shown(sri, worldId, isHidden)
    return [{id: BUILT_IN, title: "Millrace"}, ...packs(worldId).filter(pack => isTheirs(there, pack)).map(({id, title}) => ({id, title: ec.l10n.localize(title)}))] // prettier-ignore
}

/** Every title in a layout, and the texts by which a mod's own things are called. */
function namesOf({place, manifest: {title, app, houses: [house] = []}}) {
    const found = new Set([title, app, house?.id, house?.title, house?.meeting, house?.emblem].filter(Boolean)),
        room = `${place}/world/${house?.id}.json`,
        json = house && ec.resource.getLocationReference(room).exists ? kept(room).json : null
    for (const list of Object.values(json || {}))
        if (Array.isArray(list)) for (const one of list) if (one?.title) found.add(one.title)
    if (json?.title) found.add(json.title)
    return found
}
/** What of a pack somebody is sent. there are the mods they may know of: what the pack says of another is not in it, neither where it belongs nor among the
 *  words of the town. That goes for each that is installed, whether it is on or not, so that nobody sees by it that one was turned on. */
function dataFor({id, title, data: {mods: parts = {}, ...data}}, there, worldId) {
    const seen = {...data}
    for (const {id: mod} of there) for (const name of ["words", "buildings", "trades"]) if (parts[mod]?.[name]) seen[name] = over(seen[name], parts[mod][name]) // prettier-ignore
    const others = seen.words ? mods.found().filter(({id: one, manifest}) => manifest.world === worldId && !there.some(other => other.id === one)) : [] // prettier-ignore
    for (const mod of others) {
        const names = namesOf(mod)
        seen.words = Object.fromEntries(Object.entries(seen.words).filter(([key]) => !names.has(key)))
    }
    return {theme: id, title, api: 1, ...seen}
}

/** The pack of the user as `theme` of the town, {id, data, modules}, or null for the look that is built in: data is its theme.json with what is below it
 *  and what the administrator set, and modules the addresses of its builders, {town, rooms}. */
function forUser(sri, worldId, isHidden) {
    if (!worldId) throw new Error("A theme is asked for with the world it is of")
    const all = mods.enabled(worldId),
        id = all.length ? chosen() : BUILT_IN
    if (id === BUILT_IN) return null
    const pack = packs(worldId).find(one => one.id === id),
        there = pack ? mods.shown(sri, worldId, isHidden) : []
    if (!pack || !isTheirs(there, pack)) return null
    return {
        id,
        data: dataFor(pack, there, worldId),
        modules: Object.fromEntries(
            Object.entries(pack.modules).map(([name, {mod, path}]) => [name, mods.addressesOf(sri, mod, [path])[0]])
        )
    }
}

/** The words of a pack with those it has for the mods of which mayKnow(id) holds. */
const allWords = ({data: {words = {}, mods: parts = {}}}, mayKnow) =>
    Object.assign({}, words, ...Object.entries(parts).map(([id, part]) => (part.words && mayKnow(id) ? part.words : {})))
/** What the user's look calls the texts of a world, {text: text}, for the server to say them so (Words.js). What it says of a mod that they may not know of
 *  is not in it: the town may have the same text. */
function wordsFor(worldId) {
    const all = mods.enabled(worldId),
        id = all.length ? chosen() : BUILT_IN,
        pack = id === BUILT_IN ? null : packs(worldId).find(one => one.id === id)
    if (!pack || !mods.chosenOf(all).some(mod => mod.id === pack.mod.id)) return {}
    // whether a mod is theirs may hang on an app, which only the village's own pages can ask
    const {hasMod} = ec.resource.script("component://mr-three/script/Town.js").told()
    return pack.of.every(hasMod) ? allWords(pack, one => all.some(mod => mod.id === one) && hasMod(one)) : {}
}
/** What the packs that are on call a text, whichever look the user has: for a search. Nothing of a mod that they may not know of. */
const alsoCalled = (sri, worldId, isHidden) => {
    const there = mods.enabled(worldId).length ? mods.shown(sri, worldId, isHidden) : [],
        tables = there.length
            ? packs(worldId)
                  .filter(pack => isKnown(there, pack))
                  .map(pack => allWords(pack, one => there.some(({id}) => id === one)))
            : []
    return text => tables.map(table => table[text]).filter(Boolean)
}

;({BUILT_IN, CHOSEN, packs, lost, allWords, chosen, offered, forUser, wordsFor, alsoCalled})
