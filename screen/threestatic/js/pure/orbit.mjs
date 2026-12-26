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
// The camera of a small picture that is turned in place: it frames the points it is given, whatever their size, and turns about
// them. Pure numbers: metres and radians, pixels from the picture's top left; y is up, and a yaw of 0 looks toward -z.
// A camera is {yaw, pitch, target, distance, zoom}, and a frame {width, height}.

/** The angle across the longer side of the picture: a long lens, so a box at the edge looks as it does in the middle. */
const ACROSS = (28 * Math.PI) / 180
export const PITCH = {low: 0.03, high: 1.45}
export const ZOOM = {out: 0.5, in: 12}
/** The part of a side that room for text may take. */
const MOST_INSET = 0.36

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const plus = (a, b, times = 1) => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times]
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

export const clampPitch = pitch => clamp(pitch, PITCH.low, PITCH.high)
export const clampZoom = zoom => clamp(zoom, ZOOM.out, ZOOM.in)

/** The camera's own directions. */
export function axesOf({yaw, pitch}) {
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)]
    return {right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], forward: [-sy * cp, -sp, -cy * cp]}
}

/** The metres a pixel covers, one metre in front of the camera. */
export function pixelOf({width, height}, zoom = 1) {
    return Math.tan(ACROSS / 2) / (Math.max(width, height) / 2) / zoom
}

/** The angle from the picture's bottom to its top, in degrees, as three.js wants it. */
export function fieldOf(frame, zoom = 1) {
    return (2 * Math.atan((pixelOf(frame, zoom) * frame.height) / 2) * 180) / Math.PI
}

export function positionOf(camera) {
    return plus(camera.target, axesOf(camera).forward, -camera.distance)
}

/**
 * The nearest camera of a direction that sees every point, with the pixels of insets ({left, right, top, bottom}) left free
 * at the sides.
 */
export function fit(points, {yaw, pitch}, frame, insets = {}) {
    const {right, up, forward} = axesOf({yaw, pitch})
    const pixel = pixelOf(frame)
    // how far from the axis a point may be at each side, a metre away
    const side = (name, across) => (across / 2 - Math.min(insets[name] || 0, across * MOST_INSET)) * pixel
    const most = {
        right: side("right", frame.width),
        left: side("left", frame.width),
        top: side("top", frame.height),
        bottom: side("bottom", frame.height)
    }
    const reach = {right: -Infinity, left: -Infinity, top: -Infinity, bottom: -Infinity}
    let [near, far] = [Infinity, -Infinity]
    for (const point of points) {
        const [x, y, z] = [dot(point, right), dot(point, up), dot(point, forward)]
        reach.right = Math.max(reach.right, x - most.right * z)
        reach.left = Math.max(reach.left, -x - most.left * z)
        reach.top = Math.max(reach.top, y - most.top * z)
        reach.bottom = Math.max(reach.bottom, -y - most.bottom * z)
        near = Math.min(near, z)
        far = Math.max(far, z)
    }
    // the camera stands where the lines through the outermost points of two sides meet, or behind that
    const z = Math.min(
        -(reach.right + reach.left) / (most.right + most.left),
        -(reach.top + reach.bottom) / (most.top + most.bottom)
    )
    const x = (reach.right + most.right * z - reach.left - most.left * z) / 2
    const y = (reach.top + most.top * z - reach.bottom - most.bottom * z) / 2
    const middle = (near + far) / 2
    return {yaw, pitch, zoom: 1, distance: middle - z, target: plus(plus(plus([0, 0, 0], right, x), up, y), forward, middle)}
}

/** Where points are in the picture: a function of a point that answers {x, y, depth}. */
export function projector(camera, frame) {
    const {right, up, forward} = axesOf(camera)
    const from = positionOf(camera)
    const pixel = pixelOf(frame, camera.zoom)
    return point => {
        const away = plus(point, from, -1)
        const depth = dot(away, forward)
        return {
            x: frame.width / 2 + dot(away, right) / depth / pixel,
            y: frame.height / 2 - dot(away, up) / depth / pixel,
            depth
        }
    }
}

/** The line of sight through a pixel: {from, way}. */
export function rayOf(camera, frame, x, y) {
    const {right, up, forward} = axesOf(camera)
    const pixel = pixelOf(frame, camera.zoom)
    return {
        from: positionOf(camera),
        way: plus(plus(forward, right, (x - frame.width / 2) * pixel), up, (frame.height / 2 - y) * pixel)
    }
}

/** How far along a line of sight it meets a block {min, max}, or Infinity. */
export function meets({from, way}, {min, max}) {
    let [enter, leave] = [0, Infinity]
    for (let axis = 0; axis < 3; axis++) {
        if (Math.abs(way[axis]) < 1e-12) {
            if (from[axis] < min[axis] || from[axis] > max[axis]) return Infinity
            continue
        }
        const [a, b] = [(min[axis] - from[axis]) / way[axis], (max[axis] - from[axis]) / way[axis]]
        enter = Math.max(enter, Math.min(a, b))
        leave = Math.min(leave, Math.max(a, b))
    }
    return enter <= leave ? enter : Infinity
}

/** The yaw that looks the same as `yaw` and is the shortest turn away from `from`. */
export function nearestYaw(yaw, from) {
    return yaw + Math.round((from - yaw) / (2 * Math.PI)) * 2 * Math.PI
}

/** A camera on the way from one to another, part 0 to 1. It starts and ends slowly; sizes change by the same factor a step. */
export function between(from, to, part) {
    const at = part * part * (3 - 2 * part)
    const line = (a, b) => a + (b - a) * at
    const factor = (a, b) => a * Math.pow(b / a, at)
    return {
        yaw: line(from.yaw, to.yaw),
        pitch: line(from.pitch, to.pitch),
        zoom: factor(from.zoom, to.zoom),
        distance: factor(from.distance, to.distance),
        target: from.target.map((value, axis) => line(value, to.target[axis]))
    }
}
