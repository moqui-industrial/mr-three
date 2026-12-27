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
// Trees, shrubs and the small things of a street. A tree or shrub stands on the origin; the furniture
// faces +z. Crowns are clusters of faceted lumps, lighter above than below, as in the concept paintings.
import {Mesh, cross, dot, randomOf, subtract, unit} from "./mesh.mjs"
import {LAMP, freshAt} from "./palette.mjs"
import {sizeOf as sizeOfKind} from "./shell.mjs"

const GOLDEN = (1 + Math.sqrt(5)) / 2
const ICO_POINTS = [
    [-1, GOLDEN, 0],
    [1, GOLDEN, 0],
    [-1, -GOLDEN, 0],
    [1, -GOLDEN, 0],
    [0, -1, GOLDEN],
    [0, 1, GOLDEN],
    [0, -1, -GOLDEN],
    [0, 1, -GOLDEN],
    [GOLDEN, 0, -1],
    [GOLDEN, 0, 1],
    [-GOLDEN, 0, -1],
    [-GOLDEN, 0, 1]
].map(unit)
const ICO_FACES = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
]

/** An icosahedron's points and faces, each face cut in four when `fine`. */
function ball(fine) {
    if (!fine) return {points: ICO_POINTS, faces: ICO_FACES}
    const [points, faces, middles] = [[...ICO_POINTS], [], new Map()]
    const middle = (a, b) => {
        const key = Math.min(a, b) * 100 + Math.max(a, b)
        if (!middles.has(key)) {
            middles.set(key, points.length)
            points.push(unit([0, 1, 2].map(axis => points[a][axis] + points[b][axis])))
        }
        return middles.get(key)
    }
    for (const [a, b, c] of ICO_FACES) {
        const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)]
        faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca])
    }
    return {points, faces}
}

/**
 * Leaves as a cluster of lumps: [{at, size: [x, y, z], fine, tone}]. A face wholly inside another lump is left out.
 * Faces take a lighter role and shade the more they look up; tone is added to that. fresh: the leaves of a garden. Returns the
 * middles of the faces that look up, where blooms can sit.
 */
function foliage(mesh, random, lumps, {dark = "leafDark", uneven = 0.13, fresh = false} = {}) {
    const inside = (point, lump, part) => {
        const away = subtract(point, lump.at)
        return Math.hypot(away[0] / lump.size[0], away[1] / lump.size[1], away[2] / lump.size[2]) < part
    }
    const tops = []
    for (const lump of lumps) {
        const {points, faces} = ball(lump.fine)
        const turn = random.between(0, Math.PI)
        const [c, s] = [Math.cos(turn), Math.sin(turn)]
        const placed = points.map(([x, y, z]) => {
            const reach = random.around(1, uneven)
            return [
                lump.at[0] + (x * c + z * s) * reach * lump.size[0],
                lump.at[1] + y * reach * lump.size[1],
                lump.at[2] + (z * c - x * s) * reach * lump.size[2]
            ]
        })
        for (const face of faces) {
            const corners = face.map(at => placed[at])
            const tone = random.around(0, 0.7)
            if (lumps.some(other => other !== lump && corners.every(corner => inside(corner, other, 1 - uneven)))) continue
            const normal = unit(cross(subtract(corners[1], corners[0]), subtract(corners[2], corners[0])))
            const middle = [0, 1, 2].map(axis => corners.reduce((sum, corner) => sum + corner[axis] / 3, 0))
            if (normal[1] > 0.1 && !lumps.some(other => other !== lump && inside(middle, other, 1))) tops.push(middle)
            const up = normal[1] + (lump.tone || 0)
            if (fresh) {
                mesh.face(corners, freshAt(1.3 + up * 1.5 + tone))
                continue
            }
            // The sunlit top is of the yellower grass color: the painted crowns are warmer above than below.
            mesh.face(
                corners,
                up > 0.42
                    ? ["grass", 3.4 + up * 0.8 + tone]
                    : up > -0.2
                      ? ["leaf", 4.2 + up * 1.2 + tone]
                      : [dark, 4.6 + up + tone]
            )
        }
    }
    return tops
}

/**
 * A crown of leaves: a dark middle with many small clumps over it, so that its edge is broken as leaves are. `size` is its half width,
 * half height and half depth about `at`; `count` how many clumps, `clump` their size as a part of the crown's; `flat` leaves out those
 * below that part of the half height. Returns the middles of the faces that look up.
 */
export function crown(
    mesh,
    random,
    {at, size, count = 24, clump = 0.36, flat = -0.7, tone = 0, fine = false, uneven = 0.2, dark = "leafDark", fresh = false}
) {
    const lumps = [{at, size: size.map(half => half * 0.74), tone: tone - 0.5, fine: count > 40}]
    const golden = Math.PI * (3 - Math.sqrt(5))
    const start = random.between(0, 6)
    const small = Math.min(...size) * clump * 1.15
    for (let index = 0; index < count; index++) {
        const up = 1 - ((index + 0.5) / count) * (1 - flat)
        const [round, angle] = [Math.sqrt(1 - up * up), start + index * golden + random.around(0, 0.12)]
        const reach = random.between(0.72, 0.86)
        const half = small * random.between(0.82, 1.25)
        lumps.push({
            at: [
                at[0] + Math.sin(angle) * round * reach * size[0],
                at[1] + up * reach * size[1],
                at[2] + Math.cos(angle) * round * reach * size[2]
            ],
            size: [half * 1.12, half * 0.86, half * 1.12],
            // a clump low in the crown has the others' shade on it
            tone: tone + up * 0.36 + random.around(0, 0.16),
            fine
        })
    }
    return foliage(mesh, random, lumps, {uneven, dark, fresh})
}

/** A limb from a to b that thins from one radius to another. */
export function limb(mesh, a, b, from, to, sides, paint) {
    const way = unit(subtract(b, a))
    const across = unit(cross(way, Math.abs(way[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]))
    const other = cross(way, across)
    const ring = (middle, radius) =>
        Array.from({length: sides}, (_, at) => {
            const angle = (-at * 2 * Math.PI) / sides
            return [0, 1, 2].map(axis => middle[axis] + (across[axis] * Math.cos(angle) + other[axis] * Math.sin(angle)) * radius)
        })
    // The ring must run counter-clockwise seen from the limb's end.
    const [low, high] = [ring(a, from), ring(b, to)]
    const outward = dot(cross(subtract(low[1], low[0]), way), subtract(low[0], a))
    mesh.loft(outward > 0 ? [low, high] : [low.reverse(), high.reverse()], paint, {top: false})
}

const sizeOf = (...rest) => sizeOfKind("nature", ...rest)

/**
 * A broadleaf tree. spec: height (6.5), spread (the crown's width, 5), far (the cheap one for the distance), seed.
 */
export function buildTree(spec = {}) {
    const [height, spread] = [sizeOf(spec, "height", 6.5, 2, 16), sizeOf(spec, "spread", (spec.height ?? 6.5) * 0.78, 1, 16)]
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    const [radius, trunk] = [spread / 2, height * 0.36]
    const middle = [0, trunk + (height - trunk) * 0.48, 0]
    const tall = (height - trunk) / 2
    if (spec.shade) {
        // what stands for a tree where only its shadow is seen
        limb(mesh, [0, -0.05, 0], [0, middle[1], 0], height * 0.043, height * 0.03, 3, ["bark", 4])
        const lumps = [
            {at: [0, middle[1] - tall * 0.1, 0], size: [radius, tall * 0.62, radius]},
            {at: [0, middle[1] + tall * 0.5, 0], size: [radius * 0.62, tall * 0.5, radius * 0.62]}
        ]
        foliage(mesh, random, lumps, {uneven: 0.2})
        return {...mesh.toArrays(), height, spread}
    }
    if (spec.far) {
        // It ends well inside the crown, whose lowest faces are flat and high.
        limb(mesh, [0, -0.05, 0], [0, middle[1], 0], height * 0.045, height * 0.024, 5, ["bark", 4])
        const [count, clump] = spec.far === "woods" ? [11, 0.52] : [5, 0.66]
        crown(mesh, random, {at: middle, size: [radius * 0.98, tall * 0.98, radius * 0.98], count, clump, flat: -0.4})
        return {...mesh.toArrays(), height, spread}
    }
    // The trunk flares at the ground, leans a little and forks into the crown.
    const lean = [random.around(0, height * 0.035), random.around(0, height * 0.035)]
    const fork = [lean[0], trunk * 0.92, lean[1]]
    const thick = height * 0.043
    const foot = Array.from({length: 7}, (_, at) => random.between(1.35, 1.9))
    const ring = (y, scale, x, z, star) =>
        Array.from({length: 7}, (_, at) => {
            const angle = (at * 2 * Math.PI) / 7
            const reach = thick * scale * (star ? foot[at] : 1)
            return [x + Math.sin(angle) * reach, y, z + Math.cos(angle) * reach]
        })
    mesh.loft([ring(-0.05, 1.05, 0, 0, true), ring(trunk * 0.16, 1.12, 0, 0), ring(trunk * 0.92, 0.82, ...lean)], ["bark", 4], {
        paints: [
            ["bark", 3],
            ["bark", 4]
        ],
        top: false
    })
    const branches = 4
    const start = random.between(0, 6)
    for (let at = 0; at < branches; at++) {
        const angle = start + (at * 2 * Math.PI) / branches + random.around(0, 0.3)
        const reach = radius * random.between(0.45, 0.62)
        limb(
            mesh,
            [fork[0], fork[1] - thick, fork[2]],
            [Math.sin(angle) * reach, trunk + tall * random.between(0.45, 0.8), Math.cos(angle) * reach],
            thick * 0.62,
            thick * 0.26,
            4,
            ["bark", 4 + (at % 2) * 0.6]
        )
    }
    // Two crowns in one, the lower wide and the upper narrow, or a tree would be a ball on a stick.
    crown(mesh, random, {
        at: [lean[0], middle[1] - tall * 0.16, lean[1]],
        size: [radius, tall * 0.72, radius],
        count: 15,
        clump: 0.45
    })
    crown(mesh, random, {
        at: [lean[0] + random.around(0, radius * 0.16), middle[1] + tall * 0.4, lean[1] + random.around(0, radius * 0.16)],
        size: [radius * 0.68, tall * 0.56, radius * 0.68],
        count: 8,
        clump: 0.56,
        flat: -0.2,
        tone: 0.16
    })
    return {...mesh.toArrays(), height, spread}
}

/** A shrub in the current group; flowers: a palette role, or none. */
function shrubAt(mesh, random, x, y, z, height, spread, flowers, {fine = true, blooms = 9} = {}) {
    const tops = crown(mesh, random, {
        at: [x, y + height * 0.42, z],
        size: [spread * 0.46, height * 0.56, spread * 0.46],
        count: fine ? 9 : 6,
        clump: fine ? 0.52 : 0.62,
        flat: -0.15,
        tone: 0.1,
        uneven: 0.16,
        fresh: true
    })
    if (!flowers) return
    for (let at = 0; at < blooms && tops.length; at++) {
        const [spot] = tops.splice(Math.floor(random.next() * tops.length), 1)
        const size = random.between(0.055, 0.08)
        // A flat eight-sided bead: closed, since it is seen from every side.
        mesh.at(...spot, random.between(0, 6), () =>
            mesh.rotateX(0.5).lathe(
                [
                    [0, -0.035],
                    [size, 0],
                    [0, 0.05]
                ],
                4,
                [flowers, 5]
            )
        )
    }
}

/**
 * A raised bed between low stones, planted along its length: about 180 triangles a metre.
 * spec: width (2.4), depth (0.9), flowers (a palette role, "paper", or null for none), seed.
 */
export function buildFlowerbed(spec = {}) {
    const mesh = new Mesh()
    drawBed(mesh, randomOf(spec.seed ?? 1), spec)
    return mesh.toArrays()
}

/** The same bed drawn in the current group, along x. */
export function drawBed(mesh, random, spec) {
    const [width, depth] = [sizeOf(spec, "width", 2.4, 0.8, 12), sizeOf(spec, "depth", 0.9, 0.5, 4)]
    const [high, thick] = [0.38, 0.2]
    const course = (x, z, length, turn) =>
        mesh.at(x, 0, z, turn, () => {
            const count = Math.max(1, Math.round(length / 0.62))
            for (let at = 0; at < count; at++) {
                mesh.box(
                    -length / 2 + (length * (at + 0.5)) / count,
                    0,
                    0,
                    length / count - 0.01,
                    high + random.around(0, 0.025),
                    thick,
                    ["ironstone", 4 + random.pick([-1, -0.5, 0, 0.6, 1])],
                    {skip: "bottom", random, uneven: 0.01}
                )
            }
        })
    course(0, depth / 2 - thick / 2, width, 0)
    course(0, -depth / 2 + thick / 2, width, 0)
    course(width / 2 - thick / 2, 0, depth - 2 * thick, Math.PI / 2)
    course(-width / 2 + thick / 2, 0, depth - 2 * thick, Math.PI / 2)
    mesh.face(
        [
            [-width / 2, 0.28, depth / 2],
            [width / 2, 0.28, depth / 2],
            [width / 2, 0.28, -depth / 2],
            [-width / 2, 0.28, -depth / 2]
        ],
        ["bark", 3]
    )
    const plants = Math.max(1, Math.round(width / 0.85))
    for (let at = 0; at < plants; at++) {
        shrubAt(
            mesh,
            random,
            -width / 2 + (width * (at + 0.5)) / plants,
            0.26,
            0,
            random.between(0.55, 0.75),
            Math.min(1.1, (width / plants) * 1.15),
            spec.flowers === undefined ? "paper" : spec.flowers,
            {fine: false, blooms: 6}
        )
    }
}

/** A clipped hedge along x. spec: length (4), height (0.8), depth (0.6), seed. */
export function buildHedge(spec = {}) {
    const [length, height, depth] = [
        sizeOf(spec, "length", 4, 0.6, 40),
        sizeOf(spec, "height", 0.8, 0.2, 4),
        sizeOf(spec, "depth", 0.6, 0.2, 3)
    ]
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    const count = Math.max(1, Math.round(length / 0.8))
    const section = at => {
        const x = -length / 2 + (length * at) / count
        const off = () => random.around(0, 0.05)
        return [
            [x, 0, depth / 2],
            [x, height * 0.74 + off(), depth / 2 + off()],
            [x, height + off(), depth * 0.24 + off()],
            [x, height + off(), -depth * 0.24 + off()],
            [x, height * 0.74 + off(), -depth / 2 + off()],
            [x, 0, -depth / 2]
        ]
    }
    let last = section(0)
    mesh.face(last, freshAt(1))
    for (let at = 1; at <= count; at++) {
        const next = section(at)
        for (let side = 0; side < 5; side++) {
            const tone = [0.7, 1.4, 2.4, 1.3, 0.6][side] + random.around(0, 0.4)
            mesh.face([last[side], next[side], next[side + 1], last[side + 1]], freshAt(tone))
        }
        last = next
    }
    mesh.face([...last].reverse(), freshAt(1))
    return mesh.toArrays()
}

/** A bench for two, its back at -z. spec: width (1.7), stone (true for a plain stone seat). */
export function buildBench(spec = {}) {
    const width = sizeOf(spec, "width", 1.7, 0.6, 5)
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    if (spec.stone) {
        for (const x of [-1, 1]) mesh.box(x * (width / 2 - 0.25), 0, 0, 0.34, 0.36, 0.42, ["stone", 3.4], {skip: "bottom"})
        mesh.box(0, 0.36, 0, width, 0.13, 0.56, ["stone", 5], {chamfer: 0.02, random, uneven: 0.01})
        return mesh.toArrays()
    }
    for (const x of [-1, 1]) {
        const at = x * (width / 2 - 0.14)
        mesh.box(at, 0, 0.17, 0.09, 0.42, 0.09, "oakDark", {skip: "bottom top"})
        mesh.box(at, 0, -0.2, 0.09, 0.92, 0.09, "oakDark", {skip: "bottom", lean: [0, -0.09]})
        mesh.box(at, 0.6, 0.0, 0.08, 0.06, 0.46, ["oakDark", 5])
        mesh.box(at, 0.4, 0.18, 0.07, 0.22, 0.07, "oakDark", {skip: "bottom top"})
    }
    for (let slat = 0; slat < 3; slat++)
        mesh.box(0, 0.42, 0.17 - slat * 0.165, width, 0.05, 0.145, ["oak", 4 + random.pick([0, 0.6, 1])])
    for (const [y, z] of [
        [0.58, -0.225],
        [0.76, -0.245]
    ])
        mesh.box(0, y, z, width, 0.13, 0.04, ["oak", 4 + random.pick([0, 0.6, 1])])
    return mesh.toArrays()
}

/** The lamp itself, hung by its top at the current origin. */
function lamp(mesh) {
    mesh.group(() =>
        mesh.translate(0, -0.56, 0).lathe(
            [
                [0.1, 0],
                [0.12, 0.05]
            ],
            4,
            "iron",
            {bottom: true, turn: Math.PI / 4}
        )
    )
    mesh.group(() =>
        mesh.translate(0, -0.51, 0).lathe(
            [
                [0.11, 0],
                [0.17, 0.27]
            ],
            4,
            LAMP,
            {top: false, turn: Math.PI / 4}
        )
    )
    for (const [x, z] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1]
    ]) {
        mesh.beam([x * 0.08, -0.51, z * 0.08], [x * 0.122, -0.24, z * 0.122], 0.026, 0.026, ["iron", 3], {skip: "top bottom"})
    }
    mesh.group(() =>
        mesh.translate(0, -0.25, 0).lathe(
            [
                [0.22, 0],
                [0.21, 0.03],
                [0.06, 0.17],
                [0.05, 0.25]
            ],
            4,
            ["iron", 4],
            {bottom: true, turn: Math.PI / 4}
        )
    )
}

/** A lantern. spec: mount "post" (the default, 2.7 m high) or "wall" (its back at z = 0, y at the bracket). */
export function buildLantern(spec = {}) {
    const mount = spec.mount ?? "post"
    const mesh = new Mesh()
    if (mount === "wall") {
        mesh.box(0, -0.16, 0.02, 0.1, 0.32, 0.04, "iron", {skip: "back"})
        mesh.beam([0, 0.08, 0.03], [0, 0.08, 0.42], 0.04, 0.05, "iron")
        mesh.beam([0, -0.12, 0.03], [0, 0.07, 0.3], 0.03, 0.03, "iron", {skip: "top bottom"})
        mesh.group(() => lamp(mesh.translate(0, 0.08, 0.34)))
    } else if (mount === "post") {
        mesh.box(0, 0, 0, 0.34, 0.3, 0.34, ["stone", 4], {skip: "bottom", chamfer: 0.05})
        mesh.box(0, 0.3, 0, 0.15, 2.3, 0.15, ["doorBlue", 4], {skip: "bottom", taper: 0.02})
        mesh.beam([0, 2.45, 0], [0.62, 2.45, 0], 0.09, 0.09, ["doorBlue", 5])
        mesh.beam([0.02, 2.05, 0], [0.42, 2.42, 0], 0.07, 0.07, ["doorBlue", 5], {skip: "top bottom"})
        mesh.box(0, 2.6, 0, 0.2, 0.1, 0.2, ["doorBlue", 5], {taper: 0.07})
        mesh.group(() => lamp(mesh.translate(0.5, 2.42, 0)))
    } else {
        throw new Error(`nature.mount: ${mount} is not one of post, wall`)
    }
    return mesh.toArrays()
}

/**
 * A handcart, its handles toward +z, standing on its two wheels and a prop. spec: load ("crates", "sacks", "flowers" or null),
 * seed. Returns the arrays with `wheels`, the middles of the two wheels, and their radius.
 */
export function buildCart(spec = {}) {
    const load = spec.load === undefined ? "crates" : spec.load
    if (![null, "crates", "sacks", "flowers"].includes(load))
        throw new Error(`nature.load: ${load} is not one of crates, sacks, flowers`)
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    const [radius, bed] = [0.4, 0.55]
    for (const side of [-1, 1]) {
        mesh.at(side * 0.52, radius, -0.15, Math.PI / 2, () => {
            mesh.group(() => mesh.translate(0, 0, -0.04).ring(radius - 0.08, radius, 0.08, 10, ["oak", 4], {side: ["iron", 4]}))
            for (let spoke = 0; spoke < 3; spoke++) {
                mesh.group(() =>
                    mesh
                        .rotateZ((spoke * Math.PI) / 3)
                        .box(0, -radius + 0.05, 0, 0.05, 2 * radius - 0.1, 0.045, ["oak", 5], {skip: "top bottom"})
                )
            }
            mesh.box(0, -0.07, 0, 0.14, 0.14, 0.17, ["oakDark", 5])
        })
        mesh.beam([side * 0.36, bed - 0.04, -0.75], [side * 0.34, bed + 0.18, 1.35], 0.07, 0.07, "oakDark")
        mesh.box(side * 0.42, bed, -0.1, 0.05, 0.26, 1.3, ["oak", 4 + random.pick([-0.5, 0.5])], {lean: [side * 0.05, 0]})
    }
    mesh.beam([-0.5, radius, -0.15], [0.5, radius, -0.15], 0.07, 0.07, "iron", {skip: "top bottom"})
    mesh.box(0, 0, 0.5, 0.09, bed, 0.09, "oakDark", {skip: "bottom top"})
    for (let board = 0; board < 3; board++)
        mesh.box(-0.27 + board * 0.27, bed, -0.1, 0.265, 0.05, 1.3, ["oak", 3.6 + random.pick([0, 0.6, 1])])
    mesh.box(0, bed + 0.05, -0.74, 0.84, 0.22, 0.05, ["oak", 5])
    mesh.box(0, bed + 0.05, 0.54, 0.84, 0.22, 0.05, ["oak", 5])
    if (load === "crates") {
        for (const [x, y, z, w, h, d] of [
            [-0.18, 0, -0.42, 0.4, 0.34, 0.46],
            [0.2, 0, -0.38, 0.32, 0.28, 0.5],
            [0.02, 0, 0.16, 0.62, 0.32, 0.5],
            [-0.05, 0.33, -0.3, 0.46, 0.26, 0.4]
        ]) {
            mesh.at(x, bed + 0.05 + y, z, random.around(0, 0.06), () => {
                mesh.box(0, 0, 0, w, h, d, ["straw", 3 + random.pick([0, 0.6, 1])], {skip: "bottom"})
                mesh.box(0, h * 0.4, 0, w + 0.02, 0.05, d + 0.02, "bark", {skip: "bottom"})
            })
        }
    } else if (load === "flowers") {
        mesh.box(0, bed + 0.05, -0.1, 0.84, 0.14, 1.26, ["bark", 3], {skip: "bottom"})
        for (let row = 0; row < 4; row++)
            for (const side of [-1, 1])
                mesh.at(side * 0.2 + random.around(0, 0.05), bed + 0.16, -0.56 + row * 0.31, random.between(0, 3), () => {
                    mesh.lathe([[0.1, 0], [0.24, 0.14], [0.13, 0.32]], 5, ["leaf", 4 + random.around(0, 1)]) // prettier-ignore
                    const bloom = [random.pick(["clothRed", "paper", "ochre"]), 5.6]
                    for (const [x, z] of [[-0.11, 0.05], [0.1, 0.09], [0.02, -0.12]]) mesh.box(x, 0.25, z, 0.1, 0.1, 0.1, bloom, {skip: "bottom"}) // prettier-ignore
                })
    } else if (load === "sacks") {
        for (const [x, y, z] of [
            [-0.19, 0, -0.38],
            [0.2, 0, -0.3],
            [-0.02, 0, 0.18]
        ]) {
            mesh.at(x, bed + 0.04 + y, z, random.between(0, 3), () => {
                mesh.lathe(
                    [
                        [0.16, 0],
                        [0.21, 0.12],
                        [0.18, 0.28],
                        [0.07, 0.37],
                        [0.1, 0.44]
                    ],
                    5,
                    ["limewash", 3 + random.pick([-0.6, 0, 0.4])]
                )
            })
        }
    }
    return {
        ...mesh.toArrays(),
        wheels: [
            [-0.52, radius, -0.15],
            [0.52, radius, -0.15]
        ],
        radius
    }
}
