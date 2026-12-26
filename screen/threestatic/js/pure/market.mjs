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
// The market hall: a limewashed upper chamber on open timber posts, with stalls under it behind a striped awning, and the door at the
// back of its middle bay. Its front is +z and the origin is on the ground at the middle of the footprint, as a house's is.
import {Mesh, randomOf} from "./mesh.mjs"
import {chimney, doorAt, onWall, timberFrame, wallPanel, windowAt} from "./parts.mjs"
import {buildRoof} from "./roof.mjs"

const TIMBER = "doorBlue"
const BAYS = 5
/** How high the posts reach, and the chamber on them. */
const PLATE = 2.85
const CHAMBER = 1.5
/** The room behind the arcade starts this far back from the front. */
const ARCADE = 3.1

/** Fruit or loaves heaped in a flat crate: a mound with a few pieces that stand out of it. */
function heap(mesh, random, x, y, z, wide, deep, [role, shade], round = true) {
    mesh.box(x, y, z, wide, 0.17, deep, ["straw", 3.4], {skip: "bottom", taper: -0.03})
    mesh.box(x, y + 0.13, z, wide - 0.04, 0.1, deep - 0.04, [role, shade - 1.2], {skip: "bottom", taper: 0.07})
    const [across, back] = round ? [Math.max(3, Math.round(wide / 0.17)), 2] : [2, 1]
    for (let column = 0; column < across; column++)
        for (let row = 0; row < back; row++) {
            const at = [
                x + ((column + 0.5) / across - 0.5) * (wide - 0.08) + random.around(0, 0.015),
                y + 0.2,
                z + (back > 1 ? (row - 0.5) * (deep * 0.46) : 0) + random.around(0, 0.015)
            ]
            const size = round ? 0.075 : 0.13
            if (round)
                mesh.at(...at, random.between(0, 2), () =>
                    mesh.lathe(
                        [
                            [size, 0],
                            [size * 0.75, size * 1.1],
                            [0.005, size * 1.5]
                        ],
                        5,
                        [role, shade + random.around(0, 0.7)],
                        {top: false}
                    )
                )
            else mesh.box(...at, 0.24, 0.15, deep * 0.6, [role, shade + random.around(0, 0.5)], {skip: "bottom", chamfer: 0.04})
        }
}

const GOODS = [
    [["clothRed", 5.2]],
    [["leaf", 5.4]],
    [["straw", 5.6], false],
    [["ochre", 5]],
    [["leaf", 6.4]],
    [["roofOchre", 4.6], false],
    [["clothRed", 4]],
    [["clothGreen", 5.6]]
]

/** A stall's table with its crates, its long side along x. */
export function stall(mesh, random, x, z, wide, first = 0) {
    mesh.at(x, 0, z, 0, () => {
        mesh.box(0, 0.76, 0, wide, 0.07, 0.85, ["oak", 5], {skip: ""})
        for (const side of [-1, 1]) {
            mesh.box(side * (wide / 2 - 0.14), 0, 0, 0.1, 0.76, 0.7, ["oakDark", 4], {skip: "bottom top"})
        }
        // a cloth over its front edge
        mesh.panel(-wide / 2 + 0.03, wide / 2 - 0.03, 0.36, 0.8, 0.44, ["limewash", ([, y]) => 3 + y * 1.6])
        const crates = Math.max(2, Math.round(wide / 0.62))
        for (let crate = 0; crate < crates; crate++) {
            const [paint, round] = GOODS[(first + crate) % GOODS.length]
            heap(mesh, random, -wide / 2 + (wide * (crate + 0.5)) / crates, 0.83, 0.05, wide / crates - 0.06, 0.62, paint, round)
        }
    })
}

/** A striped canvas from a rail at height `high` down to `low`, `out` metres before it, with a scalloped edge. */
export function awning(mesh, x0, x1, high, low, z, out, {stripe = 0.48, roles = ["clothRed", "limewash"], shades = [5, 5]} = {}) {
    const count = Math.max(2, Math.round((x1 - x0) / stripe))
    for (let at = 0; at < count; at++) {
        const [a, b] = [x0 + ((x1 - x0) * at) / count, x0 + ((x1 - x0) * (at + 1)) / count]
        const [role, shade] = [roles[at % roles.length], shades[at % roles.length]]
        const middle = [low + (high - low) * 0.42, z + out * 0.55]
        for (const [[y0, z0], [y1, z1]] of [
            [[low, z + out], middle],
            [middle, [high, z]]
        ]) {
            mesh.face([[a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]], [role, shade]) // prettier-ignore
            mesh.face([[b, y0 - 0.02, z0], [a, y0 - 0.02, z0], [a, y1 - 0.02, z1], [b, y1 - 0.02, z1]], [role, shade - 2.4]) // prettier-ignore
        }
        const edge = [
            [a, low, z + out],
            [a, low - 0.14, z + out],
            [(a + b) / 2, low - 0.3, z + out],
            [b, low - 0.14, z + out],
            [b, low, z + out]
        ]
        mesh.face(edge, [role, shade - 0.4]).face([...edge].reverse(), [role, shade - 2])
    }
}

/** spec: width (10), depth (6), doorState (open, shuttered), seed. Returns what buildHouse does. */
export function buildMarketHall(spec = {}) {
    const {width = 10, depth = 6, doorState = "open", seed = 1, plain = false} = spec
    const mesh = new Mesh()
    const random = randomOf(seed)
    const open = doorState === "open"
    const eaves = PLATE + CHAMBER
    const [half, front, back] = [width / 2 - 0.18, depth / 2 - 0.18, -depth / 2]
    const room = depth / 2 - ARCADE

    // the paved floor, a step above the street
    mesh.box(0, 0, 0, width, 0.1, depth, ["stone", 4.4], {skip: "bottom"})
    // the room at the back: its front wall has the door and a window at each side
    const deep = room - back
    mesh.at(0, 0, back + deep / 2, 0, () => {
        for (const side of ["front", "right", "back", "left"])
            onWall(mesh, side, width - 0.4, deep - 0.1, () => {
                const wide = (side === "front" || side === "back" ? width - 0.4 : deep - 0.1) / 2
                wallPanel(mesh, -wide, wide, 0.1, PLATE, ["limewash", 3.8])
                const closed = !open
                if (side === "front") {
                    doorAt(mesh, random, 0, 0.12, {
                        kind: "double",
                        width: 1.6,
                        height: 2.3,
                        role: TIMBER,
                        state: doorState,
                        blocks: 1
                    })
                    for (const x of [-wide * 0.6, wide * 0.6])
                        windowAt(mesh, random, x, 1, {width: 1.1, height: 1.1, role: TIMBER, full: false, closed, bars: [3, 2]})
                } else if (side === "back" && !plain)
                    for (const x of [-wide * 0.6, 0, wide * 0.6])
                        windowAt(mesh, random, x, 1, {width: 0.8, height: 1.1, role: TIMBER, full: false, closed})
            })
    })

    // the posts of the arcade on their stones, with braces that make arches of the bays
    const post = (x, z) => {
        mesh.box(x, 0.1, z, 0.44, 0.42, 0.44, ["stone", 5], {skip: "bottom", taper: 0.03, random, uneven: 0.01})
        mesh.box(x, 0.5, z, 0.26, PLATE - 0.5, 0.26, [TIMBER, 4], {skip: "bottom top"})
    }
    const brace = (x, z, dx, dz) => {
        const steps = 3
        const at = part => {
            const angle = (part * Math.PI) / 2
            return [x + dx * (1 - Math.cos(angle)), PLATE - 0.95 + 0.9 * Math.sin(angle), z + dz * (1 - Math.cos(angle))]
        }
        for (let part = 0; part < steps; part++)
            mesh.beam(at(part / steps), at((part + 1) / steps), 0.15, 0.17, [TIMBER, 5], {skip: "top bottom"})
    }
    const columns = Array.from({length: BAYS + 1}, (_, at) => -half + (2 * half * at) / BAYS)
    columns.forEach((x, at) => {
        post(x, front)
        if (at) brace(x, front, -0.86, 0)
        if (at < BAYS) brace(x, front, 0.86, 0)
    })
    for (const x of [-half, half]) {
        post(x, room + 0.1)
        brace(x, front, 0, -0.86)
        brace(x, room + 0.1, 0, 0.86)
    }
    mesh.beam([-half - 0.15, PLATE - 0.12, front], [half + 0.15, PLATE - 0.12, front], 0.3, 0.28, [TIMBER, 4.6])
    for (const x of [-half, half]) mesh.beam([x, PLATE - 0.12, front], [x, PLATE - 0.12, back + 0.1], 0.3, 0.27, [TIMBER, 4.4])
    // the boards of the chamber's floor, seen from below
    mesh.face(
        [
            [-half, PLATE - 0.02, back + 0.1],
            [half, PLATE - 0.02, back + 0.1],
            [half, PLATE - 0.02, front],
            [-half, PLATE - 0.02, front]
        ],
        ["oakDark", 2.6]
    )

    // the chamber
    for (const side of ["front", "right", "back", "left"])
        onWall(mesh, side, width - 0.1, depth - 0.1, () => {
            const wide = (side === "front" || side === "back" ? width - 0.1 : depth - 0.1) / 2
            mesh.group(() => {
                mesh.translate(0, PLATE, 0)
                wallPanel(mesh, -wide, wide, 0, CHAMBER, ["limewash", 4.4])
                const holes = []
                const places = side === "front" || side === "back" ? [-0.66, 0, 0.66] : [0]
                for (const part of places)
                    holes.push(
                        windowAt(mesh, random, wide * part, 0.36, {
                            width: 1,
                            height: 0.78,
                            role: TIMBER,
                            full: false,
                            closed: !open,
                            bars: [3, 2]
                        })
                    )
                timberFrame(mesh, random, {
                    x0: -wide,
                    x1: wide,
                    y0: 0.02,
                    y1: CHAMBER,
                    role: TIMBER,
                    holes,
                    spacing: plain ? 4 : 1.2
                })
            })
        })
    const roof = buildRoof(mesh, random, {
        kind: "gable",
        length: width - 0.1,
        span: depth - 0.1,
        eaves,
        pitch: 34,
        over: 0.5,
        overEnd: 0.45,
        row: plain ? 1.4 : 0.66,
        width: plain ? 2.4 : 1.02,
        wall: ["limewash", 4.4]
    })
    chimney(mesh, random, -width / 2 + 1.2, roof.top - 0.9, -0.9, roof.top + 0.8, {courses: 3})

    const bay = (2 * half) / BAYS
    if (open) {
        // the middle bay is the way in; each other has its stall
        columns.slice(0, BAYS).forEach((x, at) => {
            if (at === Math.floor(BAYS / 2) || plain) return
            stall(mesh, random, x + bay / 2, front - 0.62, bay - 0.5, at * 2)
        })
        awning(mesh, -half - 0.1, half + 0.1, PLATE - 0.02, PLATE - 0.62, front + 0.16, 1.15)
        for (const x of [columns[0], columns[2], columns[3], columns[5]])
            mesh.beam([x, PLATE - 1.0, front + 0.12], [x, PLATE - 0.62, front + 1.24], 0.05, 0.05, "iron")
        // a basket and a churn beside the way in
        if (!plain) {
            mesh.cylinder(columns[2] - 0.1, 0, front + 0.62, 0.24, 0.4, 8, ["straw", 4], {
                topRadius: 0.32,
                topPaint: ["straw", 2]
            })
            mesh.cylinder(columns[3] + 0.42, 0, front + 0.55, 0.2, 0.5, 8, ["iron", 6], {topRadius: 0.13})
        }
    } else {
        // the bays are boarded up to a man's height, and the canvas is rolled on its rail
        columns.slice(0, BAYS).forEach(x => {
            mesh.group(() => {
                mesh.translate(0, 0, front)
                mesh.planks(x + 0.13, x + bay - 0.13, 0.1, 1.9, 0.02, 6, ["bark", 3.6], random)
                mesh.box(x + bay / 2, 1.82, 0, bay - 0.26, 0.12, 0.12, ["bark", 5])
            })
        })
        mesh.beam([-half, PLATE - 0.42, front + 0.24], [half, PLATE - 0.42, front + 0.24], 0.24, 0.24, ["limewash", 3.4])
    }
    const {triangles, ...arrays} = mesh.toArrays()
    return {
        ...arrays,
        triangles,
        door: {at: [0, 0.1, depth / 2], width: bay - 0.3, height: 2.4, facing: [0, 0, 1]},
        footprint: [width, depth],
        eaves,
        ridgeAt: [0, roof.top - 0.13, 0],
        top: roof.top
    }
}
