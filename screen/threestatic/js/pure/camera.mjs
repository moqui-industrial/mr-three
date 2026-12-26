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
// The camera's curve: how steeply it looks down follows how far it stands, so that close by it sees the skyline and far out it
// sees a map. Pure numbers: metres, degrees and radians as named; y is up, north is -z, and a yaw of 0 looks north.

/** Distance to the person and the pitch below the horizon there, in degrees, read between entries on the distance's logarithm,
 *  as a wheel's notches multiply the distance. */
export const CURVE = [
    [6, 12],
    [12, 15],
    [45, 40],
    [160, 60]
]
export const NEAR = CURVE[0][0]
/** Where a wall is behind it, the camera comes nearer than anybody can zoom. */
export const NEAREST = 4
export const FAR = CURVE[CURVE.length - 1][0]
export const FIELD_OF_VIEW = 50

const RAD = Math.PI / 180

export function clampDistance(distance) {
    return Math.min(FAR, Math.max(NEAR, Number.isFinite(distance) ? distance : 24))
}

export function pitchOf(distance) {
    const at = clampDistance(distance)
    let index = 1
    while (index < CURVE.length - 1 && at > CURVE[index][0]) index++
    const [d0, p0] = CURVE[index - 1],
        [d1, p1] = CURVE[index]
    const part = (Math.log(at) - Math.log(d0)) / (Math.log(d1) - Math.log(d0))
    return p0 + (p1 - p0) * part
}

/** Where the camera stands and what it looks at, for a person at target. The point looked at rises above the head when the
 *  camera is close, which leaves the figure in the lower third and the roofs and the ridge above it. */
export function cameraOf({target, distance, yaw}) {
    const far = Math.min(FAR, Math.max(NEAREST, distance)),
        down = pitchOf(far) * RAD
    const lift = Math.min(far / 2, 1.2 + 1.8 * Math.max(0, 1 - (far - NEAR) / 40))
    const flat = Math.cos(down) * far
    return {
        position: [target[0] + Math.sin(yaw) * flat, target[1] + lift + Math.sin(down) * far, target[2] + Math.cos(yaw) * flat],
        look: [target[0], target[1] + lift, target[2]]
    }
}

/** Whether something stands in the way between two points. A box one of them is in is in the way too, unless it is the person's own. */
export function crosses(from, to, {min, max}, margin = 0) {
    let enter = 0,
        leave = 1
    for (let axis = 0; axis < 3; axis++) {
        const low = min[axis] - margin,
            high = max[axis] + margin,
            way = to[axis] - from[axis]
        if (Math.abs(way) < 1e-9) {
            if (from[axis] < low || from[axis] > high) return false
            continue
        }
        const a = (low - from[axis]) / way,
            b = (high - from[axis]) / way
        enter = Math.max(enter, Math.min(a, b))
        leave = Math.min(leave, Math.max(a, b))
    }
    return enter < leave
}

/** How near the camera comes to a wall or a roof, and over how many metres beside one it rises to the height of its top. */
export const KEEP = 0.8
const RISE = 2.2

/** How high the camera has to be over a point of the ground to be in nothing that stands there: over a roof it is above it, and beside
 *  a wall it comes down with the distance, so on its way across the town it goes up and down and never through. Into what is open it may
 *  go. */
export function heightOver(x, z, blocks) {
    let height = 0
    for (const {min, max, isOpen} of blocks) {
        if (isOpen) continue
        const dx = Math.max(min[0] - x, 0, x - max[0]),
            dz = Math.max(min[2] - z, 0, z - max[2])
        if (dx > KEEP + RISE || dz > KEEP + RISE) continue
        const off = Math.hypot(dx, dz)
        if (off >= KEEP + RISE) continue
        const part = off <= KEEP ? 1 : (KEEP + RISE - off) / RISE
        height = Math.max(height, (max[1] + KEEP) * part * part * (3 - 2 * part))
    }
    return height
}

/** What of the blocks hides the person from the camera: seen from it, before their feet, their shoulders or their head. */
export function between(position, [x, y, z], blocks, margin = 0) {
    const across = [position[2] - z, x - position[0]],
        long = Math.hypot(...across) || 1,
        side = across.map(way => (way / long) * 0.45)
    const points = [
        [x, y + 0.3, z],
        [x + side[0], y + 1.2, z + side[1]],
        [x - side[0], y + 1.2, z - side[1]],
        [x, y + 1.8, z]
    ]
    return blocks.filter(block => points.some(point => crosses(point, position, block, margin)))
}

/** The parts of a view's distance the camera may stand at, the whole of it first. */
export const PARTS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42]
/** So much of a view's distance, as far as the camera goes. */
export const partly = (distance, part) => Math.max(Math.min(distance, NEAREST), distance * part)

/** The part of the view's distance where the camera sees the person best. A house in the way (a block with an id) fades, so by itself it
 *  moves nothing, though before a door (calm) a view past it is better; what cannot fade does, and so does a roof the camera would
 *  have to climb. `kept` is the part it has: it stays until another is better by enough to be worth a move. */
export function partOf(view, blocks, {kept = 1, calm = false} = {}) {
    const costOf = part => {
        const distance = partly(view.distance, part),
            {position} = cameraOf({...view, distance}),
            climb = Math.max(0, heightOver(position[0], position[2], blocks) - position[1]),
            high = [position[0], position[1] + climb, position[2]],
            hides = between(high, view.target, blocks),
            houses = new Set(hides.map(({id}) => id).filter(Boolean)).size
        return (view.distance - distance) * 0.45 + climb * 0.9 + (houses ? houses + (calm ? 5 : 0) : 0) + (hides.some(({id}) => !id) ? 6 : 0) // prettier-ignore
    }
    let best = kept,
        least = costOf(kept) - 1
    for (const part of PARTS) {
        const cost = costOf(part)
        if (cost < least - 1e-6) {
            least = cost
            best = part
        }
    }
    return best
}

/** The next yaw of the 45 degree steps in a direction (1 or -1), from wherever a drag left the view. */
export function stepYaw(yaw, direction) {
    const step = Math.PI / 4
    const at = yaw / step
    return (direction > 0 ? Math.floor(at + 1 + 1e-6) : Math.ceil(at - 1 - 1e-6)) * step
}

/** The nearest 45 degree step to a yaw that looks at a facade from its front, on the side of the present yaw, so the view turns the short way. */
export function facing(turn, yaw) {
    const step = Math.PI / 4,
        wanted = Math.round(turn / step) * step
    return wanted + Math.round((yaw - wanted) / (2 * Math.PI)) * 2 * Math.PI
}

/** Move value toward goal so that the gap halves every halfLife seconds, whatever the frame rate. */
export function ease(value, goal, halfLife, seconds) {
    return goal + (value - goal) * Math.pow(0.5, seconds / halfLife)
}

/** A value on its way to a goal: it sets off gently, comes in gently and is there after about `time` seconds, never faster than `most` a
 *  second. */
export class Glide {
    constructor(value) {
        this.value = value
        this.speed = 0
    }
    set(value) {
        this.value = value
        this.speed = 0
        return value
    }
    step(goal, time, seconds, {most = Infinity, near = 0.002} = {}) {
        const pull = 2 / time,
            x = pull * seconds,
            fall = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
            gap = Math.max(-most * time, Math.min(most * time, this.value - goal)),
            by = (this.speed + pull * gap) * seconds
        const end = this.value - gap
        this.speed = (this.speed - pull * by) * fall
        this.value = end + (gap + by) * fall
        if (Math.abs(this.value - goal) < near && Math.abs(this.speed) < near * 20) this.set(goal)
        return this.value
    }
}

/** The camera that follows someone: where it should be (goal), where it is on its way there, and what it does about the walls. */
export class Rig {
    constructor() {
        this.goal = {target: [0, 0, 0], distance: 24, yaw: 0}
        this.now = {target: [0, 0, 0], distance: 24, yaw: 0}
        // of the distance asked for the part it is to have, and how much higher than its curve it stands
        this.part = 1
        this.glides = {distance: new Glide(24), yaw: new Glide(0), parted: new Glide(1), climb: new Glide(0)}
        this.lag = 0
        this.isCut = true
        // turned and zoomed by a hand on it, which it follows at once, or by a step, which it takes its time for
        this.byHand = false
        this.blocks = []
        this.near = []
        this.faded = []
        this.position = [0, 0, 0]
        this.look = [0, 0, 0]
    }
    /** What it keeps out of: {min, max, id?, isOpen?}; what has an id can be faded, and what is open is only seen past. */
    setBlocks(blocks) {
        this.blocks = blocks
        this.nearAt = null
    }
    /** One step nearer to where it should be; true while it is not there. calm: the one it follows stands at a door. */
    step(seconds, {calm = false} = {}) {
        const {goal, now, isCut, byHand, glides} = this
        this.isCut = false
        const from = now.target
        now.target = from.map((value, at) => {
            const next = isCut ? goal.target[at] : ease(value, goal.target[at], 0.09, seconds)
            return Math.abs(next - goal.target[at]) < 0.004 ? goal.target[at] : next
        })
        const glide = (name, end, time, more) => (isCut ? glides[name].set(end) : glides[name].step(end, time, seconds, more))
        now.distance = glide("distance", goal.distance, byHand ? 0.1 : 0.3, {near: 0.01})
        now.yaw = glide("yaw", goal.yaw, byHand ? 0.08 : 0.42, {most: byHand ? Infinity : 2.4 / (1 + this.lag), near: 0.0005})
        const near = this.around()
        this.part = partOf(now, near, {kept: isCut ? 1 : this.part, calm})
        const parted = glide("parted", this.part, 0.5)
        const {position, look} = cameraOf({...now, distance: partly(now.distance, parted)})
        const climbAt = ([x, y, z]) => Math.max(0, heightOver(x, z, near) - y),
            climb = climbAt(position)
        // it begins to rise before it comes to a wall: where it is going to in the next moment, and on its way round
        const ahead = isCut
            ? climb
            : Math.max(
                  climb,
                  ...[0.25, 0.5, 0.75, 1].map(part => {
                      const target = now.target.map((value, at) => value + ((value - from[at]) / seconds) * part * 0.7),
                          view = {target, distance: partly(now.distance, parted), yaw: now.yaw + (goal.yaw - now.yaw) * part}
                      return climbAt(cameraOf(view).position)
                  })
              )
        glide("climb", ahead, ahead > glides.climb.value ? 0.24 : 0.8, {near: 0.01})
        // a turn waits for a camera that has yet to rise
        this.lag = Math.max(0, ahead - glides.climb.value)
        // and it is never lower than it must be, so a wall is not seen from the inside
        if (glides.climb.value < climb) glides.climb.value = climb
        position[1] += glides.climb.value
        this.position = position
        this.look = look
        this.faded = this.fades(near)
        return (
            glides.climb.value !== ahead ||
            parted !== this.part ||
            now.distance !== goal.distance ||
            now.yaw !== goal.yaw ||
            now.target.some((value, at) => value !== goal.target[at])
        )
    }
    /** The blocks the camera can come to from where it is, looked up when it has gone some way. */
    around() {
        const {target, distance} = this.now,
            last = this.nearAt,
            reach = distance + 12
        if (
            last &&
            Math.hypot(last.x - target[0], last.z - target[2]) < 6 &&
            last.reach > distance + 5 &&
            last.reach < distance + 30
        )
            return this.near
        this.nearAt = {x: target[0], z: target[2], reach}
        this.near = this.blocks.filter(
            ({min, max}) => Math.max(min[0] - target[0], target[0] - max[0], min[2] - target[2], target[2] - max[2]) < reach
        )
        return this.near
    }
    /** What hides the one it follows, by its ids. One that is faded stays so until it is well out of the way. */
    fades(blocks) {
        const {target} = this.now,
            named = blocks.filter(({id}) => id),
            ids = new Set(between(this.position, target, named).map(({id}) => id))
        const held = named.filter(({id}) => !ids.has(id) && this.faded.includes(id))
        for (const {id} of between(this.position, target, held, 0.4)) ids.add(id)
        return [...ids].sort()
    }
}
