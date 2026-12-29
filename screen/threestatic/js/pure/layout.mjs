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
/** How thick a tree of size 1 is at its foot. */
const TRUNK = 0.5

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
const MAY_LACK = ["squares", "water", "bridges", "lots", "walls", "objects", "paths", "views"]
const MUST_HAVE = ["districts", "streets", "houses", "anchors"]

/** The layout as the map, the walk grid and the town read it. doors: the state of each house's door by its id, where it is read for someone. */
export function readLayout(layout, doors) {
    const houses = layout.houses.map(placeHouse)
    const town = {
        ...Object.fromEntries(MAY_LACK.map(list => [list, []])),
        ...layout,
        houses,
        lots: (layout.lots || []).map(placeHouse),
        walls: (layout.walls || []).map(wall => ({...wall, arches: wall.arches || [], houses: wall.houses || [], isShut: false})),
        houseOf: id => houses.find(house => house.id === id) || null
    }
    if (doors) setDoors(town, doors)
    return town
}

/** The gates in the arches of a wall are shut for who may enter no house behind it. doorOf: a house's id to the state of its door. */
export const isShutFor = ({houses = []}, doorOf) => houses.length > 0 && !houses.some(id => doorOf(id) === "open")
/** Shuts and opens the gates of the walls as the doors behind them are; nobody walks through one that is shut. True where one changed. */
export function setDoors(town, doors) {
    let changed = false
    for (const wall of town.walls) {
        const isShut = isShutFor(wall, id => doors[id])
        changed ||= isShut !== wall.isShut
        wall.isShut = isShut
    }
    return changed
}
/** The wall a house is behind, or null. */
export const wallBefore = (town, id) => town.walls.find(({houses}) => houses.includes(id)) || null

/** A wall as what it is built of, from corner to corner: [{id, line: [from, to], isUpright, arches}]. Each runs from north to south or from
 *  west to east, and has an id of its own, so that the one in the way of a view fades alone. */
export function stretchesOf({id, line, arches}) {
    return line.slice(1).map((to, at) => {
        const part = [line[at], to]
        return {
            id: at ? `${id} ${at + 1}` : id,
            line: part,
            isUpright: Math.abs(to[0] - part[0][0]) < Math.abs(to[1] - part[0][1]),
            arches: arches.filter(({at: middle}) => distanceTo(middle, part) <= 0.3)
        }
    })
}
/** Whether a place is behind a wall: within its corners, or for a straight one on the side of a house that is. */
function isBehind(at, {line, houses}, houseOf) {
    if (line.length > 2) return inArea(at, line)
    const sideOf = place => Math.sign(turnOf(line[0], line[1], place)),
        house = houses.map(houseOf).find(Boolean)
    return !!house && sideOf(at) === sideOf(house.at)
}
/** The place before an arch, 2.5 m from the middle of its wall, on the side its houses are not. */
export function beforeArch(town, wall, {at}) {
    const {isUpright} = stretchesOf(wall).find(({arches}) => arches.some(arch => arch.at === at)) || {},
        [one, other] = [2.5, -2.5].map(by => (isUpright ? [at[0] + by, at[1]] : [at[0], at[1] + by]))
    return isBehind(one, wall, town.houseOf) ? other : one
}
/** Where who goes to a place behind shut gates gets to: before the first of them, {at, out}, out being the way the wall looks there. Null for
 *  a place one can walk to. */
export function shutGate(town, place) {
    const wall = town.walls.find(one => one.isShut && isBehind(place, one, town.houseOf)),
        arch = wall?.arches[0]
    if (!arch) return null
    const at = beforeArch(town, wall, arch)
    return {at, out: Math.atan2(at[0] - arch.at[0], at[1] - arch.at[1])}
}

/** The cells a person can stand on: everything of the town but houses, the fenced lots, water, the ridge, walls between their arches and the
 *  arches whose gates are shut, what is set down, and trees, where they are given ({at, size}, as placeTrees has them). */
export function walkGrid(town, {trees = []} = {}) {
    const {min, max} = town.extent,
        columns = Math.round((max[0] - min[0]) / CELL),
        rows = Math.round((max[1] - min[1]) / CELL),
        blocked = new Uint8Array(columns * rows)
    const middle = (column, row) => [min[0] + (column + 0.5) * CELL, min[1] + (row + 0.5) * CELL]
    const cellOf = ([x, z]) => [Math.floor((x - min[0]) / CELL), Math.floor((z - min[1]) / CELL)]
    const isFree = (column, row) => column >= 0 && row >= 0 && column < columns && row < rows && !blocked[row * columns + column]
    const solid = [
        ...[...town.houses, ...(town.lots || [])].map(({box}) => box),
        ...(town.objects || []).map(({at, size}) => boxOf(at, size, "south")),
        ...trees.map(({at, size}) => boxOf(at, [size * TRUNK, size * TRUNK], "south"))
    ]
    const passes = [
        ...(town.bridges || []),
        ...town.walls.flatMap(({arches, isShut}) => (isShut ? [] : arches)),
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
    if (isNumber(town.ridge)) mark([min[0], min[1]], [max[0], town.ridge], ([, z]) => z < town.ridge, 1)
    for (const box of solid) mark(...around([box.min, box.max], BODY), at => inside(at, box, BODY), 1)
    const lines = [
        ...(town.water || []).map(({line, width}) => ({line, by: width / 2 + BODY})),
        ...town.walls.map(({line}) => ({line, by: 0.3 + BODY}))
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
    if (layout.ridge !== undefined && !isNumber(layout.ridge)) say("ridge", "its foot is not a number")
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
    // what belongs to one house alone, the name of the room behind its meeting door too: any of them can have one
    const taken = {number: new Map(), emblem: new Map(), app: new Map(), meeting: new Map()}
    for (const house of town.houses)
        for (const [name, by] of Object.entries(taken)) {
            const value = house[name]
            if (!value) {
                if (name !== "app") say(house.id, `it has no ${name}${name === "meeting" ? " room's name" : ""}`)
            } else if (by.has(value)) say(house.id, `${name} ${value} is ${by.get(value)}'s`)
            else by.set(value, house.id)
        }
    // it is laid as a fan from its first corner
    for (const {id, area} of paved) {
        const turns = area.slice(2).map((at, index) => turnOf(area[0], area[index + 1], at))
        if (turns.some(turn => turn > 0.01) && turns.some(turn => turn < -0.01))
            say(id, "not all of its area is seen from its first corner")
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
    for (const wall of town.walls) checkWall(wall, town, say)
    for (const {id, stops, of} of town.paths || []) {
        if (of) {
            if (of.length < 2) say(id, "a walk chains two paths or more")
            const places = of.map(one => town.paths.findIndex(path => path.id === one && path.stops))
            places.forEach((place, at) => {
                if (place < 0) say(id, `there is no path ${of[at]} to chain`)
                // the stops are counted through in the order of the list, and the walk goes in the order of the chain
                else if (place <= places[at - 1]) say(id, `it chains ${of[at]} after ${of[at - 1]}, and the list has it before`)
            })
            continue
        }
        if (!(stops?.length > 1)) say(id, "a path has two stops or more")
        for (const {at, what} of stops || []) {
            if (!town.houseOf(at)?.app) say(id, `there is no house ${at} with an app to stop at`)
            if (!what) say(id, `it does not say what is done at ${at}`)
        }
    }

    checkCarts(town, say)
    for (const {id, kind, at} of town.objects || [])
        for (const {id: street, line, width} of BOARDS[kind] ? town.streets : [])
            if (distanceTo(at, line) < width / 2 + BOARDS[kind]) say(id, `it stands in ${street}`)
    for (const line of town.bunting || [])
        for (const id of line)
            if (!(town.objects || []).some(object => object.id === id && ["fountain", "lantern"].includes(object.kind)))
                say("bunting", `there is no fountain or lantern ${id} to tie it to`)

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
        // a lot too, as a house will stand on it
        const hidden = standing.find(other => other !== house && !other.gate && crosses(anchor.at, house.at, other.box))
        if (hidden) say("views", `${hidden.id} stands between ${from} and ${to}`)
    }
    return problems
}

/** A wall runs from corner to corner along the plan's sides, has an arch wherever a street goes through it, wide enough for the street, and
 *  the houses it names, and no other, are behind it: where all of those are closed one word at the arch stands for them. */
function checkWall(wall, town, say) {
    const {id, line, arches, houses} = wall
    for (const {line: part} of stretchesOf(wall)) {
        const [[ax, az], [bx, bz]] = part
        if (Math.min(Math.abs(bx - ax), Math.abs(bz - az)) > 0.01)
            say(id, `from ${part.join(" to ")} it runs neither north to south nor west to east`)
    }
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
    for (const house of town.houses)
        if (behind.includes(house.id) !== isBehind(house.at, wall, town.houseOf))
            say(
                house.id,
                behind.includes(house.id)
                    ? `it is not behind the wall ${id}`
                    : `it is behind the wall ${id}, which does not say so`
            )
}

/** How far from its house a handcart may stand, and how near to its door, in metres. */
const [NEAR, DOORWAY] = [6, 1.6]
/** What waits at a stop stands on a handcart of its own, with the mark of the path: beside the stop's house, in no street and before no door. */
function checkCarts(town, say) {
    const carts = (town.objects || []).filter(({kind}) => kind === "handcart"),
        taken = new Set()
    for (const {id: path, mark, stops = []} of town.paths || [])
        for (const {at, waits = []} of stops)
            for (const {cart: id, source} of waits) {
                const cart = carts.find(one => one.id === id),
                    house = town.houseOf(at)
                if (!/^\w+\.street\.\w+$/.test(source || "")) say(path, `at ${at} a cart has no source of the street`)
                if (!cart || !house) {
                    say(path, `there is no handcart ${id} at ${at}`)
                    continue
                }
                if (taken.has(id)) say(id, "it stands at two stops")
                taken.add(id)
                if (cart.mark !== mark) say(id, `its mark is ${cart.mark}, and that of ${path} is ${mark}`)
                const box = boxOf(cart.at, cart.size, "south"),
                    corners = [box.min, [box.max[0], box.min[1]], box.max, [box.min[0], box.max[1]], box.min]
                if (!meet(box, house.box, NEAR)) say(id, `it stands more than ${NEAR} m from ${at}`)
                if (town.houses.some(one => meet(box, one.box, 0))) say(id, "it stands in a house")
                for (const one of town.houses)
                    if (distanceTo(one.step, corners) < DOORWAY) say(id, `it stands in the way to the door of ${one.id}`)
                for (const {id: street, line, width} of town.streets)
                    if (nearestOf(box, line) < width / 2) say(id, `it stands in ${street}`)
            }
    for (const {id} of carts) if (!taken.has(id)) say(id, "no stop has anything for it")
}

/** By kind of what has a board wider than its foot, how far the board reaches from its middle, whichever way it is turned. */
const BOARDS = {sign: 0.93, "job-board": 1.5, "notice-board": 1.4}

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
