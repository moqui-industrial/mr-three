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
/** The same in a room, whose walls are low and which one looks into from above: about 50 degrees where the whole of it is seen. */
export const INDOORS = [
    [6, 34],
    [14, 48],
    [45, 56]
]
/** And where nothing is low: from lower down in a hall with high walls and in the open, whose view goes on beyond the last row. */
export const LOFTY = [
    [6, 22],
    [14, 29],
    [45, 34]
]
/** The curve for a room as readRoom has it. */
export const curveOf = ({open, high = 0}) => (open || high > 4 ? LOFTY : INDOORS)
export const NEAR = CURVE[0][0]
/** Where a wall is behind it, the camera comes nearer than anybody can zoom. */
export const NEAREST = 4
export const FAR = CURVE[CURVE.length - 1][0]
export const FIELD_OF_VIEW = 50
/** The view of whoever arrives at the gate: up the street, with the clock on its left and the wheel and the coin over the roofs on its right.
 *  A window that is higher than wide has no room for all of these and is turned to the clock. */
export const START = {distance: 12, yaw: -0.1, upright: 0.13}

const RAD = Math.PI / 180

/** A distance the camera may have on a curve, which ends where nobody zooms any farther. */
export function clampDistance(distance, curve = CURVE) {
    return Math.min(curve[curve.length - 1][0], Math.max(curve[0][0], Number.isFinite(distance) ? distance : 24))
}

export function pitchOf(distance, curve = CURVE) {
    const at = clampDistance(distance, curve)
    let index = 1
    while (index < curve.length - 1 && at > curve[index][0]) index++
    const [d0, p0] = curve[index - 1],
        [d1, p1] = curve[index]
    const part = (Math.log(at) - Math.log(d0)) / (Math.log(d1) - Math.log(d0))
    return p0 + (p1 - p0) * part
}

/** Where the camera stands and what it looks at, for a person at target. The point looked at rises above the head when the
 *  camera is close, which leaves the figure in the lower third and the roofs and the ridge above it. */
export function cameraOf({target, distance, yaw, curve}) {
    const far = Math.min(FAR, Math.max(NEAREST, distance)),
        down = pitchOf(far, curve) * RAD
    const lift = Math.min(far / 2, 1.2 + 1.8 * Math.max(0, 1 - (far - NEAR) / 40))
    const flat = Math.cos(down) * far
    return {
        position: [target[0] + Math.sin(yaw) * flat, target[1] + lift + Math.sin(down) * far, target[2] + Math.cos(yaw) * flat],
        look: [target[0], target[1] + lift, target[2]]
    }
}

/** Where the ground ends for a hand that has hold of it, from the camera on, as a part of the view's distance: what is farther, and the sky, is
 *  held as if it were there, or a finger near the horizon would pull the town from under itself. */
const GRASP = 2
/** The ground under a point of the picture, [x, z] in metres from what the view is about. `at`: how far right of the picture's middle and over
 *  it the point is, as parts of how far ahead it is. */
export function groundAt([right, over], {distance, yaw, curve}) {
    const {position, look} = cameraOf({target: [0, 0, 0], distance, yaw, curve}),
        way = look.map((value, axis) => value - position[axis]),
        long = Math.hypot(...way),
        [fx, fy, fz] = way.map(value => value / long),
        flat = Math.hypot(fx, fz),
        dx = fx - (right * fz + over * fx * fy) / flat,
        dy = fy + over * flat,
        dz = fz + (right * fx - over * fz * fy) / flat,
        most = GRASP * distance,
        far = Math.hypot(dx, dz) || 1,
        part = (dy < 0 ? Math.min(most, (far * position[1]) / -dy) : most) / far
    return [position[0] + dx * part, position[2] + dz * part]
}

/** How far a view may be moved from the person, in metres and in parts of its distance: about to where they leave the picture. */
const TETHER = [8, 0.8]
/** A view moved away from `target` by [x, z], as far as it may be: near enough to the person, and to nothing beyond the space's `extent`. */
export function tethered(away, target, distance, extent) {
    const long = Math.hypot(...away),
        most = TETHER[0] + TETHER[1] * distance,
        held = long > most ? away.map(value => (value / long) * most) : away
    if (!extent) return held
    return held.map((value, axis) => {
        const from = target[axis * 2]
        return Math.min(Math.max(extent.max[axis], from), Math.max(Math.min(extent.min[axis], from), from + value)) - from
    })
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

/** Whether the camera is on the side of a block that `beyond` says ({axis, at, way}), where all of it is between the camera and the space. */
const isBeyond = (position, {axis, at, way}, margin) => (position[axis] - at) * way > -margin

/** So far before the person the ground is to be seen, in metres. */
const GROUND = 5
/** What of the blocks hides the ground before the person, up to that far or to the camera. */
export function before(position, [x, y, z], blocks, margin = 0) {
    const [dx, dz] = [position[0] - x, position[2] - z],
        long = Math.hypot(dx, dz) || 1,
        points = [0.5, 1].map(part => {
            const far = Math.min(GROUND, long) * part
            return [x + (dx / long) * far, y + 0.1, z + (dz / long) * far]
        })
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

// ---- a room, which is seen whole ----

/** How high what stands in a room is, for the view that has all of it, how far its middle is from the walls, and how thick these are. */
const HIGH = 1.7,
    INSIDE = 0.6,
    THICK = 0.3

/** The view that has a room, `extent` {min, max, peaks?} on the ground and [x, y, z] of what rises over its walls, in the window whole: {distance, back, isClear}, `back` being how far before
 *  the room's middle, toward the camera, the camera looks. `fov` in degrees, up and down, `aspect` the window's, and `clear` {top, bottom, side}:
 *  the parts of its height and width at its edges that something lies over. Something lies over its upper right `corner` too, [wide, high] in the
 *  same parts: the room is lower where that clears what stands along its walls (`isClear`). The picture is then moved to the left by `aside`, a part of
 *  the width. */
export function fitOf({min, max, peaks = []}, {fov, aspect, yaw = 0, clear = {}, corner = null, aside = 0, curve = INDOORS}) {
    const {top = 0, bottom = 0, side = 0} = clear,
        half = Math.tan((fov * RAD) / 2),
        [least, most] = [2 * bottom - 1, 1 - 2 * top],
        corners = [min[0] - THICK, max[0] + THICK]
            .flatMap(x => [min[1] - THICK, max[1] + THICK].flatMap(z => [0, HIGH].map(y => [x, y, z])))
            .concat(peaks)
    // where points of the room are in the window, from -1 to 1 each way
    const pixelsOf = (points, distance, back) => {
        const target = [(min[0] + max[0]) / 2 + Math.sin(yaw) * back, 0, (min[1] + max[1]) / 2 + Math.cos(yaw) * back],
            {position, look} = cameraOf({target, distance, yaw, curve}),
            way = look.map((value, axis) => value - position[axis]),
            long = Math.hypot(...way),
            [fx, fy, fz] = way.map(value => value / long),
            flat = Math.hypot(fx, fz),
            [rx, rz] = [-fz / flat, fx / flat],
            up = [-rz * fy, flat, rx * fy]
        return points.map(point => {
            const [x, y, z] = point.map((value, axis) => value - position[axis]),
                deep = Math.max(0.1, x * fx + y * fy + z * fz) * half
            return [(x * rx + z * rz) / deep / aspect, (x * up[0] + y * up[1] + z * up[2]) / deep]
        })
    }
    const seen = (distance, back) => {
        const spots = pixelsOf(corners, distance, back)
        return {wide: Math.max(...spots.map(([x]) => Math.abs(x))), low: Math.min(...spots.map(([, y]) => y)), high: Math.max(...spots.map(([, y]) => y))} // prettier-ignore
    }
    const backWhere = isLow => {
        let [low, high] = [-10, 10]
        for (let step = 0; step < 14; step++) {
            const back = (low + high) / 2
            isLow(back) ? (low = back) : (high = back)
        }
        return (low + high) / 2
    }
    // as much is left over it as under it
    const backAt = distance =>
        backWhere(back => {
            const {low, high} = seen(distance, back)
            return most - high > low - least
        })
    let [near, far] = [curve[0][0], curve[curve.length - 1][0]]
    const widest = 1 - 2 * (side + aside)
    for (let step = 0; step < 10; step++) {
        const distance = (near + far) / 2,
            {wide, low, high} = seen(distance, backAt(distance))
        wide <= widest && low >= least && high <= most ? (far = distance) : (near = distance)
    }
    const middle = backAt(far)
    if (!corner) return {distance: far, back: middle, isClear: true}
    const lowest = backWhere(back => seen(far, back).low < least),
        along = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        [low, high] = [min.map(value => value + INSIDE), max.map(value => value - INSIDE)],
        walls = along.flatMap(part => {
            const [x, z] = low.map((value, axis) => value + (high[axis] - value) * part)
            return [[x, HIGH, low[1]], [x, HIGH, high[1]], [low[0], HIGH, z], [high[0], HIGH, z]] // prettier-ignore
        }),
        isClear = back =>
            pixelsOf(walls, far, back).every(([x, y]) => x - 2 * aside < 1 - 2 * corner[0] || y < 1 - 2 * corner[1]),
        found = along.map(part => middle + (Math.min(middle, lowest) - middle) * part).find(isClear),
        back = found ?? middle
    // lower it is nearer, and so a little wider
    let distance = far
    while (seen(distance, back).wide > widest && distance < curve[curve.length - 1][0]) distance *= 1.01
    return {distance, back, isClear: found !== undefined}
}

/** What the camera looks at in a room: the middle of the view `fit` has of all of it, and the person the nearer it comes. */
export function aimOf({min, max}, [x, z], {distance, yaw}, fit) {
    const whole = Math.min(1, Math.max(0, (distance / fit.distance - 0.55) / 0.4)),
        to = (value, axis, way) => value + ((min[axis] + max[axis]) / 2 + way * fit.back - value) * whole
    return [to(x, 0, Math.sin(yaw)), 0, to(z, 1, Math.cos(yaw))]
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
        // how steeply it looks down here, and where the person is when it does not look at them
        this.curve = CURVE
        this.person = null
        // how far a hand moved the view from the one it follows, on the ground, and what it looks at with that; the ground the hand has hold of,
        // {on, at}; and the way back. extent: the edges of the ground it may be moved over
        this.away = [0, 0]
        this.aimed = [0, 0, 0]
        this.held = null
        this.back = null
        this.extent = null
        this.view = {distance: 24, yaw: 0, curve: CURVE}
        this.isCut = true
        // turned and zoomed by a hand on it, which it follows at once, or by a step, which it takes its time for
        this.byHand = false
        this.blocks = []
        this.near = []
        this.faded = []
        this.position = [0, 0, 0]
        this.look = [0, 0, 0]
    }
    /** What it keeps out of: {min, max, id?, isOpen?, beyond?}; what has an id can be faded, and what is open is only seen past. */
    setBlocks(blocks) {
        this.blocks = blocks
        this.nearAt = null
    }
    /** A hand has hold of the ground at a point of the picture (groundAt); null as it lets go. What it took first stays under it. */
    hold(at) {
        if (!at) this.held = null
        else if (this.held) this.held.at = at
        else {
            const [x, z] = groundAt(at, this.view)
            this.held = {on: [this.aimed[0] + x, this.aimed[2] + z], at}
            this.back = null
        }
    }
    /** Back to the one it follows, once no hand holds it. */
    comeBack() {
        if (!this.held && !this.back && this.isAway) this.back = {from: this.away, glide: new Glide(1)}
    }
    /** Nothing of it is moved any more. */
    settle() {
        Object.assign(this, {away: [0, 0], held: null, back: null})
    }
    get isAway() {
        return !!(this.held || this.away[0] || this.away[1])
    }
    /** What it looks at by now: the one it follows, or as far from them as it was moved. Where the camera has to rise over a roof meanwhile, what
     *  is held slips under the hand. */
    slide(seconds, isCut) {
        const {held, back, view, extent} = this,
            {target} = this.now
        if (back) {
            // to two centimetres
            const left = isCut ? 0 : back.glide.step(0, 0.45, seconds, {near: 0.02 / Math.hypot(...back.from)})
            this.away = back.from.map(value => value * left)
            if (!left) this.back = null
        } else if (this.isAway) {
            const under = held && groundAt(held.at, view)
            if (held) this.away = held.on.map((value, axis) => value - under[axis] - target[axis * 2])
            // nearer by the wheel or a button it may be moved less far
            this.away = tethered(this.away, target, view.distance, extent)
        }
        return [target[0] + this.away[0], target[1], target[2] + this.away[1]]
    }
    /** One step nearer to where it should be; true while it is not there. calm: the one it follows stands at a door. */
    step(seconds, {calm = false} = {}) {
        const {goal, now, isCut, byHand, glides} = this,
            wasAway = this.isAway
        this.isCut = false
        const from = this.aimed
        now.target = now.target.map((value, at) => {
            const next = isCut ? goal.target[at] : ease(value, goal.target[at], 0.09, seconds)
            return Math.abs(next - goal.target[at]) < 0.004 ? goal.target[at] : next
        })
        const glide = (name, end, time, more) => (isCut ? glides[name].set(end) : glides[name].step(end, time, seconds, more))
        now.distance = glide("distance", goal.distance, byHand ? 0.1 : 0.3, {near: 0.01})
        now.yaw = glide("yaw", goal.yaw, byHand ? 0.08 : 0.42, {most: byHand ? Infinity : 2.4 / (1 + this.lag), near: 0.0005})
        const {curve, person} = this
        // a room is looked into from above, and nothing there is high enough to come nearer for. A view that was moved away from the person
        // stays as near as it was, or what the hand holds would slip, until it is back
        if (person) this.part = 1
        else if (!wasAway || (isCut && this.back))
            this.part = partOf({...now, curve}, this.around(now.target), {kept: isCut ? 1 : this.part, calm})
        const parted = glide("parted", this.part, 0.5)
        this.view = {distance: partly(now.distance, parted), yaw: now.yaw, curve}
        const aimed = (this.aimed = this.slide(seconds, isCut)),
            near = this.around(aimed)
        const {position, look} = cameraOf({...this.view, target: aimed})
        const climbAt = ([x, y, z]) => Math.max(0, heightOver(x, z, near) - y),
            climb = climbAt(position)
        // it begins to rise before it comes to a wall: where it is going to in the next moment, and on its way round
        const ahead = isCut
            ? climb
            : Math.max(
                  climb,
                  ...[0.25, 0.5, 0.75, 1].map(part => {
                      const target = aimed.map((value, at) => value + ((value - from[at]) / seconds) * part * 0.7),
                          view = {
                              target,
                              curve,
                              distance: partly(now.distance, parted),
                              yaw: now.yaw + (goal.yaw - now.yaw) * part
                          }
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
            !!this.back ||
            // it came back in this step, and how near it stands there is reckoned in the next
            (wasAway && !isCut && !this.isAway) ||
            glides.climb.value !== ahead ||
            parted !== this.part ||
            now.distance !== goal.distance ||
            now.yaw !== goal.yaw ||
            now.target.some((value, at) => value !== goal.target[at])
        )
    }
    /** The blocks the camera can come to from where it is, looked up when it has gone some way. */
    around(target) {
        const {distance} = this.now,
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
    /** What hides the one it follows, or the space itself, by its ids. One that is faded stays so until it is well out of the way. */
    fades(blocks) {
        // whom the view was moved away from by half its distance is hardly in it, and hidden by nothing
        if (!this.person && Math.hypot(...this.away) > this.now.distance / 2) return []
        const target = this.person || this.now.target,
            named = blocks.filter(({id}) => id),
            hiding = (some, margin = 0) => [
                ...between(this.position, target, some, margin),
                ...before(this.position, target, some.filter(({isLow}) => isLow), margin), // prettier-ignore
                ...some.filter(({beyond}) => beyond && isBeyond(this.position, beyond, margin))
            ],
            ids = new Set(hiding(named).map(({id}) => id))
        const held = named.filter(({id}) => !ids.has(id) && this.faded.includes(id))
        for (const {id} of hiding(held, 0.4)) ids.add(id)
        return [...ids].sort()
    }
}
