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
// What is wrong with a theme pack's theme.json, in one sentence that names the member, and none for a good one. By itself, without a host call. It looks at
// the file alone: whether what the pack builds fits the ground and can be read is js/pure/theme-check.mjs's, for the specs of who makes one.
//
//   theme, title, api       the id of its directory, its name, and the interface it is written for
//   extends, fits           the look below it, "millrace" as a rule; and the worlds it is for, that of its mod where it does not say
//   modules                 {town, rooms}: modules below `static` of the mod, with its builders
//   roles, chrome, light    colors by the role of the palette; those of the page, with `dark` for the dark theme; and what the light is
//   buildings, trades, cues parameters by house, by trade and by sound
//   words                   {"Counting house": "Accounting office"}: what is said for a text of the town, before it is translated
//   settings                {name: {type, title, role, default, min, max, options}}, what an administrator may set of it
//   mods                    {modId: {words, buildings, trades}}: the same for what a mod brings. It is told only to who may know of that mod, so what
//                           a pack says of another mod's house stands here and not above

// hemp: mr-three:outline/VillageSettings
const {API, isId, MODULE, isMap, isText, strange, first} = ec.resource.script("component://mr-three/script/ModCheck.js")
const FIELDS = ["theme", "title", "api", "extends", "fits", "modules", "roles", "light", "buildings", "trades", "words", "cues", "chrome", "settings", "mods"], // prettier-ignore
    PART = ["words", "buildings", "trades"]
const COLOR = /^#[0-9A-Fa-f]{6}$/,
    CHROME = /^--m-town-[a-z]{1,30}$/,
    NAME = /^[A-Za-z]\w{0,39}$/
/** The most characters of a pack as it is sent, and of texts it names otherwise. */
const LONG = 60000,
    WORDS = 1000

const isColors = (value, isName) => isMap(value) && Object.entries(value).every(([name, color]) => isName(name) && COLOR.test(color)) // prettier-ignore
const isWords = value => isMap(value) && Object.keys(value).length <= WORDS && Object.values(value).every(text => isText(text, 200)) // prettier-ignore
/** The text whose other words have a place that it has not itself: "Others: ${count}" can be said otherwise with its ${count}, and with nothing else. */
const misplaced = value => isMap(value) && Object.keys(value).find(text => String(value[text]).split("${").slice(1).some(rest => !/^\w+\}/.test(rest) || !text.includes("${" + rest.split("}")[0] + "}"))) // prettier-ignore
/** Two houses that have one name in these words, {name, houses: [text, text]}, or null: with that nobody finds the right one. */
function twinsOf(words, houses) {
    const names = new Map()
    for (const house of houses) {
        const name = (Object.hasOwn(words, house) && words[house]) || house
        if (names.has(name)) return {name, houses: [names.get(name), house]}
        names.set(name, house)
    }
    return null
}
/** A role in the parameters of a building that the palette has not. */
const roleOf = (parameters, roles) =>
    Object.entries(parameters).find(([name, role]) => name.endsWith("Role") && !roles.includes(role))?.[1]
const isMaps = value => isMap(value) && Object.values(value).every(isMap)

/** Whether a value is one that a setting may have. */
function fits({type, min, max, options}, value) {
    if (type === "color") return COLOR.test(value)
    if (type === "flag") return typeof value === "boolean"
    if (type === "number") return Number.isFinite(value) && value >= (min ?? -Infinity) && value <= (max ?? Infinity)
    if (type === "choice") return Array.isArray(options) && options.includes(value)
    return false
}
function settingFault(settings = {}, roles) {
    if (!isMap(settings)) return "settings: it is a map by their names"
    for (const [name, one] of Object.entries(settings)) {
        const of = `settings.${name}`,
            other = isMap(one) && strange(one, ["type", "title", "role", "default", "min", "max", "options"])
        const fault = first([
            [`${of}: it is no name`, () => !NAME.test(name)],
            [`${of}: it is a map`, () => !isMap(one)],
            [`${of}.${other}: there is no such field`, () => other],
            [`${of}.type: it is color, number, flag or choice`, () => !["color", "number", "flag", "choice"].includes(one.type)],
            [
                `${of}.role: only a color has one, and it is one of the palette`,
                () => one.role !== undefined && (one.type !== "color" || !roles.includes(one.role))
            ],
            [`${of}.default: it is none of what it may be`, () => !fits(one, one.default)]
        ])
        if (fault) return fault
    }
    return null
}

/** What is wrong with a pack. id is the name of its directory; there: {roles: the names of the palette, houses: the names of the town's own houses,
 *  ids: theirs, hasModule(path)}. */
function themeFault(json, id, {roles, houses, ids, hasModule}) {
    const {theme, title, api, extends: below = "millrace", fits: worlds = [], modules = {}, light = {}, buildings = {}, trades = {}, words = {}, cues = {}, chrome = {}, mods = {}} = json, // prettier-ignore
        {dark = {}, ...day} = isMap(chrome) ? chrome : {},
        other = strange(json, FIELDS),
        strangeRole = isMap(json.roles) && Object.keys(json.roles).find(name => !roles.includes(name)),
        built = isMaps(buildings) && Object.keys(buildings).find(name => name !== "*" && !ids.includes(name)),
        parts = isMap(mods) ? Object.values(mods).filter(isMap) : [],
        unknown = [buildings, ...parts.map(part => part.buildings || {})].filter(isMaps).flatMap(Object.values).map(one => roleOf(one, roles)).find(Boolean), // prettier-ignore
        text = [words, ...parts.map(part => part.words)].map(misplaced).find(Boolean),
        isPart = part =>
            isMap(part) && !strange(part, PART) && isWords(part.words || {}) && isMaps(part.buildings || {}) && isMaps(part.trades || {}) // prettier-ignore
    const fault =
        first([
            [`${other}: there is no such field`, () => other],
            [`theme: ${theme} is no id (small letters, digits and -)`, () => !isId(theme) || theme === "millrace"],
            [`theme: it is ${theme}, and its directory is ${id}`, () => theme !== id],
            ["title: a look has a name", () => !isText(title)],
            [`api: it is written for ${api}, and here is ${API}`, () => api !== API],
            ["extends: it is the id of the look below it", () => !isId(below) || below === id],
            ["fits: it is a list of worlds", () => !Array.isArray(worlds) || !worlds.every(world => isId(world))],
            [
                "modules: it is {town, rooms}, each a module below static of its mod",
                () => !isMap(modules) || strange(modules, ["town", "rooms"]) || !Object.values(modules).every(path => MODULE.test(path) && hasModule(path)) // prettier-ignore
            ],
            [`roles.${strangeRole}: the palette has no such role`, () => strangeRole],
            ["roles: it is a map of colors, #RRGGBB", () => json.roles !== undefined && !isColors(json.roles, () => true)],
            [
                "chrome: it is a map of --m-town-... to #RRGGBB, with dark for the dark theme",
                () => !isMap(chrome) || !isColors(day, name => CHROME.test(name)) || !isColors(dark, name => CHROME.test(name))
            ],
            ["light: it is a map by the time of day", () => !isMaps(light)],
            ["buildings: it is a map of maps, by house", () => !isMaps(buildings)],
            // what it says of another mod's house would be seen to go where that is hidden
            [`buildings.${built}: it is no house of the town's own; of a mod's it stands in mods`, () => built],
            [`buildings: the palette has no role ${unknown}`, () => unknown],
            ["trades: it is a map of maps, by trade", () => !isMaps(trades)],
            ["cues: it is a map by sound", () => !isMap(cues)],
            [`words: it is a map of texts, ${WORDS} at the most`, () => !isWords(words)],
            ["mods: it is a map by mod of {words, buildings, trades}", () => !isMap(mods) || !Object.keys(mods).every(mod => isId(mod)) || !Object.values(mods).every(isPart)], // prettier-ignore
            [`words: "${text}" has only the places of its own text, such as \${count}`, () => text],
            [`it is longer than ${LONG} characters`, () => JSON.stringify(json).length > LONG]
        ]) || settingFault(json.settings, roles)
    if (fault) return fault
    const twins = twinsOf(words, houses)
    return twins && `words: ${twins.houses.join(" and ")} are both called ${twins.name}`
}

;({themeFault, fits, twinsOf})
