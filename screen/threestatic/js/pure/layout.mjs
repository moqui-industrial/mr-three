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
// A town's exterior layout (mod/millrace/world/exterior.json): where its houses stand and their doors open, the ground a person can
// walk on, and what is wrong with it. In metres: x east, z south. A turn is about y, 0 to the south, as a builder's front is.
export const TURN = {south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2}
const WAY = {south: [0, 1], east: [1, 0], north: [0, -1], west: [-1, 0]}
/** A cart street is at least 4 m wide and a side lane 3 m; a door keeps 1 m of level ground before the street begins. */
export const LANE = 3
const CLEAR = 1
/** The walk grid: its cell, and how far a person's middle stays from a wall and from water. */
export const CELL = 0.5
const BODY = 0.4

const boxOf = (at, [width, depth], front) => {
    const [x, z] = front === "east" || front === "west" ? [depth / 2, width / 2] : [width / 2, depth / 2]
    return {min: [at[0] - x, at[1] - z], max: [at[0] + x, at[1] + z]}
}
const inside = ([x, z], {min, max}, margin = 0) =>
    x > min[0] - margin && x < max[0] + margin && z > min[1] - margin && z < max[1] + margin

/** How far a point is from a line of points. */
export function distanceTo([x, z], line) {
    let least = Infinity
    for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
            dx = line[i][0] - ax,
            dz = line[i][1] - az,
            part = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
        least = Math.min(least, Math.hypot(x - ax - dx * part, z - az - dz * part))
    }
    return least
}

/** Whether a point is in an area, a polygon of points. */
export function inArea([x, z], area) {
    let odd = false
    for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
        const [ax, az] = area[i],
            [bx, bz] = area[j]
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd
    }
    return odd
}

/** A house where it stands: its turn, its box on the ground, its door, and the step before the door where a person arrives. */
export function placeHouse(house) {
    const {at, size, front} = house,
        side = house.door || front,
        way = WAY[side],
        box = boxOf(at, size, front),
        reach = way[0] ? (box.max[0] - box.min[0]) / 2 : (box.max[1] - box.min[1]) / 2,
        door = [at[0] + way[0] * reach, at[1] + way[1] * reach],
        // the clock's tower and a porch stand before the front they belong to
        out = 1.5 + (house.ahead || 0)
    return {
        ...house,
        turn: TURN[front],
        box,
        doorAt: door,
        out: TURN[side],
        step: [door[0] + way[0] * out, door[1] + way[1] * out]
    }
}

/** The lists a town may do without. The others, and its extent, it must have. */
const MAY_LACK = ["squares", "water", "bridges", "lots", "walls", "objects", "routes", "views"]
const MUST_HAVE = ["districts", "streets", "houses", "anchors"]

/** The layout as the map, the walk grid and the town read it. */
export function readLayout(layout) {
    const houses = layout.houses.map(placeHouse)
    return {
        ...Object.fromEntries(MAY_LACK.map(list => [list, []])),
        ...layout,
        houses,
        lots: (layout.lots || []).map(placeHouse),
        houseOf: id => houses.find(house => house.id === id) || null
    }
}

/** The cells a person can stand on: everything of the town but houses, water, walls between their arches, and what is set down. */
export function walkGrid(town) {
    const {min, max} = town.extent,
        columns = Math.round((max[0] - min[0]) / CELL),
        rows = Math.round((max[1] - min[1]) / CELL),
        blocked = new Uint8Array(columns * rows)
    const middle = (column, row) => [min[0] + (column + 0.5) * CELL, min[1] + (row + 0.5) * CELL]
    const cellOf = ([x, z]) => [Math.floor((x - min[0]) / CELL), Math.floor((z - min[1]) / CELL)]
    const isFree = (column, row) => column >= 0 && row >= 0 && column < columns && row < rows && !blocked[row * columns + column]
    const solid = [...town.houses.map(({box}) => box), ...(town.objects || []).map(({at, size}) => boxOf(at, size, "south"))]
    const passes = [
        ...(town.bridges || []),
        ...(town.walls || []).flatMap(wall => wall.arches || []),
        ...town.houses.filter(house => house.gate).map(({at, gate}) => ({at, width: gate}))
    ]
    // each thing marks the cells around itself, so no cell is asked about every line of the town. What lets through is marked first
    const mark = (low, high, holds, value) => {
        const [[fromColumn, fromRow], [toColumn, toRow]] = [cellOf(low), cellOf(high)]
        for (let row = Math.max(0, fromRow); row <= Math.min(rows - 1, toRow); row++)
            for (let column = Math.max(0, fromColumn); column <= Math.min(columns - 1, toColumn); column++) {
                const cell = row * columns + column
                if (!blocked[cell] && holds(middle(column, row))) blocked[cell] = value
            }
    }
    const around = (points, by) =>
        [Math.min, Math.max].map((pick, end) => [0, 1].map(axis => pick(...points.map(at => at[axis])) + (end ? by : -by)))
    const OPEN = 2
    for (const {at, width} of passes)
        mark(...around([at], width / 2), ([x, z]) => Math.hypot(x - at[0], z - at[1]) < width / 2 - BODY, OPEN)
    for (const box of solid) mark(...around([box.min, box.max], BODY), at => inside(at, box, BODY), 1)
    const lines = [
        ...(town.water || []).map(({line, width}) => ({line, by: width / 2 + BODY})),
        ...(town.walls || []).map(({line}) => ({line, by: 0.3 + BODY}))
    ]
    for (const {line, by} of lines)
        for (let at = 1; at < line.length; at++) {
            const part = [line[at - 1], line[at]]
            mark(...around(part, by), point => distanceTo(point, part) < by, 1)
        }
    for (let cell = 0; cell < blocked.length; cell++) if (blocked[cell] === OPEN) blocked[cell] = 0
    return {columns, rows, blocked, middle, cellOf, isFree}
}

/** The cells that can be reached on foot from a point: how many steps each is away, -1 where none leads. */
export function reachFrom(grid, from) {
    const steps = new Int32Array(grid.columns * grid.rows).fill(-1),
        [startColumn, startRow] = grid.cellOf(from)
    if (!grid.isFree(startColumn, startRow)) return steps
    const queue = [[startColumn, startRow]]
    steps[startRow * grid.columns + startColumn] = 0
    for (let next = 0; next < queue.length; next++) {
        const [column, row] = queue[next]
        for (const [c, r] of [
            [column + 1, row],
            [column - 1, row],
            [column, row + 1],
            [column, row - 1]
        ])
            if (grid.isFree(c, r) && steps[r * grid.columns + c] < 0) {
                steps[r * grid.columns + c] = steps[row * grid.columns + column] + 1
                queue.push([c, r])
            }
    }
    return steps
}

/** The way on foot between two points, as the line a person would take: along the middle of the streets where there are any, else
 *  over open ground. Null when none leads there. */
export function wayBetween(town, grid, from, to) {
    const {columns, rows} = grid,
        [start, end] = [from, to].map(at => {
            const [column, row] = grid.cellOf(at)
            return grid.isFree(column, row) ? row * columns + column : -1
        })
    if (start < 0 || end < 0) return null
    // what a metre costs: the least in the middle of a street, more toward its edge, the most off it. Kept for the next way
    const costs = (grid.costs ||= new Float32Array(columns * rows))
    const costOf = cell => {
        if (costs[cell]) return costs[cell]
        const at = grid.middle(cell % columns, Math.floor(cell / columns)),
            off = Math.min(...town.streets.map(({line, width}) => distanceTo(at, line) / (width / 2)))
        const paved = off < 1 || (town.squares || []).some(({area}) => inArea(at, area))
        return (costs[cell] = paved ? 1 + Math.min(off, 1.4) * 0.35 : 3)
    }
    const spent = new Float64Array(columns * rows).fill(Infinity),
        before = new Int32Array(columns * rows).fill(-1),
        // cells by what it cost to come to them, in tenths of a metre: the next is always in the first list that has one
        lists = []
    const put = (cell, cost) => (lists[Math.floor(cost * 10)] ||= []).push(cell)
    spent[start] = 0
    put(start, 0)
    for (let at = 0; at < lists.length && before[end] < 0 && start !== end; at++)
        for (let cell; (cell = lists[at]?.pop()) !== undefined; ) {
            if (Math.floor(spent[cell] * 10) < at) continue
            const [column, row] = [cell % columns, Math.floor(cell / columns)]
            for (const [c, r] of AROUND) {
                // no way through the corner between two walls
                if (
                    ![
                        [column + c, row + r],
                        [column + c, row],
                        [column, row + r]
                    ].every(([x, y]) => grid.isFree(x, y))
                )
                    continue
                const next = cell + r * columns + c,
                    cost = spent[cell] + Math.hypot(c, r) * CELL * costOf(next)
                if (cost < spent[next] - 1e-9) {
                    spent[next] = cost
                    before[next] = cell
                    put(next, cost)
                }
            }
        }
    if (before[end] < 0 && start !== end) return null
    const cells = []
    for (let cell = end; cell >= 0; cell = before[cell]) cells.unshift(cell)
    return [from, ...cells.slice(1, -1).map(cell => grid.middle(cell % columns, Math.floor(cell / columns))), to]
}
const AROUND = [-1, 0, 1].flatMap(c => [-1, 0, 1].map(r => [c, r])).filter(([c, r]) => c || r)

/** How long a line of points is. */
export const lengthOf = line => line.slice(1).reduce((sum, [x, z], at) => sum + Math.hypot(x - line[at][0], z - line[at][1]), 0)

const isNumber = value => typeof value === "number" && Number.isFinite(value)
const isPoint = value => Array.isArray(value) && value.length === 2 && value.every(isNumber)
const isLine = (value, least) => Array.isArray(value) && value.length >= least && value.every(isPoint)

/** The least a house is, which a lot must hold. */
const LEAST = [7, 5]
const isSide = side => Object.prototype.hasOwnProperty.call(TURN, side)

/** What is wrong with a layout, a sentence each; none for a good one. */
export function checkLayout(layout) {
    const problems = [],
        say = (id, text) => problems.push(`${id}: ${text}`)
    for (const list of MUST_HAVE) if (!layout[list]?.length) say(list, "a town has one or more")
    if (![layout.extent?.min, layout.extent?.max].every(isPoint)) say("extent", "min and max are not points")
    const lists = {
        // a view has no id: what it names is looked for below
        ...Object.fromEntries(
            [...MUST_HAVE, ...MAY_LACK].filter(list => list !== "views").map(list => [list, layout[list] || []])
        ),
        arches: (layout.walls || []).flatMap(({arches}) => arches || [])
    }
    const seen = new Map()
    for (const [list, items] of Object.entries(lists))
        for (const item of items) {
            // a street, a square and a district may carry one name, two houses may not
            const key = `${["houses", "lots", "objects"].includes(list) ? "place" : list} ${item.id}`
            if (!item.id) say(list, "an entry has no id")
            else if (seen.has(key)) say(item.id, "this id is there twice")
            seen.set(key, item)
            if ((item.at || ["houses", "lots", "objects", "anchors", "arches"].includes(list)) && !isPoint(item.at))
                say(item.id, "at is not a point")
            if (list === "districts" && !isPoint(item.label)) say(item.id, "label is not a point")
            if ((item.line || ["streets", "water", "walls"].includes(list)) && !isLine(item.line, 2))
                say(item.id, "line is not a line of points")
            if (list === "squares" && !isLine(item.area, 3)) say(item.id, "area is not three points or more")
            if (["water", "bridges"].includes(list) && !(item.width > 0)) say(item.id, "it has no width")
            if (list === "objects" && !(isPoint(item.size) && item.size.every(length => length > 0)))
                say(item.id, "size is not a width and a depth")
            if (["houses", "lots"].includes(list)) {
                for (const name of ["front", ...(item.door ? ["door"] : [])])
                    if (!isSide(item[name])) say(item.id, `${name} ${item[name]} is not a side`)
                if (!(isPoint(item.size) && item.size.every(length => length >= 2)))
                    say(item.id, "size is not a width and a depth of 2 m or more")
            }
        }
    if (problems.length) return problems

    const town = readLayout(layout),
        districts = new Set(town.districts.map(({id}) => id)),
        paved = town.squares || []
    for (const {id, width} of town.streets) if (!(width >= LANE)) say(id, `a street of ${width} m is narrower than ${LANE} m`)
    // what belongs to one house alone
    const taken = {number: new Map(), emblem: new Map(), app: new Map()}
    for (const house of town.houses)
        for (const [name, by] of Object.entries(taken)) {
            const value = house[name]
            if (!value) {
                if (name !== "app") say(house.id, `it has no ${name}`)
            } else if (by.has(value)) say(house.id, `${name} ${value} is ${by.get(value)}'s`)
            else by.set(value, house.id)
        }
    const standing = [...town.houses, ...town.lots]
    for (const house of standing) {
        const {id, front, box, district} = house
        if ((house.door || front) === "north") say(id, "its door faces north, in the shade and away from the camera")
        if (!districts.has(district)) say(id, `there is no district ${district}`)
        if (!inside(box.min, town.extent) || !inside(box.max, town.extent)) say(id, "it stands outside the town")
        for (const {id: other, line, width} of town.streets) {
            const near = nearestOf(box, line)
            if (near < width / 2 + CLEAR - 1e-6 && !house.gate)
                say(id, `it stands ${near.toFixed(1)} m from the middle of ${other}, which is ${width} m wide`)
        }
        for (const {id: other, line, width} of town.water || [])
            if (nearestOf(box, line) < width / 2 && !house.build?.kind) say(id, `it stands in ${other}`)
        for (const other of standing)
            if (other !== house && id < other.id && meet(box, other.box, 1)) say(id, `it is less than 1 m from ${other.id}`)
    }
    for (const {id, size} of town.lots)
        if (size[0] < LEAST[0] || size[1] < LEAST[1]) say(id, `a lot of ${size.join(" by ")} m has no room for a house`)
    for (const wall of town.walls || []) checkWall(wall, town, say)
    for (const {id, stops = []} of town.routes || []) {
        if (stops.length < 2) say(id, "a route has two stops or more")
        for (const stop of stops) if (!town.houseOf(stop)?.app) say(id, `there is no house ${stop} with an app to stop at`)
    }

    const grid = walkGrid(town),
        gate = town.anchors.find(({id}) => id === "gate")
    if (!gate) say("anchors", "there is no gate to arrive at")
    else {
        const steps = reachFrom(grid, gate.at)
        const reached = at => {
            const [column, row] = grid.cellOf(at)
            return steps[row * grid.columns + column] >= 0
        }
        for (const {id, at} of town.anchors) if (!reached(at)) say(id, "no way leads there from the gate")
        for (const house of standing) if (!reached(house.step)) say(house.id, "no way leads to its door from the gate")
        for (const house of standing) {
            const {id, step} = house
            const near = Math.min(...town.streets.map(({line, width}) => distanceTo(step, line) - width / 2))
            if (near > 6 && !paved.some(({area}) => inArea(step, area)))
                say(id, `its door is ${near.toFixed(1)} m from any street`)
        }
    }
    for (const {from, to} of town.views || []) {
        const anchor = town.anchors.find(({id}) => id === from),
            house = town.houseOf(to)
        if (!anchor || !house) {
            say("views", `${from} to ${to} names what is not there`)
            continue
        }
        const hidden = town.houses.find(other => other !== house && !other.gate && crosses(anchor.at, house.at, other.box))
        if (hidden) say("views", `${hidden.id} stands between ${from} and ${to}`)
    }
    return problems
}

/** A wall has an arch wherever a street goes through it, wide enough for the street, and the houses it names, and no other, are
 *  behind it: where all of those are closed one word at the arch stands for them. */
function checkWall({id, line, arches = [], houses = []}, town, say) {
    for (const {id: arch, at, width} of arches) {
        if (distanceTo(at, line) > 0.3) say(arch, `it does not stand in the wall ${id}`)
        const street = town.streets.find(({line: middle}) => distanceTo(at, middle) < 0.5)
        if (!street) say(arch, "no street leads through it")
        else if (!(width >= street.width)) say(arch, `it is ${width} m wide and ${street.id} is ${street.width} m`)
    }
    for (const {id: street, line: middle} of town.streets)
        for (const at of crossings(middle, line))
            if (!arches.some(arch => Math.hypot(arch.at[0] - at[0], arch.at[1] - at[1]) < 1))
                say(street, `it meets the wall ${id} at ${at.map(value => value.toFixed(1)).join(", ")}, where there is no arch`)
    const behind = houses.filter(name => town.houseOf(name) || say(id, `there is no house ${name} behind it`))
    if (!behind.length) return
    const sideOf = ({at}) => Math.sign(turnOf(line[0], line[line.length - 1], at)),
        side = sideOf(town.houseOf(behind[0]))
    for (const house of town.houses)
        if (behind.includes(house.id) !== (sideOf(house) === side))
            say(
                house.id,
                behind.includes(house.id)
                    ? `it is not behind the wall ${id}`
                    : `it is behind the wall ${id}, which does not say so`
            )
}

const turnOf = ([ax, az], [bx, bz], [x, z]) => (bx - ax) * (z - az) - (bz - az) * (x - ax)

/** Where two lines of points cross. */
function crossings(one, other) {
    const found = []
    for (let i = 1; i < one.length; i++)
        for (let j = 1; j < other.length; j++) {
            const [a, b, c, d] = [one[i - 1], one[i], other[j - 1], other[j]],
                [from, to] = [turnOf(c, d, a), turnOf(c, d, b)]
            if (from * to >= 0 || turnOf(a, b, c) * turnOf(a, b, d) >= 0) continue
            const part = from / (from - to)
            found.push([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part])
        }
    return found
}

const meet = (a, b, margin) =>
    a.min[0] < b.max[0] + margin && a.max[0] > b.min[0] - margin && a.min[1] < b.max[1] + margin && a.max[1] > b.min[1] - margin

/** The least distance between a box and a line of points, to a tenth of a metre. */
function nearestOf(box, line) {
    let least = Infinity
    for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]],
            parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1))
        for (let part = 0; part <= parts; part++) {
            const x = a[0] + ((b[0] - a[0]) * part) / parts,
                z = a[1] + ((b[1] - a[1]) * part) / parts
            least = Math.min(
                least,
                Math.hypot(Math.max(box.min[0] - x, 0, x - box.max[0]), Math.max(box.min[1] - z, 0, z - box.max[1]))
            )
        }
    }
    return least
}

function crosses(from, to, box) {
    let near = 0,
        far = 1
    for (const axis of [0, 1]) {
        const way = to[axis] - from[axis]
        if (!way) {
            if (from[axis] < box.min[axis] || from[axis] > box.max[axis]) return false
            continue
        }
        const a = (box.min[axis] - from[axis]) / way,
            b = (box.max[axis] - from[axis]) / way
        near = Math.max(near, Math.min(a, b))
        far = Math.min(far, Math.max(a, b))
    }
    return near < far
}
