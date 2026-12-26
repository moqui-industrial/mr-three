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
// The Forum steps: a stepped half circle of stone that opens to the gate road, with a roofed reading desk before it, and the ceiba whose
// crown shades them both. The steps' front is +z; their origin is the middle of their footprint.
import {Mesh, randomOf} from "./mesh.mjs"
import {crown, limb} from "./nature.mjs"
import {buildRoof} from "./roof.mjs"

/** The tiers from the paved middle outward: their inner radius and their height. The map draws the same circle. */
const TIERS = [
    [1.75, 0.4],
    [2.5, 0.8],
    [3.25, 1.2],
    [4, 1.6]
]
const OUTER = 4.35
/** The circle's middle lies this far to the front of the footprint's. */
const MIDDLE = 1.6

/** spec: seed. Returns the arrays with footprint, door (where the way in is), top and `deskAt`, the middle of the reading desk. */
export function buildForum({seed = 1, plain = false} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    mesh.group(() => {
        mesh.translate(0, 0, MIDDLE)
        TIERS.forEach(([inner, high], tier) => {
            const outer = tier + 1 < TIERS.length ? TIERS[tier + 1][0] : OUTER
            const below = tier ? TIERS[tier - 1][1] : 0
            const stones = plain ? 6 : 7 + tier * 3
            for (let stone = 0; stone < stones; stone++) {
                const [a, b] = [stone, stone + 1].map(at => Math.PI + (Math.PI * at) / stones)
                const shade = 4.8 + random.pick([-0.9, -0.4, 0, 0.4, 0.9])
                const at = (angle, radius, y) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
                // the seat is worn lighter at its front edge
                mesh.faceTo(
                    [at(a, outer, high), at(b, outer, high), at(b, inner, high), at(a, inner, high)],
                    [0, 1, 0],
                    ["stone", ([x, , z]) => shade + (Math.hypot(x, z) < inner + 0.1 ? 1 : 0)]
                )
                const inward = at((a + b) / 2, -1, 0)
                mesh.faceTo([at(a, inner, below - 0.02), at(a, inner, high), at(b, inner, high), at(b, inner, below - 0.02)], inward, ["stone", shade - 1.6]) // prettier-ignore
                if (tier === TIERS.length - 1)
                    mesh.faceTo(
                        [at(b, outer, 0), at(b, outer, high), at(a, outer, high), at(a, outer, 0)],
                        inward.map(value => -value),
                        ["stone", ([, y]) => shade - 1.8 + y * 0.5]
                    )
            }
            // the ends, which show the steps in profile
            for (const way of [-1, 1]) {
                const points = [
                    [way * inner, 0, 0],
                    [way * outer, 0, 0],
                    [way * outer, high, 0],
                    [way * inner, high, 0]
                ]
                mesh.faceTo(points, [0, 0, 1], ["stone", 4 + (tier % 2) * 0.6])
            }
        })
        // the paved middle, in rings about it
        for (const [from, to, sides] of [
            [0.02, 0.6, 6],
            [0.6, 1.2, 10],
            [1.2, 1.78, 14]
        ])
            for (let at = 0; at < sides; at++) {
                const [a, b] = [(at / sides) * 2 * Math.PI + 0.01, ((at + 1) / sides) * 2 * Math.PI - 0.01]
                const point = (angle, radius) => [Math.cos(angle) * radius, 0.03, Math.sin(angle) * radius]
                mesh.faceTo(
                    [point(a, from), point(b, from), point(b, to), point(a, to)],
                    [0, 1, 0],
                    ["road", 5 + random.around(0, 0.9)]
                )
            }
        // a low pillar ends the steps at each side, with a pot of flowers on it
        for (const way of [-1, 1]) {
            mesh.box(way * (OUTER - 0.3), 0, 0.35, 0.8, 1.05, 0.7, ["ironstone", 4.4], {skip: "bottom", chamfer: 0.05})
            mesh.cylinder(way * (OUTER - 0.3), 1.05, 0.35, 0.2, 0.3, 7, ["ironstone", 5.6], {topRadius: 0.27})
            crown(mesh, random, {
                at: [way * (OUTER - 0.3), 1.5, 0.35],
                size: [0.4, 0.34, 0.4],
                count: 6,
                clump: 0.62,
                flat: -0.2,
                tone: 0.1,
                fresh: true
            })
        }
    })
    const deskAt = [2.45, 0, 2.6]
    mesh.at(...deskAt, 0, () => desk(mesh, random, plain))
    const arrays = mesh.toArrays()
    return {...arrays, footprint: [9, 8], door: {at: [0, 0, 4], facing: [0, 0, 1]}, deskAt, top: arrays.bounds.max[1]}
}

/** A sloping desk with an open book on it, under a small roof on four posts. */
function desk(mesh, random, plain) {
    mesh.box(0, 0, 0, 2.5, 0.12, 1.7, ["stone", 4.6], {skip: "bottom"})
    for (const x of [-1.02, 1.02])
        for (const z of [-0.62, 0.62]) {
            mesh.box(x, 0.12, z, 0.15, 2.3, 0.15, ["doorBlue", 4], {skip: "bottom top"})
            mesh.beam([x, 1.9, z], [x - Math.sign(x) * 0.4, 2.38, z], 0.1, 0.1, ["doorBlue", 5], {skip: "top bottom"})
        }
    for (const z of [-0.62, 0.62]) mesh.beam([-1.15, 2.42, z], [1.15, 2.42, z], 0.15, 0.15, ["doorBlue", 5])
    buildRoof(mesh, random, {
        kind: "gable",
        length: 2.2,
        span: 1.3,
        eaves: 2.46,
        pitch: 36,
        over: 0.3,
        overEnd: 0.3,
        row: plain ? 1 : 0.42,
        width: 0.62,
        plain: true
    })
    mesh.box(0, 0.12, 0.02, 0.36, 0.86, 0.34, ["oakDark", 4], {skip: "bottom", taper: 0.04})
    mesh.group(() => {
        mesh.translate(0, 1.0, 0.04).rotateX(0.42)
        mesh.box(0, 0, 0, 1.15, 0.08, 0.78, ["oak", 4.6])
        for (const way of [-1, 1]) {
            mesh.group(() => {
                mesh.rotateZ(way * 0.09)
                mesh.box(way * 0.25, 0.09, -0.02, 0.48, 0.07, 0.6, ["paper", 6], {skip: "bottom"})
                for (let line = 0; line < 4; line++)
                    mesh.face(
                        [
                            [way * 0.25 - 0.17, 0.164, -0.16 + line * 0.11],
                            [way * 0.25 + 0.17, 0.164, -0.16 + line * 0.11],
                            [way * 0.25 + 0.17, 0.164, -0.2 + line * 0.11],
                            [way * 0.25 - 0.17, 0.164, -0.2 + line * 0.11]
                        ],
                        ["ink", 5]
                    )
            })
        }
    })
}

/**
 * The ceiba by the Forum: roots like walls, a crown that spreads wide and flat, and a face in its bark, to +z, for whoever looks for it.
 * spec: height (11), spread (12), seed.
 */
export function buildCeiba({height = 11, spread = 12, seed = 1} = {}) {
    const mesh = new Mesh()
    const random = randomOf(seed)
    const [trunk, thick] = [height * 0.42, height * 0.082]
    const sides = 9
    const ring = (y, radius, x = 0) =>
        Array.from({length: sides}, (_, at) => {
            const angle = ((at + 0.5) * 2 * Math.PI) / sides
            return [x + Math.sin(angle) * radius, y, Math.cos(angle) * radius]
        })
    mesh.loft(
        [
            ring(-0.05, thick * 1.3),
            ring(0.9, thick * 1.08),
            ring(trunk * 0.62, thick * 0.92),
            ring(trunk + 0.5, thick * 0.84, 0.1)
        ],
        ["bark", 4],
        {
            top: false,
            paints: [
                ["bark", 3.2],
                ["bark", 4],
                ["bark", 4.5]
            ]
        }
    )
    // the roots stand out like the walls of a tent, but not before the face
    for (let at = 0; at < 6; at++) {
        const angle = 0.6 + (at * (2 * Math.PI - 1.2)) / 5 + random.around(0, 0.1)
        mesh.at(0, 0, 0, angle, () => {
            const [high, far, w] = [random.between(1.5, 2.2), random.between(1.5, 2.1), 0.13]
            const [a, b, c] = [
                [high, thick * 0.8],
                [0.42, thick * 1.55],
                [-0.05, thick + far]
            ]
            for (const way of [-1, 1]) {
                const face = [
                    [way * w, -0.05, thick * 0.7],
                    [way * w * 0.5, -0.05, c[1]],
                    [way * w * 0.6, b[0], b[1]],
                    [way * w * 0.7, a[0], a[1]]
                ]
                mesh.face(way > 0 ? face.reverse() : face, ["bark", 3.4 + way * 0.4])
            }
            mesh.face([[-w * 0.6, b[0], b[1]], [w * 0.6, b[0], b[1]], [w * 0.7, a[0], a[1]], [-w * 0.7, a[0], a[1]]], ["bark", 5]) // prettier-ignore
            mesh.face([[-w * 0.5, -0.05, c[1]], [w * 0.5, -0.05, c[1]], [w * 0.6, b[0], b[1]], [-w * 0.6, b[0], b[1]]], ["bark", 4.6]) // prettier-ignore
        })
    }
    // the face: brows, eyes, a nose and a slow smile
    mesh.group(() => {
        mesh.translate(0, 2.05, thick * 0.93)
        for (const way of [-1, 1]) {
            mesh.beam([way * 0.12, 0.33, 0.02], [way * 0.42, 0.4, -0.08], 0.09, 0.12, ["bark", 5.6], flatUp)
            mesh.box(way * 0.25, 0.12, 0, 0.17, 0.1, 0.08, ["ink", 3])
            mesh.box(way * 0.23, 0.15, 0.03, 0.05, 0.05, 0.05, ["paper", 5])
        }
        mesh.box(0, -0.16, 0.04, 0.16, 0.36, 0.18, ["bark", 5.4], {taper: [0.03, 0.05]})
        const smile = [-0.34, -0.16, 0.16, 0.34].map((x, at) => [x, at % 3 ? -0.42 : -0.32, 0.03 - Math.abs(x) * 0.22])
        for (let at = 1; at < 4; at++) mesh.beam(smile[at - 1], smile[at], 0.07, 0.09, ["ink", 3], flatUp)
    })
    const radius = spread / 2
    const high = trunk + 1.7
    const limbs = 7
    for (let at = 0; at < limbs; at++) {
        const angle = (at * 2 * Math.PI) / limbs + random.around(0, 0.16)
        const reach = radius * random.between(0.5, 0.64)
        const end = [Math.sin(angle) * reach, high + random.between(0.2, 0.7), Math.cos(angle) * reach]
        limb(mesh, [0.1, trunk - 0.1, 0], end, thick * 0.5, thick * 0.2, 5, ["bark", 4 + (at % 2) * 0.7])
    }
    // a wide flat crown, and a second one over it
    const top = height - high
    crown(mesh, random, {
        at: [0, high + top * 0.32, 0],
        size: [radius, top * 0.42, radius],
        count: 64,
        clump: 0.5,
        flat: -0.5,
        dark: "leaf"
    })
    crown(mesh, random, {
        at: [0.3, high + top * 0.62, -0.2],
        size: [radius * 0.66, top * 0.36, radius * 0.66],
        count: 28,
        clump: 0.6,
        flat: -0.1,
        tone: 0.18
    })
    return {...mesh.toArrays(), height, spread}
}
const flatUp = {up: [0, 0, 1]}
