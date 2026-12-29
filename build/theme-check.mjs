/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// Says what is wrong with a theme pack, for who makes one (docs/Mods.md, "A look"):
//     node build/theme-check.mjs <mod dir>/theme/<theme id>              its faults, one a line: the rule, the piece, and what is wrong with it
//     node build/theme-check.mjs <mod dir>/theme/<theme id> --missing    and what it does not build itself, which so looks as in Millrace
// It ends with an error where there is a fault. It loads the pack's modules, so run it for packs you would run. The rules are pure/theme-check.mjs's, held
// against the town and all rooms of the world the pack is for; what the page's own colors have to be is pure/chrome.mjs's, and what the server refuses of
// theme.json and mod.json, by which the whole look is not there, are script/ThemeCheck.js's and script/ModCheck.js's. A pack stands on the one that it
// `extends`; where that is another mod's, which is not known here, a line says that it was not looked at.
import {existsSync, readFileSync, readdirSync} from "node:fs"
import {basename, dirname, join, resolve} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
import {chromeOf} from "../screen/threestatic/js/pure/chrome.mjs"
import {ROOM_SLOTS, TOWN_SLOTS, readPack, slotsOf} from "../screen/threestatic/js/pure/pack.mjs"
import {checkTheme} from "../screen/threestatic/js/pure/theme-check.mjs"
import {TOWN} from "../screen/threestatic/js/pure/theme-millrace.mjs"
import {ROOMS} from "../screen/threestatic/js/pure/theme-millrace-rooms.mjs"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
    json = path => JSON.parse(readFileSync(path, "utf8"))

/** The town of a world and its rooms, as the check takes them. */
function villageOf(world) {
    const place = join(ROOT, "mod", world, "world")
    if (!existsSync(join(place, "exterior.json"))) throw new Error(`There is no world ${world}`)
    const names = readdirSync(place)
        .filter(name => name.endsWith(".json"))
        .map(name => basename(name, ".json"))
    const layouts = Object.fromEntries(names.map(name => [name, json(join(place, `${name}.json`))]))
    // the street has a layout of its own kind, and what else lies there is no room
    return {
        town: layouts.exterior,
        rooms: Object.fromEntries(Object.entries(layouts).filter(([, layout]) => Array.isArray(layout.stations)))
    }
}
/** What a kit's file of the pack would be, which only a browser reads: whoever builds with one sees it in the town. */
const noKit = address => {
    throw new Error(`${address} is a glTF file, which this check does not read: look at that piece in the town`)
}

/** What a script of the server ends with. Those that are asked for here call nothing of the host but this, so they are as they are there. */
function scriptOf(path) {
    const ec = {resource: {script: location => scriptOf(location.replace("component://mr-three/", ""))}}
    return new Function("ec", "text", "return eval(text)")(ec, readFileSync(join(ROOT, path), "utf8"))
}
/** How many looks may stand on each other, and which members lie over those of the look below, as script/Themes.js has it. */
const DEEP = 4,
    LAYERS = ["roles", "light", "buildings", "trades", "words", "cues", "chrome", "mods"]
const isMap = value => !!value && typeof value === "object" && !Array.isArray(value)
const over = (lower, upper) =>
    isMap(lower) && isMap(upper)
        ? {...lower, ...Object.fromEntries(Object.entries(upper).map(([name, value]) => [name, over(lower[name], value)]))}
        : upper
/** A pack over those it stands on: {data, below: [{id, json}], fault, note}. They are looked for beside it. Its settings are as nobody has set them. */
function standing(place, data) {
    const chain = [data],
        under = []
    let [fault, note] = ["", ""]
    for (let {extends: below} = data; below && below !== "millrace"; below = chain[0].extends) {
        const file = join(place, "..", String(below), "theme.json")
        if (chain.length === DEEP) fault = `extends: more than ${DEEP} looks stand on each other`
        else if (!existsSync(file))
            note = `extends: ${below} is no look of this mod, so what it brings was not looked at. Without it on the server this look is not there`
        if (fault || note) break
        chain.unshift(json(file))
        under.unshift({id: String(below), json: chain[0]})
    }
    const settings = Object.entries(isMap(data.settings) ? data.settings : {}).filter(([, one]) => isMap(one))
    const layers = LAYERS.flatMap(name => {
        const said = chain.flatMap(one => (one[name] === undefined ? [] : [one[name]]))
        return said.length ? [[name, said.reduce((lower, upper) => over(lower, upper))]] : []
    })
    return {
        data: {
            ...data,
            ...Object.fromEntries(layers),
            settings: Object.fromEntries(settings.map(([name, one]) => [name, one.default])),
            roles: {
                ...Object.fromEntries(layers).roles,
                ...Object.fromEntries(settings.flatMap(([, one]) => (one.role ? [[one.role, one.default]] : [])))
            },
            modules: Object.assign({}, ...chain.map(({modules}) => modules))
        },
        below: under,
        fault,
        note
    }
}

/** What is wrong with the pack in a directory: {problems: [{rule, id, text}], missing: [name], notes: [text]}, notes what was not looked at. */
export async function checkPack(place) {
    const own = json(join(place, "theme.json")),
        {data, below, fault: standsWrong, note} = standing(place, own),
        mod = resolve(place, "../.."),
        // a component has its mods in mod/, and what the browser loads below screen/
        component = resolve(mod, "../.."),
        manifest = json(join(mod, "mod.json")),
        {static: mount = "", world} = manifest,
        isThere = (...path) => existsSync(join(component, "screen", ...path)),
        problems = [],
        notes = note ? [note] : [],
        {themeFault, twinsOf} = scriptOf("script/ThemeCheck.js"),
        pack = {id: data.theme, data}
    // what the server says of the files: one fault of each, and the look or the mod is not there at all
    const worlds = [own.fits || world].flat().filter(each => existsSync(join(ROOT, "mod", String(each), "world/exterior.json"))),
        roles = Object.keys(json(join(ROOT, "screen/threestatic/kits/palette.json")).roles),
        town = worlds.length ? json(join(ROOT, "mod", worlds[0], "world/exterior.json")).houses : [],
        [houses, ids] = [town.map(({title}) => title), town.map(({id}) => id)],
        faultIn = (look, id) => themeFault(look, id, {roles, houses, ids, hasModule: path => !!mount && isThere(mount, path)})
    for (const [file, fault] of [
        ["mod.json", scriptOf("script/ModCheck.js").faultOf(manifest, basename(mod), {roles, hasMount: name => isThere(name), hasModule: isThere, has: name => existsSync(join(mod, name))})], // prettier-ignore
        ["theme.json", faultIn(own, basename(place))],
        // without one that it stands on it is not there either
        ...below.map(({id, json: look}) => [`${id}/theme.json`, faultIn(look, id)])
    ])
        if (fault) problems.push({rule: "file", id: file, text: fault})
    for (const {id, json: look} of below)
        for (const each of worlds)
            if (![look.fits || world].flat().includes(each)) problems.push({rule: "file", id: `${id}/theme.json`, text: `fits: it is not for ${each}, as what stands on it is`}) // prettier-ignore
    // what it says of its own mod's house is laid over the rest for who may know of that
    const {[manifest.mod]: part, ...others} = isMap(data.mods) ? data.mods : {},
        [mine] = manifest.houses || []
    if (isMap(part)) {
        const {buildings, trades, words} = part,
            twins = mine && twinsOf({...data.words, ...words}, [...houses, mine.title])
        for (const {id, text} of readPack({...(buildings && {buildings}), ...(trades && {trades}), modules: data.modules}).faults)
            problems.push({rule: "data", id: `mods ${manifest.mod} ${id}`, text})
        if (twins) problems.push({rule: "data", id: `mods ${manifest.mod} words`, text: `${twins.houses.join(" and ")} are both called ${twins.name}`}) // prettier-ignore
    }
    if (Object.keys(others).length) notes.push(`mods: what it says of ${Object.keys(others).join(", ")}, as other mods are not known here`) // prettier-ignore
    if (standsWrong) problems.push({rule: "file", id: "theme.json", text: standsWrong})
    if (!worlds.length) problems.push({rule: "file", id: "theme.json", text: "fits: there is none of its worlds here"})
    for (const [name, slots] of Object.entries({town: TOWN_SLOTS, rooms: ROOM_SLOTS})) {
        const path = data.modules?.[name]
        if (!path) continue
        try {
            const {default: makes} = await import(pathToFileURL(join(component, "screen", mount, path)).href)
            pack[name] = await slotsOf(makes, {...TOWN, ...ROOMS}, {kit: noKit, slots, settings: data.settings})
        } catch (error) {
            problems.push({rule: "built", id: path, text: error.message})
        }
    }
    for (const scheme of ["day", "dark"])
        for (const text of chromeOf(data, scheme).faults)
            problems.push({rule: "data", id: `chrome (${scheme})`, text: text.replace(/^chrome: /, "")})
    for (const each of worlds) {
        const {problems: found, missing} = checkTheme(pack, villageOf(each))
        problems.push(...found)
        pack.missing = missing
    }
    return {problems, missing: pack.missing || [], notes}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [place] = process.argv.slice(2).filter(word => !word.startsWith("--"))
    if (!place) throw new Error("Say which: node build/theme-check.mjs <mod dir>/theme/<theme id>")
    const {problems, missing, notes} = await checkPack(resolve(place))
    for (const {rule, id, text} of problems) console.log(`${rule}: ${id}: ${text}`)
    if (process.argv.includes("--missing")) console.log(`\nAs in Millrace:\n    ${missing.join("\n    ")}`)
    for (const note of notes) console.log(`Not looked at: ${note}`)
    if (problems.length) process.exitCode = 1
    else console.log("ok")
}
