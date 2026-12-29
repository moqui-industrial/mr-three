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
// be there as one plain shape, all of them where the presence says that they are by now, but for those who stand in one spot: these are drawn
// beside each other. Then what somebody did that stays a while: an arrow on what was pointed at, strokes at a door, the flag at a counter;
// and a ring about the person's own feet and about those of the one whose card is open. Who they are is pure/people.mjs's.
import {THREE} from "./kit.mjs"
import {CALLS, Crowd} from "./crowd.mjs"
import {gaitOf} from "./pure/figures.mjs"
import {apart, bodiesIn} from "./pure/people.mjs"

/** By the level of detail: how many of the nearest have a body at most, and how many of these throw a shadow. */
const NEAR = {high: 5, medium: 4, low: 2},
    SHADED = {high: 2, medium: 1, low: 0}
/** What a picture may take of the street and of a room (plan/design-technical.md, 4): the bodies are as many as the place leaves room for. */
export const LIMITS = {street: {calls: 150, triangles: 300000}, room: {calls: 120, triangles: 150000}}
/** So many triangles stay free, for what comes into the picture with the next step. */
const SPARE = 2000
/** So many milliseconds there has to be room for more bodies before there are more: they would come and go as the view turns. */
const RISES = 800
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
/** Milliseconds between two looks at who stands in whose spot, and how fast they step aside: so much of the way in a second. */
const SPREAD = 200,
    ASIDE = 5
/** The person's own feet have a ring while another is so near, in metres. */
const AMONG = 9
/** Milliseconds between two pictures of the others in a world that is still, and how far ahead is after the last word of where they are. */
const STILL = 900,
    LATEST = 5000

export class PeopleStage {
    /** make: what figureMaker answers; theme: whose hats, bodies and words they have (pure/theme.mjs), or none. */
    static make(world, make, theme = null) {
        return new PeopleStage(world, make, theme)
    }
    constructor(world, make, theme) {
        Object.assign(this, {world, make, theme})
        this.group = new THREE.Group()
        this.crowd = new Crowd(world, theme)
        this.group.add(this.crowd.group)
        world.scene.add(this.group)
        // each who is drawn, by their id: where they are and how they walk, and their figure while they have one
        this.stands = new Map()
        // what somebody left in the place, as it is drawn
        this.signs = []
        this.last = this.spreadAt = 0
        this.allowed = null
        this.box = new THREE.Box3()
        this.hit = new THREE.Vector3()
    }
    /**
     * Everybody of `people` (pure/people.mjs) where presence.at(id, now) → {x, z, turn, gait} has them, in metres and as a heading in radians; true
     * while somebody moves. lively: how much of the time is given to how they stand. Nobody walks in a world that is still: they are set
     * down where they are by now, once in a while. limits: one of LIMITS; person: who looks on, {at, heading, isStanding}; chosen: the id of the
     * one whose card is open; isFree(spot, from): whether somebody can stand there who is told to be at `from`; spotOf(sign): {x, y, z} where
     * what somebody did is seen, for what is not on the ground.
     */
    update(presence, now, level, {people, lively = 1, limits = LIMITS.street, person = null, chosen = "", isFree, spotOf} = {}) {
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
            // at: where they are told to be, and aside: how far beside it they are drawn
            const one = stands.get(id) || {id, at: [place.x, place.z], aside: [0, 0], goal: null, x: place.x, z: place.z, heading: place.turn || 0, pace: 0, speed: 0, phase: 0, figure: null} // prettier-ignore
            if (!stands.has(id)) this.spreadAt = 0
            stands.set(id, one)
            one.isVeiled = !people.seen.has(id)
            this.move(one, place, still ? 0 : seconds)
            if (one.speed) moving = true
            const act = people.acts.get(id)
            Object.assign(one, {act: act ? act.what : "", since: act ? (now - act.since) / 1000 : 0})
        }
        if (still || now - this.spreadAt > SPREAD) {
            this.spreadAt = now
            this.spread(person, isFree, !seconds || still)
        }
        this.dress(people, this.allow(level, limits, now))
        const far = []
        for (const one of stands.values()) {
            if (!one.figure) {
                // far off a word of a mod looks like the gesture it is most like
                const like = one.act && this.theme?.find("emote", one.act)?.like
                if (this.isInView(one)) far.push(like ? {...one, act: like} : one)
                continue
            }
            const {figure, act, since} = one
            if (act !== figure.doing && since < 0.5) figure.does(act, since)
            figure.show([one.x, one.z], one.heading, one.speed, still ? 0 : seconds, lively, one.isSeated)
        }
        this.mark(people, now, still, spotOf)
        this.crowd.show(far, [...this.signs, ...this.rings(person, chosen), ...this.tags(people, person)])
        const bodies = [...stands.values()].filter(({figure}) => figure)
        world.extra = {
            calls: this.crowd.calls + bodies.length + bodies.filter(({isShaded}) => isShaded).length,
            triangles:
                this.crowd.triangles + bodies.reduce((sum, {figure, isShaded}) => sum + figure.triangles * (isShaded ? 2 : 1), 0)
        }
        return !still && (moving || this.signs.length > 0)
    }
    /** One of them is where they are by now, or beside it, and walks as fast as they came there. */
    move(one, {x, z, turn, gait}, seconds) {
        // those behind the glass are told of once a second, and drift there
        const part = one.isVeiled && seconds ? Math.min(1, seconds * 2.5) : 1,
            [dx, dz] = [(x - one.at[0]) * part, (z - one.at[1]) * part],
            far = Math.hypot(dx, dz),
            goal = one.goal || [0, 0],
            step = seconds ? Math.min(1, seconds * ASIDE) : 1,
            was = [one.x, one.z]
        one.at = [one.at[0] + dx, one.at[1] + dz]
        // nobody runs so far between two pictures: they were set down there
        const isSetDown = !seconds || far >= 4
        one.pace = isSetDown ? 0 : far / seconds
        // who walks on is where they are told to be
        if (one.pace > STANDS) one.goal = null
        one.aside = one.aside.map((value, axis) =>
            Math.abs(goal[axis] - value) < 0.01 ? goal[axis] : value + (goal[axis] - value) * step
        )
        one.x = one.at[0] + one.aside[0]
        one.z = one.at[1] + one.aside[1]
        const speed = isSetDown ? 0 : Math.hypot(one.x - was[0], one.z - was[1]) / seconds
        if (!one.isVeiled) one.heading = turn || 0
        one.speed = seconds ? one.speed + (speed - one.speed) * Math.min(1, seconds * 9) : 0
        if (one.speed < STANDS && speed < STANDS) one.speed = 0
        one.isSeated = gait === 3 && !one.speed
        one.gait = one.speed ? (one.speed > RUNS ? 2 : 1) : one.isSeated ? 3 : 0
        one.phase = one.speed ? (one.phase + seconds / gaitOf(one.speed).seconds) % 1 : 0
    }
    /** Those who stand where another stands, or the person, are drawn beside them; the presence keeps where they are. */
    spread(person, isFree, isAtOnce) {
        const standing = [...this.stands.values()].filter(({isVeiled, pace}) => !isVeiled && pace <= STANDS),
            aside = apart(
                standing.map(({id, at, heading}) => ({id, at, heading})),
                {person: person && person.isStanding ? person.at : null, isFree}
            )
        for (const one of standing) {
            const spot = aside[one.id]
            one.goal = spot ? [spot[0] - one.at[0], spot[1] - one.at[1]] : null
            if (!isAtOnce) continue
            one.aside = one.goal || [0, 0]
            one.x = one.at[0] + one.aside[0]
            one.z = one.at[1] + one.aside[1]
        }
    }
    /** How many may have a body by now, {bodies, shadows}: fewer at once where the picture would take too much, and more once there was room a while. */
    allow(level, limits, now) {
        const {world, crowd, allowed: was} = this,
            {spent} = world,
            most = {bodies: NEAR[level] ?? NEAR.high, shadows: SHADED[level] ?? SHADED.high},
            next = spent
                ? bodiesIn({calls: limits.calls - spent.calls - CALLS, triangles: limits.triangles - spent.triangles - crowd.triangles - SPARE}, most) // prettier-ignore
                : most,
            sum = ({bodies, shadows}) => bodies + shadows
        if (!was || sum(next) <= sum(was)) {
            this.risesAt = now
            this.allowed = next
        } else if (world.still || now - this.risesAt > RISES) this.allowed = next
        return this.allowed
    }
    /** The nearest to the camera have a body, painted as they look; the others none. */
    dress(people, {bodies, shadows}) {
        const {camera} = this.world,
            {x, z} = camera.position,
            all = [...this.stands.values()].filter(({isVeiled}) => !isVeiled)
        for (const one of all) one.far = Math.hypot(one.x - x, camera.position.y, one.z - z) * (one.figure ? HOLD : 1)
        const near = all
            .filter(one => one.far < REACH && this.isInView(one))
            .sort((a, b) => a.far - b.far)
            .slice(0, bodies)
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
            const isShaded = at < shadows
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
        one.figure.dispose()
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

    // ---- what somebody did that stays a while, and whose feet are whose ----

    mark(people, now, still, spotOf) {
        const {position} = this.world.camera
        this.signs = (people ? people.signs : []).slice(-6).map(sign => {
            const {what, at, since} = sign,
                spot = {x: at[0], y: 0, z: at[1], ...(spotOf && spotOf(sign))},
                seconds = (now - since) / 1000
            if (what === "point") return {what, ...spot, y: still ? 0 : Math.abs(Math.sin(seconds * 3)) * 0.18}
            // the strokes and the flag are seen from wherever one looks
            return {
                ...{what, ...spot, heading: Math.atan2(position.x - spot.x, position.z - spot.z)},
                scale: what === "knock" && !still ? 1 + Math.max(0, Math.sin(seconds * 14)) * 0.12 : 1
            }
        })
    }
    /** Among others the person's own feet have a ring with the way they look, and the one whose card is open has two. */
    rings(person, chosen) {
        const picked = this.stands.get(chosen),
            isAmong = person && [...this.stands.values()].some(({x, z}) => Math.hypot(x - person.at[0], z - person.at[1]) < AMONG)
        return [
            ...(isAmong ? [{what: "own", x: person.at[0], z: person.at[1], heading: person.heading}] : []),
            ...(picked ? [{what: "chosen", x: picked.x, z: picked.z}] : [])
        ]
    }
    /** Over everybody who is a visitor from outside, the person themselves too, a tag that says so, turned to who looks on. No look takes it away. */
    tags(people, person) {
        if (!people) return []
        const {position} = this.world.camera,
            all = [...this.stands.values()].filter(one => people.roster.get(one.id)?.isOutside && this.isInView(one)),
            own = people.isOutside && person ? [{x: person.at[0], z: person.at[1]}] : []
        return [...all, ...own].map(({x, z}) => ({what: "visitor", x, z, heading: Math.atan2(position.x - x, position.z - z)}))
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
    /** Where somebody is drawn by now, {x, z, heading, speed, gait}, and `at`, where they are told to be; or null. */
    placeOf(id) {
        return this.stands.get(id) || null
    }
    dispose() {
        this.world.scene?.remove(this.group)
        this.crowd.dispose()
        for (const one of this.stands.values()) this.undress(one)
        this.world.extra = {calls: 0, triangles: 0}
        this.stands.clear()
        this.signs = []
    }
}
