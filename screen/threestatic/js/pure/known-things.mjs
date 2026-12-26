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
// Things everyone knows, to stand beside a product: a chair, a book, a coffee cup and a coin, each at its true size, and the plain
// block and drum that stand for a product whose shape no record tells. All stand on y = 0 with their middle over the origin and
// their front toward +z, built about 1 large, which keeps a coin as exact as a chair. Each answers {arrays, scale, size}: scale is
// what the arrays are multiplied with to be metres, and size [across, up, back] in metres.
import {meshOf} from "./mesh.mjs"

const ROUND = 56 // sides of a round thing

// What `draw` makes, set down on y = 0 and exactly so many metres tall.
function thing(metres, draw) {
    const arrays = meshOf(draw)
    const {min, max} = arrays.bounds
    const low = min[1]
    for (let at = 1; at < arrays.positions.length; at += 3) arrays.positions[at] -= low
    min[1] = 0
    max[1] -= low
    const scale = metres / max[1]
    return {arrays, scale, size: [0, 1, 2].map(axis => (max[axis] - min[axis]) * scale)}
}

// Makes the faces drawn by `draw` about the y axis of the mesh look round: each corner's normal leans as its face does, and points
// away from the axis at the corner itself.
function turned(mesh, draw) {
    const first = mesh.positions.length
    draw()
    for (let at = first; at < mesh.positions.length; at += 3) {
        const [x, z] = [mesh.positions[at], mesh.positions[at + 2]]
        const long = Math.hypot(x, z)
        const out = mesh.normals[at] * x + mesh.normals[at + 2] * z
        const lean = Math.hypot(mesh.normals[at], mesh.normals[at + 2]) * Math.sign(out)
        if (long < 1e-6 || Math.abs(lean) < 1e-6) continue
        mesh.normals[at] = (x / long) * lean
        mesh.normals[at + 2] = (z / long) * lean
    }
}

/** A tube of a radius along points of the xy plane, open at its ends, which stand in something. */
function tube(mesh, points, radius, sides, paint) {
    const rings = points.map(([x, y], at) => {
        const [a, b] = [points[Math.max(0, at - 1)], points[Math.min(points.length - 1, at + 1)]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
        return Array.from({length: sides}, (_, side) => {
            const angle = (-side * 2 * Math.PI) / sides
            const [wide, deep] = [Math.cos(angle), Math.sin(angle)]
            return {
                normal: [out[0] * wide, out[1] * wide, deep],
                point: [x + out[0] * wide * radius, y + out[1] * wide * radius, deep * radius]
            }
        })
    })
    rings.slice(1).forEach((upper, level) => {
        const lower = rings[level]
        lower.forEach((corner, side) => {
            const next = (side + 1) % sides
            const four = [corner, lower[next], upper[next], upper[side]]
            const first = mesh.normals.length
            mesh.face(
                four.map(({point}) => point),
                paint
            )
            // a face that was made has its corners in this order
            if (mesh.normals.length === first + 12)
                four.forEach(({normal}, at) => mesh.normals.splice(first + at * 3, 3, ...normal))
        })
    })
}

/** A painted kitchen chair with a straw seat, 90 cm to the top of its back and 45 cm to its seat. */
export function chair() {
    const paint = ["riverGreen", 4],
        light = ["riverGreen", 5]
    const [w, d, seat] = [0.215, 0.205, 0.5]
    const leg = 0.036
    return thing(0.9, mesh => {
        for (const side of [-1, 1]) {
            mesh.beam([side * w, 0, d], [side * w * 0.96, seat - 0.02, d * 0.96], leg, leg, paint)
            // a back leg is one piece with the post of the back, which leans a little
            mesh.beam([side * w * 0.94, 0, -d * 1.12], [side * w * 0.94, seat, -d], leg, leg, paint)
            mesh.beam([side * w * 0.94, seat, -d], [side * w * 0.98, 0.985, -d - 0.075], leg, leg * 0.8, paint)
            mesh.beam([side * w * 0.97, 0.2, d * 0.98], [side * w * 0.94, 0.2, -d * 1.06], leg * 0.6, leg * 0.6, paint)
        }
        mesh.beam([-w, 0.27, d * 0.98], [w, 0.27, d * 0.98], leg * 0.6, leg * 0.6, paint)
        // the seat: its frame, and the straw a little over it
        mesh.box(0, seat - 0.05, 0, w * 2 + leg * 0.8, 0.045, d * 2 + leg * 0.8, light, {skip: "top"})
        mesh.box(0, seat - 0.005, 0, w * 2 + leg * 1.1, 0.025, d * 2 + leg * 1.1, ["straw", 5], {chamfer: 0.009})
        const slat = (y, height, thick) => {
            const back = -d - 0.075 * ((y - seat) / (0.985 - seat))
            mesh.box(0, y, back, w * 1.92, height, thick, light)
        }
        slat(0.905, 0.095, 0.028)
        slat(0.775, 0.06, 0.02)
        slat(0.65, 0.06, 0.02)
    })
}

/** A bound book standing up, 22 cm tall, its front to +z and its spine to -x. */
export function book() {
    const [w, thick, board] = [0.68, 0.13, 0.014]
    const cover = ["clothRed", 4],
        gold = ["brass", 6],
        pages = ["paper", 5]
    return thing(0.22, mesh => {
        for (const side of [-1, 1]) mesh.box(0.006, 0, (side * (thick - board)) / 2, w - 0.012, 1, board, cover)
        // the pages stand a little within the boards, and lines run along them as their leaves do
        const leaves = 7
        for (let at = 0; at < leaves; at++) {
            const deep = (thick - board * 2) / leaves
            const z = -thick / 2 + board + deep * (at + 0.5)
            mesh.box(-0.008, 0.02, z, w - 0.045, 0.96, deep, ["paper", at % 2 ? 4.2 : 5], {skip: "bottom left front back"})
        }
        // the spine, rounded, with its bands
        const spine = [-1, -0.6, 0, 0.6, 1].map(part => [-w / 2 - 0.016 * (1 - part * part), (part * thick) / 2])
        spine.slice(1).forEach(([x, z], at) => {
            const [backX, backZ] = spine[at]
            mesh.face(
                [
                    [backX, 0, backZ],
                    [x, 0, z],
                    [x, 1, z],
                    [backX, 1, backZ]
                ],
                ["clothRed", 3]
            )
        })
        mesh.face(
            [...spine.map(([x, z]) => [x, 1, z]), [-w / 2 + 0.02, 1, thick / 2], [-w / 2 + 0.02, 1, -thick / 2]],
            ["clothRed", 3]
        )
        // the front: a frame of gold and a plate with two lines of a title
        const front = thick / 2 + 0.0015
        const frame = (x0, x1, y0, y1, line) => {
            mesh.panel(x0, x1, y0, y0 + line, front, gold)
            mesh.panel(x0, x1, y1 - line, y1, front, gold)
            mesh.panel(x0, x0 + line, y0 + line, y1 - line, front, gold)
            mesh.panel(x1 - line, x1, y0 + line, y1 - line, front, gold)
        }
        frame(-w / 2 + 0.075, w / 2 - 0.05, 0.06, 0.94, 0.009)
        mesh.panel(-0.19, 0.215, 0.6, 0.8, front, pages)
        mesh.panel(-0.13, 0.155, 0.715, 0.74, front + 0.001, ["ink", 4])
        mesh.panel(-0.08, 0.105, 0.66, 0.678, front + 0.001, ["ink", 4])
    })
}

/** A mug of coffee, 9.5 cm tall, its handle to +x. */
export function cup() {
    const [foot, wide, wall] = [0.36, 0.43, 0.035]
    const glaze = ["clothBlue", 5]
    return thing(0.095, mesh => {
        turned(mesh, () => {
            mesh.lathe(
                [
                    [foot - 0.02, 0],
                    [foot, 0.02],
                    [wide - 0.02, 0.16],
                    [wide, 0.3],
                    [wide, 0.985],
                    [wide - wall * 0.3, 1]
                ],
                ROUND,
                glaze,
                {top: false}
            )
            // the lip and the inside, which is seen from within: a radius less at each step down
            const inside = [
                [wide - wall * 0.3, 1],
                [wide - wall * 0.8, 0.995],
                [wide - wall, 0.97],
                [wide - wall, 0.86]
            ]
            mesh.loft(
                inside.map(([radius, y]) =>
                    Array.from({length: ROUND}, (_, at) => {
                        const angle = (at * 2 * Math.PI) / ROUND
                        return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
                    })
                ),
                ["paper", 5],
                {topPaint: ["hairDark", 4]}
            )
        })
        const handle = Array.from({length: 17}, (_, at) => {
            const angle = -Math.PI / 2 + (at / 16) * Math.PI
            return [wide - 0.03 + Math.cos(angle) * 0.3, 0.56 + Math.sin(angle) * 0.27]
        })
        tube(mesh, handle, 0.052, 12, glaze)
    })
}

/** A coin on its edge, 24 mm across, with a rim, a milled edge and the figure 1. */
export function coin() {
    const [half, thick] = [0.5, 0.085]
    const metal = ["brass", 5]
    return thing(0.024, mesh => {
        mesh.translate(0, half, 0)
        const at = (radius, step, sides, z) => {
            const angle = (step * 2 * Math.PI) / sides
            return [Math.cos(angle) * radius, Math.sin(angle) * radius, z]
        }
        // the milled edge: its faces stand by turns out and in, which the light tells apart
        const teeth = 96
        for (let step = 0; step < teeth; step++) {
            const [near, far] = step % 2 ? [half, half * 0.985] : [half * 0.985, half]
            mesh.face(
                [
                    at(near, step, teeth, -thick / 2),
                    at(far, step + 1, teeth, -thick / 2),
                    at(far, step + 1, teeth, thick / 2),
                    at(near, step, teeth, thick / 2)
                ],
                ["brass", step % 2 ? 5 : 3]
            )
        }
        for (const turn of [0, Math.PI])
            mesh.at(0, 0, 0, turn, () => {
                const z = thick / 2
                mesh.group(() =>
                    mesh
                        .translate(0, 0, z - 0.02)
                        .ring(half * 0.86, half * 0.985, 0.02, 64, ["brass", 6], {side: ["brass", 3], skip: "back"})
                )
                mesh.face(
                    Array.from({length: 64}, (_, step) => at(half * 0.87, step, 64, z - 0.018)),
                    metal
                )
                // the figure, raised as high as the rim
                mesh.group(() =>
                    mesh.translate(0, 0, z - 0.018).extrude(
                        [
                            [-0.11, -0.24],
                            [0.13, -0.24],
                            [0.13, -0.17],
                            [0.055, -0.17],
                            [0.055, 0.25],
                            [-0.015, 0.25],
                            [-0.13, 0.17],
                            [-0.13, 0.09],
                            [-0.035, 0.145],
                            [-0.035, -0.17],
                            [-0.11, -0.17]
                        ],
                        0.018,
                        ["brass", 7],
                        {side: ["brass", 2], skip: "back"}
                    )
                )
            })
    })
}

/** The things by the ids a view names them with. A person is the people kit's (js/views/person.mjs). */
export const THINGS = {chair, book, cup, coin}

// ---- a product, by its size alone ----

const PLAIN = "roofSlate"

/** A plain block of a size [across, back, up] with its edges taken off a little, so it reads as a thing and not as a carton. */
export function block(size) {
    const scale = Math.max(...size)
    const [w, d, h] = size.map(side => side / scale)
    const edge = Math.min(0.012, Math.min(w, d, h) * 0.12)
    const ring = (inset, y) => {
        const [x, z, cut] = [w / 2 - inset, d / 2 - inset, edge]
        return [
            [x - cut, y, z],
            [x, y, z - cut],
            [x, y, -z + cut],
            [x - cut, y, -z],
            [-x + cut, y, -z],
            [-x, y, -z + cut],
            [-x, y, z - cut],
            [-x + cut, y, z]
        ]
    }
    const arrays = meshOf(mesh =>
        mesh.loft([ring(0, 0), ring(0, h - edge), ring(edge, h)], [PLAIN, 6], {
            topPaint: [PLAIN, 6],
            paints: [
                [PLAIN, 6],
                [PLAIN, 7]
            ]
        })
    )
    return {arrays, scale, size: [size[0], size[2], size[1]]}
}

/** A drum of a size [across, back, up], round from above. */
export function drum(size) {
    const scale = Math.max(...size)
    const [w, , h] = size.map(side => side / scale)
    const edge = Math.min(0.012, Math.min(w, h) * 0.12)
    const arrays = meshOf(mesh =>
        turned(mesh, () =>
            mesh.lathe(
                [
                    [w / 2, 0],
                    [w / 2, h - edge],
                    [w / 2 - edge, h]
                ],
                ROUND,
                [PLAIN, 6],
                {
                    paints: [
                        [PLAIN, 6],
                        [PLAIN, 7]
                    ]
                }
            )
        )
    )
    return {arrays, scale, size: [size[0], size[2], size[1]]}
}
