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
// Roofs of slates laid in rows, with their gables, for house.mjs and landmarks.mjs. A roof is built with its ridge
// along x and its middle over the origin; the caller turns it. Angles are in degrees here, since a layout file names a
// pitch.
import {cross, lengthOf, mix, subtract, unit} from "./mesh.mjs"
import {PANE} from "./palette.mjs"

export const ROOFS = ["gable", "hip", "halfHip", "sawtooth", "double"]

/** The thickness of the boards under the slates, and how high a slate's lower edge stands on them. */
const BOARD = 0.07
const LIFT = 0.085
/** Where a half hip starts, as a part of the rise. */
const HALF_HIP = 0.58

/**
 * Lays slates on a sloping face. corners are the eave's left and right end, then the ridge's right and left end, as
 * seen from outside; the last two may be one point. The corners lie on top of the boards.
 * options: role, shade, row (the height of a row, metres along the slope), width (of a slate), verges [left, right],
 * eave (the lowest row's edge covers the boards).
 */
export function slates(mesh, random, corners, options = {}) {
    const {role = "roofOchre", shade = 4, row = 0.64, width = 0.98, verges = [true, true], eave = true} = options
    const [a, b, c, d] = corners
    const normal = unit(cross(subtract(b, a), subtract(lengthOf(subtract(d, a)) > 1e-6 ? d : c, a)))
    const slope = lengthOf(subtract(mix(d, c, 0.5), mix(a, b, 0.5)))
    const rows = Math.max(1, Math.round(slope / row))
    const at = (across, along, up) =>
        mix(mix(a, b, across), mix(d, c, across), along).map((value, axis) => value + normal[axis] * up)
    // The boards show at their underside and through the joints.
    mesh.face([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)], [role, shade - 2])
    mesh.face([at(1, 0, -BOARD), at(0, 0, -BOARD), at(0, 1, -BOARD), at(1, 1, -BOARD)], ["oakDark", 3])
    for (let level = 0; level < rows; level++) {
        const [low, high] = [level / rows, (level + 1) / rows]
        const across =
            lengthOf(subtract(at(1, low, 0), at(0, low, 0))) * 0.5 + lengthOf(subtract(at(1, high, 0), at(0, high, 0))) * 0.5
        const count = Math.max(1, Math.round(across / width))
        const shift = level % 2 ? 0.25 : -0.25
        // Every other row stands 6 mm out at the verges, or the ends of two rows would lie in one plane and flicker.
        const out = verges[0] || verges[1] ? ((level % 2) * 0.006) / across : 0
        const cuts = [-out]
        for (let cut = 1; cut < count; cut++) cuts.push((cut + shift + random.around(0, 0.16)) / count)
        cuts.push(1 + out)
        // A row has a tone of its own, so the rows read from afar where single slates do not.
        const tone = shade + random.around(0, 0.35)
        for (let slate = 0; slate < count; slate++) {
            const [left, right] = [cuts[slate], cuts[slate + 1]]
            const drop = low - (random.between(level || eave ? 0 : -0.02, 0.06) * row) / slope
            const lift = LIFT + random.around(0, 0.018)
            const paint = [role, tone + random.pick([-1, -0.5, 0, 0, 0.5, 0.9])]
            const foot = level === 0 && eave ? -BOARD : 0
            mesh.face([at(left, drop, lift), at(right, drop, lift), at(right, high, 0.012), at(left, high, 0.012)], paint)
            mesh.face(
                [at(left, drop, foot), at(right, drop, foot), at(right, drop, lift), at(left, drop, lift)],
                [role, paint[1] - 1]
            )
            if (verges[0] && slate === 0) {
                mesh.face([at(left, high, -BOARD), at(left, drop, -BOARD), at(left, drop, lift), at(left, high, 0.012)], paint)
            }
            if (verges[1] && slate === count - 1) {
                mesh.face(
                    [at(right, drop, -BOARD), at(right, high, -BOARD), at(right, high, 0.012), at(right, drop, lift)],
                    paint
                )
            }
        }
    }
    return normal
}

/** Ridge tiles from a to b, over slopes that fall away on both sides at a pitch in radians. */
function ridgeTiles(mesh, random, a, b, pitch, {role, shade, width}) {
    const along = unit(subtract(b, a))
    const side = unit(cross(along, [0, 1, 0]))
    const length = lengthOf(subtract(b, a))
    const count = Math.max(1, Math.round(length / width))
    const [reach, fall] = [0.19, 0.19 * Math.tan(pitch)]
    const at = (part, across, up) =>
        [0, 1, 2]
            .map(axis => a[axis] + along[axis] * length * part + side[axis] * across)
            .map((value, axis) => (axis === 1 ? value + up : value))
    for (let tile = 0; tile < count; tile++) {
        const [from, to] = [tile / count, (tile + 1) / count]
        const top = 0.13 + random.around(0, 0.02)
        const paint = [role, shade + random.pick([-1, -0.5, 0, 0.5])]
        mesh.face([at(from, reach, -fall), at(to, reach, -fall), at(to, 0, top), at(from, 0, top)], paint)
        mesh.face([at(to, -reach, -fall), at(from, -reach, -fall), at(from, 0, top), at(to, 0, top)], paint)
        mesh.face(
            [at(from, reach, -fall - 0.07), at(to, reach, -fall - 0.07), at(to, reach, -fall), at(from, reach, -fall)],
            [role, shade - 1]
        )
        mesh.face(
            [at(to, -reach, -fall - 0.07), at(from, -reach, -fall - 0.07), at(from, -reach, -fall), at(to, -reach, -fall)],
            [role, shade - 1]
        )
        if (tile === 0)
            mesh.face(
                [
                    at(0, -reach, -fall - 0.07),
                    at(0, reach, -fall - 0.07),
                    at(0, reach, -fall),
                    at(0, 0, top),
                    at(0, -reach, -fall)
                ],
                paint
            )
        if (tile === count - 1)
            mesh.face(
                [
                    at(1, reach, -fall - 0.07),
                    at(1, -reach, -fall - 0.07),
                    at(1, -reach, -fall),
                    at(1, 0, top),
                    at(1, reach, -fall)
                ],
                paint
            )
    }
}

/**
 * A gable in a frame of its own: x across, y up from the eaves, z outward. `cut` is the height a half hip takes over,
 * and `wallTop` where the wall ends, which under a half hip is higher: its slope starts at the overhang.
 * style: {wall: paint, timber: role or null, plain (no more than a tie beam and a post)}.
 */
function gableWall(mesh, random, span, rise, cut, wallTop, style) {
    const half = span / 2
    const top = half * (1 - wallTop / rise)
    mesh.face(
        [
            [-half, 0, 0],
            [half, 0, 0],
            [top, wallTop, 0],
            [-top, wallTop, 0]
        ],
        style.wall
    )
    if (!style.timber) return
    // Each timber stands out a little less than the last, so that no two fronts lie in one plane. The first, the tie
    // beam, stands out beyond the cornerstones it crosses.
    let deep = 0.2
    const timber = (a, b, width, shade) =>
        mesh.beam([...a, 0], [...b, 0], width, (deep -= 0.008), [style.timber, shade], {up: [0, 0, 1], skip: "back top bottom"})
    // The tie beam stays under the slope of the roof, which passes through the wall's top.
    timber([-half, -0.05], [half, -0.05], 0.2, 4)
    timber([0, 0.05], [0, cut - 0.05], 0.17, 5)
    if (span > 3 && !style.plain) {
        for (const side of [-1, 1]) {
            timber([side * half * 0.36, 0.05], [side * half * 0.36, Math.min(cut, rise * 0.64) - 0.08], 0.14, 4)
            timber([side * half * 0.4, rise * 0.14], [side * 0.08, Math.min(cut, rise * 0.62)], 0.13, random.pick([4, 5]))
        }
    }
}

/**
 * Builds a roof over walls of a length (along the ridge) and a span, whose tops are at y = eaves.
 * plan: {kind, length, span, eaves, pitch (degrees), role, timber (role of the gable timbers, or null), wall (paint of
 * the gables), over (eaves overhang), overEnd (gable overhang), row, width (slate sizes)}.
 * Returns {top, ridges: [{z, y, from, to}]}, the ridge lines for chimneys and signs.
 */
export function buildRoof(mesh, random, plan) {
    const {
        kind,
        length,
        span,
        eaves,
        role = "roofOchre",
        timber = "doorBlue",
        wall = "limewash",
        over = 0.38,
        overEnd = 0.32,
        row = 0.64,
        width = 0.98,
        barge = "doorBlue"
    } = plan
    const laid = {role, row, width}
    if (kind === "double") {
        const ridges = [-1, 1].flatMap(side => {
            let part
            mesh.group(() => {
                mesh.translate(0, 0, (side * span) / 4)
                part = buildRoof(mesh, random, {...plan, kind: "gable", span: span / 2, plain: true, inner: side})
            })
            return part.ridges.map(ridge => ({...ridge, z: ridge.z + (side * span) / 4}))
        })
        return {top: ridges[0].y + 0.13, ridges}
    }
    if (kind === "sawtooth") return sawtooth(mesh, random, plan)

    const pitch = (plan.pitch * Math.PI) / 180
    const [rise, thick] = [(span / 2) * Math.tan(pitch), BOARD / Math.cos(pitch)]
    const low = eaves - over * Math.tan(pitch) + thick
    const high = eaves + rise + thick
    const out = span / 2 + over
    const hip = kind === "hip"
    const end = hip ? length / 2 + over : length / 2 + overEnd
    // How far the ridge draws in at each end.
    const draw = hip ? Math.min(out, end) : kind === "halfHip" ? (((1 - HALF_HIP) * span) / 2) * 0.9 : 0
    const ridge = Math.max(0, end - draw)
    const tiles = {role, shade: 4, width: Math.max(0.9, width * 1.15)}

    for (const side of [1, -1]) {
        const point = (x, y, z) => [x * side, y, z * side]
        // The valley of a double roof stops at the middle, where the other half's slope comes down.
        const inner = plan.inner && plan.inner === -side
        const [z, y] = inner ? [span / 2, eaves + thick] : [out, low]
        if (kind === "halfHip") {
            const [middleZ, middleY] = [(span / 2) * (1 - HALF_HIP), eaves + rise * HALF_HIP + thick]
            slates(
                mesh,
                random,
                [point(-end, y, z), point(end, y, z), point(end, middleY, middleZ), point(-end, middleY, middleZ)],
                laid
            )
            slates(
                mesh,
                random,
                [point(-end, middleY, middleZ), point(end, middleY, middleZ), point(ridge, high, 0), point(-ridge, high, 0)],
                {...laid, verges: [false, false], eave: false}
            )
            slates(
                mesh,
                random,
                [point(end, middleY, middleZ), point(end, middleY, -middleZ), point(ridge, high, 0), point(ridge, high, 0)],
                {...laid, verges: [false, false]}
            )
        } else {
            slates(mesh, random, [point(-end, y, z), point(end, y, z), point(ridge, high, 0), point(-ridge, high, 0)], {
                ...laid,
                verges: [!hip, !hip],
                eave: !inner
            })
        }
        if (hip) {
            slates(mesh, random, [point(end, low, out), point(end, low, -out), point(ridge, high, 0), point(ridge, high, 0)], {
                ...laid,
                verges: [false, false]
            })
        }
        // Hips are covered by a row of tiles, drawn as one bar.
        const hips = hip
            ? [
                  [end, low, out],
                  [end, low, -out]
              ]
            : kind === "halfHip"
              ? [
                    [end, eaves + rise * HALF_HIP + thick, (span / 2) * (1 - HALF_HIP)],
                    [end, eaves + rise * HALF_HIP + thick, (-span / 2) * (1 - HALF_HIP)]
                ]
              : []
        for (const foot of hips) {
            mesh.beam(point(foot[0], foot[1] + 0.03, foot[2]), point(ridge, high + 0.03, 0), 0.26, 0.15, [role, 3.4], {
                skip: "back"
            })
        }
        if (!hip) {
            const cut = kind === "halfHip" ? rise * HALF_HIP : rise
            const wallTop = kind === "halfHip" ? cut + ((rise - cut) * overEnd) / (end - ridge) : rise
            mesh.at((side * length) / 2, eaves, 0, (side * Math.PI) / 2, () =>
                gableWall(mesh, random, span, rise, cut, wallTop, {wall, timber, plain: plan.plain})
            )
            // Barge boards under the verge, from the eave to the ridge or to the half hip.
            for (const slope of [1, -1]) {
                const inside = plan.inner && plan.inner === -slope
                const foot = inside ? [span / 2, eaves] : [out - 0.03, eaves - (over - 0.03) * Math.tan(pitch)]
                const head = kind === "halfHip" ? [(span / 2) * (1 - HALF_HIP), eaves + rise * HALF_HIP] : [0, eaves + rise]
                const x = side * (end - 0.07)
                const down = 0.11 / Math.cos(pitch)
                mesh.beam([x, foot[1] - down, foot[0] * slope], [x, head[1] - down, head[0] * slope], 0.09, 0.2, [barge, 4])
            }
        }
    }
    if (ridge > 0.05) ridgeTiles(mesh, random, [-ridge - 0.02, high, 0], [ridge + 0.02, high, 0], pitch, tiles)
    return {top: high + 0.13, ridges: [{z: 0, y: high, from: -Math.max(0, ridge - overEnd), to: Math.max(0, ridge - overEnd)}]}
}

/** Teeth along the span, each a slope up to a glazed upright face toward +z. */
function sawtooth(mesh, random, plan) {
    const {
        length,
        span,
        eaves,
        role = "roofOchre",
        timber = "doorBlue",
        wall = "limewash",
        overEnd = 0.32,
        row = 0.64,
        width = 0.98
    } = plan
    const teeth = Math.max(2, Math.min(5, Math.round(span / 2.4)))
    const depth = span / teeth
    const pitch = (Math.min(plan.pitch, 36) * Math.PI) / 180
    const rise = depth * Math.tan(pitch)
    const end = length / 2 + overEnd
    const ridges = []
    for (let tooth = 0; tooth < teeth; tooth++) {
        const [back, front] = [-span / 2 + depth * tooth, -span / 2 + depth * (tooth + 1)]
        const first = tooth === 0 ? 0.3 : 0
        const over = 0.16
        slates(
            mesh,
            random,
            [
                [end, eaves + BOARD - first * Math.tan(pitch), back - first],
                [-end, eaves + BOARD - first * Math.tan(pitch), back - first],
                [-end, eaves + BOARD + rise + over * Math.tan(pitch), front + over],
                [end, eaves + BOARD + rise + over * Math.tan(pitch), front + over]
            ],
            {role, row, width, eave: tooth === 0}
        )
        // The upper edge of the slope, which nothing else covers.
        const edge = eaves + BOARD + rise + over * Math.tan(pitch)
        mesh.box(0, edge - 0.13, front + over, 2 * end, 0.2, 0.1, [role, 3])
        // The glazed face, in panes between posts.
        const panes = Math.max(2, Math.round(length / Math.max(1.1, width * 1.15)))
        mesh.panel(-length / 2, length / 2, eaves, eaves + rise, front - 0.02, PANE)
        mesh.box(0, eaves - 0.02, front, length - 0.04, 0.2, 0.12, [timber || "oakDark", 4], {skip: "bottom back"})
        for (let post = 0; post <= panes; post++) {
            const x = -length / 2 + 0.05 + ((length - 0.1) * post) / panes
            mesh.box(x, eaves + 0.15, front, 0.09, rise - 0.12, 0.08, [timber || "oakDark", 5], {skip: "bottom back top"})
        }
        for (const side of [1, -1]) {
            mesh.at((side * length) / 2, eaves, 0, (side * Math.PI) / 2, () => {
                // Seen from its outside, a gable of the +x end has -z on its right.
                const [low, high] = [-side * back, -side * front]
                const points = [
                    [low, 0, 0],
                    [high, 0, 0],
                    [high, rise, 0]
                ]
                mesh.face(side > 0 ? points.reverse() : points, wall)
                if (timber) {
                    // It stands out beyond the cornerstones it crosses.
                    mesh.beam([low + side * 0.03, -0.05, 0], [high - side * 0.03, -0.05, 0], 0.18, 0.2, [timber, 4], {
                        up: [0, 0, 1],
                        skip: "back"
                    })
                    mesh.beam([high + side * 0.08, 0.04, 0], [high + side * 0.08, rise - 0.05, 0], 0.15, 0.12, [timber, 5], {
                        up: [0, 0, 1],
                        skip: "back"
                    })
                }
            })
        }
        ridges.push({z: front - depth * 0.45, y: eaves + rise * 0.55, from: -length / 2, to: length / 2})
    }
    return {top: eaves + rise + BOARD + 0.16 * Math.tan(pitch) + 0.07, ridges}
}

/** A small lean-to roof in the frame of a wall: x across, z outward, from the wall at height `high` down to `low`. */
export function leanTo(
    mesh,
    random,
    x0,
    x1,
    high,
    low,
    out,
    {role = "roofOchre", row = 0.6, width = 0.9, barge = "doorBlue"} = {}
) {
    slates(
        mesh,
        random,
        [
            [x0, low, out],
            [x1, low, out],
            [x1, high, 0.02],
            [x0, high, 0.02]
        ],
        {role, row, width}
    )
    for (const x of [x0 + 0.07, x1 - 0.07]) {
        mesh.beam([x, low - 0.17, out - 0.06], [x, high - 0.17, 0.02], 0.09, 0.16, [barge, 4], {skip: "top"})
    }
}
