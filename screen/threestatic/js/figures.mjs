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
// People: a body of the people kit with its clips, or a plain peg figure where the kit is not there. A figure stands, turns and
// walks a line of points; its clip follows its speed, and it is still when nothing asks it to move.
import {THREE, models} from "./kit.mjs"
import {dress, kit, kitIndex} from "./kits.mjs"
import {geometryOf} from "./material.mjs"
import {meshOf} from "./pure/mesh.mjs"
import {along, lengthOf} from "./pure/town.mjs"

export const WALK = 1.4,
    RUN = 5.2
const TURN = 10

const peg = () =>
    geometryOf(
        meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.24, 1.0, 10, ["clothBlue", 4])
            mesh.cylinder(0, 1.0, 0, 0.3, 0.35, 10, ["clothBlue", 5])
            mesh.cylinder(0, 1.36, 0, 0.17, 0.34, 10, ["skinMid", 4])
        })
    )
let pegGeometry = null

// A clip in two halves, the arms and the rest, so what the arms hold goes on while the legs walk. One pair for a clip, whoever plays it.
const ARM = /^(upperarm|lowerarm|wrist|hand|handslot)/
const halves = new WeakMap()
function halved(clip) {
    if (!halves.has(clip)) {
        const half = arms =>
            new THREE.AnimationClip(
                clip.name + (arms ? " arms" : ""),
                clip.duration,
                clip.tracks.filter(track => ARM.test(track.name) === arms)
            )
        halves.set(clip, {body: half(false), arms: half(true)})
    }
    return halves.get(clip)
}

export class Figure {
    constructor(world, {object = null, clips = [], speeds = {}} = {}) {
        this.world = world
        this.speeds = speeds
        this.group = new THREE.Group()
        this.at = [0, 0]
        this.heading = Math.PI
        this.line = null
        this.gone = 0
        this.speed = 0
        this.clip = ""
        this.settling = 0
        if (object) {
            this.group.add(object)
            this.mixer = new THREE.AnimationMixer(object)
            this.actions = new Map(
                clips.map(clip => {
                    const {body, arms} = halved(clip)
                    return [clip.name, {body: this.mixer.clipAction(body), arms: this.mixer.clipAction(arms)}]
                })
            )
        } else {
            pegGeometry = pegGeometry || peg()
            const mesh = new THREE.Mesh(pegGeometry, world.material)
            mesh.castShadow = mesh.receiveShadow = true
            this.group.add(mesh)
        }
        this.play("idle")
        // the first pose is there before the first frame
        if (this.mixer) this.mixer.update(0)
        this.place()
    }
    play(name) {
        if (this.clip === name || !this.actions) {
            this.clip = name
            return
        }
        if (!this.actions.has(name)) return
        this.turnTo("body", name)
        this.clip = name
        if (!this.held) this.turnTo("arms", name)
    }
    turnTo(half, name) {
        const next = this.actions.get(name)[half],
            last = this[half]
        if (next === last) return
        // a step is as long as the ground it covers, so the feet stay where they are put
        next.reset()
            .setEffectiveTimeScale(this.speeds[name] && this.speed ? this.speed / this.speeds[name] : 1)
            .setEffectiveWeight(1)
            .play()
        if (last) last.crossFadeTo(next, 0.25, false)
        this[half] = next
        this.settling = 0.4
    }
    /** Hold a thing before the chest while the body does what it does; null puts it down. */
    carry(object, clip = "hold") {
        if (this.held) this.group.remove(this.held)
        this.held = object
        if (object) this.group.add(object)
        if (this.actions && this.actions.has(clip)) this.turnTo("arms", object ? clip : this.clip)
    }
    place() {
        this.group.position.set(this.at[0], 0, this.at[1])
        this.group.rotation.y = this.heading
    }
    /** Walk a line of points, fast when it is long; round makes it begin again at its end. */
    walk(line, {round = false, speed = 0, start = 0} = {}) {
        this.line = line
        this.length = lengthOf(line)
        this.gone = start
        this.round = round
        this.speed = speed || (this.length > 14 ? RUN : WALK)
        this.play(this.speed > 3 ? "run" : "walk")
        return this.length / this.speed
    }
    stand(at, heading = this.heading) {
        this.at = at.slice()
        this.heading = heading
        this.line = null
        this.play("idle")
        this.place()
    }
    /** True while it still moves: a figure at rest holds its pose and costs no frame. */
    update(seconds) {
        let moving = false
        if (this.line) {
            this.gone += this.speed * seconds
            const over = this.gone >= this.length
            if (over && this.round) this.gone %= this.length
            const {at, heading} = along(this.line, Math.min(this.gone, this.length))
            this.at = at
            const apart = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
            this.heading += apart * Math.min(1, TURN * seconds)
            this.place()
            if (over && !this.round) {
                this.line = null
                this.play("idle")
                if (this.arrived) this.arrived()
            }
            moving = true
        }
        if (this.mixer && (moving || this.settling > 0 || this.lively)) {
            this.mixer.update(seconds)
            this.settling = Math.max(0, this.settling - seconds)
            moving = true
        }
        return moving
    }
}

/** Makes figures of the people kit's bodies in turn; says once why when it can only make pegs. */
export async function figureMaker(world) {
    try {
        const [people, {cloneSkinned}, {kits}] = await Promise.all([kit("people"), models(), kitIndex()])
        const speeds = Object.fromEntries(
            kits.find(({name}) => name === "people").clips.map(({name, speed}) => [name, speed || 0])
        )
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
            return new Figure(world, {object, clips: people.animations, speeds})
        }
    } catch (err) {
        console.warn("The village's people are pegs: " + ((err && err.message) || err))
        return () => new Figure(world)
    }
}
