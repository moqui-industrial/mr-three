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
// against the town and all rooms of the world the pack is for; what the page's own colors have to be is pure/chrome.mjs's, and what the server refuses
// is said on the page where an administrator turns mods on.
import {existsSync, readFileSync, readdirSync} from "node:fs"
import {basename, dirname, join, resolve} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"
import {chromeOf} from "../screen/threestatic/js/pure/chrome.mjs"
import {ROOM_SLOTS, TOWN_SLOTS, slotsOf} from "../screen/threestatic/js/pure/pack.mjs"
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

/** What is wrong with the pack in a directory: {problems: [{rule, id, text}], missing: [name]}. */
export async function checkPack(place) {
    const data = json(join(place, "theme.json")),
        mod = resolve(place, "../.."),
        // a component has its mods in mod/, and what the browser loads below screen/
        component = resolve(mod, "../.."),
        {static: mount = "", world} = json(join(mod, "mod.json")),
        problems = [],
        pack = {id: data.theme, data}
    for (const [name, own] of Object.entries({town: TOWN_SLOTS, rooms: ROOM_SLOTS})) {
        const path = data.modules?.[name]
        if (!path) continue
        try {
            const {default: makes} = await import(pathToFileURL(join(component, "screen", mount, path)).href)
            pack[name] = await slotsOf(makes, {...TOWN, ...ROOMS}, {kit: noKit, slots: own})
        } catch (error) {
            problems.push({rule: "built", id: path, text: error.message})
        }
    }
    for (const scheme of ["light", "dark"])
        for (const text of chromeOf(data, scheme).faults)
            problems.push({rule: "data", id: `chrome (${scheme})`, text: text.replace(/^chrome: /, "")})
    for (const each of data.fits || [world]) {
        const {problems: found, missing} = checkTheme(pack, villageOf(each))
        problems.push(...found)
        pack.missing = missing
    }
    return {problems, missing: pack.missing || []}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [place] = process.argv.slice(2).filter(word => !word.startsWith("--"))
    if (!place) throw new Error("Say which: node build/theme-check.mjs <mod dir>/theme/<theme id>")
    const {problems, missing} = await checkPack(resolve(place))
    for (const {rule, id, text} of problems) console.log(`${rule}: ${id}: ${text}`)
    if (process.argv.includes("--missing")) console.log(`\nAs in Millrace:\n    ${missing.join("\n    ")}`)
    if (problems.length) process.exitCode = 1
    else console.log("ok")
}
