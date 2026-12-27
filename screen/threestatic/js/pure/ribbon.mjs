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
// The paths of the business in the paving of the town: each dash of a path is an inlay with a light edge, with an arrowhead here and
// there, and before the door of each stop lies a plate in the shape of its path, with its number. All of it is flat, at one height and in
// one mesh, painted in the order of its triangles, so nothing in it can flicker; the stage keeps it above the stones.
// hemp: mr-three:outline/TownWalk#eplay
// hemp: mr-three:outline/TownWalk#epsto
import {smooth} from "./ground.mjs"
import {randomOf, triangulate} from "./mesh.mjs"
import {rgbOf} from "./palette.mjs"
import {ARROW, EDGES, LOOKS, OUTER, arrowsOf, colorOf, laneOf, stopsAt} from "./paths.mjs"
import {linear} from "./sky.mjs"

/** How high the ribbon lies over the paving, in metres. */
export const OVER = 0.006
/** Its sizes in metres, for who walks the streets and for who sees the town from high up, where fine lines would be lost: how wide a line
 *  is, the light edge about each piece, how much longer than on the map its dashes are, how far an arrowhead reaches from its middle, how
 *  much farther to the side it is kept, and how large a plate is, with its number. */
export const SIZES = {
    near: {wide: 0.3, rim: 0.055, dash: 1, arrow: 0.52, by: 1, plate: 0.86, digits: 0.48},
    far: {wide: 0.56, rim: 0.17, dash: 1.5, arrow: 1.25, by: 1.3, plate: 1.7, digits: 1.05}
}
/** How far a line stays from a house: what grows before one is as deep. */
const BESIDE = 0.95
/** How far apart two plates of a row are, as a part of their size, and how far the row is from where a person stands at the door. */
const GAP = 0.2,
    AHEAD = 1

/** The triangles of a band whose points are given in pairs, one of each side. */
const bandOf = pairs =>
    Array.from({length: pairs - 1}, (_, at) => at * 2).flatMap(at => [
        [at, at + 1, at + 2],
        [at + 2, at + 1, at + 3]
    ])

/** Flat shapes, points of [x, z] in triangles that look up, in layers: each is painted over the one before it. */
class Layers {
    constructor(count) {
        this.layers = Array.from({length: count}, () => ({points: [], colors: [], indices: []}))
    }
    add(layer, shape, triangles, rgb) {
        const {points, colors, indices} = this.layers[layer],
            first = points.length
        for (const at of shape) {
            points.push(at)
            colors.push(rgb)
        }
        for (const [a, b, c] of triangles) {
            const [[ax, az], [bx, bz], [cx, cz]] = [shape[a], shape[b], shape[c]],
                area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
            if (Math.abs(area) < 1e-7) continue
            indices.push(first + a, first + (area < 0 ? b : c), first + (area < 0 ? c : b))
        }
    }
    /** A shape and its edge, which is a layer deeper: the points counter-clockwise, x to the right and y up, as `place` puts them. */
    shape(layer, polygon, place, rgb, edge, rim) {
        for (const [on, points, color] of [
            [layer, grown(polygon, rim), edge],
            [layer + 1, polygon, rgb]
        ])
            this.add(on, points.map(place), triangulate(points), color)
    }
    toArrays() {
        const count = this.layers.reduce((sum, {points}) => sum + points.length, 0),
            positions = new Float32Array(count * 3),
            normals = new Float32Array(count * 3),
            colors = new Float32Array(count * 4),
            indices = new Uint32Array(this.layers.reduce((sum, layer) => sum + layer.indices.length, 0)),
            bounds = {min: [Infinity, OVER, Infinity], max: [-Infinity, OVER, -Infinity]}
        let [first, next] = [0, 0]
        for (const layer of this.layers) {
            layer.points.forEach(([x, z], at) => {
                positions.set([x, OVER, z], (first + at) * 3)
                normals[(first + at) * 3 + 1] = 1
                colors.set([...layer.colors[at], 1], (first + at) * 4)
                bounds.min = [Math.min(bounds.min[0], x), OVER, Math.min(bounds.min[2], z)]
                bounds.max = [Math.max(bounds.max[0], x), OVER, Math.max(bounds.max[2], z)]
            })
            for (const index of layer.indices) indices[next++] = first + index
            first += layer.points.length
        }
        return {positions, normals, colors, indices, triangles: indices.length / 3, bounds}
    }
}

/** A closed shape made larger by so much on every side; its corners stay sharp. */
export function grown(polygon, by) {
    return polygon.map(([x, y], at) => {
        const [before, after] = [polygon.at(at - 1), polygon[(at + 1) % polygon.length]],
            [a, b] = [
                [x - before[0], y - before[1]],
                [after[0] - x, after[1] - y]
            ].map(([dx, dy]) => [dy / Math.hypot(dx, dy), -dx / Math.hypot(dx, dy)]),
            // where the two sides meet when each is moved outward; a point is cut before it runs away
            part = by / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1])
        return [x + (a[0] + b[0]) * part, y + (a[1] + b[1]) * part]
    })
}

/** A line that can be asked for the point so many metres along it, also before its beginning and past its end. */
function trackOf(points) {
    const sums = [0]
    for (let at = 1; at < points.length; at++)
        sums.push(sums[at - 1] + Math.hypot(points[at][0] - points[at - 1][0], points[at][1] - points[at - 1][1]))
    let near = 1
    return {
        long: sums.at(-1),
        at(along) {
            while (near < points.length - 1 && sums[near] < along) near++
            while (near > 1 && sums[near - 1] > along) near--
            const [[ax, az], [bx, bz]] = [points[near - 1], points[near]],
                long = sums[near] - sums[near - 1] || 1,
                [dx, dz] = [(bx - ax) / long, (bz - az) / long],
                so = along - sums[near - 1]
            return {at: [ax + dx * so, az + dz * so], across: [-dz, dx]}
        }
    }
}

/** One dash with round ends, from and to so many metres along a track. */
function inlay(layers, layer, track, [from, to], half, rgb) {
    const round = half * Math.SQRT1_2,
        parts = Math.max(1, Math.ceil((to - from) / 0.85)),
        middle = Array.from({length: parts + 1}, (_, at) => [from + ((to - from) * at) / parts, half]),
        stations = [[from - half, 0], [from - round, round], ...middle, [to + round, round], [to + half, 0]] // prettier-ignore
    const shape = stations.flatMap(([along, wide]) => {
        const {at, across} = track.at(along)
        return [wide, -wide].map(by => at.map((value, axis) => value + across[axis] * by))
    })
    layers.add(layer, shape, bandOf(stations.length), rgb)
}

// ---- arrowheads and plates ----

/** The shapes of the numbers, about a middle, for a size of 1. */
const SHAPES = {
    square: [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5]
    ],
    round: Array.from({length: 24}, (_, at) => [Math.cos((at * Math.PI) / 12) * 0.54, Math.sin((at * Math.PI) / 12) * 0.54]),
    tag: [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.2],
        [0.2, 0.5],
        [-0.5, 0.5]
    ]
}

const scaled = (shape, by) => shape.map(point => point.map(value => value * by))
const arc = (x, y, wide, high, from, to) => {
    const count = Math.max(3, Math.round(Math.abs(to - from) / 24))
    return Array.from({length: count + 1}, (_, at) => {
        const angle = ((from + ((to - from) * at) / count) * Math.PI) / 180
        return [x + Math.cos(angle) * wide, y + Math.sin(angle) * high]
    })
}
/** The strokes of each digit in a box 0.6 wide and 1 high. */
// prettier-ignore
const DIGITS = [
    [arc(0.3, 0.5, 0.28, 0.5, 90, 450)],
    [[[0.1, 0.76], [0.36, 1], [0.36, 0]]],
    [[...arc(0.3, 0.71, 0.27, 0.29, 165, -38), [0.03, 0], [0.6, 0]]],
    [arc(0.28, 0.75, 0.25, 0.25, 150, -90), arc(0.28, 0.255, 0.3, 0.255, 90, -150)],
    [[[0.44, 0], [0.44, 1], [0, 0.3], [0.62, 0.3]]],
    [[[0.55, 1], [0.12, 1], [0.07, 0.54], ...arc(0.28, 0.32, 0.3, 0.32, 110, -145)]],
    [arc(0.3, 0.31, 0.28, 0.31, 0, 360), arc(0.62, 0.3, 0.6, 0.7, 180, 104)],
    [[[0, 1], [0.58, 1], [0.2, 0]]],
    [arc(0.3, 0.76, 0.24, 0.24, 90, 450), arc(0.3, 0.265, 0.3, 0.265, 90, 450)],
    [arc(0.3, 0.69, 0.28, 0.31, 0, 360), arc(-0.02, 0.7, 0.6, 0.7, 0, -76)]
]
const STROKE = 0.082
/** The line under a digit that would be another one upside down. */
const UNDER = [
    [0.02, -0.24],
    [0.58, -0.24]
]

/** A stroke along points as the two sides of its band, which keeps its breadth at a bend. */
function sidesOf(line, half) {
    const across = line.slice(1).map(([x, y], at) => {
        const [dx, dy] = [x - line[at][0], y - line[at][1]],
            long = Math.hypot(dx, dy)
        return [-dy / long, dx / long]
    })
    return line.flatMap(([x, y], at) => {
        const [a, b] = [across[Math.max(0, at - 1)], across[Math.min(across.length - 1, at)]],
            by = half / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1])
        return [by, -by].map(part => [x + (a[0] + b[0]) * part, y + (a[1] + b[1]) * part])
    })
}

/** A number about a middle, `high` metres high, put down by `place`. */
function writeNumber(layers, layer, number, high, place, rgb) {
    const digits = [...String(number)].map(Number),
        // two are a little smaller, or they would not fit on a plate
        size = digits.length > 1 ? high * 0.92 : high,
        // one comes to a plate from any side, and a 6 is a 9 from behind: a line under each tells which it is
        under = number === 6 || number === 9 ? [UNDER] : [],
        middle = under.length ? 0.38 : 0.5
    digits.forEach((digit, index) => {
        const left = (index - (digits.length - 1) / 2) * 0.76 - 0.3
        for (const line of [...DIGITS[digit], ...under]) {
            const shape = sidesOf(line, STROKE).map(([x, y]) => place([(x + left) * size, (y - middle) * size]))
            layers.add(layer, shape, bandOf(line.length), rgb)
        }
    })
}

/** Where the plates of a town's stops lie: [{house, mark, number, at: [x, z], out}], those of one house in a row across its door, in the order
 *  they are walked: for whoever comes to the door, and from high up (`far`) as on a map, from west to east or from north to south. */
export function platesOf(laid, town, far = false) {
    const size = SIZES[far ? "far" : "near"].plate
    return Object.entries(stopsAt(laid)).flatMap(([id, stops]) => {
        const {step, out} = town.houseOf(id),
            [sin, cos] = [Math.sin(out), Math.cos(out)],
            // what is to the right for one who faces a door that looks east is north
            turn = far && cos - sin < 0 ? -1 : 1
        return stops.map(({mark, number}, index) => {
            const side = (index - (stops.length - 1) / 2) * size * (1 + GAP) * turn,
                at = [step[0] + sin * AHEAD + cos * side, step[1] + cos * AHEAD - sin * side]
            return {house: id, mark, number, out, at}
        })
    })
}

/** Where the dashes of so many metres are, [[from, to]], for lengths of (on, off, and so on): as many as there is room for, all of it drawn
 *  out a little, so that the last ends where the metres do. */
function dashesIn(metres, lengths) {
    const dashes = []
    for (let at = 0, from = 0; from + lengths[at] <= metres; at = (at + 2) % lengths.length) {
        dashes.push([from, from + lengths[at]])
        from += lengths[at] + lengths[at + 1]
    }
    const out = metres / (dashes.at(-1)?.[1] || 1)
    return dashes.map(ends => ends.map(end => end * out))
}

/** The dashes and arrowheads of a part of a leg. The arrowheads stand where the map has them, each with room between the dashes. */
function drawPart(layers, part, town, {dash, by}, size, {color, edge, random}) {
    const line = laneOf(part.line, by * size.by, {town, most: OUTER * size.by, clear: BESIDE}),
        track = trackOf(smooth(line, 0.4)),
        count = arrowsOf(part, line).length,
        arrows = Array.from({length: count}, (_, at) => (track.long * (at + 0.5)) / count),
        lengths = dash.map(long => long * size.dash),
        [behind, before] = [-0.7, 1].map(end => end * size.arrow + Math.sign(end) * size.wide * 0.9),
        stretches = [0, ...arrows].map((from, at) => [at ? from + before : 0, at < count ? arrows[at] + behind : track.long])
    for (const [from, to] of stretches)
        for (const ends of dashesIn(to - from, lengths)) {
            // no two stones are of quite one tone
            const tone = 1 + random.around(0, 0.09),
                stone = color.map(part => part * tone),
                [first, last] = ends.map(end => from + end)
            inlay(layers, 0, track, [first, last], size.wide / 2 + size.rim, edge)
            inlay(layers, 1, track, [first, last], size.wide / 2, stone)
        }
    for (const arrow of arrows) {
        const {at, across} = track.at(arrow),
            [x, z] = at,
            [ax, az] = across,
            place = ([ahead, right]) => [x + az * ahead + ax * right, z - ax * ahead + az * right]
        layers.shape(2, scaled(ARROW, size.arrow), place, color, edge, size.rim)
    }
}

/** The laid paths (paths.mjs) in a town as arrays with colors, all paths in one; null when nothing is laid. `far` is for a view from high
 *  up. */
export function buildRibbon(laid, town, {dark = false, far = false} = {}) {
    if (!laid?.some(({legs}) => legs.length)) return null
    const size = SIZES[far ? "far" : "near"],
        rgb = hex => rgbOf(hex).map(linear),
        colorFor = mark => rgb(colorOf(mark, dark)),
        edge = rgb(EDGES[dark ? "dark" : "day"]),
        random = randomOf("inlay"),
        // the edges of the dashes, the dashes, the arrowheads and the plates, each over its edge, and the numbers
        layers = new Layers(7)
    for (const {mark, legs} of laid)
        for (const part of legs.flatMap(({parts}) => parts))
            drawPart(layers, part, town, LOOKS[mark], size, {color: colorFor(mark), edge, random})
    for (const {mark, number, out, at} of platesOf(laid, town, far)) {
        // its top is toward the door, and from high up it is north, as on a map
        const [sin, cos] = far ? [0, 1] : [Math.sin(out), Math.cos(out)],
            place = ([right, up]) => [at[0] + cos * right - sin * up, at[1] - sin * right - cos * up]
        layers.shape(4, scaled(SHAPES[LOOKS[mark].shape], size.plate), place, colorFor(mark), edge, size.rim)
        writeNumber(layers, 6, number, size.digits, place, edge)
    }
    return layers.toArrays()
}

// ---- the way that is shown ----

/** How the dots lie that lead someone on: metres from one to the next, and how large each is. In a room both are smaller. */
const DOTS = {street: {apart: 1.4, size: 0.62}, room: {apart: 0.55, size: 0.24}}
/** The color of who walks, on the maps too, so nothing else that lies there has it; and with a light middle a dot is none of a path's. */
const LEAD = {day: "#C0482F", dark: "#FF8F6B"}

/** A line as dots, {arrays, dots: [[x, z]]}: each a disc with an edge and a middle, all of as many triangles, in the order they are walked. The first is a step
 *  away from where the line begins. */
export function buildDots(line, {dark = false, isInside = false} = {}) {
    const {apart, size} = DOTS[isInside ? "room" : "street"],
        track = trackOf(line),
        count = Math.max(1, Math.floor(track.long / apart)),
        dots = Array.from({length: count}, (_, at) => track.at(((at + 1) * track.long) / count).at),
        [color, edge] = [LEAD[dark ? "dark" : "day"], EDGES[dark ? "dark" : "day"]].map(hex => rgbOf(hex).map(linear)),
        round = SHAPES.round.filter((_, at) => at % 2 === 0),
        layers = new Layers(1)
    for (const [x, z] of dots)
        // one after the other in one layer, so that the first of them can be left out
        for (const [part, rgb] of [
            [size + 0.22 * size, edge],
            [size, color],
            [size * 0.42, edge]
        ])
            layers.add(0, round.map(([a, b]) => [x + a * part, z - b * part]), triangulate(round), rgb) // prettier-ignore
    return {arrays: layers.toArrays(), dots}
}
