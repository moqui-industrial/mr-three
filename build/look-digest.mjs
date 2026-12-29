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
// What the village looks like, as a number for each piece that is drawn: every building, every thing of the streets, the ground and the sky, all that
// stands and hangs in the rooms, the looks of the decorations in each of their states, and the cues. A change of how the builders are called or
// where they are kept changes none of them, and a change of the art changes those it is meant to:
//     node build/look-digest.mjs            write build/look-digest.txt
//     node build/look-digest.mjs --check    fail where a piece looks otherwise than in that file, by its name
// No spec compares it, as it would fail with every change of the art: it is run by who moves the builders about, before and after.
import {createHash} from "node:crypto"
import {readFileSync, readdirSync, writeFileSync} from "node:fs"
import {CAST} from "../screen/threestatic/js/pure/cast.mjs"
import {STATES, buildDecoration} from "../screen/threestatic/js/pure/decorations.mjs"
import {CUES} from "../screen/threestatic/js/pure/cues.mjs"
import {glassOnWall, handsOnWall, lightOnFloor, shadowOnFloor} from "../screen/threestatic/js/pure/dial.mjs"
import {lay} from "../screen/threestatic/js/pure/dressing.mjs"
import {CROWD, HATS, PLAINER, SHAPES as MARKS, cloak} from "../screen/threestatic/js/pure/figures.mjs"
import {buildCovered, buildFitting, buildShape, laySlips, standBooks} from "../screen/threestatic/js/pure/fittings.mjs"
import {buildLand, buildStreets, buildTuft, buildWater, landOf, placeTufts} from "../screen/threestatic/js/pure/ground.mjs"
import {EMBLEMS, buildEmblem, handsAt} from "../screen/threestatic/js/pure/landmarks.mjs"
import {readLayout} from "../screen/threestatic/js/pure/layout.mjs"
import {LOOKS} from "../screen/threestatic/js/pure/looks.mjs"
import {drawDoor} from "../screen/threestatic/js/pure/meeting-doors.mjs"
import * as meeting from "../screen/threestatic/js/pure/meeting-things.mjs"
import {meshOf, randomOf} from "../screen/threestatic/js/pure/mesh.mjs"
import {MOTIONS} from "../screen/threestatic/js/pure/motions.mjs"
import {buildTree} from "../screen/threestatic/js/pure/nature.mjs"
import {LIGHTS, loadOutside} from "../screen/threestatic/js/pure/outside.mjs"
import {glowBytes, paletteBytes} from "../screen/threestatic/js/pure/palette.mjs"
import {chosenOf, laid, pathsOf, shownOf} from "../screen/threestatic/js/pure/paths.mjs"
import {placeTrees, treesAround} from "../screen/threestatic/js/pure/planting.mjs"
import {buildDots, buildRibbon} from "../screen/threestatic/js/pure/ribbon.mjs"
import {SHAPES, readRoom} from "../screen/threestatic/js/pure/room.mjs"
import {SIDES, buildDaylight, buildVeiledFloor} from "../screen/threestatic/js/pure/room-shell.mjs"
import * as scenery from "../screen/threestatic/js/pure/scenery.mjs"
import * as sky from "../screen/threestatic/js/pure/sky.mjs"
import {MILLRACE} from "../screen/threestatic/js/pure/theme-millrace.mjs"
import {MILLRACE_ROOMS} from "../screen/threestatic/js/pure/theme-millrace-rooms.mjs"
import {TRADES} from "../screen/threestatic/js/pure/trade-styles.mjs"

export const DIGEST = "build/look-digest.txt"
const TOWN = "mod/millrace/world/",
    VENUES = "mod/venues/"
const fileOf = path => new URL("../" + path, import.meta.url),
    jsonOf = path => JSON.parse(readFileSync(fileOf(path), "utf8"))

// ----- a number for a piece -----

/** Numbers to a tenth of a millimetre, so that nothing hangs on the last digits of a sine. */
const fine = value => Math.round(value * 1e4) || 0
function feed(hash, value) {
    if (ArrayBuffer.isView(value)) {
        hash.update(`[${value.length}]`)
        hash.update(Float64Array.from(value, fine))
    } else if (Array.isArray(value)) {
        hash.update(`(${value.length})`)
        for (const each of value) feed(hash, each)
    } else if (value && typeof value === "object")
        for (const name of Object.keys(value).sort()) {
            if (value[name] === undefined) continue
            hash.update(`{${name}`)
            feed(hash, value[name])
        }
    else if (typeof value === "function") throw new Error("a piece is numbers and words, and this has a function")
    else hash.update(typeof value === "number" ? `#${fine(value)}` : `"${value}"`)
}
function numberOf(value) {
    const hash = createHash("sha256")
    feed(hash, value)
    return hash.digest("hex").slice(0, 12)
}

// ----- the pieces -----

/** In place of the furniture kit, which build/kits makes and its index has the number of: a block for each piece, of a size that is its name's alone. */
const KIT = {
    known: new Map(),
    get(name) {
        if (!this.known.has(name)) {
            const random = randomOf(`kit ${name}`),
                [wide, high, deep] = [0, 1, 2].map(() => random.between(0.2, 1.2))
            this.known.set(
                name,
                meshOf(mesh => mesh.box(0, 0, 0, wide, high, deep, ["oak", 4]))
            )
        }
        return this.known.get(name)
    }
}

/** What a reading may say, all of it at once: each look draws of it what it shows. */
const ROWS = [
    {title: "A", state: "clear", value: 0.2, share: 0.2},
    {title: "B", state: "blocked", value: 0.6, share: 0.6},
    {title: "C", state: "warning", value: 1, share: 1},
    {title: "D", state: "late", value: 0, share: 0}
]
const SAID = [
    ["few", {state: "ok", value: 2, of: 20, other: 9, before: 4}],
    ["some", {state: "ok", value: 9, of: 20, other: 4, before: 12, late: 3, rows: ROWS}],
    ["many", {state: "ok", value: 40, of: 50, other: 40, before: 31, late: 25, rows: [...ROWS, ...ROWS, ...ROWS]}],
    ...STATES.filter(state => !["ok", "missing"].includes(state)).map(state => [state, {state, value: state === "zero" ? 0 : 9, of: 20, rows: ROWS}]) // prettier-ignore
]

/** A building without the boxes for the camera and the pointer, which nobody sees. */
const drawnOf = ({blocks, reach, ...drawn}) => drawn

function* townPieces(layout) {
    const bare = readLayout(layout),
        stateOf = door => Object.fromEntries(bare.houses.map(({id, app}) => [id, app ? door : "none"])),
        inState = door => ({town: readLayout(layout, stateOf(door)), doors: new Map(Object.entries(stateOf(door)))}),
        {town, doors} = inState("open"),
        shut = inState("shuttered")
    const strict = (id, err) => {
        throw new Error(`${id} was not built`, {cause: err})
    }

    for (const house of town.houses) {
        const {id, at, turn} = house
        for (const [name, how] of [
            ["", {door: "open"}],
            [" shut", {door: "shuttered"}],
            [" plain", {plain: true}]
        ])
            yield [`house ${id}${name}`, {at, turn, ...drawnOf(scenery.buildBuilding(house, {...how, report: strict}))}]
        const moving = scenery.buildBuilding(house, {report: strict}).moving.find(({hands}) => hands)
        if (moving) yield [`house ${id} at 10:38`, handsAt(moving, 638)]
    }
    for (const name of EMBLEMS) yield [`emblem ${name}`, buildEmblem(name)]

    const buildAll = parts => parts.map(({id, kind, x, build}) => [`${kind} ${id}`, {x, ...build()}])
    yield* buildAll(scenery.streetParts(town, doors))
    for (const [name, built] of buildAll(scenery.streetParts(shut.town, shut.doors))) if (name.startsWith("wall ")) yield [`${name} shut`, built] // prettier-ignore
    const gardens = new Map(town.houses.map(({id}) => [id, "garden"]))
    for (const [name, built] of buildAll(scenery.streetParts(town, gardens))) if (name.startsWith("garden ")) yield [`${name} for a house`, built] // prettier-ignore
    yield ["the great tree", scenery.greatTree(town)]
    yield ["light in the evening", sky.buildPools(scenery.lightsOf(town, doors))]
    const waiting = town.houses.map(({id}, at) => [
        id,
        at % 4 ? {count: at * 3, failed: false, stale: at % 2 > 0} : {count: 0, failed: true}
    ])
    yield ["baskets", scenery.buildBaskets(town, new Map(waiting))]
    yield ["the load of the sling", [1, 9, 40].map(value => scenery.buildLoad({state: "ok", value}))]
    const objects = kind => town.objects.filter(one => one.kind === kind).map(({id}) => id)
    const slips = Array.from({length: 5}, (_, at) => ({late: at % 2 === 0}))
    yield ["what stands in the street", scenery.buildStanding(town, {
        handoffs: objects("handcart").map((cart, at) => ({cart, state: at % 3 ? "ok" : "stale", value: at * 6 + 1, late: at % 2})),
        jobs: {lists: [{state: "ok"}, {state: "failed"}], slips, more: 3},
        day: {holiday: null, events: [{}]},
        terrace: {organization: {name: "Millrace"}, month: {state: "ok"}, checks: {state: "ok", value: 9}},
        signs: objects("sign").map((place, at) => ({place, value: at ? at * 137 : null}))
    })] // prettier-ignore
    yield ["what stands there on a holiday", scenery.buildStanding(town, {day: {holiday: {}}, terrace: {month: {state: "failed"}, checks: {state: "failed"}}})] // prettier-ignore
    yield ["a meeting door", [true, false].map(isOn => meshOf(mesh => drawDoor(mesh, {isOn})))]

    const height = landOf(town),
        {min, max} = town.extent,
        around = {min: [min[0] - 85, min[1] - 40], max: [max[0] + 85, max[1] + 50]}
    yield ["land", buildLand(town)]
    yield ["water", buildWater(town)]
    yield ["ways", buildStreets(town, {doors})]
    yield ["ways plain", buildStreets(town, {plain: true, doors})]
    yield ["ridges", sky.buildRidges(town)]
    yield ["tufts", [buildTuft(), placeTufts(town)]]
    yield ["cottages", [sky.buildCottage(), sky.placeCottages(town, height)]]
    yield ["trees", placeTrees(town)]
    yield ["trees around", treesAround(town, around, {count: 200})]
    for (const [name, spec] of [
        ...[1, 2, 3].map(seed => [`tree ${seed}`, {seed}]),
        ["tree of the woods", {seed: 4, far: "woods"}],
        ["tree as its shadow", {seed: 1, shade: true}],
        ...[2, 5].map(seed => [`tree far ${seed}`, {seed, far: true}])
    ])
        yield [name, buildTree(spec)]
    for (const dark of [false, true]) {
        const time = dark ? "evening" : "day"
        yield [`sky by ${time}`, [sky.buildSky(dark), sky.buildClouds(dark)]]
        const paths = pathsOf(town, stateOf("open")),
            all = chosenOf(paths.map(({id}) => id), paths) // prettier-ignore
        const drawn = laid(shownOf(paths, all), town)
        for (const far of [false, true])
            yield [`paths by ${time}${far ? " from afar" : ""}`, buildRibbon(drawn, town, {dark, far})]
        yield [`the way by ${time}`, [false, true].map(isInside => buildDots(town.streets[0].line, {dark, isInside}))]
    }
}

async function* roomPieces(name, layout) {
    const room = readRoom(layout),
        theme = MILLRACE_ROOMS,
        shell = (part, ...args) => theme.build("shell", [`${part}/${room.trade}`, part], ...args),
        {size, stations, furniture, characters, motion, decorations, dressing} = room,
        outside = await loadOutside(room.outside, theme),
        placeOf = ({at, turn}) => ({at, turn}),
        fitted = thing => ({...placeOf(thing), ...buildFitting(thing, KIT, room.trade)})
    yield [`${name}: floor`, shell("floor", room, outside, {theme})]
    if (!room.open)
        yield [`${name}: walls`, SIDES.map(side => [shell("foot", room, side, {theme}), shell("wall", room, side, {kit: KIT, theme})])] // prettier-ignore
    if (room.partitions.length)
        yield [`${name}: partitions`, room.partitions.map((_, at) => shell("partition", room, at, {theme}))]
    yield [
        `${name}: doors`,
        room.portals.map(portal => [false, true].map(isShut => shell("door", room, portal, {isShut, theme})))
    ]
    const bays = room.portals.filter(({to}) => room.bays.some(({id}) => id === to))
    if (bays.length) yield [`${name}: latches`, bays.map(portal => [false, true].map(isOpen => shell("latch", portal, isOpen)))]
    for (const station of stations) {
        const made = fitted(station)
        yield [`${name}: station ${station.id}`, made]
        if (!made.books.length && !made.slips) continue
        const kept = [1, 8].map(count => (made.books.length ? standBooks(station, made.books, count) : null))
        yield [`${name}: books ${station.id}`, [kept, made.slips ? laySlips(station, made.slips, 3) : null]]
    }
    if (furniture.length) yield [`${name}: furniture`, furniture.map(fitted)]
    const lying = dressing.filter(({wall}) => !wall)
    if (lying.length)
        yield [`${name}: dressing`, lying.map(thing => [placeOf(thing), meshOf(mesh => lay(mesh, thing, {theme, kit: KIT, random: randomOf(thing.piece + thing.at)}))])] // prettier-ignore
    if (characters.length || motion) yield [`${name}: who is there`, [...characters, ...(motion ? [motion] : [])].map(({build, at, turn}) => ({build, at, turn}))] // prettier-ignore
    if (decorations.length) yield [`${name}: decorations`, decorations.map(({id, kind, look, station, at, turn}) => ({id, kind, look, station, at, turn}))] // prettier-ignore
    yield [`${name}: light`, [buildDaylight(room), room.lights || []]]
    if (outside)
        for (const dark of [false, true])
            yield [`${name}: around it by ${dark ? "evening" : "day"}`, [outside.build(size, {dark}), outside.around(dark), LIGHTS[room.outside][dark ? "dark" : "day"]]] // prettier-ignore
}

function* commonPieces(roles) {
    yield ["palette", [paletteBytes(roles), glowBytes()]]
    for (const [kind, looks] of Object.entries(LOOKS))
        for (const [look, {draw, ...more}] of Object.entries(looks))
            yield [`look ${kind}/${look}`, [more, SAID.map(([, said]) => buildDecoration({kind, look, ...said}))]]
    for (const [name, build] of Object.entries(CAST)) yield [`cast ${name}`, build()]
    for (const [name, build] of Object.entries(MOTIONS)) yield [`motion ${name}`, build()]
    for (const [name, trade] of Object.entries(TRADES)) yield [`trade ${name}`, trade]
    for (const shape of Object.keys(SHAPES)) {
        const thing = {shape, size: [2, 1], at: [3, 4]}
        yield [`shape ${shape}`, [buildShape(thing), buildCovered(thing)]]
    }
    yield ["a closed floor", buildVeiledFloor([1, 2, 6, 4])]
    yield ["a dial", [glassOnWall(3), glassOnWall(3, true), handsOnWall(3, 638), lightOnFloor([2, 2, 6, 6]), shadowOnFloor([2, 2, 6, 6], 638)]] // prettier-ignore
    const {buildQuill, buildRecord, buildAgenda, buildSand, buildPegs, buildRecorded, buildNotes} = meeting
    yield ["the things of a meeting", [buildQuill(), ...[true, false].flatMap(is => [buildRecord(is), buildAgenda(is), buildNotes(is)]), ...[0, 6].map(buildSand), buildPegs(), buildRecorded()]] // prettier-ignore
    const drawn = parts => Object.fromEntries(Object.entries(parts).map(([name, draw]) => [name, meshOf(mesh => draw(mesh))])),
        built = parts => Object.fromEntries(Object.entries(parts).map(([name, build]) => [name, build()]))
    const {hats, ...plainer} = PLAINER
    yield ["hats and cloaks", [drawn(HATS), drawn(hats), [false, true].map(isPlain => meshOf(mesh => cloak(mesh, ["clothRed", 0], isPlain)))]] // prettier-ignore
    yield ["people from afar", [built(CROWD), built(plainer)]]
    yield ["marks at the feet", built(MARKS)]
    for (const [name, cue] of Object.entries(CUES)) yield [`cue ${name}`, cue]
    for (const theme of [MILLRACE, MILLRACE_ROOMS])
        for (const {slots} of theme.layers)
            for (const [name, light] of Object.entries(slots.light)) yield [`light ${name}`, light]
}

/** The digest as text: a line for each piece, its number and its name. */
export async function digest() {
    const lines = [],
        add = ([name, piece]) => lines.push(`${numberOf(piece)} ${name}`)
    for (const piece of commonPieces(jsonOf("screen/threestatic/kits/palette.json").roles)) add(piece)
    for (const piece of townPieces(jsonOf(TOWN + "exterior.json"))) add(piece)
    const rooms = [
        ...readdirSync(fileOf(TOWN)).filter(name => name.endsWith(".json") && name !== "exterior.json").sort().map(name => [name.slice(0, -5), TOWN + name]), // prettier-ignore
        ...readdirSync(fileOf(VENUES)).sort().map(name => [name, `${VENUES}${name}/room.json`]) // prettier-ignore
    ]
    for (const [name, path] of rooms) for await (const piece of roomPieces(`room ${name}`, jsonOf(path))) add(piece)
    return lines.join("\n") + "\n"
}

const namesOf = text => new Map(text.trim().split("\n").map(line => [line.slice(13), line.slice(0, 12)])) // prettier-ignore
if (process.argv[1]?.endsWith("/build/look-digest.mjs")) {
    const now = await digest()
    if (process.argv.includes("--check")) {
        const [is, was] = [now, readFileSync(fileOf(DIGEST), "utf8")].map(namesOf),
            changed = [...new Set([...was.keys(), ...is.keys()])].filter(name => is.get(name) !== was.get(name))
        for (const name of changed) console.error(`${name}: ${!is.has(name) ? "it is there no more" : was.has(name) ? "it looks otherwise" : "it is new"}`) // prettier-ignore
        if (changed.length) process.exitCode = 1
        else console.log(`${is.size} pieces look as in ${DIGEST}`)
    } else writeFileSync(fileOf(DIGEST), now)
}
