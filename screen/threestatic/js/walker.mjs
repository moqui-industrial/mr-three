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
// Someone who walks: along a way to a place, or straight where they are steered. It moves a point and a heading on the walk grid; the
// figure it has, if any, is shown there (figures.mjs). It draws nothing itself and knows no town, only the ways of its space.
import {along, nearestFree, slide, turnTo, waysOf} from "./pure/walk.mjs"

/** Metres a second. A way too long to walk is run, and one in between is taken at a trot. */
export const WALK = 2.1,
    RUN = 5.2
const GAIN = 9,
    BRAKE = 8,
    TURN = 11
/** A longer way than FAR is not walked in full: the person is set down so many metres before its end and runs the rest. */
export const FAR = 40
const LAST = 13
/** What one push goes when the world stands still, and how often a held key pushes. */
const HOP = 1.4,
    HOPS = 0.24

export class Walker {
    /** space: {town, grid, entry: {at, heading}}. */
    constructor(space) {
        this.figure = null
        this.at = [0, 0]
        this.heading = Math.PI
        this.speed = 0
        this.line = null
        this.push = null
        this.order = 0
        // still: set down where they go instead of walking there. whole: every way is walked in full
        this.still = false
        this.whole = false
        /** How a place is changed without a walk: the world fades over it. */
        this.cut = change => change()
        this.onArrive = () => {}
        this.enter(space)
    }
    enter(space, at = space.entry.at, heading = space.entry.heading) {
        this.space = space
        this.ways = space.ways || (space.ways = waysOf(space.town, space.grid))
        this.stand(at, heading)
    }
    /** How they go, as others are told: 0 stands, 1 walks, 2 runs. */
    get gait() {
        return this.speed < 0.1 ? 0 : this.speed > (WALK + RUN) / 2 ? 2 : 1
    }
    get moving() {
        return !!(this.line || this.push || this.speed > 0.02 || this.facing !== undefined)
    }
    /** Where they are going, or where they are. */
    get goal() {
        return this.line ? this.line[this.line.length - 1] : this.at
    }
    /** How many metres of the way are left. */
    get left() {
        return this.line ? this.length - this.gone : 0
    }
    /** Set down somewhere by an order of its own, which ends the one before. */
    stand(at, heading) {
        this.order++
        this.put(at, heading)
    }
    put(at, heading = this.heading) {
        this.at = nearestFree(this.space.grid, at, 20) || at.slice()
        this.heading = heading
        this.line = null
        this.facing = undefined
        this.speed = 0
        this.show(0)
    }
    /** Go to a point and face a heading there. instant: be there. Answers how: "walks", "set down" or "there". */
    go(to, {heading, instant = false, far = FAR} = {}) {
        const {grid} = this.space,
            goal = nearestFree(grid, to, 20),
            order = ++this.order
        this.push = null
        if (!goal) return "there"
        const way = instant || this.still ? null : this.ways.find(this.at, goal)
        if (way && way.length < 0.3) {
            this.line = null
            this.facing = heading
            if (heading === undefined) this.onArrive()
            return "there"
        }
        if (way && (this.whole || way.length <= far)) {
            this.follow(way, heading)
            return "walks"
        }
        this.line = null
        this.cut(() => {
            // another order meanwhile
            if (order !== this.order) return
            if (!way) {
                this.put(goal, heading)
                this.onArrive()
                return
            }
            const from = along(way.line, way.length - LAST)
            this.put(from.at, from.heading)
            this.follow(way, heading, way.length - LAST)
            this.speed = RUN
        })
        return "set down"
    }
    follow({line, length}, heading, gone = 0) {
        this.line = line
        this.length = length
        this.gone = gone
        this.after = heading
        this.facing = undefined
        this.pace = Math.min(RUN, Math.max(WALK, (length - gone) / 3))
    }
    /** Straight on by a push [x, z] in the world's directions, 1 long at most; null when it ends. */
    steer(push, run = false) {
        if (push && !this.push) {
            this.order++
            this.line = null
            this.facing = undefined
            this.waited = HOPS
        }
        this.push = push
        this.pace = run ? RUN : WALK
    }
    /** Move by so many seconds; true while there is more to do. lively: how much of them is given to how someone stands and breathes. */
    update(seconds, {lively = 1} = {}) {
        if (this.push && this.still) this.hop(seconds)
        else if (this.push || (!this.line && this.speed > 0.02)) this.walkOn(seconds)
        else if (this.line) this.walkWay(seconds)
        else if (this.facing !== undefined) {
            if (this.turn(this.facing, seconds) < 0.01) {
                this.heading = this.facing
                this.facing = undefined
                this.onArrive()
            }
        }
        this.show(seconds, lively)
        return this.moving
    }
    /** Turns toward a heading, and answers how much is left of it. */
    turn(to, seconds) {
        const apart = turnTo(this.heading, to),
            most = TURN * seconds,
            step = Math.max(-most, Math.min(most, apart * Math.min(1, 14 * seconds)))
        this.heading += step
        return Math.abs(apart - step)
    }
    /** The speed comes and goes; nobody walks sideways, so it waits for the turn. */
    paceTo(speed, apart, seconds) {
        const wanted = speed * Math.max(0, Math.cos(Math.min(Math.PI / 2, apart * 1.1)))
        this.speed += Math.max(-2 * BRAKE * seconds, Math.min(GAIN * seconds, wanted - this.speed))
        return this.speed * seconds
    }
    walkWay(seconds) {
        const {heading} = along(this.line, this.gone + 0.2),
            apart = this.turn(heading, seconds),
            // slower in time to stop where the way ends
            pace = Math.min(this.pace, Math.sqrt(2 * BRAKE * Math.max(0, this.left)) + 0.2)
        this.gone += this.paceTo(pace, apart, seconds)
        this.at = along(this.line, this.gone).at
        if (this.left > 0.02) return
        this.at = this.goal.slice()
        this.line = null
        this.speed = 0
        this.facing = this.after
        if (this.facing === undefined) this.onArrive()
    }
    walkOn(seconds) {
        const [x, z] = this.push || [0, 0],
            length = Math.min(1, Math.hypot(x, z)),
            apart = length ? this.turn(Math.atan2(x, z), seconds) : 0,
            step = this.paceTo(this.pace * length, apart, seconds),
            to = slide(this.space.grid, this.at, [Math.sin(this.heading) * step, Math.cos(this.heading) * step]),
            went = Math.hypot(to[0] - this.at[0], to[1] - this.at[1])
        this.at = to
        // against a wall they stand and do not run on the spot
        if (went < step * 0.95) this.speed = Math.min(this.speed, went / seconds + GAIN * seconds)
        if (!length && this.speed < 0.05) {
            this.speed = 0
            this.onArrive()
        }
    }
    hop(seconds) {
        this.waited += seconds
        this.speed = 0
        if (this.waited < HOPS) return
        this.waited = 0
        const [x, z] = this.push,
            long = Math.hypot(x, z) || 1
        this.heading = Math.atan2(x, z)
        this.at = slide(this.space.grid, this.at, [(x / long) * HOP, (z / long) * HOP])
        this.onArrive()
    }
    show(seconds, lively = 1) {
        if (this.figure) this.figure.show(this.at, this.heading, this.speed, seconds, lively)
    }
}
