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
// The trade emblems hung over the doors: large shapes of one clear outline each, since they are read from across the
// square and from above. An emblem faces +z, its middle is the origin, and it is about 1 to 1.4 m across.
import {Mesh} from "./mesh.mjs"
import {PANE} from "./palette.mjs"

const flat = {up: [0, 0, 1]}

const circle = (radius, sides) =>
    Array.from({length: sides}, (_, at) => {
        const angle = ((at + 0.5) * 2 * Math.PI) / sides
        return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })

/** A disc facing +z, from the back at z to its front at z + depth. */
const disc = (mesh, radius, z, depth, sides, paint, side = paint) =>
    mesh.group(() => mesh.translate(0, 0, z).extrude(circle(radius, sides), depth, paint, {side}))

/** A pan of a balance, hung by three cords from the origin. */
function pan(mesh, drop, radius, load) {
    for (const angle of [0.6, 2.7, 4.8]) {
        mesh.beam([0, 0, 0], [Math.sin(angle) * radius * 0.9, -drop, Math.cos(angle) * radius * 0.9], 0.03, 0.03, "iron", {
            skip: "top bottom"
        })
    }
    mesh.group(() =>
        mesh.translate(0, -drop - 0.13, 0).lathe(
            [
                [radius * 0.45, 0],
                [radius, 0.12],
                [radius, 0.16]
            ],
            10,
            "brass",
            {bottom: true, topPaint: ["brass", 3]}
        )
    )
    load?.()
}

const DRAW = {
    coin(mesh) {
        // A dark plate behind keeps the brass apart from an ochre roof.
        disc(mesh, 0.7, -0.14, 0.08, 18, ["ink", 4])
        disc(mesh, 0.6, -0.08, 0.14, 18, ["brass", 5], ["brass", 3])
        mesh.group(() => mesh.translate(0, 0, 0.06).ring(0.5, 0.62, 0.07, 18, ["brass", 6], {side: ["brass", 3]}))
        // The mint mark is the town's millwheel, reduced to a square on its point in a ring of eight.
        mesh.group(() =>
            mesh
                .translate(0, 0, 0.06)
                .rotateZ(Math.PI / 4)
                .box(0, -0.17, 0.03, 0.34, 0.34, 0.06, ["brass", 6], {skip: "back"})
        )
        for (let at = 0; at < 8; at++) {
            mesh.group(() => mesh.rotateZ((at * Math.PI) / 4).box(0, 0.33, 0.08, 0.08, 0.08, 0.05, ["brass", 3], {skip: "back"}))
        }
    },
    hoist(mesh) {
        const wood = ["doorBlue", 5]
        mesh.box(-0.42, -0.62, 0, 0.18, 1.24, 0.2, wood)
        mesh.beam([-0.6, 0.5, 0], [0.62, 0.62, 0], 0.17, 0.23, ["doorBlue", 6], flat)
        mesh.beam([-0.36, 0.02, 0], [0.16, 0.5, 0], 0.13, 0.16, wood, flat)
        mesh.box(-0.42, -0.7, 0, 0.5, 0.12, 0.3, ["stone", 5])
        mesh.beam([0.5, 0.55, 0], [0.5, 0.1, 0], 0.045, 0.045, "straw", {skip: "top bottom"})
        mesh.at(0.5, 0, 0, 0, () => mesh.ring(0.07, 0.15, 0.08, 8, "iron"))
        mesh.box(0.42, -0.52, 0, 0.46, 0.38, 0.36, ["straw", 4], {faces: {front: ["straw", 5]}})
        mesh.box(0.42, -0.36, 0, 0.49, 0.07, 0.39, "bark")
        for (const x of [0.3, 0.56]) mesh.beam([x, -0.14, 0.04], [0.5, 0.0, 0.04], 0.03, 0.03, "straw", {skip: "top bottom"})
    },
    wheel(mesh) {
        mesh.group(() => mesh.translate(0, 0, -0.08).ring(0.43, 0.56, 0.18, 16, ["oak", 5], {side: ["oak", 3]}))
        for (let at = 0; at < 8; at++) {
            mesh.group(() => {
                mesh.rotateZ(((at + 0.5) * Math.PI) / 4)
                mesh.box(0, 0.08, 0.01, 0.08, 0.38, 0.1, ["oak", 4], {skip: "bottom top"})
                mesh.box(0, 0.54, 0.01, 0.24, 0.13, 0.24, ["oakDark", 5])
            })
        }
        disc(mesh, 0.14, -0.1, 0.24, 8, "iron")
    },
    scales(mesh) {
        mesh.box(0, -0.62, 0, 0.1, 1.16, 0.1, ["doorBlue", 3])
        mesh.box(0, -0.68, 0, 0.46, 0.1, 0.32, ["doorBlue", 3])
        mesh.beam([-0.62, 0.5, 0], [0.62, 0.38, 0], 0.1, 0.13, ["doorBlue", 3], flat)
        mesh.group(() => mesh.translate(0, 0.44, -0.08).ring(0.02, 0.13, 0.16, 8, ["brass", 6]))
        mesh.group(() => mesh.translate(-0.56, 0.47, 0) && pan(mesh, 0.52, 0.27))
        mesh.group(
            () =>
                mesh.translate(0.56, 0.36, 0) &&
                pan(mesh, 0.62, 0.27, () => mesh.box(0, -0.6, 0, 0.2, 0.2, 0.2, "iron", {taper: 0.03}))
        )
    },
    press(mesh) {
        const wood = ["oak", 4]
        for (const x of [-0.46, 0.46]) mesh.box(x, -0.6, 0, 0.18, 1.18, 0.24, wood)
        mesh.box(0, 0.42, 0, 1.24, 0.2, 0.3, ["oak", 5])
        mesh.box(0, -0.62, 0.02, 1.24, 0.22, 0.44, ["oak", 5])
        mesh.box(0, -0.4, 0.02, 0.62, 0.07, 0.42, ["paper", 5])
        mesh.box(0, -0.2, 0.02, 0.66, 0.13, 0.42, "iron")
        mesh.cylinder(0, -0.08, 0, 0.09, 0.8, 8, ["iron", 5])
        mesh.beam([-0.34, 0.24, 0.12], [0.34, 0.14, 0.2], 0.07, 0.07, ["brass", 5])
        disc(mesh, 0.09, 0.1, 0.12, 8, ["brass", 5])
    },
    seal(mesh) {
        const wax = ["clothRed", 4]
        for (const way of [-1, 1]) {
            mesh.group(() =>
                mesh
                    .translate(way * 0.13, -0.3, -0.1 + way * 0.01)
                    .rotateZ(way * 0.24)
                    .extrude(
                        [
                            [-0.13, -0.42],
                            [0, -0.3],
                            [0.13, -0.42],
                            [0.13, 0.2],
                            [-0.13, 0.2]
                        ],
                        0.05,
                        ["riverGreen", 4 + way * 0.6]
                    )
            )
        }
        // Wax runs out in lobes under the stamp.
        const lobes = Array.from({length: 18}, (_, at) => {
            const [angle, radius] = [(at * Math.PI) / 9, at % 2 ? 0.52 : 0.6]
            return [Math.cos(angle) * radius, 0.1 + Math.sin(angle) * radius]
        })
        mesh.group(() => mesh.translate(0, 0, -0.05).extrude(lobes, 0.12, wax, {side: ["clothRed", 3]}))
        mesh.group(() =>
            mesh.translate(0, 0.1, 0.07).ring(0.34, 0.44, 0.06, 14, ["clothRed", 6], {side: ["clothRed", 3], skip: "back"})
        )
        const star = Array.from({length: 10}, (_, at) => {
            const [angle, radius] = [Math.PI / 2 + (at * Math.PI) / 5, at % 2 ? 0.12 : 0.27]
            return [Math.cos(angle) * radius, 0.1 + Math.sin(angle) * radius]
        })
        mesh.group(() => mesh.translate(0, 0, 0.07).extrude(star, 0.05, ["clothRed", 6], {side: ["clothRed", 3], skip: "back"}))
    },
    book(mesh) {
        for (const way of [-1, 1]) {
            mesh.group(() => {
                mesh.translate(0, -0.42, 0).rotateY(-way * 0.32)
                mesh.box(way * 0.35, 0, -0.03, 0.7, 0.92, 0.05, ["doorBlue", 5])
                mesh.box(way * 0.325, 0.05, 0.06, 0.62, 0.82, 0.12, ["paper", 5], {
                    faces: {top: ["paper", 3], bottom: ["paper", 3], left: ["paper", 3], right: ["paper", 3]},
                    skip: "back"
                })
                for (let line = 0; line < 4; line++) {
                    const wide = line === 3 ? 0.26 : 0.42
                    mesh.panel(way * 0.33 - 0.21, way * 0.33 - 0.21 + wide, 0.66 - line * 0.16, 0.71 - line * 0.16, 0.127, [
                        "ink",
                        5
                    ])
                }
            })
        }
        mesh.box(0, -0.44, -0.04, 0.1, 0.96, 0.08, ["doorBlue", 3])
        mesh.group(() =>
            mesh.translate(0.03, -0.62, 0.05).extrude(
                [
                    [-0.05, -0.06],
                    [0, 0],
                    [0.05, -0.06],
                    [0.05, 0.3],
                    [-0.05, 0.3]
                ],
                0.03,
                "clothRed"
            )
        )
    },
    hammer(mesh) {
        mesh.group(() => {
            mesh.rotateZ(-0.7)
            mesh.box(0, -0.72, 0, 0.13, 1.2, 0.13, ["oak", 5], {taper: 0.012})
            mesh.box(0, -0.74, 0, 0.17, 0.2, 0.17, ["oakDark", 4])
            mesh.box(0.02, 0.28, 0, 0.6, 0.3, 0.28, ["iron", 5], {faces: {top: ["iron", 6]}})
            mesh.box(0.38, 0.25, 0, 0.16, 0.36, 0.34, ["iron", 6])
            // The other end draws in to a wedge.
            mesh.beam([-0.28, 0.43, 0], [-0.56, 0.43, 0], 0.28, 0.26, ["iron", 4], {taper: [0.11, 0.02]})
            mesh.box(0, 0.58, 0, 0.16, 0.07, 0.16, ["oak", 6])
        })
    },
    mallet(mesh) {
        mesh.group(() => {
            mesh.rotateZ(0.62)
            mesh.box(0, -0.72, 0, 0.17, 1.15, 0.15, ["straw", 5], {taper: 0.012})
            mesh.box(0, 0.24, 0, 0.92, 0.5, 0.42, ["oak", 4.6], {faces: {top: ["oak", 5.6]}, chamfer: 0.04})
            for (const x of [-0.36, 0.36]) mesh.box(x, 0.22, 0, 0.09, 0.54, 0.46, ["iron", 4])
        })
    },
    tag(mesh) {
        // blank, with a cord through its eye
        const shape = [
            [-0.42, -0.68],
            [0.42, -0.68],
            [0.42, 0.24],
            [0.2, 0.52],
            [-0.2, 0.52],
            [-0.42, 0.24]
        ]
        const edge = shape.map(([x, y]) => [x * 1.13, y < 0 ? y - 0.05 : y * 1.09])
        mesh.group(() => mesh.translate(0, 0, -0.05).extrude(edge, 0.07, ["ink", 4]))
        mesh.group(() => mesh.translate(0, 0, 0.02).extrude(shape, 0.05, ["paper", 5], {skip: "back"}))
        mesh.at(0, 0.32, 0.07, 0, () => mesh.ring(0.06, 0.13, 0.04, 8, ["brass", 5]))
        mesh.beam([0, 0.34, 0.1], [0.16, 0.7, 0.02], 0.05, 0.05, ["clothRed", 4])
        mesh.beam([0, 0.34, 0.1], [-0.12, 0.72, 0.02], 0.05, 0.05, ["clothRed", 4])
    },
    sleeve(mesh) {
        const cloth = ["clothBlue", 5]
        mesh.group(() =>
            mesh.translate(0, 0, -0.06).extrude(
                [
                    [-0.6, -0.5],
                    [-0.3, -0.62],
                    [0.02, -0.02],
                    [0.5, 0.1],
                    [0.56, 0.52],
                    [-0.14, 0.44]
                ],
                0.16,
                cloth,
                {side: ["clothBlue", 3]}
            )
        )
        mesh.beam([-0.62, -0.47, 0.03], [-0.26, -0.63, 0.03], 0.2, 0.24, ["paper", 5], flat)
        // the darn at the elbow
        mesh.group(() => {
            mesh.translate(-0.04, 0.2, 0.1).rotateZ(0.4)
            mesh.box(0, -0.18, 0.01, 0.36, 0.36, 0.04, ["clothRed", 5], {skip: "back"})
            for (const at of [-0.13, 0, 0.13]) {
                mesh.box(at, -0.23, 0.04, 0.03, 0.46, 0.03, ["paper", 6], {skip: "back"})
                mesh.box(0, at - 0.015, 0.055, 0.46, 0.03, 0.03, ["paper", 6], {skip: "back"})
            }
        })
    },
    square(mesh) {
        // a set square: a right angle, its long side and the hole in the middle
        const [a, b, c] = [
            [-0.55, -0.55],
            [0.62, -0.55],
            [-0.55, 0.68]
        ]
        const bar = (from, to, wide, deep) => mesh.beam([...from, 0], [...to, 0], wide, deep, ["straw", 5], flat)
        bar(a, c, 0.19, 0.12)
        bar([a[0] - 0.09, a[1]], [b[0] + 0.05, b[1]], 0.19, 0.125)
        bar([b[0], b[1] + 0.03], [c[0] + 0.02, c[1]], 0.17, 0.115)
        mesh.box(-0.36, -0.42, 0, 0.16, 0.16, 0.1, ["brass", 5])
        for (let mark = 0; mark < 5; mark++)
            mesh.box(-0.36 + mark * 0.17, -0.63, 0.06, 0.025, mark % 2 ? 0.07 : 0.11, 0.02, ["ink", 4], {skip: "back"})
    },
    dollhouse(mesh) {
        mesh.box(0, -0.66, -0.05, 1.1, 0.08, 0.5, ["doorBlue", 5])
        mesh.box(0, -0.58, -0.05, 0.92, 0.78, 0.36, ["paper", 4.4], {skip: "bottom"})
        mesh.at(0, 0.2, -0.05, Math.PI / 2, () =>
            mesh.gable(0, 0, 0, 0.52, 0.46, 1.16, ["clothRed", 4.6], {ends: ["paper", 5], skip: ""})
        )
        for (const [x, y] of [
            [-0.28, -0.44],
            [-0.28, -0.08],
            [0, -0.08],
            [0.28, -0.44],
            [0.28, -0.08]
        ]) {
            mesh.box(x, y, 0.13, 0.17, 0.22, 0.03, ["doorBlue", 5], {skip: "back"})
            mesh.panel(x - 0.055, x + 0.055, y + 0.03, y + 0.19, 0.15, PANE)
        }
        mesh.box(0, -0.58, 0.14, 0.19, 0.36, 0.04, ["clothRed", 4], {skip: "back"})
        mesh.box(0.22, 0.42, -0.08, 0.13, 0.3, 0.13, ["ironstone", 4], {skip: "bottom"})
    },
    /** A coach from its side, its horses to the right and gone: the body on two unequal wheels, luggage on its roof and the driver's seat. */
    coach(mesh) {
        const body = [
            [-0.4, -0.12],
            [-0.26, -0.27],
            [0.24, -0.27],
            [0.36, -0.12],
            [0.4, 0.3],
            [-0.44, 0.3]
        ]
        mesh.group(() => mesh.translate(0, 0, -0.14).extrude(body, 0.28, ["clothRed", 5], {side: ["clothRed", 3.6]}))
        mesh.box(-0.02, 0.3, 0, 0.98, 0.07, 0.38, ["ink", 4])
        mesh.box(-0.2, 0.37, 0, 0.36, 0.18, 0.26, ["straw", 4.6], {faces: {top: ["straw", 6]}})
        mesh.box(0.12, 0.37, 0, 0.2, 0.12, 0.24, ["oak", 4.4], {faces: {top: ["oak", 6]}})
        // the door, and a window at each side of it
        mesh.box(-0.02, -0.24, 0.15, 0.24, 0.5, 0.03, ["clothRed", 6.4], {skip: "back"})
        for (const x of [-0.27, -0.02, 0.23]) mesh.box(x, 0.04, 0.17, 0.15, 0.17, 0.02, ["paper", 6], {skip: "back"})
        mesh.box(0.05, -0.05, 0.17, 0.05, 0.05, 0.03, ["brass", 6], {skip: "back"})
        // the seat before it, with its board for the feet, and the pole
        mesh.box(0.52, 0.02, 0, 0.26, 0.06, 0.3, ["oakDark", 4.6])
        mesh.beam([0.62, 0.02, 0], [0.7, -0.22, 0], 0.06, 0.28, ["oakDark", 5], flat)
        mesh.beam([-0.5, -0.32, 0], [0.7, -0.32, 0], 0.07, 0.12, ["oakDark", 4], flat)
        for (const [x, radius] of [
            [-0.36, 0.32],
            [0.4, 0.24]
        ])
            mesh.group(() => {
                mesh.translate(x, radius - 0.68, 0.16)
                mesh.ring(radius - 0.07, radius, 0.08, 14, ["brass", 5.4], {side: ["brass", 3.4]})
                for (let at = 0; at < 4; at++)
                    mesh.group(() => mesh.rotateZ((at * Math.PI) / 4).box(0, 0.05 - radius, 0.03, 0.045, 2 * radius - 0.1, 0.04, ["brass", 4.6])) // prettier-ignore
                disc(mesh, 0.075, 0, 0.12, 8, ["iron", 5])
            })
    }
}

export const EMBLEMS = Object.keys(DRAW)

/** Draws an emblem alone, about the origin of the current group. */
export const drawEmblem = (mesh, name) => DRAW[name](mesh)

/**
 * Builds an emblem by name (EMBLEMS), 1 to 1.4 m across. options: board, whether it hangs before a pale round board,
 * which keeps it readable against a roof or a timbered gable (true, but for the coin, which has a plate of its own);
 * lean, the degrees its top leans back toward a camera above (12); arm, the iron that reaches half a metre back from
 * its foot to the wall (true).
 */
export function buildEmblem(name, {board = name !== "coin", lean = 12, arm = true} = {}) {
    if (!Object.hasOwn(DRAW, name)) throw new Error(`emblem: ${name} is not one of ${EMBLEMS.join(", ")}`)
    const mesh = new Mesh()
    if (arm) mesh.beam([0, -0.7, -0.5], [0, -0.7, 0.02], 0.07, 0.07, "iron")
    mesh.rotateX((-lean * Math.PI) / 180)
    if (board) {
        disc(mesh, 0.71, -0.21, 0.07, 18, ["doorBlue", 5])
        mesh.face(
            circle(0.61, 18).map(([x, y]) => [x, y, -0.133]),
            ["paper", 4]
        )
        mesh.scale(0.84)
    }
    DRAW[name](mesh)
    return mesh.toArrays()
}
