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
// Triangles collected in plain arrays, for the scenery built in code. No three.js and no DOM, so Node tests it. The
// caller turns the arrays of toArrays() into a BufferGeometry. Units are metres, y is up, and a face is drawn from the
// side its points run counter-clockwise on. Every face has corners and a normal of its own: the scenery is flat shaded.
import {uvAt, BASE_SHADE} from "./palette.mjs"

/** Smaller triangles (square metres) are left out: they draw nothing and have no sound normal. */
const SMALLEST = 1e-6
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]

export const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const lengthOf = a => Math.hypot(a[0], a[1], a[2])
export const mix = (a, b, part) => [0, 1, 2].map(at => a[at] + (b[at] - a[at]) * part)
export function unit(a) {
    const length = lengthOf(a)
    return [a[0] / length, a[1] / length, a[2] / length]
}

/** Random numbers that are the same for the same seed (mulberry32). Scenery never uses Math.random. */
export function randomOf(seed = 1) {
    let state = 2166136261
    for (const letter of String(seed)) state = Math.imul(state ^ letter.charCodeAt(0), 16777619)
    const next = () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    }
    return {
        next,
        between: (low, high) => low + (high - low) * next(),
        around: (value, spread) => value + (next() * 2 - 1) * spread,
        pick: list => list[Math.floor(next() * list.length)],
        chance: part => next() < part
    }
}

/** A paint is [role, shade], or a role alone for its own color. In face() the shade may be a function of a corner's place in the
 *  current group, [x, y, z], for a face that runs from dark to light. */
const paintOf = paint => (typeof paint === "string" ? [paint, BASE_SHADE] : paint)

/** The corner numbers of a box's faces. A corner is 1 for +x, 2 for +y and 4 for +z, added up. */
const BOX_FACES = {
    front: [4, 5, 7, 6],
    back: [1, 0, 2, 3],
    right: [5, 1, 3, 7],
    left: [0, 4, 6, 2],
    top: [6, 7, 3, 2],
    bottom: [0, 1, 5, 4]
}

/** Cuts a simple polygon (counter-clockwise [x, y] points, hollows allowed) into triangles of point numbers. */
export function triangulate(polygon) {
    const left = polygon.map((_, at) => at)
    const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    const triangles = []
    while (left.length > 3) {
        const ear = left.findIndex((_, at) => {
            const [i, j, k] = [left.at(at - 1), left[at], left[(at + 1) % left.length]]
            const [a, b, c] = [polygon[i], polygon[j], polygon[k]]
            if (turn(a, b, c) <= 1e-12) return false
            return !left.some(
                other =>
                    other !== i &&
                    other !== j &&
                    other !== k &&
                    turn(a, b, polygon[other]) >= 0 &&
                    turn(b, c, polygon[other]) >= 0 &&
                    turn(c, a, polygon[other]) >= 0
            )
        })
        if (ear < 0) throw new Error("the polygon crosses itself or runs clockwise")
        triangles.push([left.at(ear - 1), left[ear], left[(ear + 1) % left.length]])
        left.splice(ear, 1)
    }
    triangles.push(left)
    return triangles
}

export class Mesh {
    constructor() {
        this.positions = []
        this.normals = []
        this.uvs = []
        this.indices = []
        this.matrix = IDENTITY
    }

    get triangles() {
        return this.indices.length / 3
    }

    // The transform: three rows of four, applied to every point added while it holds.

    /** Runs draw, then puts the transform back as it was. */
    group(draw) {
        const before = this.matrix
        draw(this)
        this.matrix = before
        return this
    }
    /** Runs draw with the origin moved to x, y, z and turned about y by an angle in radians. */
    at(x, y, z, turn, draw) {
        return this.group(() => draw(this.translate(x, y, z).rotateY(turn)))
    }
    transform(m) {
        const a = this.matrix
        const result = []
        for (let row = 0; row < 12; row += 4) {
            for (let column = 0; column < 4; column++) {
                result.push(
                    a[row] * m[column] + a[row + 1] * m[4 + column] + a[row + 2] * m[8 + column] + (column === 3 ? a[row + 3] : 0)
                )
            }
        }
        this.matrix = result
        return this
    }
    translate(x, y, z) {
        return this.transform([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z])
    }
    scale(x, y = x, z = x) {
        return this.transform([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0])
    }
    rotateX(angle) {
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        return this.transform([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0])
    }
    rotateY(angle) {
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        return this.transform([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0])
    }
    rotateZ(angle) {
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        return this.transform([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0])
    }
    /** Where a point of the current group is in the whole mesh. */
    place([x, y, z]) {
        const m = this.matrix
        return [
            m[0] * x + m[1] * y + m[2] * z + m[3],
            m[4] * x + m[5] * y + m[6] * z + m[7],
            m[8] * x + m[9] * y + m[10] * z + m[11]
        ]
    }
    /** Whether the current transform mirrors, which turns the corners of a face the other way round. */
    get mirrored() {
        const m = this.matrix
        return dot([m[0], m[1], m[2]], cross([m[4], m[5], m[6]], [m[8], m[9], m[10]])) < 0
    }
    /** Where a normal of the current group points in the whole mesh. The cofactors keep it upright to a scaled face. */
    /** What a normal is multiplied with: the rows of the matrix' own normals, which mirrors and scales turn otherwise than points. */
    normalRows() {
        const m = this.matrix
        const [a, b, c] = [
            [m[0], m[1], m[2]],
            [m[4], m[5], m[6]],
            [m[8], m[9], m[10]]
        ]
        return [cross(b, c), cross(c, a), cross(a, b)]
    }

    // Faces

    /**
     * A flat convex face from three or more points. Points that fall together are joined; an empty face is left out.
     */
    face(points, paint) {
        let placed = points.map(point => this.place(point)),
            corners = points
        if (this.mirrored) {
            placed.reverse()
            corners = [...points].reverse()
        }
        let count = placed.length
        const isApart = at => {
            const [a, b] = [placed[at], placed[at ? at - 1 : count - 1]]
            return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-5
        }
        let together = false
        for (let at = 0; at < count && !together; at++) together = !isApart(at)
        if (together) {
            const apart = placed.map((_, at) => isApart(at))
            placed = placed.filter((_, at) => apart[at])
            corners = corners.filter((_, at) => apart[at])
            count = placed.length
        }
        if (count < 3) return this
        // Newell's sum, which is right for a face that is a little warped as well.
        let normal = [0, 0, 0]
        for (let at = 0; at < count; at++) {
            const [a, b] = [placed[at], placed[at + 1 < count ? at + 1 : 0]]
            normal[0] += a[1] * b[2] - a[2] * b[1]
            normal[1] += a[2] * b[0] - a[0] * b[2]
            normal[2] += a[0] * b[1] - a[1] * b[0]
        }
        if (lengthOf(normal) / 2 < SMALLEST) return this
        normal = unit(normal)
        const triangles = []
        for (let at = 1; at + 1 < count; at++) {
            const area = lengthOf(cross(subtract(placed[at], placed[0]), subtract(placed[at + 1], placed[0]))) / 2
            if (area >= SMALLEST) triangles.push(at)
        }
        const [role, shade] = paintOf(paint)
        const plain = typeof shade === "function" ? null : uvAt(role, shade)
        const first = this.positions.length / 3
        placed.forEach(([x, y, z], at) => {
            const [u, v] = plain || uvAt(role, shade(corners[at]))
            this.positions.push(x, y, z)
            this.normals.push(normal[0], normal[1], normal[2])
            this.uvs.push(u, v)
        })
        for (const at of triangles) this.indices.push(first, first + at, first + at + 1)
        return this
    }
    /** A face whose corners may be given either way round: it is seen from the side that a direction points to. */
    faceTo(points, toward, paint) {
        let normal = [0, 0, 0]
        points.forEach((point, at) => {
            const across = cross(point, points[(at + 1) % points.length])
            normal = [normal[0] + across[0], normal[1] + across[1], normal[2] + across[2]]
        })
        return this.face(dot(normal, toward) < 0 ? [...points].reverse() : points, paint)
    }
    /** An upright rectangle facing +z: x0 to x1, y0 to y1, at z. */
    panel(x0, x1, y0, y1, z, paint) {
        return this.face(
            [
                [x0, y0, z],
                [x1, y0, z],
                [x1, y1, z],
                [x0, y1, z]
            ],
            paint
        )
    }

    // Solids. `skip` names the faces nobody can see, as one string: "bottom back".

    /**
     * A box standing on y, with its middle at x and z.
     * options: faces {top: paint, ...}, skip, taper (metres each side of the top draws in, or [x, z]), lean [x, z] (the
     * top's shift), chamfer (metres cut from the top's edges), and random with uneven (metres each corner may be off).
     */
    box(x, y, z, width, height, depth, paint, options = {}) {
        const {faces = {}, skip = "", taper = 0, lean = [0, 0], chamfer = 0, random, uneven = 0} = options
        const [taperX, taperZ] = Array.isArray(taper) ? taper : [taper, taper]
        const off = () => (random && uneven ? random.around(0, uneven) : 0)
        // The two rings of a chamfer share their unevenness, or its narrow faces would twist.
        const [low, high] = [0, 1].map(() => [0, 1, 2, 3].map(() => [off(), off(), off()]))
        const corners = (level, inX, inZ, part, shift) =>
            [0, 1, 4, 5].map((corner, at) => [
                x + (corner & 1 ? 1 : -1) * (width / 2 - inX) + lean[0] * part + shift[at][0],
                level + shift[at][1],
                z + (corner & 4 ? 1 : -1) * (depth / 2 - inZ) + lean[1] * part + shift[at][2]
            ])
        const levels = [corners(y, 0, 0, 0, low), corners(y + height - chamfer, taperX, taperZ, 1, high)]
        if (chamfer) levels.push(corners(y + height, taperX + chamfer, taperZ + chamfer, 1, high))
        const pointOf = (lower, upper, corner) => (corner & 2 ? upper : lower)[(corner & 1) + (corner & 4 ? 2 : 0)]
        for (let level = 0; level + 1 < levels.length; level++) {
            const [lower, upper] = [levels[level], levels[level + 1]]
            for (const [name, order] of Object.entries(BOX_FACES)) {
                if (skip.includes(name)) continue
                if ((name === "top" && level + 2 < levels.length) || (name === "bottom" && level > 0)) continue
                this.face(
                    order.map(corner => pointOf(lower, upper, corner)),
                    faces[name] || paint
                )
            }
        }
        return this
    }
    /**
     * A box from point a to point b: `width` across and `height` toward `up`. Its "front" is the side toward up, its
     * "back" the side away from it, and "bottom" and "top" are the ends at a and b.
     */
    beam(a, b, width, height, paint, options = {}) {
        const along = subtract(b, a)
        const {up = Math.abs(unit(along)[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0], ...rest} = options
        const side = unit(cross(along, up))
        const way = unit(along)
        const out = cross(side, way)
        return this.group(() =>
            this.transform([side[0], way[0], out[0], a[0], side[1], way[1], out[1], a[1], side[2], way[2], out[2], a[2]]).box(
                0,
                0,
                0,
                width,
                lengthOf(along),
                height,
                paint,
                rest
            )
        )
    }
    /** Joins rings of as many points each, the lowest first, each counter-clockwise seen from above. */
    loft(rings, paint, {top = true, bottom = false, paints = [], topPaint} = {}) {
        for (let level = 0; level + 1 < rings.length; level++) {
            const [lower, upper] = [rings[level], rings[level + 1]]
            lower.forEach((point, at) => {
                const next = (at + 1) % lower.length
                this.face([point, lower[next], upper[next], upper[at]], paints[level] || paint)
            })
        }
        if (top) this.face(rings.at(-1), topPaint || paint)
        if (bottom) this.face([...rings[0]].reverse(), paint)
        return this
    }
    /**
     * Turns a profile of [radius, y], the lowest first, about y. options as loft, and `turn`, the first side's angle.
     */
    lathe(profile, sides, paint, options = {}) {
        const {turn = 0} = options
        return this.loft(
            profile.map(([radius, y]) =>
                Array.from({length: sides}, (_, at) => {
                    const angle = turn + (at * 2 * Math.PI) / sides
                    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
                })
            ),
            paint,
            options
        )
    }
    /** An upright prism or cylinder with its foot at x, y, z. */
    cylinder(x, y, z, radius, height, sides, paint, options = {}) {
        const {topRadius = radius} = options
        return this.group(() =>
            this.translate(x, y, z).lathe(
                [
                    [radius, 0],
                    [topRadius, height]
                ],
                sides,
                paint,
                options
            )
        )
    }
    /** A three-sided roof block: the ridge runs along x, the span is depth. */
    gable(x, y, z, width, height, depth, paint, {skip = "bottom", ends = paint} = {}) {
        const [w, d] = [width / 2, depth / 2]
        const at = (sx, sz, top) => [x + sx * w, y + (top ? height : 0), z + sz * d]
        this.face([at(-1, 1), at(1, 1), at(1, 0, true), at(-1, 0, true)], paint)
        this.face([at(1, -1), at(-1, -1), at(-1, 0, true), at(1, 0, true)], paint)
        this.face([at(1, 1), at(1, -1), at(1, 0, true)], ends)
        this.face([at(-1, -1), at(-1, 1), at(-1, 0, true)], ends)
        if (!skip.includes("bottom")) this.face([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], paint)
        return this
    }
    /** A flat shape of counter-clockwise [x, y] points, hollows allowed, given a depth from z = 0 toward +z. */
    extrude(polygon, depth, paint, {side = paint, skip = ""} = {}) {
        for (const triangle of triangulate(polygon)) {
            if (!skip.includes("front"))
                this.face(
                    triangle.map(at => [...polygon[at], depth]),
                    paint
                )
            if (!skip.includes("back"))
                this.face(
                    [...triangle].reverse().map(at => [...polygon[at], 0]),
                    paint
                )
        }
        polygon.forEach(([x, y], at) => {
            const [nextX, nextY] = polygon[(at + 1) % polygon.length]
            this.face(
                [
                    [x, y, 0],
                    [nextX, nextY, 0],
                    [nextX, nextY, depth],
                    [x, y, depth]
                ],
                side
            )
        })
        return this
    }
    /**
     * A flat ring facing +z with a depth, between two radii about the origin, over an arc from one angle to another.
     */
    ring(inner, outer, depth, sides, paint, {from = 0, to = 2 * Math.PI, side = paint, skip = ""} = {}) {
        const at = (radius, step, z) => {
            const angle = from + ((to - from) * step) / sides
            return [Math.cos(angle) * radius, Math.sin(angle) * radius, z]
        }
        const whole = Math.abs(to - from - 2 * Math.PI) < 1e-6
        for (let step = 0; step < sides; step++) {
            const next = step + 1
            this.face([at(inner, step, depth), at(outer, step, depth), at(outer, next, depth), at(inner, next, depth)], paint)
            this.face([at(outer, step, 0), at(outer, next, 0), at(outer, next, depth), at(outer, step, depth)], side)
            this.face([at(inner, next, 0), at(inner, step, 0), at(inner, step, depth), at(inner, next, depth)], side)
            if (!skip.includes("back")) {
                this.face([at(outer, step, 0), at(inner, step, 0), at(inner, next, 0), at(outer, next, 0)], paint)
            }
        }
        if (!whole) {
            this.face([at(inner, 0, 0), at(outer, 0, 0), at(outer, 0, depth), at(inner, 0, depth)], side)
            this.face([at(outer, sides, 0), at(inner, sides, 0), at(inner, sides, depth), at(outer, sides, depth)], side)
        }
        return this
    }
    /** Upright planks side by side facing +z, x0 to x1. `top` may be a height or a function of x. */
    planks(x0, x1, y0, top, z, count, paint, random, {spread = 1} = {}) {
        const [role, shade] = paintOf(paint)
        const heightAt = typeof top === "function" ? top : () => top
        for (let plank = 0; plank < count; plank++) {
            const [left, right] = [x0 + ((x1 - x0) * plank) / count, x0 + ((x1 - x0) * (plank + 1)) / count]
            // Neighbors lean to opposite shades, or two planks would read as one.
            const step = (plank % 2 ? 0.5 : -0.5) * spread + random.around(0, spread / 2)
            this.face(
                [
                    [left, y0, z],
                    [right, y0, z],
                    [right, heightAt(right), z],
                    [left, heightAt(left), z]
                ],
                [role, shade + step]
            )
        }
        return this
    }

    // Joining

    /** Adds another Mesh, or the arrays of one, under the current transform. */
    append(other) {
        const {mirrored, positions, normals, uvs, indices} = this
        const first = positions.length / 3
        const [rows, m, sign] = [this.normalRows(), this.matrix, mirrored ? -1 : 1]
        for (let at = 0; at < other.positions.length; at += 3) {
            const [x, y, z] = [other.positions[at], other.positions[at + 1], other.positions[at + 2]]
            positions.push(
                m[0] * x + m[1] * y + m[2] * z + m[3],
                m[4] * x + m[5] * y + m[6] * z + m[7],
                m[8] * x + m[9] * y + m[10] * z + m[11]
            )
            const normal = [other.normals[at], other.normals[at + 1], other.normals[at + 2]]
            const [i, j, k] = [dot(rows[0], normal) * sign, dot(rows[1], normal) * sign, dot(rows[2], normal) * sign]
            const long = Math.hypot(i, j, k)
            normals.push(i / long, j / long, k / long)
        }
        for (let at = 0; at < other.uvs.length; at++) uvs.push(other.uvs[at])
        for (let at = 0; at < other.indices.length; at += 3) {
            const [a, b, c] = [other.indices[at], other.indices[at + 1], other.indices[at + 2]]
            indices.push(first + a, first + (mirrored ? c : b), first + (mirrored ? b : c))
        }
        return this
    }
    bounds() {
        const [min, max] = [
            [Infinity, Infinity, Infinity],
            [-Infinity, -Infinity, -Infinity]
        ]
        const {positions} = this
        for (let at = 0; at < positions.length; at++) {
            const [axis, value] = [at % 3, positions[at]]
            if (value < min[axis]) min[axis] = value
            if (value > max[axis]) max[axis] = value
        }
        return {min, max}
    }
    toArrays() {
        return {
            positions: new Float32Array(this.positions),
            normals: new Float32Array(this.normals),
            uvs: new Float32Array(this.uvs),
            indices: new Uint32Array(this.indices),
            triangles: this.triangles,
            bounds: this.bounds()
        }
    }
}

/** Arrays one after the other as one set, where they are. */
export function joined(...parts) {
    const lists = {}
    for (const [name, List] of [
        ["positions", Float32Array],
        ["normals", Float32Array],
        ["uvs", Float32Array],
        ["indices", Uint32Array]
    ]) {
        const list = (lists[name] = new List(parts.reduce((sum, part) => sum + part[name].length, 0)))
        let [at, first] = [0, 0]
        for (const part of parts) {
            list.set(part[name], at)
            if (name === "indices" && first) for (let index = at; index < at + part.indices.length; index++) list[index] += first
            at += part[name].length
            first += part.positions.length / 3
        }
    }
    const reach = (end, pick) => [0, 1, 2].map(axis => pick(...parts.map(({bounds}) => bounds[end][axis])))
    return {
        ...lists,
        triangles: parts.reduce((sum, part) => sum + part.triangles, 0),
        bounds: {min: reach("min", Math.min), max: reach("max", Math.max)}
    }
}

/** Draws into a new mesh and returns its arrays. */
export function meshOf(draw) {
    const mesh = new Mesh()
    draw(mesh)
    return mesh.toArrays()
}

/**
 * Joins built pieces into one set of arrays, so a district is one draw call. Each part is {mesh, at: [x, y, z], turn},
 * where mesh is what a builder returned and turn is an angle about y in radians.
 */
export function mergeParts(parts) {
    return meshOf(whole => parts.forEach(({mesh, at = [0, 0, 0], turn = 0}) => whole.at(...at, turn, () => whole.append(mesh))))
}
