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
/** How far from the middle of the street the outermost of them is. */
export const OUTER = Math.max(...Object.values(LOOKS).map(({by}) => by))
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

/** How far apart the points of a line are, in metres, and how far beside its street a way still belongs to it. */
const STEP = 0.5,
    VERGE = 0.6
/** Over so many metres a way turns from one street to the next, and so far from its door at most it is on its first. */
const TURN = 2,
    NEAR = 10

const ways = new WeakMap()
/** The ways between the doors of a town, each found once for the gates that are open: how `long` it is as it is walked, its `line`, and the
 *  same laid on the `middle` of its streets. A path keeps to the streets, also where someone in a hurry would cross the grass. */
function wayBetween(town, from, to) {
    const gates = town.walls.map(({isShut}) => isShut).join()
    if (ways.get(town)?.gates !== gates) {
        const middles = town.streets.map(({line, width}) => ({points: smooth(line, STEP), reach: width / 2 + VERGE}))
        ways.set(town, {gates, middles, find: waysOf(town, walkGrid(town), {grass: 3}).find, found: new Map()})
    }
    const {middles, find, found} = ways.get(town),
        key = `${from} ${to}`
    if (!found.has(key)) {
        const {cells} = find(town.houseOf(from).step, town.houseOf(to).step),
            line = smooth(plainer(cells, 0.7), STEP)
        found.set(key, {line, middle: onStreets(line, middles), long: lengthOf(cells)})
    }
    return found.get(key)
}

/** The place on a line that is nearest to a spot: how `far` it is, `at` how many points along the line, and which `way` the line leads there. The
 *  points of the line are near each other, so it is beside the nearest of them. */
function footOn(points, [x, z]) {
    let [near, least] = [0, Infinity]
    for (let index = 0; index < points.length; index++) {
        const [dx, dz] = [points[index][0] - x, points[index][1] - z],
            far = dx * dx + dz * dz
        if (far < least) [near, least] = [index, far]
    }
    let best = {far: Infinity}
    for (let index = Math.max(1, near); index <= Math.min(points.length - 1, near + 1); index++) {
        const [[ax, az], [bx, bz]] = [points[index - 1], points[index]],
            side = Math.hypot(bx - ax, bz - az) || 1,
            way = [(bx - ax) / side, (bz - az) / side],
            along = Math.min(side, Math.max(0, (x - ax) * way[0] + (z - az) * way[1])),
            far = Math.hypot(ax + way[0] * along - x, az + way[1] * along - z)
        if (far < best.far) best = {far, at: index - 1 + along / side, way}
    }
    return best
}
/** The point of a line at such a place, and all of its points from one place on it to another, which may be before it. */
const spotOn = (points, at) =>
    points[Math.floor(at)].map((value, axis) => value + (points[Math.ceil(at)][axis] - value) * (at % 1))
function stretch(points, from, to) {
    const between = points.slice(Math.floor(Math.min(from, to)) + 1, Math.ceil(Math.max(from, to)))
    return [spotOn(points, from), ...(to < from ? between.reverse() : between), spotOn(points, to)]
}

/** The streets a way takes: [{street, from, to (places on its middle), first, last (the points of the way that are on it)}]. */
function streetsOf(line, middles) {
    const ways = waysAt(line),
        runs = []
    line.forEach((spot, index) => {
        const last = runs.at(-1)
        // it stays on its street where another comes as near
        for (const street of last ? [last.street, ...middles] : middles) {
            const {far, at, way} = footOn(street.points, spot)
            if (far > street.reach || Math.abs(way[0] * ways[index][0] + way[1] * ways[index][1]) < 0.8) continue
            if (last?.street === street && last.last === index - 1) Object.assign(last, {to: at, last: index})
            else runs.push({street, from: at, to: at, first: index, last: index})
            return
        }
    })
    // one that is only crossed is none of them
    return runs.filter(({from, to}) => Math.abs(to - from) * STEP > TURN)
}
/** Leads what a way takes of its streets (`runs`) to the place before the door it begins or ends (`isEnd`) at. */
function toDoor(runs, step, isEnd, middles) {
    let run = runs.at(isEnd ? -1 : 0)
    const feet = middles.map(({points}) => footOn(points, step)),
        nearest = feet.reduce((best, {far}, index) => (far < feet[best].far ? index : best), 0),
        street = middles[nearest],
        {at} = feet[nearest]
    if (run.street !== street) {
        // it comes from another street, which leads into that of the door
        const corner = footOn(street.points, spotOn(run.street.points, isEnd ? run.to : run.from))
        if (corner.far > street.reach) return
        run = {street, from: corner.at, to: corner.at, first: run.last, last: run.first}
        runs.splice(isEnd ? runs.length : 0, 0, run)
    }
    // a door that lies behind it on its street is come to as it is walked
    if ((isEnd ? at - run.from : run.to - at) * (run.to - run.from) < 0) return
    Object.assign(run, isEnd ? {to: at, last: Infinity} : {from: at, first: -1})
}
/**
 * A way as every path has it that takes the same streets, so that what is drawn beside it lies beside theirs, and at one place on the map and in
 * the paving whatever else is on: straight out of its door to the middle of the street, along the middles of the streets, and in again at the
 * other door. Over a square, where no street leads, it goes as it is walked.
 */
function onStreets(line, middles) {
    const runs = streetsOf(line, middles),
        end = line.length - 1
    if (runs.length) {
        const isNear = [runs[0].first, end - runs.at(-1).last].map(count => count * STEP < NEAR)
        if (isNear[0]) toDoor(runs, line[0], false, middles)
        if (isNear[1]) toDoor(runs, line[end], true, middles)
    }
    // what is walked so near a street is left out, or the line would swing aside before it
    const aside = runs.length ? TURN / STEP : 0,
        walked = (after, before) => line.filter((_, index) => index > after + aside && index < before - aside),
        points = [line[0]]
    let last = 0
    for (const {street, from, to, first, last: next} of runs) {
        points.push(...walked(last, first), ...stretch(street.points, from, to))
        last = next
    }
    return eased(eased([...points, ...walked(last, end), line[end]]))
}
/** A line whose corners are rounded over TURN metres; its ends stay. */
const eased = line =>
    smooth(line, STEP).map((_, index, all) => {
        const by = Math.min(TURN / STEP / 2, index, all.length - 1 - index),
            near = all.slice(index - by, index + by + 1)
        return [0, 1].map(axis => near.reduce((sum, at) => sum + at[axis], 0) / near.length)
    })

/** Which way a line leads at each of its points. */
const waysAt = line =>
    line.map((_, at) => {
        const [[ax, az], [bx, bz]] = [line[Math.max(0, at - 1)], line[Math.min(line.length - 1, at + 1)]],
            long = Math.hypot(bx - ax, bz - az) || 1
        return [(bx - ax) / long, (bz - az) / long]
    })
/** How near two lines are that lie on each other, in metres. */
const SAME = 0.3
/**
 * The parts of a line where none of its path goes the same way before it, as [{line, long}]. Two lines on each other would fill each other's
 * gaps, and look like a line without dashes, which is no path of the town. All of it is one part as a rule.
 */
function newParts(line, earlier) {
    const ways = waysAt(line),
        runs = []
    let run = null
    line.forEach((spot, index) => {
        const isThere = other => {
            const {far, way} = footOn(other, spot)
            return far < SAME && way[0] * ways[index][0] + way[1] * ways[index][1] > 0.8
        }
        if (earlier.some(isThere)) return (run = null)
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

/** What is drawn (shownOf) with its ways: each leg has its `line` as it is walked, how `long` that is, and the `parts` of it that are drawn,
 *  which lie on the middles of the streets; each path its sum. */
export const laid = (shown, town) =>
    shown.map(path => {
        const drawn = []
        const legs = path.legs.map(leg => {
            const {line, middle, long} = wayBetween(town, leg.from, leg.to),
                parts = newParts(middle, drawn)
            drawn.push(middle)
            return {...leg, line, long, parts}
        })
        return {...path, legs, long: longOf(path, town)}
    })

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

/** How far each point of a line can go to its right, up to `most` metres, before it is `clear` metres from a house. */
function roomBeside(line, ways, {houses}, clear, most) {
    const boxes = houses.filter(({gate}) => !gate).map(({box}) => box),
        reach = clear + most
    return line.map((at, index) => {
        const right = [-ways[index][1], ways[index][0]]
        let room = most
        for (const {min, max} of boxes) {
            if (at.some((value, axis) => min[axis] - value > reach || value - max[axis] > reach)) continue
            // where it comes into the box and where it leaves it again
            let [from, to] = [0, room]
            for (const axis of [0, 1]) {
                const ends = [min[axis] - clear, max[axis] + clear].map(end => (end - at[axis]) / (right[axis] || 1e-9))
                from = Math.max(from, Math.min(...ends))
                to = Math.min(to, Math.max(...ends))
            }
            if (from < to) room = from
        }
        return room
    })
}
/**
 * A part of a way in the lane of its path: to the right hand of whoever walks it, `by` metres from the middle of the street. In a `town`,
 * where a line in the outermost lane, at `most` metres, would come nearer than `clear` metres to a house, all lanes are narrower by as much,
 * so each stays between the same two, and become so little by little. On the inner side of a bend a line is cut off where its two ends meet.
 */
export function laneOf(line, by, {town, most = by, clear = 0} = {}) {
    const ways = waysAt(line),
        around = (list, index) => list.slice(Math.max(0, index - TURN / STEP), index + TURN / STEP + 1),
        room = town ? roomBeside(line, ways, town, clear, most) : [],
        least = room.map((_, index) => Math.min(...around(room, index)))
    const lane = line.flatMap(([x, z], index) => {
        const [dx, dz] = ways[index],
            near = around(least, index),
            aside = town ? (by * near.reduce((sum, one) => sum + one, 0)) / near.length / most : by,
            spot = [x - dz * aside, z + dx * aside]
        return footOn(line, spot).far < aside - 0.05 ? [] : [spot]
    })
    return plainer(eased(lane.length > 1 ? lane : line), 0.04)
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
/** Where along a part of a leg, drawn as this line, its arrows stand: one in the middle, and one more for each 24 metres. */
export const arrowsOf = ({long}, line) => {
    const count = 1 + Math.floor(long / 24)
    return Array.from({length: count}, (_, at) => along(line, (at + 0.5) / count))
}

// ---- on a map ----

const n = value => String(Math.round(value * 100) / 100)

/** The laid paths as SVG in metres, to lie over drawTown's ground: each part of a leg with a light edge, its own dashes and arrows, and no text.
 *  `wider` is how much larger than in the street all of it is, for a map too small to show it so. With the `town` no line runs into a house. */
export function drawPaths(paths, {town, dark = false, wider = 1} = {}) {
    const edge = EDGES[dark ? "dark" : "day"],
        round = 'fill="none" stroke-linecap="round" stroke-linejoin="round"',
        head = `M${ARROW.map(point => point.join(" ").replace(" -", "-")).join("L")}Z`
    const [under, over] = [[], []]
    for (const {id, mark, legs} of paths) {
        const dash = LOOKS[mark].dash.map(metres => n(metres * wider)),
            lane = {town, most: OUTER * wider, clear: (WIDE / 2 + 0.15) * wider},
            color = colorOf(mark, dark)
        for (const part of legs.flatMap(({parts}) => parts)) {
            const line = laneOf(part.line, LOOKS[mark].by * wider, lane),
                path = curve(line)
            under.push(
                `<path d="${path}" ${round} stroke="${edge}" stroke-width="${n((WIDE + EDGE * 2) * wider)}" stroke-opacity="0.75"/>`
            )
            over.push(
                `<path data-path="${id}" d="${path}" ${round} stroke="${color}" stroke-width="${n(WIDE * wider)}" stroke-dasharray="${dash.join(" ")}"/>`
            )
            for (const {at, way} of arrowsOf(part, line))
                over.push(
                    `<path d="${head}" transform="translate(${n(at[0])} ${n(at[1])}) rotate(${n((Math.atan2(way[1], way[0]) * 180) / Math.PI)})${wider === 1 ? "" : ` scale(${n(wider)})`}" fill="${color}" stroke="${edge}" stroke-width="0.24" stroke-linejoin="round"/>`
                )
        }
    }
    return under.join("") + over.join("")
}
