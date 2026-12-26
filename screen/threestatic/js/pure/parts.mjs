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
// The parts walls are made of: masonry, quoins, timber frames, windows, doors, chimneys. Each is drawn in the frame of
// a wall: x along it, y up from the ground, z outward from its face. house.mjs and landmarks.mjs put them together.
import {BASE_SHADE, PANE} from "./palette.mjs"

const SIDES = {front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2}
/** The length of a wall of a width by depth building, on one of its sides. */
export const lengthOfSide = (side, width, depth) => (side === "front" || side === "back" ? width : depth)

/** Draws in the frame of one wall of a width by depth building that stands on the origin. */
export function onWall(mesh, side, width, depth, draw) {
    const out = lengthOfSide(side, depth, width) / 2
    return mesh.group(() => draw(mesh.rotateY(SIDES[side]).translate(0, 0, out)))
}

/** Whether a rectangle {x0, x1, y0, y1} meets one of a list, with a margin around it. */
const meets = (box, list, margin = 0) =>
    list.some(
        other =>
            box.x0 < other.x1 + margin && box.x1 > other.x0 - margin && box.y0 < other.y1 + margin && box.y1 > other.y0 - margin
    )

/** A piece of wall facing +z that is darker at the ground, where it is damp, and under the eaves at `top`, where little light comes. */
export function wallPanel(mesh, x0, x1, y0, y1, [role, shade], top = y1) {
    const tone = y => shade - 0.9 * Math.max(0, 1 - y / 0.7) - 0.7 * Math.max(0, 1 - (top - y) / 0.8)
    const cuts = [y0, ...[0.7, top - 0.8].filter(y => y > y0 + 0.05 && y < y1 - 0.05), y1]
    for (let at = 1; at < cuts.length; at++) mesh.panel(x0, x1, cuts[at - 1], cuts[at], 0, [role, ([, y]) => tone(y)])
}

/** A wall's face with real holes: `open` holds upright gaps {x0, x1, y1} from the ground, in order from the left. */
export function wallFace(mesh, x0, x1, y1, paint, open = []) {
    let from = x0
    for (const gap of open) {
        if (gap.x0 > from) wallPanel(mesh, from, gap.x0, 0, y1, paint)
        wallPanel(mesh, gap.x0, gap.x1, gap.y1, y1, paint)
        from = gap.x1
    }
    if (x1 > from) wallPanel(mesh, from, x1, 0, y1, paint)
}

/**
 * Stones that show in a wall: flat patches a finger proud of it, in courses, in neighboring shades.
 * plan: {x0, x1, y0, y1, role, shades, part (how many of the stones show), course, stone (sizes), holes}.
 */
export function masonry(mesh, random, plan) {
    const {x0, x1, y0, y1, role, shades, part, course = 0.42, stone = 0.85, holes = [], shade = BASE_SHADE} = plan
    const courses = Math.max(1, Math.round((y1 - y0) / course))
    const count = Math.max(1, Math.round((x1 - x0) / stone))
    for (let row = 0; row < courses; row++) {
        for (let at = -1; at <= count; at++) {
            // The random numbers are drawn first, so a hole does not change the stones after it.
            const [shows, wide, tone, proud] = [
                random.chance(part),
                random.between(0.7, 1),
                random.pick(shades),
                random.between(0.008, 0.02)
            ]
            const left = x0 + ((x1 - x0) * (at + (row % 2 ? 0.5 : 0))) / count
            const box = {
                x0: Math.max(x0, left + 0.02),
                x1: Math.min(x1, left + ((x1 - x0) / count) * wide),
                y0: y0 + ((y1 - y0) * row) / courses + 0.02,
                y1: y0 + ((y1 - y0) * (row + 1)) / courses - 0.02
            }
            if (!shows || box.x1 - box.x0 < 0.25 || meets(box, holes)) continue
            mesh.panel(box.x0, box.x1, box.y0, box.y1, proud, [role, shade + tone])
        }
    }
}

/**
 * A row of foundation stones of about a length along a wall that reaches `half` to each side, left out where a door
 * stands. They are the outermost of a wall's stones, well before the cornerstones, so the two never share a plane.
 */
export function plinth(mesh, random, half, height, role, gaps = [], length = 1.05) {
    const [x0, x1] = [-half - 0.09, half + 0.09]
    const pieces = []
    let from = x0
    for (const gap of [...gaps, {x0: x1, x1}]) {
        if (gap.x0 - from > 0.15) pieces.push([from, gap.x0])
        from = gap.x1
    }
    for (const [left, right] of pieces) {
        const count = Math.max(1, Math.round((right - left) / length))
        for (let at = 0; at < count; at++) {
            const [a, b] = [left + ((right - left) * at) / count, left + ((right - left) * (at + 1)) / count]
            mesh.box(
                (a + b) / 2,
                0,
                0.05,
                b - a,
                height + random.around(0, 0.025),
                0.1 + random.between(0, 0.02),
                [role, 3 + random.pick([0, 0, 1, 1, -1])],
                {skip: "bottom back" + (at ? " left" : "") + (at < count - 1 ? " right" : "")}
            )
        }
    }
}

/**
 * Cornerstones, long and short by turns, up the corners of a building on the origin; `back` false omits those at -z.
 */
export function quoins(
    mesh,
    random,
    width,
    depth,
    height,
    role,
    {from = 0, course = 0.46, long = 0.68, short = 0.38, proud = 0.05, back = true} = {}
) {
    const count = Math.max(2, Math.round((height - from) / course))
    for (const [sx, sz] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1]
    ]) {
        if (sz < 0 && !back) continue
        for (let at = 0; at < count; at++) {
            const [y0, y1] = [from + ((height - from) * at) / count, from + ((height - from) * (at + 1)) / count]
            const [alongX, alongZ] = (at + (sx === sz ? 1 : 0)) % 2 ? [long, short] : [short, long]
            const [w, d] = [alongX + random.around(0, 0.06), alongZ + random.around(0, 0.06)]
            const out = proud + random.around(0, 0.015)
            mesh.box(
                sx * (width / 2 + out - w / 2),
                y0,
                sz * (depth / 2 + out - d / 2),
                w,
                y1 - y0 - 0.012,
                d,
                [role, 4 + random.pick([-1, -0.6, 0, 0, 0.6, 1])],
                {skip: "bottom", random, uneven: 0.008}
            )
        }
    }
}

/**
 * The timber frame of one wall, around its holes. x0 to x1, foot to the plate at y1.
 * `rails` are heights of level timbers besides the two at the ends; `spacing` is how far apart posts stand in a wide
 * panel.
 */
export function timberFrame(mesh, random, {x0, x1, y0, y1, role, holes = [], rails = [], spacing = 1.1}) {
    // Level timbers stand out most, then the posts, then the braces, so where two cross their fronts never lie in one
    // plane.
    const [LEVEL, POST, BRACE] = [0.13, 0.11, 0.09]
    const bar = (a, b, width, deep, shade = 4) =>
        mesh.beam([...a, 0], [...b, 0], width, deep, [role, shade], {up: [0, 0, 1], skip: "back top bottom"})
    const levels = [y0, ...rails, y1]
    bar([x0, y1 - 0.09], [x1, y1 - 0.09], 0.18, LEVEL)
    for (const rail of rails) bar([x0, rail], [x1, rail], 0.18, LEVEL, 5)
    for (let storey = 0; storey + 1 < levels.length; storey++) {
        const [low, high] = [levels[storey], levels[storey + 1]]
        const here = holes.filter(hole => hole.y0 < high - 0.1 && hole.y1 > low + 0.1)
        // Posts at the corners and beside every hole; wide panels between get one more or a brace.
        const posts = [x0 + 0.09, x1 - 0.09, ...here.flatMap(hole => [hole.x0 - 0.06, hole.x1 + 0.06])].sort((a, b) => a - b)
        const kept = posts.filter((x, at) => at === 0 || x - posts[at - 1] > 0.2)
        kept.forEach((x, at) => {
            bar(
                [x + random.around(0, 0.015), low],
                [x, high],
                at === 0 || at === kept.length - 1 ? 0.2 : 0.14,
                POST,
                random.pick([4, 4, 5])
            )
            const next = kept[at + 1]
            if (next === undefined || next - x < 0.75 || meets({x0: x + 0.1, x1: next - 0.1, y0: low, y1: high}, here)) return
            const outer = at === 0 || at === kept.length - 2
            if (outer && next - x < 2.2) {
                const [left, right] = at === 0 ? [low, high] : [high, low]
                bar(
                    [x + 0.05, left + (left === low ? 0.1 : -0.15)],
                    [next - 0.05, right + (right === low ? 0.1 : -0.15)],
                    0.13,
                    BRACE,
                    5
                )
            } else {
                const parts = Math.max(1, Math.round((next - x) / spacing))
                for (let part = 1; part < parts; part++) {
                    const between = x + ((next - x) * part) / parts
                    bar([between, low], [between, high], 0.13, POST)
                }
            }
        })
    }
}

/** One side of a stone surround: blocks that reach out by turns. `way` is -1 for the left side, 1 for the right. */
function jamb(mesh, random, x, way, y0, y1, {role, width, deep, blocks}) {
    for (let at = 0; at < blocks; at++) {
        const [low, high] = [y0 + ((y1 - y0) * at) / blocks, y0 + ((y1 - y0) * (at + 1)) / blocks]
        const wide = width + (blocks > 1 && at % 2 === 0 ? width * 0.45 : 0) + random.around(0, 0.015)
        mesh.box(
            x + (way * wide) / 2,
            low,
            deep / 2,
            wide,
            high - low - (blocks > 1 ? 0.01 : 0),
            deep + random.around(0, 0.012),
            [role, 4 + random.pick([-0.6, 0, 0, 0.6])],
            {skip: at === blocks - 1 || at % 2 ? "bottom back top" : "bottom back"}
        )
    }
}

/**
 * A window with its middle at x and its opening from y up.
 * plan: {width, height, role (of the surround), full (toothed stones and fine bars), shutters (their width, or 0),
 * shutterRole, bars [across, up], flat (panels only, for a wall nobody comes near), closed (its shutters lie over the glass, and no
 * light is behind them)}. Returns the rectangle it covers.
 */
export function windowAt(mesh, random, x, y, plan) {
    const {
        width,
        height,
        role = "ironstone",
        full = true,
        shutters = 0,
        shutterRole = "doorBlue",
        closed = false,
        bars = full ? [2, 3] : [2, 2]
    } = plan
    const [half, edge, deep] = [width / 2, 0.13, 0.11]
    const reach = half + edge + (shutters ? shutters + 0.08 : 0.1)
    const covered = {x0: x - reach, x1: x + reach, y0: y - 0.16, y1: y + height + 0.22}
    if (plan.flat) {
        mesh.group(() => {
            mesh.translate(x, y, 0)
            mesh.panel(-half - edge, half + edge, -0.14, height + 0.18, 0.03, [role, 4])
            mesh.panel(-half, half, 0, height, 0.042, closed ? [shutterRole, 3.4] : PANE)
            if (closed) return
            mesh.panel(-0.03, 0.03, 0, height, 0.056, "paper").panel(
                -half,
                half,
                height / 2 - 0.03,
                height / 2 + 0.03,
                0.054,
                "paper"
            )
            for (const way of shutters ? [-1, 1] : []) {
                const middle = way * (half + edge + 0.03 + shutters / 2)
                mesh.panel(middle - shutters / 2, middle + shutters / 2, 0, height, 0.05, [shutterRole, 4])
            }
        })
        return covered
    }
    mesh.group(() => {
        mesh.translate(x, y, 0)
        if (closed) {
            // Two leaves of boards with a rail across each, shut over the glass.
            for (const [left, right] of [
                [-half, -0.012],
                [0.012, half]
            ]) {
                mesh.planks(left, right, 0, height, 0.05, 2, [shutterRole, 3.6], random)
                for (const level of [0.16, height - 0.26])
                    mesh.panel(left + 0.03, right - 0.03, level, level + 0.1, 0.07, [shutterRole, 4.6])
            }
            mesh.panel(-0.012, 0.012, 0, height, 0.03, ["ink", 3])
        } else {
            mesh.panel(-half, half, 0, height, 0.025, PANE)
            // The sash: a cream rim and thin bars, each a strip in front of the glass.
            const sash = ["paper", 4]
            const [rim, thin] = [0.065, 0.045]
            mesh.panel(-half, half, 0, rim, 0.05, sash).panel(-half, half, height - rim, height, 0.05, sash)
            mesh.panel(-half, -half + rim, rim, height - rim, 0.05, sash).panel(half - rim, half, rim, height - rim, 0.05, sash)
            for (let bar = 1; bar < bars[0]; bar++) {
                const at = -half + (width * bar) / bars[0]
                mesh.panel(at - thin / 2, at + thin / 2, rim, height - rim, 0.045, sash)
            }
            for (let bar = 1; bar < bars[1]; bar++) {
                const at = (height * bar) / bars[1]
                mesh.panel(-half + rim, half - rim, at - thin / 2, at + thin / 2, 0.047, sash)
            }
        }
        const stone = {role, width: edge, deep, blocks: full ? 3 : 1}
        jamb(mesh, random, -half, -1, 0, height, stone)
        jamb(mesh, random, half, 1, 0, height, stone)
        mesh.box(0, height, deep / 2 + 0.01, width + 2 * edge + 0.16, 0.2, deep + 0.02, [role, 4.6], {
            skip: "back",
            random,
            uneven: 0.012
        })
        // The sill of an upper window is seen from below.
        mesh.box(0, -0.14, deep / 2 + 0.05, width + 2 * edge + 0.12, 0.14, deep + 0.1, [role, 4], {
            skip: y > 2 ? "back" : "back bottom",
            random,
            uneven: 0.012
        })
        if (shutters && !closed) {
            for (const way of [-1, 1]) {
                const middle = way * (half + edge + 0.03 + shutters / 2)
                mesh.at(middle, 0.02, 0.07, way * 0.07, () => {
                    const [w, h] = [shutters / 2, height - 0.02]
                    mesh.box(0, 0, 0.02, shutters, h, 0.05, [shutterRole, 3], {skip: full ? "back bottom front" : "back bottom"})
                    if (!full) return
                    mesh.planks(-w, w, 0, h, 0.045, 3, [shutterRole, 4.5], random)
                    for (const level of [0.16, h - 0.26])
                        mesh.box(0, level, 0.06, shutters - 0.06, 0.1, 0.03, [shutterRole, 5.4], {skip: "back bottom"})
                })
            }
        }
    })
    return covered
}

/** The sizes of each kind of door: width and height of its opening. Every one is 2.4 m high. */
export const DOORS = {
    single: {width: 1.1, height: 2.4},
    double: {width: 1.9, height: 2.4},
    arched: {width: 1.5, height: 2.4},
    counter: {width: 3.1, height: 2.4}
}

/**
 * A door with its middle at x and its foot at y. plan: {kind, width, height, state, role (surround), leafRole}.
 * A shuttered one is a plain door without a pane, a handle or its trade's color: quiet, and not barred.
 */
export function doorAt(mesh, random, x, y, plan) {
    const {kind, width, height, state = "open", role = "ironstone", leafRole = "doorBlue", blocks = 4} = plan
    const [half, deep] = [width / 2, 0.17]
    const arch = kind === "arched"
    // A flat arch: its foot is where the jambs end.
    const spring = arch ? height - half * 0.8 : height
    const topAt = at => (arch ? spring + 0.8 * Math.sqrt(Math.max(0, half * half - at * at)) : height)
    mesh.group(() => {
        mesh.translate(x, y, 0)
        const leaves =
            kind === "double"
                ? [
                      [-half, 0],
                      [0, half]
                  ]
                : [[-half, half]]
        for (const [left, right] of leaves) {
            const count = Math.max(4, Math.round((right - left) / (arch ? 0.19 : 0.24)))
            const shut = state === "shuttered"
            mesh.planks(left, right, 0, topAt, 0.03, count, shut ? ["bark", 3.4] : [leafRole, 4.2], random)
            if (shut) {
                for (const level of [0.34, spring - 0.5])
                    mesh.box((left + right) / 2, level, 0.045, right - left - 0.1, 0.15, 0.05, ["bark", 4.4], {
                        skip: "back bottom"
                    })
                continue
            }
            const middle = (left + right) / 2
            const wide = right - left - 0.08
            for (const level of [0.24, spring - 0.42]) {
                mesh.box(middle, level, 0.045, wide, 0.13, 0.05, [leafRole, 5.5], {skip: "back bottom"})
            }
            if (kind === "double") {
                mesh.beam([left + 0.1, 0.36, 0.04], [right - 0.1, spring - 0.42, 0.04], 0.12, 0.04, [leafRole, 5.5], {
                    up: [0, 0, 1],
                    skip: "back top bottom"
                })
            } else {
                // A lit pane tells an open door from afar.
                mesh.panel(middle - 0.24, middle + 0.24, height * 0.62 - 0.04, height * 0.62 + 0.4, 0.052, [leafRole, 6])
                mesh.panel(middle - 0.2, middle + 0.2, height * 0.62, height * 0.62 + 0.36, 0.06, PANE)
                mesh.panel(middle - 0.02, middle + 0.02, height * 0.62, height * 0.62 + 0.36, 0.066, [leafRole, 4])
            }
            const knob = kind === "double" ? (left < 0 ? -0.1 : 0.1) : half - 0.17
            mesh.box(knob, 1.02, 0.07, 0.09, 0.12, 0.09, "brass", {skip: "back"})
        }
        const stone = {role, width: 0.24, deep, blocks}
        jamb(mesh, random, -half, -1, 0, spring, stone)
        jamb(mesh, random, half, 1, 0, spring, stone)
        if (arch) {
            const stones = 7
            const at = (angle, more) => [Math.cos(angle) * (half + more), spring + Math.sin(angle) * (half * 0.8 + more)]
            for (let stoneAt = 0; stoneAt < stones; stoneAt++) {
                const [from, to] = [(Math.PI * stoneAt) / stones, (Math.PI * (stoneAt + 1)) / stones]
                const more = stoneAt === 3 ? 0.36 : 0.28
                mesh.extrude(
                    [at(from, 0), at(from, more), at(to, more), at(to, 0)],
                    deep + (stoneAt === 3 ? 0.03 : 0),
                    [role, 4 + random.pick([-0.6, 0, 0.6, 1])],
                    {skip: "back"}
                )
            }
        } else {
            mesh.box(0, height, deep / 2 + 0.01, width + 0.62, 0.27, deep + 0.03, [role, 4.6], {
                skip: "back",
                random,
                uneven: 0.012
            })
        }
        mesh.box(0, -y, 0.42, width + 0.5, y, 0.84, ["stone", 5], {skip: "bottom back", random, uneven: 0.012})
    })
    return {x0: x - half - 0.36, x1: x + half + 0.36, y0: 0, y1: y + height + 0.36}
}

/**
 * An open shop front: a dark room behind a counter, with a gap to walk in at the right. Its hole must be left in the
 * wall (wallFace). Shuttered, the flap that is the awning is let down over it. Returns {gap: {x, width}}.
 */
export function counterAt(mesh, random, x, y, plan) {
    const {width, height, state = "open", role = "ironstone", leafRole = "doorBlue"} = plan
    const [half, deep, back] = [width / 2, 0.17, 1.1]
    const gap = Math.min(1.1, width * 0.4)
    mesh.group(() => {
        mesh.translate(x, y, 0)
        mesh.box(0, -y, 0.42, width + 0.4, y, 0.84, ["stone", 5], {skip: "bottom back"})
        const stone = {role, width: 0.24, deep, blocks: 4}
        jamb(mesh, random, -half, -1, 0, height, stone)
        jamb(mesh, random, half, 1, 0, height, stone)
        mesh.box(0, height, deep / 2 + 0.01, width + 0.62, 0.27, deep + 0.03, [leafRole, 4], {skip: "back"})
        if (state === "shuttered") {
            mesh.planks(-half, half, 0, height, 0.02, Math.round(width / 0.26), ["bark", 3.6], random)
            for (const level of [0.5, height - 0.6]) mesh.box(0, level, 0.05, width, 0.16, 0.08, ["bark", 4.6], {skip: "back"})
            return
        }
        // The room: its inner faces only.
        const inside = [
            [-half, 0],
            [half, 0],
            [half, -back],
            [-half, -back]
        ]
        mesh.face(
            inside.map(([px, pz]) => [px, 0, pz]),
            ["oak", 3]
        )
        mesh.face(
            [
                [-half, 0, -back],
                [half, 0, -back],
                [half, height, -back],
                [-half, height, -back]
            ],
            ["oakDark", 2]
        )
        mesh.face(
            [
                [-half, 0, 0],
                [-half, 0, -back],
                [-half, height, -back],
                [-half, height, 0]
            ],
            ["oakDark", 3]
        )
        mesh.face(
            [
                [half, 0, -back],
                [half, 0, 0],
                [half, height, 0],
                [half, height, -back]
            ],
            ["oakDark", 3]
        )
        mesh.face(
            [
                [-half, height, -back],
                [half, height, -back],
                [half, height, 0],
                [-half, height, 0]
            ],
            ["oakDark", 1]
        )
        for (const level of [0.95, 1.55]) {
            mesh.box(0, level, -back + 0.18, width - 0.1, 0.06, 0.34, ["oak", 4], {skip: "back bottom left right"})
            for (let at = 0; at < 5; at++) {
                const size = random.between(0.2, 0.34)
                mesh.box(
                    -half + 0.35 + ((width - 0.7) * at) / 4,
                    level + 0.06,
                    -back + 0.2,
                    size,
                    size,
                    0.2,
                    [random.pick(["clothRed", "straw", "clothGreen", "limewash", "ochre"]), 4],
                    {skip: "back bottom"}
                )
            }
        }
        const [left, right] = [-half, half - gap]
        const middle = (left + right) / 2
        mesh.planks(left, right, 0, 0.92, 0.02, Math.max(3, Math.round((right - left) / 0.3)), [leafRole, 4.4], random)
        mesh.face(
            [
                [right, 0, 0.02],
                [right, 0, -0.4],
                [right, 0.92, -0.4],
                [right, 0.92, 0.02]
            ],
            [leafRole, 4]
        )
        mesh.box(middle, 0.92, -0.05, right - left + 0.08, 0.09, 0.74, ["oak", 5], {chamfer: 0.02})
        for (let at = 0; at < 3; at++) {
            const crate = left + ((right - left) * (at + 0.5)) / 3
            mesh.box(crate, 1.01, 0, 0.46, 0.16, 0.4, ["straw", 3], {skip: "bottom", taper: -0.02})
            mesh.box(crate, 1.14, 0, 0.4, 0.1, 0.34, [["clothRed", "leaf", "ochre"][at], 5], {skip: "bottom", taper: 0.08})
        }
        // The flap that closes the shop, propped up as an awning.
        const slope = [-half - 0.05, half + 0.05].map(px => [
            [px, height + 0.1, 0.1],
            [px, height - 0.2, 1.05]
        ])
        const flaps = Math.round(width / 0.42)
        for (let at = 0; at < flaps; at++) {
            const along = (part, end) => slope[0][end].map((value, axis) => value + (slope[1][end][axis] - value) * part)
            const [from, to] = [at / flaps, (at + 1) / flaps]
            const paint = at % 2 ? ["limewash", 4] : ["clothBlue", 4]
            const [a, b, c, d] = [along(from, 1), along(to, 1), along(to, 0), along(from, 0)]
            const down = ([px, py, pz], by) => [px, py - by, pz]
            mesh.face([a, b, c, d], paint)
            mesh.face([down(b, 0.02), down(a, 0.02), down(d, 0.02), down(c, 0.02)], [paint[0], 2])
            mesh.face([down(a, 0.24), down(b, 0.24), b, a], paint)
            mesh.face([down(b, 0.24), down(a, 0.24), a, b], [paint[0], 2])
            if (at === 0) mesh.face([down(d, 0.02), down(a, 0.02), a, d], paint)
            if (at === flaps - 1) mesh.face([down(b, 0.02), down(c, 0.02), c, b], paint)
        }
        for (const px of [-half + 0.08, half - 0.08])
            mesh.beam([px, height - 0.75, 0.08], [px, height - 0.24, 1.0], 0.04, 0.04, "iron")
    })
    return {gap: {x: x + half - gap / 2, width: gap}}
}

/** A chimney with its middle at x, z: courses of stone from y up to top, a stepped cap and pots. */
export function chimney(
    mesh,
    random,
    x,
    y,
    z,
    top,
    {role = "ironstone", width = 0.95, depth = 0.72, pots = 2, courses = 4} = {}
) {
    const shaft = top - 0.62
    for (let at = 0; at < courses; at++) {
        const [low, high] = [y + ((shaft - y) * at) / courses, y + ((shaft - y) * (at + 1)) / courses]
        const grow = random.around(0, 0.022)
        mesh.box(x, low, z, width + grow, high - low, depth + grow, [role, 3.8 + random.pick([-0.8, 0, 0, 0.8])], {
            skip: "bottom"
        })
    }
    mesh.box(x, shaft, z, width + 0.14, 0.14, depth + 0.14, [role, 3])
    mesh.box(x, shaft + 0.14, z, width + 0.26, 0.17, depth + 0.26, [role, 4.6], {chamfer: 0.04})
    for (let pot = 0; pot < pots; pot++) {
        const at = x + (pots > 1 ? (pot / (pots - 1) - 0.5) * (width - 0.42) : 0)
        mesh.cylinder(at, shaft + 0.31, z, 0.15, 0.31 - (pot % 2) * 0.05, 6, [pot % 2 ? "straw" : "ironstone", 5], {
            topRadius: 0.12,
            topPaint: ["charcoal", 4]
        })
    }
}
