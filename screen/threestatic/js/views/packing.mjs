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
// The packing preset's picture (views/box.mjs says what a picture is): the box, open and seen through from where one stands, with
// the pieces that are in at a step. The step's own piece is in full color with lit edges, a dark line around these, and an arrow down
// to it, and those before it are pale. Every piece that is seen has the number of its step. Where things stand is reckoned in pure/packing.mjs.
import {THREE} from "../kit.mjs"
import {geometryOf} from "../material.mjs"
import {cornersOf} from "../pure/box-view.mjs"
import {projector} from "../pure/orbit.mjs"
import {KEEPS, LOOK, PAINT, edgesOf, facesOf, openBox, shownAt, standPieces} from "../pure/packing.mjs"
import {Light, Shadows, rectOf} from "./common.mjs"

const {moqui} = globalThis
const paint = Object.fromEntries(Object.entries(PAINT).map(([name, hex]) => [name, new THREE.Color(hex)]))
const matrix = new THREE.Matrix4()

export class Preset {
    constructor(view, paints) {
        this.selected = this.over = ""
        this.stood = standPieces(view)
        this.step = Infinity
        this.scene = new THREE.Scene()
        this.lamp = new Light(this.scene)
        this.thick = Math.max(...this.stood.box.max) * 0.005
        // the ground is a little under the bottom of the box, which it would darken here and there
        const ground = new THREE.Group()
        ground.position.y = -this.thick
        this.scene.add(ground)
        this.shadows = new Shadows(ground)
        this.shadows.cast({solid: [this.stood.box]})
        this.box = new THREE.Mesh(geometryOf(openBox(this.stood.box)), paints.solid)
        this.scene.add(this.box)
        this.block = new THREE.BoxGeometry(1, 1, 1)
        this.paint = new THREE.MeshLambertMaterial()
        this.pieces = this.many(view.items.length)
        this.edges = this.many((view.items.length + 2) * 12)
        this.show()
    }
    // many blocks in one draw call, each with its place, size and color
    many(room) {
        const mesh = new THREE.InstancedMesh(this.block, this.paint, room)
        mesh.frustumCulled = false
        this.scene.add(mesh)
        return mesh
    }
    fill(mesh, blocks) {
        blocks.forEach(({min, max, color}, at) => {
            matrix.makeScale(...[0, 1, 2].map(axis => max[axis] - min[axis]))
            matrix.setPosition(...[0, 1, 2].map(axis => (min[axis] + max[axis]) / 2))
            mesh.setMatrixAt(at, matrix)
            mesh.setColorAt(at, color)
        })
        mesh.count = blocks.length
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    /** The step that is shown. The camera stays. */
    set({step}) {
        if (step === this.step) return
        this.step = step
        this.show()
    }
    show() {
        const {box, blocks} = this.stood
        this.shown = shownAt(blocks, this.step)
        this.lit = this.step > blocks.length ? null : this.shown[this.shown.length - 1]
        const colored = block => {
            const color = new THREE.Color(block.color)
            return this.lit && block !== this.lit ? paint.faded.clone().lerp(color, KEEPS) : color
        }
        this.fill(
            this.pieces,
            this.shown.map(block => ({...block, color: colored(block)}))
        )
        const edged = (block, color, times) => edgesOf(block, this.thick * times).map(edge => ({...edge, color}))
        // without color the lit edges are as light as cardboard: the dark line beside them shows which piece it is. It keeps off the walls
        const [by, half] = [this.thick * 1.6, this.thick * 0.6]
        const around = ({min, max}) => ({
            min: min.map((value, axis) => Math.max(box.min[axis] + half, value - by)),
            max: max.map((value, axis) => Math.min(box.max[axis] - (axis === 1 ? -by : half), value + by))
        })
        this.fill(this.edges, [
            ...edged(box, paint.edge, 1),
            ...(this.lit ? edged(around(this.lit), paint.edge, 1.2) : []),
            ...this.shown.flatMap(block => (block === this.lit ? edged(block, paint.lit, 2) : edged(block, paint.edge, 0.6)))
        ])
    }

    layout(frame) {
        this.frame = frame
    }
    select() {
        return ""
    }
    // the numbers are on the pieces, and the steps are chosen beside the picture
    hit() {
        return ""
    }
    get points() {
        return cornersOf(this.stood.box)
    }
    get subject() {
        return {points: this.points, look: LOOK, insets: {left: 14, right: 14, top: 30, bottom: 26}}
    }
    light(camera) {
        this.lamp.from(camera)
    }

    write(ctx, camera, ink) {
        const to = projector(camera, this.frame)
        const {box} = this.stood
        const faces = facesOf(this.shown, camera)
        ctx.font = ink.font
        this.shown.forEach((block, at) => {
            if (!faces[at] || block === this.lit) return
            const {width, height} = rectOf(cornersOf(block).map(to))
            // a number on a piece that is smaller than it would name its neighbor
            if (Math.min(width, height) < ink.size * 1.1) return
            this.writeAt(ctx, ink, String(block.step), to(faces[at]), !!this.lit)
        })
        if (this.lit) this.pointAt(ctx, ink, this.lit, faces[this.shown.indexOf(this.lit)], to)
        // the side of the box that is before the packer
        ctx.font = ink.font
        const front = to([box.max[0] / 2, 0, box.max[2] + box.max[2] * 0.02])
        this.writeAt(ctx, ink, moqui.t("Front"), {x: front.x, y: front.y + ink.size * 0.9})
    }
    writeAt(ctx, ink, text, {x, y}, quiet) {
        const {width} = ctx.measureText(text)
        const inside = Math.min(this.frame.width - width - 3, Math.max(3, x - width / 2))
        ink.text(ctx, text, inside, Math.min(this.frame.height - ink.size - 2, Math.max(2, y - ink.size / 2)), quiet)
    }
    // the step's piece: its number, and an arrow from above to the middle of its top
    pointAt(ctx, ink, block, face, to) {
        const top = to([(block.min[0] + block.max[0]) / 2, block.max[1], (block.min[2] + block.max[2]) / 2])
        const long = ink.size * 2.2,
            head = ink.size * 0.45
        const [from, tip] = [Math.max(3, top.y - long - ink.size * 0.5), top.y - ink.size * 0.5]
        const half = Math.max(1, ink.size * 0.1),
            neck = tip - head * 1.5
        ctx.beginPath()
        for (const [x, y] of [[half, from], [half, neck], [head, neck], [0, tip], [-head, neck], [-half, neck], [-half, from]]) ctx.lineTo(top.x + x, y) // prettier-ignore
        ctx.closePath()
        ctx.lineJoin = "round"
        ctx.lineWidth = Math.max(2, ink.size * 0.18)
        ctx.strokeStyle = PAINT.edge
        ctx.stroke()
        ctx.fillStyle = PAINT.lit
        ctx.fill()
        ctx.font = ink.strong
        this.writeAt(ctx, ink, String(block.step), {x: top.x, y: top.y + ink.size * 0.3})
    }

    dispose() {
        this.shadows.clear()
        this.box.geometry.dispose()
        this.pieces.dispose()
        this.edges.dispose()
        this.block.dispose()
        this.paint.dispose()
        this.scene.clear()
    }
}
