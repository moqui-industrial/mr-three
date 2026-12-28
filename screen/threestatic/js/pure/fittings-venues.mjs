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
// What the venues have of their own (mod/venues): the summit's standing stones, its table and its cairn; the hall's benches and the frames of its two
// screens; the theatre's seats and the wall of columns that carries its screen; and what hangs on the walls of a hall. Each in the style of the
// room's trade, and drawn as in fittings-meeting.mjs, whose furniture stands beside it. SCREENS says where the picture lies on each that has one: the
// places of the layouts say the same.
import {flat, low, plate, slope} from "./fitting.mjs"
import {boulder} from "./outside.mjs"

const by = ([role, shade], more) => [role, shade + more],
    FULL = 2 * Math.PI,
    RAD = Math.PI / 180

/** By what carries it: how high the lower edge of the picture is and how far out, how many degrees it leans back, and its size. */
export const SCREENS = {
    slab: {at: [0.95, 0.3], lean: 12, size: [4.2, 2.363]},
    tablet: {at: [0.95, 0.3], lean: 12, size: [3.3, 2.063]},
    "hall-screen": {at: [3.05, 0.42], lean: 8, size: [6.4, 3.6]},
    "stage-screen": {at: [3.15, 0.24], lean: 8, size: [8, 4.5]}
}
/** Draws in the plane of a picture, its middle at the lower edge. */
const onPicture = (mesh, {at: [y, z], lean}, draw) => mesh.group(() => draw(mesh.translate(0, y, z).rotateX(-lean * RAD)))
/** The bed of a picture with a frame about it, so wide and so deep. */
function framed(mesh, screen, {rim, deep, paint, edge, bed = ["ink", 1]}) {
    const [wide, high] = screen.size
    onPicture(mesh, screen, () => {
        mesh.box(0, -rim, -deep / 2 - 0.01, wide + 2 * rim, high + 2 * rim, deep, paint, {chamfer: 0.03})
        for (const side of [-1, 1]) mesh.box(side * (wide / 2 + rim / 2), -rim, 0.01, rim, high + 2 * rim, 0.1, by(paint, 0.7), {skip: "back"}) // prettier-ignore
        for (const y of [-rim, high]) mesh.box(0, y, 0.01, wide, rim, 0.1, by(paint, 0.7), {skip: "back left right"})
        for (const side of [-1, 1]) mesh.box(side * (wide / 2 + 0.02), 0, 0.045, 0.045, high, 0.04, edge, {skip: "back"})
        for (const y of [-0.045, high]) mesh.box(0, y, 0.045, wide + 0.085, 0.045, 0.04, edge, {skip: "back"})
        mesh.panel(-wide / 2, wide / 2, 0, high, -0.004, bed)
    })
}

/** A stone that was raised here, taller at one shoulder, with a picture let into its face. */
function raised(mesh, {trade, random}, screen, bed) {
    const [wide, high] = screen.size,
        half = wide / 2,
        outline = [
            [-half - 0.32, -1.15],
            [half + 0.36, -1.15],
            [half + 0.5, high * 0.3],
            [half + 0.3, high + 0.12],
            [half * 0.55, high + 0.5],
            [-half * 0.1, high + 0.72],
            [-half * 0.72, high + 0.42],
            [-half - 0.42, high * 0.72]
        ]
    onPicture(mesh, screen, () => {
        mesh.group(() => mesh.translate(0, 0, -0.62).extrude(outline, 0.56, by(trade.stone, 0.4), {side: by(trade.stone, -0.7)}))
        // the face is hewn: a few broad strokes of the chisel in other shades
        for (let at = 0; at < 26; at++) {
            const [x, y] = [random.around(0, half + 0.16), random.between(-0.6, high + 0.3)],
                [w, h] = [random.between(0.2, 0.6), random.between(0.1, 0.22)]
            if (Math.abs(x) + w / 2 < half + 0.3 && (Math.abs(x) - w / 2 > half || y > high || y + h < 0)) mesh.panel(x - w / 2, x + w / 2, y, y + h, -0.052, by(trade.stone, random.between(-0.2, 1.1))) // prettier-ignore
        }
        for (const [y, up] of [[-0.09, 0.09], [high, 0.09]]) mesh.box(0, y, -0.03, wide + 0.18, up, 0.08, by(trade.stone, 1.2), {skip: "back"}) // prettier-ignore
        for (const side of [-1, 1]) mesh.box(side * (half + 0.045), 0, -0.03, 0.09, high, 0.08, by(trade.stone, 1.2), {skip: "back"}) // prettier-ignore
        mesh.panel(-half, half, 0, high, -0.004, bed)
        // snow on its shoulders
        for (const [[ax, ay], [bx, by2]] of [[outline[4], outline[3]], [outline[5], outline[4]], [outline[6], outline[5]]]) mesh.beam([ax, ay, -0.34], [bx, by2, -0.34], 0.5, 0.09, ["paper", 6.6], {up: [0, 1, 0], taper: 0.03}) // prettier-ignore
    })
    for (const [x, z, size] of [[-half - 0.2, 0.25, 0.34], [half + 0.24, 0.2, 0.4], [half * 0.5, -0.55, 0.45], [-half * 0.4, -0.6, 0.36]]) boulder(mesh, random, [x, 0, z], size) // prettier-ignore
}

export const VENUES = {
    slab: (mesh, how) => raised(mesh, how, SCREENS.slab, ["ink", 1]),
    tablet: (mesh, how) => raised(mesh, how, SCREENS.tablet, ["paper", 4.6]),
    /** A round table cut from one stone, with the ways to all the peaks around engraved, a fire in the middle, and eight blocks to sit on. */
    "summit-table"(mesh, {width, trade, random}) {
        const radius = width / 2 - 1.1,
            sides = 20,
            ring = (far, y, off = 0) =>
                Array.from({length: sides}, (_, at) => {
                    const angle = (at / sides) * FULL,
                        reach = far + (off ? random.around(0, off) : 0)
                    return [Math.sin(angle) * reach, y, Math.cos(angle) * reach]
                })
        mesh.loft([ring(radius * 0.62, 0), ring(radius * 0.46, 0.16), ring(radius * 0.42, 0.5), ring(radius * 0.7, 0.6)], by(trade.stone, -1), {top: false}) // prettier-ignore
        mesh.loft([ring(radius * 0.9, 0.56, 0.04), ring(radius, 0.62, 0.03), ring(radius, 0.74, 0.02), ring(radius - 0.06, 0.79)], trade.stone, {topPaint: by(trade.stone, 1.1)}) // prettier-ignore
        const lying = (inner, outer, paint, y, count = 48) => mesh.group(() => mesh.translate(0, y, 0).rotateX(-Math.PI / 2).ring(inner, outer, 0.006, count, paint, {skip: "back"})) // prettier-ignore
        lying(radius * 0.86, radius * 0.89, trade.metal, 0.79)
        lying(radius * 0.4, radius * 0.43, trade.metal, 0.79)
        for (let at = 0; at < 32; at++)
            mesh.at(0, 0.796, 0, (at / 32) * FULL, () => {
                const reach = at % 8 === 0 ? 0.42 : at % 4 === 0 ? 0.3 : at % 2 ? 0.07 : 0.16
                mesh.box(0, 0, radius * (0.86 - reach / 2), at % 4 ? 0.022 : 0.045, 0.004, radius * reach, trade.metal, low) // prettier-ignore
            })
        // a bowl with a fire in it, low enough to look over
        mesh.group(() => mesh.translate(0, 0.79, 0).lathe([[0.16, 0], [0.27, 0.05], [0.33, 0.15]], 12, by(trade.dark, 0.4), {topPaint: ["ink", 1]})) // prettier-ignore
        for (const [x, z, high, wide] of [[0, 0, 0.36, 0.13], [0.11, 0.06, 0.24, 0.1], [-0.1, 0.07, 0.26, 0.1], [0.02, -0.12, 0.22, 0.09]]) mesh.group(() => mesh.translate(x, 0.93, z).lathe([[wide * 0.7, 0], [wide, high * 0.3], [0.01, high]], 6, ["glass", 1])) // prettier-ignore
        // blocks, each with a woven blanket folded on it, no two beside each other alike
        for (let seat = 0; seat < 8; seat++)
            mesh.at(0, 0, 0, ((seat + 0.5) / 8) * FULL, () => {
                mesh.translate(0, 0, radius + 0.62)
                mesh.box(0, 0, 0, 0.86, 0.4, 0.62, by(trade.stone, random.around(0, 0.5)), {...low, chamfer: 0.05, taper: 0.03, random, uneven: 0.03}) // prettier-ignore
                const [cloth, band] = [["clothRed", "straw"], ["doorBlue", "paper"], ["ochre", "clothRed"], ["riverGreen", "straw"]][seat % 4] // prettier-ignore
                mesh.box(0, 0.4, 0, 0.7, 0.05, 0.54, [cloth, 4.6], low)
                for (const x of [-0.22, 0.22]) mesh.box(x, 0.405, 0, 0.06, 0.05, 0.55, [band, 5], low)
            })
    },
    /** The cairn: stones that everybody who came up laid on each other, a sloping one before it to read from and a flat one beside it. */
    cairn(mesh, {width, trade, random}) {
        let y = 0
        for (const [size, high, x] of [
            [0.62, 0.3, 0],
            [0.52, 0.27, 0.05],
            [0.47, 0.24, -0.04],
            [0.37, 0.22, 0.04],
            [0.31, 0.2, -0.02],
            [0.23, 0.17, 0.03],
            [0.15, 0.16, 0]
        ]) {
            // prettier-ignore
            mesh.at(x, y, -0.32, random.next() * 3, () => mesh.lathe([[size * 0.82, 0], [size, high * 0.45], [size * 0.78, high]], 8, by(trade.stone, random.around(0.2, 0.9)), {topPaint: by(trade.stone, 1.2)})) // prettier-ignore
            y += high * 0.96
        }
        mesh.box(-0.62, 0, 0.28, 0.62, 0.72, 0.5, by(trade.stone, -0.3), {...low, chamfer: 0.04, random, uneven: 0.03})
        slope(mesh, [-0.62, 0.72, 0.28], 0.95, 0.72, {rise: 0.26, paint: by(trade.stone, 0.7), lip: by(trade.stone, -0.8)})
        const side = width / 2 - 0.42
        mesh.box(side, 0, 0.2, 0.5, 0.66, 0.46, by(trade.stone, 0.2), {...low, chamfer: 0.05, random, uneven: 0.03})
        mesh.box(side, 0.65, 0.2, 0.7, 0.12, 0.6, by(trade.stone, 1), {chamfer: 0.03, random, uneven: 0.02})
    },
    /** A slab on two others: a desk where nothing else was at hand. */
    "stone-desk"(mesh, {width, depth, trade, random}) {
        for (const side of [-1, 1]) mesh.box(side * (width / 2 - 0.32), 0, 0, 0.36, 0.68, depth * 0.72, by(trade.stone, -0.4), {...low, chamfer: 0.03, random, uneven: 0.03}) // prettier-ignore
        mesh.box(0, 0.67, 0, width, 0.15, depth, by(trade.stone, 0.6), {chamfer: 0.03, random, uneven: 0.025})
        mesh.box(width * 0.3, 0.82, -0.08, 0.3, 0.07, 0.4, ["clothBlue", 4], low)
        mesh.box(width * 0.3 + 0.02, 0.89, -0.06, 0.26, 0.06, 0.36, ["clothRed", 4], low)
    },

    /** A bench of a hall: its ends carved, a rail at its back and a runner of cloth on its seat. */
    pew(mesh, {width, depth, trade}) {
        mesh.box(0, 0.36, 0.04, width - 0.08, 0.07, depth - 0.1, by(trade.wood, 0.5))
        mesh.box(0, 0.43, 0.06, width - 0.3, 0.035, depth - 0.2, trade.cloth, low)
        mesh.box(0, 0.36, -depth / 2 + 0.06, width - 0.08, 0.42, 0.06, by(trade.wood, -0.2))
        mesh.box(0, 0.76, -depth / 2 + 0.05, width, 0.07, 0.12, by(trade.wood, 1))
        const count = Math.max(2, Math.round(width / 2.2))
        for (let at = 0; at <= count; at++) {
            const x = -width / 2 + 0.05 + ((width - 0.1) * at) / count,
                isEnd = !at || at === count
            if (!isEnd) {
                mesh.box(x, 0, 0, 0.07, 0.36, depth - 0.16, trade.dark, low)
                continue
            }
            mesh.box(x, 0, 0, 0.1, 0.62, depth, trade.dark, low)
            mesh.box(x, 0.6, -depth / 2 + 0.1, 0.1, 0.34, 0.2, trade.dark, low)
            mesh.group(() => mesh.translate(x, 0.92, -depth / 2 + 0.1).lathe([[0.05, 0], [0.09, 0.07], [0.06, 0.13], [0.01, 0.2]], 7, trade.metal)) // prettier-ignore
        }
    },
    /** The big screen of a hall, high on its wall over the stage: a gilt frame on two chains, and below it a panel of arches with cloth behind them. */
    "hall-screen"(mesh, {width, trade}) {
        const screen = SCREENS["hall-screen"],
            [wide, high] = screen.size
        framed(mesh, screen, {rim: 0.17, deep: 0.16, paint: trade.dark, edge: trade.metal})
        onPicture(mesh, screen, () => {
            mesh.box(0, high + 0.17, -0.06, wide * 0.34, 0.2, 0.14, by(trade.dark, 0.9), {taper: [0.3, 0.02]})
            mesh.group(() => plate(mesh.translate(0, high + 0.24, 0.02), 0.13, 0.04, trade.metal))
            for (const side of [-1, 1]) mesh.box(side * (wide / 2 + 0.085), high + 0.13, 0.03, 0.24, 0.12, 0.16, trade.metal, {skip: "back"}) // prettier-ignore
        })
        // what it stands on when it is let down
        mesh.box(0, 0, 0, width, 0.14, 0.5, by(trade.dark, 0.4), low)
        mesh.box(0, 0.14, -0.06, width - 0.12, 1.5, 0.3, trade.dark, low)
        mesh.box(0, 1.64, -0.04, width, 0.12, 0.44, by(trade.dark, 1), {chamfer: 0.02})
        const arches = Math.round(width / 0.78)
        for (let at = 0; at < arches; at++) {
            const x = -width / 2 + 0.06 + ((at + 0.5) * (width - 0.12)) / arches,
                half = (width - 0.12) / arches / 2 - 0.07
            mesh.group(() => mesh.translate(x, 0.24, 0.092).extrude(pointed(half, 1.24), 0.012, at % 2 ? by(trade.cloth, 0.6) : trade.cloth, {skip: "back"})) // prettier-ignore
            mesh.group(() => mesh.translate(x, 0.24, 0.1).extrude(pointed(half * 0.42, 0.62).map(([px, py]) => [px, py + 0.2]), 0.012, trade.metal, {skip: "back"})) // prettier-ignore
        }
    },

    /** A seat of a theatre: a block of the step it belongs to, worn on its top, and the ground before it. */
    "tier-seat"(mesh, {width, trade, random}) {
        mesh.box(0, 0, 0.28, width + 0.12, 0.035, 1.3, by(trade.stone, random.around(-0.5, 0.2)), low)
        mesh.box(0, 0.035, -0.06, width + 0.1, 0.4, 0.56, by(trade.stone, random.around(0, 0.3)), {...low, chamfer: 0.035, faces: {top: by(trade.stone, 1.1)}}) // prettier-ignore
        mesh.box(0, 0.435, -0.05, Math.min(0.72, width * 0.5), 0.05, 0.42, trade.cloth, {...low, chamfer: 0.012})
    },
    /** The wall behind the stage, of which columns stand, with the sea between them, and over them the big screen. */
    "stage-screen"(mesh, {width, trade, random}) {
        const screen = SCREENS["stage-screen"],
            [wide, high] = screen.size,
            top = 2.5,
            count = 6
        mesh.box(0, 0, 0, width, 0.16, 1.1, by(trade.stone, -0.4), low)
        mesh.box(0, 0.16, 0, width - 0.24, 0.12, 0.9, by(trade.stone, 0.4), low)
        for (let at = 0; at < count; at++) {
            const x = (-0.5 + at / (count - 1)) * (width - 0.9)
            mesh.box(x, 0.28, 0, 0.66, 0.1, 0.66, by(trade.stone, 0.8), low)
            mesh.group(() => mesh.translate(x, 0.38, 0).lathe([[0.3, 0], [0.25, 0.09], [0.225, 0.16], [0.195, top - 0.62], [0.27, top - 0.5]], 12, trade.stone, {paints: [by(trade.stone, 0.8), by(trade.stone, 0.4), by(trade.stone, 0.5), by(trade.stone, 0.9)]})) // prettier-ignore
            mesh.box(x, top - 0.12, 0, 0.62, 0.12, 0.62, by(trade.stone, 1))
        }
        mesh.box(0, top, 0, width, 0.3, 0.66, by(trade.stone, 0.3), {faces: {front: by(trade.stone, 0.7)}})
        mesh.box(0, top + 0.3, 0, width + 0.24, 0.14, 0.86, by(trade.stone, 1.1), {chamfer: 0.03})
        for (let at = 0; at < Math.round(width / 0.42); at++) mesh.box(-width / 2 + 0.21 + at * 0.42, top + 0.2, 0.34, 0.2, 0.1, 0.06, by(trade.stone, 1.2), {skip: "back"}) // prettier-ignore
        framed(mesh, screen, {rim: 0.2, deep: 0.3, paint: trade.dark, edge: trade.metal})
        // two of the old stones are left at its sides, and what holds it stands behind
        for (const side of [-1, 1]) {
            const x = side * (wide / 2 + 0.72)
            for (let row = 0; row < (side < 0 ? 5 : 3); row++) mesh.box(x + random.around(0, 0.03), top + 0.44 + row * 0.62, -0.06, 0.86 - row * 0.05, 0.6, 0.6, by(trade.stone, random.around(0.3, 0.5)), {...low, chamfer: 0.03}) // prettier-ignore
            mesh.beam([side * wide * 0.3, top + 0.4, -0.3], [side * wide * 0.3, top + high + 0.5, -0.95], 0.16, 0.16, trade.dark)
        }
    }
}
/** The outline of a pointed arch, so wide and high, its foot at 0. */
export function pointed(half, high) {
    const spring = Math.max(0, high - half * 1.75),
        steps = [0.25, 0.5, 0.75],
        side = steps.map(part => [half * Math.cos(part * 1.24) * (1 - part * 0.12), spring + (high - spring) * Math.sin(part * (Math.PI / 2))]) // prettier-ignore
    return [[-half, 0], [half, 0], [half, spring], ...side, [0, high], ...[...side].reverse().map(([x, y]) => [-x, y]), [-half, spring]] // prettier-ignore
}

/** What hangs in a hall, in the frame of its wall. */
export const HALL_HANGS = {
    /** A tall window with a pointed arch, two lights and a rose over them. Its panes are drawn apart, as a window's. */
    lancet(mesh, {size: [wide, high] = [1.6, 3.6]}, {part}) {
        const half = wide / 2
        if (part === "sky") {
            mesh.group(() => mesh.translate(0, 0, 0.02).extrude(pointed(half, high), 0.02, ["foam", 6], {skip: "back"}))
            return
        }
        const inner = pointed(half, high),
            outer = pointed(half + 0.2, high + 0.3).map(([x, y]) => [x, y ? y : -0.16]),
            stone = ["limewash", 4.6]
        inner.forEach((point, at) => {
            const next = (at + 1) % inner.length
            if (at === 0) return
            mesh.face([[...point, 0.16], [...outer[at], 0.16], [...outer[next], 0.16], [...inner[next], 0.16]].reverse(), stone) // prettier-ignore
            mesh.face([[...outer[at], 0], [...outer[next], 0], [...outer[next], 0.16], [...outer[at], 0.16]], ["limewash", 3]) // prettier-ignore
            mesh.face([[...inner[next], 0], [...point, 0], [...point, 0.16], [...inner[next], 0.16]], ["limewash", 5.6]) // prettier-ignore
        })
        mesh.box(0, -0.18, 0.2, wide + 0.56, 0.18, 0.4, ["limewash", 5.2], {skip: "back"})
        const spring = high - half * 1.75
        mesh.box(0, 0, 0.08, 0.1, spring + half * 0.35, 0.1, stone, {skip: "back"})
        mesh.group(() => mesh.translate(0, spring + half * 0.82, 0.04).ring(half * 0.34, half * 0.5, 0.09, 14, stone, {skip: "back"})) // prettier-ignore
        for (const side of [-1, 1]) mesh.beam([side * half * 0.96, spring * 0.98, 0.08], [side * 0.05, spring + half * 0.5, 0.08], 0.08, 0.08, stone, {up: [0, 0, 1], skip: "back top bottom"}) // prettier-ignore
        // panes in leads, of which some have a color
        const rows = Math.round(spring / 0.46)
        for (let row = 1; row < rows; row++) mesh.box(0, (row * spring) / rows, 0.05, wide - 0.04, 0.035, 0.03, ["iron", 4], {skip: "back"}) // prettier-ignore
        for (const side of [-1, 1]) {
            mesh.box(side * half * 0.52, 0, 0.05, 0.035, spring + half * 0.2, 0.03, ["iron", 4], {skip: "back"})
            for (let row = 0; row < rows; row++)
                if ((row + (side > 0)) % 2 === 0) {
                    const [role, shade] = [
                            ["clothRed", 5],
                            ["ochre", 5],
                            ["doorBlue", 6],
                            ["riverGreen", 5.4]
                        ][(row + (side > 0 ? 1 : 0)) % 4],
                        [x, y, w, h] = [side * half * 0.52, ((row + 0.5) * spring) / rows, half * 0.3, (spring / rows) * 0.4]
                    mesh.face([[x - w, y, 0.055], [x, y - h, 0.055], [x + w, y, 0.055], [x, y + h, 0.055]], [role, shade]) // prettier-ignore
                }
        }
        mesh.group(() => plate(mesh.translate(0, spring + half * 0.82, 0.045), half * 0.33, 0.02, ["ochre", 5.4], {sides: 10}))
    },
    /** Half of a frame of the roof, cut where the view comes in: a post on the wall, the hammer beam it carries on its brace, and the foot of the rafter. A
     *  banner of a color, `role`, hangs from its end. */
    hammerbeam(mesh, {size = 2.3, role = "clothRed"}) {
        const wood = ["oakDark", 4.6]
        mesh.box(0, -2.1, 0.42, 0.28, 3.4, 0.24, wood)
        mesh.box(0, -2.42, 0.44, 0.44, 0.34, 0.34, ["limewash", 5], {faces: {bottom: ["limewash", 3]}})
        mesh.beam([0, 0, 0.3], [0, 0, size], 0.32, 0.3, by(wood, 0.8), {up: [0, 1, 0]})
        bowed(mesh, [0, -1.9, 0.52], [0, -0.14, size - 0.3], [0, -0.34, 0.3], 0.22, by(wood, 0.3))
        mesh.beam([0, 0.12, size - 0.35], [0, 1.24, 0.5], 0.22, 0.2, by(wood, 0.2), {up: [0, 1, 0]})
        mesh.box(0, -0.24, size + 0.05, 0.38, 0.46, 0.22, ["brass", 5], {chamfer: 0.03})
        // it hangs across the hall, and is seen from its both ends
        mesh.at(0, -0.2, size - 0.72, Math.PI / 2, () => {
            mesh.beam([-0.62, 0, 0], [0.62, 0, 0], 0.06, 0.06, ["brass", 5], flat)
            for (const turn of [0, Math.PI])
                mesh.at(0, 0, 0, turn, () => {
                    mesh.group(() => mesh.translate(0, 0, 0.005).extrude([[-0.54, -1.9], [0, -2.3], [0.54, -1.9], [0.54, 0], [-0.54, 0]], 0.015, ["straw", 5], {skip: "back"})) // prettier-ignore
                    mesh.group(() => mesh.translate(0, 0, 0.02).extrude([[-0.47, -1.86], [0, -2.2], [0.47, -1.86], [0.47, 0], [-0.47, 0]], 0.012, [role, 4.4], {skip: "back"})) // prettier-ignore
                    mesh.group(() => mesh.translate(0, -0.86, 0.034).ring(0.17, 0.25, 0.012, 14, ["brass", 5.8], {skip: "back"})) // prettier-ignore
                    mesh.group(() => mesh.translate(0, -0.86, 0.034).rotateZ(Math.PI / 4).box(0, -0.085, 0.008, 0.17, 0.17, 0.016, ["brass", 5.8], {skip: "back"})) // prettier-ignore
                    for (const y of [-0.26, -1.5]) mesh.box(0, y, 0.036, 0.94, 0.05, 0.008, ["brass", 5.4], {skip: "back"})
                })
        })
    },
    /** The gable over the end wall of a hall, as wide and as high as `size` says, with a round window in it, and before it a whole frame of the roof, whose
     *  hammer beams, braces and collar span the hall over the stage. Its place is the middle of the wall's top. */
    gable(mesh, {size: [wide, high]}, {part, random}) {
        const [half, eye, up] = [wide / 2, high * 0.2, high * 0.46]
        if (part === "sky") {
            mesh.group(() => plate(mesh.translate(0, up, 0.03), eye, 0.01, ["foam", 6], {sides: 24}))
            return
        }
        const stone = ["limewash", 3.6],
            wood = ["oakDark", 4.6]
        for (const side of [-1, 1])
            mesh.faceTo(
                [
                    [side * half, 0, 0],
                    [0, 0, 0],
                    [0, high, 0]
                ],
                [0, 0, 1],
                stone
            )
        const courses = Math.round(high / 0.44)
        for (let row = 0; row < courses; row++) {
            const y = (row * high) / courses,
                reach = half * (1 - (y + high / courses) / high) - 0.1
            for (let x = -reach + random.next() * 0.6; x < reach - 0.7; x += random.between(0.9, 1.5)) if (random.chance(0.42) && Math.hypot(x + 0.4, y - up) > eye + 0.7) mesh.panel(x, x + random.between(0.6, 0.86), y + 0.03, y + high / courses - 0.03, 0.012, by(stone, random.between(0.3, 1))) // prettier-ignore
        }
        mesh.group(() => mesh.translate(0, up, 0).ring(eye, eye + 0.24, 0.16, 28, ["limewash", 4.8], {skip: "back"}))
        mesh.group(() => mesh.translate(0, up, 0.02).ring(eye * 0.24, eye * 0.36, 0.1, 18, ["limewash", 5], {skip: "back"}))
        for (let ray = 0; ray < 8; ray++) mesh.group(() => mesh.translate(0, up, 0.06).rotateZ((ray * Math.PI) / 4).box(0, eye * 0.34, 0, 0.07, eye * 0.68, 0.08, ["limewash", 5], {skip: "back"})) // prettier-ignore
        for (let ray = 0; ray < 8; ray++) mesh.group(() => mesh.translate(0, up, 0.045).rotateZ(((ray + 0.5) * Math.PI) / 4).translate(0, eye * 0.68, 0).extrude([[-0.16, -0.16], [0.16, -0.16], [0.22, 0.14], [-0.22, 0.14]].map(([a, b]) => [a * eye * 1.1, b * eye * 1.1]), 0.012, [["clothRed", 5], ["ochre", 5.2], ["doorBlue", 6], ["riverGreen", 5.6]][ray % 4], {skip: "back"})) // prettier-ignore
        // the frame of the roof, out in the room
        const z = 0.9,
            thick = 0.3
        for (const side of [-1, 1]) {
            const to = (x, y) => [side * x, y, z]
            mesh.beam(to(half - 0.1, -0.2), to(0, high + 0.12), thick, 0.36, by(wood, 0.5), {up: [0, 0, 1]})
            // the coping of the wall behind it
            mesh.beam([side * (half + 0.2), -0.1, -0.12], [0, high + 0.16, -0.12], 0.56, 0.22, ["limewash", 5], {up: [0, 1, 0]})
            mesh.box(side * (half - 0.35), -2.2, z, 0.28, 2.2, 0.3, wood)
            mesh.beam(to(half - 0.2, -0.3), to(half * 0.75, -0.3), 0.3, 0.32, by(wood, 0.8), {up: [0, 0, 1]})
            bowed(mesh, to(half - 0.45, -2.1), to(half * 0.78, -0.44), [side * -0.1, -0.3, 0], 0.26, by(wood, 0.3), [0, 0, 1])
            mesh.beam(to(half * 0.77, -0.2), to(half * 0.77, high * 0.23), 0.26, 0.28, wood, {up: [0, 0, 1]})
            bowed(mesh, to(half * 0.74, 0), to(0.1, high * 0.62), [side * 0.2, 0.75, 0], 0.28, by(wood, 0.6), [0, 0, 1])
            mesh.box(side * half * 0.745, -0.58, z, 0.36, 0.42, 0.42, ["brass", 5], {chamfer: 0.03})
        }
        mesh.beam([-half * 0.36, high * 0.63, z], [half * 0.36, high * 0.63, z], 0.28, 0.3, by(wood, 0.8), {up: [0, 0, 1]})
        mesh.beam([0, high * 0.66, z], [0, high, z], 0.24, 0.26, wood, {up: [0, 0, 1]})
        mesh.group(() => plate(mesh.translate(0, high * 0.63, z + 0.15), 0.26, 0.06, ["brass", 5.6]))
    }
}
/** A brace that is bowed: so far aside in its middle. */
function bowed(mesh, from, to, aside, thick, paint, up = [1, 0, 0]) {
    const spots = [0, 0.2, 0.4, 0.6, 0.8, 1].map(part => from.map((value, axis) => value + (to[axis] - value) * part + aside[axis] * Math.sin(part * Math.PI))) // prettier-ignore
    spots.slice(1).forEach((spot, at) => mesh.beam(spots[at], spot, 0.2, thick, paint, {up}))
}
