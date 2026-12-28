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
// What a room to meet in has: a table with its seats, the frame of the big screen and that of the board, a rail with pegs for who wants to speak, the
// desk of the scribe and the lectern of the agenda. What a meeting shows on them is meeting-things.mjs' and meeting-stage.mjs'. Each is in the style
// of the room's trade.
import {bench, flat, low, piece, plate, slope} from "./fitting.mjs"

const by = ([role, shade], more) => [role, shade + more]

/** How many seats there are along the two long sides of a table and at its ends, and where: [x, z, turn] each, as one sits at it. */
const alongTable = (wide, deep) => {
    const seats = []
    for (const side of [-1, 1])
        for (const x of [-1, 0, 1]) seats.push([x * wide * 0.32, side * (deep / 2 + 0.36), side < 0 ? 0 : Math.PI])
    return [...seats, [-wide / 2 - 0.4, 0, Math.PI / 2], [wide / 2 + 0.4, 0, -Math.PI / 2]]
}

export const MEETING = {
    /** A long table with a runner of cloth, and eight seats at it. */
    "meeting-table"(mesh, {width, depth, kit, trade}) {
        const [wide, deep] = [width - 1.7, depth - 1.7]
        bench(mesh, wide, 0.78, deep, {top: by(trade.wood, 0.4), legs: trade.dark, boards: 4})
        mesh.box(0, 0.78, 0, wide - 0.1, 0.008, deep * 0.36, trade.cloth, low)
        for (const side of [-1, 1]) mesh.box(0, 0.787, side * deep * 0.16, wide - 0.1, 0.004, 0.05, trade.metal, low)
        // what a table has when people sat down at it: papers, a jug and two cups
        for (const [x, z, turn] of [[-wide * 0.3, -deep * 0.3, 0.2], [wide * 0.12, deep * 0.31, -0.15], [wide * 0.33, -deep * 0.31, 0.1]]) mesh.at(x, 0.785, z, turn, () => mesh.box(0, 0, 0, 0.24, 0.012, 0.32, ["paper", 5.6], low)) // prettier-ignore
        mesh.lathe([[0.09, 0.79], [0.12, 0.88], [0.07, 1], [0.085, 1.05]], 9, by(trade.metal, -0.6), {topPaint: ["ink", 3]}) // prettier-ignore
        for (const x of [-0.26, 0.24]) mesh.cylinder(x, 0.79, 0.06, 0.05, 0.09, 8, ["limewash", 5], {topPaint: ["bark", 3]})
        for (const [x, z, turn] of alongTable(wide, deep)) piece(mesh, kit, "chair", [x, 0, z], turn, 0.92)
    },
    /** A round table with a seat for each hour, and the hours let into its top. */
    "hour-table"(mesh, {width, kit, trade}) {
        const radius = width / 2 - 1.2,
            sides = 36
        mesh.lathe(
            [
                [0.62, 0],
                [0.5, 0.08],
                [0.2, 0.2],
                [0.17, 0.6],
                [0.5, 0.7]
            ],
            12,
            trade.dark,
            {top: false}
        )
        for (let foot = 0; foot < 4; foot++)
            mesh.group(() => mesh.rotateY((foot * Math.PI) / 2 + Math.PI / 4).beam([0, 0.05, 0.4], [0, 0.05, 0.95], 0.16, 0.09, by(trade.dark, 0.8))) // prettier-ignore
        mesh.lathe([[radius - 0.08, 0.7], [radius, 0.74], [radius, 0.8]], sides, by(trade.wood, -1), {topPaint: by(trade.wood, 0.4)}) // prettier-ignore
        const flatRing = (inner, outer, paint, y) =>
            mesh.group(() =>
                mesh
                    .translate(0, y, 0)
                    .rotateX(-Math.PI / 2)
                    .ring(inner, outer, 0.006, sides, paint, {skip: "back"})
            )
        flatRing(radius - 0.17, radius - 0.1, trade.metal, 0.8)
        flatRing(radius * 0.4, radius * 0.44, trade.metal, 0.8)
        flatRing(0, radius * 0.4, trade.cloth, 0.8)
        for (let hour = 0; hour < 12; hour++)
            mesh.at(0, 0.806, 0, (hour * Math.PI) / 6, () => {
                const isLong = hour % 3 === 0
                mesh.box(0, 0, -(radius * (isLong ? 0.7 : 0.78)), isLong ? 0.07 : 0.045, 0.004, radius * (isLong ? 0.3 : 0.14), trade.metal, low) // prettier-ignore
            })
        // a lamp in the middle, low enough to look over
        mesh.cylinder(0, 0.8, 0, 0.16, 0.05, 12, trade.metal, {topRadius: 0.1})
        mesh.cylinder(0, 0.85, 0, 0.09, 0.16, 10, ["glass", 1], {topRadius: 0.07})
        mesh.cylinder(0, 1.01, 0, 0.13, 0.05, 12, trade.metal, {topRadius: 0.03})
        for (let hour = 0; hour < 12; hour++) {
            const turn = (hour * Math.PI) / 6
            piece(mesh, kit, "chair", [Math.sin(turn) * (radius + 0.62), 0, Math.cos(turn) * (radius + 0.62)], turn + Math.PI, 0.92) // prettier-ignore
        }
    },
    /** The frame of the big screen, whose picture is laid on it: 0.75 m from the floor, as wide as the frame less 0.24. */
    "screen-frame"(mesh, {width, trade}) {
        const wide = width,
            high = ((width - 0.24) * 9) / 16 + 0.24
        for (const side of [-1, 1]) {
            mesh.box(side * wide * 0.34, 0, -0.02, 0.16, 0.7, 0.14, trade.dark, low)
            mesh.box(side * wide * 0.34, 0, 0.02, 0.24, 0.07, 0.5, by(trade.dark, 0.5), low)
            // and a stay behind it, which it leans on
            mesh.beam([side * wide * 0.34, 0.05, -0.2], [side * wide * 0.34, 1.7, -0.36], 0.09, 0.09, trade.dark)
        }
        mesh.group(() => {
            mesh.translate(0, 0.63, 0.06).rotateX(-LEANS)
            mesh.box(0, 0, -0.06, wide, high, 0.12, by(trade.wood, -0.6), {chamfer: 0.03})
            mesh.panel(-wide / 2 + 0.1, wide / 2 - 0.1, 0.1, high - 0.1, 0.004, ["ink", 1])
            for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) mesh.box(x * (wide / 2 - 0.06), y * (high - 0.16), 0.01, 0.16, 0.16, 0.05, trade.metal, {skip: "back"}) // prettier-ignore
            // a crest, so that it is a piece of this house
            mesh.box(0, high - 0.03, -0.04, wide * 0.3, 0.13, 0.12, by(trade.wood, 0.2), {taper: [0.14, 0.02]})
            mesh.group(() => plate(mesh.translate(0, high + 0.035, 0.02), 0.075, 0.03, trade.metal))
        })
    },
    /** The frame of the board, with a ledge for chalk and pens: likewise. */
    "board-frame"(mesh, {width, trade}) {
        const high = ((width - 0.24) * 5) / 8 + 0.24
        for (const side of [-1, 1]) {
            mesh.beam([side * (width / 2 - 0.12), 0, 0.3], [side * (width / 2 - 0.12), 0.8, 0.02], 0.1, 0.09, trade.dark)
            mesh.beam([side * (width / 2 - 0.12), 0, -0.36], [side * (width / 2 - 0.12), 1.5, -0.2], 0.1, 0.09, trade.dark)
        }
        mesh.group(() => {
            mesh.translate(0, 0.63, 0.06).rotateX(-LEANS)
            mesh.box(0, 0, -0.05, width, high, 0.1, by(trade.wood, 0.6), {chamfer: 0.02})
            mesh.panel(-width / 2 + 0.11, width / 2 - 0.11, 0.11, high - 0.11, 0.004, ["paper", 4.6])
            mesh.box(0, -0.02, 0.08, width - 0.2, 0.05, 0.2, by(trade.wood, 1))
            for (const [at, role] of ["clothRed", "doorBlue", "riverGreen"].entries()) mesh.box(-width * 0.3 + at * 0.24, 0.03, 0.1, 0.19, 0.035, 0.035, [role, 4.6]) // prettier-ignore
            mesh.box(width * 0.32, 0.03, 0.1, 0.24, 0.07, 0.09, ["oakDark", 4.6], {faces: {bottom: ["limewash", 5]}})
        })
    },
    /** A rail with pegs on two posts: whoever raises a hand has a token on the next one. The pegs and the tokens are meeting-things.mjs'. */
    "speakers-rail"(mesh, {width, trade}) {
        for (const side of [-1, 1]) {
            mesh.box(side * (width / 2 - 0.1), 0, 0, 0.12, 1.5, 0.12, trade.dark, low)
            mesh.box(side * (width / 2 - 0.1), 0, 0, 0.2, 0.08, 0.5, by(trade.dark, 0.6), low)
            mesh.group(() => mesh.translate(side * (width / 2 - 0.1), 1.5, 0).lathe([[0.05, 0], [0.09, 0.07], [0.02, 0.14]], 8, trade.metal)) // prettier-ignore
        }
        mesh.box(0, 1.02, 0.03, width - 0.1, 0.34, 0.08, by(trade.wood, 0.2), {chamfer: 0.02})
        mesh.box(0, 0.42, 0, width - 0.2, 0.08, 0.06, trade.dark)
    },
    /** The scribe's small desk: a slope with a sheet on it and an inkwell beside. The quill is QUILL's. */
    "scribe-desk"(mesh, {width, depth, trade}) {
        bench(mesh, width - 0.1, 0.8, depth - 0.2, {top: by(trade.wood, 0.4), legs: trade.dark, boards: 2})
        slope(mesh, [-0.1, 0.8, 0], width * 0.62, depth * 0.6, {rise: 0.2, paint: by(trade.wood, 0.8), lip: trade.dark})
        mesh.lathe(
            [
                [0.075, 0.8],
                [0.09, 0.86],
                [0.05, 0.92]
            ],
            9,
            ["doorBlue", 4],
            {topPaint: ["ink", 0]}
        )
        mesh.at(width / 2 - 0.24, 0.8, 0.02, 0, () => mesh.lathe([[0.08, 0], [0.1, 0.07], [0.055, 0.14]], 9, ["doorBlue", 4.4], {topPaint: ["ink", 0]})) // prettier-ignore
    },
    /** What the agenda lies on: one foot, a slope at the height of the hand, and beside it a shelf for the sandglass. */
    "agenda-stand"(mesh, {width, depth, trade}) {
        const x = -width / 2 + 0.5
        mesh.box(x, 0, 0, 0.66, 0.1, 0.6, by(trade.dark, 0.6), low)
        mesh.box(x, 0.1, 0, 0.16, 0.8, 0.16, trade.dark, low)
        mesh.box(x, 0.84, 0, 0.5, 0.08, 0.4, by(trade.wood, -0.6))
        slope(mesh, [x, 0.92, 0], 0.92, depth * 0.72, {rise: 0.26, paint: by(trade.wood, 0.4), lip: trade.dark})
        const side = width / 2 - 0.34
        mesh.cylinder(side, 0, 0, 0.24, 0.07, 10, by(trade.dark, 0.6))
        mesh.cylinder(side, 0.07, 0, 0.06, 0.72, 8, trade.dark)
        mesh.cylinder(side, 0.79, 0, 0.3, 0.06, 12, by(trade.wood, 0.4))
    },
    /** A telescope on three legs, that looks down on the streets. */
    telescope(mesh, {trade}) {
        for (let leg = 0; leg < 3; leg++) {
            const turn = (leg * 2 * Math.PI) / 3 + 0.5
            mesh.beam([Math.sin(turn) * 0.42, 0, Math.cos(turn) * 0.42], [Math.sin(turn) * 0.05, 1.02, Math.cos(turn) * 0.05], 0.06, 0.06, trade.wood) // prettier-ignore
        }
        mesh.cylinder(0, 1, 0, 0.09, 0.1, 9, trade.metal)
        const [from, middle, to] = [[-0.06, 1.38, 0.5], [0, 1.2, 0], [0.09, 0.93, -0.7]] // prettier-ignore
        mesh.beam(from, middle, 0.1, 0.1, trade.metal, flat)
        mesh.beam(middle, to, 0.15, 0.15, by(trade.metal, -1), flat)
        mesh.beam([0.083, 0.95, -0.65], [0.095, 0.915, -0.75], 0.2, 0.2, trade.metal, flat)
    }
}
/** How far the big screen and the board lean back, in radians: the lean of their places in the layouts is this. */
export const LEANS = (16 * Math.PI) / 180
