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
import {curve} from "./plan.mjs"
import {waysOf} from "./walk.mjs"

/**
 * How each mark is drawn: its color by day and in the dark, its dashes in metres (on, off), how far to the right of the middle of the
 * street it is kept, and the shape its stops' numbers stand in. So two that share a street lie beside each other, one that comes back
 * by the street it went has a line for each way, and they differ without color too. `walk` is what joins two paths in a chain.
 */
export const LOOKS = {
    bale: {day: "#0F5C52", dark: "#7FE0CB", dash: [0.05, 0.85], by: 0.45, shape: "square"},
    wheel: {day: "#5B2E8C", dark: "#CFB0FF", dash: [0.7, 0.75], by: 0.95, shape: "round"},
    order: {day: "#A13C0B", dark: "#FFB583", dash: [1.7, 0.85], by: 1.45, shape: "tag"},
    walk: {day: "#22332F", dark: "#F4E8CE", dash: [0.3, 1.5], by: 0.95, shape: "round"}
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
        found.set(key, {line: plainer(cells, 0.7), long: lengthOf(cells)})
    }
    return found.get(key)
}

/** What is drawn (shownOf) with its ways: each leg has its `line`, in the middle of the street, and how `long` it is; each path its sum. */
export function laid(shown, town) {
    return shown.map(path => {
        const legs = path.legs.map(leg => ({...leg, ...wayBetween(town, leg.from, leg.to)}))
        return {...path, legs, long: legs.reduce((sum, {long}) => sum + long, 0)}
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

/** The line kept to the right hand of whoever walks it, `by` metres from the middle. */
export const keptRight = (line, by) =>
    line.map(([x, z], at) => {
        const [before, after] = [line[Math.max(0, at - 1)], line[Math.min(line.length - 1, at + 1)]],
            [dx, dz] = [after[0] - before[0], after[1] - before[1]],
            long = Math.hypot(dx, dz) || 1
        return [x - (dz / long) * by, z + (dx / long) * by]
    })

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
/** Where along a leg its arrows stand: one in the middle, and one more for each 24 metres. */
export const arrowsOf = ({line, long}, by) => {
    const kept = keptRight(line, by),
        count = 1 + Math.floor(long / 24)
    return Array.from({length: count}, (_, at) => along(kept, (at + 0.5) / count))
}

// ---- on a map ----

const n = value => String(Math.round(value * 100) / 100)

/** The laid paths as SVG in metres, to lie over drawTown's ground: each leg with a light edge, its own dashes and arrows, and no text.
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
        for (const leg of legs) {
            const path = curve(keptRight(leg.line, by))
            under.push(
                `<path d="${path}" ${round} stroke="${edge}" stroke-width="${n((WIDE + EDGE * 2) * wider)}" stroke-opacity="0.75"/>`
            )
            over.push(
                `<path data-path="${id}" d="${path}" ${round} stroke="${color}" stroke-width="${n(WIDE * wider)}" stroke-dasharray="${dash.join(" ")}"/>`
            )
            for (const {at, way} of arrowsOf(leg, by))
                over.push(
                    `<path d="${head}" transform="translate(${n(at[0])} ${n(at[1])}) rotate(${n((Math.atan2(way[1], way[0]) * 180) / Math.PI)})${wider === 1 ? "" : ` scale(${n(wider)})`}" fill="${color}" stroke="${edge}" stroke-width="0.24" stroke-linejoin="round"/>`
                )
        }
    }
    return under.join("") + over.join("")
}
