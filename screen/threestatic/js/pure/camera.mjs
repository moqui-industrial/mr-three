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
export function cameraOf({target, distance, yaw, pitch}) {
    const far = clampDistance(distance)
    const down = (pitch === undefined ? pitchOf(far) : pitch) * RAD
    const lift = 1.2 + 1.8 * Math.max(0, 1 - (far - NEAR) / 40)
    const flat = Math.cos(down) * far
    return {
        position: [target[0] + Math.sin(yaw) * flat, target[1] + lift + Math.sin(down) * far, target[2] + Math.cos(yaw) * flat],
        look: [target[0], target[1] + lift, target[2]]
    }
}

/** How far along a line of sight, 0 to 1, it enters the first of the boxes, or 1 when nothing is in the way. One the line starts in is not. */
export function clearPart(from, to, boxes, margin = 0.6) {
    let nearest = 1
    for (const {min, max} of boxes) {
        let enter = 0,
            leave = 1
        for (let axis = 0; axis < 3 && enter <= leave; axis++) {
            const low = min[axis] - margin,
                high = max[axis] + margin,
                start = from[axis],
                way = to[axis] - start
            if (Math.abs(way) < 1e-9) {
                if (start < low || start > high) leave = -1
                continue
            }
            const a = (low - start) / way,
                c = (high - start) / way
            enter = Math.max(enter, Math.min(a, c))
            leave = Math.min(leave, Math.max(a, c))
        }
        if (enter <= leave && enter > 0) nearest = Math.min(nearest, enter)
    }
    return nearest
}

/** The distance and pitch from which a view sees its person past the buildings: closer in while that leaves room for the figure, and
 *  otherwise from higher up, over the roof. */
export function clearView(view, boxes) {
    const distance = clampDistance(view.distance),
        pitch = view.pitch === undefined ? pitchOf(distance) : view.pitch
    const part = down => {
        const {position, look} = cameraOf({...view, distance, pitch: down})
        return clearPart(look, position, boxes)
    }
    const room = part(pitch) * distance
    if (room >= Math.min(distance, NEAR + 1)) return {distance: Math.max(NEAR, room), pitch}
    for (let down = pitch + 5; down <= 75; down += 5) if (part(down) === 1) return {distance, pitch: down}
    return {distance: Math.max(NEAR, room), pitch: 75}
}

/** The height above the ground, in metres, that the top edge of the frame reaches at a distance ahead of the person. */
export function seesUpTo(distance, ahead, fieldOfView = FIELD_OF_VIEW) {
    const {position} = cameraOf({target: [0, 0, 0], distance, yaw: 0})
    const top = (fieldOfView / 2 - pitchOf(distance)) * RAD
    return position[1] + Math.tan(top) * (position[2] + ahead)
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
