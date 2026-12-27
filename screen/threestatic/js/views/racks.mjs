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
// The racks preset's 3D picture (views/box.mjs says what a picture is): standard racks where the addresses put them, what lies in
// each bin by its state, and a person beside them. Where things stand and what a state looks like is reckoned in pure/racks.mjs.
// Thousands of bins are a few instanced meshes, so all of it is at most six draw calls: the shadows, what is built, what lies in
// it, the two signs of open work, and the person.
import {THREE} from "../kit.mjs"
import {cornersOf, heightMark} from "../pure/box-view.mjs"
import {meets, projector} from "../pure/orbit.mjs"
import {BUILT, LOOKS, PAINTS, around, builtOf, contentsOf, hiddenBy, standBy, standRacks} from "../pure/racks.mjs"
import {Light, Shadows, rectOf, writeHeight, writeNames} from "./common.mjs"
import {person} from "./person.mjs"

const colors = Object.fromEntries(Object.entries({...PAINTS, ...BUILT}).map(([name, hex]) => [name, new THREE.Color(hex)]))
// the names on the floor that are tried; the others are read by pointing
const MOST_NAMES = 24
// the pixels a person is tall when their height is written beside them
const SEEN = 26

const matrix = new THREE.Matrix4()
/** Many of one shape in one draw call, each with its place, size and color. */
class Many {
    constructor(scene, geometry, material) {
        Object.assign(this, {scene, geometry, material, mesh: null, room: 0})
    }
    show(blocks) {
        if (blocks.length > this.room || !this.mesh) {
            this.clear()
            this.room = Math.max(8, blocks.length)
            this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.room)
            // it holds nearly all there is to see, and its bounds would be reckoned anew at each change
            this.mesh.frustumCulled = false
            this.scene.add(this.mesh)
        }
        const {mesh} = this
        blocks.forEach(({paint, min, max, turn}, at) => {
            const [across, up, back] = [0, 1, 2].map(axis => max[axis] - min[axis])
            matrix.makeScale(across, up, back)
            if (turn) matrix.premultiply(new THREE.Matrix4().makeRotationZ(turn))
            matrix.setPosition((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2)
            mesh.setMatrixAt(at, matrix)
            mesh.setColorAt(at, colors[paint])
        })
        mesh.count = blocks.length
        mesh.visible = blocks.length > 0
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    clear() {
        if (!this.mesh) return
        this.scene.remove(this.mesh)
        this.mesh.dispose()
        this.mesh = null
        this.room = 0
    }
}

function cone() {
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    const {position} = geometry.attributes
    for (let at = 0; at < position.count; at++) if (position.getY(at) > 0) position.setXYZ(at, 0, 0.5, 0)
    geometry.computeVertexNormals()
    return geometry
}
const signBlock = ({paint, middle, size}) => ({
    paint,
    min: middle.map(value => value - size / 2),
    max: middle.map(value => value + size / 2)
})

let told = false

export class Preset {
    constructor(view, paints, changed) {
        Object.assign(this, {view, paints, selected: "", over: "", show: view.shows[0]})
        this.stood = standRacks(view.racks)
        this.places = new Map(this.stood.bins.map(place => [place.id, place]))
        // a run is met before its bins are asked for, so pointing at one of thousands costs little
        this.runs = this.stood.aisles.map(run => ({run, bins: this.stood.bins.filter(({aisle}) => aisle === run.at)}))
        this.pads = this.stood.bins.filter(({aisle}) => aisle < 0)
        this.scene = new THREE.Scene()
        this.lamp = new Light(this.scene)
        this.shadows = new Shadows(this.scene)
        this.block = new THREE.BoxGeometry(1, 1, 1)
        this.paint = new THREE.MeshLambertMaterial()
        const many = geometry => new Many(this.scene, geometry, this.paint)
        this.built = many(this.block)
        this.boxes = many(this.block)
        this.signs = {picks: many(cone()), counts: many(new THREE.SphereGeometry(0.5, 16, 10))}
        if (view.person)
            person().then(
                ({geometry, height}) => {
                    if (this.closed) return
                    this.figure = new THREE.Mesh(geometry, paints.solid)
                    this.figure.scale.setScalar(view.person.height / height)
                    this.scene.add(this.figure)
                    changed()
                },
                err => {
                    if (!told) console.warn("m-three-view: racks are drawn without a person: " + ((err && err.message) || err))
                    told = true
                }
            )
    }

    /** What the colors show. The camera stays. */
    set({show}) {
        if (show === this.show && this.boxes.mesh) return
        this.show = show
        this.fill()
    }
    get chosen() {
        return this.places.get(this.selected) || null
    }
    // what lies in the bins that are seen
    fill() {
        const hidden = hiddenBy(this.chosen)
        const seen = this.stood.bins.filter(({aisle}) => !hidden(aisle))
        const {boxes, signs} = contentsOf(seen, this.show, this.view.full)
        this.boxes.show(boxes)
        for (const [paint, many] of Object.entries(this.signs))
            many.show(signs.filter(sign => sign.paint === paint).map(signBlock))
    }

    layout(frame) {
        this.frame = frame
        this.arrange()
    }
    arrange() {
        const {chosen, stood} = this
        const hidden = hiddenBy(chosen)
        this.built.show(builtOf(stood, chosen))
        this.fill()
        const solid = stood.aisles.filter(({at}) => !hidden(at)).map(({min, max}) => ({min, max}))
        this.stands = this.figure ? standBy(stood, chosen, this.view.person.height) : null
        if (this.stands) {
            const {min, max, height} = this.stands
            const [x, z, half] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2, height * 0.13]
            this.figure.position.set(x, 0, z)
            // looking at what was chosen
            this.figure.rotation.y = chosen ? 2.4 : 0.35
            solid.push({min: [x - half, 0, z - half], max: [x + half, height, z + half]})
        }
        this.shadows.cast({solid})
    }
    get subject() {
        const {chosen, stood, stands, frame} = this
        const [min, max] = around(stood, chosen)
        const points = cornersOf({min, max})
        if (stands) points.push(...cornersOf(stands))
        const look = !chosen ? LOOKS.all : chosen.aisle < 0 ? LOOKS.floor : LOOKS.near
        const left = chosen ? 30 : Math.min(130, frame.width * 0.16)
        return {points, look, insets: {left, right: 14, top: 26, bottom: 26}}
    }
    get points() {
        return cornersOf(this.stood).concat(this.stands ? cornersOf(this.stands) : [])
    }
    select(id) {
        const next = this.places.has(id) ? id : ""
        const moved = next !== this.selected
        this.selected = next
        if (moved && this.frame) this.arrange()
        return this.selected
    }
    /** The place a line of sight meets first: a bin that is empty stops it too, as the rack around it does. */
    hit(ray) {
        const hidden = hiddenBy(this.chosen)
        let [best, id] = [Infinity, ""]
        const meet = places => {
            for (const place of places) {
                const far = meets(ray, place)
                if (far < best) [best, id] = [far, place.id]
            }
        }
        for (const {run, bins} of this.runs) if (!hidden(run.at) && meets(ray, run) < best) meet(bins)
        if (!hidden(-1)) meet(this.pads)
        return id
    }

    light(camera) {
        this.lamp.from(camera)
    }

    // ---- what is written over the picture ----

    write(ctx, camera, ink) {
        const to = projector(camera, this.frame)
        const {chosen} = this
        const over = this.places.get(this.over)
        if (over && over !== chosen) this.outline(ctx, over, to, ink, 1.6)
        if (chosen) this.outline(ctx, chosen, to, ink, 3)
        ctx.font = ink.font
        const {note} = this.view
        const taken = [{x: 8, y: this.frame.height - ink.size - 8, width: ctx.measureText(note).width, height: ink.size}]
        ink.text(ctx, note, taken[0].x, taken[0].y, true)
        const names = []
        for (const place of [chosen, over])
            if (place && !names.some(({id}) => id === place.id)) names.push(this.nameOf(place, to, ink, 1))
        if (this.stands) {
            const box = rectOf(cornersOf(this.stands).map(to))
            taken.push(box)
            if (box.height >= SEEN) {
                writeHeight(ctx, heightMark(this.stands, camera, this.frame), ink)
                names.push({id: null, text: this.view.person.label, box, widest: ink.size * 7, only: true, quiet: true})
            }
        }
        if (!chosen || chosen.aisle < 0)
            for (const pad of this.pads.slice(0, MOST_NAMES))
                if (!names.some(({id}) => id === pad.id)) names.push({...this.nameOf(pad, to, ink), quiet: true})
        if (!chosen) this.writeAisles(ctx, to, taken, ink)
        writeNames(ctx, names, taken, this.frame, ink)
    }
    nameOf({id, bin, min, max}, to, ink, strong) {
        const text = strong ? id : bin.description || this.view.types[bin.type] || id
        // a place on the floor is named under its near edge, in lines wide enough for one long word
        const box = rectOf(cornersOf(strong ? {min, max} : {min, max: [max[0], min[1], max[2]]}).map(to))
        return {id, text, box, widest: strong ? 400 : Math.max(ink.size * 7, box.width)}
    }
    // the front of a bin, or the edges of a place on the floor, over whatever is before it
    outline(ctx, {aisle, min, max}, to, ink, wide) {
        const corners =
            aisle < 0
                ? [
                      [min[0], min[1], min[2]],
                      [max[0], min[1], min[2]],
                      [max[0], min[1], max[2]],
                      [min[0], min[1], max[2]]
                  ]
                : [
                      [min[0], min[1], max[2]],
                      [max[0], min[1], max[2]],
                      [max[0], max[1], max[2]],
                      [min[0], max[1], max[2]]
                  ]
        ctx.beginPath()
        corners.map(to).forEach(({x, y}, at) => (at ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
        ctx.closePath()
        ctx.lineJoin = "round"
        for (const [color, width] of [
            [ink.behind, wide + 3],
            [ink.color, wide]
        ]) {
            ctx.strokeStyle = color
            ctx.lineWidth = width
            ctx.stroke()
        }
    }
    // an aisle's name at its end that is at the left of the picture, the nearest first, so that one that finds no room is a far one
    writeAisles(ctx, to, taken, ink) {
        ctx.font = ink.font
        const roomy = this.frame.width >= 560
        for (const {name, label, min, max} of [...this.stood.aisles].reverse()) {
            const ends = [min[0], max[0]].map(x => to([x, Math.min(1.2, max[1]), max[2]])).filter(({depth}) => depth > 0)
            if (!ends.length) continue
            const end = ends.sort((a, b) => a.x - b.x)[0]
            const text = roomy ? label : name
            const width = ctx.measureText(text).width
            const box = {x: Math.max(4, end.x - width - 8), y: end.y - ink.size / 2, width, height: ink.size}
            if (box.y < 2 || box.y + ink.size > this.frame.height || end.x > this.frame.width) continue
            const apart = other => box.y + box.height + 1 <= other.y || other.y + other.height + 1 <= box.y
            if (!taken.every(other => apart(other) || box.x + width < other.x || other.x + other.width < box.x)) continue
            taken.push(box)
            ink.text(ctx, text, box.x, box.y)
        }
    }

    dispose() {
        this.closed = true
        for (const many of [this.built, this.boxes, ...Object.values(this.signs)]) many.clear()
        for (const geometry of [this.block, this.signs.picks.geometry, this.signs.counts.geometry]) geometry.dispose()
        this.paint.dispose()
        this.shadows.clear()
        this.scene.clear()
    }
}
