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
// The box preset's picture: boxes at true proportion beside a person. It builds what stands in the scene and writes over the drawn
// picture; where things stand and what is written where is reckoned in pure/box-view.mjs. viewer.mjs has the camera and the drawing.
//
// A preset's picture is a module js/views/<preset>.mjs that exports a class Preset (js/panels/box.mjs has the rest of a preset):
//   new Preset(view, {solid, faint}, changed)  the checked view, the palette's two materials, and what to call when things stand
//                                              otherwise or came later: they are laid out and framed again, turned as they were
//   set(state)       optional: the state of the panel's begin and set, once it is made and at each change. It is drawn again, and the
//                    camera stays unless it calls changed
//   layout(frame)    stands everything for a picture of {width, height}
//   select(id), selected, over    the chosen thing and the one under the pointer, "" for none
//   points           [x, y, z] in metres between which everything stands. Each is reckoned at each drawing, so give corners of groups
//   subject          what the camera frames now: {points, look: {yaw, pitch}, insets}
//   light(camera)    before each drawing
//   scene            what three.js draws
//   write(context, camera, ink)   what is written over it, on the 2D canvas
//   hit(ray)         the id of the thing a line of sight meets first, or "". Asked at each move of the pointer
//   dispose()        gives back the geometry and materials it made
// common.mjs has what the pictures share: the light, the shadows on the floor, dimension lines and names.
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
    sideTexts,
    subjectOf
} from "../pure/box-view.mjs"
import {meets, projector} from "../pure/orbit.mjs"
import {Light, Shadows, rectOf, writeHeight, writeNames, writeSides} from "./common.mjs"
import {person} from "./person.mjs"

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
        this.lamp = new Light(this.scene)
        this.shadows = new Shadows(this.scene)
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
        const {blocks, person: at} = this.stood
        const chosen = ({id}) => !this.selected || id === this.selected
        const parts = {solid: blocks.filter(chosen), faint: blocks.filter(block => !chosen(block))}
        if (this.figure && at) {
            // under the feet, not under the arms
            const [x, z, half] = [(at.min[0] + at.max[0]) / 2, (at.min[2] + at.max[2]) / 2, at.height * 0.13]
            parts[this.selected ? "faint" : "solid"].push({min: [x - half, 0, z - half], max: [x + half, at.height, z + half]})
        }
        this.shadows.cast(parts)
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

    light(camera) {
        this.lamp.from(camera)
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
        const texts = sideTexts(block.item, size => moqui.l10n?.format(size, "#,##0.###") ?? String(size))
        writeSides(ctx, dimensionLines(block, texts, camera, this.frame), this.frame, ink)
    }
    writeNames(ctx, camera, ink) {
        const to = projector(camera, this.frame)
        const taken = this.stood.blocks.map(block => rectOf(cornersOf(block).map(to)))
        const names = this.stood.blocks.map(({id, item}, at) => ({
            id,
            text: item.label,
            box: taken[at],
            widest: ink.size * 9.3
        }))
        // the box under the pointer is named before the others
        names.sort((a, b) => (b.id === this.over) - (a.id === this.over))
        const {person: at} = this.stood
        if (this.figure && at) {
            const box = rectOf(cornersOf(at).map(to))
            taken.push(box)
            names.unshift({
                id: null,
                text: this.reference.label,
                box: {...box, x: Math.max(0, box.x)},
                widest: Math.max(ink.size * 6.7, box.width),
                only: true,
                quiet: true
            })
            writeHeight(ctx, heightMark(at, camera, this.frame), ink)
        }
        writeNames(ctx, names, taken, this.frame, ink)
    }

    dispose() {
        this.closed = true
        this.boxes.forEach(mesh => mesh.geometry.dispose())
        this.shadows.clear()
        this.boxes.clear()
        this.scene.clear()
    }
}
