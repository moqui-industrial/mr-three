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
// A floor of cloud below the top of a mountain, with other mountains standing out of it: outside.mjs says what each part is.
import {collect, mixed} from "./city.mjs"
import {rgbOf} from "./palette.mjs"
import {randomOf} from "./mesh.mjs"
import {linear} from "./sky.mjs"
import {FULL, between, boulder, drawOrb, drawSky, drawStars, eyeOf, face, softly} from "./outside.mjs"

const CLOUD = {deep: 15, bend: 520, wide: 250}
const CLOUDS = {
    day: {
        stops: [[-22, "#F4F1E8"], [-17, "#E4EEF4"], [-13, "#BFDDF0"], [-7, "#8FC0E6"], [10, "#5E9AD2"], [60, "#4682C4"]], // prettier-ignore
        glow: {heading: 2.5, up: -16, wide: 1.5, color: "#FFF0CF"},
        ...{
            bright: "#FFFFFF",
            shade: "#A9BFE0",
            warm: "#FFF3DC",
            floor: "#D9E4F3",
            haze: "#EDF0EE",
            rock: "#78869C",
            snow: "#FFFFFF"
        }
    },
    dark: {
        stops: [[-22, "#F2A07C"], [-17, "#E58A84"], [-13, "#A86C97"], [-7, "#5F538F"], [6, "#2F3670"], [50, "#171D46"]], // prettier-ignore
        glow: {heading: 2.5, up: -18, wide: 1.1, color: "#FFC27E"},
        ...{
            bright: "#D9A3B4",
            shade: "#3C4078",
            warm: "#FFB184",
            floor: "#6A5C93",
            haze: "#C98390",
            rock: "#3B3A66",
            snow: "#D8A7B8"
        }
    }
}
/** How deep the floor of cloud lies at a distance from the room's middle. */
const cloudAt = far => -CLOUD.deep - (far * far) / (2 * CLOUD.bend)

export function build([wide, deep], {dark = false} = {}) {
    const [ground, lights] = [collect(), collect()],
        random = randomOf("the clouds"),
        middle = [wide / 2, deep / 2],
        eye = eyeOf([wide, deep]),
        [cx, cz] = middle,
        look = CLOUDS[dark ? "dark" : "day"],
        {bright, shade, warm, floor, haze, rock, snow} = Object.fromEntries(["bright", "shade", "warm", "floor", "haze", "rock", "snow"].map(name => [name, rgbOf(look[name])])), // prettier-ignore
        sun = look.glow.heading
    drawSky(ground, middle, eye, look)
    if (dark) {
        drawStars(lights, middle, eye, 260)
        drawOrb({ground, lights}, middle, eye, {heading: 3.5, up: -8.2, size: 0.7, color: "#FFF3DC", shine: "#8F86C8", halo: 5})
    }
    const hazed = (rgb, far) => [...mixed(rgb, haze, softly((far / CLOUD.wide - 0.2) / 0.8) * 0.9).map(linear), 1]
    // below everything a floor that has no holes
    const rings = [0, 14, 30, 55, 90, 140, CLOUD.wide],
        sides = 40
    for (let ring = 1; ring < rings.length; ring++)
        for (let side = 0; side < sides; side++) {
            const at = [[ring - 1, side], [ring, side], [ring, side + 1], [ring - 1, side + 1]] // prettier-ignore
            face(ground, eye, at.map(([one, turn]) => [cx + Math.sin((turn / sides) * FULL) * rings[one], cloudAt(rings[one]), cz + Math.cos((turn / sides) * FULL) * rings[one]]), at.map(([one]) => hazed(floor, rings[one]))) // prettier-ignore
        }
    /** A heap of cloud: the upper half of a ball, white where it is high and turned to the light. */
    function puff(heading, far, radius, up = 0) {
        const [x, z] = [cx + Math.sin(heading) * far, cz + Math.cos(heading) * far],
            y = cloudAt(far) - radius * 0.18 + up,
            [flat, tall] = [radius * random.between(0.95, 1.25), radius * random.between(0.5, 0.7)],
            isNear = far < 95,
            around = isNear ? 10 : 7,
            levels = isNear ? [0, 0.3, 0.6, 0.84, 1] : [0, 0.4, 0.76, 1],
            turn = random.next()
        const spot = (level, side) => {
            const [rise, angle] = [levels[level] * (Math.PI / 2), ((side + turn) / around) * FULL]
            return [Math.sin(angle) * Math.cos(rise), Math.sin(rise), Math.cos(angle) * Math.cos(rise)]
        }
        for (let level = 1; level < levels.length; level++)
            for (let side = 0; side < around; side++) {
                const all = [spot(level - 1, side), spot(level - 1, side + 1), spot(level, side + 1), spot(level, side)]
                let at = 0
                ground.add(all.map(([nx, ny, nz]) => [x + nx * flat, y + ny * tall, z + nz * flat]), () => {
                    const [nx, ny, nz] = all[at++],
                        // from behind the glow is on their far side, and shows at their rims
                        facing = nx * Math.sin(sun) + nz * Math.cos(sun),
                        high = softly(ny * 0.95 + 0.16 + facing * 0.18),
                        rgb = mixed(mixed(shade, bright, high), warm, softly(facing * 0.7 + ny * 0.25) * 0.75)
                    return hazed(rgb, far)
                }) // prettier-ignore
            }
    }
    // large ones far away and small ones near, denser toward the edge, where they lie behind each other
    for (let bank = 0; bank < 270; bank++) {
        const far = 14 + (CLOUD.wide - 24) * (bank / 270) ** 0.95,
            heading = bank * 2.39996 + random.around(0, 0.3),
            size = (3.6 + far * 0.04) * random.between(0.75, 1.35)
        puff(heading, far, size)
        for (let one = 0; one < 3; one++) puff(heading + random.around(0, (size * 1.5) / far), far + random.around(0, size * 1.2), size * random.between(0.4, 0.75), size * random.between(0, 0.16)) // prettier-ignore
    }
    // on the south it comes up to the path, which goes down into it
    for (let at = 0; at < 64; at++) {
        const part = at / 64
        puff(
            random.around(0, 0.6 + part * 0.5),
            11 + part * 19,
            random.between(2, 3) + part * 1.5,
            (1 - part) * 9 + random.around(0, 0.5)
        )
    }
    // the snow on the south of the summit, from where nobody walks any more, and in it the path by which everybody came
    const [rim, ...down] = flanks([wide, deep]),
        brink = rim.map(([x, , z]) => {
            const more = random.between(-0.2, 0.25),
                part = Math.min(0.97, (wide / 2 + more) / Math.max(0.001, Math.abs(x - cx)), (deep / 2 + more) / Math.max(0.001, Math.abs(z - cz))) // prettier-ignore
            return [cx + (x - cx) * part, 0.03, cz + (z - cz) * part]
        }),
        slope = [brink, rim.map(([x, y, z]) => [cx + (x - cx) * 1.012, y + 0.05, cz + (z - cz) * 1.012]), ...down],
        light = [Math.sin(sun) * 0.45, 0.8, Math.cos(sun) * 0.45]
    const lay = (piece, dim) => {
        const [a, b, c] = piece,
            [u, v] = [b, c].map(point => point.map((value, axis) => value - a[axis])),
            normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            lit = Math.abs(normal.reduce((sum, value, axis) => sum + value * light[axis], 0)) / Math.hypot(...normal)
        face(
            ground,
            [cx, 60, cz + 90],
            piece,
            hazed(mixed(snow, shade, between(1 - lit + dim + random.around(0, 0.04), 0, 0.8)), 0)
        )
    }
    for (let level = 1; level < slope.length; level++)
        for (let at = 0; at < AROUND; at++) {
            if (!isSnowed(at)) continue
            const next = (at + 1) % AROUND,
                // from the middle outward beside the path, which grows broader further down
                [from, to] = next ? [at, next] : [next, at],
                isPath = !from && level > 1,
                parts = [level - 1, level].map(one => (isPath ? (0.75 + one * 0.1) / Math.abs(slope[one][to][0] - cx) : 0)),
                [near, far] = [level - 1, level].map((one, side) => [0, parts[side], 1].map(part => slope[one][from].map((value, axis) => value + (slope[one][to][axis] - value) * part))) // prettier-ignore
            if (isPath) lay([near[0], near[1], far[1], far[0]], 0.3)
            lay([near[1], near[2], far[2]], 0)
            lay([near[1], far[2], far[1]], 0)
        }
    /** A mountain that stands out of the cloud: ridges run down from its top, white where snow holds and dark where the rock is too steep for it. */
    function peak(heading, far, high, broad, aside = 0) {
        const [x, z] = [cx + Math.sin(heading) * far, cz + Math.cos(heading) * far],
            foot = cloudAt(far) - 3,
            parts = 16,
            levels = [[1.05, 0], [0.8, 0.17], [0.58, 0.36], [0.38, 0.56], [0.2, 0.78], [0, 1]], // prettier-ignore
            rows = levels.map(([out, up], level) =>
                Array.from({length: parts}, (_, side) => {
                    const angle = ((side + (level % 2) * 0.3) / parts) * FULL,
                        // each second line down is a ridge
                        ridge = level === levels.length - 1 ? 0 : (side % 2 ? 1.2 : 0.8) * random.between(0.86, 1.16),
                        off = level && level < levels.length - 1 ? (side % 2 ? 0.035 : -0.035) + random.around(0, 0.025) : 0,
                        lean = aside * up * broad
                    return [
                        x + Math.sin(angle) * broad * out * ridge + lean,
                        foot + high * (up + off),
                        z + Math.cos(angle) * broad * out * ridge
                    ]
                })
            )
        for (let level = 1; level < rows.length; level++)
            for (let side = 0; side < parts; side++) {
                const next = (side + 1) % parts,
                    [a, b, c, d] = [rows[level - 1][side], rows[level - 1][next], rows[level][next], rows[level][side]],
                    angle = ((side + 0.5) / parts) * FULL,
                    facing = Math.cos(angle - sun - (side % 2 ? 0.55 : -0.55))
                for (const piece of [
                    [a, b, c],
                    [a, c, d]
                ]) {
                    const isRock = random.chance([0.5, 0.42, 0.3, 0.14, 0][level - 1]),
                        lee = between(0.4 - facing * 0.45 + random.around(0, 0.06), 0, 0.85),
                        rgb = mixed(
                            mixed(isRock ? rock : snow, shade, isRock ? lee * 0.35 : lee),
                            warm,
                            between(facing, 0, 1) * 0.42
                        )
                    ground.add(piece, () => hazed(rgb, far * 0.95))
                }
            }
    }
    // the highest stands between the screen and the board
    peak(Math.PI + 0.02, 128, 27, 34, 0.1)
    peak(Math.PI - 0.3, 158, 21, 36, -0.12)
    peak(Math.PI + 0.33, 166, 26, 36, -0.08)
    peak(Math.PI - 0.6, 132, 18, 26, 0.1)
    peak(Math.PI + 0.74, 146, 21, 32, 0.12)
    peak(1.35, 120, 22, 28)
    peak(4.6, 135, 26, 32)
    peak(0.5, 150, 30, 36)
    peak(5.6, 170, 28, 34)
    return {ground: ground.done(), lights: lights.done()}
}

/** The edge of the summit and how the mountain goes down from it: rings of so many places, the first on the south, about the rectangle that is walked on. */
const AROUND = 26
function flanks([wide, deep]) {
    const [cx, cz] = [wide / 2, deep / 2],
        random = randomOf("the rim")
    const rimAt = (at, more, y, spread) => {
        const angle = (at / AROUND) * FULL,
            [sin, cos] = [Math.sin(angle), Math.cos(angle)],
            // its corners cut
            edge = Math.min((wide / 2 + 0.5) / Math.max(0.001, Math.abs(sin)), (deep / 2 + 0.5) / Math.max(0.001, Math.abs(cos)), Math.hypot(wide, deep) / 2 + 0.1) // prettier-ignore
        return [cx + sin * (edge * more + random.between(0, spread)), y + random.around(0, y ? 0.35 : 0.05), cz + cos * (edge * more + random.between(0, spread))] // prettier-ignore
    }
    return [[1, 0, 0.9], [1.04, -1.1, 1.3], [1.16, -3.2, 1.8], [1.38, -6.5, 2.6], [1.85, -11, 4], [2.7, -18, 6]].map(([more, y, spread]) => Array.from({length: AROUND}, (_, at) => rimAt(at, more, y, spread))) // prettier-ignore
}
/** Whether snow lies all over the flank from a place to the next: on the south, where one comes up and looks in from. */
const isSnowed = at => Math.cos(((at + 0.5) / AROUND) * FULL) > 0.45

/** The top of a mountain: bare rock wider than the ground one walks on, broken off all round, with snow where nobody goes. That of the south is `build`'s, as white
 *  as the mountains. */
export function base(mesh, size, random) {
    const [wide, deep] = size,
        [cx, cz] = [wide / 2, deep / 2],
        count = AROUND,
        rows = flanks(size)
    for (let level = 1; level < rows.length; level++)
        for (let at = 0; at < count; at++) {
            const next = (at + 1) % count,
                [a, b, c, d] = [rows[level][at], rows[level][next], rows[level - 1][next], rows[level - 1][at]],
                tone = 5 - level * 0.4
            if (isSnowed(at)) continue
            // snow lies the more, the further down it goes
            for (const piece of [[a, b, c], [a, c, d]]) mesh.face(piece, random.chance([0, 0.1, 0.5, 0.97, 1][level - 1]) ? ["paper", 6.2 + random.around(0, 0.4)] : ["roofSlate", tone + random.around(0, 0.6)]) // prettier-ignore
        }
    // the path in the snow by which everybody came: slabs laid in it for steps, and stones beside it
    for (let level = 1; level < 5; level++)
        for (let step = 0; step < level + 1; step++) {
            const [, y, z] = rows[level - 1][0].map((value, axis) => value + ((rows[level][0][axis] - value) * (step + 0.5)) / (level + 1)) // prettier-ignore
            mesh.box(cx + random.around(0, 0.08), y - 0.5, z + 0.16, random.between(1, 1.25), 0.72, 0.62, ["stone", 5 + random.around(0, 0.5)], {skip: "bottom", chamfer: 0.04, random, uneven: 0.03}) // prettier-ignore
            if (step === level) for (const side of [-1, 1]) boulder(mesh, random, [cx + side * random.between(1.1, 1.7), y - 0.15, z], random.between(0.2, 0.42), "roofSlate", 1.6) // prettier-ignore
        }
    // the bare rock between the paving and the edge
    const [rim] = rows,
        inner = rim.map(([x, , z]) => [cx + (x - cx) * 0.72, -0.012, cz + (z - cz) * 0.72])
    for (let at = 0; at < count; at++) {
        const next = (at + 1) % count
        mesh.face([rim[at], rim[next], inner[next]], ["roofSlate", random.between(5.2, 6.2)])
        mesh.face([rim[at], inner[next], inner[at]], ["roofSlate", random.between(5.2, 6.2)])
    }
    mesh.face(inner, ["roofSlate", 4.2])
    // boulders on the edge, and snow in their lee
    for (let at = 0; at < count; at++) {
        const [x, , z] = rim[at],
            size = random.between(0.28, 0.72)
        if (Math.abs(x - cx) < 1.8 && z > cz) continue
        if (random.chance(0.62)) boulder(mesh, random, [x - (x - cx) * 0.03, 0, z - (z - cz) * 0.03], size, "roofSlate", 1.6)
        if (random.chance(0.6) && !isSnowed(at))
            drift(mesh, random, [cx + (x - cx) * 0.95, 0.012, cz + (z - cz) * 0.95], random.between(0.5, 1.1))
    }
}
/** Snow that lies: a flat heap with a soft edge. */
function drift(mesh, random, [x, y, z], size) {
    const sides = 9,
        ring = (part, up) =>
            Array.from({length: sides}, (_, at) => {
                const angle = (at / sides) * FULL,
                    far = size * part * random.between(0.75, 1.2)
                return [x + Math.sin(angle) * far, y + up, z + Math.cos(angle) * far * 0.7]
            }),
        [low, high] = [ring(1, 0), ring(0.55, 0.09)]
    for (let at = 0; at < sides; at++) mesh.face([low[at], low[(at + 1) % sides], high[(at + 1) % sides], high[at]], ["paper", 5.4]) // prettier-ignore
    mesh.face(high, ["paper", 7])
}
export const around = dark => CLOUDS[dark ? "dark" : "day"].haze
