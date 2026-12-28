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
// A park about a hall: its terrace, lawns with ways between them, hedges and trees, a lake, and hills with a village before the sky: outside.mjs says what
// each part is.
import {collect, mixed} from "./city.mjs"
import {rgbOf} from "./palette.mjs"
import {randomOf} from "./mesh.mjs"
import {linear} from "./sky.mjs"
import {FULL, between, drawOrb, drawSky, drawStars, eyeOf, face, shrub, softly} from "./outside.mjs"

const PARK = {deep: 1.6, bend: 420, wide: 300}
const PARKS = {
    day: {
        stops: [[-22, "#F6EBD2"], [-17, "#EEEBDC"], [-13, "#CFE0E4"], [-7, "#A3CBE4"], [10, "#76AAD8"], [60, "#5C90C6"]], // prettier-ignore
        glow: {heading: 2.7, up: -15, wide: 1.6, color: "#FFF1D0"},
        ...{
            lawn: "#9DB56A",
            mown: "#A9C077",
            way: "#DCC79C",
            leaf: "#6F9150",
            dim: "#40623F",
            water: "#86BBC6",
            hill: "#8FA56C",
            far: "#A3B79C",
            haze: "#E9E9D8",
            wall: "#F0E2C4",
            roof: "#C2774E"
        }
    },
    dark: {
        stops: [[-22, "#D98A76"], [-17, "#B97488"], [-13, "#7D5F93"], [-7, "#474C86"], [6, "#262E62"], [50, "#121838"]], // prettier-ignore
        glow: {heading: 2.7, up: -17, wide: 1.1, color: "#F2A877"},
        ...{
            lawn: "#2B4147",
            mown: "#30494C",
            way: "#5C5668",
            leaf: "#2F5049",
            dim: "#17273A",
            water: "#5A6296",
            hill: "#2A3A4E",
            far: "#3C4468",
            haze: "#7E688C",
            wall: "#6C6480",
            roof: "#4A3A54"
        }
    }
}
export const around = dark => PARKS[dark ? "dark" : "day"].haze
const NAMES = ["lawn", "mown", "way", "leaf", "dim", "water", "hill", "far", "haze", "wall", "roof"]

export function build([wide, deep], {dark = false} = {}) {
    const [ground, lights] = [collect(), collect()],
        random = randomOf("the park"),
        middle = [wide / 2, deep / 2],
        eye = eyeOf([wide, deep]),
        [cx, cz] = middle,
        look = PARKS[dark ? "dark" : "day"],
        paint = Object.fromEntries(NAMES.map(name => [name, rgbOf(look[name])])),
        sun = look.glow.heading
    drawSky(ground, middle, eye, look)
    if (dark) {
        drawStars(lights, middle, eye, 380)
        drawOrb({ground, lights}, middle, eye, {heading: 3.62, up: -7.6, size: 0.8, color: "#FFF3DC", shine: "#8F86C0", halo: 5})
    }
    const hazed = (rgb, far) => [...mixed(rgb, paint.haze, softly((far / 230 - 0.12) / 0.88) * 0.88).map(linear), 1],
        groundAt = far => -PARK.deep - (far * far) / (2 * PARK.bend),
        // a place by metres east and south of the hall's middle
        on = (x, z, up = 0) => [cx + x, groundAt(Math.hypot(x, z)) + up, cz + z]
    const rings = [0, 12, 24, 38, 55, 78, 110, 150, 200, PARK.wide],
        sides = 60
    for (let ring = 1; ring < rings.length; ring++)
        for (let side = 0; side < sides; side++) {
            const at = [[ring - 1, side], [ring, side], [ring, side + 1], [ring - 1, side + 1]], // prettier-ignore
                tone = random.around(0, 0.05),
                rgb = mixed(ring > 6 ? paint.hill : paint.lawn, tone > 0 ? paint.mown : paint.dim, Math.abs(tone) * 4)
            face(ground, eye, at.map(([one, turn]) => on(Math.sin((turn / sides) * FULL) * rings[one], Math.cos((turn / sides) * FULL) * rings[one])), at.map(([one]) => hazed(rgb, rings[one]))) // prettier-ignore
        }
    /** A strip over the ground along points, so wide. */
    const strip = (points, half, rgb, up) => {
        for (let at = 1; at < points.length; at++) {
            const [[ax, az], [bx, bz]] = [points[at - 1], points[at]],
                long = Math.hypot(bx - ax, bz - az),
                [nx, nz] = [(-(bz - az) / long) * half, ((bx - ax) / long) * half],
                steps = Math.ceil(long / 8)
            for (let step = 0; step < steps; step++) {
                const [x0, z0, x1, z1] = [step, step + 1].flatMap(part => [ax + ((bx - ax) * part) / steps, az + ((bz - az) * part) / steps]) // prettier-ignore
                face(ground, eye, [on(x0 + nx, z0 + nz, up), on(x1 + nx, z1 + nz, up), on(x1 - nx, z1 - nz, up), on(x0 - nx, z0 - nz, up)], hazed(rgb, Math.hypot(x0, z0))) // prettier-ignore
            }
        }
    }
    // the lawns are mown in stripes, and ways of sand go about them and out to the lake
    for (let x = -66; x <= 66; x += 6)
        if (Math.abs(x) > 18)
            strip(
                [
                    [x, -34],
                    [x, 34]
                ],
                1.5,
                paint.mown,
                0.05
            )
    for (let z = -46; z <= -14; z += 5)
        strip(
            [
                [-16, z],
                [16, z]
            ],
            1.2,
            paint.mown,
            0.05
        )
    const ways = [[[-17, -34], [-17, 36]], [[17, -34], [17, 36]], [[-70, -11.5], [70, -11.5]], [[-60, -36], [60, -36]], [[0, -36], [0, -58]], [[-42, -36], [-42, 30]], [[42, -36], [42, 30]], [[-70, 13], [-17, 13]], [[17, 13], [70, 13]]] // prettier-ignore
    for (const way of ways) strip(way, 1.5, paint.way, 0.09)
    const pool = (x, z, long, broad, rgb, up) => {
        const count = 28
        for (let at = 0; at < count; at++) {
            const [a, b] = [at, at + 1].map(side => {
                const angle = (side / count) * FULL,
                    reach = 1 + 0.1 * Math.sin(angle * 3 + 1) + 0.06 * Math.sin(angle * 5)
                return on(x + Math.sin(angle) * long * reach, z + Math.cos(angle) * broad * reach, up)
            })
            face(ground, eye, [on(x, z, up), a, b], hazed(rgb, Math.hypot(x, z)))
        }
    }
    pool(0, -80, 40, 17.5, mixed(paint.way, paint.dim, 0.25), 0.5)
    pool(0, -80, 38, 16, paint.water, 1)
    for (let spark = 0; spark < 90; spark++) {
        const [x, z, long] = [random.around(0, 32), -80 + random.around(0, 11), random.between(0.5, 1.8)]
        face(lights, eye, [on(x - long, z, 1.2), on(x, z + 0.14, 1.2), on(x + long, z, 1.2), on(x, z - 0.14, 1.2)], [1, dark ? 0.72 : 0.97, dark ? 0.62 : 0.9, random.between(0.15, 0.5)]) // prettier-ignore
    }
    /** A round tree: a crown of two heaps, lighter where it is high and turned to the light. */
    function tree(x, z, size, rgb = paint.leaf) {
        const far = Math.hypot(x, z),
            [tx, ty, tz] = on(x, z),
            parts = far > 90 ? 6 : 8,
            crowns =
                far > 90
                    ? [[0, 0.62, 0, 0.62]]
                    : [
                          [0, 0.62, 0, 0.6],
                          [random.around(0, 0.22), 1.02, random.around(0, 0.2), 0.42]
                      ]
        if (far < 90)
            for (let side = 0; side < 4; side++) {
                const spot = (one, up) => [tx + Math.sin((one / 4) * FULL) * 0.09 * size, ty + up, tz + Math.cos((one / 4) * FULL) * 0.09 * size] // prettier-ignore
                ground.add([spot(side, 0), spot(side + 1, 0), spot(side + 1, size * 0.4), spot(side, size * 0.4)], () => hazed(mixed(paint.dim, [90, 60, 40], 0.4), far)) // prettier-ignore
            }
        // its shade on the lawn
        const count = 8
        for (let side = 0; side < count; side++) face(ground, eye, [on(x + 0.3 * size, z - 0.3 * size, 0.13), ...[side, side + 1].map(one => on(x + 0.3 * size + Math.sin((one / count) * FULL) * size * 0.66, z - 0.3 * size + Math.cos((one / count) * FULL) * size * 0.5, 0.13))], hazed(mixed(paint.lawn, paint.dim, 0.5), far)) // prettier-ignore
        for (const [ox, oy, oz, radius] of crowns) {
            const levels = [-0.55, -0.1, 0.4, 0.85, 1.25, 1.57],
                turn = random.next()
            const spot = (level, side) => [Math.sin(((side + turn) / parts) * FULL) * Math.cos(levels[level]), Math.sin(levels[level]), Math.cos(((side + turn) / parts) * FULL) * Math.cos(levels[level])] // prettier-ignore
            for (let level = 1; level < levels.length; level++)
                for (let side = 0; side < parts; side++) {
                    const all = [spot(level - 1, side), spot(level - 1, side + 1), spot(level, side + 1), spot(level, side)],
                        [nx, ny, nz] = [0, 1, 2].map(axis => all.reduce((sum, one) => sum + one[axis], 0) / 4),
                        high = between(0.42 + ny * 0.42 + (nx * Math.sin(sun) + nz * Math.cos(sun)) * 0.16 + random.around(0, 0.05), 0, 1), // prettier-ignore
                        color = mixed(mixed(paint.dim, rgb, high), [255, 244, 190], dark ? 0 : between(high - 0.62, 0, 1) * 0.5)
                    ground.add(all.map(([px, py, pz]) => [tx + (ox + px * radius) * size, ty + (oy + py * radius * 0.92) * size, tz + (oz + pz * radius) * size]), () => hazed(color, far)) // prettier-ignore
                }
        }
    }
    const autumn = mixed(paint.leaf, rgbOf("#D9A441"), 0.45)
    // an avenue at each side of the hall and along the ways, and then as they grew
    for (let z = -32; z <= 34; z += 7) for (const x of [-21, 21, -38.5, 38.5]) tree(x + random.around(0, 0.3), z, random.between(4, 4.8), Math.abs(x) > 30 ? autumn : paint.leaf) // prettier-ignore
    for (let x = -54; x <= 54; x += 8) if (Math.abs(x) > 5) tree(x, -40, random.between(4, 5))
    for (let one = 0; one < 170; one++) {
        const heading = random.between(0, FULL),
            far = random.between(58, 190),
            [x, z] = [Math.sin(heading) * far, Math.cos(heading) * far]
        if (Math.abs(x) < 46 && z < -55 && z > -104) continue
        tree(x, z, random.between(4.6, 8), random.chance(0.25) ? autumn : paint.leaf)
    }
    /** A hill, and a house of the village on it or before it. */
    function hill(heading, far, [long, broad], high) {
        const [x, z] = [Math.sin(heading) * far, Math.cos(heading) * far],
            foot = groundAt(far) - 2,
            count = 18,
            [sin, cos] = [Math.sin(heading), Math.cos(heading)]
        const rows = [[1, 0], [0.78, 0.45], [0.45, 0.82], [0, 1]].map(([out, up]) => Array.from({length: count}, (_, at) => {
            const angle = (at / count) * FULL,
                [a, b] = [Math.sin(angle) * long * out, Math.cos(angle) * broad * out]
            return [cx + x + a * cos + b * sin, foot + high * (up + (up && up < 1 ? random.around(0, 0.05) : 0)), cz + z - a * sin + b * cos] // prettier-ignore
        })) // prettier-ignore
        for (let level = 1; level < rows.length; level++)
            for (let at = 0; at < count; at++) {
                const next = (at + 1) % count,
                    rgb = mixed(paint.hill, random.chance(0.4) ? paint.dim : paint.far, random.between(0.1, 0.5))
                ground.add([rows[level - 1][at], rows[level - 1][next], rows[level][next], rows[level][at]], () =>
                    hazed(rgb, far)
                )
            }
    }
    for (const [heading, far, size, high] of [[2.95, 205, [70, 30], 19], [3.42, 190, [60, 26], 15], [2.4, 180, [64, 28], 20], [3.95, 185, [66, 30], 22], [1.7, 170, [60, 30], 18], [4.6, 170, [60, 30], 18], [0.6, 180, [70, 30], 20], [5.6, 180, [70, 30], 20]]) hill(heading, far, size, high) // prettier-ignore
    // a village beyond the lake, by a church
    const house = (x, z, w, h, roof, isChurch = false) => {
        const far = Math.hypot(x, z),
            at = (dx, up, dz) => on(x, z, 0).map((value, axis) => value + [dx, up, dz][axis]),
            [half, back] = [w / 2, w * 0.36]
        face(ground, eye, [at(-half, 0, back), at(half, 0, back), at(half, h, back), at(-half, h, back)], hazed(paint.wall, far)) // prettier-ignore
        face(ground, [cx + x, 60, cz + z + 90], [at(-half - 0.3, h, back + 0.3), at(half + 0.3, h, back + 0.3), at(half + 0.1, h + roof, 0), at(-half - 0.1, h + roof, 0)], hazed(paint.roof, far)) // prettier-ignore
        for (const side of x > 0 ? [-1] : [1]) face(ground, eye, [at(side * half, 0, back), at(side * half, 0, -back), at(side * half, h, -back), at(side * half, h + roof, 0), at(side * half, h, back)], hazed(mixed(paint.wall, paint.dim, 0.3), far)) // prettier-ignore
        for (let one = 0; one < (isChurch ? 1 : 3); one++) {
            const wx = isChurch ? 0 : (one - 1) * w * 0.3,
                pane = [at(wx - 0.4, h * 0.3, back + 0.1), at(wx + 0.4, h * 0.3, back + 0.1), at(wx + 0.4, h * 0.7, back + 0.1), at(wx - 0.4, h * 0.7, back + 0.1)] // prettier-ignore
            if (dark) face(lights, eye, pane, [1, 0.74, 0.38, 0.85])
            else face(ground, eye, pane, hazed(paint.dim, far))
        }
    }
    for (const [x, z, w] of [[-31, -109, 6], [-24, -114, 7], [-16, -109, 5.6], [-8, -115, 6.6], [7, -111, 6], [15, -116, 7], [23, -110, 6], [31, -115, 6.6], [40, -109, 6]]) house(x, z, w, random.between(2.8, 3.8), random.between(2.2, 3)) // prettier-ignore
    house(-46, -108, 6.4, 4.4, 3, true)
    // its tower, with a spire
    const tower = (dx, up, dz) => on(-51.5, -108, 0).map((value, axis) => value + [dx, up, dz][axis])
    face(
        ground,
        eye,
        [tower(-1.6, 0, 1.6), tower(1.6, 0, 1.6), tower(1.6, 11, 1.6), tower(-1.6, 11, 1.6)],
        hazed(paint.wall, 120)
    )
    face(ground, eye, [tower(1.6, 0, 1.6), tower(1.6, 0, -1.6), tower(1.6, 11, -1.6), tower(1.6, 11, 1.6)], hazed(mixed(paint.wall, paint.dim, 0.3), 120)) // prettier-ignore
    face(ground, eye, [tower(-1.9, 11, 1.9), tower(1.9, 11, 1.9), tower(0, 19, 0)], hazed(paint.roof, 120))
    face(ground, eye, [tower(1.9, 11, 1.9), tower(1.9, 11, -1.9), tower(0, 19, 0)], hazed(mixed(paint.roof, paint.dim, 0.3), 120))
    // lanterns along the ways, lit in the evening
    for (const [x, z] of [-30, -16, -2, 12, 26]
        .flatMap(z => [-14.8, 14.8, -44.6, 44.6].map(x => [x, z]))
        .concat([-32, -20, -8, 8, 20, 32].map(x => [x, -33.6]))) {
        // prettier-ignore
        const far = Math.hypot(x, z),
            post = (half, low, up, rgb) => { for (const [dx, dz, nx, nz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [-1, -1, -1, 1]]) face(ground, eye, [[dx, dz, low], [nx, nz, low], [nx, nz, up], [dx, dz, up]].map(([px, pz, y]) => on(x + px * half, z + pz * half, y)), rgb) } // prettier-ignore
        post(0.07, 0, 2.3, hazed(paint.dim, far))
        post(0.2, 2.3, 2.8, dark ? [...rgbOf("#FFE2A0").map(linear), 1] : hazed(paint.wall, far))
        if (!dark) continue
        for (let side = 0; side < 12; side++) {
            const [a, b] = [side, side + 1].map(one => (one / 12) * FULL),
                shine = (radius, up, strength) => face(lights, eye, [on(x, z, up), on(x + Math.sin(a) * radius, z + Math.cos(a) * radius, up), on(x + Math.sin(b) * radius, z + Math.cos(b) * radius, up)], [strength, 0, 0].map(solid => [1, 0.7, 0.34, solid])) // prettier-ignore
            shine(5, 0.2, 0.5)
            shine(1, 2.6, 0.8)
        }
    }
    return {ground: ground.done(), lights: lights.done()}
}

/** The terrace the hall stands on: a course of stone, sand about it, hedges, and steps down from its door. */
export function base(mesh, [wide, deep], random) {
    const [cx, cz] = [wide / 2, deep / 2],
        sand = -1.3
    mesh.box(cx, sand - 0.6, cz, wide + 1.1, 0.48 - sand, deep + 1.1, ["limewash", 3.2], {skip: "bottom"})
    mesh.box(cx, sand - 0.6, cz, wide + 7, 0.6, deep + 7, ["road", 4.6], {skip: "bottom", faces: {front: ["limewash", 2.8]}})
    for (let step = 0; step < 4; step++) mesh.box(cx, sand - 0.05, deep + 0.75 + step * 0.42, 4.4 + step * 0.5, 0.95 - step * 0.24, 0.46, ["limewash", 4.2 - step * 0.2], {skip: "bottom back"}) // prettier-ignore
    for (const side of [-1, 1]) {
        for (let at = 0; at < 7; at++) shrub(mesh, random, [cx + side * (3.8 + at * 1.45), sand, deep + 1.35], random.between(0.55, 0.66)) // prettier-ignore
        for (let at = 0; at < 10; at++) shrub(mesh, random, [cx + side * (wide / 2 + 2.1), sand, 0.4 + at * 1.8], random.between(0.6, 0.74)) // prettier-ignore
    }
}
