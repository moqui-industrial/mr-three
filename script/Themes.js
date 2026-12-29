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
    {themeFault, fits} = ec.resource.script("component://mr-three/script/ThemeCheck.js")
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
        houses = Array.from(mods.townOf(worldId)?.json.houses || [], ({title}) => title)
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
                              hasModule: path =>
                                  !!mount && ec.resource.getLocationReference(`${mod.root}/screen${mount}/${path}`).exists
                          })
                )
            if (file && (file.json.fits || [worldId]).includes(worldId)) packs.push({id, mod, json: file.json})
        }
    return packs
}
/** A pack with what is below it: {id, mod, data, modules}, modules by town and rooms the path of each and the mod it is of. Null for one that stands on
 *  a look that is not there. */
function whole(pack, all) {
    const chain = [pack]
    while ((chain[chain.length - 1].json.extends || BUILT_IN) !== BUILT_IN) {
        const below = all.find(({id}) => id === chain[chain.length - 1].json.extends)
        if (!below || chain.length === DEEP)
            return leaveOut(
                `the look ${pack.id}`,
                `extends: ${chain[chain.length - 1].json.extends} is not there, or is too deep`
            )
        chain.push(below)
    }
    const data = {},
        modules = {}
    for (const {mod, json} of chain.reverse()) {
        for (const name of LAYERS) if (json[name]) data[name] = over(data[name], json[name])
        for (const [name, path] of Object.entries(json.modules || {})) modules[name] = {mod, path}
    }
    // what the administrator set, where it still is one that may be
    const said = pack.mod.settings.themes?.[pack.id] || {},
        settings = Object.fromEntries(
            Object.entries(pack.json.settings || {}).map(([name, one]) => [
                name,
                fits(one, said[name]) ? said[name] : one.default
            ])
        )
    for (const [name, {role}] of Object.entries(pack.json.settings || {}))
        if (role) data.roles = {...data.roles, [role]: settings[name]}
    return {id: pack.id, mod: pack.mod, json: pack.json, title: pack.json.title, data: {...data, settings}, modules}
}
/** The packs that there are for a world: [{id, mod, title, data, modules}]. */
function packs(worldId) {
    const all = written(worldId)
    return all.flatMap(pack => whole(pack, all) || [])
}

/** The id of the look that the user has: their own choice, else the installation's. It may be of one that is not there. */
const chosen = () => String(ec.user.getPreference(CHOSEN) || ec.factory.getConfValue("three@default-theme") || BUILT_IN)

const isOfOne = (some, {mod}) => some.some(({id}) => id === mod.id)
/** The looks that the user may choose from, {id, title}, the one that is built in first. */
function offered(sri, worldId, isHidden) {
    if (!mods.enabled(worldId).length) return [{id: BUILT_IN, title: "Millrace"}]
    const on = mods.on(sri, worldId, isHidden)
    return [{id: BUILT_IN, title: "Millrace"}, ...packs(worldId).filter(pack => isOfOne(on, pack)).map(({id, title}) => ({id, title: ec.l10n.localize(title)}))] // prettier-ignore
}

/** Every title in a layout, and the texts by which a mod's own things are called. */
function namesOf({place, manifest: {title, app, houses: [house] = []}}) {
    const found = new Set([title, app, house?.id, house?.title, house?.meeting, house?.emblem].filter(Boolean)),
        room = `${place}/world/${house?.id}.json`,
        json = house && ec.resource.getLocationReference(room).exists ? oneOf(room)?.json : null
    for (const list of Object.values(json || {}))
        if (Array.isArray(list)) for (const one of list) if (one?.title) found.add(one.title)
    if (json?.title) found.add(json.title)
    return found
}
/** What of a pack somebody is sent. there are the mods they may know of, and all those that are on: what the pack says of one of the others is not in it,
 *  neither where it belongs nor where it does not. */
function dataFor({id, title, data: {mods: parts = {}, ...data}}, there, all) {
    const seen = {...data}
    for (const {id: mod} of there) for (const name of ["words", "buildings", "trades"]) if (parts[mod]?.[name]) seen[name] = over(seen[name], parts[mod][name]) // prettier-ignore
    for (const mod of all.filter(({id: one}) => !there.some(other => other.id === one))) {
        const names = namesOf(mod)
        for (const name of ["words", "buildings", "trades"])
            if (seen[name]) seen[name] = Object.fromEntries(Object.entries(seen[name]).filter(([key]) => !names.has(key)))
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
    if (!pack || !isOfOne(mods.chosenOf(there), pack)) return null
    return {
        id,
        data: dataFor(pack, there, all),
        modules: Object.fromEntries(
            Object.entries(pack.modules).map(([name, {mod, path}]) => [name, mods.addressesOf(sri, mod, [path])[0]])
        )
    }
}

const allWords = ({data: {words = {}, mods: parts = {}}}) =>
    Object.assign({}, words, ...Object.values(parts).map(part => part.words))
/** What the user's look calls the texts of a world, {text: text}, for the server to say them so (Words.js). It is only ever asked for a text that they are
 *  being told, so it has those of every mod. */
function wordsFor(worldId) {
    const all = mods.enabled(worldId),
        id = all.length ? chosen() : BUILT_IN,
        pack = id === BUILT_IN ? null : packs(worldId).find(one => one.id === id)
    if (!pack || !mods.chosenOf(all).some(mod => mod.id === pack.mod.id)) return {}
    // whether the pack is theirs hangs on its app, which only the village's own pages can ask
    const isTheirs =
        !pack.mod.manifest.app || ec.resource.script("component://mr-three/script/Town.js").told().hasMod(pack.mod.id)
    return isTheirs ? allWords(pack) : {}
}
/** What the packs that are on call a text, whichever look the user has: for a search. Not those of a pack whose app is hidden from them. */
const alsoCalled = (sri, worldId, isHidden) => {
    const tables = mods.enabled(worldId).length
        ? packs(worldId)
              .filter(({mod}) => !(isHidden || mods.hiding(sri))(mod.manifest))
              .map(allWords)
        : []
    return text => tables.map(table => table[text]).filter(Boolean)
}

;({BUILT_IN, CHOSEN, written, packs, chosen, offered, forUser, wordsFor, alsoCalled})
