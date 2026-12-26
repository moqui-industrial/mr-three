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
// What is far away: the ironstone ridge behind the town, the higher rock beyond it, a few roofs in the hills, and the sky with its clouds.
// The sky is not lit: its arrays have colors in place of normals and palette coordinates.
import {meshOf, randomOf} from "./mesh.mjs"
import {rgbOf} from "./palette.mjs"
import {noiseOf} from "./ground.mjs"

// ---- the ridge ----

/**
 * A length of flat-topped rock along x, its cliff to +z: slopes of scree and grass, two or three steps of rock, and heath on its top.
 * spec: from, to, foot (the z where the slope begins), height, deep (how far back the top goes), step (between its columns), seed.
 */
function rock(mesh, {from, to, foot, height, deep, step = 4, seed = 1, base = 0}) {
    const random = randomOf(seed),
        noise = noiseOf(seed)
    const columns = []
    const count = Math.max(4, Math.round((to - from) / step))
    for (let at = 0; at <= count; at++) {
        const x = from + ((to - from) * at) / count
        const ends = Math.min(1, Math.min(x - from, to - x) / (height * 2.4))
        const table = 0.78 + Math.round(noise(x / (step * 3.1), 3) * 4) * 0.075
        const top = Math.max(0.3, height * table * Math.sqrt(Math.max(0, ends)))
        const wave = (noise(x / (step * 2.2), 9) - 0.5) * height * 0.9 + random.around(0, height * 0.05)
        const ledge = 0.62 + random.around(0, 0.05)
        const z = foot + wave
        columns.push([
            [x, base, z + height * 0.75],
            [x, base + top * 0.24, z + height * 0.16],
            [x, base + top * 0.34, z],
            [x, base + top * ledge, z - height * 0.06],
            [x, base + top * (ledge + 0.02), z - height * 0.26],
            [x, base + top, z - height * 0.32],
            [x, base + top * 1.03, z - height * 0.7],
            [x, base + top * 0.96, z - deep],
            [x, base, z - deep - height * 1.4]
        ])
    }
    const rows = [
        ["grass", 4.4],
        ["leaf", 4.8],
        ["ironstone", 4],
        ["ironstone", 5.6],
        ["ironstone", 4.7],
        ["grass", 5],
        ["grass", 4.4],
        ["leaf", 4]
    ]
    for (let at = 1; at < columns.length; at++) {
        const [a, b] = [columns[at - 1], columns[at]]
        rows.forEach(([role, shade], row) => {
            const rocky = role === "ironstone"
            const tone = shade + random.around(0, rocky ? 0.8 : 0.4)
            // a buttress is darker on the side away from the sun
            mesh.face([a[row], b[row], b[row + 1]], [role, tone])
            mesh.face([a[row], b[row + 1], a[row + 1]], [role, tone + random.around(0, rocky ? 0.5 : 0.2)])
        })
    }
}

/** The ridge along the north edge, open where the river comes through, and the rock beyond it. */
export function buildRidges(town) {
    const [west, east] = [town.extent.min[0], town.extent.max[0]]
    const river = town.water[0]?.line[0]?.[0] ?? east
    return meshOf(mesh => {
        rock(mesh, {from: west - 90, to: river - 9, foot: -52, height: 10.5, deep: 22, step: 3.4, seed: 4})
        rock(mesh, {from: river + 9, to: east + 120, foot: -56, height: 9, deep: 26, step: 4, seed: 9})
        rock(mesh, {from: west - 230, to: 40, foot: -165, height: 27, deep: 30, step: 9, seed: 5})
        rock(mesh, {from: 24, to: east + 250, foot: -190, height: 29, deep: 30, step: 10, seed: 6})
    })
}

/** A cottage for the hills, seen from far: walls, a roof, a chimney. */
export function buildCottage({seed = 1} = {}) {
    const random = randomOf(seed)
    return meshOf(mesh => {
        const [w, d, h] = [random.between(7, 9), 5.4, random.between(3.2, 5.2)]
        mesh.box(0, -1.5, 0, w, h + 1.5, d, ["limewash", 4.4], {skip: "bottom top"})
        mesh.gable(0, h, 0, w + 0.7, 2.5, d + 0.8, ["roofOchre", 4.6], {ends: ["limewash", 4], skip: ""})
        mesh.box(w * 0.3, h + 1.4, 0, 1, 2.1, 0.9, ["ironstone", 4.4], {skip: "bottom"})
        for (const x of [-w * 0.3, 0, w * 0.3])
            for (const y of h > 4.2 ? [1, 3] : [1.1]) mesh.panel(x - 0.45, x + 0.45, y, y + 1.1, d / 2 + 0.02, ["ink", 5])
    })
}

/** Where the far roofs are: in small groups on the slopes, none in the town or by the water. */
export function placeCottages(town, height) {
    const random = randomOf(77),
        found = []
    for (const [x, z, count] of [
        [-52, -84, 0],
        [92, -46, 4],
        [104, 2, 4],
        [88, 44, 3],
        [-96, -34, 4],
        [-104, 22, 4],
        [-92, 60, 3],
        [138, -92, 3]
    ])
        for (let at = 0; at < count; at++) {
            const place = [x + random.around(0, 13), z + random.around(0, 11)]
            if (found.some(other => Math.hypot(other.at[0] - place[0], other.at[1] - place[1]) < 9)) continue
            found.push({at: place, y: height(...place), turn: random.around(0, 0.7), size: random.between(0.9, 1.1)})
        }
    return found
}

// ---- the sky ----

/** The sky by its height over the horizon in degrees, toward the light and away from it. */
const SKIES = {
    day: {
        toward: [
            [-12, "#EBDCC6"],
            [0, "#F6E6CD"],
            [5, "#EFE3D6"],
            [12, "#D3DBEC"],
            [26, "#AEC5E8"],
            [90, "#84A7DB"]
        ],
        away: [
            [-12, "#E3D8C8"],
            [0, "#EFE2D0"],
            [5, "#E2DEDC"],
            [12, "#C0D0EC"],
            [26, "#A3BFE8"],
            [90, "#84A7DB"]
        ],
        cloud: ["#FFF8EC", 0.92]
    },
    dark: {
        toward: [
            [-12, "#6E4F52"],
            [0, "#D98A62"],
            [5, "#B9777A"],
            [12, "#7C6489"],
            [26, "#46507F"],
            [90, "#1D2A52"]
        ],
        away: [
            [-12, "#3B3F5C"],
            [0, "#5F5C80"],
            [5, "#565A84"],
            [12, "#424C7C"],
            [26, "#2F3C6B"],
            [90, "#1B274D"]
        ],
        cloud: ["#C98F8E", 0.5]
    }
}
/** The light comes from the southwest. */
const LIGHT = Math.atan2(-60, 70)

export const linear = value => ((value / 255 + 0.055) / 1.055) ** 2.4
const mixed = (a, b, part) => a.map((value, at) => value + (b[at] - value) * part)
const colorAt = (stops, up) => {
    const next = stops.findIndex(([height]) => height >= up)
    if (next <= 0) return rgbOf(stops[Math.max(0, next)][1])
    const [[low, from], [high, to]] = [stops[next - 1], stops[next]]
    return mixed(rgbOf(from), rgbOf(to), (up - low) / (high - low))
}
function skyMesh(build) {
    const [positions, colors, indices] = [[], [], []]
    const point = (at, rgb, solid = 1) => {
        positions.push(...at)
        colors.push(...rgb.map(linear), solid)
        return positions.length / 3 - 1
    }
    build(point, (...corners) => indices.push(...corners))
    return {
        positions: new Float32Array(positions),
        colors: new Float32Array(colors),
        indices: new Uint32Array(indices),
        triangles: indices.length / 3
    }
}
const RADIUS = 560
const onDome = (heading, up, radius = RADIUS) => {
    const [a, b] = [heading, (up * Math.PI) / 180]
    return [Math.sin(a) * Math.cos(b) * radius, Math.sin(b) * radius, Math.cos(a) * Math.cos(b) * radius]
}

/** The dome of the sky, seen from inside, with stars when it is dark. */
export function buildSky(dark = false) {
    const {toward, away} = SKIES[dark ? "dark" : "day"]
    return skyMesh((point, triangle) => {
        const heights = [-12, 0, 2.5, 5, 8, 12, 18, 26, 45, 90]
        const sides = 32
        const rows = heights.map(up =>
            Array.from({length: sides + 1}, (_, at) => {
                const heading = (at / sides) * 2 * Math.PI
                const part = (1 + Math.cos(heading - LIGHT)) / 2
                return point(onDome(heading, up), mixed(colorAt(away, up), colorAt(toward, up), part * part))
            })
        )
        for (let row = 1; row < rows.length; row++)
            for (let at = 0; at < sides; at++) {
                const [a, b, c, d] = [rows[row - 1][at], rows[row - 1][at + 1], rows[row][at + 1], rows[row][at]]
                triangle(a, c, b)
                triangle(a, d, c)
            }
        if (!dark) return
        const random = randomOf(19)
        for (let star = 0; star < 110; star++) {
            const [heading, up, size] = [random.between(0, 6.28), random.between(14, 80), random.between(0.09, 0.2)]
            const shine = [235, 236, 250]
            const corners = [[0, size], [size, 0], [0, -size], [-size, 0]].map(([x, y]) => point(onDome(heading + (x * Math.PI) / 180 / Math.cos((up * Math.PI) / 180), up + y, RADIUS - 6), shine, 0.4 + size * 2.6)) // prettier-ignore
            triangle(corners[0], corners[1], corners[2])
            triangle(corners[0], corners[2], corners[3])
        }
    })
}

/** Bands of cloud, thin at their ends and edges and flat below, that turn slowly as one. */
export function buildClouds(dark = false) {
    const [color, most] = SKIES[dark ? "dark" : "day"].cloud
    const rgb = rgbOf(color)
    const random = randomOf(29)
    return skyMesh((point, triangle) => {
        for (let cloud = 0; cloud < 34; cloud++) {
            // most lie low over the hills, where the view looks
            const [heading, up] = [
                (cloud / 34) * 6.28 + random.around(0, 0.12),
                cloud % 3 ? random.between(6, 12) : random.between(12, 42)
            ]
            const [wide, high, solid] = [
                random.between(0.2, 0.55),
                random.between(0.9, 2) * (0.6 + up / 22),
                most * random.between(0.55, 1)
            ]
            const parts = 11
            const rows = Array.from({length: parts + 1}, (_, at) => {
                const along = at / parts
                const swell = Math.sin(along * Math.PI) ** 0.7 * (0.7 + 0.3 * Math.sin(along * 13 + cloud))
                const angle = heading + (along - 0.5) * wide
                const low = up + Math.sin(along * 5 + cloud) * 0.16
                return [
                    point(onDome(angle, low - high * 0.22 * swell, RADIUS - 10), rgb, 0),
                    point(onDome(angle, low, RADIUS - 10), rgb, solid * swell),
                    point(onDome(angle, low + high * 0.5 * swell, RADIUS - 10), rgb, solid * swell * 0.72),
                    point(onDome(angle, low + high * swell, RADIUS - 10), rgb, 0)
                ]
            })
            for (let at = 1; at < rows.length; at++)
                for (let row = 1; row < 4; row++) {
                    const [a, b, c, d] = [rows[at - 1][row - 1], rows[at][row - 1], rows[at][row], rows[at - 1][row]]
                    triangle(a, c, b)
                    triangle(a, d, c)
                }
        }
    })
}

/** Light on the ground under lamps and before open doors: pools that fade to their edge. places: [{at: [x, z], reach, solid}]. */
export function buildPools(places) {
    return skyMesh((point, triangle) => {
        for (const {at, reach = 3.4, solid = 0.55, y = 0.035} of places) {
            const sides = 14
            const middle = point([at[0], y, at[1]], [255, 196, 112], solid)
            const [half, rim] = [
                [0.45, solid * 0.42],
                [1, 0]
            ].map(([part, light]) =>
                Array.from({length: sides}, (_, side) => {
                    const angle = (side / sides) * 2 * Math.PI
                    return point(
                        [at[0] + Math.sin(angle) * reach * part, y, at[1] + Math.cos(angle) * reach * part],
                        [255, 186, 100],
                        light
                    )
                })
            )
            for (let side = 0; side < sides; side++) {
                const next = (side + 1) % sides
                triangle(middle, half[side], half[next])
                triangle(half[side], rim[side], rim[next])
                triangle(half[side], rim[next], half[next])
            }
        }
    })
}
