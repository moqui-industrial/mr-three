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
// The ground of the town: grass that rises to hills outside it, streets of flags and lanes of earth, the squares, the paths to the doors,
// and the river and the race in their channels. A person walks at a height of 0, which is the top of the paving; everything else
// lies a few millimetres to centimetres below it, each on a level of its own, so that no two are drawn in one place.
import {distanceTo, inArea} from "./layout.mjs"
import {Mesh, meshOf, randomOf} from "./mesh.mjs"
import {pathOf} from "./plan.mjs"

const LEVEL = {grass: -0.05, verge: -0.04, yard: -0.034, lane: -0.028, street: -0.021, square: -0.014, stones: 0}

/** Smooth noise over the ground, 0 to 1, with bumps about a metre apart; scale the point for others. */
export function noiseOf(seed) {
    const corner = (x, z) => {
        let mixed = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 2147483647)) | 0
        mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177)
        return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
    }
    return (x, z) => {
        const [i, k] = [Math.floor(x), Math.floor(z)]
        const [u, v] = [x - i, z - k].map(part => part * part * (3 - 2 * part))
        const near = corner(i, k) * (1 - u) + corner(i + 1, k) * u
        const far = corner(i, k + 1) * (1 - u) + corner(i + 1, k + 1) * u
        return near * (1 - v) + far * v
    }
}

/** A line of points as the map draws it, bent smoothly at each, as points about `step` metres apart. */
export function smooth(line, step = 1) {
    if (line.length < 3) return divide(line, step)
    const dense = [line[0]]
    let from = line[0]
    for (let at = 1; at < line.length - 1; at++) {
        const bend = line[at],
            next = line[at + 1],
            to = at === line.length - 2 ? next : [(bend[0] + next[0]) / 2, (bend[1] + next[1]) / 2]
        for (let part = 1; part <= 12; part++) {
            const t = part / 12
            dense.push([0, 1].map(axis => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * bend[axis] + t * t * to[axis]))
        }
        from = to
    }
    return divide(dense, step)
}
function divide(line, step) {
    const long = line.slice(1).reduce((sum, at, i) => sum + Math.hypot(at[0] - line[i][0], at[1] - line[i][1]), 0)
    const count = Math.max(1, Math.round(long / step))
    const points = [line[0]]
    let [piece, gone] = [1, 0]
    for (let at = 1; at < count; at++) {
        const wanted = (long * at) / count
        for (;;) {
            const [a, b] = [line[piece - 1], line[piece]]
            const length = Math.hypot(b[0] - a[0], b[1] - a[1])
            if (gone + length >= wanted || piece === line.length - 1) {
                const part = length ? (wanted - gone) / length : 0
                points.push([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part])
                break
            }
            gone += length
            piece++
        }
    }
    points.push(line.at(-1))
    return points
}

/** Points with the way across the line at each, to its left: [{at, across}]. */
function ribs(points) {
    return points.map((at, i) => {
        const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        return {at, across: [(b[1] - a[1]) / long, -(b[0] - a[0]) / long]}
    })
}
const beside = ({at, across}, reach) => [at[0] + across[0] * reach, at[1] + across[1] * reach]

/** A flat face with its corners in either order: it always looks up, and is a fan from the first of them. */
export function lay(mesh, points, y, paint) {
    let area = 0
    points.forEach(([x, z], at) => {
        const [nx, nz] = points[(at + 1) % points.length]
        area += x * nz - nx * z
    })
    const [first, ...others] = points.map(([x, z]) => [x, y, z])
    mesh.face([first, ...(area > 0 ? others.reverse() : others)], paint)
}

/** What a river and a street outside the town follow: a line that ends at the town's edge goes on as its last piece leads. */
export function onward(line, {min, max}, far) {
    const ends = ([x, z]) => Math.min(x - min[0], max[0] - x, z - min[1], max[1] - z) < 3
    const past = ([x, z], [fromX, fromZ]) => {
        const long = Math.hypot(x - fromX, z - fromZ)
        return [x + ((x - fromX) / long) * far, z + ((z - fromZ) / long) * far]
    }
    return [
        ...(ends(line[0]) ? [past(line[0], line[1])] : []),
        ...line,
        ...(ends(line.at(-1)) ? [past(line.at(-1), line.at(-2))] : [])
    ]
}

// ---- water ----

/** The river falls over a weir beside the mill: above it the water stands as high as in the race that is led off there. */
const WEIR = {z: -31, long: 2.2}
const HIGH = -0.32
const LOW = -0.85
/** How high the water of the layout stands at a place, by its id and its z. */
export const surfaceOf = (id, z) =>
    id !== "river" || z < WEIR.z ? HIGH : z > WEIR.z + WEIR.long ? LOW : HIGH + ((LOW - HIGH) * (z - WEIR.z)) / WEIR.long

/** The waters as the ground, the glints on them and whoever asks for a height read them: [{id, width, line, points}]. */
export const waters = town =>
    town.water.map(({id, line, width}) => {
        const long = onward(line, town.extent, 190)
        return {id, width, line: long, points: smooth(long, 1.6)}
    })

const inWater = (at, all, but, margin = 0) =>
    all.some(water => water !== but && distanceTo(at, water.points) < water.width / 2 + margin)

/** Water, its banks of stone and the grass beside them, as {water, banks, verges}. */
export function buildWater(town, {seed = 3} = {}) {
    const all = waters(town),
        random = randomOf(seed)
    const water = new Mesh(),
        banks = new Mesh(),
        verges = new Mesh()
    for (const one of all) {
        const {id, width, points} = one,
            half = width / 2,
            lines = ribs(points)
        for (let at = 1; at < lines.length; at++) {
            const [a, b] = [lines[at - 1], lines[at]],
                [low, high] = [surfaceOf(id, b.at[1]), surfaceOf(id, a.at[1])]
            const falls = Math.abs(low - high) > 0.01
            const cuts = [-1, -0.55, 0, 0.55, 1]
            for (let cut = 1; cut < cuts.length; cut++) {
                const corner = (rib, part, y) => {
                    const [x, z] = beside(rib, part * half)
                    return [x, y, z]
                }
                const [c, d] = [cuts[cut - 1], cuts[cut]]
                const tone = part => (falls ? 3.4 : 4.6 - Math.abs(part) * 1.5) + random.around(0, falls ? 1.6 : 0.12)
                const tones = new Map()
                const face = [corner(a, d, high), corner(a, c, high), corner(b, c, low), corner(b, d, low)]
                face.forEach((point, i) => tones.set(point, tone([d, c, c, d][i])))
                water.faceTo(face, [0, 1, 0], [falls ? "foam" : "water", point => tones.get(point) ?? 4])
            }
            for (const way of [-1, 1]) {
                const middle = beside(b, way * (half + 0.2))
                if (inWater(middle, all, one, -0.1) || inWater(beside(a, way * (half + 0.2)), all, one, -0.1)) continue
                bank(banks, verges, random, a, b, way, half, Math.min(low, high))
            }
        }
    }
    return {water: water.toArrays(), banks: banks.toArrays(), verges: verges.toArrays()}
}

/** One stretch of a bank: the wall down to the water, uneven coping stones, and the grass that covers the edge of the ground's grid. */
function bank(mesh, verges, random, a, b, way, half, level) {
    const role = random.chance(0.24) ? "ironstone" : "stone"
    const shade = (role === "stone" ? 3.7 : 5.8) + random.around(0, 0.8)
    const [top, wide] = [0.1 + random.between(0, 0.09), 0.5 + random.around(0, 0.08)]
    const edge = (rib, reach, y) => {
        const [x, z] = beside(rib, way * reach)
        return [x, y, z]
    }
    const [x, z] = [way * b.across[0], way * b.across[1]]
    const [inward, outward, upward] = [[-x, 0, -z], [x, 0, z], [0, 1, 0]] // prettier-ignore
    mesh.faceTo([edge(a, half, top), edge(b, half, top), edge(b, half, level - 0.4), edge(a, half, level - 0.4)], inward, [role, ([, y]) => shade - 1.6 + (y > 0 ? 0.8 : 0)]) // prettier-ignore
    mesh.faceTo([edge(a, half + wide, top), edge(b, half + wide, top), edge(b, half, top), edge(a, half, top)], upward, [role, shade + 0.6]) // prettier-ignore
    mesh.faceTo([edge(a, half + wide, -0.06), edge(b, half + wide, -0.06), edge(b, half + wide, top), edge(a, half + wide, top)], outward, [role, shade - 0.4]) // prettier-ignore
    const verge = [edge(a, half + 3.9, LEVEL.verge), edge(b, half + 3.9, LEVEL.verge), edge(b, half + 0.4, LEVEL.verge), edge(a, half + 0.4, LEVEL.verge)] // prettier-ignore
    verges.faceTo(verge, upward, ["grass", 4.4 + random.around(0, 0.4)])
}

// ---- the land ----

/** How high the land is, outside the town and its river: hills that begin a way from it. */
export function landOf(town) {
    const noise = noiseOf(5),
        {min, max} = town.extent,
        all = waters(town),
        roads = town.streets.map(({line}) => onward(line, town.extent, 60)).filter((line, at) => line.length > town.streets[at].line.length) // prettier-ignore
    const ease = part => {
        const at = Math.max(0, Math.min(1, part))
        return at * at * (3 - 2 * at)
    }
    return (x, z) => {
        const out = Math.hypot(Math.max(min[0] + 4 - x, 0, x - max[0]), Math.max(min[1] + 14 - z, 0, z - max[1]))
        if (!out) return 0
        const river = Math.min(...all.map(({line}) => distanceTo([x, z], line)))
        const swell = noise(x / 46, z / 46) * 0.65 + noise(x / 19 + 9, z / 19) * 0.35
        // the hills stand back in the south, where a visitor comes from and the camera is
        const south = 1 - 0.75 * ease((z - 30) / 50)
        // a road that leaves the town goes through a valley of its own
        const road = Math.min(...roads.map(line => distanceTo([x, z], line)))
        return ease((out - 6) / 90) * ease((river - 7) / 40) * ease((road - 7) / 30) * (5 + swell * 26) * south
    }
}

/** Coordinates of a grid that is fine from `low` to `high` and coarser the farther it goes, out to `far` metres beyond. */
function spread(low, high, fine, far) {
    const inner = []
    const count = Math.ceil((high - low) / fine)
    for (let at = 0; at <= count; at++) inner.push(low + ((high - low) * at) / count)
    const outer = []
    for (let step = fine * 1.5, gone = step; gone < far; step = Math.min(24, step * 1.32), gone += step) outer.push(gone)
    return [...outer.map(gone => low - gone).reverse(), ...inner, ...outer.map(gone => high + gone)]
}

export function buildLand(town, {fine = 3} = {}) {
    const height = landOf(town),
        noise = noiseOf(8),
        random = randomOf(17),
        all = waters(town),
        {min, max} = town.extent
    const xs = spread(min[0], max[0], fine, 250),
        zs = spread(min[1], max[1], fine, 250)
    const grid = zs.map(z =>
        xs.map(x => {
            // the bent line is asked only near the straight one, which has few pieces
            const wet = all.some(
                ({line, points, width}) =>
                    distanceTo([x, z], line) < width / 2 + 5 && distanceTo([x, z], points) < width / 2 + 0.35
            )
            // deep enough that the slope down to it is under the water where the water begins
            const y = wet ? -9 : height(x, z) + LEVEL.grass
            const tone = 2.9 + noise(x / 11, z / 11) * 2 + noise(x / 3.1 + 40, z / 3.1) * 1.1
            return {point: [x, y, z], tone}
        })
    )
    return meshOf(mesh => {
        for (let row = 1; row < zs.length; row++)
            for (let column = 1; column < xs.length; column++) {
                const [a, b, c, d] = [grid[row - 1][column - 1], grid[row - 1][column], grid[row][column], grid[row][column - 1]]
                // the way a cell is cut changes from one to the next, or the ground would show a slope of lines
                const cut = random.chance(0.5)
                for (const corners of cut
                    ? [
                          [a, d, c],
                          [a, c, b]
                      ]
                    : [
                          [a, d, b],
                          [d, c, b]
                      ]) {
                    // prettier-ignore
                    if (corners.every(({point}) => point[1] < -1)) continue
                    const tones = new Map(corners.map(({point, tone}) => [point, tone]))
                    const high = Math.max(...corners.map(({point}) => point[1]))
                    // meadow on the slopes, darker wood and heath higher up
                    const role = high > 11 && noise(corners[0].point[0] / 30, corners[0].point[2] / 30) > 0.45 ? "leaf" : "grass"
                    mesh.face(corners.map(({point}) => point), [role, point => tones.get(point)]) // prettier-ignore
                }
            }
    })
}

// ---- streets and squares ----

/** The flags of a street and of a square: a role, its shade and how many of a hundred. */
const FLAGS = [
    ["road", 5, 36],
    ["road", 6, 20],
    ["stone", 5.6, 20],
    ["stone", 4.3, 11],
    ["ironstone", 7, 13]
]
const flagOf = random => {
    let left = random.between(0, 100)
    for (const [role, shade, part] of FLAGS) if ((left -= part) < 0) return [role, shade + random.around(0, 0.4)]
    return ["road", 5]
}

/** The rings of flags about a fountain: from and to how far from its middle, and how many flags. */
const RINGS = [
    [2.3, 3.26, 14],
    [3.36, 4.2, 18],
    [4.3, 5.3, 22]
]

/** How far each way lies over the one before it, so that where two cross only one is seen. */
const OVER = 0.0012

/** The flags that are laid, asked whether another would lie on one of them: two in one plane flicker. */
class Laid {
    constructor() {
        this.cells = new Map()
    }
    /** Lays a flag, unless it would lie on one that is there; true when it is laid. */
    add(corners) {
        const middle = [0, 1].map(axis => corners.reduce((sum, at) => sum + at[axis], 0) / corners.length),
            reach = Math.max(...corners.map(at => Math.hypot(at[0] - middle[0], at[1] - middle[1]))),
            // no flag is longer than a cell
            [i, k] = middle.map(value => Math.floor(value / 2.5))
        for (let x = i - 1; x <= i + 1; x++)
            for (let z = k - 1; z <= k + 1; z++)
                for (const other of this.cells.get(x * 1000 + z) || [])
                    if (
                        Math.hypot(other.middle[0] - middle[0], other.middle[1] - middle[1]) < other.reach + reach &&
                        isOver(corners, other.corners)
                    )
                        return false
        const key = i * 1000 + k
        if (!this.cells.has(key)) this.cells.set(key, [])
        this.cells.get(key).push({corners, middle, reach})
        return true
    }
}
/** Whether two flags share more than a finger's breadth: no side of either has them apart. */
const isOver = (a, b) =>
    [a, b].every(shape =>
        shape.every(([x, z], at) => {
            const [nx, nz] = shape[(at + 1) % shape.length]
            const long = Math.hypot(nx - x, nz - z)
            const spans = [a, b].map(points => {
                const far = points.map(([px, pz]) => ((px - x) * (nz - z) - (pz - z) * (nx - x)) / long)
                return [Math.min(...far), Math.max(...far)]
            })
            return spans[0][1] > spans[1][0] + 0.02 && spans[1][1] > spans[0][0] + 0.02
        })
    )

/** The streets that carts use are paved, and the side lanes are earth with a flag here and there. */
const isPaved = ({width}) => width >= 4

export function buildStreets(town, {plain = false, doors = null} = {}) {
    const random = randomOf(31),
        noise = noiseOf(12)
    const mesh = new Mesh()
    const areas = town.squares.map(({area}) => area)
    const inSquare = at => areas.some(area => inArea(at, area))
    const streets = town.streets.map(street => ({
        ...street,
        points: smooth(onward(street.line, town.extent, 60), 0.98)
    }))
    // the edge of a way is worn, and grass comes into it
    const worn = (points, width, y, [role, shade], {ragged = 0.42} = {}) => {
        const lines = ribs(points).map((rib, at) => {
            const reach = way => width / 2 + (noise(at / 2.3, way * 7 + width) - 0.35) * ragged
            return [reach(1), width / 2 - 0.5, 0.5 - width / 2, -reach(-1)].map(across => beside(rib, across))
        })
        for (let at = 1; at < lines.length; at++)
            for (let strip = 0; strip < 3; strip++) {
                const [a, b] = [lines[at - 1], lines[at]]
                const dark = new Set([a[0], b[0], a[3], b[3]])
                const points = [a[strip], a[strip + 1], b[strip + 1], b[strip]]
                const tones = new Map(points.map(([x, z]) => [`${x} ${z}`, shade + noise(x / 3, z / 3) * 0.7]))
                for (const point of dark) if (points.includes(point)) tones.set(`${point[0]} ${point[1]}`, shade - 0.9)
                lay(mesh, points, y, [role, ([x, , z]) => tones.get(`${x} ${z}`)])
            }
    }
    streets
        .filter(street => !isPaved(street))
        .forEach(({points, width}, at) => worn(points, width + 0.3, LEVEL.lane + at * OVER, ["road", 3.9]))
    streets.filter(isPaved).forEach(({points, width}, at) => worn(points, width + 0.5, LEVEL.street + at * OVER, ["road", 3.5]))
    for (const {area} of town.squares) {
        const middle = [0, 1].map(axis => area.reduce((sum, at) => sum + at[axis], 0) / area.length)
        lay(mesh, area.map(at => at.map((value, axis) => value + (value - middle[axis]) * 0.02)), LEVEL.square, ["road", 3.4]) // prettier-ignore
    }

    // from each door to its street
    const paths = []
    for (const house of town.houses) {
        if (house.gate || doors?.get(house.id) === "garden") continue
        const line = divide(pathOf(house, town), 0.92)
        if (line.length < 2) continue
        paths.push({points: line, width: 1.7})
        worn(line, 2, LEVEL.lane - 0.003, ["road", 3.8])
    }
    // the ground beside a wall is trodden and stays dry
    for (const house of town.houses) {
        const {min, max} = house.box
        if (house.gate || house.build?.kind === "forum" || doors?.get(house.id) === "garden") continue
        const round = [[min[0], max[1]], [max[0], max[1]], [max[0], min[1]], [min[0], min[1]]] // prettier-ignore
        const out = round.map(([x, z]) => [x + (x === min[0] ? -1 : 1) * 0.95, z + (z === min[1] ? -1 : 1) * 0.95])
        const near = new Set(round.map(String))
        round.forEach((at, side) => {
            const next = (side + 1) % 4
            lay(mesh, [out[side], out[next], round[next], at], LEVEL.yard, ["road", ([x, , z]) => (near.has(String([x, z])) ? 2.2 : 3.6)]) // prettier-ignore
        })
    }
    if (plain) return mesh.toArrays()

    const taken = [] // the streets whose flags are laid
    const isTaken = at => taken.some(({points, width}) => distanceTo(at, points) < width / 2 - 0.12)
    const laid = new Laid()
    const flag = (corners, paint) => {
        if (!laid.add(corners)) return false
        const middle = [0, 1].map(axis => corners.reduce((sum, at) => sum + at[axis] / corners.length, 0))
        // the joints: every flag is a finger smaller than its place
        const size = corners.map(at => Math.hypot(at[0] - middle[0], at[1] - middle[1]))
        lay(mesh, corners.map((at, i) => at.map((value, axis) => value - ((value - middle[axis]) / size[i]) * 0.028)), LEVEL.stones, paint) // prettier-ignore
        return true
    }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const pave = ({points, width}, {part = 1, inside = false} = {}) => {
        const lines = ribs(points)
        const count = Math.max(2, Math.round(width / 0.98))
        const cutsOf = () => {
            const cuts = [0]
            const shift = random.between(-0.3, 0.3)
            for (let cut = 1; cut < count; cut++) cuts.push((cut + shift + random.around(0, 0.14)) / count)
            return [...cuts, 1]
        }
        for (let at = 1; at < lines.length; at++) {
            const cuts = cutsOf()
            for (let stone = 0; stone < count; stone++) {
                const edge = stone === 0 || stone === count - 1
                const chance = part < 1 ? part * (edge ? 1.4 : 0.6) : edge ? 0.9 : 1
                const [tone, shows] = [flagOf(random), random.chance(chance)]
                const reach = cut => (cut - 0.5) * width
                const corners = [
                    beside(lines[at - 1], reach(cuts[stone])),
                    beside(lines[at - 1], reach(cuts[stone + 1])),
                    beside(lines[at], reach(cuts[stone + 1])),
                    beside(lines[at], reach(cuts[stone]))
                ]
                const middle = [0, 1].map(axis => corners.reduce((sum, corner) => sum + corner[axis] / 4, 0))
                if (!shows || (!inside && inSquare(middle)) || isTaken(middle)) continue
                // where another way's flags leave no room for a whole one, half of one may do
                const [a, b, c, d] = corners
                const [left, right] = [mid(a, d), mid(b, c)]
                ;[corners, [a, b, right, left], [left, right, c, d]].some(piece => flag(piece, tone))
            }
        }
    }
    for (const street of streets.filter(isPaved)) {
        pave(street)
        taken.push(street)
    }
    for (const path of paths) {
        pave(path)
        taken.push(path)
    }
    for (const street of streets.filter(street => !isPaved(street))) {
        pave(street, {part: 0.17})
        taken.push(street)
    }

    // a square is laid in rows across it, and in rings about its fountain
    for (const {id, area} of town.squares) {
        const fountain = (town.objects || []).find(({kind, at}) => kind === "fountain" && inArea(at, area))
        const [x0, x1, z0, z1] = [0, 1].flatMap(axis => [Math.min, Math.max].map(pick => pick(...area.map(at => at[axis]))))
        const far = at => (fountain ? Math.hypot(at[0] - fountain.at[0], at[1] - fountain.at[1]) : Infinity)
        for (const [from, to, sides] of fountain ? RINGS : [])
            for (let at = 0; at < sides; at++) {
                const shift = from * 0.7
                const [a, b] = [((at + shift) / sides) * 2 * Math.PI, ((at + 1 + shift) / sides) * 2 * Math.PI]
                const point = (angle, radius) => [
                    fountain.at[0] + Math.cos(angle) * radius,
                    fountain.at[1] + Math.sin(angle) * radius
                ]
                const paint = from < 3 || from > 4 ? ["ironstone", 5.6 + random.around(0, 0.8)] : flagOf(random)
                flag([point(a, from), point(b, from), point(b, to), point(a, to)], paint)
            }
        for (let z = z0, row = 0; z < z1; row++) {
            const deep = random.between(0.95, 1.4)
            for (let x = x0 - random.between(0, 1); x < x1; ) {
                const wide = random.between(0.9, 2)
                const corners = [
                    [x, z],
                    [x + wide, z],
                    [x + wide, z + deep],
                    [x, z + deep]
                ]
                x += wide
                const paint = flagOf(random)
                const middle = [corners[0][0] + wide / 2, z + deep / 2]
                if (
                    corners.filter(at => inArea(at, area)).length < 3 ||
                    !inArea(middle, area) ||
                    corners.some(at => far(at) < RINGS.at(-1)[1] - 0.1)
                )
                    continue
                if (id === "landing" && inWater(middle, waters(town), null, 0.7)) continue
                flag(corners, paint)
            }
            z += deep
        }
    }
    return mesh.toArrays()
}

/** The small things of the grass, as places: tufts and flowers beside the ways, none on them, in a house or in the water. */
export function placeTufts(town, {count = 520, seed = 41} = {}) {
    const random = randomOf(seed),
        {min, max} = town.extent,
        all = waters(town),
        found = []
    const blocks = [...town.houses, ...town.lots].map(({box}) => box)
    for (let tries = 0; tries < count * 6 && found.length < count; tries++) {
        const at = [random.between(min[0] + 2, max[0] - 2), random.between(-46, max[1] - 2)]
        const street = Math.min(...town.streets.map(({line, width}) => distanceTo(at, line) - width / 2))
        // most stand near a way, where they are seen
        if (street < 0.35 || (street > 6 && random.chance(0.7))) continue
        if (blocks.some(({min: low, max: high}) => at[0] > low[0] - 0.6 && at[0] < high[0] + 0.6 && at[1] > low[1] - 0.6 && at[1] < high[1] + 0.6)) continue // prettier-ignore
        if (town.squares.some(({area}) => inArea(at, area)) || inWater(at, all, null, 0.8)) continue
        found.push({at, turn: random.between(0, 6), size: random.between(0.7, 1.4)})
    }
    return found
}

/** One tuft: a few blades that lean apart, seen from both sides. */
export function buildTuft({seed = 1} = {}) {
    const random = randomOf(seed)
    return meshOf(mesh => {
        for (let blade = 0; blade < 5; blade++) {
            const angle = (blade * 2 * Math.PI) / 5 + random.around(0, 0.4)
            const [reach, high] = [random.between(0.1, 0.22), random.between(0.16, 0.34)]
            mesh.at(Math.sin(angle) * 0.05, -0.06, Math.cos(angle) * 0.05, angle, () => {
                const blade3 = [
                    [-0.045, 0, 0],
                    [0.045, 0, 0],
                    [0, high, reach]
                ]
                const paint = ["leaf", ([, y]) => 4 + y * 6]
                mesh.face(blade3, paint).face([...blade3].reverse(), paint)
            })
        }
    })
}
