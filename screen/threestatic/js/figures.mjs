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
// People as they are drawn: a body of the people kit with its clips, or a plain peg figure where the kit is not there. What moves them
// is walker.mjs; the figure shows a place, a heading and a speed, with its feet where the ground is.
import {THREE, models} from "./kit.mjs"
import {dress, kit} from "./kits.mjs"
import {geometryOf} from "./material.mjs"
import {meshOf} from "./pure/mesh.mjs"

const peg = () =>
    geometryOf(
        meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.24, 1.0, 10, ["clothBlue", 4])
            mesh.cylinder(0, 1.0, 0, 0.3, 0.35, 10, ["clothBlue", 5])
            mesh.cylinder(0, 1.36, 0, 0.17, 0.34, 10, ["skinMid", 4])
        })
    )
let pegGeometry = null

/** How far the foot that stands moves back in one turn of the legs, in metres, for so much of the run in the walk: measured on the kit's
 *  own clips, whose steps fall together. */
const STRIDES = [
    [0, 1.04],
    [0.125, 1.2],
    [0.25, 1.36],
    [0.375, 1.55],
    [0.5, 1.82],
    [0.625, 2.32],
    [0.75, 2.91],
    [0.875, 3.39],
    [1, 4]
]
/** Seconds for one turn of the legs, from a quick walk on. */
const BEAT = 0.78
/** Slower than this they stand more than they walk. */
const STROLL = 0.6

/** How much of each clip a speed takes, and the seconds a turn of the legs then lasts. The feet stay nearly where they are put at a walk;
 *  at a run they slip, as the clip's short steps would else have to come faster than legs move. */
export function gaitOf(speed) {
    const [slow, fast] = [STRIDES[0][1], STRIDES[STRIDES.length - 1][1]]
    if (speed * BEAT <= slow) {
        const walk = Math.min(1, speed / STROLL)
        return {idle: 1 - walk, walk, run: 0, seconds: slow / Math.max(speed, STROLL)}
    }
    if (speed * BEAT >= fast) return {idle: 0, walk: 0, run: 1, seconds: fast / speed}
    const at = STRIDES.findIndex(([, stride]) => stride >= speed * BEAT),
        [[less, short], [more, long]] = [STRIDES[at - 1], STRIDES[at]],
        run = less + ((more - less) * (speed * BEAT - short)) / (long - short)
    return {idle: 0, walk: 1 - run, run, seconds: BEAT}
}

export class Figure {
    constructor(world, {object = null, clips = []} = {}) {
        this.group = new THREE.Group()
        this.phase = 0
        this.idle = 0
        if (object) {
            this.group.add(object)
            this.mixer = new THREE.AnimationMixer(object)
            this.actions = Object.fromEntries(
                clips
                    .filter(({name}) => ["idle", "walk", "run"].includes(name))
                    .map(clip => [clip.name, this.mixer.clipAction(clip)])
            )
            Object.values(this.actions).forEach(action => action.play())
        } else {
            pegGeometry = pegGeometry || peg()
            const mesh = new THREE.Mesh(pegGeometry, world.material)
            mesh.castShadow = mesh.receiveShadow = true
            this.group.add(mesh)
        }
        this.show([0, 0], Math.PI, 0, 0)
    }
    /** Stand at a point with a heading, moving at a speed, so many seconds after the last time; standing takes as much of these as it is lively. */
    show([x, z], heading, speed, seconds, lively = 1) {
        this.group.position.set(x, 0, z)
        this.group.rotation.y = heading
        if (!this.mixer) return
        const gait = gaitOf(speed)
        // the legs begin a walk from the same step each time
        this.phase = speed ? (this.phase + seconds / gait.seconds) % 1 : 0
        this.idle += seconds * lively
        for (const [name, action] of Object.entries(this.actions)) {
            const {duration} = action.getClip()
            action.setEffectiveWeight(gait[name])
            action.time = name === "idle" ? this.idle % duration : this.phase * duration
        }
        this.mixer.update(0)
    }
}

/** Makes figures of the people kit's bodies in turn; says once why when it can only make pegs. */
export async function figureMaker(world) {
    try {
        const [people, {cloneSkinned}] = await Promise.all([kit("people"), models()])
        // the bodies stand beside the one skeleton they share: a figure is a copy of the skeleton and of one body
        const bodies = people.scene.children
            .filter(child => child.isSkinnedMesh && !child.name.endsWith("-far"))
            .map(child => child.name)
        if (!bodies.length) throw new Error("The people kit has no body")
        return (number = 0, name = "") => {
            const wanted = name || bodies[number % bodies.length],
                object = cloneSkinned(people.scene)
            object.children.filter(child => child.isSkinnedMesh && child.name !== wanted).forEach(child => object.remove(child))
            dress(object, world.material)
            object.traverse(part => {
                if (part.isSkinnedMesh) part.frustumCulled = false
            })
            return new Figure(world, {object, clips: people.animations})
        }
    } catch (err) {
        console.warn("The village's people are pegs: " + ((err && err.message) || err))
        return () => new Figure(world)
    }
}
