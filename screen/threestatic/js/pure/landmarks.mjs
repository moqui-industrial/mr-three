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
// The landmarks people find their way by: the receiving barn with its hoist, the clock house, the gatehouse and the
// mill. As with a house, +z is the front, the origin is on the ground at the middle of the footprint, and a seed always
// gives the same building. What moves (sling, hands, wheel) is a part of its own, with the point it hangs or turns on.
import {Mesh, meshOf, randomOf} from "./mesh.mjs"
import {chimney, doorAt, masonry, onWall, quoins, windowAt} from "./parts.mjs"
import {buildRoof, leanTo} from "./roof.mjs"
import {THRESHOLD, buildHouse} from "./house.mjs"
import {SIDE_NAMES, STONE, TIMBER, shell, sizeOf, within} from "./shell.mjs"

export {buildClockHouse} from "./clock-house.mjs"
export {EMBLEMS, buildEmblem} from "./emblems.mjs"
export {LANDMARK_LIMIT} from "./shell.mjs"

/** A crate or a barrel for a quay. */
function crate(mesh, random, x, y, z, size, turn) {
    mesh.at(x, y, z, turn, () => {
        mesh.box(0, 0, 0, size, size * 0.8, size * 0.9, ["straw", 3 + random.pick([0, 0.6, 1])], {skip: "bottom"})
        for (const level of [0.08, 0.62])
            mesh.box(0, size * level, 0, size + 0.03, size * 0.12, size * 0.9 + 0.03, "bark", {skip: "bottom"})
    })
}
function barrel(mesh, x, z) {
    mesh.at(x, 0, z, 0, () =>
        mesh.lathe(
            [
                [0.24, 0],
                [0.31, 0.22],
                [0.32, 0.26],
                [0.32, 0.56],
                [0.31, 0.6],
                [0.24, 0.82]
            ],
            9,
            "oak",
            {
                paints: [
                    ["oak", 3],
                    ["iron", 4],
                    ["oak", 4],
                    ["iron", 4],
                    ["oak", 3]
                ],
                topPaint: ["oakDark", 5]
            }
        )
    )
}

/**
 * The receiving barn. The water side is +z: it has the big door and the hoist. The staff door is on the landward side,
 * -z, and a lean-to store is on the west side, -x.
 * spec: width (9), depth (11), eaves (3.6), pitch (degrees, 34), tip (the hoist's height, 8), reach (how far the tip
 * stands out from the wall, 3.6), seed.
 *
 * Returns the arrays with door (the staff door, as buildHouse gives one), bigDoor (the same), footprint, and the parts
 * of the hoist: sling (arrays, whose origin is its hook), rope (arrays of one metre of rope hanging from its origin, to
 * be scaled in y), slingAt (where the rope leaves the pulley) and travel (how many metres below slingAt the hook is
 * when the sling's pan stands on the ground).
 */
export const buildBarn = (spec = {}) => within("barn", detail => drawBarn(spec, detail))

function drawBarn(spec, detail) {
    const size = (...rest) => sizeOf("barn", spec, ...rest)
    const [width, depth, eaves] = [size("width", 9, 7, 14), size("depth", 11, 7, 18), size("eaves", 3.6, 3.5, 5)]
    const [pitch, tip, reach] = [size("pitch", 34, 25, 45), size("tip", 8, 7, 11), size("reach", 3.6, 2, 5)]
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    const [bigWidth, bigHeight] = [3.3, 2.95]
    shell(
        mesh,
        random,
        width,
        depth,
        eaves,
        (side, half) => {
            if (side === "front") {
                const holes = [
                    doorAt(mesh, random, 0, THRESHOLD, {
                        kind: "double",
                        width: bigWidth,
                        height: bigHeight,
                        role: STONE,
                        leafRole: TIMBER,
                        blocks: 6
                    })
                ]
                for (const x of [-half + 1.25, half - 1.25])
                    holes.push(windowAt(mesh, random, x, 1.75, {width: 0.5, height: 0.6, full: false}))
                return holes
            }
            if (side === "back") {
                const holes = [
                    doorAt(mesh, random, 0, THRESHOLD, {kind: "single", width: 1.1, height: 2.4, role: STONE, leafRole: TIMBER})
                ]
                for (const x of [-half * 0.55, half * 0.55])
                    holes.push(windowAt(mesh, random, x, 1.1, {width: 0.85, height: 1.1, full: false}))
                return holes
            }
            const count = side === "right" ? 3 : 1
            return Array.from({length: count}, (_, at) =>
                windowAt(mesh, random, side === "right" ? (at - 1) * depth * 0.3 : -half + 1.6, 1.3, {
                    width: 0.7,
                    height: 0.85,
                    full: false
                })
            )
        },
        {detail}
    )
    let roof
    mesh.group(() => {
        mesh.rotateY(Math.PI / 2)
        roof = buildRoof(mesh, random, {
            kind: "gable",
            length: depth,
            span: width,
            eaves,
            pitch,
            over: 0.45,
            overEnd: 0.5,
            row: 0.72 / detail,
            width: 1.15 / detail
        })
        // The chimneys stand at the landward end, clear of the hoist.
        chimney(mesh, random, depth / 2 - 1.2, roof.top - 0.9, 0, roof.top + 1.05, {courses: 3})
        chimney(mesh, random, depth / 2 - 3.6, roof.top - 0.9, 0, roof.top + 0.85, {courses: 3, pots: 1, width: 0.8})
    })

    if (tip < roof.top + 0.4) {
        throw new Error(`barn.tip: ${tip} m is not above the ridge, which is at ${roof.top.toFixed(1)} m`)
    }

    // The jib: one heavy timber from under the ridge, rising to its tip over the water, on a post and a brace.
    const wall = depth / 2
    const heel = roof.top - 1.15
    const end = [0, tip - 0.3, wall + reach]
    // How high the jib's middle is where it passes the wall: the post ends inside it.
    const crossing = heel + ((end[1] - heel) * 1.5) / (reach + 1.4)
    mesh.box(0, eaves - 0.05, wall + 0.13, 0.32, crossing - eaves + 0.05, 0.26, [TIMBER, 4], {skip: "back top"})
    mesh.beam([0, heel, wall - 1.4], end, 0.36, 0.42, [TIMBER, 5])
    mesh.beam(
        [0, eaves + 0.35, wall + 0.2],
        [0, heel + (end[1] - heel) * 0.66, wall + (reach + 1.4) * 0.66 - 1.4],
        0.28,
        0.3,
        [TIMBER, 4],
        {skip: "top bottom"}
    )
    // Its head: an iron band, a cheek on each side and the pulley between them.
    mesh.box(0, tip - 0.62, end[2] - 0.05, 0.46, 0.62, 0.5, [TIMBER, 5], {chamfer: 0.06})
    mesh.box(0, tip - 0.4, end[2] - 0.05, 0.5, 0.13, 0.54, ["iron", 4])
    mesh.at(0, tip - 0.72, end[2] - 0.02, Math.PI / 2, () =>
        mesh.group(() => mesh.translate(0, 0, -0.07).ring(0.05, 0.19, 0.14, 10, ["brass", 4]))
    )
    for (const x of [-0.12, 0.12]) mesh.box(x, tip - 0.86, end[2] - 0.02, 0.05, 0.3, 0.16, "iron", {skip: "top"})

    // The lean-to store on posts along the west side.
    onWall(mesh, "left", width, depth, () => {
        const [from, to, out] = [-0.6, depth / 2 - 0.4, 2.3]
        leanTo(mesh, random, from - 0.25, to + 0.25, eaves - 0.12, eaves - 1.05, out + 0.3, {row: 0.7, width: 1.1})
        const plate = eaves - 1.12
        mesh.beam([from, plate - 0.02, out], [to, plate - 0.02, out], 0.18, 0.18, [TIMBER, 4])
        const posts = Math.max(2, Math.round((to - from) / 2.3))
        for (let at = 0; at <= posts; at++) {
            const x = from + ((to - from) * at) / posts
            mesh.box(x, 0, out, 0.36, 0.36, 0.36, ["stone", 4], {skip: "bottom", taper: 0.03})
            mesh.box(x, 0.36, out, 0.18, plate - 0.4, 0.18, [TIMBER, 4], {skip: "bottom top"})
            for (const way of [-1, 1]) {
                if ((at === 0 && way < 0) || (at === posts && way > 0)) continue
                mesh.beam([x, plate - 0.6, out], [x + way * 0.5, plate - 0.1, out], 0.11, 0.11, [TIMBER, 5], {skip: "top bottom"})
            }
        }
        for (let at = 0; at < 4; at++)
            crate(mesh, random, from + 0.7 + at * 1.05, 0, 0.7 + (at % 2) * 0.3, random.between(0.6, 0.8), random.around(0, 0.2))
        crate(mesh, random, from + 1.2, 0.62, 0.8, 0.55, 0.3)
    })
    crate(mesh, random, width / 2 - 1.1, 0, wall + 0.75, 0.75, 0.1)
    crate(mesh, random, width / 2 - 1.95, 0, wall + 0.8, 0.6, -0.2)
    barrel(mesh, -width / 2 + 1.1, wall + 0.6)
    barrel(mesh, -width / 2 + 1.8, wall + 0.7)

    const drop = 1.75
    const sling = meshOf(part => {
        part.cylinder(0, -0.3, 0, 0.09, 0.32, 6, "iron", {bottom: true})
        part.at(0, -0.42, 0, 0, () => part.group(() => part.translate(0, 0, -0.03).ring(0.07, 0.13, 0.06, 8, "iron")))
        for (let at = 0; at < 4; at++) {
            const angle = Math.PI / 4 + (at * Math.PI) / 2
            part.beam([0, -0.48, 0], [Math.sin(angle) * 0.62, -drop + 0.26, Math.cos(angle) * 0.62], 0.05, 0.05, ["straw", 5], {
                skip: "top bottom"
            })
        }
        // A shallow round pan, seen into from above.
        part.at(0, -drop, 0, 0, () => {
            part.lathe(
                [
                    [0.36, 0],
                    [0.62, 0.12],
                    [0.7, 0.26]
                ],
                12,
                ["oak", 5],
                {
                    bottom: true,
                    top: false,
                    paints: [
                        ["oak", 4],
                        ["straw", 4]
                    ]
                }
            )
            part.lathe(
                [
                    [0.7, 0.26],
                    [0.63, 0.26],
                    [0.5, 0.1]
                ],
                12,
                ["straw", 5],
                {
                    topPaint: ["oak", 3],
                    paints: [
                        ["straw", 6],
                        ["oak", 3]
                    ]
                }
            )
        })
    })
    const slingAt = [0, tip - 0.86, end[2] - 0.02]
    const rope = meshOf(part => part.cylinder(0, -1, 0, 0.035, 1, 5, ["straw", 4], {top: false}))
    return {
        ...mesh.toArrays(),
        sling,
        rope,
        slingAt,
        travel: slingAt[1] - drop - 0.02,
        tip,
        eaves,
        top: roof.top,
        door: {at: [0, THRESHOLD, -wall], width: 1.1, height: 2.4, facing: [0, 0, -1]},
        bigDoor: {at: [0, THRESHOLD, wall], width: bigWidth, height: bigHeight, facing: [0, 0, 1]},
        footprint: [width, depth]
    }
}

/**
 * The gatehouse: two towers of ironstone with an open gate between them, its leaves folded back into the town, and a
 * piece of the town wall on each side. Its front, +z, is the town side, so a visitor comes in from -z.
 * spec: gap (between the towers, 4.6, at least 4.2, which leaves 4 m clear), tower (width, 2.6), height (4.4, without
 * the cap), wall (length of each piece of wall, 4; 0 for none), seed. Returns the arrays with gate {at, width},
 * footprint and fingerpost, where the signpost stands.
 */
export function buildGatehouse(spec = {}) {
    const size = (...rest) => sizeOf("gatehouse", spec, ...rest)
    const [gap, tower, height, wall] = [
        size("gap", 4.6, 4.2, 8),
        size("tower", 2.6, 1.8, 4),
        size("height", 4.4, 3, 7),
        size("wall", 4, 0, 12)
    ]
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    if (wall && wall < 1) throw new Error(`gatehouse.wall: ${wall} is neither 0 nor at least 1`)
    const middle = gap / 2 + tower / 2
    for (const way of [-1, 1]) {
        mesh.group(() => {
            mesh.translate(way * middle, 0, 0)
            // Courses of large stones: a core whose rows differ, with blocks proud of it. The lowest stands out beyond
            // the cornerstones, which start on it.
            const courses = Math.round(height / 0.62)
            for (let at = 0; at < courses; at++) {
                const grow = at === 0 ? 0.26 : random.around(0, 0.03)
                mesh.box(
                    0,
                    (height * at) / courses,
                    0,
                    tower - 0.08 + grow,
                    height / courses,
                    tower - 0.08 + grow,
                    [STONE, 3.7 + random.pick([-0.7, 0, 0, 0.7])],
                    {skip: "bottom"}
                )
            }
            for (const side of SIDE_NAMES) {
                onWall(mesh, side, tower - 0.06, tower - 0.06, () =>
                    masonry(mesh, random, {
                        x0: -tower / 2 + 0.4,
                        x1: tower / 2 - 0.4,
                        y0: height / courses,
                        y1: height,
                        role: STONE,
                        part: 0.55,
                        shades: [-1, -0.6, 0.6, 1],
                        course: 0.62,
                        stone: 0.8
                    })
                )
            }
            quoins(mesh, random, tower, tower, height, STONE, {
                from: height / courses,
                course: 0.62,
                long: 0.95,
                short: 0.6,
                proud: 0.05
            })
            // The faceted cap: an overhanging course, then a steep and a flat slope.
            const cap = tower / 2
            const ring = (reach, y) =>
                [
                    [1, 1],
                    [1, -1],
                    [-1, -1],
                    [-1, 1]
                ].map(([x, z]) => [x * reach + random.around(0, 0.015), y, z * reach + random.around(0, 0.015)])
            mesh.loft(
                [
                    ring(cap + 0.05, height),
                    ring(cap + 0.2, height + 0.1),
                    ring(cap + 0.2, height + 0.5),
                    ring(cap * 0.6, height + 1.15),
                    ring(0.12, height + 1.5)
                ],
                [STONE, 4],
                {
                    paints: [
                        [STONE, 3],
                        [STONE, 4.4],
                        [STONE, 5],
                        [STONE, 6]
                    ],
                    topPaint: [STONE, 6]
                }
            )
            // The town wall, with its merlons.
            if (wall) {
                const [thick, high] = [0.8, 2.0]
                mesh.at(way * (tower / 2 + wall / 2), 0, 0, 0, () => {
                    mesh.box(0, 0, 0, wall, high, thick, [STONE, 3.6], {skip: "bottom"})
                    for (const side of ["front", "back"]) {
                        onWall(mesh, side, wall, thick, () =>
                            masonry(mesh, random, {
                                x0: -wall / 2 + 0.05,
                                x1: wall / 2 - 0.05,
                                y0: 0,
                                y1: high,
                                role: STONE,
                                part: 0.6,
                                shades: [-1, -0.6, 0.6, 1],
                                course: 0.5,
                                stone: 0.85
                            })
                        )
                    }
                    const teeth = Math.max(1, Math.round(wall / 1.35))
                    for (let tooth = 0; tooth < teeth; tooth++) {
                        mesh.box(
                            -wall / 2 + (wall * (tooth + 0.5)) / teeth,
                            high,
                            0,
                            (wall / teeth) * 0.6,
                            0.45 + random.around(0, 0.05),
                            thick + 0.08,
                            [STONE, 4 + random.pick([-0.6, 0, 0.6, 1])],
                            {skip: "bottom", random, uneven: 0.02, chamfer: 0.04}
                        )
                    }
                })
            }
        })
        // A leaf of the gate, hung on the tower's inner corner and folded back almost flat against the way in.
        mesh.at(way * (gap / 2 + 0.08), 0, tower / 2 + 0.12, way * 1.62, () => gateLeaf(mesh, random, way, gap / 2 - 0.25))
    }
    // The fingerpost of the street sign, inside the gate and clear of the way.
    const post = [-middle, 0, tower / 2 + 1.5]
    mesh.at(...post, 0, () => {
        mesh.box(0, 0, 0, 0.3, 0.2, 0.3, ["stone", 4], {skip: "bottom"})
        mesh.box(0, 0.2, 0, 0.13, 2.5, 0.13, [TIMBER, 4], {skip: "bottom", taper: 0.01, chamfer: 0.03})
        for (const [y, turn, way] of [
            [2.25, 0.25, 1],
            [1.95, -0.5, -1],
            [1.65, 0.9, 1]
        ]) {
            mesh.group(() =>
                mesh
                    .translate(0, y, 0)
                    .rotateY(turn)
                    .translate(way > 0 ? 0 : -1.0, 0, 0.07)
                    .extrude(
                        way > 0
                            ? [
                                  [-0.12, 0],
                                  [0.85, 0],
                                  [1.0, 0.12],
                                  [0.85, 0.24],
                                  [-0.12, 0.24]
                              ]
                            : [
                                  [0, 0.12],
                                  [0.15, 0],
                                  [1.12, 0],
                                  [1.12, 0.24],
                                  [0.15, 0.24]
                              ],
                        0.05,
                        ["paper", 4],
                        {side: ["oak", 4]}
                    )
            )
        }
    })
    return {
        ...mesh.toArrays(),
        gate: {at: [0, 0, 0], width: gap},
        fingerpost: post,
        footprint: [gap + 2 * tower + 2 * wall, tower],
        emblemAt: [middle, height * 0.62, tower / 2 + 0.12],
        top: height + 1.5
    }
}

/** A gate leaf from its hinge at x = 0 toward the middle (away from `way`), planked on both sides, its top a slope. */
function gateLeaf(mesh, random, way, width) {
    const [low, high] = [2.15, 2.65]
    const top = x => low + (high - low) * Math.sin((Math.min(1, Math.abs(x) / width) * Math.PI) / 2)
    const [x0, x1] = way > 0 ? [-width, 0] : [0, width]
    const boards = Math.round(width / 0.27)
    mesh.planks(x0, x1, 0.12, top, 0.035, boards, [TIMBER, 4.2], random)
    mesh.group(() => mesh.rotateY(Math.PI).planks(-x1, -x0, 0.12, x => top(x), 0.035, boards, [TIMBER, 4.2], random))
    const side = [TIMBER, 5]
    for (const x of [x0, x1]) mesh.box(x, 0.05, 0, 0.14, top(x) + 0.1, 0.17, side)
    for (const y of [0.35, 1.75]) mesh.box((x0 + x1) / 2, y, 0, width, 0.15, 0.15, side, {skip: "left right"})
    for (const [from, to] of [
        [0.5, 1.75],
        [1.75, 0.5]
    ])
        mesh.beam([x0 + 0.05, from, 0], [x1 - 0.05, to, 0], 0.12, 0.13, [TIMBER, 5.6], {up: [0, 0, 1], skip: "top bottom"})
    // The curve of the top has a rail of three straight pieces.
    for (let at = 0; at < 3; at++) {
        const [a, b] = [x0 + (width * at) / 3, x0 + (width * (at + 1)) / 3]
        mesh.beam([a, top(a) - 0.03, 0], [b, top(b) - 0.03, 0], 0.13, 0.12, side, {up: [0, 0, 1]})
    }
    for (const z of [0.09, -0.13])
        mesh.group(() => mesh.translate(-way * (width - 0.3), 1.2, z).ring(0.09, 0.14, 0.04, 8, ["brass", 5]))
}

/**
 * The mill: a house of two storeys with its millwheel on the east side, +x. The wheel turns about x.
 * spec: width (9), depth (6), eaves (5.5), wheel (its diameter, 5), seed. Returns the arrays with what buildHouse
 * gives, and wheel (arrays about its own middle), wheelAt, axis (a unit vector) and wheelWidth.
 */
export function buildMill(spec = {}) {
    const size = (...rest) => sizeOf("mill", spec, ...rest)
    const [width, depth, eaves, across] = [
        size("width", 9, 6, 12),
        size("depth", 6, 5.4, 9),
        size("eaves", 5.5, 5, 7),
        size("wheel", 5, 3, 6)
    ]
    const seed = spec.seed ?? 1
    const house = buildHouse({
        width,
        depth,
        eaves,
        storeys: 2,
        door: "arched",
        chimneys: 2,
        shutters: false,
        pitch: 36,
        blind: ["right"],
        seed
    })
    const random = randomOf(`${seed} wheel`)
    const mesh = new Mesh()
    mesh.append(house)
    const [radius, broad] = [across / 2, 1.25]
    // The wheel dips into the race by a tenth of its height, below the ground's level.
    const wheelAt = [width / 2 + 0.45 + broad / 2, radius * 0.8, 0]
    // The pier that carries the far end of the axle, and the stone the near end rests on.
    const outer = wheelAt[0] + broad / 2 + 0.5
    for (let at = 0; at < 4; at++) {
        const high = (wheelAt[1] - 0.15) / 4
        mesh.box(outer, high * at, 0, 0.72 - at * 0.05, high, 1.3 - at * 0.16, [STONE, 4 + random.pick([-0.8, 0, 0.6])], {
            skip: "bottom",
            random,
            uneven: 0.012
        })
    }
    mesh.box(outer, wheelAt[1] - 0.16, 0, 0.5, 0.42, 0.6, ["oakDark", 4], {chamfer: 0.05})
    mesh.box(width / 2 + 0.12, wheelAt[1] - 0.5, 0, 0.3, 0.34, 0.9, [STONE, 5])

    const wheel = meshOf(part => {
        const sides = 16
        part.rotateY(Math.PI / 2)
        for (const way of [-1, 1]) {
            part.group(() =>
                part
                    .translate(0, 0, way * (broad / 2 - 0.09) - 0.09)
                    .ring(radius - 0.62, radius - 0.14, 0.18, sides, ["oak", 4], {side: ["oak", 3]})
            )
            for (let spoke = 0; spoke < 8; spoke++) {
                part.group(() =>
                    part
                        .rotateZ(((spoke + 0.5) * Math.PI) / 4)
                        .box(0, 0.15, way * (broad / 2 - 0.09), 0.17, radius - 0.7, 0.13, ["oak", 4 + (spoke % 2) * 0.6], {
                            skip: "bottom top"
                        })
                )
            }
        }
        for (let paddle = 0; paddle < sides; paddle++) {
            part.group(() =>
                part
                    .rotateZ(((paddle + 0.5) * 2 * Math.PI) / sides)
                    .box(0, radius - 0.6, 0, 0.07, 0.6, broad - 0.02, ["bark", 4 + (paddle % 3) * 0.6])
            )
        }
        part.group(() => part.translate(0, 0, -broad / 2 - 0.45).ring(0.001, 0.17, broad + 0.9, 8, ["iron", 4]))
        part.group(() => part.translate(0, 0, -broad / 2 - 0.05).ring(0.16, 0.36, broad + 0.1, 8, ["oakDark", 5]))
    })
    return {...house, ...mesh.toArrays(), wheel, wheelAt, axis: [1, 0, 0], wheelWidth: broad}
}
