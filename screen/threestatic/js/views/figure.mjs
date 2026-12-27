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
// The figure preset's picture: a person of the village as they look, standing. js/views/box.mjs says what a preset's picture is.
import {THREE} from "../kit.mjs"
import {figureMaker} from "../figures.mjs"
import {Light, Shadows} from "./common.mjs"

/** The corners of what is framed: someone with a hat, and the ground about them. */
const POINTS = [[-0.55, 0, -0.5], [0.55, 0, 0.5], [-0.55, 1.85, 0.5], [0.55, 1.85, -0.5]] // prettier-ignore
// what makes them, for each material there is: the page has one
const makers = new WeakMap()
const makerFor = material => {
    if (!makers.has(material)) makers.set(material, figureMaker({material}))
    return makers.get(material)
}

export class Preset {
    constructor({look}, {solid}, changed) {
        Object.assign(this, {selected: "", over: "", points: POINTS, scene: new THREE.Scene()})
        this.lamp = new Light(this.scene)
        this.shadows = new Shadows(this.scene)
        this.shadows.cast({solid: [{min: [-0.24, 0, -0.2], max: [0.24, 1.6, 0.2]}]})
        makerFor(solid).then(make => {
            if (this.closed) return
            this.figure = make(make.lookOf(look))
            const {group} = this.figure
            group.rotation.y = 0
            this.scene.add(group)
            changed()
        })
    }
    layout() {}
    get subject() {
        return {points: POINTS, look: {yaw: 0.42, pitch: 0.16}, insets: {}}
    }
    select() {}
    light(camera) {
        this.lamp.from(camera)
    }
    write() {}
    hit() {
        return ""
    }
    dispose() {
        this.closed = true
        if (this.figure) this.figure.dispose()
        this.shadows.clear()
        this.scene.clear()
    }
}
