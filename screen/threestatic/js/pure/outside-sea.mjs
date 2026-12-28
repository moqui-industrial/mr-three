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
// The sea below a cliff, with a theatre cut into its top: outside.mjs says what each part is.
import {collect, mixed} from "./city.mjs"
import {rgbOf} from "./palette.mjs"
import {randomOf} from "./mesh.mjs"
import {linear} from "./sky.mjs"
import {FULL, between, boulder, cypress, drawOrb, drawSky, drawStars, eyeOf, face, shrub, softly} from "./outside.mjs"

const SEA = {deep: 27, bend: 1050, wide: 420}
const SEAS = {
    day: {
        stops: [[-20, "#F7EBD3"], [-16, "#F3E9D8"], [-13, "#D8E6EA"], [-8, "#A5CDE6"], [6, "#6FAAD8"], [50, "#4A86C2"]], // prettier-ignore
        glow: {heading: 3.5, up: -15, wide: 1.4, color: "#FFE7B8"},
        ...{
            near: "#23758A",
            far: "#6DB5C2",
            haze: "#E7E6D6",
            crest: "#CFEBEA",
            land: "#A79A78",
            green: "#7F9460",
            rock: "#B89C78",
            shine: "#FFF6DA"
        }
    },
    dark: {
        stops: [[-20, "#A07FA6"], [-16, "#7F6CA0"], [-13, "#5B568F"], [-8, "#343B70"], [6, "#1A2350"], [50, "#0C1232"]], // prettier-ignore
        glow: {heading: 3.5, up: -14, wide: 1, color: "#C9A6C4"},
        ...{
            near: "#10264A",
            far: "#34487E",
            haze: "#8871A2",
            crest: "#5C74AE",
            land: "#262F55",
            green: "#24365A",
            rock: "#3A3F6A",
            shine: "#F6E3C4"
        }
    }
}
const seaAt = far => -SEA.deep - (far * far) / (2 * SEA.bend)
/** The land behind the theatre lies lower than its cliff and bends down as the sea does. `crest`: from there on the cliff's top falls toward it, and so hides
 *  where the one begins and the other ends. In metres from the room's middle. */
const LAND = {deep: 7.5, bend: 900, from: 36, crest: 27, end: 47}
const landAt = far => -LAND.deep - (far * far) / (2 * LAND.bend)
const topAt = far => -0.05 - Math.max(0, far - LAND.crest) ** 2 / 90

export function build([wide, deep], {dark = false} = {}) {
    const [ground, lights] = [collect(), collect()],
        random = randomOf("the sea"),
        middle = [wide / 2, deep / 2],
        eye = eyeOf([wide, deep]),
        [cx, cz] = middle,
        look = SEAS[dark ? "dark" : "day"],
        {near, far: blue, haze, crest, land, green, rock, shine} = Object.fromEntries(["near", "far", "haze", "crest", "land", "green", "rock", "shine"].map(name => [name, rgbOf(look[name])])), // prettier-ignore
        moon = look.glow.heading
    drawSky(ground, middle, eye, look)
    if (dark) drawStars(lights, middle, eye, 420)
    if (dark)
        drawOrb({ground, lights}, middle, eye, {
            heading: moon,
            up: -8.6,
            size: 1.15,
            color: "#FFF4DA",
            shine: "#A58FC0",
            halo: 5.5
        })
    const hazed = (rgb, far) => [...mixed(rgb, haze, softly((far / 300 - 0.35) / 0.75) * 0.8).map(linear), 1],
        place = (heading, far, up = 0) => [cx + Math.sin(heading) * far, seaAt(far) + up, cz + Math.cos(heading) * far]
    const rings = [0, 20, 40, 65, 95, 130, 175, 230, 300, SEA.wide],
        sides = 56
    // the water, a little lighter and darker from piece to piece as the wind is on it
    const tones = rings.map(() => Array.from({length: sides}, () => random.around(0, 0.07)))
    for (let ring = 1; ring < rings.length; ring++)
        for (let side = 0; side < sides; side++) {
            const at = [[ring - 1, side], [ring, side], [ring, side + 1], [ring - 1, side + 1]] // prettier-ignore
            const paints = at.map(([one, turn]) => {
                const tone = tones[one][turn % sides]
                return hazed(mixed(mixed(near, blue, between(rings[one] / 240 + tone, 0, 1)), crest, between(tone, 0, 0.05)), rings[one])
            }) // prettier-ignore
            face(ground, eye, at.map(([one, turn]) => place((turn / sides) * FULL, rings[one])), paints) // prettier-ignore
        }
    // the crests of its waves, all across the wind
    for (let wave = 0; wave < 900; wave++) {
        const far = 24 + 250 * random.next() ** 1.25,
            heading = random.between(0, FULL),
            [x, y, z] = place(heading, far, 0.12),
            [long, thick] = [random.between(0.8, 2.6) * (0.7 + far / 120), random.between(0.08, 0.2) * (0.7 + far / 70)]
        face(ground, eye, [[x - long, y, z], [x, y, z + thick], [x + long, y, z], [x, y, z - thick]], hazed(mixed(near, crest, random.between(0.35, 0.9)), far)) // prettier-ignore
    }
    // the way of light below the sun or the moon
    for (let spark = 0; spark < 620; spark++) {
        const far = 30 + 270 * random.next(),
            heading =
                moon + (dark ? random.around(0, 0.05 + 0.5 / (far / 22)) * random.next() : random.around(0, 0.9) * random.next()),
            [x, y, z] = place(heading, far, 0.3),
            [long, thick] = [random.between(0.5, 2) * (0.6 + far / 90), random.between(0.09, 0.24) * (0.6 + far / 60)],
            bright = random.between(0.25, 0.85) * (dark ? 0.8 : 0.42)
        face(lights, eye, [[x - long, y, z], [x, y, z + thick], [x + long, y, z], [x, y, z - thick]], [...shine.map(linear), bright]) // prettier-ignore
    }
    /** A headland or an island: cliffs of pale rock with green on them; or, inland, a hill. */
    function rise(heading, far, [long, broad], high, turn = 0, isInland = false) {
        const [x, , z] = place(heading, far),
            foot = (isInland ? landAt(far) : seaAt(far)) - 1,
            count = 15,
            [sin, cos] = [Math.sin(turn), Math.cos(turn)]
        const rows = (isInland ? [[1, 0], [0.76, 0.42], [0.46, 0.8], [0.16, 1]] : [[1, 0], [0.93, 0.62], [0.84, 0.8], [0.45, 1.06]]).map(([out, up], level) =>
            Array.from({length: count}, (_, at) => {
                const angle = (at / count) * FULL,
                    [a, b] = [Math.sin(angle) * long * out * random.between(0.84, 1.12), Math.cos(angle) * broad * out * random.between(0.84, 1.12)]
                return [x + a * cos + b * sin, foot + high * up * (level ? random.between(0.88, 1.1) : 1), z - a * sin + b * cos]
            })
        ) // prettier-ignore
        for (let level = 1; level < rows.length; level++)
            for (let at = 0; at < count; at++) {
                const next = (at + 1) % count,
                    angle = ((at + 0.5) / count) * FULL + turn,
                    facing = Math.cos(angle - moon),
                    rgb = mixed(isInland ? green : level === 1 ? rock : level === 2 ? land : green, [18, 26, 50], between(0.26 - facing * 0.3 + random.around(0, 0.08), 0, 0.6)) // prettier-ignore
                ground.add([rows[level - 1][at], rows[level - 1][next], rows[level][next], rows[level][at]], () =>
                    hazed(rgb, far)
                )
            }
        ground.add(rows.at(-1), () => hazed(mixed(green, [255, 255, 230], 0.08), far))
        return [x, foot + high, z]
    }
    rise(Math.PI - 0.6, 205, [46, 16], 19, 0.5)
    rise(Math.PI - 0.47, 168, [13, 9], 9, 0.2)
    rise(Math.PI + 0.72, 215, [56, 18], 24, -0.55)
    rise(Math.PI + 0.04, 262, [30, 12], 11)
    rise(4.45, 120, [44, 20], 26, 1.2)
    rise(1.8, 130, [48, 22], 28, -1.1)
    // the land behind: fields between two coasts, hills beyond them, and trees
    const reaches = [LAND.from, 48, 63, 82, 107, 140, 183, 238, 305],
        across = 24,
        crops = [green, green, mixed(green, land, 0.5), mixed(green, rgbOf(dark ? "#4A4A6A" : "#D8BE74"), 0.55)],
        coasts = reaches.map(() => [-1, 1].map(side => side * (1.5 + random.around(0, 0.06)))),
        inland = (ring, at) => {
            const [from, to] = coasts[ring],
                [x, , z] = place(from + ((to - from) * at) / across, reaches[ring])
            return [x, landAt(reaches[ring]), z]
        }
    for (let ring = 1; ring < reaches.length; ring++) {
        for (let at = 0; at < across; at++) {
            const rgb = mixed(random.pick(crops), haze, random.between(0, 0.1))
            face(ground, eye, [inland(ring - 1, at), inland(ring, at), inland(ring, at + 1), inland(ring - 1, at + 1)], hazed(rgb, reaches[ring])) // prettier-ignore
        }
        for (const at of [0, across]) {
            const [a, b] = [inland(ring - 1, at), inland(ring, at)]
            face(ground, [cx + (at ? 900 : -900), 0, cz - 300], [a, b, [b[0], seaAt(reaches[ring]) - 1, b[2]], [a[0], seaAt(reaches[ring - 1]) - 1, a[2]]], hazed(mixed(rock, land, random.next()), reaches[ring])) // prettier-ignore
        }
    }
    for (const [heading, far, size, high] of [[0.12, 262, [74, 30], 27], [-0.52, 232, [60, 26], 21], [0.72, 226, [62, 26], 23], [-1.1, 196, [52, 24], 19], [1.2, 188, [50, 24], 17]]) rise(heading, far, size, high, heading, true) // prettier-ignore
    for (let one = 0; one < 120; one++) {
        const far = random.between(52, 190),
            heading = random.around(0, 1.36),
            [x, , z] = place(heading, far),
            // a cypress, or a round one
            [wide, high] = one % 3 ? [random.between(1.3, 2.4), random.between(2.4, 4)] : [0.8, random.between(5, 7.5)],
            spot = ([out, up], side) => [x + Math.sin((side / 6) * FULL) * wide * out, landAt(far) + high * up, z + Math.cos((side / 6) * FULL) * wide * out], // prettier-ignore
            form = [[0.5, 0], [1, 0.36], [0.72, 0.74], [0.05, 1]] // prettier-ignore
        for (let level = 1; level < form.length; level++)
            for (let side = 0; side < 6; side++) {
                const rgb = mixed(mixed(green, [16, 34, 44], 0.62), green, level * 0.2 + Math.cos(((side + 0.5) / 6) * FULL - moon) * 0.25) // prettier-ignore
                ground.add([spot(form[level - 1], side), spot(form[level - 1], side + 1), spot(form[level], side + 1), spot(form[level], side)], () => hazed(rgb, far)) // prettier-ignore
            }
    }
    // a lighthouse at the end of the nearest, and its light
    const [lx, ly, lz] = rise(Math.PI - 0.3, 128, [9, 6], 7, 0.3),
        white = rgbOf(dark ? "#8C8FB4" : "#FFFDF2")
    const tower = [[1.5, 0], [1.05, 8.5], [1.5, 8.6], [1.5, 9.1], [0.9, 9.1], [0.9, 11], [1.2, 11], [0.1, 12.6]] // prettier-ignore
    for (let level = 1; level < tower.length; level++)
        for (let at = 0; at < 10; at++) {
            const spot = ([radius, up], side) => [lx + Math.sin((side / 10) * FULL) * radius, ly - 1 + up, lz + Math.cos((side / 10) * FULL) * radius], // prettier-ignore
                isLamp = level === 5,
                rgb = isLamp ? rgbOf("#FFDF9A") : level === 7 ? rgbOf("#A5503F") : mixed(white, [30, 40, 80], at > 4 ? 0.26 : 0.04) // prettier-ignore
            ground.add([spot(tower[level - 1], at), spot(tower[level - 1], at + 1), spot(tower[level], at + 1), spot(tower[level], at)], () => (isLamp ? [...rgb.map(linear), 1] : hazed(rgb, 105))) // prettier-ignore
        }
    if (dark) {
        const glow = [lx, ly + 9, lz],
            round = (at, size) => [glow[0] + Math.sin((at / 14) * FULL) * size, glow[1] + Math.cos((at / 14) * FULL) * size, glow[2] + 2] // prettier-ignore
        for (let at = 0; at < 14; at++) {
            const corners = [[glow[0], glow[1], glow[2] + 2], round(at, 7), round(at + 1, 7)]
            face(
                lights,
                eye,
                corners,
                [0.95, 0, 0].map(solid => [1, 0.78, 0.42, solid])
            )
        }
    }
    // boats, each with one sail or two, and at night with a lamp
    for (const [heading, far, size, turn] of [
        [3.33, 92, 1.5, 0.5],
        [2.98, 150, 1.7, -0.4],
        [3.62, 170, 1.8, 0.9],
        [2.56, 112, 1.4, -0.7]
    ]) {
        const [x, y, z] = place(heading, far, 0.1),
            [sin, cos] = [Math.sin(turn), Math.cos(turn)],
            at = (along, up, out = 0) => [x + (along * cos + out * sin) * size, y + up * size, z + (-along * sin + out * cos) * size], // prettier-ignore
            sail = mixed(rgbOf("#FFF8E8"), rgbOf("#5A628E"), dark ? 0.6 : 0),
            both = (corners, rgb) => face(ground, eye, corners, hazed(rgb, far * 0.7))
        both([at(-1.9, 0), at(1.6, 0), at(2.2, 0.7), at(-2, 0.7)], rgbOf(dark ? "#1D2442" : "#7A4B32"))
        both([at(0.15, 0.9), at(-1.8, 0.95), at(0.1, 5.4)], sail)
        both([at(0.35, 0.95), at(1.9, 0.9), at(0.3, 4.6)], mixed(sail, [40, 50, 90], 0.14))
        if (dark) face(lights, eye, [at(-0.4, 0.8, 0.3), at(0.4, 0.8, 0.3), at(0.4, 1.6, 0.3), at(-0.4, 1.6, 0.3)], [1, 0.75, 0.4, 0.9]) // prettier-ignore
    }
    return {ground: ground.done(), lights: lights.done()}
}

/** The cliff a theatre is cut into: steps that go on behind the last row and rise at the sides, trees on them, and to the north the edge. */
export function base(mesh, size, random, room) {
    const [wide, deep] = size,
        {stage: [cx, cz] = [wide / 2, deep / 3]} = room.zones.map(({floor}) => floor || {}).find(({stage}) => stage) || {}
    // the edge from the west to the east, behind the stage, and how the rock goes down from it
    const count = 44,
        reach = 44,
        /** The top of the cliff at a place, and what is so much lower there. */
        on = (x, z, up = 0) => [x, topAt(Math.hypot(x - wide / 2, z - deep / 2)) + up, z],
        edge = Array.from({length: count + 1}, (_, at) => {
            const x = cx - reach + (2 * reach * at) / count,
                off = Math.max(0, Math.abs(x - cx) - wide * 0.42)
            // it draws back at both sides, so that the stage stands out over the sea
            return on(x, -1.15 + off * 0.34 + (off ? random.around(0, 0.7) : random.around(0, 0.14)))
        })
    const down = [edge, ...[[-1.8, -0.5], [-5, -1], [-10, -2.2], [-18, -4.5], [-29, -8]].map(([y, out]) => edge.map(([x, top, z]) => [x + random.around(0, 0.7), top + y + random.around(0, 0.5), z + out + random.around(0, 0.9)]))] // prettier-ignore
    for (let level = 1; level < down.length; level++)
        for (let at = 0; at < count; at++) {
            const [a, b, c, d] = [down[level][at + 1], down[level][at], down[level - 1][at], down[level - 1][at + 1]]
            mesh.face([a, b, c], ["road", 3.2 - level * 0.35 + random.around(0, 0.7)])
            mesh.face([a, c, d], ["road", 3.4 - level * 0.35 + random.around(0, 0.7)])
        }
    // the ground behind it, as far as the crest, whose line is no ruler's
    const ends = edge.map(([x]) => deep / 2 + Math.sqrt((LAND.end + random.around(0, 2.5)) ** 2 - (x - wide / 2) ** 2))
    for (let at = 0; at < count; at++) {
        const [a, b] = [edge[at], edge[at + 1]],
            isSide = Math.abs((a[0] + b[0]) / 2 - cx) > wide / 2
        const mid = [a, b].map(([x, , z]) => on(x, Math.max(z + 1.5, isSide ? 5 : 1)))
        mesh.face([mid[0], mid[1], b, a], ["road", 4 + random.around(0, 0.5)])
        // grass, but for the ground of the theatre and the way that leads to it
        const isWay = Math.abs((a[0] + b[0]) / 2 - cx) < 2.2,
            paved = cz + 21,
            rows = [0, 0.2, 0.4, 0.6, 0.8, 1]
        if (!isSide) mesh.face([on(a[0], paved), on(b[0], paved), mid[1], mid[0]], ["road", 3.4])
        const [from, to] = [mid[0], mid[1]].map(([, , z]) => (isSide ? z : paved))
        for (let row = 1; row < rows.length; row++) {
            const line = part => [on(a[0], from + (ends[at] - from) * part), on(b[0], to + (ends[at + 1] - to) * part)],
                [[c, d], [e, f]] = [line(rows[row]), line(rows[row - 1])]
            mesh.face([c, d, f, e], isWay ? ["road", 3.4] : ["grass", 3.7 + random.around(0, 0.3)])
        }
    }
    // the steps beyond the last row: low toward the camera, higher at both sides
    const tiers = 6,
        first = 12.7,
        pitch = 1.7,
        parts = 46,
        way = 0.13
    for (let tier = 0; tier < tiers; tier++) {
        const [near, far] = [first + tier * pitch, first + (tier + 1) * pitch]
        for (let part = 0; part < parts; part++) {
            const [from, to] = [part, part + 1].map(at => -Math.PI * 0.52 + (Math.PI * 1.04 * at) / parts),
                middle = (from + to) / 2,
                side = Math.sin(middle) ** 2
            if (Math.abs(middle) < way + 0.02) continue
            const high = (tier + 1) * (0.1 + 0.5 * side * side),
                spot = (angle, radius, y) => [cx + Math.sin(angle) * radius, y, cz + Math.cos(angle) * radius],
                tone = random.around(0, 0.32)
            mesh.face([spot(from, near, high), spot(from, far, high), spot(to, far, high), spot(to, near, high)], ["limewash", 3.1 + tone]) // prettier-ignore
            mesh.face([spot(to, near, -0.05), spot(from, near, -0.05), spot(from, near, high), spot(to, near, high)], ["road", 3.3 + tone]) // prettier-ignore
            for (const [angle, turn] of [
                [from, 1],
                [to, -1]
            ]) {
                // every part is of its own height, and no gap is left between two
                const face = [spot(angle, near, -0.05), spot(angle, far, -0.05), spot(angle, far, high), spot(angle, near, high)]
                mesh.face(turn > 0 ? face : face.reverse(), ["road", 3])
            }
            if (tier === tiers - 1) mesh.face([spot(from, far, -0.05), spot(to, far, -0.05), spot(to, far, high), spot(from, far, high)], ["road", 2.8]) // prettier-ignore
        }
    }
    // trees over the steps, and shrubs along the way and where the rock begins
    for (const side of [-1, 1]) {
        for (let at = 0; at < 6; at++) shrub(mesh, random, on(cx + side * (3.5 + random.around(0, 0.2)), cz + 25 + at * 2.3), random.between(0.6, 0.95)) // prettier-ignore
        // and a few where the land goes down
        for (const [x, z, high] of [[9.5, 38, 6.4], [13, 43, 7.4], [20, 34, 5.6], [27, 38, 7], [31, 25, 6], [36, 29, 7.2]]) cypress(mesh, random, on(cx + side * (x + random.around(0, 1.4)), z + random.around(0, 1.6)), high) // prettier-ignore
        for (let at = 0; at < 14; at++) shrub(mesh, random, on(cx + side * random.between(7, 38), random.between(32, 41)), random.between(0.6, 1.5)) // prettier-ignore
        for (const [x, z, high] of [[25.2, 3.5, 7.2], [26.4, 8.6, 6.2], [25.4, 13.5, 7.6], [21.5, 19, 6.4]]) cypress(mesh, random, [cx + side * (x + random.around(0, 0.5)), 0, z], high) // prettier-ignore
        for (let at = 0; at < 9; at++) shrub(mesh, random, [cx + side * random.between(wide * 0.53, wide * 0.53 + 9), 0, random.between(1.4, 5.2)], random.between(0.35, 0.8)) // prettier-ignore
        for (let at = 0; at < 6; at++) boulder(mesh, random, [cx + side * random.between(wide * 0.5, wide * 0.5 + 11), 0, random.between(0.6, 3.4)], random.between(0.3, 0.8), "road") // prettier-ignore
    }
}
export const around = dark => SEAS[dark ? "dark" : "day"].haze
