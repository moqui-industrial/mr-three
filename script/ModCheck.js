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
// What is wrong with a mod's mod.json, in one sentence that names the field, and none for a good one. It is by itself, without a host call: what is there
// on the server is asked of `there`. script/Mods.js leaves out what does not pass, and names it. What this does not check, how a house, a room or a look
// is drawn, the specs of a mod check with the engine's own (docs/Mods.md).

// hemp: mr-three:outline/TownDirectory
/** The interface a mod is written for; js/mods.mjs says the same. */
const API = 1
/** Every id of a mod: it becomes a part of a path and of the name of a word, so it holds nothing else. */
const ID = /^[a-z][a-z0-9-]{1,39}$/,
    APP = /^[A-Za-z]\w{0,59}$/,
    /** The name of the mod's own files at the root of the site, as the screen that mounts them is called. */
    MOUNT = /^\/([a-z][a-z0-9-]{1,59})$/,
    /** A module below it: no dot but that of its ending, so that no path leads out of it. */
    MODULE = /^[\w-]+(?:\/[\w-]+)*\.mjs$/,
    /** What a part of the page may read (api.source): a source is app.place.what, and only what is for the page over the town is read by its name. */
    SOURCE = /^\w{1,60}\.hud\.\w{1,60}$/,
    NAME = /^[A-Za-z]\w{0,39}$/
/** The most words of one mod, and the least seconds between two of one person. Mods.js has how many there may be in all. */
const WORDS = 8,
    PAUSE = 2
const FIELDS = ["mod", "title", "api", "world", "app", "requires", "optional", "static", "client", "houses", "sources", "acts", "words", "state"] // prettier-ignore
/** What no house may be called: a room of all houses, the ground outside, and what a walk or a place of people is called by. */
const RESERVED = ["meeting", "exterior", "street"]

const isId = value => typeof value === "string" && ID.test(value)
const isMap = value => !!value && typeof value === "object" && !Array.isArray(value)
const isText = (value, most = 100) => typeof value === "string" && value.trim() !== "" && value.length <= most
const isList = (value, test, most = 20) => Array.isArray(value) && value.length <= most && value.every(test)
const isFlag = value => value === undefined || typeof value === "boolean"
/** The first of what is wrong: rules are [what is wrong, whether it is], asked in their order. */
const first = rules => rules.find(([, isWrong]) => isWrong())?.[0] ?? null
/** A member that a file has and that means nothing, which is a misspelled one as a rule. */
const strange = (value, fields) => Object.keys(value).find(name => !fields.includes(name))

/** What is wrong with its house. A mod has one at the most: one lot is kept for it. */
function houseFault(houses, roles) {
    if (houses === undefined) return null
    if (!isList(houses, isMap, 1)) return "houses: a mod has one house at the most, in a list"
    const [house] = houses
    if (!house) return null
    const {id, title, meeting, district, emblem, build = {}} = house,
        other = strange(house, ["id", "title", "meeting", "district", "emblem", "build"]),
        dyed = isMap(build) && Object.keys(build).find(name => name.endsWith("Role") && !roles.includes(build[name]))
    return first([
        [`houses.${other}: there is no such field`, () => other],
        [`houses.id: ${id} is no id (small letters, digits and -)`, () => !isId(id) || RESERVED.includes(id)],
        ["houses.title: a house has a name", () => !isText(title)],
        ["houses.meeting: a house has a name for the room behind its meeting door", () => !isText(meeting)],
        ["houses.district: a house names the district it would stand in", () => !isId(district)],
        ["houses.emblem: a house has an emblem", () => !isId(emblem)],
        [
            "houses.build: it is a map of names, numbers, yes and no",
            () => !isMap(build) || !Object.values(build).every(value => ["string", "number", "boolean"].includes(typeof value))
        ],
        [`houses.build.${dyed}: the palette has no role ${build[dyed]}`, () => dyed]
    ])
}

/** What is wrong with what can be done at its house: an act is of the app of the mod, as the framework runs it as that. */
function actFault({app, acts}) {
    if (acts === undefined) return null
    if (!isMap(acts)) return "acts: it is a map by the names of the acts"
    for (const [name, act] of Object.entries(acts)) {
        const {title, takes = [], needs = []} = isMap(act) ? act : {},
            other = isMap(act) && strange(act, ["title", "takes", "needs"]),
            of = `acts.${name}`
        const fault = first([
            [`${of}: only a mod with an app has acts`, () => !app],
            [`${of}: an act of this mod is called ${String(app).toLowerCase()}.act.what`, () => !new RegExp(`^${String(app).toLowerCase()}\\.act\\.\\w{1,60}$`).test(name)], // prettier-ignore
            [`${of}.${other}: there is no such field`, () => other],
            [`${of}.title: its button says something`, () => !isText(title)],
            [`${of}.takes: it is a list of the names of its parameters`, () => !isList(takes, each => NAME.test(each))],
            [`${of}.needs: it is a list of some of those it takes`, () => !isList(needs, each => takes.includes(each))]
        ])
        if (fault) return fault
    }
    return null
}

/** What is wrong with the words its pages send each other. Everybody in a space gets them, with the mod or without: so one that has an app, whose name
 *  not everybody is to learn, speaks in its own house alone. */
function wordFault({app, words, houses = []}) {
    if (words === undefined) return null
    if (!isMap(words)) return "words: it is a map by the words"
    if (Object.keys(words).length > WORDS) return `words: a mod has ${WORDS} at the most`
    for (const [word, rule] of Object.entries(words)) {
        const {spaces, text, seconds} = isMap(rule) ? rule : {},
            other = isMap(rule) && strange(rule, ["spaces", "text", "seconds"]),
            of = `words.${word}`
        const fault = first([
            [`${of}: a word is letters and digits, 30 at the most`, () => !/^[a-z][A-Za-z0-9]{0,29}$/.test(word)],
            [`${of}.${other}: there is no such field`, () => other],
            [
                `${of}.spaces: it is a list of the places where it is said, street or a house`,
                () => !isList(spaces, each => isId(each)) || !spaces.length
            ],
            [
                `${of}.spaces: a mod with an app speaks in its own house alone`,
                () => app && !spaces.every(space => houses.some(({id}) => id === space))
            ],
            [`${of}.text: it is true or false`, () => !isFlag(text)],
            [
                `${of}.seconds: it is a number from ${PAUSE} to 3600`,
                () => !(Number.isFinite(seconds) && seconds >= PAUSE && seconds <= 3600)
            ]
        ])
        if (fault) return fault
    }
    return null
}

/** What is wrong with a mod.json. id is the name of its directory; there answers of the server: hasMount(name), whether the component of the mod mounts
 *  files of that name, hasModule(name, path), whether there is such a module among them, has(name), whether the mod has that directory, and roles,
 *  the names of the palette. */
function faultOf(manifest, id, there) {
    if (!isMap(manifest)) return "mod.json is no map"
    const {mod, title, api, world, app = null, requires = {}, optional, static: mount, client = [], houses, sources = [], state} = manifest, // prettier-ignore
        other = strange(manifest, FIELDS),
        [, files] = MOUNT.exec(mount || "") || [],
        missing = isList(client, path => MODULE.test(path), 4) ? client.find(path => !files || !there.hasModule(files, path)) : null // prettier-ignore
    return (
        first([
            [`${other}: there is no such field`, () => other],
            [`mod: ${mod} is no id (small letters, digits and -)`, () => !isId(mod)],
            [`mod: it is ${mod}, and its directory is ${id}`, () => mod !== id],
            ["title: a mod has a name", () => !isText(title)],
            [`api: it is written for ${api}, and here is ${API}`, () => api !== API],
            ["world: a mod names the world it is for", () => !isId(world)],
            [`app: ${app} is no name of an app`, () => app !== null && !(typeof app === "string" && APP.test(app))],
            [
                "requires: it is {components: [name], mods: [id]}",
                () =>
                    !isMap(requires) ||
                    strange(requires, ["components", "mods"]) ||
                    !isList(requires.components || [], each => isText(each)) ||
                    !isList(requires.mods || [], each => isId(each))
            ],
            ['optional: it is "user", for a mod that each person may turn off for themselves, or not there', () => optional !== undefined && optional !== "user"], // prettier-ignore
            [
                `static: ${mount} is not the name of files that its component mounts`,
                () => mount !== undefined && !(files && there.hasMount(files))
            ],
            [
                "client: it is a list of four modules at the most, each a path below static that ends in .mjs",
                () => !isList(client, path => MODULE.test(path), 4)
            ],
            [`client: there is no ${missing} below static`, () => missing],
            [
                "sources: it is a list of names, app.hud.what",
                () => !isList(sources, name => typeof name === "string" && SOURCE.test(name))
            ],
            // what another app answers would tell somebody from whom this one is hidden that the mod is there
            [
                "sources: a mod with an app reads those of its own app",
                () => app && !sources.every(name => name.startsWith(`${app.toLowerCase()}.`))
            ]
        ]) ||
        houseFault(houses, there.roles) ||
        actFault(manifest) ||
        wordFault(manifest) ||
        first([
            [
                'state: it is {"space": "app"}, for a mod with an app and a house, or not there',
                () => state !== undefined && !(isMap(state) && state.space === "app" && !strange(state, ["space"]) && app && houses?.length) // prettier-ignore
            ],
            // who is called to a meeting may be anybody, and would learn from its venue what is installed
            ["venues: a mod with an app has none, as anybody may be called to a meeting there", () => app && there.has("venues")]
        ])
    )
}

/** What of a mod is somebody's already, or null: `taken` is what is, by its kind, {kind: Map of what to whose}, and gets what this mod has. The mods come
 *  in the order of their components, so the later one is left out. */
function clashOf({mod, world, app, houses = []}, taken) {
    const [house] = houses,
        mine = [
            ["mod", "mod", mod],
            ["app", `${world} app`, app?.toLowerCase()],
            ...(house
                ? ["id", "title", "meeting", "emblem"].map(name => [
                      `houses.${name}`,
                      `${world} ${name}`,
                      name === "title" || name === "meeting" ? house[name].toLowerCase() : house[name]
                  ])
                : [])
        ].filter(([, , value]) => value)
    const clash = mine.find(([, kind, value]) => taken[kind]?.has(value))
    if (clash) return `${clash[0]}: ${clash[2]} is ${taken[clash[1]].get(clash[2])}'s already`
    for (const [, kind, value] of mine) (taken[kind] ||= new Map()).set(value, mod)
    return null
}

;({API, isId, MODULE, faultOf, clashOf, isMap, isText, strange, first})
