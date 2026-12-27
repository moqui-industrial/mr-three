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
// The others in the place, drawn: the nearest with a body of the people kit, the rest as a crowd (crowd.mjs), and those who are only told to
// be there as one plain shape, all of them where the presence says that they are by now. Then what somebody did that stays a while: an
// arrow on what was pointed at, strokes at a door, the flag at a counter. Who they are is pure/people.mjs's.
import {THREE} from "./kit.mjs"
import {Crowd} from "./crowd.mjs"
import {geometryOf} from "./material.mjs"
import {SIGNS, gaitOf} from "./pure/figures.mjs"

/** By the level of detail: how many of the nearest have a body, and how many of these throw a shadow. */
const NEAR = {high: 5, medium: 4, low: 2},
    SHADED = {high: 2, medium: 1, low: 0}
/** Of more than this in the picture fewer do, or the picture costs more than one may (plan/design-technical.md, 15). */
const MANY = {from: 30, near: 3, shaded: 1}
/** Nobody has a body who is farther from the camera, in metres. */
const REACH = 34
/** Whoever has a body keeps it until another is so much nearer, or two would change it with each step. */
const HOLD = 0.85
/** Slower than this, in metres a second, they stand; and from this on they run. */
const STANDS = 0.12,
    RUNS = 3.6
/** What a person takes of the place for the pointer: half their width, and their height. */
const HALF = 0.42,
    TALL = 1.75
/** Milliseconds between two pictures of the others in a world that is still, and how far ahead is after the last word of where they are. */
const STILL = 900,
    LATEST = 5000

export class PeopleStage {
    /** make: what figureMaker answers. */
    static make(world, make) {
        return new PeopleStage(world, make)
    }
    constructor(world, make) {
        Object.assign(this, {world, make})
        this.group = new THREE.Group()
        this.crowd = new Crowd(world)
        this.group.add(this.crowd.group)
        world.scene.add(this.group)
        // each who is drawn, by their id: where they are and how they walk, and their figure while they have one
        this.stands = new Map()
        this.signs = new Map()
        this.shapes = {}
        this.last = 0
        this.box = new THREE.Box3()
        this.hit = new THREE.Vector3()
    }
    /**
     * Everybody of `people` (pure/people.mjs) where presence.at(id, now) → {x, z, turn, gait} has them, in metres and as a heading in radians; true
     * while somebody moves. lively: how much of the time is given to how they stand. Nobody walks in a world that is still: they are set
     * down where they are by now, once in a while.
     */
    update(presence, now, level, {people, lively = 1} = {}) {
        const {world, stands} = this,
            {still} = world,
            seconds = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0
        if (still && this.last && now - this.last < STILL && !this.isStale) return false
        this.last = now
        this.isStale = false
        const there = presence && people ? [...people.seen].filter(id => people.roster.has(id)) : [],
            behind = presence && people ? [...people.veiled] : [],
            wanted = new Set([...there, ...behind])
        for (const [id, one] of stands)
            if (!wanted.has(id)) {
                this.undress(one)
                stands.delete(id)
            }
        let moving = false
        for (const id of wanted) {
            const place = presence.at(id, still ? now + LATEST : now)
            if (!place) continue
            const one = stands.get(id) || {id, x: place.x, z: place.z, heading: place.turn || 0, speed: 0, phase: 0, figure: null}
            stands.set(id, one)
            one.isVeiled = !people.seen.has(id)
            this.move(one, place, still ? 0 : seconds)
            if (one.speed) moving = true
            const act = people.acts.get(id)
            Object.assign(one, {act: act ? act.what : "", since: act ? (now - act.since) / 1000 : 0})
        }
        this.dress(people, level)
        const far = []
        for (const one of stands.values()) {
            if (!one.figure) {
                if (this.isInView(one)) far.push(one)
                continue
            }
            const {figure, act, since} = one
            if (act !== figure.doing && since < 0.5) figure.does(act, since)
            figure.show([one.x, one.z], one.heading, one.speed, still ? 0 : seconds, lively, one.isSeated)
        }
        this.crowd.show(far)
        const isActing = this.mark(people, now, still)
        return !still && (moving || isActing)
    }
    /** One of them is where they are by now, and walks as fast as they came there. */
    move(one, {x, z, turn, gait}, seconds) {
        // those behind the glass are told of once a second, and drift there
        const part = one.isVeiled && seconds ? Math.min(1, seconds * 2.5) : 1,
            [dx, dz] = [(x - one.x) * part, (z - one.z) * part],
            went = Math.hypot(dx, dz),
            // nobody runs so far between two pictures: they were set down there
            speed = seconds && went < 4 ? went / seconds : 0
        one.x += dx
        one.z += dz
        if (!one.isVeiled) one.heading = turn || 0
        one.speed = seconds ? one.speed + (speed - one.speed) * Math.min(1, seconds * 9) : 0
        if (one.speed < STANDS && speed < STANDS) one.speed = 0
        one.isSeated = gait === 3 && !one.speed
        one.gait = one.speed ? (one.speed > RUNS ? 2 : 1) : one.isSeated ? 3 : 0
        one.phase = one.speed ? (one.phase + seconds / gaitOf(one.speed).seconds) % 1 : 0
    }
    /** The nearest to the camera have a body, painted as they look; the others none. */
    dress(people, level) {
        const {camera} = this.world,
            {x, z} = camera.position,
            all = [...this.stands.values()].filter(({isVeiled}) => !isVeiled)
        for (const one of all) one.far = Math.hypot(one.x - x, camera.position.y, one.z - z) * (one.figure ? HOLD : 1)
        const inView = all.filter(one => this.isInView(one)),
            isMany = inView.length > MANY.from,
            most = Math.min(NEAR[level] ?? NEAR.high, isMany ? MANY.near : Infinity),
            shaded = Math.min(SHADED[level] ?? SHADED.high, isMany ? MANY.shaded : Infinity),
            near = inView
                .filter(({far}) => far < REACH)
                .sort((a, b) => a.far - b.far)
                .slice(0, most)
        for (const one of this.stands.values()) if (one.figure && !near.includes(one)) this.undress(one)
        for (const [at, one] of near.entries()) {
            const {figure} = people.roster.get(one.id),
                key = JSON.stringify(figure)
            // they chose another look while they are here
            if (one.figure && one.worn !== key) this.undress(one)
            if (!one.figure) {
                Object.assign(one, {worn: key, figure: this.make(this.lookOf(one.id, figure), true)})
                this.group.add(one.figure.group)
            }
            const isShaded = at < shaded
            if (one.isShaded !== isShaded) {
                one.isShaded = isShaded
                one.figure.group.traverse(part => part.isMesh && (part.castShadow = isShaded))
            }
        }
        for (const one of all) if (!one.figure) one.look = this.lookOf(one.id, people.roster.get(one.id).figure)
    }
    undress(one) {
        if (!one.figure) return
        this.group.remove(one.figure.group)
        Object.assign(one, {figure: null, worn: "", isShaded: undefined})
    }
    /** How they look, by what they chose, or by the id of their visit. */
    lookOf(id, figure) {
        const key = id + JSON.stringify(figure)
        this.looks = this.looks || new Map()
        if (!this.looks.has(key)) {
            if (this.looks.size > 200) this.looks.clear()
            this.looks.set(key, this.make.lookOf(figure, id))
        }
        return this.looks.get(key)
    }
    /** Whether they may be in the picture: before the camera, within its width and a little more. */
    isInView({x, z}) {
        const {camera} = this.world,
            {elements: m} = camera.matrixWorldInverse,
            deep = -(m[2] * x + m[6] * 0.9 + m[10] * z + m[14]),
            aside = Math.abs(m[0] * x + m[4] * 0.9 + m[8] * z + m[12]),
            up = Math.abs(m[1] * x + m[5] * 0.9 + m[9] * z + m[13]),
            high = Math.tan((camera.fov * Math.PI) / 360) * Math.max(deep, 0)
        // the picture may stand a little to the side, for what lies over the window
        return deep > -1 && up < high * 1.5 + 2 && aside < high * camera.aspect * 1.5 + 2
    }

    // ---- what somebody did that stays a while ----

    mark(people, now, still) {
        const wanted = new Map((people ? people.signs : []).slice(-6).map(sign => [sign.what + sign.from + sign.since, sign]))
        for (const [key, mesh] of this.signs)
            if (!wanted.has(key)) {
                this.group.remove(mesh)
                this.signs.delete(key)
            }
        for (const [key, {what, at, since}] of wanted) {
            if (!this.signs.has(key)) {
                const shape = (this.shapes[what] = this.shapes[what] || geometryOf(SIGNS[what]())),
                    mesh = new THREE.Mesh(shape, this.world.material)
                mesh.position.set(at[0], 0, at[1])
                this.signs.set(key, mesh)
                this.group.add(mesh)
            }
            const mesh = this.signs.get(key),
                {position} = this.world.camera,
                seconds = (now - since) / 1000
            // the strokes and the flag are seen from wherever one looks
            if (what !== "point") mesh.rotation.y = Math.atan2(position.x - at[0], position.z - at[1])
            else mesh.position.y = still ? 0 : Math.abs(Math.sin(seconds * 3)) * 0.18
            if (what === "knock") mesh.scale.setScalar(still ? 1 : 1 + Math.max(0, Math.sin(seconds * 14)) * 0.12)
        }
        return wanted.size > 0
    }

    // ---- the pointer ----

    /** The person a line of sight meets first: {id, distance}, or null. Those behind the glass are nobody to be chosen. */
    pick(ray) {
        let best = null
        for (const {id, x, z, isVeiled} of this.stands.values()) {
            if (isVeiled) continue
            this.box.min.set(x - HALF, 0, z - HALF)
            this.box.max.set(x + HALF, TALL, z + HALF)
            if (!ray.intersectBox(this.box, this.hit)) continue
            const distance = this.hit.distanceTo(ray.origin)
            if (!best || distance < best.distance) best = {id, distance}
        }
        return best
    }
    /** Where somebody stands by now: {x, z, heading, speed, gait}, or null. */
    placeOf(id) {
        return this.stands.get(id) || null
    }
    dispose() {
        this.world.scene?.remove(this.group)
        this.crowd.dispose()
        for (const shape of Object.values(this.shapes)) shape.dispose()
        this.stands.clear()
        this.signs.clear()
    }
}
