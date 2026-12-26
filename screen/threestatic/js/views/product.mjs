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
// The product preset's picture: a product at its recorded size, with its sides written along it, beside a thing everyone knows. A
// shipping size is drawn as a carton; the product's own as a plain block or drum, since its shape is not recorded.
import {THREE} from "../kit.mjs"
import {geometryOf} from "../material.mjs"
import {standBeside} from "../pure/beside.mjs"
import {cornersOf, dimensionLines, heightMark} from "../pure/box-view.mjs"
import {carton} from "../pure/carton.mjs"
import {THINGS, block, drum} from "../pure/known-things.mjs"
import {projector} from "../pure/orbit.mjs"
import {Light, Shadows, rectOf, writeHeight, writeNames, writeSides} from "./common.mjs"
import {person} from "./person.mjs"

// how each thing is turned, so that what it is known by is seen: a cup's handle, a book's front, a coin's face
const TURNS = {person: 0.35, chair: 0.95, book: 0.1, cup: 0.35, coin: 0.15}
/** The parts of a person's height that the body takes across and back. */
const BODY = [0.58, 0.42]
/** What touches the floor of a thing that does not stand on all it covers, across and back in parts of its height. */
const FEET = {person: [0.26, 0.26], coin: [0.4, 0.12]}

const made = new Map()
// A thing's {geometry, scale, size, turn}, made once for the page; a failure is not kept. scale makes it `height` metres tall.
async function thingOf({id, height}) {
    if (!made.has(id)) {
        const making = async () => {
            if (id !== "person") {
                const {arrays, scale, size} = THINGS[id]()
                return {geometry: geometryOf(arrays), tall: size[1] / scale, size: size.map(side => side / size[1])}
            }
            const {geometry, height: tall} = await person()
            return {geometry, tall, size: [BODY[0], 1, BODY[1]]}
        }
        made.set(
            id,
            making().catch(err => {
                made.delete(id)
                throw err
            })
        )
    }
    const {geometry, tall, size} = await made.get(id)
    return {id, geometry, scale: height / tall, size: size.map(side => side * height), turn: TURNS[id]}
}

export class Preset {
    constructor(view, paints, changed) {
        Object.assign(this, {view, paints, changed, selected: "", over: ""})
        this.scene = new THREE.Scene()
        this.lamp = new Light(this.scene)
        this.shadows = new Shadows(this.scene)
        const {item} = view
        const {arrays, scale} = (item.round ? drum : view.kind === "shipping" ? carton : block)(item.size)
        this.product = new THREE.Mesh(geometryOf(arrays), paints.solid)
        this.product.scale.setScalar(scale)
        this.scene.add(this.product)
    }

    /** The thing beside the product. One that cannot be had is left out, and the product stands alone. */
    set({beside}) {
        if (beside === this.beside) return
        this.beside = beside
        const reference = this.view.references.find(({id}) => id === beside)
        const stands = thing => {
            if (this.closed || beside !== this.beside) return
            if (this.figure) this.scene.remove(this.figure)
            this.figure = null
            this.thing = thing
            if (thing) {
                this.figure = new THREE.Mesh(thing.geometry, this.paints.solid)
                this.figure.scale.setScalar(thing.scale)
                this.figure.rotation.y = thing.turn
                this.scene.add(this.figure)
            }
            this.changed()
        }
        if (!reference) stands(null)
        else
            thingOf(reference).then(
                thing => stands({...thing, label: reference.label}),
                err => {
                    console.warn("m-three-view: the product is drawn alone: " + ((err && err.message) || err))
                    stands(null)
                }
            )
    }

    layout(frame) {
        this.frame = frame
        this.stood = standBeside(this.view.item.size, this.thing, frame)
        const {product, thing} = this.stood
        const under = [product]
        if (thing) {
            const [x, z] = [0, 2].map(axis => (thing.min[axis] + thing.max[axis]) / 2)
            this.figure.position.set(x, 0, z)
            const feet = FEET[this.thing.id]
            const [across, back] = feet ? feet.map(part => (part * thing.height) / 2) : []
            under.push(feet ? {min: [x - across, 0, z - back], max: [x + across, thing.height, z + back]} : thing)
        }
        this.shadows.cast({solid: under})
    }
    get points() {
        const {product, thing} = this.stood
        return [product, thing].filter(Boolean).flatMap(cornersOf)
    }
    get subject() {
        const {look, insets} = this.stood
        return {points: this.points, look, insets}
    }
    // there is one product, and nothing to choose
    select() {}
    hit() {
        return ""
    }
    light(camera) {
        this.lamp.from(camera)
    }

    write(ctx, camera, ink) {
        const {item} = this.view
        const {product, thing} = this.stood
        const {frame} = this
        if (thing) {
            const to = projector(camera, frame)
            const box = rectOf(cornersOf(thing).map(to))
            writeHeight(ctx, heightMark(thing, camera, frame), ink)
            const name = {
                id: "",
                text: this.thing.label,
                box,
                widest: Math.max(ink.size * 7.5, box.width),
                only: true,
                quiet: true
            }
            writeNames(ctx, [name], [], frame, ink)
        }
        writeSides(ctx, dimensionLines({...product, round: item.round}, item.sides, camera, frame), frame, ink)
    }

    dispose() {
        this.closed = true
        this.product.geometry.dispose()
        this.shadows.clear()
        this.scene.clear()
    }
}
