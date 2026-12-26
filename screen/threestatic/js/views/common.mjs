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
// What the pictures of the presets have in common: the light, the shadows on the floor, and the lines and names written over what is
// drawn. A preset takes what it needs; none of it moves the camera.
import {THREE} from "../kit.mjs"
import {geometryOf} from "../material.mjs"
import {linesOf, setNames} from "../pure/box-view.mjs"
import {axesOf} from "../pure/orbit.mjs"

/** The light stands over the viewer's left shoulder, so the sides of a thing differ however it is turned. */
export class Light {
    constructor(scene) {
        this.sky = new THREE.HemisphereLight("#FFFFFF", "#D8CDB8", 2.35)
        this.sun = new THREE.DirectionalLight("#FFF6E4", 1.35)
        scene.add(this.sky, this.sun, this.sun.target)
    }
    from(camera) {
        const {right, forward} = axesOf({yaw: camera.yaw, pitch: 0})
        this.sun.position.set(...[0, 1, 2].map(axis => -0.75 * right[axis] - 0.75 * forward[axis] + (axis === 1 ? 1.25 : 0)))
    }
}

const SHADE = 64
let shadows = null
// A soft dark edge for the floor around what stands on it, darkest in the middle and gone at the rim: {solid, faint}.
function shadowMaterials() {
    if (shadows) return shadows
    const bytes = new Uint8Array(SHADE * SHADE * 4)
    const soft = at => {
        const part = Math.min(1, (at + 0.5) / SHADE)
        return part * part * (3 - 2 * part)
    }
    for (let y = 0; y < SHADE; y++)
        for (let x = 0; x < SHADE; x++) bytes[(y * SHADE + x) * 4 + 3] = Math.round(255 * soft(x) * soft(y))
    const map = new THREE.DataTexture(bytes, SHADE, SHADE, THREE.RGBAFormat, THREE.UnsignedByteType)
    map.magFilter = map.minFilter = THREE.LinearFilter
    map.needsUpdate = true
    const of = opacity => new THREE.MeshBasicMaterial({map, transparent: true, opacity, depthWrite: false})
    shadows = {solid: of(0.4), faint: of(0.07)}
    return shadows
}
// the shadows of blocks {min, max}, nine pieces each: whole under the block and fading around it
function shadowGeometry(blocks) {
    const positions = [],
        uvs = [],
        indices = []
    for (const {min, max} of blocks) {
        const sides = [max[0] - min[0], max[2] - min[2], max[1]]
        const soft = Math.min(0.3 * Math.min(sides[0], sides[1]), 0.5 * sides[2])
        const inner = soft * 0.35
        const xs = [min[0] - soft, min[0] + inner, max[0] - inner, max[0] + soft],
            zs = [min[2] - soft, min[2] + inner, max[2] - inner, max[2] + soft]
        const first = positions.length / 3
        zs.forEach((z, row) =>
            xs.forEach((x, column) => {
                positions.push(x, 0, z)
                uvs.push(column % 3 ? 1 : 0, row % 3 ? 1 : 0)
            })
        )
        for (let row = 0; row < 3; row++)
            for (let column = 0; column < 3; column++) {
                const at = first + row * 4 + column
                indices.push(at, at + 4, at + 1, at + 1, at + 4, at + 5)
            }
    }
    return geometryOf({
        positions: new Float32Array(positions),
        normals: new Float32Array(positions.length).map((_, at) => (at % 3 === 1 ? 1 : 0)),
        uvs: new Float32Array(uvs),
        indices: new Uint32Array(indices)
    })
}

/** The shadows of a scene on its floor. */
export class Shadows {
    constructor(scene) {
        this.scene = scene
        this.parts = []
    }
    /** Shadows under the blocks {min, max} of {solid, faint}, in place of those before. */
    cast(kinds) {
        this.clear()
        for (const [kind, blocks] of Object.entries(kinds))
            if (blocks.length) this.parts.push(new THREE.Mesh(shadowGeometry(blocks), shadowMaterials()[kind]))
        if (this.parts.length) this.scene.add(...this.parts)
    }
    clear() {
        for (const part of this.parts) {
            this.scene.remove(part)
            part.geometry.dispose()
        }
        this.parts = []
    }
}

// ---- what is written over the picture ----

/** The rectangle around points of the picture. */
export function rectOf(points) {
    const [xs, ys] = [points.map(({x}) => x), points.map(({y}) => y)]
    const [x, y] = [Math.min(...xs), Math.min(...ys)]
    return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y}
}

function arrows(ctx, from, to, ink) {
    const long = Math.hypot(to.x - from.x, to.y - from.y)
    if (long < 20) return
    const [x, y] = [(to.x - from.x) / long, (to.y - from.y) / long]
    ctx.fillStyle = ink.color
    for (const [tip, way] of [
        [from, 1],
        [to, -1]
    ]) {
        ctx.beginPath()
        ctx.moveTo(tip.x, tip.y)
        ctx.lineTo(tip.x + way * 7 * x - 2.6 * y, tip.y + way * 7 * y + 2.6 * x)
        ctx.lineTo(tip.x + way * 7 * x + 2.6 * y, tip.y + way * 7 * y - 2.6 * x)
        ctx.fill()
    }
}

/** The lines of pure/box-view.mjs's dimensionLines, each with its text. */
export function writeSides(ctx, lines, frame, ink) {
    ctx.font = ink.strong
    for (const {text, from, to, starts, out} of lines) {
        const line = [
            [starts[0], from, 4],
            [starts[1], to, 4]
        ]
        ink.path(ctx, () => {
            for (const [corner, tip, past] of line) {
                const long = Math.hypot(tip.x - corner.x, tip.y - corner.y) || 1,
                    [x, y] = [(tip.x - corner.x) / long, (tip.y - corner.y) / long]
                ctx.moveTo(corner.x + x * 3, corner.y + y * 3)
                ctx.lineTo(tip.x + x * past, tip.y + y * past)
            }
            ctx.moveTo(from.x, from.y)
            ctx.lineTo(to.x, to.y)
        })
        arrows(ctx, from, to, ink)
        const width = ctx.measureText(text).width,
            height = ink.size
        const x = (from.x + to.x) / 2 + out[0] * (6 + width / 2) - width / 2,
            y = (from.y + to.y) / 2 + out[1] * (6 + height / 2) - height / 2
        ink.text(
            ctx,
            text,
            Math.min(frame.width - width - 3, Math.max(3, x)),
            Math.min(frame.height - height - 3, Math.max(3, y))
        )
    }
}

/** How tall something is, a line at its left: pure/box-view.mjs's heightMark. */
export function writeHeight(ctx, {x, foot, head}, ink) {
    ink.path(ctx, () => {
        for (const y of [foot, head]) {
            ctx.moveTo(x - 5, y)
            ctx.lineTo(x + 5, y)
        }
        ctx.moveTo(x, foot)
        ctx.lineTo(x, head)
    })
    arrows(ctx, {x, y: foot}, {x, y: head}, ink)
}

/**
 * Names under or over what they are of, where there is room (pure/box-view.mjs's setNames): names are [{id, text, box, widest,
 * only, quiet}], the most wanted first, box what the name is of and widest the pixels a line may have; taken are the rectangles
 * that stay free.
 */
export function writeNames(ctx, names, taken, frame, ink) {
    ctx.font = ink.font
    const measure = text => ctx.measureText(text).width
    const lineHeight = Math.round(ink.size * 1.2)
    const set = names.map(({text, widest, ...name}) => {
        const lines = linesOf(text, measure, widest)
        return {...name, lines, width: Math.ceil(Math.max(...lines.map(measure))), height: lines.length * lineHeight}
    })
    for (const {id, x, y, line} of setNames(set, taken, frame)) {
        const {lines, width, quiet} = set.find(one => one.id === id)
        if (line)
            ink.path(ctx, () => {
                ctx.moveTo(line[0], line[1])
                ctx.lineTo(line[0], line[2])
            })
        lines.forEach((text, row) => ink.text(ctx, text, x + (width - measure(text)) / 2, y + row * lineHeight, quiet))
    }
}
