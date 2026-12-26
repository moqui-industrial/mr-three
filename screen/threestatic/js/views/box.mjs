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
// The box preset: boxes at true proportion beside a person. It builds what stands in the scene and writes over the drawn picture;
// where things stand and what is written where is reckoned in pure/box-view.mjs. viewer.mjs has the camera and the drawing.
import {THREE} from "../kit.mjs"
import {geometryOf} from "../material.mjs"
import {carton} from "../pure/carton.mjs"
import {
    cornersOf,
    dimensionLines,
    heightMark,
    insetsOf,
    linesOf,
    place,
    pointsOf,
    setNames,
    sideTexts,
    subjectOf
} from "../pure/box-view.mjs"
import {axesOf, meets, projector} from "../pure/orbit.mjs"
import {person} from "./person.mjs"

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
/** The shadows of blocks {min, max}, nine pieces each: whole under the block and fading around it. */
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

let told = false

export class Preset {
    /** paints: {solid, faint}, the two materials of the palette; changed: called when something came later. */
    constructor(view, paints, changed) {
        this.paints = paints
        this.items = view.items.filter(({size}) => size)
        this.reference = view.reference
        this.selected = ""
        this.over = ""
        this.scene = new THREE.Scene()
        this.sky = new THREE.HemisphereLight("#FFFFFF", "#D8CDB8", 2.35)
        this.sun = new THREE.DirectionalLight("#FFF6E4", 1.35)
        this.scene.add(this.sky, this.sun, this.sun.target)
        this.boxes = new Map(
            this.items.map(item => {
                const {arrays, scale} = carton(item.size)
                const mesh = new THREE.Mesh(geometryOf(arrays), paints.solid)
                mesh.scale.setScalar(scale)
                this.scene.add(mesh)
                return [item.id, mesh]
            })
        )
        if (this.reference)
            person().then(
                ({geometry, height}) => {
                    if (this.closed) return
                    this.figure = new THREE.Mesh(geometry, paints.solid)
                    this.figure.scale.setScalar(this.reference.height / height)
                    this.figure.rotation.y = 0.25
                    this.scene.add(this.figure)
                    changed()
                },
                err => {
                    if (!told)
                        console.warn(
                            "m-three-view: boxes are drawn without a person beside them: " + ((err && err.message) || err)
                        )
                    told = true
                    if (this.closed) return
                    this.reference = null
                    changed()
                }
            )
    }

    /** Stand everything for a picture of this size. */
    layout(frame) {
        this.frame = frame
        this.stood = place(this.items, this.reference, frame, insetsOf(frame, {person: this.reference}))
        for (const {id, min, max} of this.stood.blocks)
            this.boxes.get(id).position.set((min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2)
        const {person: at} = this.stood
        if (this.figure && at) this.figure.position.set((at.min[0] + at.max[0]) / 2, 0, (at.min[2] + at.max[2]) / 2)
        this.shade()
    }
    // the shadows, those of what is not chosen as faint as it is
    shade() {
        this.clearFloor()
        const {blocks, person: at} = this.stood
        const chosen = ({id}) => !this.selected || id === this.selected
        const parts = {solid: blocks.filter(chosen), faint: blocks.filter(block => !chosen(block))}
        if (this.figure && at) {
            // under the feet, not under the arms
            const [x, z, half] = [(at.min[0] + at.max[0]) / 2, (at.min[2] + at.max[2]) / 2, at.height * 0.13]
            parts[this.selected ? "faint" : "solid"].push({min: [x - half, 0, z - half], max: [x + half, at.height, z + half]})
        }
        for (const [kind, some] of Object.entries(parts))
            if (some.length) this.floor.push(new THREE.Mesh(shadowGeometry(some), shadowMaterials()[kind]))
        if (this.floor.length) this.scene.add(...this.floor)
    }
    clearFloor() {
        for (const part of this.floor || []) {
            this.scene.remove(part)
            part.geometry.dispose()
        }
        this.floor = []
    }
    get subject() {
        return subjectOf(this.stood, this.selected, this.frame)
    }
    get points() {
        return pointsOf(this.stood)
    }
    /** One box alone in full color, or all of them. */
    select(id) {
        this.selected = this.boxes.has(id) ? id : ""
        const paint = one => (this.selected && this.selected !== one ? this.paints.faint : this.paints.solid)
        this.boxes.forEach((mesh, one) => (mesh.material = paint(one)))
        if (this.figure) this.figure.material = paint(null)
        if (this.stood) this.shade()
        return this.selected
    }
    /** The box a line of sight meets first, or "". */
    hit(ray) {
        let [best, id] = [Infinity, ""]
        for (const block of this.stood.blocks) {
            const far = meets(ray, block)
            if (far < best) [best, id] = [far, block.id]
        }
        return id
    }

    /** The light stands over the viewer's left shoulder, so the sides of a box differ however it is turned. */
    light(camera) {
        const {right, forward} = axesOf({yaw: camera.yaw, pitch: 0})
        this.sun.position.set(...[0, 1, 2].map(axis => -0.75 * right[axis] - 0.75 * forward[axis] + (axis === 1 ? 1.25 : 0)))
    }

    // ---- what is written over the picture ----

    write(ctx, camera, ink) {
        if (this.selected) this.writeSides(ctx, camera, ink)
        else this.writeNames(ctx, camera, ink)
    }
    writeSides(ctx, camera, ink) {
        const block = this.stood.blocks.find(({id}) => id === this.selected)
        const {label, sizeText} = block.item
        ctx.font = ink.strong
        const measure = text => ctx.measureText(text).width
        ink.text(ctx, linesOf(label, measure, this.frame.width - 24, 1)[0], 10, 9)
        ctx.font = ink.font
        if (sizeText) ink.text(ctx, sizeText, 10, 9 + ink.size * 1.45, true)
        ctx.font = ink.strong
        for (const {text, from, to, starts, out} of dimensionLines(block, sideTexts(block.item), camera, this.frame)) {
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
            this.arrows(ctx, from, to, ink)
            const width = ctx.measureText(text).width,
                height = ink.size
            const x = (from.x + to.x) / 2 + out[0] * (6 + width / 2) - width / 2,
                y = (from.y + to.y) / 2 + out[1] * (6 + height / 2) - height / 2
            ink.text(
                ctx,
                text,
                Math.min(this.frame.width - width - 3, Math.max(3, x)),
                Math.min(this.frame.height - height - 3, Math.max(3, y))
            )
        }
    }
    arrows(ctx, from, to, ink) {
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
    writeNames(ctx, camera, ink) {
        const to = projector(camera, this.frame)
        const rectOf = points => {
            const [xs, ys] = [points.map(({x}) => x), points.map(({y}) => y)]
            const [x, y] = [Math.min(...xs), Math.min(...ys)]
            return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y}
        }
        const measure = text => ctx.measureText(text).width
        ctx.font = ink.font
        const lineHeight = Math.round(ink.size * 1.2)
        const nameOf = (id, text, box, widest, only) => {
            const lines = linesOf(text, measure, widest)
            return {id, lines, box, only, width: Math.ceil(Math.max(...lines.map(measure))), height: lines.length * lineHeight}
        }
        const taken = this.stood.blocks.map(block => rectOf(cornersOf(block).map(to)))
        const names = this.stood.blocks.map(({id, item}, at) => nameOf(id, item.label, taken[at], ink.size * 9.3))
        // the box under the pointer is named before the others
        names.sort((a, b) => (b.id === this.over) - (a.id === this.over))
        const {person: at} = this.stood
        if (this.figure && at) {
            const box = rectOf(cornersOf(at).map(to))
            taken.push(box)
            names.unshift(
                nameOf(null, this.reference.label, {...box, x: Math.max(0, box.x)}, Math.max(ink.size * 6.7, box.width), true)
            )
            this.markHeight(ctx, heightMark(at, camera, this.frame), ink)
        }
        for (const {id, x, y, line} of setNames(names, taken, this.frame)) {
            const {lines, width} = names.find(one => one.id === id)
            if (line)
                ink.path(ctx, () => {
                    ctx.moveTo(line[0], line[1])
                    ctx.lineTo(line[0], line[2])
                })
            lines.forEach((text, row) => ink.text(ctx, text, x + (width - measure(text)) / 2, y + row * lineHeight, id === null))
        }
    }
    markHeight(ctx, {x, foot, head}, ink) {
        ink.path(ctx, () => {
            for (const y of [foot, head]) {
                ctx.moveTo(x - 5, y)
                ctx.lineTo(x + 5, y)
            }
            ctx.moveTo(x, foot)
            ctx.lineTo(x, head)
        })
        this.arrows(ctx, {x, y: foot}, {x, y: head}, ink)
    }

    dispose() {
        this.closed = true
        this.boxes.forEach(mesh => mesh.geometry.dispose())
        this.clearFloor()
        this.boxes.clear()
        this.scene.clear()
    }
}
