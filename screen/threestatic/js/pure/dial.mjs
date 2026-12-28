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
// The glass dial of a great clock, as one has it who stands in the room behind it: its numerals the wrong way round, the evening behind
// the glass, and the light that falls through it on the floor with the shadows of the numerals and the hands in it. All of it is one flat
// drawing in the dial's own plane, `radius` about its middle, x to the right as one sees it from the street, y up; dialOnWall and
// dialOnFloor turn it round and put it where it belongs.
import {meshOf} from "./mesh.mjs"
import {rgbOf} from "./palette.mjs"
import {linear} from "./sky.mjs"

/** The rings of the glass, in parts of the radius: the middle, the one between, and that of the numerals. */
const RINGS = [
    [0.09, 0.34],
    [0.37, 0.585],
    [0.615, 0.955]
]
/** Between two panes there is so much of the radius. */
const LEAD = 0.017
/** The numerals stand in the last ring, so high and with strokes so wide. */
const NUMERAL = {at: 0.785, high: 0.215, wide: 0.036, thin: 0.02}
const HOURS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
const FULL = 2 * Math.PI
/** A point at a part of the way round, clockwise from the top. */
const round = (angle, radius) => [Math.sin(angle) * radius, Math.cos(angle) * radius]

/** The glass between the bars, each pane four corners that lie counter-clockwise: [[x, y], ...]. */
export function panesOf(radius) {
    const panes = []
    for (const [at, [inner, outer]] of RINGS.entries()) {
        const parts = at ? 12 : 6,
            // an arc is as many flat pieces as it takes to look round
            steps = at === 2 ? 3 : at ? 2 : 4
        for (let part = 0; part < parts; part++) {
            const [from, to] = [part - 0.5, part + 0.5].map(value => (value / parts) * FULL),
                lead = ring => LEAD / ring / 2
            for (let step = 0; step < steps; step++) {
                const angle = (ring, end) => from + lead(ring) + ((to - from - 2 * lead(ring)) * (step + end)) / steps
                panes.push([
                    round(angle(inner, 0), inner * radius),
                    round(angle(inner, 1), inner * radius),
                    round(angle(outer, 1), outer * radius),
                    round(angle(outer, 0), outer * radius)
                ])
            }
        }
    }
    return panes
}

/** The strokes of a letter from its left edge, in parts of its height: [[x, y], [x, y], how wide], and how far it reaches. */
const LETTERS = {
    I: [0.3, [[0.15, 0, 0.15, 1, "wide"]]],
    V: [0.66, [[0.1, 1, 0.33, 0, "wide"], [0.56, 1, 0.33, 0, "thin"]]],
    X: [0.68, [[0.1, 1, 0.58, 0, "wide"], [0.58, 1, 0.1, 0, "thin"]]]
} // prettier-ignore
/** What is dark before the glass: the numerals with their feet to the middle, as four corners each. */
export function inksOf(radius) {
    const {at, high, wide, thin} = NUMERAL,
        inks = []
    HOURS.forEach((numeral, hour) => {
        const angle = (hour / 12) * FULL,
            long = [...numeral].reduce((sum, letter) => sum + LETTERS[letter][0], 0),
            [sin, cos] = [Math.sin(angle), Math.cos(angle)],
            // from the numeral's own upright frame into the dial's
            place = ([x, y]) => [
                (x * high * cos + (at + (y - 0.5) * high) * sin) * radius,
                (-x * high * sin + (at + (y - 0.5) * high) * cos) * radius
            ],
            bar = (x0, y0, x1, y1, half) => {
                const way = Math.hypot(x1 - x0, y1 - y0) || 1,
                    [nx, ny] = [(-(y1 - y0) / way) * half, ((x1 - x0) / way) * half]
                inks.push(turned([[x0 + nx, y0 + ny], [x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny]].map(place))) // prettier-ignore
            }
        let left = -long / 2
        for (const letter of numeral) {
            const [reach, strokes] = LETTERS[letter]
            for (const [x0, y0, x1, y1, weight] of strokes)
                bar(left + x0, y0, left + x1, y1, (weight === "wide" ? wide : thin) / high / 2)
            left += reach
        }
        // one line along the heads of the letters and one along their feet
        for (const y of [0, 1]) bar(-long / 2, y, long / 2, y, thin / high / 2)
    })
    return inks
}
/** The four corners counter-clockwise, whichever way they came. */
function turned(corners) {
    const area = corners.reduce((sum, [x, y], at) => {
        const [nextX, nextY] = corners[(at + 1) % corners.length]
        return sum + x * nextY - nextX * y
    }, 0)
    return area < 0 ? corners.reverse() : corners
}
/** The two hands at a minute of the day, each a pointed blade with a counterweight. */
export function handsOf(radius, minutes) {
    return [
        [(minutes / 720) * FULL, 0.5, 0.05],
        [(minutes / 60) * FULL, 0.8, 0.034]
    ].map(([angle, long, half]) => {
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
        return [
            [0, long],
            [-half, long * 0.62],
            [-half * 0.55, -0.17],
            [half * 0.55, -0.17],
            [half, long * 0.62]
        ].map(([x, y]) => [(x * cos + y * sin) * radius, (-x * sin + y * cos) * radius])
    })
}

/** The dial on the wall it is hung at, in the frame of a wall (room-shell.mjs) about its middle: the stone about it, which rises over the wall,
 *  and its iron. The glass is glassOnWall. */
export function dialOnWall(mesh, radius) {
    const stones = 30,
        [inner, outer] = [radius * 1.03, radius * 1.2]
    for (let at = 0; at < stones; at++) {
        const [from, to] = [at, at + 1].map(part => (part / stones) * FULL),
            isKey = at % 5 === 0,
            far = isKey ? outer + radius * 0.04 : outer
        mesh.ring(inner, far, isKey ? 0.42 : 0.34, 2, ["stone", isKey ? 4.6 : 3 + (at % 3) * 0.5], {
            from: from + 0.012,
            to: to - 0.012,
            side: ["stone", 2.4]
        })
    }
    // the reveal behind the stones, so that no light comes between them
    mesh.ring(radius * 1.01, outer - 0.05, 0.3, 36, ["stone", 2], {skip: "back"})
    mesh.ring(radius * 0.955, radius * 1.035, 0.24, 48, ["iron", 4.4], {skip: "back", side: ["iron", 3]})
    for (const [from, to] of [[0, RINGS[0][0]], [RINGS[0][1], RINGS[1][0]], [RINGS[1][1], RINGS[2][0]]]) mesh.ring(from * radius, to * radius, 0.16, 36, ["iron", 3.4], {skip: "back"}) // prettier-ignore
    for (let part = 0; part < 12; part++) {
        const angle = ((part + 0.5) / 12) * FULL,
            [a, b] = [0.35, 0.96].map(reach => round(angle, reach * radius))
        mesh.beam([...a, 0.1], [...b, 0.1], radius * LEAD, 0.1, ["iron", 3.4], {up: [0, 0, 1], skip: "back top bottom"})
        if (part % 2) continue
        const [c, d] = [RINGS[0][0], RINGS[0][1]].map(reach => round(((part / 2 + 0.5) / 6) * FULL, reach * radius))
        mesh.beam([...c, 0.1], [...d, 0.1], radius * LEAD, 0.1, ["iron", 3.4], {up: [0, 0, 1], skip: "back top bottom"})
    }
    // it is seen from behind: what is written there runs the other way
    mesh.group(() => {
        mesh.scale(-1, 1, 1)
        for (const corners of inksOf(radius)) flatShape(mesh, corners, 0.17, ["ink", 1])
        mesh.ring(0, radius * 0.07, 0.3, 16, ["brass", 4.6], {skip: "back"})
    })
}
const flatShape = (mesh, corners, z, paint) => mesh.face(corners.map(([x, y]) => [x, y, z]), paint) // prettier-ignore
/** The hands on the wall, likewise. */
export const handsOnWall = (radius, minutes) =>
    meshOf(mesh => {
        mesh.scale(-1, 1, 1)
        for (const [at, corners] of handsOf(radius, minutes).entries())
            mesh.group(() => mesh.translate(0, 0, 0.2 + at * 0.05).extrude(corners, 0.035, ["ink", 1.4], {skip: "back"}))
    })

// ---- what is not lit: the glass, and the light on the floor ----

function shapes(build) {
    const [positions, colors, indices] = [[], [], []]
    build((corners, paintAt) => {
        const first = positions.length / 3
        for (const corner of corners) {
            const {at, rgb, solid = 1} = paintAt(corner)
            positions.push(...at)
            colors.push(...rgb.map(linear), solid)
        }
        for (let at = 1; at + 1 < corners.length; at++) indices.push(first, first + at, first + at + 1)
    })
    return {
        positions: new Float32Array(positions),
        colors: new Float32Array(colors),
        indices: new Uint32Array(indices),
        triangles: indices.length / 3
    }
}
/** The evening behind the glass, from the last of the sun over the roofs to the dark above. */
const EVENING = {
    day: ["#FFB56B", "#FFD9A0", "#F3B7A6", "#B9A5C9", "#8FA3CC"],
    dark: ["#E08A5A", "#C9798A", "#8A6BA6", "#50589A", "#2C3A70"]
}
const between = (stops, part) => {
    const at = Math.min(stops.length - 1.001, Math.max(0, part * (stops.length - 1))),
        [low, high] = [rgbOf(stops[Math.floor(at)]), rgbOf(stops[Math.floor(at) + 1])]
    return low.map((value, channel) => value + (high[channel] - value) * (at % 1))
}
/** The panes on the wall, bright from behind. */
export const glassOnWall = (radius, dark = false) =>
    shapes(add => {
        const stops = EVENING[dark ? "dark" : "day"]
        // clockwise as they are turned round, so that they are seen from inside
        for (const corners of panesOf(radius))
            add([...corners].reverse(), ([x, y]) => ({at: [-x, y, 0.06], rgb: between(stops, (y / radius + 1) / 2)}))
    })

/** How the dial lies on the floor: `area` [x, z, wide, deep] about its middle, half each way. What is high on the wall falls farthest from it. */
const onFloor =
    ([x, z, wide, deep], radius, y) =>
    ([across, up]) => [x - (across / radius) * wide, y, z + (up / radius) * deep]
/** The light that falls through the glass: warm, and fainter the farther it falls. area as onFloor has it. */
export const lightOnFloor = area =>
    shapes(add => {
        const place = onFloor(area, 1, 0.012)
        for (const corners of panesOf(1))
            add(corners, corner => ({at: place(corner), rgb: [255, 190, 112], solid: 0.62 - corner[1] * 0.14}))
    })
/** The shadows of the numerals and the hands in it. */
export const shadowOnFloor = (area, minutes) =>
    shapes(add => {
        const place = onFloor(area, 1, 0.018),
            dark = {rgb: [14, 16, 26], solid: 0.86}
        for (const corners of inksOf(1)) add(corners, corner => ({at: place(corner), ...dark}))
        for (const corners of handsOf(1, minutes)) add(corners, corner => ({at: place(corner), ...dark, solid: 0.6})) // prettier-ignore
    })
