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
// The paths of the business through the town (`paths` of the layout): from house to house in the order the work goes, and the walk that
// chains them. Which of them a town offers, which are chosen, what number each stop has, where they run, and their lines on a map.
// The big map, the small one, the town in 3D and the atlas's plan all have them from here. Metres: x east, z south.
import {isShutFor, lengthOf, wallBefore, walkGrid} from "./layout.mjs"
import {smooth} from "./ground.mjs"
import {curve} from "./plan.mjs"
import {waysOf} from "./walk.mjs"

/**
 * How each mark is drawn: its color by day and in the dark, its dashes in metres (on, off, and so on), how far to the right of the middle
 * of the street it is kept, and the shape its stops' numbers stand in. So two that share a street lie beside each other, one that comes back
 * by the street it went has a line for each way, and they differ without color too: one is of dots, one of dashes, one of long dashes with a
 * dot between them. `walk` is what joins two paths in a chain, a short dash now and then.
 */
export const LOOKS = {
    bale: {day: "#0F5C52", dark: "#7FE0CB", dash: [0.05, 0.85], by: 0.4, shape: "square"},
    wheel: {day: "#5B2E8C", dark: "#CFB0FF", dash: [0.7, 0.75], by: 1, shape: "round"},
    order: {day: "#A13C0B", dark: "#FFB583", dash: [1.7, 0.85, 0.05, 0.85], by: 1.6, shape: "tag"},
    walk: {day: "#22332F", dark: "#F4E8CE", dash: [0.3, 1.5], by: 1, shape: "round"}
}
/** An arrowhead that points to the right, about the point it stands on, in metres. */
export const ARROW = [
    [1, 0],
    [-0.7, 0.85],
    [-0.25, 0],
    [-0.7, -0.85]
]
/** How wide a path's line is, and how far its light edge stands out past it on each side, in metres. */
export const WIDE = 0.46,
    EDGE = 0.2
export const EDGES = {day: "#FDF8EA", dark: "#14201E"}
export const colorOf = (mark, dark = false) => LOOKS[mark][dark ? "dark" : "day"]

/**
 * The paths a town has for someone, as [{id, title, mark, stops: [{at, what}]}] and, for a chain, {id, title, of: [ids]}. A garden is no
 * stop, as its app is not installed here, and nor is a house behind a wall whose gates are shut for them (setDoors). A path that has less than
 * two stops left is not offered, nor a chain of less than two. `doors` is the state of each house's door by its id.
 */
export function pathsOf(town, doors = {}) {
    const isThere = ({at}) =>
        town.houseOf(at) && doors[at] !== "garden" && !isShutFor(wallBefore(town, at) || {}, id => doors[id] || "open")
    const paths = (town.paths || [])
        .filter(({stops}) => stops)
        .map(path => ({
            ...path,
            stops: path.stops.filter(isThere).filter(({at}, index, all) => at !== all[index - 1]?.at)
        }))
        .filter(({stops}) => stops.length > 1)
    const chains = (town.paths || [])
        .filter(({of}) => of)
        .map(chain => ({...chain, of: chain.of.filter(id => paths.some(path => path.id === id))}))
        .filter(({of}) => of.length > 1)
    return [...paths, ...chains]
}

/** The chosen paths in the order the town has them, from what is kept of a choice (ids in a list or a text): a chain brings its paths. */
export function chosenOf(kept, paths) {
    const ids = new Set(Array.isArray(kept) ? kept : String(kept || "").split(/[\s,]+/))
    for (const {id, of} of paths) if (of && ids.has(id)) of.forEach(one => ids.add(one))
    return paths.map(({id}) => id).filter(id => ids.has(id))
}

/** Whether a chain is among the chosen: its stops are counted through all of its paths. */
export const isChained = (paths, chosen) => paths.some(({id, of}) => of && chosen.includes(id))

/** The choice with one path turned on or off. A chain goes with all of its paths, and is off again as soon as one of them is. */
export function toggled(chosen, id, paths) {
    const now = new Set(chosen),
        {of} = paths.find(path => path.id === id) || {}
    if (now.has(id)) for (const one of [id, ...(of || [])]) now.delete(one)
    else now.add(id)
    for (const chain of paths) if (chain.of?.includes(id) && !now.has(id)) now.delete(chain.id)
    return chosenOf([...now], paths)
}

/**
 * What is drawn for a choice: [{id, title, mark, stops: [{at, what, number}], legs: [{from, to}]}]. Each path counts its own stops from 1.
 * A chosen chain counts on from path to path, and the ways between two of them are drawn as `walk`, with no stops of their own; where
 * a path begins at the house the one before ended at, there is nothing to join.
 */
export function shownOf(paths, chosen) {
    const legsOf = stops => stops.slice(1).map(({at}, index) => ({from: stops[index].at, to: at}))
    const chain = paths.find(({id, of}) => of && chosen.includes(id))
    let count = 0
    const shown = paths
        .filter(({id, stops}) => stops && chosen.includes(id))
        .map(({id, title, mark, stops}) => {
            const from = chain?.of.includes(id) ? count : 0
            if (chain?.of.includes(id)) count += stops.length
            return {
                id,
                title,
                mark,
                stops: stops.map((stop, index) => ({...stop, number: from + index + 1})),
                legs: legsOf(stops)
            }
        })
    if (!chain) return shown
    const ends = chain.of.map(id => shown.find(path => path.id === id).stops),
        joins = ends.slice(1).map((stops, index) => ({from: ends[index].at(-1).at, to: stops[0].at}))
    // drawn first, so they lie under what they join
    return [
        {id: chain.id, title: chain.title, mark: "walk", stops: [], legs: joins.filter(({from, to}) => from !== to)},
        ...shown
    ]
}

/** What stands at each house: {house: [{path, title, mark, number, what}]}, in the order they are walked. */
export function stopsAt(shown) {
    const at = {}
    for (const {id, title, mark, stops} of shown)
        for (const {at: house, number, what} of stops) (at[house] ||= []).push({path: id, title, mark, number, what})
    return at
}

// ---- where they run ----

const ways = new WeakMap()
/** The ways between the doors of a town, each found once for the gates that are open. A path keeps to the streets, also where someone in a
 *  hurry would cross the grass. */
function wayBetween(town, from, to) {
    const gates = town.walls.map(({isShut}) => isShut).join()
    if (ways.get(town)?.gates !== gates)
        ways.set(town, {gates, find: waysOf(town, walkGrid(town), {grass: 3}).find, found: new Map()})
    const {find, found} = ways.get(town),
        key = `${from} ${to}`
    if (!found.has(key)) {
        const {cells} = find(town.houseOf(from).step, town.houseOf(to).step)
        found.set(key, {line: smooth(plainer(cells, 0.7), STEP), long: lengthOf(cells)})
    }
    return found.get(key)
}

/** How near two lines are that take the same street, in metres: what `plainer` takes from a line, and a little more. */
const SAME = 0.9
/** How far apart the points of a line are, and over how many metres it goes over to another's. */
const STEP = 0.5,
    OVER = 4

/** The point of any of these lines where it goes along with a spot, {at, way}, within SAME of it: [x, z], or null. `back` takes those too that
 *  go the other way. */
function besideOf({at: [x, z], way}, lines, back = true) {
    let [near, found] = [SAME, null]
    for (const line of lines)
        for (let index = 1; index < line.length; index++) {
            // most are far away, and there are many
            if (Math.abs(line[index][0] - x) > 2 || Math.abs(line[index][1] - z) > 2) continue
            const [[ax, az], [bx, bz]] = [line[index - 1], line[index]],
                side = Math.hypot(bx - ax, bz - az) || 1,
                [dx, dz] = [(bx - ax) / side, (bz - az) / side],
                along = dx * way[0] + dz * way[1],
                far = Math.min(side, Math.max(0, (x - ax) * dx + (z - az) * dz)),
                spot = [ax + dx * far, az + dz * far],
                off = Math.hypot(spot[0] - x, spot[1] - z)
            if ((back ? Math.abs(along) : along) > 0.8 && off < near) [near, found] = [off, spot]
        }
    return found
}
/** Which way a line leads at each of its points. */
const waysAt = line =>
    line.map((_, at) => {
        const [[ax, az], [bx, bz]] = [line[Math.max(0, at - 1)], line[Math.min(line.length - 1, at + 1)]],
            long = Math.hypot(bx - ax, bz - az) || 1
        return [(bx - ax) / long, (bz - az) / long]
    })

/** A line laid on these others wherever it takes the same street, so that what is drawn beside the middle of it lies beside theirs. */
function onto(line, others) {
    const ways = waysAt(line),
        moves = line.map((at, index) => {
            const spot = besideOf({at, way: ways[index]}, others)
            return spot && spot.map((value, axis) => value - at[axis])
        }),
        moved = [...moves.keys()].filter(index => moves[index])
    if (!moved.length) return line
    return line.map((at, index) => {
        const next = moved.reduce((best, one) => (Math.abs(one - index) < Math.abs(best - index) ? one : best)),
            // it goes over to them little by little, and its ends stay at their doors
            part =
                Math.max(0, 1 - (Math.abs(next - index) * STEP) / OVER) *
                Math.min(1, (Math.min(index, line.length - 1 - index) * STEP) / 2)
        return at.map((value, axis) => value + moves[next][axis] * part)
    })
}
/**
 * The parts of a line where none of its path goes the same way before it, as [{line, long}]. Two lines on each other would fill each other's
 * gaps, and look like a line without dashes, which is no path of the town. All of it is one part as a rule.
 */
function newParts(line, earlier) {
    const ways = waysAt(line),
        runs = []
    let run = null
    line.forEach((at, index) => {
        if (besideOf({at, way: ways[index]}, earlier, false)) return (run = null)
        // it begins and ends on the line it leaves or comes to
        if (!run) runs.push((run = {from: Math.max(0, index - 1), to: index}))
        run.to = Math.min(line.length - 1, index + 1)
    })
    return runs
        .map(({from, to}) => line.slice(from, to + 1))
        .map(part => ({line: part, long: lengthOf(part)}))
        .filter(({long}) => long > 2)
}

/** How long a path of shownOf is, in metres. */
export const longOf = ({legs}, town) => legs.reduce((sum, {from, to}) => sum + wayBetween(town, from, to).long, 0)

/** What is drawn (shownOf) with its ways: each leg has its `line`, in the middle of the street, how `long` it is, and the `parts` of it that
 *  are drawn; each path its sum. */
export function laid(shown, town) {
    const all = []
    return shown.map(path => {
        const own = []
        const legs = path.legs.map(leg => {
            const {line, long} = wayBetween(town, leg.from, leg.to),
                drawn = onto(line, all),
                parts = newParts(drawn, own)
            all.push(drawn)
            own.push(drawn)
            return {...leg, line, long, parts}
        })
        return {...path, legs, long: longOf(path, town)}
    })
}

/** A line with only the points that turn it by more than `least` metres. */
export function plainer(line, least) {
    if (line.length < 3) return line
    const [[ax, az], [bx, bz]] = [line[0], line[line.length - 1]],
        long = Math.hypot(bx - ax, bz - az) || 1
    let [far, at] = [0, 0]
    line.forEach(([x, z], index) => {
        const off = Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long
        if (off > far) [far, at] = [off, index]
    })
    if (far <= least) return [line[0], line[line.length - 1]]
    return [...plainer(line.slice(0, at + 1), least).slice(0, -1), ...plainer(line.slice(at), least)]
}

/** The line kept to the right hand of whoever walks it, `by` metres from the middle. On the inner side of a bend it turns with it, and does not
 *  run back. */
export function keptRight(line, by) {
    const ways = waysAt(line),
        kept = []
    line.forEach(([x, z], at) => {
        const [dx, dz] = ways[at],
            next = [x - dz * by, z + dx * by],
            last = kept.at(-1)
        if (!last || (next[0] - last[0]) * dx + (next[1] - last[1]) * dz > 0.05) kept.push(next)
    })
    return plainer(kept, 0.04)
}

/** The point a part of the way along a line, and which way the line leads there: {at, way: [dx, dz]}. */
export function along(line, part) {
    let left = lengthOf(line) * part
    for (let at = 1; at < line.length; at++) {
        const [[ax, az], [bx, bz]] = [line[at - 1], line[at]],
            long = Math.hypot(bx - ax, bz - az),
            way = [(bx - ax) / (long || 1), (bz - az) / (long || 1)]
        if (left <= long || at === line.length - 1)
            return {at: [ax + way[0] * Math.min(left, long), az + way[1] * Math.min(left, long)], way}
        left -= long
    }
    return {at: line[0], way: [0, 1]}
}
/** Where along a part of a leg its arrows stand: one in the middle, and one more for each 24 metres. */
export const arrowsOf = ({line, long}, by) => {
    const kept = keptRight(line, by),
        count = 1 + Math.floor(long / 24)
    return Array.from({length: count}, (_, at) => along(kept, (at + 0.5) / count))
}

// ---- on a map ----

const n = value => String(Math.round(value * 100) / 100)

/** The laid paths as SVG in metres, to lie over drawTown's ground: each part of a leg with a light edge, its own dashes and arrows, and no text.
 *  `wider` is how much larger than in the street all of it is, for a map too small to show it so. */
export function drawPaths(paths, {dark = false, wider = 1} = {}) {
    const edge = EDGES[dark ? "dark" : "day"],
        round = 'fill="none" stroke-linecap="round" stroke-linejoin="round"',
        head = `M${ARROW.map(point => point.join(" ").replace(" -", "-")).join("L")}Z`
    const [under, over] = [[], []]
    for (const {id, mark, legs} of paths) {
        const dash = LOOKS[mark].dash.map(metres => n(metres * wider)),
            by = LOOKS[mark].by * wider,
            color = colorOf(mark, dark)
        for (const part of legs.flatMap(({parts}) => parts)) {
            const path = curve(keptRight(part.line, by))
            under.push(
                `<path d="${path}" ${round} stroke="${edge}" stroke-width="${n((WIDE + EDGE * 2) * wider)}" stroke-opacity="0.75"/>`
            )
            over.push(
                `<path data-path="${id}" d="${path}" ${round} stroke="${color}" stroke-width="${n(WIDE * wider)}" stroke-dasharray="${dash.join(" ")}"/>`
            )
            for (const {at, way} of arrowsOf(part, by))
                over.push(
                    `<path d="${head}" transform="translate(${n(at[0])} ${n(at[1])}) rotate(${n((Math.atan2(way[1], way[0]) * 180) / Math.PI)})${wider === 1 ? "" : ` scale(${n(wider)})`}" fill="${color}" stroke="${edge}" stroke-width="0.24" stroke-linejoin="round"/>`
                )
        }
    }
    return under.join("") + over.join("")
}
