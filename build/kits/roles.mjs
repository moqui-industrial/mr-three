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
// From a pack's own colors to palette roles. A pack colors a mesh by pointing its texture coordinates at cells of one
// small image, each cell a gradient. roles/<table>.json says, cell by cell, which role that is and which shade each
// color of the gradient becomes. A person writes the table and checks the result on a contact sheet: nothing here
// guesses.

import {readFileSync} from "node:fs"
import path from "node:path"
import {BASE_SHADE, rgbOf, ROLES, SHADES, uvOf} from "../../screen/threestatic/js/pure/palette.mjs"
import {colorAt} from "./geometry.mjs"

/** How far, in RGB steps, a sampled color may be from the nearest one of its table. Past it the table lacks a color. */
const FARTHEST = 40

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const nearest = (stops, rgb) => stops.reduce((best, stop) => (distance(stop.rgb, rgb) < distance(best.rgb, rgb) ? stop : best))

/** "role", "role+1" or "role-2": a role, and how many shades to move. */
function readRole(text) {
    const [, role, shift] = /^([a-zA-Z]+)([+-]\d)?$/.exec(text) ?? []
    if (!ROLES.includes(role)) throw new Error(`palette has no role ${text}`)
    return {role, shift: Number(shift ?? 0)}
}

/**
 * Reads roles/<name>.json. `grid` is the image's [columns, rows]; `cells` maps "column,row" to { role, stops, is },
 * with a shade for each color in stops; a material with no image is the cell "plain". `islands` are rules for the
 * connected pieces of a mesh that take other roles than their cells say, such as a door's frame, which has every
 * timber's color.
 */
export function readTable(folder, name) {
    const {grid, cells, islands = []} = JSON.parse(readFileSync(path.join(folder, `${name}.json`), "utf8"))
    const table = {name, grid, islands, cells: new Map()}
    for (const [key, {role, stops}] of Object.entries(cells)) {
        const {shift} = readRole(role)
        if (shift) throw new Error(`${name} ${key}: write the shades themselves, not ${role}`)
        table.cells.set(key, {
            role,
            stops: Object.entries(stops).map(([hex, shade]) => {
                if (!Number.isInteger(shade) || shade < 0 || shade >= SHADES) throw new Error(`${name} ${key}: no shade ${shade}`)
                return {rgb: rgbOf(hex), shade}
            })
        })
    }
    return table
}

/** Each triangle's cell, and the island it belongs to: triangles joined by corners at one place. */
function survey(part, [columns, rows]) {
    const parent = new Map()
    const find = key => {
        while (parent.get(key) !== key) key = parent.get(key)
        return key
    }
    const place = vertex => [0, 1, 2].map(axis => Math.round(part.position[vertex * 3 + axis] * 2000)).join()
    const triangles = []
    for (let at = 0; at < part.index.length; at += 3) {
        const corners = Array.from(part.index.subarray(at, at + 3))
        const places = corners.map(place)
        for (const key of places) if (!parent.has(key)) parent.set(key, key)
        for (const key of places) parent.set(find(key), find(places[0]))
        const [u, v] = [0, 1].map(n => corners.reduce((sum, vertex) => sum + part.uv[vertex * 2 + n], 0) / 3)
        // A corner on a cell's very edge would name the next cell, so each is looked up a little toward the middle.
        const cells = corners.map(vertex => {
            const [x, y] = [part.uv[vertex * 2] * 0.97 + u * 0.03, part.uv[vertex * 2 + 1] * 0.97 + v * 0.03]
            return part.image ? `${Math.floor(x * columns)},${Math.floor(y * rows)}` : "plain"
        })
        // Kenney's roofs have a few triangles stretched over two cells: they count as the cell most of their corners
        // use.
        const cell = cells.find((one, n) => cells.indexOf(one) !== n) ?? cells[0]
        triangles.push({corners, cell, at: places[0]})
    }
    const islands = new Map()
    for (const triangle of triangles) {
        const key = find(triangle.at)
        if (!islands.has(key)) {
            islands.set(key, {
                triangles: 0,
                cells: new Set(),
                min: [Infinity, Infinity, Infinity],
                max: [-Infinity, -Infinity, -Infinity]
            })
        }
        const island = (triangle.island = islands.get(key))
        island.triangles++
        island.cells.add(triangle.cell)
        for (const vertex of triangle.corners) {
            for (let axis = 0; axis < 3; axis++) {
                island.min[axis] = Math.min(island.min[axis], part.position[vertex * 3 + axis])
                island.max[axis] = Math.max(island.max[axis], part.position[vertex * 3 + axis])
            }
        }
    }
    return triangles
}

/**
 * Whether a rule means this island: every one of `has` (a cell it uses), `only` (its one cell), `triangles`, `box`
 * given.
 */
const means = (rule, island) =>
    (rule.has === undefined || island.cells.has(rule.has)) &&
    (rule.only === undefined || (island.cells.size === 1 && island.cells.has(rule.only))) &&
    (rule.triangles === undefined || island.triangles === rule.triangles) &&
    (rule.box === undefined ||
        [0, 1, 2].every(axis => island.min[axis] >= rule.box[0][axis] && island.max[axis] <= rule.box[1][axis]))

/** The color at a corner's own coordinate, kept inside the triangle's cell. It is the same for all triangles there. */
function cornerColor(part, vertex, cell, grid) {
    if (!part.image) return colorAt(part)
    const spot = cell.split(",").map((at, n) => {
        const place = part.uv[vertex * 2 + n] * grid[n]
        return Math.max(Number(at) + 0.05, Math.min(Number(at) + 0.95, place)) / grid[n]
    })
    return colorAt(part, ...spot)
}

/**
 * A part with palette coordinates in place of the pack's. The role is one for a whole triangle, by its cell; the shade
 * is read at each corner by its own coordinate alone, so the two triangles of a wall agree where they meet and a
 * gradient down it stays level.
 * `recolor` maps a cell to another role for this piece, and `islands` are rules of its own, tried before the table's. A
 * rule's `recolor` holds for that island, and `drop` leaves the island out.
 */
export function paint(part, table, {recolor = {}, islands = []} = {}) {
    const rules = [...islands, ...table.islands]
    const kept = survey(part, table.grid).filter(({island}) => {
        island.rule ??= rules.find(rule => means(rule, island)) ?? {}
        return !island.rule.drop
    })
    const count = kept.length * 3
    const out = {
        name: part.name,
        position: new Float32Array(count * 3),
        normal: new Float32Array(count * 3),
        uv: new Float32Array(count * 2),
        index: Uint32Array.from({length: count}, (_, i) => i),
        joints: part.joints && new Float32Array(count * 4),
        weights: part.weights && new Float32Array(count * 4)
    }
    kept.forEach(({corners, cell: key, island}, triangle) => {
        const cell = table.cells.get(key)
        if (!cell) throw new Error(`roles/${table.name}.json has no cell ${key}, used by ${part.name}`)
        const {role, shift} = readRole(island.rule.recolor?.[key] ?? recolor[key] ?? cell.role)
        corners.forEach((vertex, n) => {
            const rgb = cornerColor(part, vertex, key, table.grid)
            const stop = nearest(cell.stops, rgb)
            if (distance(stop.rgb, rgb) > FARTHEST) {
                throw new Error(`roles/${table.name}.json ${key} has no color near rgb(${rgb}), used by ${part.name}`)
            }
            const to = triangle * 3 + n
            out.position.set(part.position.subarray(vertex * 3, vertex * 3 + 3), to * 3)
            out.normal.set(part.normal.subarray(vertex * 3, vertex * 3 + 3), to * 3)
            out.uv.set(uvOf(role, stop.shade + shift), to * 2)
            if (out.joints) {
                out.joints.set(part.joints.subarray(vertex * 4, vertex * 4 + 4), to * 4)
                out.weights.set(part.weights.subarray(vertex * 4, vertex * 4 + 4), to * 4)
            }
        })
    })
    return out
}

/** A plain box from one corner to the other in one role, for what a pack leaves out, such as the glass of a window. */
export function box(corners, text) {
    const {role, shift} = readRole(text)
    const [position, normal, index] = [[], [], []]
    for (const axis of [0, 1, 2]) {
        for (const end of [0, 1]) {
            // Round the face as seen from outside: the other two axes in turn, the other way on the low side.
            for (const [a, b] of [[0, 0], end ? [1, 0] : [0, 1], [1, 1], end ? [0, 1] : [1, 0]]) {
                const at = [end, a, b]
                position.push(...[0, 1, 2].map(n => corners[at[(n - axis + 3) % 3]][n]))
                normal.push(...[0, 1, 2].map(n => (n === axis ? end * 2 - 1 : 0)))
            }
            const first = position.length / 3 - 4
            index.push(first, first + 1, first + 2, first, first + 2, first + 3)
        }
    }
    return {
        position: Float32Array.from(position),
        normal: Float32Array.from(normal),
        uv: Float32Array.from(
            Array(24)
                .fill(uvOf(role, BASE_SHADE + shift))
                .flat()
        ),
        index: Uint32Array.from(index)
    }
}
