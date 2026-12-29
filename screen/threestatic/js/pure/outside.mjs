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
// What lies around a room (`outside` of its layout, room.mjs), each with the light it gives the room by day and in the dark: a city far below a tower
// (city.mjs), a floor of cloud below a summit (outside-cloud.mjs), the sea below a cliff (outside-sea.mjs), and a park about a hall (outside-park.mjs). Each has
// `base`, what the room stands on, in the world's own material; `build`, what is far away, which nothing lights: `ground`, and `lights`, all that shines and is
// drawn over it; and `around`, the color in which it ends. A page asks for the one it needs. Here is what they share: the sky, stones and trees. A world is
// small here: it bends down with the distance, so that its edge and some sky over it are in the picture of a camera that looks down.
// In the room's metres.
import {collect, mixed} from "./city.mjs"
import {freshAt, rgbOf} from "./palette.mjs"
import {meshOf, randomOf} from "./mesh.mjs"
import {linear} from "./sky.mjs"
import {sound} from "./theme.mjs"

/** The light of a room by what is around it: the sky's and the floor's and how strong they are, the sun's, what is behind windows, how much what is lit gives,
 *  and how strong the lamps are. */
export const LIGHTS = {
    // it is evening there whatever the theme: early, and late
    city: {
        day: {
            sky: "#E9C9C4",
            ground: "#8E7480",
            all: 1.35,
            sun: "#FFB98A",
            strength: 1.5,
            window: "#C9A9B4",
            glow: 0.75,
            lamps: 15
        },
        dark: {
            sky: "#8093CC",
            ground: "#544256",
            all: 0.72,
            sun: "#7F95DA",
            strength: 0.55,
            window: "#2A3B58",
            glow: 1,
            lamps: 24
        }
    },
    cloud: {
        day: {sky: "#EAF3FF", ground: "#BFC4D6", all: 1.7, sun: "#FFF7E8", strength: 2.3, window: "#EAF5F0", glow: 0, lamps: 0},
        dark: {
            sky: "#C79AC0",
            ground: "#5A4A78",
            all: 1.05,
            sun: "#FFA27A",
            strength: 0.95,
            window: "#2A3B58",
            glow: 1,
            lamps: 14
        }
    },
    sea: {
        day: {sky: "#F3F6F4", ground: "#CDB692", all: 1.6, sun: "#FFE4B0", strength: 2.5, window: "#EAF5F0", glow: 0, lamps: 0},
        dark: {
            sky: "#8494D0",
            ground: "#4A456A",
            all: 0.85,
            sun: "#A9B6EE",
            strength: 0.75,
            window: "#2A3B58",
            glow: 1,
            lamps: 22
        }
    },
    park: {
        day: {sky: "#FFF8EA", ground: "#D8B48C", all: 1.65, sun: "#FFE2B4", strength: 2.4, window: "#EAF5F0", glow: 0, lamps: 0},
        dark: {sky: "#8C98CC", ground: "#6B4E36", all: 0.72, sun: "#8FA6D6", strength: 0.5, window: "#4A5A92", glow: 1, lamps: 26}
    }
}
export const OUTSIDES = {
    city: () =>
        import("./city.mjs").then(({buildCity, drawTower, hazeOf}) => ({build: buildCity, base: drawTower, around: hazeOf})),
    cloud: () => import("./outside-cloud.mjs"),
    sea: () => import("./outside-sea.mjs"),
    park: () => import("./outside-park.mjs")
}
/** What is around a room by its name in a theme (theme.mjs), {base, build, around}, or null where there is nothing. room: that room, which what a pack
 *  brings is tried with by day and in the evening: one that cannot be built is reported, and the next is asked. */
export async function loadOutside(name, theme = null, room = null) {
    if (!theme) return OUTSIDES[name] ? OUTSIDES[name]() : null
    const all = theme.all("outside", name)
    for (const [at, {made: load, by}] of all.entries())
        try {
            const made = await load()
            if (at < all.length - 1 && room) {
                sound(meshOf(mesh => made.base(mesh, room.size, randomOf(name), room)))
                for (const dark of [false, true]) {
                    const {ground, lights} = made.build(room.size, {dark})
                    for (const part of [ground, lights]) if (!ArrayBuffer.isView(sound(part)?.positions)) throw new Error("it answers no arrays") // prettier-ignore
                    rgbOf(made.around(dark))
                }
            }
            return made
        } catch (err) {
            if (at === all.length - 1) throw err
            theme.report(`outside ${name} of ${by}`, err)
        }
    return null
}

export const FULL = 2 * Math.PI
const RAD = Math.PI / 180
export const between = (value, low, high) => Math.min(high, Math.max(low, value))
export const softly = value => {
    const part = between(value, 0, 1)
    return part * part * (3 - 2 * part)
}
/** The color at a place of a list of [place, "#RRGGBB"], the lowest first. */
function colorAt(stops, at) {
    const next = stops.findIndex(([place]) => place >= at)
    if (next <= 0) return rgbOf(stops[next < 0 ? stops.length - 1 : 0][1])
    const [[low, from], [high, to]] = [stops[next - 1], stops[next]]
    return mixed(rgbOf(from), rgbOf(to), (at - low) / (high - low))
}
/** Adds a piece that is seen from `eye`, whichever way round its corners come; paints: a color for each of them, or one for all. */
export function face(out, eye, corners, paints) {
    const [a, b, c] = corners,
        [u, v] = [b, c].map(point => point.map((value, axis) => value - a[axis])),
        normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        isAway = normal.reduce((sum, value, axis) => sum + value * (eye[axis] - a[axis]), 0) < 0,
        colors = corners.map((_, at) => (Array.isArray(paints[0]) ? paints[at] : paints))
    let at = 0
    if (isAway) colors.reverse()
    out.add(isAway ? [...corners].reverse() : corners, () => colors[at++])
}
export const eyeOf = ([wide, deep]) => [wide / 2, 24, deep / 2]

// ---- the sky ----

/** So far away is the sky, before the end of what the camera sees. */
const FAR = 620
/** A place in the sky about the room's middle: heading in radians from the south over the east, as a turn is; up in degrees. */
const skyAt = ([cx, cz], heading, up, radius = FAR) => {
    const flat = Math.cos(up * RAD) * radius
    return [cx + Math.sin(heading) * flat, Math.sin(up * RAD) * radius, cz + Math.cos(heading) * flat]
}
/** The sky from below the edge of the world up: stops by its height in degrees; glow: {heading, up, wide, color}, where it is brightest. */
export function drawSky(ground, middle, eye, {stops, glow}) {
    const heights = [-34, -24, -20, -18, -16, -14, -12, -10, -8, -5, 0, 10, 28, 90],
        sides = 48,
        warm = glow && rgbOf(glow.color)
    const paintOf = (heading, up) => {
        const rgb = colorAt(stops, up)
        if (!glow) return [...rgb.map(linear), 1]
        const away = Math.abs(((((heading - glow.heading) % FULL) + 3 * Math.PI) % FULL) - Math.PI) / glow.wide,
            part = 0.85 * (1 - softly(Math.hypot(away, (up - glow.up) / 22)))
        return [...mixed(rgb, warm, part).map(linear), 1]
    }
    for (let row = 1; row < heights.length; row++)
        for (let side = 0; side < sides; side++) {
            const spots = [[side, row - 1], [side, row], [side + 1, row], [side + 1, row - 1]].map(([at, level]) => [(at / sides) * FULL, heights[level]]) // prettier-ignore
            face(ground, eye, spots.map(spot => skyAt(middle, ...spot)), spots.map(spot => paintOf(...spot))) // prettier-ignore
        }
}
/** A disc in the sky, and the shine about it. */
export function drawOrb({ground, lights}, middle, eye, {heading, up, size, color, shine = color, halo = 7, strength = 0.42}) {
    const spot = (radius, side, far) => {
        const angle = (side / 24) * FULL
        return skyAt(middle, heading - (Math.sin(angle) * radius * RAD) / Math.cos(up * RAD), up + Math.cos(angle) * radius, far)
    }
    const [rgb, bright] = [color, shine].map(rgbOf)
    for (let side = 0; side < 24; side++) {
        const [a, b] = [side, side + 1]
        face(ground, eye, [spot(0, 0, FAR - 8), spot(size, a, FAR - 8), spot(size, b, FAR - 8)], [...rgb.map(linear), 1]) // prettier-ignore
        const corners = [spot(size, a, FAR - 10), spot(size * halo, a, FAR - 10), spot(size * halo, b, FAR - 10), spot(size, b, FAR - 10)] // prettier-ignore
        face(
            lights,
            eye,
            corners,
            [strength, 0, 0, strength].map(solid => [...bright.map(linear), solid])
        )
    }
}
export function drawStars(lights, middle, eye, count) {
    const random = randomOf("the stars")
    for (let star = 0; star < count; star++) {
        const [heading, up, size, bright] = [random.between(0, FULL), random.between(-14, 60), random.between(0.05, 0.14), random.between(0.35, 1)], // prettier-ignore
            corners = [[0, size], [-size, 0], [0, -size], [size, 0]].map(([x, y]) => skyAt(middle, heading + (x * RAD) / Math.cos(up * RAD), up + y, FAR - 12)) // prettier-ignore
        face(lights, eye, corners, [0.9, 0.92, 1, bright])
    }
}

// ---- what grows and lies about, in the world's own material ----

/** A stone as it lies: six or seven sides, broader below than above. */
export function boulder(mesh, random, [x, y, z], size, role = "stone", lighter = 0) {
    const sides = 7,
        turn = random.next()
    const ring = (radius, up) =>
        Array.from({length: sides}, (_, at) => {
            const angle = ((at + turn) / sides) * FULL
            return [x + Math.sin(angle) * radius * random.between(0.8, 1.15), y + up * random.between(0.85, 1.1), z + Math.cos(angle) * radius * random.between(0.8, 1.15)] // prettier-ignore
        })
    const rows = [ring(size, -0.05), ring(size * 0.95, size * 0.45), ring(size * 0.5, size * 0.85)]
    for (let level = 1; level < 3; level++)
        for (let at = 0; at < sides; at++) {
            const next = (at + 1) % sides
            mesh.face([rows[level - 1][at], rows[level - 1][next], rows[level][next], rows[level][at]], [role, random.between(2.8, 4.4) + lighter]) // prettier-ignore
        }
    mesh.face(rows[2], [role, 5 + lighter])
}
/** A cypress: a flame of dark green on a short stem. */
export function cypress(mesh, random, [x, y, z], high) {
    mesh.at(x, y, z, random.next() * 3, () => {
        mesh.cylinder(0, 0, 0, 0.16, high * 0.14, 6, ["bark", 3.6], {topRadius: 0.12})
        const wide = high * 0.115
        mesh.lathe([[wide * 0.55, high * 0.1], [wide, high * 0.26], [wide * 0.92, high * 0.5], [wide * 0.55, high * 0.78], [0.02, high]], 8, ["leafDark", 3], {bottom: true, paints: [["leafDark", 2], ["leafDark", 2.8], ["leafDark", 3.5], ["leafDark", 4.2]]}) // prettier-ignore
    })
}
/** A round low bush. */
export function shrub(mesh, random, [x, y, z], size) {
    mesh.at(
        x,
        y,
        z,
        random.next() * 6,
        () =>
        mesh.lathe([[size * 0.8, 0], [size, size * 0.4], [size * 0.72, size * 0.85], [size * 0.2, size * 1.08]], 7, ["leafDark", 4], {paints: [["leafDark", 3], ["leafDark", 4], freshAt(1)], topPaint: freshAt(2)}) // prettier-ignore
    )
}
