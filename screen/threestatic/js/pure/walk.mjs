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
// Walking as numbers: the way over the walk grid (layout.mjs) from one point to another, as the line a figure is moved along, and what
// a step into a wall becomes. Metres; x east, z south; no space is assumed, only its streets and squares where it has any.
import {CELL, distanceTo, inArea, lengthOf} from "./layout.mjs"

// the eight cells around one: the straight ones first, as the corner between two of them is asked by both
const AROUND = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1]
]
const DIAGONAL = Math.SQRT2 * CELL
/** What a metre costs beside one in the middle of a street: at its edge, on a square, off both, and close to a wall. */
const EDGE = 0.25,
    SQUARE = 1.05,
    GRASS = 1.5,
    CLOSE = 0.35
/** Queues of an eighth of a metre each: the next cell is always one of the nearest. */
const PARTS = 8

/** The ways of one grid: find(from, to) answers {line, length, cells}, or null when none leads there. grass is what a metre off the streets
 *  costs: at 1.5 a street is kept to while that is less than half as long again. */
export function waysOf(town, grid, {grass = GRASS} = {}) {
    const {columns, rows, blocked} = grid,
        count = columns * rows,
        cost = new Float32Array(count).fill(grass)
    const paint = (points, by, costOf) => {
        const [low, high] = [Math.min, Math.max].map((pick, end) =>
            grid.cellOf([0, 1].map(axis => pick(...points.map(at => at[axis])) + (end ? by : -by)))
        )
        for (let row = Math.max(0, low[1]); row <= Math.min(rows - 1, high[1]); row++)
            for (let column = Math.max(0, low[0]); column <= Math.min(columns - 1, high[0]); column++) {
                const cell = row * columns + column,
                    value = blocked[cell] ? Infinity : costOf(grid.middle(column, row))
                if (value < cost[cell]) cost[cell] = value
            }
    }
    for (const {area} of town.squares || []) paint(area, 0, at => (inArea(at, area) ? SQUARE : Infinity))
    for (const {line, width} of town.streets || [])
        for (let at = 1; at < line.length; at++) {
            const part = [line[at - 1], line[at]]
            paint(part, width / 2, point => {
                const off = distanceTo(point, part) / (width / 2)
                return off < 1 ? 1 + EDGE * off * off : Infinity
            })
        }
    // which of the eight each cell leads to; between two walls that touch at a corner nobody gets through
    const open = new Uint8Array(count)
    for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
            const cell = row * columns + column
            if (blocked[cell]) continue
            AROUND.forEach(([c, r], way) => {
                if (grid.isFree(column + c, row + r) && grid.isFree(column + c, row) && grid.isFree(column, row + r))
                    open[cell] |= 1 << way
            })
            if (open[cell] !== 255) cost[cell] += CLOSE
        }

    // kept from way to way; a cell counts as visited in this one when its turn is this one's
    const spent = new Float32Array(count),
        before = new Int32Array(count),
        turns = new Uint32Array(count),
        heads = new Int32Array(PARTS * 1024),
        waiting = {cell: new Int32Array(count * 4), next: new Int32Array(count * 4)},
        steps = AROUND.map(([c, r]) => ({by: r * columns + c, long: c && r ? DIAGONAL : CELL}))
    let turn = 0

    /** The cells from one to another, the last first; null when none lead there. */
    function search(start, end) {
        turn++
        heads.fill(-1)
        let used = 0
        const [endColumn, endRow] = [end % columns, Math.floor(end / columns)]
        // the least the rest can cost, so what leads away from the goal waits
        const left = cell => {
            const c = Math.abs((cell % columns) - endColumn),
                r = Math.abs(Math.floor(cell / columns) - endRow)
            return Math.max(c, r) * CELL + Math.min(c, r) * (DIAGONAL - CELL)
        }
        const put = (cell, total) => {
            if (used === waiting.cell.length) return
            const list = Math.min(heads.length - 1, Math.floor(total * PARTS))
            waiting.cell[used] = cell
            waiting.next[used] = heads[list]
            heads[list] = used++
        }
        spent[start] = 0
        before[start] = -1
        turns[start] = turn
        const first = left(start)
        put(start, first)
        for (let list = Math.floor(first * PARTS); list < heads.length; list++)
            while (heads[list] >= 0) {
                const entry = heads[list],
                    cell = waiting.cell[entry]
                heads[list] = waiting.next[entry]
                if (cell === end) return cell
                const so = spent[cell]
                // a better way to it was found meanwhile, and it had its turn then
                if (Math.floor((so + left(cell)) * PARTS) < list) continue
                for (let way = 0; way < 8; way++) {
                    if (!(open[cell] & (1 << way))) continue
                    const next = cell + steps[way].by,
                        total = so + steps[way].long * cost[next]
                    if (turns[next] === turn && total >= spent[next] - 1e-4) continue
                    turns[next] = turn
                    spent[next] = total
                    before[next] = cell
                    put(next, total + left(next))
                }
            }
        return -1
    }

    /** What the straight way between two points costs, Infinity when something stands in it: each cell it crosses for as far as it does. */
    function straight(a, b) {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
            at = grid.cellOf(a),
            end = grid.cellOf(b),
            way = [0, 1].map(axis => Math.sign(b[axis] - a[axis])),
            // how far along the way, 0 to 1, the next cell begins in each direction, and how far apart such borders are
            each = [0, 1].map(axis => CELL / Math.abs(b[axis] - a[axis] || 1e-12)),
            low = grid.middle(...at).map(middle => middle - CELL / 2),
            next = [0, 1].map(axis => ((way[axis] > 0 ? low[axis] + CELL - a[axis] : a[axis] - low[axis]) / CELL) * each[axis])
        let sum = 0
        for (let so = 0, left = Math.abs(end[0] - at[0]) + Math.abs(end[1] - at[1]); ; left--) {
            if (!grid.isFree(at[0], at[1])) return Infinity
            const axis = next[0] < next[1] ? 0 : 1,
                until = left > 0 ? Math.min(1, next[axis]) : 1
            sum += (until - so) * cost[at[1] * columns + at[0]]
            if (left <= 0) return sum * long
            so = until
            at[axis] += way[axis]
            next[axis] += each[axis]
        }
    }

    /** The line with only the points it needs: a straight part takes the place of many where it is free and costs hardly more. */
    function pulled(line) {
        const out = [line[0]]
        for (let from = 0; from < line.length - 1; ) {
            let far = from + 1,
                along = 0
            for (let to = from + 1, missed = 0; to < line.length && missed < 6; to++) {
                along += straight(line[to - 1], line[to])
                if (straight(line[from], line[to]) <= along * 1.02 + 0.05) {
                    far = to
                    missed = 0
                } else missed++
            }
            out.push(line[far])
            from = far
        }
        return out
    }

    /** The line with its corners rounded as far as the ground allows, so whoever follows it turns and does not swing round. */
    function rounded(line) {
        const out = [line[0]]
        for (let at = 1; at < line.length - 1; at++) {
            const [a, b, c] = [line[at - 1], line[at], line[at + 1]],
                [before, after] = [a, c].map(end => Math.hypot(end[0] - b[0], end[1] - b[1])),
                toward = (end, long, by) => [b[0] + ((end[0] - b[0]) / long) * by, b[1] + ((end[1] - b[1]) / long) * by]
            let curve = null
            for (let by = Math.min(1.8, before / 2, after / 2); by > 0.1 && !curve; by /= 2) {
                const [p, q] = [toward(a, before, by), toward(c, after, by)]
                curve = [0, 1, 2, 3, 4, 5, 6].map(step => {
                    const t = step / 6,
                        s = 1 - t
                    return [0, 1].map(axis => s * s * p[axis] + 2 * s * t * b[axis] + t * t * q[axis])
                })
                if (curve.some((point, step) => step && straight(curve[step - 1], point) === Infinity)) curve = null
            }
            out.push(...(curve || [b]))
        }
        if (line.length > 1) out.push(line[line.length - 1])
        // two curves can meet in one point
        return out.filter(([x, z], at) => !at || Math.hypot(x - out[at - 1][0], z - out[at - 1][1]) > 1e-3)
    }

    return {
        grid,
        // from a point in a wall, and to one, the way is that of the free ground beside it
        find(...ends) {
            const [from, to] = ends.map(at => nearestFree(grid, at, 2))
            if (!from || !to) return null
            const [start, end] = [from, to].map(at => {
                const [column, row] = grid.cellOf(at)
                return row * columns + column
            })
            if (start === end) return {line: [from, to], length: Math.hypot(to[0] - from[0], to[1] - from[1])}
            if (search(start, end) < 0) return null
            const cells = []
            for (let cell = end; cell >= 0; cell = before[cell]) cells.push(cell)
            const line = cells.reverse().map(cell => grid.middle(cell % columns, Math.floor(cell / columns)))
            line[0] = from
            line[line.length - 1] = to
            const smooth = rounded(pulled(line))
            return {line: smooth, length: lengthOf(smooth), cells: line}
        }
    }
}

/** The point of a line so many metres along it, and which way it leads there (0 is south, as a door's turn is). */
export function along(line, distance) {
    let left = Math.max(0, distance)
    for (let at = 1; at < line.length; at++) {
        const [[ax, az], [bx, bz]] = [line[at - 1], line[at]],
            long = Math.hypot(bx - ax, bz - az)
        if (left <= long || at === line.length - 1) {
            const part = long ? Math.min(1, left / long) : 0
            return {at: [ax + (bx - ax) * part, az + (bz - az) * part], heading: Math.atan2(bx - ax, bz - az)}
        }
        left -= long
    }
    return {at: line[0], heading: 0}
}

/** The free ground nearest to a point: the point itself where a person can stand on it, else the middle of a cell within `far` metres;
 *  null when there is none. */
export function nearestFree(grid, at, far = 8) {
    const [column, row] = grid.cellOf(at)
    if (grid.isFree(column, row)) return at.slice()
    let best = null,
        least = Infinity
    // a ring farther out can hold a nearer middle until it is that much farther
    for (let ring = 1; ring <= far / CELL && (ring - 1) * CELL <= least; ring++)
        for (let c = -ring; c <= ring; c++)
            for (let r = -ring; r <= ring; r += Math.abs(c) === ring ? 1 : 2 * ring) {
                if (!grid.isFree(column + c, row + r)) continue
                const middle = grid.middle(column + c, row + r),
                    away = Math.hypot(middle[0] - at[0], middle[1] - at[1])
                if (away < least) {
                    least = away
                    best = middle
                }
            }
    return best
}

/** Where a step by [dx, dz] ends: along the wall that is in its way, or where it began. */
export function slide(grid, from, [dx, dz]) {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL / 2))),
        free = at => grid.isFree(...grid.cellOf(at))
    let at = from.slice()
    for (let part = 0; part < parts; part++) {
        const [x, z] = [at[0] + dx / parts, at[1] + dz / parts],
            // the longer way first, so a person slides along a wall and not round its corner
            tries = Math.abs(dx) > Math.abs(dz) ? [[x, z], [x, at[1]], [at[0], z]] : [[x, z], [at[0], z], [x, at[1]]] // prettier-ignore
        const next = tries.find(free)
        if (!next) break
        at = next
    }
    return at
}

/** The least turn from one heading to another, in radians: left or right, whichever is nearer. */
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Where a person is, in the layout's own words: the street or square, the district by the nearest of their names, so a way through the
 *  town goes from one to the next once, and the houses, nearest door first. */
export function whereIs(town, at) {
    const awayOf = ([x, z]) => Math.hypot(x - at[0], z - at[1])
    let street = null,
        least = Infinity
    for (const {id, line, width} of town.streets || []) {
        const off = distanceTo(at, line) - width / 2
        if (off < 1.5 && off < least) {
            least = off
            street = id
        }
    }
    const square = (town.squares || []).find(({area}) => inArea(at, area)),
        named = (town.districts || []).filter(({label}) => label).sort((a, b) => awayOf(a.label) - awayOf(b.label)),
        district = named.find(({id}) => square && id === square.id) || named[0]
    const doors = town.houses
        .map(({id, district: of, step}) => ({id, district: of, away: awayOf(step)}))
        .sort((a, b) => a.away - b.away)
    return {street: square ? square.id : street, district: district ? district.id : null, doors}
}
