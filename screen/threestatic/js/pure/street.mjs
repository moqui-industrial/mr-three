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
// What stands in the streets and the gardens: the works wall, the fountain, the map table with its swallow, the notice board, goods on the
// landing, a boat, fences and beds, and what waits on a doorstep. Each stands on the origin with its front to +z.
import {lay} from "./ground.mjs"
import {Mesh, meshOf, randomOf} from "./mesh.mjs"
import {LAMP} from "./palette.mjs"
import {masonry} from "./parts.mjs"
import {crown} from "./nature.mjs"

const TIMBER = "doorBlue"
const SLATE = "roofSlate"
const flat = {up: [0, 0, 1]}

// ---- the works wall ----

/** How high an arch is at its middle, and the wall over it. */
const CROWN = 3.9
const OVER = 5.3

/**
 * A wall of slate from one end to the other of a line along x, with an arch at each of `arches` ({x, width}).
 * spec: from, to, height (3), arches, shut (their leaves are closed), seed. Returns the arrays; +z is one of its two faces, which are
 * alike.
 */
export function buildWorksWall({from, to, height = 3, arches = [], shut = false, seed = 1, plain = false}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    const thick = 0.9
    const shade = () => 4 + random.pick([-0.9, -0.4, 0, 0.4, 0.9])
    const side = (draw, x0, x1) => {
        draw(x0, x1)
        mesh.group(() => {
            mesh.rotateY(Math.PI)
            draw(-x1, -x0)
        })
    }
    const face = (x0, x1, y0, y1, holes = []) =>
        side(
            (a, b) =>
                mesh.group(() => {
                    mesh.translate(0, 0, thick / 2)
                    mesh.panel(a, b, y0, y1, 0, [SLATE, ([, y]) => 3 + Math.min(1, y / 1.6)])
                    if (!plain)
                        masonry(mesh, random, {
                            x0: a + 0.05,
                            x1: b - 0.05,
                            y0,
                            y1,
                            role: SLATE,
                            part: 0.5,
                            shades: [-0.9, -0.4, 0.5, 1],
                            course: 0.46,
                            stone: 1.05,
                            holes
                        })
                }),
            x0,
            x1
        )
    const merlons = (x0, x1, y) => {
        const count = Math.max(1, Math.round((x1 - x0) / 1.5))
        mesh.box((x0 + x1) / 2, y, 0, x1 - x0, 0.16, thick + 0.18, [SLATE, 5], {skip: "bottom"})
        for (let at = 0; at < count; at++)
            mesh.box(
                x0 + ((x1 - x0) * (at + 0.5)) / count,
                y + 0.16,
                0,
                ((x1 - x0) / count) * 0.58,
                0.5 + random.around(0, 0.04),
                thick,
                [SLATE, shade()],
                {skip: "bottom", chamfer: plain ? 0 : 0.05}
            )
    }
    const ends = arches.map(({x, width}) => [x - width / 2 - 1.15, x + width / 2 + 1.15])
    let left = from
    for (const [a, b] of [...ends, [to, to]]) {
        if (a > left + 0.1) {
            face(left, a, 0, height)
            merlons(left, a, height)
            const piers = Math.floor((a - left) / 7)
            for (let at = 1; at <= piers; at++) {
                const x = left + ((a - left) * at) / (piers + 1)
                mesh.box(x, 0, 0, 0.95, height - 0.5, thick + 0.7, [SLATE, shade() - 0.3], {skip: "bottom", taper: [0.06, 0.16]})
            }
        }
        left = b
    }
    for (const x of [from, to]) mesh.box(x, 0, 0, 1.3, height + 0.9, 1.4, [SLATE, 4.4], {skip: "bottom", chamfer: 0.12})
    for (const {x, width} of arches) archAt(mesh, random, x, width, thick, {shut, face: side, plain})
    return mesh.toArrays()
}

/** An arch with its two piers, the wall over it, a ring of ironstone round the opening, and two leaves that stand open or shut. */
function archAt(mesh, random, x, width, thick, {shut, plain}) {
    const half = width / 2
    const spring = CROWN - half * 0.82
    const rise = CROWN - spring
    const steps = plain ? 6 : 10
    const curve = Array.from({length: steps + 1}, (_, at) => {
        const angle = Math.PI - (at * Math.PI) / steps
        return [Math.cos(angle) * half, spring + Math.sin(angle) * rise]
    })
    const deep = thick / 2 + 0.16
    mesh.at(x, 0, 0, 0, () => {
        for (const way of [-1, 1]) {
            mesh.box(way * (half + 0.58), 0, 0, 1.16, OVER, deep * 2, [SLATE, ([, y]) => 3.4 + y * 0.16], {skip: "bottom"})
            for (let course = 0; course < 7; course++)
                mesh.box(way * (half + 0.58 + (course % 2 ? 0.02 : 0.05)), course * 0.74, 0, course % 2 ? 0.9 : 1.2, 0.7, deep * 2 + 0.1, [SLATE, 4 + random.pick([-0.7, 0, 0.7])], {skip: "bottom"}) // prettier-ignore
            mesh.box(way * (half + 0.58), OVER, 0, 1.4, 0.2, deep * 2 + 0.24, [SLATE, 5.2])
            mesh.box(way * (half + 0.58), OVER + 0.2, 0, 1.1, 0.75, deep * 2, [SLATE, 4.6], {taper: 0.12, chamfer: 0.08})
            // a lamp on each pier looks at the way through
            mesh.box(way * (half + 0.02), 3.2, 0, 0.2, 0.34, 0.24, LAMP)
            mesh.box(way * (half + 0.02), 3.54, 0, 0.3, 0.1, 0.34, "iron")
            mesh.box(way * (half + 0.02), 3.12, 0, 0.26, 0.08, 0.3, "iron")
        }
        // the wall over the opening, both faces and its underside
        for (let at = 0; at < steps; at++) {
            const [a, b] = [curve[at], curve[at + 1]]
            const paint = [SLATE, 4 + random.around(0, 0.5)]
            mesh.face([[a[0], a[1], deep - 0.05], [b[0], b[1], deep - 0.05], [b[0], OVER, deep - 0.05], [a[0], OVER, deep - 0.05]], paint) // prettier-ignore
            mesh.face([[b[0], b[1], 0.05 - deep], [a[0], a[1], 0.05 - deep], [a[0], OVER, 0.05 - deep], [b[0], OVER, 0.05 - deep]], paint) // prettier-ignore
            mesh.face(
                [
                    [a[0], a[1], -deep],
                    [b[0], b[1], -deep],
                    [b[0], b[1], deep],
                    [a[0], a[1], deep]
                ],
                ["ironstone", 3]
            )
            const out = ([px, py], more) => [px * (1 + more / half), spring + (py - spring) * (1 + more / rise)]
            const more = 0.42 + (at % 2) * 0.07
            for (const way of [1, -1]) {
                const stone = [a, b, out(b, more), out(a, more)].map(([px, py]) => [px, py, way * (deep + 0.08)])
                mesh.face(way > 0 ? stone : stone.reverse(), ["ironstone", 4 + (at % 2) * 0.9 + random.around(0, 0.3)])
            }
        }
        const count = Math.max(2, Math.round(width / 1.2))
        mesh.box(0, OVER, 0, width, 0.18, deep * 2, [SLATE, 5])
        for (let at = 0; at < count; at++)
            mesh.box(-half + (width * (at + 0.5)) / count, OVER + 0.18, 0, 0.62, 0.5, deep * 2 - 0.12, [SLATE, 4 + random.around(0, 0.7)], {skip: "bottom", chamfer: 0.05}) // prettier-ignore
        // the leaves: folded back against the piers, or shut
        for (const way of [-1, 1])
            mesh.at(way * (half - 0.04), 0, shut ? 0 : -deep, shut ? 0 : way * -1.45, () => {
                const wide = half - 0.06
                const [x0, x1] = way > 0 ? [-wide, 0] : [0, wide]
                const count = plain ? 3 : 7
                const top = at => spring + Math.sqrt(Math.max(0, 1 - ((at + way * half) / half) ** 2)) * rise - 0.08
                for (const back of [false, true])
                    mesh.group(() => {
                        if (back) mesh.rotateY(Math.PI)
                        const [a, b] = back ? [-x1, -x0] : [x0, x1]
                        mesh.planks(a, b, 0.1, at => top(back ? -at : at), 0.05, count, ["oakDark", 4.4], random)
                        for (const y of [0.5, 1.7]) mesh.panel(a, b, y, y + 0.16, 0.075, ["iron", 4])
                    })
                mesh.box((x0 + x1) / 2, 0.05, 0, wide, 0.12, 0.12, ["oakDark", 5])
                // the edges, or one would look in between its two faces
                for (const [x, way] of [[x0, -1], [x1, 1]])
                    mesh.faceTo([[x, 0.1, 0.05], [x, 0.1, -0.05], [x, top(x), -0.05], [x, top(x), 0.05]], [way, 0, 0], ["oakDark", 4]) // prettier-ignore
                for (let at = 0; at < count; at++) {
                    const [a, b] = [at, at + 1].map(part => x0 + (wide * part) / count)
                    mesh.face([[a, top(a), 0.05], [b, top(b), 0.05], [b, top(b), -0.05], [a, top(a), -0.05]], ["oakDark", 5]) // prettier-ignore
                }
            })
    })
}

// ---- the square ----

/** The fountain: an eight-sided basin of ironstone under a small roof on four posts, with water that falls from a bowl in its middle. */
export function buildFountain({seed = 1} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    const sides = 8
    const ring = (radius, y) => Array.from({length: sides}, (_, at) => {
        const angle = ((at + 0.5) * 2 * Math.PI) / sides
        return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
    }) // prettier-ignore
    // a step round it, then two courses of stones and a coping
    mesh.loft([ring(2.25, 0), ring(2.22, 0.13)], ["stone", 4], {topPaint: ["stone", 5.4]})
    for (const [course, low, high] of [
        [0, 0.13, 0.45],
        [1, 0.45, 0.76]
    ])
        for (let at = 0; at < sides * 2; at++) {
            const [a, b] = [at, at + 1].map(step => ((step + course * 0.5) * Math.PI) / sides)
            const radius = 1.6 + random.around(0, 0.02)
            const point = (angle, y) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
            mesh.face([point(a, low), point(b, low), point(b, high), point(a, high)], ["ironstone", 4.2 + random.around(0, 1)])
        }
    mesh.loft([ring(1.74, 0.76), ring(1.74, 0.9)], ["ironstone", 5.6], {top: false})
    const [outer, inner] = [ring(1.74, 0.9), ring(1.32, 0.9)]
    outer.forEach((point, at) =>
        mesh.face([point, outer[(at + 1) % sides], inner[(at + 1) % sides], inner[at]], ["ironstone", 6])
    )
    const wall = ring(1.32, 0.5)
    inner.forEach((point, at) => mesh.face([point, inner[(at + 1) % sides], wall[(at + 1) % sides], wall[at]], ["ironstone", 3]))
    mesh.face(ring(1.4, 0.66), ["water", ([x]) => 5 + x * 0.8])
    // the pillar and its bowl
    mesh.cylinder(0, 0.5, 0, 0.24, 0.8, 8, ["stone", 5], {topRadius: 0.17})
    mesh.group(() =>
        mesh.translate(0, 1.26, 0).lathe(
            [
                [0.16, 0],
                [0.5, 0.17],
                [0.56, 0.24]
            ],
            8,
            ["stone", 5.6],
            {bottom: true, topPaint: ["water", 6]}
        )
    )
    for (let at = 0; at < 4; at++)
        mesh.at(0, 0, 0, (at * Math.PI) / 2 + Math.PI / 4, () => {
            const fall = [
                [0.54, 1.49],
                [0.7, 1.42],
                [0.8, 1.1],
                [0.84, 0.66]
            ]
            for (let part = 1; part < fall.length; part++)
                mesh.beam([0, fall[part - 1][1], fall[part - 1][0]], [0, fall[part][1], fall[part][0]], 0.12, 0.05, ["foam", 5.4], {skip: "top bottom"}) // prettier-ignore
            mesh.group(() => mesh.translate(0, 0.665, 0.86).face(diamond(0.24), ["foam", 6]))
        })
    // the roof
    for (const [x, z] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1]
    ]) {
        mesh.box(x * 1.06, 0.88, z * 1.06, 0.17, 1.72, 0.17, [TIMBER, 4], {skip: "bottom top"})
        for (const [dx, dz] of [
            [-x, 0],
            [0, -z]
        ])
            mesh.beam([x * 1.06, 2.12, z * 1.06], [x * 1.06 + dx * 0.5, 2.56, z * 1.06 + dz * 0.5], 0.12, 0.12, [TIMBER, 5], {skip: "top bottom"}) // prettier-ignore
    }
    for (const way of [-1, 1]) {
        mesh.beam([-1.3, 2.62, way * 1.06], [1.3, 2.62, way * 1.06], 0.17, 0.17, [TIMBER, 5])
        mesh.beam([way * 1.06, 2.62, -1.3], [way * 1.06, 2.62, 1.3], 0.17, 0.17, [TIMBER, 4.6])
    }
    const rows = 3
    for (let side = 0; side < 4; side++)
        mesh.at(0, 0, 0, (side * Math.PI) / 2, () => {
            for (let row = 0; row < rows; row++) {
                const reach = part => 1.66 * (1 - part) + 0.05
                // each row runs on under the next
                const [low, high] = [row / rows, Math.min(1, (row + 1.18) / rows)]
                const y = part => 2.6 + part * 1.12
                const slates = rows - row + 1
                for (let slate = 0; slate < slates; slate++) {
                    const cut = (part, at) => ((at / slates) * 2 - 1) * (reach(part) + 0.02)
                    mesh.face(
                        [
                            [cut(low, slate), y(low) + 0.05, reach(low) + 0.05],
                            [cut(low, slate + 1), y(low) + 0.05, reach(low) + 0.05],
                            [cut(high, slate + 1), y(high), reach(high)],
                            [cut(high, slate), y(high), reach(high)]
                        ],
                        ["roofOchre", 4.4 + random.around(0, 0.9)]
                    )
                }
                mesh.face(
                    [
                        [-reach(low) - 0.03, y(low) - 0.02, reach(low) - 0.05],
                        [reach(low) + 0.03, y(low) - 0.02, reach(low) - 0.05],
                        [reach(low) + 0.03, y(low) + 0.05, reach(low) + 0.05],
                        [-reach(low) - 0.03, y(low) + 0.05, reach(low) + 0.05]
                    ],
                    ["roofOchre", 2.6]
                )
            }
        })
    mesh.face([[-1.6, 2.64, -1.6], [1.6, 2.64, -1.6], [1.6, 2.64, 1.6], [-1.6, 2.64, 1.6]], ["oakDark", 3]) // prettier-ignore
    mesh.cylinder(0, 3.68, 0, 0.1, 0.3, 6, ["brass", 5], {topRadius: 0.03})
    return mesh.toArrays()
}
const diamond = radius => [
    [0, 0, radius],
    [radius * 0.7, 0, 0],
    [0, 0, -radius],
    [-radius * 0.7, 0, 0]
]

/** A signpost with three fingers that point to the streets. */
export function buildFingerpost() {
    return meshOf(mesh => {
        mesh.box(0, 0, 0, 0.3, 0.2, 0.3, ["stone", 4], {skip: "bottom"})
        mesh.box(0, 0.2, 0, 0.13, 2.6, 0.13, ["doorBlue", 4], {skip: "bottom", taper: 0.01, chamfer: 0.03})
        const right = [[-0.12, 0], [0.9, 0], [1.08, 0.13], [0.9, 0.26], [-0.12, 0.26]] // prettier-ignore
        const left = right.map(([x, y]) => [-x, y]).reverse()
        for (const [y, turn, shape] of [
            [2.36, 0.3, right],
            [2.03, -0.25, left],
            [1.7, 0.75, right]
        ])
            mesh.at(0, y, 0, turn, () => mesh.translate(0, 0, 0.07).extrude(shape, 0.05, ["paper", 4], {side: ["oak", 4]}))
    })
}

/** The notice board: a wide board with papers on it under a small slope of slates. */
export function buildNoticeBoard({seed = 1} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    for (const x of [-1, 1]) {
        mesh.box(x, 0, 0, 0.16, 2.25, 0.16, [TIMBER, 4], {skip: "bottom top"})
        mesh.box(x, 0, 0, 0.3, 0.2, 0.3, ["stone", 4], {skip: "bottom"})
    }
    mesh.box(0, 0.85, 0, 1.9, 1.2, 0.1, ["oakDark", 4], {faces: {front: ["oak", 4.4], back: ["oak", 4]}})
    mesh.box(0, 0.78, 0, 2.1, 0.1, 0.2, [TIMBER, 5])
    for (const turn of [0, Math.PI])
        mesh.at(0, 0, 0, turn, () => {
            for (const [x, y, wide, high, role, shade] of [
                [-0.62, 1.2, 0.46, 0.62, "paper", 6],
                [-0.1, 1.4, 0.4, 0.46, "straw", 6],
                [-0.12, 0.96, 0.42, 0.34, "paper", 5],
                [0.38, 1.06, 0.44, 0.74, "paper", 6],
                [0.74, 1.3, 0.22, 0.32, "clothRed", 6]
            ])
                mesh.group(() => {
                    mesh.translate(x, y, 0.066).rotateZ(random.around(0, 0.05))
                    mesh.panel(-wide / 2, wide / 2, 0, high, 0, [role, shade])
                    for (let line = 0; line < 3; line++)
                        mesh.panel(-wide * 0.34, wide * random.between(0.12, 0.34), high * (0.72 - line * 0.2) - 0.02, high * (0.72 - line * 0.2) + 0.02, 0.008, ["ink", 5]) // prettier-ignore
                    mesh.box(0, high - 0.05, 0.01, 0.05, 0.05, 0.03, "brass", {skip: "back"})
                })
        })
    for (const way of [-1, 1])
        for (let slate = 0; slate < 4; slate++) {
            const [a, b] = [-1.32 + slate * 0.66, -0.66 + slate * 0.66]
            const slope = [[a, 2.14, way * 0.46], [b, 2.14, way * 0.46], [b, 2.52, 0], [a, 2.52, 0]] // prettier-ignore
            mesh.faceTo(slope, [0, 1, 0], ["roofOchre", 4.4 + random.around(0, 0.8)])
            mesh.faceTo(slope, [0, -1, 0], ["oakDark", 3])
        }
    return mesh.toArrays()
}

/** The table by the gate with the plan of the town on it, tilted to whoever comes in: its streets, the square, the river, and the houses as
 *  low blocks, those of the works in slate. The brass swallow sits on its edge. */
export function buildMapTable({seed = 1, town}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    for (const x of [-0.72, 0.72]) {
        mesh.box(x, 0, 0.1, 0.13, 0.86, 0.13, ["oakDark", 4], {skip: "bottom top"})
        mesh.box(x, 0, -0.3, 0.13, 1.12, 0.13, ["oakDark", 4], {skip: "bottom top"})
        mesh.box(x, 0, -0.1, 0.17, 0.1, 0.72, ["oakDark", 5], {skip: "bottom"})
    }
    mesh.beam([-0.72, 0.42, -0.1], [0.72, 0.42, -0.1], 0.09, 0.09, ["oakDark", 5])
    mesh.group(() => {
        mesh.translate(0, 1.02, -0.08).rotateX(0.46)
        mesh.box(0, 0, 0, 2, 0.09, 1.2, ["oak", 4])
        for (const [x, z, w, d] of [
            [0, 0.57, 2.04, 0.08],
            [0, -0.57, 2.04, 0.08],
            [0.98, 0, 0.08, 1.2],
            [-0.98, 0, 0.08, 1.2]
        ])
            mesh.box(x, 0.03, z, w, 0.12, d, ["brass", 5])
        lay(mesh, [[-SHEET[0], SHEET[1]], SHEET, [SHEET[0], -SHEET[1]], [-SHEET[0], -SHEET[1]]], 0.095, ["paper", 5]) // prettier-ignore
        drawTable(mesh, random, town)
    })
    return mesh.toArrays()
}

/** Half of the paper on the map table, in metres. */
const SHEET = [0.94, 0.54]
/** The town on the table's paper, north up, as large as it has room. */
function drawTable(mesh, random, {houses, streets, squares, water}) {
    const boxes = houses.map(({box}) => box),
        [low, high] = [["min", Math.min], ["max", Math.max]].map(([end, pick]) => [0, 1].map(axis => pick(...boxes.map(box => box[end][axis])))), // prettier-ignore
        middle = low.map((value, axis) => (value + high[axis]) / 2),
        scale = Math.min(...SHEET.map((half, axis) => (half - 0.05) / ((high[axis] - low[axis]) / 2)))
    const spot = at => at.map((value, axis) => (value - middle[axis]) * scale)
    // the part of a line that is on the paper, so far from its edges, or null
    const within = (a, b, margin) => {
        let [from, to] = [0, 1]
        for (const axis of [0, 1])
            for (const way of [-1, 1]) {
                const edge = SHEET[axis] - margin - a[axis] * way,
                    goes = (b[axis] - a[axis]) * way
                if (goes > 0) to = Math.min(to, edge / goes)
                else if (goes < 0) from = Math.max(from, edge / goes)
                else if (edge < 0) return null
            }
        return from < to ? [from, to].map(part => a.map((value, axis) => value + (b[axis] - value) * part)) : null
    }
    // a line of the plan as a band
    const band = (line, width, y, paint) => {
        const points = line.map(spot)
        for (let at = 1; at < points.length; at++) {
            const piece = within(points[at - 1], points[at], width / 2 + 0.01)
            if (!piece) continue
            const [[ax, az], [bx, bz]] = piece,
                long = Math.hypot(bx - ax, bz - az) || 1,
                [nx, nz] = [((bz - az) / long) * (width / 2), ((ax - bx) / long) * (width / 2)]
            lay(mesh, [[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax + nx, az + nz]], y, paint) // prettier-ignore
        }
    }
    for (const {line, width} of water) if (width > 3) band(line, width * scale * 1.6, 0.099, ["water", 5])
    for (const {line} of streets) band(line, 0.045, 0.1, ["straw", 4])
    const [square] = squares
    if (square) lay(mesh, square.area.map(spot), 0.104, ["straw", 5])
    for (const {at, box, app, district} of houses) {
        if (!app) continue
        const [x, z] = spot(at),
            [w, d] = [0, 1].map(axis => (box.max[axis] - box.min[axis]) * scale * 1.05)
        mesh.box(x, 0.1, z, w, 0.05, d, [district === "works" ? SLATE : "roofOchre", 4.6 + random.around(0, 0.6)], {
            skip: "bottom"
        })
    }
}

/** The brass swallow: wings half open, a forked tail, on a small post. */
export function buildSwallow() {
    const mesh = new Mesh()
    mesh.box(0, 0, 0, 0.13, 1.22, 0.13, ["oakDark", 4], {skip: "bottom"})
    mesh.box(0, 1.22, 0, 0.26, 0.07, 0.26, ["oakDark", 5.4])
    mesh.group(() => {
        mesh.translate(0, 1.44, 0).scale(1.25).rotateX(-0.25)
        mesh.group(() =>
            mesh.rotateX(Math.PI / 2).lathe(
                [
                    [0.015, -0.24],
                    [0.085, -0.08],
                    [0.1, 0.06],
                    [0.05, 0.2]
                ],
                7,
                ["brass", 5]
            )
        )
        mesh.box(0, 0.0, 0.22, 0.12, 0.12, 0.13, ["brass", 6], {taper: 0.02})
        mesh.beam([0, 0.05, 0.27], [0, 0.03, 0.4], 0.05, 0.04, ["ink", 4], {taper: 0.02})
        for (const way of [-1, 1]) {
            const wing = [[way * 0.07, 0.04, 0.12], [way * 0.07, 0.05, -0.1], [way * 0.3, 0.2, -0.34], [way * 0.36, 0.24, -0.08]] // prettier-ignore
            const tail = [[way * 0.01, 0, -0.2], [way * 0.06, 0, -0.2], [way * 0.17, 0.03, -0.5]] // prettier-ignore
            for (const points of [wing.slice(0, 3), [wing[0], wing[2], wing[3]], tail]) {
                mesh.faceTo(points, [0, 1, 0], ["brass", 5.8])
                mesh.faceTo(points, [0, -1, 0], ["brass", 4])
            }
            mesh.box(way * 0.05, -0.17, 0, 0.02, 0.12, 0.02, ["iron", 4])
        }
    })
    return mesh.toArrays()
}

// ---- the landing ----

const crateAt = (mesh, random, x, y, z, size, turn = 0) =>
    mesh.at(x, y, z, turn, () => {
        const [w, h, d] = [size, size * 0.78, size * 0.86]
        mesh.box(0, 0, 0, w, h, d, ["straw", 3.4 + random.around(0, 0.7)], {skip: "bottom"})
        for (const level of [0.06, 0.7])
            mesh.box(0, h * level, 0, w + 0.05, h * 0.2, d + 0.05, ["oak", 4 + random.around(0, 0.5)], {skip: "bottom"})
    })
const barrelAt = (mesh, x, z, scale = 1, y = 0) =>
    mesh.at(x, y, z, x * 3, () => {
        mesh.scale(scale)
        mesh.lathe(
            [
                [0.25, 0],
                [0.33, 0.22],
                [0.35, 0.42],
                [0.33, 0.64],
                [0.26, 0.86]
            ],
            9,
            ["oak", 4],
            {
                topPaint: ["oakDark", 5],
                paints: [
                    ["oak", 3.4],
                    ["oak", 4.4],
                    ["oak", 4.8],
                    ["oak", 4]
                ]
            }
        )
        for (const y of [0.17, 0.6]) mesh.cylinder(0, y, 0, 0.345, 0.07, 9, ["iron", 4], {top: false})
    })
const sackAt = (mesh, random, x, z, y = 0, turn = 0) =>
    mesh.at(x, y, z, turn, () =>
        mesh.lathe(
            [
                [0.24, 0],
                [0.32, 0.16],
                [0.28, 0.42],
                [0.1, 0.58],
                [0.15, 0.68]
            ],
            7,
            ["limewash", 3.2 + random.around(0, 0.5)],
            {
                paints: [
                    ["limewash", 2.6],
                    ["limewash", 3.4],
                    ["limewash", 4],
                    ["limewash", 3]
                ]
            }
        )
    )

/** Goods on a quay. kind: "crates", "barrels" or "sacks". */
export function buildGoods({kind = "crates", seed = 1} = {}) {
    const random = randomOf(seed)
    return meshOf(mesh => {
        if (kind === "crates") {
            crateAt(mesh, random, -0.5, 0, 0.1, 0.86, 0.08)
            crateAt(mesh, random, 0.48, 0, -0.06, 0.78, -0.16)
            crateAt(mesh, random, -0.12, 0.66, 0, 0.7, 0.3)
            crateAt(mesh, random, 0.1, 0, 0.82, 0.56, 0.5)
        } else if (kind === "barrels") {
            barrelAt(mesh, -0.42, 0)
            barrelAt(mesh, 0.36, -0.1)
            barrelAt(mesh, 0.02, 0.62, 0.86)
        } else {
            sackAt(mesh, random, -0.4, 0, 0, 0.3)
            sackAt(mesh, random, 0.3, -0.1, 0, 1.4)
            sackAt(mesh, random, 0, 0.5, 0, 2.2)
            sackAt(mesh, random, -0.05, 0.02, 0.5, 0.8)
        }
    })
}

/** A bollard for a boat's rope. */
export const bollardAt = (mesh, x, y, z) => {
    mesh.cylinder(x, y, z, 0.17, 0.62, 7, ["oakDark", 4], {topRadius: 0.15})
    mesh.cylinder(x, y + 0.62, z, 0.21, 0.14, 7, ["oakDark", 5.6], {topRadius: 0.17})
}

/** A flat-bottomed boat for goods, its bow to +z, that floats with its waterline at the origin. */
export function buildBoat({seed = 1} = {}) {
    const random = randomOf(seed)
    return meshOf(mesh => {
        const line = (wide, y, bow, stern) => [[wide, y, stern], [wide, y, bow - 1.3], [wide * 0.55, y + 0.1, bow - 0.35], [0, y + 0.16, bow], [-wide * 0.55, y + 0.1, bow - 0.35], [-wide, y, bow - 1.3], [-wide, y, stern]] // prettier-ignore
        const [low, high, inner] = [line(0.72, -0.3, 2.7, -2.5), line(1, 0.5, 3.1, -2.8), line(0.86, 0.5, 2.86, -2.62)]
        const floor = line(0.7, 0.02, 2.5, -2.4)
        const count = low.length
        for (let at = 0; at + 1 < count; at++) {
            mesh.face([low[at + 1], low[at], high[at], high[at + 1]], [TIMBER, 4 + (at % 2) * 0.5])
            mesh.face([high[at + 1], high[at], inner[at], inner[at + 1]], ["straw", 5])
            mesh.face([inner[at + 1], inner[at], floor[at], floor[at + 1]], ["oak", 3])
        }
        mesh.face([low[0], low[count - 1], high[count - 1], high[0]], [TIMBER, 3.6])
        mesh.face([high[0], high[count - 1], inner[count - 1], inner[0]], ["straw", 5])
        mesh.face([inner[0], inner[count - 1], floor[count - 1], floor[0]], ["oak", 3.4])
        mesh.faceTo(floor, [0, 1, 0], ["oak", 4])
        for (const z of [-1.6, 0.2]) mesh.box(0, 0.32, z, 1.76, 0.07, 0.34, ["oak", 5.4])
        crateAt(mesh, random, 0.05, 0.02, -0.75, 0.8, 0.1)
        sackAt(mesh, random, -0.3, 1.1, 0.02)
        sackAt(mesh, random, 0.32, 1.0, 0.02, 2)
        mesh.beam([0.5, 0.56, -2.4], [0.7, 0.62, 1.7], 0.07, 0.07, ["straw", 4])
    })
}

// ---- gardens ----

/** A low fence of posts and two rails along x, from x0 to x1 in the current group. */
export function fence(mesh, random, x0, x1, {high = 0.85, ends = true} = {}) {
    const count = Math.max(1, Math.round((x1 - x0) / 1.9))
    for (let at = ends ? 0 : 1; at <= (ends ? count : count - 1); at++) {
        const x = x0 + ((x1 - x0) * at) / count
        mesh.box(x, 0, 0, 0.13, high + random.around(0, 0.04), 0.13, ["oak", 4 + random.around(0, 0.6)], {
            skip: "bottom",
            taper: 0.015
        })
    }
    for (const y of [0.32, 0.64])
        mesh.beam([x0, y + random.around(0, 0.02), 0.02], [x1, y + random.around(0, 0.02), 0.02], 0.05, 0.1, ["oak", 5], {
            skip: "top bottom"
        })
}

/** What a bed can grow: each draws one plant at the origin. */
const CROPS = [
    (mesh, random) => {
        // a cabbage
        const radius = random.between(0.17, 0.22)
        mesh.lathe([[radius * 0.5, 0], [radius, radius * 0.5], [radius * 0.7, radius * 1.1], [0.01, radius * 1.25]], 6, ["leaf", 5], {top: false, paints: [["leafDark", 4], ["leaf", 5.4], ["grass", 6]], turn: random.between(0, 1)}) // prettier-ignore
    },
    (mesh, random) => {
        // carrots or beet: a tuft over a shoulder of color
        mesh.cylinder(0, 0, 0, 0.07, 0.06, 5, [random.chance(0.5) ? "roofOchre" : "clothRed", 5])
        for (let at = 0; at < 3; at++) {
            const angle = at * 2.1 + random.between(0, 1)
            mesh.beam([0, 0.04, 0], [Math.sin(angle) * 0.14, 0.3, Math.cos(angle) * 0.14], 0.12, 0.03, ["leaf", 5 + at * 0.5], {taper: 0.03, skip: "bottom"}) // prettier-ignore
        }
    },
    (mesh, random) => {
        // a bean on its pole
        mesh.beam([0, 0, 0], [random.around(0, 0.05), 1.35, 0], 0.04, 0.04, ["straw", 4], {skip: "bottom"})
        mesh.lathe([[0.05, 0.1], [0.17, 0.45], [0.13, 0.95], [0.02, 1.25]], 5, ["leaf", 4.6], {top: false, paints: [["leafDark", 4], ["leaf", 4.6], ["leaf", 6]], turn: random.between(0, 1)}) // prettier-ignore
    }
]

/** A kitchen garden in a low fence with a gap at its front (+z): beds of vegetables, a path, a water butt.
 *  spec: width, depth, seed. */
export function buildGarden({width = 8, depth = 6, seed = 1, plain = false} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    const [w, d] = [width / 2 - 0.15, depth / 2 - 0.15]
    mesh.at(0, 0, -d, 0, () => fence(mesh, random, -w, w))
    mesh.at(-w, 0, 0, Math.PI / 2, () => fence(mesh, random, -d, d, {ends: false}))
    mesh.at(w, 0, 0, Math.PI / 2, () => fence(mesh, random, -d, d, {ends: false}))
    mesh.at(0, 0, d, 0, () => {
        fence(mesh, random, -w, -0.65)
        fence(mesh, random, 0.65, w)
    })
    mesh.face([[-0.55, 0.015, d + 0.2], [0.55, 0.015, d + 0.2], [0.55, 0.015, 0.4 - d], [-0.55, 0.015, 0.4 - d]], ["road", ([, , z]) => 4.6 + z * 0.1]) // prettier-ignore
    const rows = Math.max(2, Math.floor((2 * d - 0.7) / 1.25))
    for (const way of [-1, 1])
        for (let row = 0; row < rows; row++) {
            const long = w - 1.15
            const [x, z] = [way * (0.75 + long / 2), -d + 0.85 + (row * (2 * d - 1.7)) / (rows - 1)]
            mesh.box(x, 0, z, long, 0.16, 0.82, ["bark", 2.6], {skip: "bottom", taper: 0.08, random, uneven: 0.03})
            if (plain) continue
            const crop = CROPS[(row + (way > 0 ? 1 : 0) + seed) % 3]
            const count = Math.round(long / 0.55)
            for (let at = 0; at < count; at++)
                mesh.at(x - long / 2 + (long * (at + 0.5)) / count + random.around(0, 0.04), 0.14, z + random.around(0, 0.08), 0, () => crop(mesh, random)) // prettier-ignore
        }
    barrelAt(mesh, -w + 0.55, -d + 0.45, 0.9)
    return mesh.toArrays()
}

/** A tub of ironstone with a small bush or flowers in it. */
export function buildPlanter({flowers = "paper", seed = 1} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    mesh.box(0, 0, 0, 0.86, 0.5, 0.86, ["ironstone", 4], {skip: "bottom", taper: -0.05, random, uneven: 0.01})
    mesh.box(0, 0.48, 0, 1.04, 0.1, 1.04, ["ironstone", 5.4], {})
    const tops = crown(mesh, random, {
        at: [0, 0.94, 0],
        size: [0.58, 0.56, 0.58],
        count: 10,
        clump: 0.5,
        flat: -0.3,
        tone: 0.1,
        fresh: true
    })
    if (flowers)
        for (let at = 0; at < 10 && tops.length; at++) {
            const [spot] = tops.splice(Math.floor(random.next() * tops.length), 1)
            mesh.at(...spot, random.between(0, 6), () => mesh.rotateX(0.5).lathe([[0, -0.03], [0.075, 0], [0, 0.05]], 4, [flowers, 5.4])) // prettier-ignore
        }
    return mesh.toArrays()
}

// ---- what waits at a door ----

/** How many parcels stand for a count: none, one, two to five, more. */
export const parcelsOf = count => (!(count > 0) ? 0 : count === 1 ? 1 : count <= 5 ? 2 : 3)

/** A doorstep basket with its parcels, or the folded trestle that says its reading failed. mark: what markOf (map.mjs) gives. */
export function drawBasket(mesh, {count = 0, failed = false, stale = false} = {}, seed = 1) {
    const random = randomOf(seed)
    if (failed) {
        // two frames that lean together, folded, with a wrench hung on them
        for (const way of [-1, 1])
            mesh.group(() => {
                mesh.rotateX(way * 0.13)
                for (const x of [-0.36, 0.36]) mesh.box(x, 0, way * 0.1, 0.08, 1.05, 0.07, ["oak", 5], {skip: "bottom"})
                for (const y of [0.3, 0.92]) mesh.box(0, y, way * 0.1, 0.8, 0.09, 0.07, ["oak", 4.4])
            })
        mesh.group(() => {
            mesh.translate(0, 0.56, 0.24).rotateZ(0.7)
            mesh.box(0, -0.26, 0, 0.09, 0.44, 0.05, ["iron", 6])
            mesh.ring(0.07, 0.15, 0.05, 8, ["iron", 6], {from: -0.9, to: 4.0})
        })
        return
    }
    // a wide basket with a woven rim and a handle over it
    mesh.lathe([[0.34, 0], [0.43, 0.2], [0.47, 0.4]], 10, ["straw", 4], {topPaint: ["oakDark", 3], paints: [["straw", 3], ["straw", 4.4]]}) // prettier-ignore
    mesh.lathe(
        [
            [0.51, 0.36],
            [0.51, 0.44],
            [0.44, 0.44]
        ],
        10,
        ["straw", 6],
        {top: false}
    )
    const arch = Array.from({length: 7}, (_, at) => {
        const angle = (at * Math.PI) / 6
        return [Math.cos(angle) * 0.47, 0.42 + Math.sin(angle) * 0.5, 0]
    })
    for (let at = 1; at < arch.length; at++)
        mesh.beam(arch[at - 1], arch[at], 0.06, 0.06, ["straw", 5], {...flat, skip: "top bottom"})
    const parcel = (x, y, z, w, h, d, role, turn) =>
        mesh.at(x, y, z, turn, () => {
            mesh.box(0, 0, 0, w, h, d, [role, 5.4], {skip: "bottom"})
            mesh.box(0, 0, 0, w + 0.015, h + 0.012, 0.07, ["clothRed", 4.4], {skip: "bottom"})
            mesh.box(0, 0, 0, 0.07, h + 0.014, d + 0.015, ["clothRed", 4.4], {skip: "bottom"})
        })
    const parcels = parcelsOf(count)
    if (parcels) parcel(-0.12, 0.3, 0.06, 0.4, 0.36, 0.34, "paper", 0.25)
    if (parcels > 1) parcel(0.18, 0.28, -0.08, 0.32, 0.5, 0.3, "straw", -0.3)
    if (parcels > 2) parcel(0.02, 0.62, 0.0, 0.36, 0.3, 0.32, "paper", 0.7 + random.around(0, 0.1))
    if (stale) drawOld(mesh)
}
/** A dust cloth over what is an old count; bounds: how far it reaches where that is not the basket above. */
export function drawOld(mesh, bounds = null) {
    const {min, max} = bounds || {min: [-0.36, 0, -0.45], max: [0.36, 0.9, 0.45]},
        [x, z] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2],
        [w, d] = [(max[0] - min[0]) / 0.72, (max[2] - min[2]) / 0.9],
        [low, high] = [Math.max(0.05, max[1] - 0.4), max[1] + 0.1]
    for (const way of [-1, 1]) {
        const cloth = [[-0.4, low, way * 0.5], [0.4, low, way * 0.5], [0.34, high, 0], [-0.34, high, 0]] // prettier-ignore
        mesh.face(
            (way > 0 ? cloth : cloth.reverse()).map(([a, y, b]) => [x + a * w, y, z + b * d]),
            ["clothBlue", 5]
        )
    }
}
