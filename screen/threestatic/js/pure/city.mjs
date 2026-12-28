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
// A city far below a room at the top of a tower, in the evening: its blocks with their roofs, the windows that are lit, the lamps of its
// streets, a river with its bridges, and the haze in which it ends. Not lit by the sun of the world, so it costs two calls: `ground`, all
// that is dark, and `lights`, all that shines, which the stage draws brighter as it gets darker. In the room's metres.
import {randomOf} from "./mesh.mjs"
import {rgbOf} from "./palette.mjs"
import {linear} from "./sky.mjs"

/** How far below the floor the streets are, and how far away nothing is told from the haze. */
export const DEPTH = 74
const FAR = 330,
    /** A block with the street beside it, and that street. */
    BLOCK = 21,
    STREET = 6.4,
    /** Houses and windows are drawn as far as this, and beyond it lamps alone. */
    HOUSES = 175
/** The colors by day, when it has just begun to get dark, and in the evening. */
const TONES = {
    day: {haze: "#8C7F9A", ground: "#4E4C63", roof: "#625A70", side: "#453F58", river: "#A58A9C"},
    dark: {haze: "#1B2138", ground: "#12172A", roof: "#232A42", side: "#181D33", river: "#2B3A60"}
}
/** Of the haze, as the picture ends in it. */
export const hazeOf = dark => TONES[dark ? "dark" : "day"].haze
const WARM = ["#FFC873", "#FFB45A", "#FFE2A8", "#FFD08A"],
    COLD = "#BFD8FF"

export const mixed = (a, b, part) => a.map((value, at) => value + (b[at] - value) * part)
/** Whether the river is there: it bends across the city, and nothing stands in it. */
const river = (x, z) => Math.abs(z + 58 - Math.sin(x / 46) * 20) - 9

/** Gathers flat pieces that are not lit, each corner with a color of its own. */
export function collect() {
    const [positions, colors, indices] = [[], [], []]
    return {
        /** A flat piece of three or four corners, counter-clockwise from where it is seen, one color each. */
        add(corners, paintOf) {
            const first = positions.length / 3
            for (const corner of corners) {
                positions.push(...corner)
                colors.push(...paintOf(corner))
            }
            for (let at = 1; at + 1 < corners.length; at++) indices.push(first, first + at, first + at + 1)
        },
        done: () => ({
            positions: new Float32Array(positions),
            colors: new Float32Array(colors),
            indices: new Uint32Array(indices),
            triangles: indices.length / 3
        })
    }
}

/** {ground, lights} about a room of a size, [wide, deep]. */
export function buildCity([wide, deep], {dark = false} = {}) {
    const random = randomOf("the city"),
        [cx, cz] = [wide / 2, deep / 2],
        tones = Object.fromEntries(Object.entries(TONES[dark ? "dark" : "day"]).map(([name, color]) => [name, rgbOf(color)])),
        ground = collect(),
        lights = collect(),
        away = (x, z) => Math.hypot(x, z) / FAR,
        // what is farther is nearer to the color of the haze
        hazed = rgb => ([x, , z]) => [...mixed(rgb, tones.haze, Math.min(1, away(x - cx, z - cz) ** 1.3 * 1.05)).map(linear), 1], // prettier-ignore
        shine =
            (rgb, strength) =>
            ([x, , z]) => [...rgb.map(linear), strength * Math.max(0, 1 - away(x - cx, z - cz) ** 1.4)]
    const flat = (x0, x1, z0, z1, y) => [[cx + x0, y, cz + z1], [cx + x1, y, cz + z1], [cx + x1, y, cz + z0], [cx + x0, y, cz + z0]] // prettier-ignore

    // the ground, as rings that end in the haze
    const sides = 28,
        rings = [0, 40, 90, 150, 220, FAR, FAR * 2.1],
        spot = (radius, side) => [cx + Math.sin((side / sides) * 2 * Math.PI) * radius, -DEPTH, cz + Math.cos((side / sides) * 2 * Math.PI) * radius] // prettier-ignore
    for (let at = 1; at < rings.length; at++)
        for (let side = 0; side < sides; side++) {
            const [near, far] = [rings[at - 1], rings[at]]
            ground.add(near ? [spot(near, side), spot(far, side), spot(far, side + 1), spot(near, side + 1)] : [spot(0, 0), spot(far, side), spot(far, side + 1)], hazed(tones.ground)) // prettier-ignore
        }
    // the river, with the last of the light on it
    for (let x = -FAR; x < FAR; x += 16) {
        const mid = at => -58 + Math.sin(at / 46) * 20
        ground.add([[cx + x, -DEPTH + 0.2, cz + mid(x) + 9], [cx + x + 16, -DEPTH + 0.2, cz + mid(x + 16) + 9], [cx + x + 16, -DEPTH + 0.2, cz + mid(x + 16) - 9], [cx + x, -DEPTH + 0.2, cz + mid(x) - 9]], hazed(tones.river)) // prettier-ignore
    }

    const lamp = (x, z, size, rgb, strength) => lights.add(flat(x - size, x + size, z - size, z + size, -DEPTH + 1.2), shine(rgb, strength)) // prettier-ignore
    const count = Math.ceil(FAR / BLOCK)
    for (let column = -count; column <= count; column++)
        for (let row = -count; row <= count; row++) {
            const [x, z] = [column * BLOCK, row * BLOCK],
                far = Math.hypot(x, z)
            if (far > FAR * 0.94) continue
            const isAvenue = column % 4 === 0,
                isWet = river(x, z) < 0
            // the lamps stand at the corners of the streets, and closer together along an avenue
            for (let part = 0; part < (isAvenue ? 4 : 2); part++) {
                const at = z - BLOCK / 2 + ((part + 0.5) * BLOCK) / (isAvenue ? 4 : 2)
                // a bridge carries the lamps of an avenue over the river
                if (river(x - BLOCK / 2, at) < 0 && !isAvenue) continue
                lamp(x - BLOCK / 2, at, far > HOUSES ? 1 : 0.62, rgbOf(random.pick(WARM)), isAvenue ? 0.95 : 0.7)
            }
            if (!isWet && row % 3 === 0)
                for (const part of [-0.25, 0.25]) lamp(x + part * BLOCK, z - BLOCK / 2, 0.55, rgbOf(random.pick(WARM)), 0.6)
            if (isWet || river(x, z) < BLOCK / 2) continue
            if (far > HOUSES) {
                // so far away a house is a light or two
                for (let one = 0; one < 2; one++) lamp(x + random.around(0, 7), z + random.around(0, 7), 0.7, rgbOf(random.pick(WARM)), random.between(0.25, 0.7)) // prettier-ignore
                continue
            }
            // a park now and then, else a block of one to three houses about a court
            if (random.chance(0.07)) continue
            const half = (BLOCK - STREET) / 2,
                split = random.around(0, half * 0.4),
                parts = random.chance(0.35)
                    ? [[-half, half, -half, half]]
                    : random.chance(0.5)
                      ? [[-half, split - 0.4, -half, half], [split + 0.4, half, -half, half]]
                      : [[-half, half, -half, split - 0.4], [-half, split - 0.4, split + 0.4, half], [split + 0.4, half, split + 0.4, half]] // prettier-ignore
            for (const [x0, x1, z0, z1] of parts) house(x + x0, x + x1, z + z0, z + z1, random.between(5, 17))
        }
    /** A house as the tower has it: its roof, a lower roof on it or a court in it, and the sides that are seen from above it. */
    function house(x0, x1, z0, z1, high) {
        const y = -DEPTH + high,
            tone = random.between(-0.12, 0.16),
            roof = mixed(tones.roof, tone > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(tone))
        ground.add(flat(x0, x1, z0, z1, y), hazed(roof))
        const ways = [
            // each side with the corners of its foot, seen from outside: to the south, the north, the east and the west
            [z1 < 0, [x0, z1], [x1, z1]],
            [z0 > 0, [x1, z0], [x0, z0]],
            [x1 < 0, [x1, z1], [x1, z0]],
            [x0 > 0, [x0, z0], [x0, z1]]
        ]
        for (const [isSeen, [ax, az], [bx, bz]] of ways) {
            if (!isSeen) continue
            const at = (part, up) => [cx + ax + (bx - ax) * part, -DEPTH + up, cz + az + (bz - az) * part]
            ground.add([at(0, 0), at(1, 0), at(1, high), at(0, high)], hazed(tones.side))
            const long = Math.hypot(bx - ax, bz - az),
                across = Math.max(1, Math.floor(long / 2.6)),
                [ox, oz] = [(-(bz - az) / long) * 0.12, ((bx - ax) / long) * 0.12]
            for (let floor = 0; floor < Math.floor(high / 3.4); floor++)
                for (let window = 0; window < across; window++) {
                    if (!random.chance(0.4)) continue
                    const [from, to] = [(window + 0.22) / across, (window + 0.78) / across],
                        [low, top] = [floor * 3.4 + 1.3, floor * 3.4 + 2.9],
                        out = ([px, py, pz]) => [px + ox, py, pz + oz]
                    lights.add([at(from, low), at(to, low), at(to, top), at(from, top)].map(out), shine(rgbOf(random.chance(0.1) ? COLD : random.pick(WARM)), random.between(0.35, 0.95))) // prettier-ignore
                }
        }
        // a skylight, or what stands on a flat roof
        if (x1 - x0 > 6 && z1 - z0 > 6) {
            const [mx, mz] = [random.between(x0 + 2, x1 - 2), random.between(z0 + 2, z1 - 2)]
            if (random.chance(0.3))
                lights.add(flat(mx - 1, mx + 1, mz - 0.6, mz + 0.6, y + 0.15), shine(rgbOf(random.pick(WARM)), 0.55)) // prettier-ignore
            else ground.add(flat(mx - 1.4, mx + 1.4, mz - 1.2, mz + 1.2, y + 0.15), hazed(mixed(roof, [0, 0, 0], 0.28)))
        }
    }
    return {ground: ground.done(), lights: lights.done()}
}

/** The body of the tower below the room's floor, in the world's own material: stones to a cornice, and then down into the haze. */
export function drawTower(mesh, [wide, deep], random) {
    const [cx, cz] = [wide / 2, deep / 2],
        course = 1.5
    mesh.box(cx, -1.1, cz, wide + 1.5, 0.6, deep + 1.5, ["stone", 3.4], {skip: "bottom"})
    mesh.box(cx, -1.9, cz, wide + 0.9, 0.8, deep + 0.9, ["stone", 2.4], {skip: "bottom top"})
    mesh.box(cx, -DEPTH, cz, wide + 0.3, DEPTH - 1.9, deep + 0.3, ["stone", ([, y]) => 2.4 + y / 40], {skip: "bottom top"})
    // the stones of the front, of which one sees the most
    for (let row = 0; row < 14; row++)
        for (let at = 0; at < 10; at++)
            if (random.chance(0.45)) {
                const x = ((at + (row % 2) * 0.5) * wide) / 10,
                    y = -2.2 - (row + 1) * course
                if (x + wide / 10 < wide) mesh.panel(x + 0.05, x + wide / 10 - 0.05, y + 0.05, y + course - 0.05, deep + 0.17, ["stone", 2.6 + random.around(0, 0.5) - row * 0.05]) // prettier-ignore
            }
}
