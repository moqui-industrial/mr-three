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
// The people of the distance, and what lies on the ground or stands at a counter by them, as one set of arrays that is written anew for each picture:
// whoever they are and however many, they are one call. Each is put together of the parts of CROWD, painted as they look, once in full and
// once plainer for farther off; written() turns the parts as they walk, sit or wave. No three.js here.
import {CROWD, HATS, JOINTS, PLAINER, SHAPES, WORN, cloak, keyOf, poseOf, putPart} from "./figures.mjs"
import {joined, meshOf} from "./mesh.mjs"
import {BASE_SHADE, COLUMNS, ROLES, SHADES, uvAt} from "./palette.mjs"

const MIDDLE = [0, 0, 0],
    NECK = 0.95
/** Of whom not even the look is known, as its file did not come. */
const PLAIN = {coat: {paint: ["clothBlue", 0]}, skin: {paint: ["skinMid", 0]}, hair: {paint: ["hairDark", 0]}, body: {hair: "short"}, hat: {id: "none"}, cloak: {id: "none"}} // prettier-ignore
/** So many looks are kept as they were put together. */
const KEPT = 160
/** The first room there is, in corners: a dozen people. */
const FIRST = 6000

/** A part's arrays with its paper in the color of `paint`: as light or dark beside it as the paper was painted beside its lightest. */
function tinted(arrays, [role, shift = 0]) {
    const paper = ROLES.indexOf("paper"),
        uvs = Float32Array.from(arrays.uvs)
    for (let at = 0; at < uvs.length; at += 2) {
        if (Math.floor(uvs[at] * COLUMNS) !== paper) continue
        const shade = uvs[at + 1] * SHADES - 0.5
        ;[uvs[at], uvs[at + 1]] = uvAt(role, BASE_SHADE + shift + (shade - (SHADES - 1)))
    }
    return {...arrays, uvs}
}

export class Throng {
    /** theme: whose hats and bodies they have (theme.mjs), or none. */
    constructor(theme = null) {
        this.theme = theme
        this.drawn = new Map()
        this.made = new Map()
        this.turns = new Float32Array(16 * 6)
        this.vertices = this.count = 0
        // how often the arrays were made anew for more: what holds them has to take them again
        this.size = 0
        this.grow(FIRST)
    }
    grow(vertices) {
        const {positions, normals, uvs, indices} = this
        this.size++
        this.positions = new Float32Array(vertices * 3)
        this.normals = new Float32Array(vertices * 3)
        this.uvs = new Float32Array(vertices * 2)
        this.indices = new Uint32Array(vertices * 2)
        if (!positions) return
        this.positions.set(positions)
        this.normals.set(normals)
        this.uvs.set(uvs)
        this.indices.set(indices)
    }
    /** The arrays of a part as it is drawn, made once. */
    part(name, draw) {
        if (!this.drawn.has(name)) this.drawn.set(name, draw())
        return this.drawn.get(name)
    }
    /** Someone's parts, those that turn together after each other: {arrays, ends (the last corner of each turn)}. */
    figureOf(look, isPlain) {
        const key = keyOf(look) + (isPlain ? " plain" : "")
        if (this.made.has(key)) return this.made.get(key)
        let made
        try {
            made = this.put(look, isPlain, this.theme)
        } catch (err) {
            if (!this.theme) throw err
            this.theme.report(`the figure ${key}`, err)
            made = this.put(look, isPlain, null)
        }
        if (this.made.size >= KEPT) this.made.clear()
        this.made.set(key, made)
        return made
    }
    /** Someone put together of their parts, with what a theme has for their body and their hat. */
    put(look, isPlain, theme) {
        const own = theme?.find("body", look.body.id)?.parts || {},
            ownHat = theme?.find("hat", look.hat.id),
            // `hats` there is no part, but what is on the heads
            all = {...(isPlain ? PLAINER : CROWD), ...Object.fromEntries(Object.entries(own).filter(([name]) => name !== "hats").map(([name, draw]) => [name, () => meshOf(draw)]))}, // prettier-ignore
            level = (isPlain ? "plain " : "") + (Object.keys(own).length ? look.body.id + " " : ""),
            {coat, skin} = look,
            part = (name, paint) => tinted(this.part(level + name, all[name]), paint),
            worn = Object.entries(WORN[look.body.hair]).map(([name, of]) => part(name, look[of].paint)),
            arm = [part("arm", coat.paint), ...(all.hand ? [part("hand", skin.paint)] : [])],
            leg = [this.part(level + "leg", all.leg)],
            hat = ownHat ? mesh => ownHat(mesh, true) : isPlain ? all.hats[look.hat.id] : HATS[look.hat.id],
            turns = [
                [part("body", coat.paint), ...(look.cloak.paint ? [meshOf(mesh => cloak(mesh, look.cloak.paint, isPlain))] : [])],
                arm,
                arm,
                leg,
                leg,
                [part("head", skin.paint), ...worn, ...(hat ? [this.part(level + look.hat.id, () => meshOf(hat))] : [])] // prettier-ignore
            ]
        let end = 0
        const ends = turns.map(parts => (end += parts.reduce((sum, {positions}) => sum + positions.length / 3, 0)))
        return {arrays: joined(...turns.flat()), ends}
    }
    /** Nobody yet. */
    begin() {
        this.vertices = this.count = 0
    }
    /** Someone, {x, z, heading, gait, phase, look, act, since}; isPlain: far off. */
    person(one, isPlain = false) {
        const {x, z, heading} = one,
            {rise, back, lean, nod, arms, legs} = poseOf(one),
            upper = {x, z, heading, rise, back, lean},
            lower = {x, z, heading, rise, back},
            {turns} = this,
            [sx, sy, sz] = JOINTS.shoulder,
            [hx, hy, hz] = JOINTS.hip
        putPart(turns, 0, upper, MIDDLE)
        for (const [at, side] of [1, -1].entries()) {
            putPart(turns, 16 + at * 16, upper, [side * sx, sy, sz], -arms[at].swing, side * arms[at].out)
            putPart(turns, 48 + at * 16, lower, [side * hx, hy, hz], -legs[at].swing, side * legs[at].out)
        }
        // the head's own arrays have the ground at 0, and it nods about the neck
        putPart(turns, 80, upper, [0, NECK * (1 - Math.cos(nod)), -NECK * Math.sin(nod)], nod)
        this.write(this.figureOf(one.look || PLAIN, isPlain), 1)
    }
    /** One of SHAPES, as it stands: {x, y, z, heading, scale}. */
    shape(name, {x, y = 0, z, heading = 0, scale = 1}) {
        const arrays = this.part("shape " + name, SHAPES[name])
        putPart(this.turns, 0, {x, z, heading, rise: y}, MIDDLE)
        this.write({arrays, ends: [arrays.positions.length / 3]}, scale)
    }
    write({arrays, ends}, scale) {
        const {vertices: first, count, turns: m} = this,
            {positions, normals, uvs, indices} = arrays,
            many = positions.length / 3
        while ((first + many) * 3 > this.positions.length || count + indices.length > this.indices.length) this.grow((this.positions.length / 3) * 2) // prettier-ignore
        const {positions: outs, normals: ways} = this
        let vertex = 0
        for (let turn = 0; turn < ends.length; turn++) {
            const at = turn * 16,
                [a, b, c] = [m[at], m[at + 1], m[at + 2]],
                [d, e, f] = [m[at + 4], m[at + 5], m[at + 6]],
                [g, h, i] = [m[at + 8], m[at + 9], m[at + 10]],
                [x, y, z] = [m[at + 12], m[at + 13], m[at + 14]]
            for (; vertex < ends[turn]; vertex++) {
                const from = vertex * 3,
                    to = (first + vertex) * 3,
                    [px, py, pz] = [positions[from] * scale, positions[from + 1] * scale, positions[from + 2] * scale],
                    [nx, ny, nz] = [normals[from], normals[from + 1], normals[from + 2]]
                outs[to] = a * px + d * py + g * pz + x
                outs[to + 1] = b * px + e * py + h * pz + y
                outs[to + 2] = c * px + f * py + i * pz + z
                ways[to] = a * nx + d * ny + g * nz
                ways[to + 1] = b * nx + e * ny + h * nz
                ways[to + 2] = c * nx + f * ny + i * nz
            }
        }
        this.uvs.set(uvs, first * 2)
        for (let at = 0; at < indices.length; at++) this.indices[count + at] = first + indices[at]
        this.vertices += many
        this.count += indices.length
    }
}
