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
// The shell of a room as arrays, by its trade: the floor, the four walls in two parts each (a foot that is always there and the rest, which
// sinks where the view comes over it, with what hangs on it), the partitions, the doors, and the light that falls through the windows.
// All in the room's metres. These are the builders that are built in; a room asks its theme for them (theme.mjs, slot "shell"), and each takes it for
// the style of the room's trade and for what hangs there.
import {TURN} from "./layout.mjs"
import {meshOf, randomOf} from "./mesh.mjs"
import {masonry} from "./parts.mjs"
import {DOOR, PARTITION} from "./room.mjs"
import {GLAZED, hang, wideOf} from "./dressing.mjs"
import {styleOf} from "./trade-styles.mjs"

export const WALLS = {foot: 0.42, high: 2.9, thick: 0.3}
/** How high the walls of a room are. */
export const highOf = ({high = WALLS.high}) => high
export const SIDES = ["north", "east", "south", "west"]
/** Where the sun of world.mjs shines to: metres east and south for a metre down. */
const SUN = [60 / 62, -70 / 62]

/** Draws in the frame of one outer wall: x along it from left to right as one sees it from inside, y up, z into the room. */
export function onSide(mesh, size, side, draw) {
    const {at, turn, long} = frameOf(size, side)
    return mesh.at(at[0], 0, at[1], turn, () => draw(long))
}
const frameOf = ([wide, deep], side) => ({
    at: {north: [wide / 2, 0], south: [wide / 2, deep], west: [0, deep / 2], east: [wide, deep / 2]}[side],
    turn: {north: TURN.south, south: TURN.north, west: TURN.east, east: TURN.west}[side],
    long: side === "north" || side === "south" ? wide : deep
})
/** Where on the ground a piece hangs that a layout has on a wall, `along` as it says it, and how it is turned. */
export function hungAt(size, side, along) {
    const {at, turn} = frameOf(size, side),
        by = alongSide(size, side, along)
    return {at: [at[0] + Math.cos(turn) * by, at[1] - Math.sin(turn) * by], turn}
}
/** How far along a wall a place is that a layout gives by its x, or its z for a wall to the east or west. */
const alongSide = ([wide, deep], side, at) =>
    ({north: at - wide / 2, south: wide / 2 - at, west: deep / 2 - at, east: at - deep / 2})[side]

// ---- floors ----

const flatFace = (mesh, x0, x1, z0, z1, paint, y = 0) =>
    mesh.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], paint) // prettier-ignore

/** Boards side by side that run north to south, each of a few lengths. */
function boards(mesh, random, [x0, z0, wide, deep], role, shade, pitch = 0.5) {
    const count = Math.round(wide / pitch),
        each = wide / count
    for (let board = 0; board < count; board++) {
        const [left, right] = [x0 + board * each, x0 + (board + 1) * each]
        let from = z0 - random.between(0, 2)
        while (from < z0 + deep) {
            const to = from + random.between(2, 3.6)
            flatFace(mesh, left + 0.012, right - 0.012, Math.max(z0, from) + 0.012, Math.min(z0 + deep, to) - 0.012, [role, shade + (board % 2 ? 0.22 : -0.22) + random.around(0, 0.32)]) // prettier-ignore
            from = to
        }
    }
}
/** Flags of stone in rows, each row cut at places of its own. */
function flags(mesh, random, [x0, z0, wide, deep], pick, pitch = 1) {
    const rows = Math.round(deep / pitch),
        each = deep / rows
    for (let row = 0; row < rows; row++) {
        let from = x0 - (row % 2 ? pitch * 0.6 : 0)
        while (from < x0 + wide - 0.01) {
            const to = from + pitch * random.between(0.9, 1.5)
            const [a, b] = [Math.max(x0, from), Math.min(x0 + wide, to)]
            if (b - a > 0.05) flatFace(mesh, a + 0.018, b - 0.018, z0 + row * each + 0.018, z0 + (row + 1) * each - 0.018, pick(a, z0 + row * each)) // prettier-ignore
            from = to
        }
    }
}
/** An arrowhead on the floor that points along a way. */
const chevron = (mesh, [x, z], turn, paint, size = 0.34) =>
    mesh.at(x, 0.006, z, turn, () => {
        for (const side of [-1, 1])
            mesh.faceTo([[0, 0, size * 0.7], [0, 0, size * 0.2], [side * size, 0, -size * 0.5], [side * size, 0, 0]], [0, 1, 0], paint) // prettier-ignore
    })
/** A flat ring on the floor. */
function floorRing(mesh, [x, z], inner, outer, paint, sides = 40) {
    const at = (radius, step) => {
        const angle = (step * 2 * Math.PI) / sides
        return [x + Math.sin(angle) * radius, 0.005, z + Math.cos(angle) * radius]
    }
    for (let step = 0; step < sides; step++)
        mesh.faceTo([at(inner, step), at(outer, step), at(outer, step + 1), at(inner, step + 1)], [0, 1, 0], paint)
}
/** A compass rose painted on the floor as on a chart: two rings and sixteen points, each half light and half dark, the four winds the longest. */
function rose(mesh, [x, z, radius], {light = ["straw", 5], dark = ["ink", 5]} = {}) {
    for (const [inner, outer] of [[0.93, 0.96], [0.985, 1]]) floorRing(mesh, [x, z], radius * inner, radius * outer, dark, 64) // prettier-ignore
    const wind = (turn, long, half, y) =>
        mesh.at(x, y, z, turn, () => {
            for (const side of [-1, 1])
                mesh.faceTo([[0, 0, 0], [side * half, 0, half], [0, 0, long]], [0, 1, 0], side < 0 ? light : dark) // prettier-ignore
        })
    for (let at = 0; at < 16; at++) if (at % 2) wind((at * Math.PI) / 8, radius * 0.78, radius * 0.1, 0.006)
    for (let at = 0; at < 8; at++) if (at % 2) wind((at * Math.PI) / 4, radius * 0.9, radius * 0.14, 0.008)
    for (let at = 0; at < 4; at++) wind((at * Math.PI) / 2, radius * 1.08, radius * 0.17, 0.01)
}
/** A carpet with a border and a fringe at its ends. */
function carpet(
    mesh,
    [x, z, wide, deep],
    {field = ["riverGreen", 3.6], border = ["brass", 4.6], inner = ["riverGreen", 4.6]} = {}
) {
    const lay = (by, y, paint) =>
        flatFace(mesh, x - wide / 2 + by, x + wide / 2 - by, z - deep / 2 + by, z + deep / 2 - by, paint, y)
    mesh.box(x, 0, z, wide, 0.03, deep, field, {skip: "bottom"})
    lay(0.18, 0.034, border)
    lay(0.27, 0.038, field)
    lay(0.62, 0.042, inner)
    lay(0.7, 0.046, field)
    for (let at = 0; at < Math.round(deep / 0.16); at++)
        for (const side of [-1, 1]) mesh.box(x + side * (wide / 2 + 0.05), 0, z - deep / 2 + 0.08 + at * 0.16, 0.12, 0.012, 0.05, ["straw", 5], {skip: "bottom"}) // prettier-ignore
}

/** Tiles in rows, of two paints in turn. */
function tiles(mesh, random, [x, z, w, d], [one, other], pitch = 0.8) {
    const [across, down] = [w, d].map(long => Math.round(long / pitch))
    for (let row = 0; row < down; row++)
        for (let column = 0; column < across; column++) {
            const [role, shade] = (row + column) % 2 ? one : other
            flatFace(mesh, x + (column * w) / across + 0.008, x + ((column + 1) * w) / across - 0.008, z + (row * d) / down + 0.008, z + ((row + 1) * d) / down - 0.008, [role, shade + random.around(0, 0.3)]) // prettier-ignore
        }
}
/** Bricks laid in pairs, each pair across the last. */
function herringbone(mesh, random, [x0, z0, wide, deep], [one, other], pitch) {
    const [across, down] = [wide, deep].map(long => Math.round(long / pitch)),
        [w, d] = [wide / across, deep / down]
    for (let row = 0; row < down; row++)
        for (let column = 0; column < across; column++)
            for (let half = 0; half < 3; half++) {
                const isAlong = (row + column) % 2,
                    [x, z] = [x0 + column * w, z0 + row * d],
                    [role, shade] = random.chance(0.3) ? other : one,
                    part = [half / 3, (half + 1) / 3]
                const [a, b] = isAlong ? [[0, 1], part] : [part, [0, 1]] // prettier-ignore
                flatFace(mesh, x + a[0] * w + 0.01, x + a[1] * w - 0.01, z + b[0] * d + 0.01, z + b[1] * d - 0.01, [role, shade + (isAlong ? 0.3 : -0.2) + random.around(0, 0.2)]) // prettier-ignore
            }
}
/** Slabs as they were found, no two alike, fitted together; toward the edge of the ground some are missing. */
function paving(mesh, random, [x0, z0, wide, deep], [one, other], pitch = 1.2, onRim = 0.5) {
    const [across, down] = [wide, deep].map(long => Math.round(long / pitch)),
        spots = Array.from({length: down + 1}, (_, row) =>
            Array.from({length: across + 1}, (_, column) => {
                const isRim = [row === 0 || row === down, column === 0 || column === across]
                return [x0 + ((column + (isRim[1] ? 0 : random.around(row % 2 ? 0.2 : -0.2, 0.22))) * wide) / across, z0 + ((row + (isRim[0] ? 0 : random.around(0, 0.26))) * deep) / down] // prettier-ignore
            })
        )
    for (let row = 0; row < down; row++)
        for (let column = 0; column < across; column++) {
            // it ends raggedly, and has a gap here and there
            const isRim = !row || !column || row === down - 1 || column === across - 1
            if (random.chance(isRim ? 1 - onRim : 0.04)) continue
            const corners = [spots[row + 1][column], spots[row + 1][column + 1], spots[row][column + 1], spots[row][column]],
                middle = [0, 1].map(axis => corners.reduce((sum, corner) => sum + corner[axis], 0) / 4),
                [role, shade] = random.chance(0.3) ? other : one
            mesh.face(corners.map(corner => corner.map((value, axis) => value + (middle[axis] - value) * 0.045)).map(([x, z]) => [x, 0, z]), [role, shade + random.around(0, 0.4)]) // prettier-ignore
        }
}
/** A round floor to stand on before others: rings of stones about a star. */
function round(mesh, random, [x, z, radius], {stage: [pale, dark, line] = []}) {
    for (const [
        inner,
        outer,
        parts,
        paints
    ] of [[0.86, 1, 44, [dark, dark]], [0.6, 0.85, 26, [pale, dark]], [0.34, 0.59, 18, [pale, pale]], [0, 0.33, 12, [pale, line]]]) // prettier-ignore
        for (let part = 0; part < parts; part++) {
            const [from, to] = [part + 0.02, part + 0.98].map(at => (at / parts) * 2 * Math.PI),
                at = (angle, far) => [x + Math.sin(angle) * far * radius, 0.012, z + Math.cos(angle) * far * radius],
                [role, shade] = paints[part % 2]
            mesh.faceTo([at(from, inner), at(from, outer), at((from + to) / 2, outer * 1.002), at(to, outer), at(to, inner)], [0, 1, 0], [role, shade + random.around(0, 0.25)]) // prettier-ignore
        }
    for (const far of [0.335, 0.595, 0.855]) mesh.group(() => floorRing(mesh.translate(0, 0.012, 0), [x, z], radius * far - 0.03, radius * far + 0.03, line, 64)) // prettier-ignore
}
/** A low stage of boards: a step high to the eye, and to walk on as the floor is. */
function deck(mesh, random, [x, z, wide, deep], style) {
    mesh.box(x + wide / 2, 0, z + deep / 2, wide, 0.05, deep, style.dark, {skip: "bottom"})
    mesh.group(() => boards(mesh.translate(0, 0.052, 0), random, [x + 0.12, z + 0.12, wide - 0.24, deep - 0.24], ...style.wood, 0.36)) // prettier-ignore
    mesh.box(x + wide / 2, 0.05, z + deep - 0.05, wide, 0.012, 0.07, style.metal, {skip: "bottom"})
}
/** The floors that a trade names (trade-styles.mjs), each with its paints and its pitch. */
const PATTERNS = {
    boards: (mesh, random, area, [[role, shade]], pitch) => boards(mesh, random, area, role, shade, pitch),
    flags: (mesh, random, area, [one, other], pitch) =>
        flags(mesh, random, area, () => {
            const [role, shade] = random.chance(0.3) ? other : one
            return [role, shade + random.around(0, 0.35)]
        }, pitch), // prettier-ignore
    bricks: (mesh, random, area, [one, other], pitch) => herringbone(mesh, random, area, [one, other], pitch),
    paving,
    tiles,
    herringbone
}
/** The floor of a zone in a trade's style, with its carpet. */
function plainFloor(style, mesh, random, {access, area, floor = {}}) {
    const [pattern, one, other, ...how] = access === "front" ? style.front : style.floor
    PATTERNS[pattern](mesh, random, area, [one, other || one], ...how)
    if (floor.stage) round(mesh, random, floor.stage, style)
    if (floor.deck) deck(mesh, random, floor.deck, style)
    if (floor.rose) rose(mesh, floor.rose, style.rose)
    if (floor.carpet) carpet(mesh, floor.carpet, style.carpet)
    if (floor.runner) carpet(mesh, floor.runner, style.carpet)
}

const FLOORS = {
    barn(mesh, random, {area, floor = {}}) {
        boards(mesh, random, area, "oak", 5.1, 0.55)
        // the ground to turn a cart on, and the way goods take: in at the left, up, across, and out on the right
        const {turning, way = []} = floor
        if (turning) {
            const [x, z, radius] = turning
            floorRing(mesh, [x, z], radius - 0.09, radius, ["straw", 5.6])
            floorRing(mesh, [x, z], radius - 0.24, radius - 0.19, ["straw", 5.6])
        }
        for (let at = 1; at < way.length; at++) {
            const [[ax, az], [bx, bz]] = [way[at - 1], way[at]],
                long = Math.hypot(bx - ax, bz - az),
                count = Math.max(1, Math.round(long / 1.25))
            for (let mark = 0; mark < count; mark++) {
                const part = (mark + 0.5) / count
                chevron(mesh, [ax + (bx - ax) * part, az + (bz - az) * part], Math.atan2(bx - ax, bz - az), ["riverGreen", 4.6])
            }
        }
    },
    counting(mesh, random, {access, area, floor = {}}) {
        // for the public, black and white as in a bank
        if (access === "front")
            tiles(mesh, random, area, [["limewash", 4], ["roofSlate", 5]]) // prettier-ignore
        else boards(mesh, random, area, "oak", access === "bay" ? 4.8 : 4.1, 0.42)
        if (floor.carpet) carpet(mesh, floor.carpet)
        if (floor.runner) carpet(mesh, floor.runner, {field: ["clothRed", 3.4], border: ["straw", 5], inner: ["clothRed", 4.4]})
    },
    proofyard(mesh, random, {access, area, floor = {}}) {
        const [x, z] = floor.hearth || [-99, -99]
        if (access === "front") flags(mesh, random, area, () => ["ironstone", random.pick([5.2, 5.6, 6, 6.2])], 0.5)
        else
            flags(mesh, random, area, (a, b) => {
                // soot lies about the hearth
                const near = Math.max(0, 1 - Math.hypot(a + 0.5 - x, b + 0.5 - z) / 3.4)
                return random.chance(0.16) ? ["ironstone", 5.6 - near * 3] : ["stone", 4.9 + random.around(0, 0.5) - near * 3.2]
            }, 0.95) // prettier-ignore
        if (floor.carpet) carpet(mesh, floor.carpet, {field: ["doorBlue", 4], border: ["straw", 5], inner: ["doorBlue", 5]})
    }
}

/** outside: what is around the room (outside.mjs), which it stands on. */
export function buildFloor(room, outside = null, {theme = null} = {}) {
    const [wide, deep] = room.size,
        out = WALLS.thick
    return meshOf(mesh => {
        // the slab the room stands on, whose joints show between boards and flags
        if (!room.open) mesh.box(wide / 2, -0.5, deep / 2, wide + 2 * out, 0.49, deep + 2 * out, ["oakDark", 2], {faces: {top: ["oakDark", 3]}}) // prettier-ignore
        if (outside) mesh.group(() => outside.base(mesh, room.size, randomOf(room.outside), room))
        const style = styleOf(theme, room.trade),
            lay = style.floor
                ? (...how) => plainFloor({front: style.floor, ...style}, ...how)
                : FLOORS[room.trade] || FLOORS.counting
        // a bay lies on the floor of the zone around it, on boards of its own; what is closed has a floor of one tone (buildVeiledFloor)
        for (const zone of room.zones) if (zone.title) mesh.group(() => lay(zone.access === "bay" ? mesh.translate(0, 0.004, 0) : mesh, randomOf(`${room.space} ${zone.id}`), zone)) // prettier-ignore
    })
}
/** The floor of what is closed, in the one tone of what is behind the glass. */
export const buildVeiledFloor = ([x, z, wide, deep]) =>
    meshOf(mesh => flatFace(mesh, x, x + wide, z, z + deep, ["stone", 4], 0.012))

// ---- walls ----

const CAP = ["oakDark", 2.4]
const lit = ([role, shade], by) => [role, shade + by]
/** Where the posts of a wall stand along it, about so far apart: beside what hangs there, taken: [[from, to]], and not through it. */
function posts(long, apart, half, taken = []) {
    const count = Math.max(2, Math.round(long / apart)),
        isFree = x => Math.abs(x) <= long / 2 - half && taken.every(([from, to]) => x + half <= from || x - half >= to)
    const beside = x => {
        if (Math.abs(x) > long / 2 - half - 0.01) return x
        for (let by = 0; by < apart * 0.45; by += 0.05) for (const way of [1, -1]) if (isFree(x + way * by)) return x + way * by
        return null
    }
    return Array.from({length: count + 1}, (_, at) => Math.max(-long / 2 + half, Math.min(long / 2 - half, -long / 2 + (long * at) / count)))
        .map(beside)
        .filter(x => x !== null) // prettier-ignore
}
/** Whether what is so wide about x would be behind what hangs there, and run through it. */
const isBehind = (x, half, taken) => taken.some(([from, to]) => x > from - half && x < to + half)
/** Wainscot to the height of a hand, cloth above it, and a rail to hang pictures from. */
function panelled({low, high: cloth, rail, beam}) {
    return {
        out: 0,
        foot: (mesh, random, long) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, low)
            mesh.box(0, 0, 0.03, long, 0.16, 0.06, lit(low, -1), {skip: "back"})
        },
        wall(mesh, random, long, high) {
            mesh.panel(-long / 2, long / 2, 0, 0.72, 0, low)
            const panels = Math.round(long / 0.95)
            for (let at = 0; at < panels; at++) {
                const x = -long / 2 + ((at + 0.5) * long) / panels
                mesh.box(x, -0.2, 0.012, long / panels - 0.16, 0.8, 0.024, lit(low, 1), {skip: "back"})
                mesh.panel(x - long / panels / 2 + 0.16, x + long / panels / 2 - 0.16, -0.1, 0.5, 0.03, lit(low, -0.6))
            }
            mesh.box(0, 0.7, 0.05, long, 0.09, 0.1, ["oak", 5], {skip: "back"})
            const stripes = Math.round(long / 0.5)
            for (let at = 0; at < stripes; at++)
                mesh.panel(-long / 2 + (long * at) / stripes, -long / 2 + (long * (at + 1)) / stripes, 0.79, high, 0, lit(cloth, at % 2 ? 0 : 0.5)) // prettier-ignore
            mesh.box(0, high - 0.4, 0.025, long, 0.05, 0.05, rail, {skip: "back"})
            mesh.box(0, high - 0.16, 0.06, long, 0.16, 0.12, beam, {skip: "back"})
        }
    }
}
/** Stone or brick between columns, with a beam along its top. */
function masoned({low, high: stone, beam, foot = [-0.4, 0.2, 0.7], stones = [0.3, 0.7, 1.1]}) {
    return {
        out: 0.16,
        foot: (mesh, random, long, taken) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, low)
            masonry(mesh, random, {x0: -long / 2, x1: long / 2, y0: 0, y1: WALLS.foot, role: low[0], shades: foot, part: 0.95, course: 0.21, stone: 0.7}) // prettier-ignore
            for (const x of posts(long, 4, 0.13, taken)) mesh.box(x, 0, 0.08, 0.24, WALLS.foot, 0.16, beam, {skip: "back bottom"})
        },
        wall(mesh, random, long, high, taken) {
            mesh.panel(-long / 2, long / 2, 0, high, 0, [stone[0], ([, y]) => stone[1] - y * 0.3])
            masonry(mesh, random, {x0: -long / 2, x1: long / 2, y0: 0, y1: high - 0.2, role: stone[0], shades: stones, part: 0.42, course: 0.3, stone: 0.72}) // prettier-ignore
            mesh.box(0, high - 0.24, 0.08, long, 0.22, 0.16, lit(beam, -0.6), {skip: "back"})
            for (const x of posts(long, 4, 0.13, taken))
                mesh.box(x, 0, 0.08, 0.24, high - 0.02, 0.16, beam, {skip: "back bottom"})
        }
    }
}
/** Plaster between timbers, on a low wall of panels. */
function timbered({low, high: plaster, beam, rail}) {
    return {
        out: 0.14,
        foot: (mesh, random, long, taken) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, low)
            mesh.box(0, 0, 0.04, long, 0.14, 0.08, lit(beam, -1), {skip: "back"})
            for (const x of posts(long, 2.7, 0.1, taken))
                mesh.box(x, 0, 0.07, 0.18, WALLS.foot, 0.14, beam, {skip: "back bottom"})
        },
        wall(mesh, random, long, high, taken) {
            mesh.panel(-long / 2, long / 2, 0, 0.6, 0, low)
            const boardsAlong = Math.round(long / 0.32)
            for (let at = 0; at < boardsAlong; at++)
                mesh.box(-long / 2 + ((at + 0.5) * long) / boardsAlong, -0.28, 0.012, long / boardsAlong - 0.05, 0.84, 0.024, lit(low, (at % 3) * 0.3 + 0.3), {skip: "back bottom"}) // prettier-ignore
            mesh.box(0, 0.58, 0.05, long, 0.1, 0.1, rail, {skip: "back"})
            const at = posts(long, 2.7, 0.1, taken)
            at.slice(1).forEach((to, index) => mesh.panel(at[index], to, 0.68, high, 0, lit(plaster, random.around(0, 0.25))))
            for (const [index, x] of at.entries()) {
                mesh.box(x, 0, 0.07, 0.18, high - 0.02, 0.14, beam, {skip: "back bottom"})
                const way = index % 2 ? -1 : 1
                if (Math.abs(x + way * 0.62) < long / 2 && !isBehind(x + way * 0.35, 0.3, taken))
                    mesh.beam([x + way * 0.08, high - 0.82, 0.04], [x + way * 0.62, high - 0.2, 0.04], 0.12, 0.08, lit(beam, -0.3), {up: [0, 0, 1], skip: "back top bottom"}) // prettier-ignore
            }
            mesh.box(0, high - 0.22, 0.06, long, 0.2, 0.12, lit(beam, -0.4), {skip: "back"})
        }
    }
}
/** Glazed tiles to the height of a head, and paint above a dark band. */
function tiled({low, high: paint, beam, rail}) {
    return {
        out: 0,
        foot: (mesh, random, long) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, beam)
            mesh.box(0, 0, 0.03, long, 0.12, 0.06, lit(beam, -1), {skip: "back"})
        },
        wall(mesh, random, long, high) {
            mesh.panel(-long / 2, long / 2, 0, 1.32, 0, lit(low, -1.8))
            const count = Math.round(long / 0.44)
            for (let row = 0; row < 3; row++)
                for (let at = 0; at < count; at++) {
                    const from = -long / 2 + (long * at) / count
                    mesh.panel(from + 0.012, from + long / count - 0.012, row * 0.44 + 0.012, row * 0.44 + 0.428, 0.012, lit(low, random.around(0, 0.35))) // prettier-ignore
                }
            mesh.box(0, 1.3, 0.03, long, 0.11, 0.06, rail, {skip: "back"})
            mesh.panel(-long / 2, long / 2, 1.4, high, 0, paint)
            mesh.box(0, high - 0.18, 0.05, long, 0.18, 0.1, beam, {skip: "back"})
        }
    }
}
/** The walls of a hall: dressed stone between piers, on a plinth, with a course along them where the light begins. */
function vaulted({low, high: stone, beam, rail}) {
    const pier = (mesh, x, high) => {
        mesh.box(x, 0, 0.16, 0.62, high, 0.32, lit(stone, 0.7), {skip: "back bottom"})
        mesh.box(x, 0, 0.2, 0.78, 0.18, 0.4, lit(stone, 1.2), {skip: "back bottom"})
    }
    return {
        out: 0.34,
        foot: (mesh, random, long, taken) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, low)
            mesh.box(0, 0, 0.05, long, 0.3, 0.1, lit(low, 0.8), {skip: "back bottom"})
            for (const x of posts(long, 5.6, 0.34, taken)) mesh.box(x, 0, 0.2, 0.78, WALLS.foot, 0.4, lit(stone, 0.7), {skip: "back bottom"}) // prettier-ignore
        },
        wall(mesh, random, long, high, taken) {
            mesh.panel(-long / 2, long / 2, 0, high, 0, [stone[0], ([, y]) => stone[1] - y * 0.12])
            masonry(mesh, random, {x0: -long / 2, x1: long / 2, y0: 0, y1: high - 0.3, role: stone[0], shades: [0.25, 0.5, 0.9], part: 0.4, course: 0.44, stone: 1.05}) // prettier-ignore
            // wainscot to the height of a head
            const panels = Math.round(long / 0.62)
            mesh.box(0, 0, 0.03, long, 1.25, 0.06, low, {skip: "back bottom"})
            for (let at = 0; at < panels; at++) mesh.box(-long / 2 + ((at + 0.5) * long) / panels, 0.06, 0.07, long / panels - 0.1, 1.05, 0.03, lit(low, 0.8 + (at % 2) * 0.3), {skip: "back bottom"}) // prettier-ignore
            mesh.box(0, 1.25, 0.07, long, 0.12, 0.14, rail, {skip: "back"})
            mesh.box(0, high - 0.34, 0.12, long, 0.34, 0.24, beam, {skip: "back"})
            for (const x of posts(long, 5.6, 0.34, taken)) pier(mesh, x, high)
        }
    }
}
/** Each draws the face of a wall's foot and of the rest of it. out: how far the posts stand out, which the lamps hang on. */
const STYLES = {
    barn: {
        out: 0.18,
        foot: (mesh, random, long) => {
            mesh.panel(-long / 2, long / 2, 0, WALLS.foot, 0, ["stone", 3.6])
            masonry(mesh, random, {x0: -long / 2, x1: long / 2, y0: 0, y1: WALLS.foot, role: "stone", shades: [-0.4, 0.3, 0.8], part: 0.85, course: 0.21, stone: 0.6}) // prettier-ignore
        },
        wall(mesh, random, long, high, taken) {
            mesh.planks(-long / 2, long / 2, 0, high, 0, Math.round(long / 0.42), ["limewash", 4.2], random, {spread: 0.7})
            mesh.box(0, high - 0.24, 0.07, long, 0.2, 0.14, ["oak", 4], {skip: "back"})
            mesh.box(0, 0, 0.06, long, 0.12, 0.12, ["oak", 4], {skip: "back"})
            for (const x of posts(long, 3.4, 0.1, taken)) {
                mesh.box(x, 0, 0.09, 0.2, high - 0.02, 0.18, ["oak", 4.6], {skip: "back bottom"})
                for (const way of [-1, 1]) {
                    if (Math.abs(x + way * 0.7) > long / 2 || isBehind(x + way * 0.4, 0.3, taken)) continue
                    mesh.beam([x + way * 0.08, high - 0.85, 0.06], [x + way * 0.7, high - 0.2, 0.06], 0.13, 0.1, ["oak", 4.2], {up: [0, 0, 1], skip: "back top bottom"}) // prettier-ignore
                }
            }
        }
    },
    counting: panelled({low: ["oakDark", 4], high: ["riverGreen", 4.4], rail: ["brass", 5], beam: ["limewash", 4.6]}), // prettier-ignore
    proofyard: masoned({low: ["ironstone", 2.6], high: ["ironstone", 4.9], beam: ["doorBlue", 4.6], foot: [-1, -0.4, 0.2], stones: [0.9, 1.3, 1.7, 2.1]}) // prettier-ignore
}
/** The walls that a trade names (trade-styles.mjs), with its paints: made once for each that says so. */
const WALLS_OF = {panelled, masoned, timbered, tiled, vaulted},
    made = new WeakMap()
function wallOf({trade}, theme) {
    const {wall} = styleOf(theme, trade)
    if (!wall) return STYLES[trade] || STYLES.counting
    if (!made.has(wall)) made.set(wall, WALLS_OF[wall[0]](wall[1]))
    return made.get(wall)
}
/** The wall's own body behind its face, and its top, which is cut dark so that the room has an edge. */
const body = (mesh, long, high, paint) =>
    mesh.box(0, 0, -WALLS.thick / 2 - 0.005, long + 2 * WALLS.thick, high, WALLS.thick, paint, {
        skip: "bottom",
        faces: {top: CAP}
    })

/** The stretches of a wall that something hangs on, or a door is in, about its middle. */
function takenOn({dressing, portals, size, stations, high}, side) {
    const hung = dressing.filter(({wall, piece}) => wall === side && piece !== "lamp").map(thing => [thing.at[0], wideOf(thing)]),
        isAcross = side === "north" || side === "south",
        line = side === "south" ? size[1] : side === "east" ? size[0] : 0,
        doors = portals
            .filter(({to, at}) => to === "exterior" && at[isAcross ? 1 : 0] === line)
            .map(({at}) => [at[isAcross ? 0 : 1], 1.8])
    // and in a hall what stands against it and is higher than a person
    const against = high ? stations.filter(({at, shape, box}) => shape === "board" && side === "north" && at[1] < 1 && box.max[1] < 1.2).map(({at, width}) => [at[0], width]) : [] // prettier-ignore
    return [...hung, ...doors, ...against].map(([at, wide]) => [alongSide(size, side, at) - wide / 2 - 0.04, alongSide(size, side, at) + wide / 2 + 0.04]) // prettier-ignore
}

export function buildFoot(room, side, {theme = null} = {}) {
    const random = randomOf(`${room.space} ${side} foot`)
    return meshOf(mesh =>
        onSide(mesh, room.size, side, long => {
            body(mesh, long, WALLS.foot, ["oakDark", 3])
            wallOf(room, theme).foot(mesh, random, long, takenOn(room, side))
        })
    )
}
/** The rest of a wall, from the top of its foot up, its foot at y = 0 so that it can sink, and what hangs on it: {wall, sky}, sky being the
 *  panes of its windows. closed: only the wall is there, for the part of it behind the glass. */
export function buildWall(room, side, {kit = null, theme = null} = {}) {
    const random = randomOf(`${room.space} ${side}`),
        high = highOf(room) - WALLS.foot,
        hung = room.dressing.filter(({wall}) => wall === side)
    const taken = takenOn(room, side),
        style = wallOf(room, theme)
    const draw = part =>
        meshOf(mesh =>
            onSide(mesh, room.size, side, long => {
                if (part === "wall") {
                    body(mesh, long, high, ["oakDark", 3])
                    style.wall(mesh, random, long, high, taken)
                }
                for (const thing of hung) {
                    const [at, up] = thing.at
                    mesh.at(alongSide(room.size, side, at), up - WALLS.foot, 0, 0, () => {
                        hang(mesh, thing, {part, kit, random, theme, out: style.out})
                    })
                }
            })
        )
    return {wall: draw("wall"), sky: hung.some(({piece}) => GLAZED.includes(piece)) ? draw("sky") : null}
}

/** Where the day falls in through the windows, as light on the floor: {positions, colors, indices}, or null. */
export function buildDaylight(room) {
    const [positions, colors, indices] = [[], [], []]
    const [wide, deep] = room.size
    const quad = (points, light) => {
        const first = positions.length / 3
        for (const [x, z] of points) {
            positions.push(Math.min(wide, Math.max(0, x)), 0.05, Math.min(deep, Math.max(0, z)))
            colors.push(1, 0.93, 0.74, light)
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
    for (const {wall, piece, at, size = [1, 1.1]} of room.dressing) {
        // the sun stands in the southwest, so it comes through these two walls alone
        if (!GLAZED.includes(piece) || (wall !== "west" && wall !== "south")) continue
        const [x, z] = wall === "west" ? [0, at[0]] : [at[0], deep],
            [w, h] = size
        // four panes with their bars between them
        for (const across of [0, 1])
            for (const up of [0, 1]) {
                const [from, to] = [(across - 1) * (w / 2) + 0.04, across * (w / 2) - 0.04],
                    [low, high] = [at[1] + (up * h) / 2 + 0.04, at[1] + ((up + 1) * h) / 2 - 0.04]
                const on = (side, y) => {
                    const [px, pz] = wall === "west" ? [x, z + side] : [x + side, z]
                    return [px + SUN[0] * y, pz + SUN[1] * y]
                }
                quad([on(from, low), on(to, low), on(to, high), on(from, high)], 0.3)
            }
    }
    if (!indices.length) return null
    return {positions: new Float32Array(positions), colors: new Float32Array(colors), indices: new Uint32Array(indices)}
}

// ---- partitions and doors ----

/** Draws in the frame of a partition: x along it, its face to the south or to the east at +z. */
function onLine(mesh, [a, b], draw) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        isAcross = a[1] === b[1]
    return mesh.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, isAcross ? 0 : Math.PI / 2, () => draw(long, isAcross))
}
/** Where the doors in a partition are along it. */
const doorsOf = (room, [a, b]) =>
    room.portals
        .filter(({at, lands}) => lands && Math.abs((b[0] - a[0]) * (at[1] - a[1]) - (b[1] - a[1]) * (at[0] - a[0])) < 0.01)
        .map(({at}) => (a[1] === b[1] ? at[0] - (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2 - at[1]))
        .filter(x => Math.abs(x) < Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)

/**
 * A partition: {solid, pane}. The solid part is what one does not see through: all of a wall, the foot and the bars of glass and of a grille. pane is
 * the glass, null where there is none.
 */
export function buildPartition(room, number, {theme = null} = {}) {
    const {line, kind} = room.partitions[number],
        {low, high} = PARTITION,
        thick = 0.18,
        wood = styleOf(theme, room.trade).partition
    // the runs beside its doors
    const runs = long => {
        const parts = []
        let from = -long / 2
        for (const door of [...new Set(doorsOf(room, line))].sort((a, b) => a - b)) {
            parts.push([from, door - DOOR / 2 - 0.1])
            from = door + DOOR / 2 + 0.1
        }
        parts.push([from, long / 2])
        return parts.filter(([a, b]) => b - a > 0.05)
    }
    const solid = meshOf(mesh =>
        onLine(mesh, line, long => {
            for (const [from, to] of runs(long)) {
                const [middle, wide] = [(from + to) / 2, to - from],
                    foot = kind === "solid" ? high : low
                mesh.box(middle, 0, 0, wide, foot, thick, wood, {skip: "bottom"})
                const panels = Math.max(1, Math.round(wide / 1.05))
                for (let at = 0; at < panels; at++)
                    for (const face of [-1, 1])
                        mesh.at(from + ((at + 0.5) * wide) / panels, 0, 0, face > 0 ? 0 : Math.PI, () => {
                            mesh.box(0, 0.14, thick / 2 + 0.012, wide / panels - 0.16, foot - 0.3, 0.024, [wood[0], wood[1] + 0.9], {skip: "back"}) // prettier-ignore
                            mesh.panel(-wide / panels / 2 + 0.17, wide / panels / 2 - 0.17, 0.24, foot - 0.26, thick / 2 + 0.03, [wood[0], wood[1] - 0.5]) // prettier-ignore
                        })
                mesh.box(middle, foot, 0, wide, 0.07, thick + 0.08, ["oak", 5.4])
                if (kind === "solid") continue
                mesh.box(middle, high, 0, wide, 0.08, thick, wood)
                const bars = kind === "glass" ? Math.max(1, Math.round(wide / 1.05)) : Math.round(wide / 0.19)
                for (let bar = 0; bar <= bars; bar++) {
                    const x = from + (wide * bar) / bars,
                        isPost = kind === "glass" || bar === 0 || bar === bars
                    mesh.box(Math.min(to - 0.04, Math.max(from + 0.04, x)), foot + 0.07, 0, isPost ? 0.08 : 0.035, high - foot - 0.07, isPost ? 0.1 : 0.035, kind === "glass" ? wood : ["iron", 5], {skip: "bottom top"}) // prettier-ignore
                }
            }
        })
    )
    const pane =
        kind === "glass"
            ? meshOf(mesh =>
                  onLine(mesh, line, long => {
                      for (const [from, to] of runs(long)) {
                          mesh.box((from + to) / 2, low + 0.07, 0, to - from, high - low - 0.07, 0.03, ["foam", 4], {skip: "bottom top left right"}) // prettier-ignore
                          // the stipple, which makes it privacy glass from both sides
                          const across = Math.round((to - from) / 0.15)
                          for (let column = 0; column < across; column++)
                              for (let row = 0; row < 4; row++) {
                                  const [x, y] = [
                                      from + ((column + (row % 2 ? 0.75 : 0.25)) * (to - from)) / across,
                                      low + 0.17 + row * 0.165
                                  ]
                                  for (const face of [0, Math.PI]) mesh.at(x, y, 0, face, () => mesh.panel(-0.028, 0.028, -0.028, 0.028, 0.02, ["paper", 7])) // prettier-ignore
                              }
                      }
                  })
              )
            : null
    return {solid, pane}
}

/**
 * A door, in the room's metres. One in a partition is whole; one to the street stands in the wall that the view comes over, so of it there are the foot,
 * the step and a mat. isShut: it is closed for this person, and plain.
 */
export function buildDoor(room, portal, {isShut = false, theme = null} = {}) {
    const random = randomOf(portal.id),
        {door, gate} = styleOf(theme, room.trade),
        leaf = isShut ? ["bark", 4] : door
    return meshOf(mesh =>
        mesh.at(portal.at[0], 0, portal.at[1], TURN[portal.face], () => {
            if (!portal.lands && room.open) {
                // where nothing is to have a door in, two stones to go between, and the way out before them
                for (const side of [-1, 1]) {
                    mesh.box(side * 1.05, -0.1, -0.05, 0.5, 1.0, 0.44, gate, {taper: [0.07, 0.05], chamfer: 0.06, random, uneven: 0.04, skip: "bottom"}) // prettier-ignore
                    mesh.cylinder(side * 1.05, 0.87, -0.05, 0.11, 0.05, 8, ["iron", 4])
                    mesh.cylinder(side * 1.05, 0.92, -0.05, 0.075, 0.17, 8, ["glass", 1], {topRadius: 0.05})
                }
                for (const z of [0.35, 0.72]) mesh.at(0, 0.02, z, Math.PI, () => chevron(mesh, [0, 0], 0, ["clothRed", 4.4], 0.34)) // prettier-ignore
                return
            }
            if (!portal.lands) {
                for (const side of [-1, 1])
                    mesh.box(side * (DOOR / 2 + 0.16), 0, -0.1, 0.2, 0.62, 0.5, ["oakDark", 5], {skip: "bottom"})
                mesh.box(0, 0, -0.14, DOOR + 0.12, 0.44, 0.34, leaf, {skip: "bottom", faces: {top: ["oakDark", 5]}})
                // a mat with the way out on it
                mesh.box(0, 0, 0.72, 1.7, 0.025, 1.0, ["straw", 3.4], {skip: "bottom"})
                mesh.box(0, 0.025, 0.72, 1.52, 0.006, 0.82, ["straw", 5], {skip: "bottom"})
                for (const z of [0.5, 0.78]) mesh.at(0, 0.03, z, Math.PI, () => chevron(mesh, [0, 0], 0, ["clothRed", 4], 0.3))
                return
            }
            const high = 2.05
            for (const side of [-1, 1])
                mesh.box(side * (DOOR / 2 + 0.05), 0, 0, 0.14, high + 0.1, 0.3, ["oak", 5.4], {skip: "bottom"})
            mesh.box(0, high, 0, DOOR + 0.36, 0.14, 0.32, ["oak", 6])
            for (const face of [0, Math.PI])
                mesh.at(0, 0, 0, face, () => {
                    mesh.planks(-DOOR / 2, DOOR / 2, 0, high, 0.05, 5, leaf, random, {spread: 0.6})
                    for (const y of [0.2, high - 0.42]) mesh.box(0, y, 0.065, DOOR - 0.1, 0.13, 0.04, [leaf[0], leaf[1] + 1], {skip: "back"}) // prettier-ignore
                    if (isShut) return
                    mesh.box(DOOR / 2 - 0.17, 0.95, 0.09, 0.09, 0.13, 0.09, ["brass", 5.6], {skip: "back"})
                    mesh.box(0, 1.28, 0.06, 0.4, 0.3, 0.03, ["brass", 5], {skip: "back"})
                    mesh.panel(-0.16, 0.16, 1.32, 1.54, 0.08, ["paper", 6])
                })
            // a threshold on each side says where to stand
            for (const z of [-0.55, 0.55]) mesh.box(0, 0, z, DOOR, 0.02, 0.6, ["straw", 4.4], {skip: "bottom"})
        })
    )
}
/** The lock of a secured bay on its door: shut, or hanging open. */
export function buildLatch(portal, isOpen) {
    return meshOf(mesh =>
        mesh.at(portal.at[0], 0, portal.at[1], TURN[portal.face], () => {
            mesh.translate(-DOOR / 2 + 0.24, 0.92, 0.1)
            mesh.box(0, 0, 0.02, 0.26, 0.22, 0.09, ["brass", 5], {chamfer: 0.02})
            mesh.box(0, 0.08, 0.07, 0.05, 0.08, 0.02, ["ink", 3], {skip: "back"})
            mesh.group(() => {
                mesh.translate(0, 0.22, 0.02)
                if (isOpen) mesh.translate(-0.08, 0.06, 0).rotateZ(0.6)
                mesh.ring(0.07, 0.115, 0.05, 8, ["iron", 6], {from: 0, to: Math.PI})
                for (const side of [-1, 1]) mesh.box(side * 0.0925, -0.05, 0.025, 0.045, 0.06, 0.05, ["iron", 6])
            })
        })
    )
}

/** All of it as a theme has it, by its name. */
export const SHELL = {
    floor: buildFloor,
    foot: buildFoot,
    wall: buildWall,
    partition: buildPartition,
    door: buildDoor,
    latch: buildLatch
}
