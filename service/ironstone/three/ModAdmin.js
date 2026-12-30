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
// What an administrator of the village (THREE_WORLD_ADMIN) says of its mods (ModServices.xml): which are on, on which lot the house of each stands and what is
// set of them; and what a person chooses for themselves, their look and which of the mods they do without. A mod is a part of a component that runs here
// anyway, so to turn one on gives nobody a right. But its module runs in the page of whoever has it on, with all they may do, which the page says.

// hemp: mr-three:outline/VillageSettings
const {find, checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {check} = ec.resource.script("component://mr-three/service/ironstone/three/StreetAdmin.js"),
    {mayEnter, mayCome} = ec.resource.script("component://mr-three/script/Entry.js"),
    {fits, twinsOf} = ec.resource.script("component://mr-three/script/ThemeCheck.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    themes = ec.resource.script("component://mr-three/script/Themes.js"),
    words = ec.resource.script("component://mr-three/script/Words.js")
const SETTING = "ironstone.three.WorldModSetting",
    WHAT = "the mods of the town"
/** The most characters of what is set of a mod. */
const LONG = 4000

const L = text => ec.l10n.localize(text)
const say = (text, values) => ec.resource.expand(L(text), "", values)
const refuse = (text, values) => {
    ec.message.addError(values ? say(text, values) : L(text))
    return null
}

/** The mods of a world that there are, whether they are on or not. */
const ofWorld = worldId => mods.found().filter(({manifest}) => manifest.world === worldId)
const titleOf = (id, all) => all.find(mod => mod.id === id)?.manifest.title || id
const lotsOf = said => new Map(Array.from(said.values()).flatMap(({modId, lotId}) => (lotId ? [[lotId, modId]] : [])))

/** The files of one kind that a mod has. */
const filesIn = (place, kind, isIt) =>
    Array.from(ec.resource.getLocationReference(`${place}/${kind}`).directoryEntries || [], ({fileName}) => String(fileName)).filter(isIt) // prettier-ignore
/** What a mod adds, a line for each, as it is said before it is turned on. appTitles are those of the apps by their names, as far as they are known. */
function addsOf({place, manifest}, appTitles) {
    const {app: name, houses: [house] = [], client = [], sources = [], acts = {}, words: said = {}, state} = manifest,
        app = name && (appTitles?.[name] || name),
        count = (text, one, many) => many && (many === 1 ? L(one) : say(text, {count: many})),
        isJson = name => name.endsWith(".json")
    return [
        house && say(app ? "The house ${title} for the app ${app}, on a lot of the town" : "The house ${title}, on a lot of the town", {title: house.title, app}), // prettier-ignore
        count("${count} rooms with places of its own in them", "A room with places of its own in it", filesIn(place, "patch", isJson).length), // prettier-ignore
        count("${count} guided walks", "A guided walk", filesIn(place, "walks", isJson).length),
        count("${count} specialists who can be asked", "A specialist who can be asked", filesIn(place, "cast", name => !name.includes(".")).length), // prettier-ignore
        count("${count} looks to choose from", "A look to choose", filesIn(place, "theme", name => !name.includes(".")).length),
        count("${count} rooms to meet in", "A room to meet in", filesIn(place, "venues", name => !name.includes(".")).length),
        count("${count} things that can be done at its house", "One thing that can be done at its house", Object.keys(acts).length), // prettier-ignore
        count("${count} readings for its part of the page", "A reading for its part of the page", sources.length),
        count("${count} signals between the pages of who is there", "A signal between the pages of who is there", Object.keys(said).length), // prettier-ignore
        state && L("What it keeps for everybody who has the app"),
        client.length > 0 && L("A script in the page of each person, with all that they may do themselves")
    ].filter(Boolean)
}
/** What keeps a mod from being on, in words, or "". on are the ids of those that would be on with it. */
function lackText(mod, on, all) {
    const {components, mods: others} = mods.lacksOf(mod, on)
    return [
        components.length && say("It needs components that are not installed: ${names}", {names: components.join(L(", ##Town"))}),
        others.length &&
            say("It needs other mods to be on: ${names}", {names: others.map(id => titleOf(id, all)).join(L(", ##Town"))})
    ]
        .filter(Boolean)
        .join(L(". ##Town"))
}

/** The mods of a world for the page of the administrator, and what is wrong with others. */
function list({worldId, appTitles}) {
    check(WHAT)
    const all = ofWorld(worldId),
        said = mods.saidOf(worldId),
        on = mods.enabled(worldId),
        packs = themes.packs(worldId),
        ids = on.map(({id}) => id)
    // of one whose component was taken away, or that something is wrong with now, there is what was said of it: it can be turned off, and its lot given up
    const gone = Array.from(said.values())
        .filter(({modId, enabled, lotId}) => (enabled === "Y" || lotId) && !all.some(({id}) => id === modId))
        .map(({modId, enabled, lotId}) => ({
            ...{modId, title: modId, component: "", isOn: false, isAsked: enabled === "Y", isGone: true, lotId: lotId || null},
            ...{isOptional: false, stateText: L("Not there, or something is wrong with it"), lacks: "", adds: [], settings: "", hasScript: false, looks: []} // prettier-ignore
        }))
    const there = all.map(mod => {
        const {id, component, manifest} = mod,
            row = said.get(id),
            isAsked = row?.enabled === "Y",
            isOn = ids.includes(id),
            lacks = lackText(mod, ids, all),
            {themes: set = {}, ...settings} = on.find(one => one.id === id)?.settings || {}
        return {
            modId: id,
            title: L(manifest.title),
            component,
            isOn,
            isAsked,
            isGone: false,
            lotId: row?.lotId || null,
            isOptional: mods.isOptional(mod),
            stateText: isOn ? L("On##Town") : isAsked ? L("On, and waits for what it needs") : L("Off"),
            lacks,
            adds: addsOf(mod, appTitles),
            settings: Object.keys(settings).length ? JSON.stringify(settings) : "",
            hasScript: !!manifest.client?.length,
            looks: packs
                .filter(pack => pack.mod.id === id)
                .flatMap(({id: themeId, title, json}) =>
                    Object.entries(json.settings || {}).map(([name, one]) => ({
                        modId: id,
                        themeId,
                        name,
                        text: `${L(title)}: ${L(one.title || name)}`,
                        value: String(fits(one, set[themeId]?.[name]) ? set[themeId][name] : one.default)
                    }))
                )
        }
    })
    return {
        mods: [...there, ...gone],
        problems: [...mods.problems().map(({id, component, fault}) => ({modId: id, component, fault})), ...faultsIn(on, worldId)]
    }
}
/** What is wrong with a file of a mod that is on, which is left out by itself, and what of it does not stand. */
function faultsIn(on, worldId) {
    const {faultOf} = ec.resource.script("component://mr-three/script/Files.js"),
        cast = ec.resource.script("component://mr-three/script/Cast.js"),
        {ofApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js"),
        town = ec.resource.script("component://mr-three/script/Town.js"),
        houses = town.layout().houses,
        inTown = Array.from(houses, ({id}) => id),
        titles = Array.from(houses, ({title}) => title),
        isOn = id => on.some(one => one.id === id)
    // said to the administrator alone: to who may not know of the mod a name that was left out would tell of it
    const twins = themes.packs(worldId).flatMap(pack => {
        const found = twinsOf(themes.allWords(pack, isOn), titles)
        return found ? [{modId: pack.mod.id, component: pack.mod.component, fault: `theme/${pack.id}/theme.json: words: ${found.houses.join(" and ")} are both called ${found.name}`}] : [] // prettier-ignore
    })
    const below = themes.lost(worldId).map(({id, mod, fault}) => ({modId: mod.id, component: mod.component, fault: `theme/${id}/theme.json: ${fault}`})) // prettier-ignore
    // the stations of the cast are read together, and what is wrong with one is so for all
    cast.all()
    const inFiles = on.flatMap(({id, place, component, manifest: {app, houses: [house] = []}}) => {
        const rooms = app ? `rooms/${app.toLowerCase()}.js` : null
        // it is read with a room, and so is what a source of it says there
        const sources = rooms ? Object.keys(ofApp(app).sources).map(name => `${rooms}#${name}`) : []
        if (house) town.room(house.id)
        const more = [
            house && !inTown.includes(house.id) && L("Its house does not stand, as its lot is not there or another has it: turn the mod off and on again"), // prettier-ignore
            mods.hangsOnApp(id, worldId) && filesIn(place, "venues", name => !name.includes(".")).length && L("Its rooms to meet in are not there: a mod that needs one with an app has none") // prettier-ignore
        ].filter(Boolean)
        const files = [
            ...filesIn(place, "theme", name => !name.includes(".")).map(name => `theme/${name}/theme.json`),
            ...filesIn(place, "walks", name => name.endsWith(".json")).map(name => `walks/${name}`),
            ...filesIn(place, "cast", name => !name.includes(".")).map(name => `cast/${name}/station.json`),
            ...filesIn(place, "patch", name => name.endsWith(".json")).map(name => `patch/${name}`),
            ...(house ? [`world/${house.id}.json`] : []),
            ...(rooms ? [rooms, ...sources] : [])
        ]
        return [
            ...more.map(fault => ({modId: id, component, fault})),
            ...files.flatMap(file => {
                const [, house] = /^patch\/(.*)\.json$/.exec(file) || []
                // a patch is read with its room
                if (house && inTown.includes(house)) mods.patchesOf(house, cast.plainOf(house), worldId) // prettier-ignore
                const fault = house && !inTown.includes(house) ? `there is no house ${house}` : faultOf(`${place}/${file}`)
                return fault ? [{modId: id, component, fault: `${file}: ${fault}`}] : []
            })
        ]
    })
    return [...below, ...twins, ...inFiles]
}

function save(worldId, modId, values) {
    const isThere = !!find(SETTING).condition({worldId, modId}).one()
    call(`${isThere ? "update" : "create"}#${SETTING}`, {worldId, modId, ...values})
    words.forget()
}

/** What is said of the mods, by the rows themselves and not by those of the cache, and nobody else changes it until this is done: two administrators may give
 *  the same lot at once. The rows alone would not do, as a mod that is turned on for the first time has none yet, so one is locked that is always there. */
function locked(worldId) {
    find("moqui.basic.Enumeration").condition("enumId", "WmsWorld").forUpdate(true).one()
    return new Map(Array.from(find(SETTING).condition({worldId}).useCache(false).list(), row => [row.modId, row]))
}

/** Turns a mod on or off. The house of one that is turned on gets a lot, which stays its own from then on, also while the mod is off. */
function store({worldId, modId, isOn}) {
    check(WHAT)
    const all = ofWorld(worldId),
        mod = all.find(({id}) => id === modId),
        said = locked(worldId),
        row = said.get(modId)
    if (!isOn) {
        if (row?.enabled === "Y") save(worldId, modId, {enabled: "N"})
        return
    }
    if (!mod) return refuse("That mod is not there, or something is wrong with it")
    if (row?.enabled === "Y") return
    const on = mods.enabled(worldId, said),
        lacks = lackText(mod, [...on.map(({id}) => id), modId], all)
    if (lacks) return refuse(lacks)
    if (mods.countOf([...on, mod]) > mods.MOST_WORDS)
        return refuse("The mods that are on have ${count} signals between them at the most: turn another one off first", {count: mods.MOST_WORDS}) // prettier-ignore
    const values = {enabled: "Y"},
        [house] = mod.manifest.houses || []
    if (house) {
        // the lots of the others: its own stays its own, unless another has it too
        const kept = lotsOf(new Map([...said].filter(([id]) => id !== modId))),
            town = mods.townOf(worldId),
            isIts = row?.lotId && !kept.has(row.lotId) && town.json.lots.some(({id}) => id === row.lotId),
            lotId = isIts ? row.lotId : mods.lotFor(town.json, house, [...kept.keys()])
        if (!lotId)
            return refuse(
                "No lot is left for its house. They are kept for ${names}: turn one of them off and give its lot up first",
                {
                    names: [...new Set(kept.values())].map(id => titleOf(id, all)).join(L(", ##Town"))
                }
            )
        values.lotId = lotId
    }
    save(worldId, modId, values)
}

/** Gives the lot of a mod that is off to whichever house comes next: its own may then stand elsewhere. */
function giveUpLot({worldId, modId}) {
    check(WHAT)
    const row = locked(worldId).get(modId)
    if (!row?.lotId) return
    if (row.enabled === "Y") return refuse("Turn the mod off first: its house stands there")
    save(worldId, modId, {lotId: null})
}

const parse = text => {
    try {
        const made = JSON.parse(text)
        return made && typeof made === "object" && !Array.isArray(made) ? made : null
    } catch (error) {
        return null
    }
}
/** What is set of a mod that is on, for its script: a JSON map that each person who has it on is sent. */
function storeSettings({worldId, modId, settings}) {
    check(WHAT)
    const mod = mods.enabled(worldId).find(({id}) => id === modId),
        made = parse(String(settings || "").trim() || "{}")
    if (!mod) return refuse("Turn the mod on first")
    if (!made || "themes" in made) return refuse('Write the settings as a JSON map, such as {"color": "red"}')
    return saveSettings(worldId, mod, {...made, themes: mod.settings.themes})
}
/** One setting of a look, as text. */
function storeLookSetting({worldId, modId, themeId, name, value}) {
    check(WHAT)
    const mod = mods.enabled(worldId).find(({id}) => id === modId),
        pack = themes.packs(worldId).find(({id, mod: of}) => id === themeId && of.id === modId),
        one = pack && Object.hasOwn(pack.json.settings || {}, name) ? pack.json.settings[name] : null
    if (!one) return refuse("That is no setting of a look that is on")
    const text = String(value ?? "").trim(),
        made = one.type === "number" ? Number(text || NaN) : one.type === "flag" ? {true: true, false: false}[text] : text
    if (!fits(one, made))
        return refuse(
            {
                color: "Give a color as #RRGGBB",
                number: "Give a number that it may be",
                flag: "Write true or false",
                choice: "Give one of these: ${options}"
            }[one.type],
            {options: (one.options || []).join(", ")}
        )
    const {themes: set = {}} = mod.settings
    return saveSettings(worldId, mod, {...mod.settings, themes: {...set, [themeId]: {...set[themeId], [name]: made}}})
}
function saveSettings(worldId, {id}, settings) {
    const text = JSON.stringify(settings)
    if (text.length > LONG) return refuse("That is longer than ${count} characters", {count: LONG})
    return save(worldId, id, {settings: text})
}

// ----- What a person chooses -----

/** The look they have the village in: the id of one that they are offered, or "" for the installation's. One that is not offered to them is refused in the same
 *  words as one that is not there. */
function storeLook({worldId, themeId}) {
    if (!mayCome()) return refuse("You may not enter the village")
    const id = String(themeId || ""),
        pack = id && id !== themes.BUILT_IN ? themes.packs(worldId).find(one => one.id === id) : null,
        isTheirs = pack && pack.of.every(ec.resource.script("component://mr-three/script/Town.js").told().hasMod)
    if (id && id !== themes.BUILT_IN && !isTheirs) return refuse("Choose a look that is there")
    ec.user.setPreference(themes.CHOSEN, id)
    words.forget()
}
/** The mods that they have on, of those that each may turn off: [id]. What is no id of one is as nothing, and not told of. */
function storeOwnMods({worldId, modIds}) {
    if (!mayEnter()) return refuse("You may not enter the village")
    const {hasMod} = ec.resource.script("component://mr-three/script/Town.js").told()
    mods.choose([].concat(modIds || []).map(String), worldId, hasMod)
    words.forget()
}

;({list, store, giveUpLot, storeSettings, storeLookSetting, storeLook, storeOwnMods})
