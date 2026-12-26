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
// What each trade sets on its house, over its door or in its yard: the emblems of the register (plan/design-world-buildings.md) that are
// more than a board. Each is drawn in the house's own frame, its front to +z, and large, since it is read from above as well as
// from the street and has to be told apart without its color.
import {meshOf} from "./mesh.mjs"
import {drawEmblem} from "./emblems.mjs"

const BRASS = ["brass", 5]
const IRON = ["iron", 4]
const COPPER = ["ironstone", 5.6]
const flat = {up: [0, 0, 1]}

/** The side of a front to the east or west that looks at someone who comes from the south: -1 or 1 along the front. */
const southOf = ({turn}) => (Math.abs(Math.sin(turn)) < 0.5 ? 0 : -Math.sign(Math.sin(turn)))

/** An iron arm out of the front wall at x, with what hangs from it seen from both sides along the street. */
function hang(mesh, x, y, z, reach, draw) {
    mesh.at(x, y, z, 0, () => {
        mesh.box(0, -0.35, 0.04, 0.12, 0.7, 0.07, IRON, {skip: "back"})
        mesh.beam([0, 0.22, 0.04], [0, 0.22, reach + 0.5], 0.07, 0.08, IRON)
        mesh.beam([0, -0.22, 0.05], [0, 0.2, reach * 0.6], 0.05, 0.05, IRON, {skip: "top bottom"})
        for (const side of [-0.3, 0.3])
            mesh.beam([0, 0.2, reach + side], [0, -0.05, reach + side], 0.04, 0.04, IRON, {skip: "top"})
        mesh.at(0, 0, reach, 0, () => draw())
    })
}

/** A sign that stands on the eaves over the door and leans back toward a camera above; one of a house that fronts a street to the east or
 *  west is turned halfway to the south. */
const overDoor = (mesh, {emblemAt}, house, draw, {lean = 0.18, scale = 1} = {}) =>
    mesh.at(...emblemAt, (southOf(house) * Math.PI) / 4.5, () => {
        mesh.beam([0, -0.72 * scale, -0.5], [0, -0.72 * scale, 0.02], 0.08, 0.08, IRON)
        mesh.rotateX(-lean).scale(scale)
        draw()
    })

const bird = (mesh, x, y, z, turn, role = "paper") =>
    mesh.at(x, y, z, turn, () => {
        mesh.group(() =>
            mesh
                .translate(0, 0.13, 0)
                .rotateX(1.15)
                .lathe(
                    [
                        [0.02, -0.2],
                        [0.09, -0.02],
                        [0.06, 0.14]
                    ],
                    5,
                    [role, 4.4]
                )
        )
        mesh.box(0, 0.19, 0.12, 0.08, 0.09, 0.09, [role, 5.4])
        mesh.beam([0, 0.23, 0.16], [0, 0.22, 0.22], 0.03, 0.03, ["ochre", 4])
    })

/** Each is given the mesh, the random numbers of its house, what its builder returned, the house of the layout and the parts that move. */
const TRADES = {
    coin(mesh, random, built, house) {
        const [width, depth] = built.footprint
        const [ridge, top] = built.ridgeAt
        const south = southOf(house) || -1
        const bothSides = (y, turn, scale) => {
            for (const side of [0, Math.PI])
                mesh.at(0, y, 0, turn + side, () => {
                    mesh.translate(0, 0, 0.03).scale(scale)
                    drawEmblem(mesh, "coin")
                })
        }
        hang(mesh, south * (width / 2 - 1.25), 3.42, depth / 2, 1.0, () => bothSides(-0.68, Math.PI / 2, 1.12))
        // a larger one on the ridge: the sign is seen from the lane alone, and this over the roofs from the square and the gate
        mesh.at(ridge + (south * width) / 5, top - 0.1, 0, 0, () => {
            mesh.box(0, 0, 0, 0.5, 0.3, 0.5, IRON, {skip: "bottom"})
            mesh.box(0, 0.3, 0, 0.14, 0.5, 0.14, IRON, {skip: "bottom top"})
            bothSides(1.7, 0, 1.5)
        })
        // the pigeon on the ridge is scenery and carries nothing
        bird(mesh, built.ridgeAt[0] + 1.2, built.ridgeAt[1] + 0.12, 0, 1.2, "roofSlate")
    },
    dovecote(mesh, random, built) {
        const [x, y, z] = built.ridgeAt
        mesh.at(x, y - 0.75, z, 0, () => {
            const wide = 1.7
            mesh.box(0, 0, 0, wide, 2.25, wide, ["paper", 3.6], {skip: "bottom"})
            for (let side = 0; side < 4; side++)
                mesh.at(0, 0, 0, (side * Math.PI) / 2, () => {
                    mesh.translate(0, 0, wide / 2)
                    for (const [row, holes] of [
                        [1.08, 3],
                        [1.66, 3]
                    ]) {
                        mesh.box(0, row - 0.09, 0.07, wide, 0.07, 0.2, ["doorBlue", 5], {skip: "back"})
                        for (let hole = 0; hole < holes; hole++) {
                            const at = (hole - 1) * 0.5
                            mesh.face(
                                [
                                    [at - 0.14, row, 0.015],
                                    [at + 0.14, row, 0.015],
                                    [at + 0.14, row + 0.22, 0.015],
                                    [at, row + 0.36, 0.015],
                                    [at - 0.14, row + 0.22, 0.015]
                                ],
                                ["ink", 3]
                            )
                        }
                    }
                })
            for (const [sx, sz] of [
                [1, 1],
                [-1, 1],
                [-1, -1],
                [1, -1]
            ])
                mesh.box((sx * wide) / 2, 0, (sz * wide) / 2, 0.14, 2.25, 0.14, ["doorBlue", 4], {skip: "bottom top"})
            mesh.at(0, 2.25, 0, Math.PI / 4, () => {
                mesh.lathe(
                    [
                        [1.55, 0],
                        [1.5, 0.1],
                        [0.62, 0.95],
                        [0.06, 1.7]
                    ],
                    4,
                    ["roofSlate", 4],
                    {
                        bottom: true,
                        paints: [
                            ["roofSlate", 3],
                            ["roofSlate", 4.4],
                            ["roofSlate", 5.2]
                        ]
                    }
                )
                mesh.cylinder(0, 1.65, 0, 0.13, 0.26, 6, BRASS, {topRadius: 0.05})
            })
            bird(mesh, 0.5, 1.02, wide / 2 + 0.1, 0.3)
            bird(mesh, -wide / 2 - 0.1, 1.6, 0.1, -1.3)
        })
        bird(mesh, x - 1.7, y + 0.12, z, 0.4)
        bird(mesh, x + 1.5, y + 0.12, z, 2.6)
    },
    broadsides(mesh, random, built, house) {
        const [width, depth] = built.footprint
        const south = southOf(house) || 1
        const sheet = (x, y, wide, high) =>
            mesh.at(x, y, 0, random.around(0, 0.12), () => {
                mesh.rotateX(random.around(0, 0.1))
                for (const back of [false, true])
                    mesh.at(0, 0, 0, back ? Math.PI : 0, () => {
                        mesh.panel(-wide / 2, wide / 2, -high, 0, 0.012, ["paper", ([, at]) => 5.4 + (at / high) * 1.6])
                        mesh.panel(-wide * 0.34, wide * 0.34, -high * 0.26, -high * 0.12, 0.022, ["ink", 4])
                        for (const line of [0.4, 0.52, 0.64])
                            mesh.panel(-wide * 0.34, wide * random.between(0.1, 0.34), -high * line - 0.04, -high * line, 0.022, [
                                "ink",
                                6
                            ])
                    })
                mesh.box(0, -0.04, 0, wide + 0.06, 0.07, 0.07, ["oak", 5])
            })
        // the drying line runs along the front over the eaves and round the end that is seen from the gate
        const lines = [
            {from: [-width / 2 + 0.2, depth / 2 + 0.62], to: [width / 2 - 0.2, depth / 2 + 0.62], sheets: 6, turn: 0},
            {
                from: [south * (width / 2 + 0.75), depth / 2 - 0.3],
                to: [south * (width / 2 + 0.75), -depth / 2 + 0.4],
                sheets: 3,
                turn: Math.PI / 2
            }
        ]
        for (const {from, to, sheets, turn} of lines) {
            const high = turn ? 3.25 : built.eaves + 1.75
            for (const [x, z] of [from, to]) {
                mesh.box(x, 0, z, 0.16, high + 0.15, 0.16, ["doorBlue", 4], {skip: "bottom"})
                mesh.box(x, 0, z, 0.3, 0.22, 0.3, ["stone", 4], {skip: "bottom"})
            }
            mesh.beam([from[0], high, from[1]], [to[0], high, to[1]], 0.07, 0.07, ["straw", 5])
            for (let at = 0; at < sheets; at++) {
                const part = (at + 0.5) / sheets
                const [x, z] = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part]
                mesh.at(x, high, z, turn, () => sheet(0, 0, turn ? 0.95 : 0.8, turn ? 1.3 : 1.15))
            }
        }
    },
    sleeve(mesh, random, built, house) {
        // a canvas over the porch, darned: a patch of other cloth with its stitches showing
        const [x] = built.door.at
        const z = built.footprint[1] / 2
        const [half, high, low, out] = [1.75, 3.05, 2.42, 1.95]
        const at = (across, along, up = 0) => [
            x + across * half,
            high + (low - high) * along - Math.sin(along * Math.PI) * 0.1 + up,
            z + 0.05 + out * along
        ]
        const stripes = 7
        for (let stripe = 0; stripe < stripes; stripe++) {
            const [a, b] = [(stripe / stripes) * 2 - 1, ((stripe + 1) / stripes) * 2 - 1]
            const paint = stripe % 2 ? ["limewash", 4.4] : ["riverGreen", 4.6]
            for (let part = 0; part < 3; part++) {
                const [c, d] = [part / 3, (part + 1) / 3]
                mesh.face([at(a, d), at(b, d), at(b, c), at(a, c)], paint)
                mesh.face([at(b, d, -0.02), at(a, d, -0.02), at(a, c, -0.02), at(b, c, -0.02)], [paint[0], 2])
            }
            const [left, right] = [at(a, 1), at(b, 1)]
            const tip = [(left[0] + right[0]) / 2, left[1] - 0.34, left[2]]
            mesh.face([left, tip, right], paint).face([right, tip, left], [paint[0], 2.4])
        }
        const patch = [
            [0.12, 0.3],
            [0.62, 0.36],
            [0.58, 0.8],
            [0.08, 0.72]
        ]
        mesh.face(
            [patch[3], patch[2], patch[1], patch[0]].map(([a, c]) => at(a, c, 0.05)),
            ["clothRed", 5]
        )
        patch.forEach((from, side) => {
            const to = patch[(side + 1) % 4]
            for (let stitch = 0; stitch < 4; stitch++) {
                const part = (stitch + 0.5) / 4
                const [a, c] = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part]
                const [da, dc] = side % 2 ? [0.05, 0] : [0, 0.07]
                mesh.beam(at(a - da, c - dc, 0.075), at(a + da, c + dc, 0.075), 0.035, 0.03, ["ink", 3], {
                    skip: "back top bottom"
                })
            }
        })
        for (const way of [-1, 1]) {
            mesh.box(x + way * (half - 0.08), 0, z + out - 0.05, 0.13, low - 0.03, 0.13, ["doorBlue", 4], {skip: "bottom top"})
            mesh.box(x + way * (half - 0.08), 0, z + out - 0.05, 0.28, 0.22, 0.28, ["stone", 4], {skip: "bottom"})
        }
        mesh.beam([x - half, low - 0.02, z + out - 0.05], [x + half, low - 0.02, z + out - 0.05], 0.09, 0.09, ["doorBlue", 5])
        overDoor(mesh, built, house, () => drawEmblem(mesh, "sleeve"))
    },
    tag(mesh, random, built, house) {
        overDoor(mesh, built, house, () => drawEmblem(mesh, "tag"), {scale: 1.25})
    },
    ladder(mesh, random, built, house) {
        const [width, depth] = built.footprint
        const [x, foot, head] = [-width / 2 + 1.15, [0, depth / 2 + 1.35], [built.eaves + 1.25, depth / 2 - 0.62]]
        const at = (side, part) => [x + side, foot[0] + (head[0] - foot[0]) * part, foot[1] + (head[1] - foot[1]) * part]
        for (const side of [-0.32, 0.32]) mesh.beam(at(side, 0), at(side, 1), 0.1, 0.13, ["straw", 4])
        for (let rung = 1; rung < 12; rung++)
            mesh.beam(at(-0.36, rung / 12), at(0.36, rung / 12), 0.07, 0.07, ["oak", 5], {skip: "top bottom"})
        overDoor(mesh, built, house, () => drawEmblem(mesh, "mallet"), {scale: 1.25})
    },
    table(mesh, random, built) {
        const [width, depth] = built.footprint
        // a long table before the kitchen with the place nearest the door left clear
        mesh.at(-width / 2 + 1.75, 0, depth / 2 + 1.15, 0, () => {
            const long = 3.1
            for (let board = 0; board < 3; board++)
                mesh.box(0, 0.7, -0.29 + board * 0.29, long, 0.07, 0.28, ["oak", 4.4 + (board % 2) * 0.8])
            for (const x of [-long / 2 + 0.35, long / 2 - 0.35]) {
                mesh.box(x, 0, 0, 0.1, 0.7, 0.62, ["oakDark", 4], {skip: "bottom top"})
                mesh.box(x, 0, 0, 0.16, 0.08, 0.8, ["oakDark", 5], {skip: "bottom"})
            }
            for (const [z, from, to] of [
                [0.72, -long / 2 + 0.1, long / 2 - 1.05],
                [-0.72, -long / 2 + 0.1, long / 2 - 0.1]
            ]) {
                const [middle, wide] = [(from + to) / 2, to - from]
                mesh.box(middle, 0.4, z, wide, 0.07, 0.32, ["oak", 5])
                for (const x of [from + 0.25, to - 0.25]) mesh.box(x, 0, z, 0.09, 0.4, 0.26, ["oakDark", 4], {skip: "bottom top"})
            }
            for (const x of [-1.1, -0.4, 0.35]) {
                mesh.cylinder(x, 0.77, 0.18, 0.13, 0.05, 8, ["paper", 5], {topRadius: 0.15})
                mesh.cylinder(x + 0.24, 0.77, 0.1, 0.05, 0.13, 6, ["ironstone", 5])
            }
            mesh.box(-0.7, 0.77, -0.16, 0.42, 0.16, 0.2, ["roofOchre", 5], {chamfer: 0.05})
            mesh.cylinder(0.05, 0.77, -0.2, 0.12, 0.24, 7, ["clothBlue", 5], {topRadius: 0.08})
        })
    },
    anvil(mesh, random, built) {
        const [width, depth] = built.footprint
        mesh.at(-width / 2 + 1.6, 0, depth / 2 + 1.25, 0.25, () => {
            mesh.cylinder(0, 0, 0, 0.52, 0.55, 9, ["bark", 4], {topRadius: 0.46, topPaint: ["oak", 5]})
            mesh.cylinder(0, 0.36, 0, 0.5, 0.09, 9, IRON, {top: false})
            mesh.at(0, 0.55, 0, 0, () => {
                mesh.box(0, 0, 0, 0.72, 0.14, 0.46, ["iron", 3], {taper: 0.04})
                mesh.box(0, 0.14, 0, 0.4, 0.2, 0.3, ["iron", 3], {skip: "bottom"})
                mesh.box(0, 0.34, 0, 0.98, 0.26, 0.42, ["iron", 5], {faces: {top: ["iron", 7]}})
                // the horn to one side and the heel to the other
                mesh.beam([0.46, 0.47, 0], [1.02, 0.52, 0], 0.36, 0.22, ["iron", 5.4], {taper: [0.15, 0.08], skip: "bottom"})
                mesh.beam([-0.46, 0.5, 0], [-0.72, 0.5, 0], 0.38, 0.18, ["iron", 5], {skip: "bottom"})
                mesh.group(() => {
                    mesh.translate(-0.02, 0.62, 0.02).rotateY(0.6)
                    mesh.box(0, 0.05, 0, 0.36, 0.2, 0.2, ["iron", 6])
                    mesh.beam([0, 0.14, 0.05], [0.05, 0.16, 0.85], 0.07, 0.07, ["straw", 4])
                })
            })
        })
        // the coals of the side court
        mesh.at(width / 2 - 0.9, 0, depth / 2 + 0.85, 0, () => {
            mesh.box(0, 0, 0, 1.1, 0.5, 0.9, ["ironstone", 3.4], {skip: "bottom"})
            mesh.box(0, 0.5, 0, 0.9, 0.12, 0.7, ["charcoal", 3], {taper: 0.12})
        })
    },
    frame(mesh, random, built) {
        const [x, y, z] = built.ridgeAt
        mesh.at(x, y - 0.35, z, 0, () => {
            mesh.box(0, 0, 0, 2.3, 0.5, 1.2, ["doorBlue", 3.4], {skip: "bottom"})
            mesh.box(0, 0.5, 0, 2.5, 0.1, 1.4, ["oak", 5])
            mesh.translate(0, 0.6, 0)
            for (const side of [-0.92, 0.92]) mesh.box(side, 0, 0, 0.2, 2.0, 0.22, ["paper", 3.6], {skip: "bottom"})
            mesh.box(0, 1.84, 0, 2.3, 0.22, 0.24, ["paper", 4.4])
            mesh.box(0, 0.16, 0, 1.7, 0.16, 0.2, ["paper", 3.6])
            // the cross wires and the ring to sight through
            mesh.beam([-0.86, 1.06, 0], [0.86, 1.06, 0], 0.06, 0.06, BRASS, {...flat, skip: "top bottom"})
            mesh.beam([0, 0.3, 0], [0, 1.86, 0], 0.06, 0.06, BRASS, {skip: "top bottom"})
            mesh.at(0, 1.06, -0.05, 0, () => mesh.ring(0.26, 0.38, 0.1, 12, BRASS))
        })
    },
    key(mesh, random, built) {
        const [x, y, z] = built.ridgeAt
        mesh.at(x, y - 0.1, z, 0, () => {
            mesh.box(0, 0, 0, 0.7, 0.42, 0.7, ["stone", 4.6], {skip: "bottom", chamfer: 0.08})
            mesh.translate(0, 0.42, 0).scale(0.95)
            // the key lies on a dark shield, or its gold would be lost before leaves and roofs
            const edge = [[-0.52, 0], [0.52, 0], [0.9, 0.55], [0.9, 2.5], [-0.9, 2.5], [-0.9, 0.55]] // prettier-ignore
            mesh.group(() => mesh.translate(0, 0, -0.06).extrude(edge, 0.12, ["doorBlue", 3], {side: ["brass", 4.6]}))
            for (const turn of [0, Math.PI])
                mesh.at(0, 0.12, 0, turn, () => {
                    mesh.translate(0, 0, 0.06).scale(0.94, 0.94, 0.6)
                    mesh.box(0, 0, 0.08, 0.2, 1.35, 0.17, BRASS, {skip: "back"})
                    mesh.box(0, 1.16, 0.08, 0.36, 0.13, 0.26, ["brass", 6], {skip: "back"})
                    for (const [low, wide] of [
                        [0.1, 0.42],
                        [0.42, 0.56]
                    ])
                        mesh.box(0.1 + wide / 2, low, 0.08, wide, 0.21, 0.15, BRASS, {skip: "back"})
                    // a bow of three rings
                    for (const [x, y, radius] of [
                        [0, 2.02, 0.34],
                        [-0.33, 1.6, 0.27],
                        [0.33, 1.6, 0.27]
                    ])
                        mesh.at(x, y, y * 0.004, 0, () =>
                            mesh.ring(radius * 0.52, radius, 0.16, 12, ["brass", 5.6], {skip: "back"})
                        )
                })
        })
    },
    governor(mesh, random, built, house, moving) {
        const [x, y, z] = built.ridgeAt
        mesh.at(x, y - 0.8, z, 0, () => {
            mesh.box(0, 0, 0, 1.7, 1.45, 1.7, ["doorBlue", 3.6], {skip: "bottom"})
            for (let side = 0; side < 4; side++)
                mesh.at(0, 0, 0, (side * Math.PI) / 2, () => {
                    for (let slat = 0; slat < 3; slat++)
                        mesh.box(0, 0.72 + slat * 0.22, 0.87, 1.3, 0.12, 0.1, ["paper", 3.4], {skip: "back"})
                })
            mesh.at(0, 1.45, 0, Math.PI / 4, () =>
                mesh.lathe(
                    [
                        [1.42, 0],
                        [1.36, 0.1],
                        [0.9, 0.5],
                        [0.3, 0.68]
                    ],
                    4,
                    COPPER,
                    {bottom: true, topPaint: ["ironstone", 6]}
                )
            )
        })
        const spinner = meshOf(part => {
            part.cylinder(0, 0, 0, 0.08, 1.75, 6, ["iron", 3])
            part.cylinder(0, 1.68, 0, 0.17, 0.2, 7, ["ironstone", 6], {topRadius: 0.06})
            part.cylinder(0, 0.42, 0, 0.16, 0.16, 7, ["ironstone", 5])
            for (const way of [-1, 1]) {
                part.beam([way * 0.08, 1.6, 0], [way * 0.88, 0.72, 0], 0.09, 0.09, ["iron", 3], flat)
                part.beam([way * 0.1, 0.5, 0], [way * 0.5, 1.12, 0], 0.07, 0.07, ["iron", 3], flat)
                part.at(way * 0.92, 0.62, 0, 0, () =>
                    part.lathe(
                        [
                            [0.1, -0.29],
                            [0.27, -0.14],
                            [0.3, 0.02],
                            [0.22, 0.21],
                            [0.07, 0.3]
                        ],
                        8,
                        ["ironstone", 5.6],
                        {
                            bottom: true,
                            paints: [
                                ["ironstone", 1.6],
                                ["ironstone", 2.4],
                                ["ironstone", 3],
                                ["ironstone", 4.4]
                            ]
                        }
                    )
                )
            }
        })
        moving.push({name: "governor", mesh: spinner, at: [x, y + 1.3, z]})
    },
    square(mesh, random, built, house) {
        overDoor(mesh, built, house, () => drawEmblem(mesh, "square"), {scale: 1.3})
    },
    frames(mesh, random, built) {
        // three empty gilt frames over the front, of three sizes
        const [, y, z] = built.emblemAt
        for (const [x, wide, high] of [
            [-1.35, 0.95, 1.2],
            [0, 1.25, 1.55],
            [1.35, 0.95, 1.2]
        ])
            mesh.at(x, y - 0.72, z - 0.05, 0, () => {
                mesh.beam([0, 0.02, -0.5], [0, 0.02, 0.02], 0.08, 0.08, IRON)
                mesh.rotateX(-0.16)
                mesh.panel(-wide / 2 + 0.1, wide / 2 - 0.1, 0.1, high - 0.1, -0.02, ["doorBlue", 2.6])
                mesh.group(() =>
                    mesh
                        .translate(0, 0, -0.05)
                        .rotateY(Math.PI)
                        .panel(-wide / 2, wide / 2, 0, high, 0, ["oakDark", 3])
                )
                for (const way of [-1, 1])
                    mesh.box((way * (wide - 0.16)) / 2, 0, 0.02, 0.17, high, 0.15, ["brass", 4.6 + way * 0.4])
                for (const level of [0, high - 0.17])
                    mesh.box(0, level, 0.03, wide + 0.06, 0.17, 0.17, ["brass", level ? 6 : 4.4])
            })
    },
    plumb(mesh, random, built) {
        const {top, eaves, footprint} = built
        const [width, depth] = footprint
        const z = depth / 2
        const ridge = built.ridgeAt[1]
        // the last rafters stand bare past the slates, and the ridge beam goes on to carry the line
        for (const out of [0.62, 1.12]) {
            for (const way of [-1, 1])
                mesh.beam(
                    [0, ridge + 0.02, z + out],
                    [way * (width / 2 + 0.2), eaves - 0.16, z + out],
                    0.13,
                    0.17,
                    ["straw", 4],
                    flat
                )
            mesh.beam(
                [-width / 2 + 0.7, eaves + 0.42, z + out],
                [width / 2 - 0.7, eaves + 0.42, z + out],
                0.1,
                0.14,
                ["straw", 5],
                flat
            )
        }
        mesh.beam([0, ridge - 0.08, z - 0.4], [0, ridge - 0.08, z + 1.75], 0.2, 0.24, ["straw", 4.6])
        const line = Math.min(2.3, top - 3.1)
        mesh.beam([0, ridge - 0.1, z + 1.55], [0, ridge - line, z + 1.55], 0.045, 0.045, ["paper", 5], {skip: "top bottom"})
        mesh.at(0, ridge - line - 0.9, z + 1.55, 0, () =>
            mesh.lathe(
                [
                    [0.015, 0],
                    [0.25, 0.42],
                    [0.27, 0.62],
                    [0.1, 0.74],
                    [0.1, 0.92]
                ],
                8,
                BRASS,
                {
                    paints: [
                        ["brass", 4],
                        ["brass", 5.4],
                        ["brass", 6],
                        ["brass", 5]
                    ]
                }
            )
        )
    },
    dollhouse(mesh, random, built, house) {
        overDoor(mesh, built, house, () => drawEmblem(mesh, "dollhouse"), {scale: 1.3, lean: 0.08})
    },
    scales(mesh, random, built, house) {
        // a beam and its pans on the ridge: over its middle, or on a house that looks east or west over the end to the south
        const {ridgeAt, footprint} = built
        const south = southOf(house)
        mesh.at(ridgeAt[0] + (south * footprint[0]) / 4, ridgeAt[1] - 0.1, ridgeAt[2], -house.turn, () => {
            mesh.box(0, 0, 0, 0.8, 0.34, 0.8, ["doorBlue", 4], {skip: "bottom"})
            mesh.translate(0, 1.42, 0).scale(1.75)
            drawEmblem(mesh, "scales")
        })
    }
}

/** Whether a trade has something of its own to set out; the others have a board over the door, or their building says it. */
export const hasTrade = name => Object.hasOwn(TRADES, name)

/** Draws what a trade sets out for a built house of the layout; what moves is added to `moving`. */
export const drawTrade = (mesh, random, name, built, house, moving = []) => TRADES[name](mesh, random, built, house, moving)

/** What stands on the ground before a house, for the walk grid: a middle and a size in the house's frame. */
export const YARDS = {
    table: ([width, depth]) => ({at: [-width / 2 + 1.75, depth / 2 + 1.15], size: [3.2, 1.8]}),
    anvil: ([width, depth]) => ({at: [-width / 2 + 1.6, depth / 2 + 1.25], size: [1.4, 1.1]}),
    ladder: ([width, depth]) => ({at: [-width / 2 + 1.15, depth / 2 + 0.7], size: [0.9, 1.4]})
}
