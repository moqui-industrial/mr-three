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
// The furniture of the proof yard (plan/design-world-interiors.md, 16): the public bench where a slip, a change and its checks stand side by side,
// the shelf of repositories, and behind the glass the work board, the code rack, the trestle of plans, the time desk and the hearth. Each draws in the
// frame of its place (fitting.mjs) and says where its books and slips are.
import {bench, chest, deskLamp, flat, leaning, low, piece, shelves} from "./fitting.mjs"
import {sheet} from "./marks.mjs"

const IRON = ["iron", 4.4]
const BLUE = ["doorBlue", 4.6]
const STONE = ["ironstone", 4]

/** A foot of ironstone with a board on it, which the public bench is made of. */
function counterFoot(mesh, wide, deep, high = 0.82) {
    mesh.box(0, 0, -0.03, wide - 0.08, high - 0.08, deep - 0.14, STONE, low)
    for (let row = 0; row < 3; row++)
        for (let at = 0; at < 3; at++) {
            const each = (wide - 0.08) / 3
            mesh.box(-wide / 2 + 0.04 + (at + 0.5 + (row % 2 ? 0.16 : 0)) * each * (row % 2 ? 0.9 : 1), 0.04 + row * 0.24, deep / 2 - 0.09, each - 0.05, 0.2, 0.04, ["ironstone", 4.8 + ((at + row) % 3) * 0.4], {skip: "back"}) // prettier-ignore
        }
    mesh.box(0, high - 0.08, 0, wide, 0.08, deep, ["oak", 5.4], {chamfer: 0.015})
    return high
}
/** A back board on two posts, that leans to the reader. */
const board = (mesh, y, z, wide, high, draw, paint = ["oakDark", 3.6]) =>
    leaning(
        mesh,
        [0, y, z],
        () => {
            mesh.box(0, 0, 0, wide, high, 0.06, ["oak", 5.6])
            mesh.box(0, 0.05, 0.02, wide - 0.1, high - 0.1, 0.05, paint, {skip: "back"})
            mesh.group(() => draw(mesh.translate(0, 0, 0.05)))
        },
        0.36
    )

export const PROOFYARD = {
    /** Slips of the issues of a repository, each on its hook. */
    issues(mesh, {width, depth}) {
        const top = counterFoot(mesh, width, depth)
        board(mesh, top, -0.1, width - 0.06, 1.0, () => {
            mesh.box(0, 0.86, 0.04, width - 0.2, 0.05, 0.07, ["oak", 6.4])
            for (let at = 0; at < 6; at++) {
                const [x, y] = [-0.42 + (at % 3) * 0.42, at < 3 ? 0.5 : 0.12]
                mesh.at(x, y, 0.02, 0, () => {
                    mesh.rotateZ((at % 2 ? 1 : -1) * 0.04)
                    sheet(mesh, 0.32, 0.33, {role: at === 4 ? "straw" : "paper", shade: 6, lines: [0.9, 0.6, 0.75]})
                    mesh.box(0, 0.3, 0.02, 0.05, 0.05, 0.05, ["brass", 5.6], {skip: "back"})
                })
            }
        })
    },
    /** Two leaves on a slope: the old cut on the left, the new one on the right, what went away and what came marked beside its lines. */
    proof(mesh, {width, depth}) {
        const top = counterFoot(mesh, width, depth, 0.86)
        board(mesh, top, 0.02, width - 0.04, 1.02, () => {
            for (const side of [-1, 1])
                mesh.at(side * 0.42, 0.09, 0.02, 0, () => {
                    sheet(mesh, 0.78, 0.84, {shade: side < 0 ? 5 : 6.4, lines: []})
                    // the pattern: a gate's hinge, whose curl is another in the new cut
                    for (let row = 0; row < 7; row++) {
                        const y = 0.75 - row * 0.105,
                            isChanged = row === 2 || row === 3 || (row === 5 && side > 0)
                        if (isChanged) mesh.panel(-0.36, 0.36, y - 0.045, y + 0.045, 0.014, [side < 0 ? "clothRed" : "leaf", 6])
                        mesh.panel(-0.3, -0.3 + 0.6 * [0.9, 0.55, 0.8, 0.7, 0.95, 0.6, 0.4][(row + (isChanged && side > 0 ? 3 : 0)) % 7], y - 0.016, y + 0.016, 0.02, ["ink", isChanged ? 3.4 : 5]) // prettier-ignore
                    }
                })
            mesh.box(0, 0.05, 0.04, 0.06, 0.92, 0.08, ["brass", 5])
        })
        // a glass to look close with
        mesh.group(() => {
            mesh.translate(width / 2 - 0.36, top + 0.03, depth / 2 - 0.2).rotateX(-Math.PI / 2)
            mesh.ring(0.09, 0.125, 0.03, 12, ["brass", 5.6])
            mesh.beam([-0.09, -0.09, 0.015], [-0.28, -0.24, 0.015], 0.045, 0.03, ["oakDark", 5], flat)
        })
    },
    /** Where the tags of checks hang. Nothing reads them here, so its hooks are empty and no mark is shown: one brass tab, engraved with a tag,
     *  says what the place is for. */
    checks(mesh, {width, depth}) {
        const top = counterFoot(mesh, width, depth),
            tag = (size, out, paint, side) => mesh.group(() => mesh.scale(size).translate(0, 0, out).extrude([[-0.14, 0], [0.14, 0], [0.14, 0.22], [0.07, 0.31], [-0.07, 0.31], [-0.14, 0.22]], 0.035, paint, {side})) // prettier-ignore
        board(mesh, top, -0.1, width - 0.06, 1.0, () => {
            for (const y of [0.84, 0.42]) {
                mesh.box(0, y, 0.04, width - 0.2, 0.045, 0.07, ["iron", 5])
                for (const x of [-0.54, -0.36, 0.36, 0.54])
                    mesh.box(x, y - 0.05, 0.09, 0.035, 0.06, 0.05, ["brass", 5.6], {skip: "back"})
            }
            mesh.at(0, 0.24, 0.08, 0, () => {
                tag(1.7, 0, ["brass", 5.4], ["brass", 3])
                mesh.at(0, 0.09, 0.035, 0, () => tag(1.1, 0, ["brass", 3.4], ["brass", 3]))
                mesh.at(0, 0.115, 0.055, 0, () => tag(0.94, 0, ["brass", 5.8], ["brass", 3]))
            })
        })
    },
    /** Pigeonholes, one for each repository: rolled drawings and a small sign under each. */
    repositories(mesh, {width, depth}) {
        shelves(mesh, [0, 0, -0.02], [width, 1.3, depth - 0.06], [0.06, 0.48, 0.9], {paint: BLUE, back: ["doorBlue", 2.4]})
        for (let at = 1; at < 5; at++) mesh.box(-width / 2 + (width * at) / 5, 0.06, -0.02, 0.05, 1.24, depth - 0.14, BLUE)
        for (let row = 0; row < 3; row++)
            for (let at = 0; at < 5; at++) {
                const [x, y] = [-width / 2 + (width * (at + 0.5)) / 5, 0.12 + row * 0.42]
                if ((at + row * 2) % 5 === 3) continue
                for (const [roll, [dx, dy]] of [[-0.1, 0.07], [0.09, 0.07], [0, 0.2]].entries())
                    if ((at + row + roll) % 4) mesh.group(() => mesh.translate(x + dx, y + dy, -depth / 2 + 0.12).rotateX(Math.PI / 2).cylinder(0, 0, 0, 0.075, depth - 0.24, 7, [["paper", "straw", "foam"][(at + roll) % 3], 5], {topPaint: ["oakDark", 5]})) // prettier-ignore
            }
        mesh.box(0, 1.37, 0, width + 0.1, 0.05, depth, ["oak", 5.4])
        mesh.at(-0.6, 1.42, 0, 0, () => anvil(mesh, 0.62))
        deskLamp(mesh, [width / 2 - 0.3, 1.42, 0])
    },
    /** The rack for changes that wait for a look: a slope of slots over a chest. */
    coderack(mesh, {width, depth}) {
        chest(mesh, [0, 0, 0], [width, 0.78, depth], {rows: 2, columns: 3, paint: BLUE})
        mesh.at(0, 0.78, -depth / 2 + 0.2, 0, () => {
            shelves(mesh, [0, 0, 0], [width - 0.06, 0.5, 0.36], [0], {paint: BLUE, back: ["doorBlue", 2.6]})
            for (let at = 0; at < 7; at++) mesh.group(() => mesh.translate(-width / 2 + 0.24 + at * 0.27, 0.15 + (at % 3 === 1 ? 0.15 : 0), -0.14).rotateX(Math.PI / 2).cylinder(0, 0, 0, 0.085, 0.3, 8, [at % 3 ? "paper" : "straw", 5], {topPaint: ["oakDark", 4 + (at % 2)]})) // prettier-ignore
        })
        return {books: {at: [-0.1, 1.35, -depth / 2 + 0.2], wide: 1.7}, slips: [width / 2 - 0.3, 0.785, 0.32]}
    },
    /** The board of the work: a wide bench with a slope for the slips and room for what is late beside it. */
    workboard(mesh, {width, depth}) {
        bench(mesh, width, 0.8, depth, {legs: BLUE, boards: 4})
        mesh.box(0, 0.8, -depth / 2 + 0.16, width - 0.06, 0.62, 0.08, ["oakDark", 4], low)
        mesh.box(0, 1.4, -depth / 2 + 0.2, width, 0.07, 0.34, ["oak", 5.6])
        for (const x of [-1, 1]) mesh.box(x * (width / 2 - 0.05), 0.8, -depth / 2 + 0.2, 0.08, 0.62, 0.3, BLUE, low)
        return {books: {at: [-0.4, 1.47, -depth / 2 + 0.2], wide: 1.6}, slips: [-0.72, 0.81, 0.36]}
    },
    /** A great table on trestles with the plan of what is being made. */
    plans(mesh, {width, depth}) {
        bench(mesh, width, 0.84, depth, {isTrestle: true, legs: BLUE, boards: 5})
        mesh.at(0.05, 0.845, 0.14, 0.02, () => {
            mesh.box(0, 0, 0, width - 0.7, 0.012, depth - 0.62, ["doorBlue", 5], low)
            const line = (x, z, w, d) => mesh.box(x, 0.012, z, w, 0.005, d, ["paper", 6], low)
            for (const z of [-0.36, 0.36]) line(0, z, width - 0.95, 0.018)
            for (const x of [-1.2, -0.4, 0.4, 1.2]) line(x, 0, 0.018, 0.72)
            mesh.group(() =>
                mesh
                    .translate(-0.8, 0.016, 0)
                    .rotateX(-Math.PI / 2)
                    .ring(0.14, 0.158, 0.004, 14, ["paper", 6])
            )
            line(0.8, 0.05, 0.5, 0.018)
        })
        // weights at its corners, and a pair of compasses
        for (const [x, z] of [[-1.4, 0.55], [1.44, 0.52]]) mesh.cylinder(x, 0.86, z, 0.08, 0.08, 8, ["iron", 5], {topRadius: 0.06}) // prettier-ignore
        mesh.beam([0.1, 0.87, 0.5], [0.3, 1.1, 0.42], 0.03, 0.03, ["brass", 5.6]).beam([0.46, 0.87, 0.52], [0.3, 1.1, 0.42], 0.03, 0.03, ["brass", 5.6]) // prettier-ignore
        deskLamp(mesh, [width / 2 - 0.3, 0.85, -0.5], {shade: ["ochre", 5]})
        return {books: {at: [-width / 2 + 0.75, 0.84, -depth / 2 + 0.24], wide: 0.95}, slips: [0.35, 0.845, -0.5]}
    },
    /** Shelves with a chart that is drawn by hand. */
    reports(mesh, {width, depth}) {
        shelves(mesh, [0, 0, -0.05], [width, 1.5, depth - 0.3], [0.08, 0.6, 1.08], {paint: BLUE, back: ["doorBlue", 2.6]})
        for (let row = 0; row < 3; row++)
            for (let at = 0; at < 9; at++)
                if ((at * 2 + row) % 7 !== 3) mesh.box(-width / 2 + 0.28 + at * 0.3, 0.14 + row * 0.5, -0.05, 0.22, 0.34, 0.4, [["straw", "paper", "ironstone"][(at + row) % 3], 4.6]) // prettier-ignore
        mesh.at(
            width / 2 - 0.7,
            1.57,
            -0.12,
            0,
            () =>
            board(mesh, 0, 0, 1.0, 0.72, () => {
                for (let bar = 0; bar < 5; bar++) mesh.panel(-0.36 + bar * 0.16, -0.26 + bar * 0.16, 0.1, 0.1 + [0.18, 0.3, 0.24, 0.4, 0.5][bar], 0.03, [bar === 4 ? "clothRed" : "riverGreen", 5]) // prettier-ignore
                mesh.panel(-0.42, 0.42, 0.085, 0.1, 0.032, ["ink", 4])
            }, ["paper", 5.6]) // prettier-ignore
        )
        return {books: {at: [-0.55, 1.57, -0.05], wide: 1.5}, slips: null}
    },
    /** The desk of hours, with a great dial on the wall side. */
    timedesk(mesh, {width, depth}) {
        for (const side of [-1, 1])
            chest(mesh, [side * (width / 2 - 0.34), 0, 0], [0.68, 0.76, depth - 0.12], {rows: 3, columns: 1, paint: BLUE})
        mesh.box(0, 0.76, 0, width, 0.09, depth, ["oak", 5.4], {chamfer: 0.02})
        mesh.box(0, 0.85, -depth / 2 + 0.16, width - 0.1, 0.42, 0.26, BLUE, {skip: "bottom"})
        mesh.box(0, 1.27, -depth / 2 + 0.16, width, 0.06, 0.34, ["oak", 5.8])
        for (let at = 0; at < 7; at++) mesh.box(-width / 2 + 0.3 + (at * (width - 0.6)) / 6, 0.93, -depth / 2 + 0.3, 0.26, 0.26, 0.03, ["paper", at > 4 ? 3.6 : 5.6], {skip: "back"}) // prettier-ignore
        return {books: {at: [-0.35, 1.33, -depth / 2 + 0.16], wide: 1.3}, slips: [width / 2 - 0.4, 1.33, -depth / 2 + 0.17]}
    },
    /** The table in the middle: today's work, laid out. */
    worktable(mesh, {width, depth, kit}) {
        piece(mesh, kit, "table-long", [0, 0, 0], 0, [width / 3.09, 1.08, depth / 1.6])
        mesh.at(0, 0.835, 0.04, 0, () => mesh.box(0, 0, 0, width - 0.7, 0.01, depth - 0.45, ["riverGreen", 4], low))
        mesh.at(0.35, 0.845, 0.14, 0.12, () => mesh.box(0, 0, 0, 0.6, 0.012, 0.42, ["paper", 6], low))
        mesh.at(0.3, 0.857, 0.16, -0.05, () => sheetFlat(mesh, 0.38, 0.32))
        // a hinge that is being fitted, and the hammer beside it
        mesh.at(-0.05, 0.845, 0.2, 0.5, () => {
            mesh.box(0, 0, 0, 0.34, 0.05, 0.14, ["iron", 6], low)
            mesh.beam([-0.05, 0.05, 0.22], [0.42, 0.05, 0.3], 0.045, 0.045, ["straw", 5])
            mesh.box(-0.07, 0.0, 0.2, 0.11, 0.12, 0.24, ["iron", 5])
        })
        deskLamp(mesh, [width / 2 - 0.3, 0.84, -0.3], {shade: ["ochre", 5]})
        return {books: {at: [-width / 2 + 0.55, 0.84, -0.22], wide: 0.6}, slips: null}
    },
    /** The hearth: a hood over live coals, bellows at its side, the anvil before it. */
    forge(mesh, {width, depth}) {
        const [wide, back] = [2.4, -depth / 2]
        mesh.at(-width / 2 + wide / 2, 0, 0, 0, () => {
            const deep = 1.25,
                z = back + deep / 2
            mesh.box(0, 0, z, wide, 0.78, deep, ["ironstone", 3], low)
            for (let row = 0; row < 3; row++)
                for (let at = 0; at < 4; at++) mesh.box(-wide / 2 + (at + 0.5) * (wide / 4), 0.03 + row * 0.25, z + deep / 2, wide / 4 - 0.05, 0.21, 0.05, ["ironstone", 4.4 + ((at * 3 + row) % 4) * 0.4], {skip: "back"}) // prettier-ignore
            mesh.box(0, 0.78, z, wide + 0.1, 0.1, deep + 0.1, ["stone", 4])
            // the bed of coals: some of them glow in the evening as by day
            mesh.box(0, 0.88, z, 1.7, 0.06, 0.86, ["charcoal", 3], low)
            for (let at = 0; at < 24; at++) {
                const [x, dz] = [-0.7 + (at % 7) * 0.23 + (at % 2) * 0.05, -0.28 + Math.floor(at / 7) * 0.2],
                    coal = [["glass", 0], ["clothRed", 6], ["charcoal", 4], ["ochre", 6], ["clothRed", 5], ["charcoal", 5]][(at * 5 + (at >> 2)) % 6] // prettier-ignore
                mesh.at(x, 0.93, z + dz, at, () => mesh.box(0, 0, 0, 0.17, 0.1, 0.15, coal, {skip: "bottom", taper: 0.03}))
            }
            const flame = (x, dz, size, paint) => mesh.at(x, 0.98, z + dz, 0, () => mesh.lathe([[0.03, 0], [0.12, 0.1], [0.07, 0.27], [0.004, 0.46]].map(([r, y]) => [r * size, y * size]), 6, paint)) // prettier-ignore
            for (const [x, dz, size] of [
                [-0.34, 0, 0.9],
                [0.02, -0.08, 1.25],
                [0.36, 0.04, 0.95],
                [-0.14, 0.14, 0.6],
                [0.2, 0.16, 0.65]
            ]) {
                // prettier-ignore
                flame(x, dz, size, ["ochre", 5.6])
                flame(x, dz + 0.075, size * 0.6, ["glass", 1])
            }
            // the hood on its posts, up to where the wall ends
            for (const x of [-1, 1]) mesh.box(x * (wide / 2 - 0.1), 0.88, back + deep - 0.14, 0.12, 0.72, 0.12, IRON, low)
            mesh.group(() => {
                const ring = (y, w, d) => [[w / 2, y, back + d], [w / 2, y, back + 0.02], [-w / 2, y, back + 0.02], [-w / 2, y, back + d]] // prettier-ignore
                mesh.loft([ring(1.6, wide, deep), ring(1.74, wide, deep), ring(2.2, 1.1, 0.7), ring(2.85, 0.95, 0.62)], ["ironstone", 4], {paints: [["iron", 4], ["ironstone", 4.4], ["ironstone", 5]], topPaint: ["charcoal", 2], bottom: true}) // prettier-ignore
            })
        })
        // the bellows
        mesh.at(width / 2 - 0.62, 0.4, back + 0.66, 0, () => {
            for (const [y, shade] of [[0, 4], [0.42, 5]]) mesh.group(() => mesh.translate(0, y, 0).rotateX(-Math.PI / 2).extrude([[-0.62, 0], [-0.2, -0.36], [0.4, -0.42], [0.6, -0.2], [0.6, 0.2], [0.4, 0.42], [-0.2, 0.36]], 0.07, ["oak", shade + 0.6], {side: ["oakDark", 4]})) // prettier-ignore
            for (let fold = 0; fold < 3; fold++) mesh.box(0.12, 0.08 + fold * 0.115, 0, 0.94 - (fold % 2) * 0.12, 0.1, 0.74 - (fold % 2) * 0.1, ["bark", 3 + (fold % 2)]) // prettier-ignore
            mesh.beam([-0.6, 0.12, 0], [-0.95, 0.4, 0], 0.09, 0.09, IRON)
            mesh.beam([0.55, 0.46, 0], [0.95, 0.6, 0], 0.07, 0.07, ["straw", 5])
            for (const [x, z] of [[-0.4, 0], [0.45, -0.3], [0.45, 0.3]]) mesh.box(x, -0.4, z, 0.09, 0.4, 0.09, ["oakDark", 4], low) // prettier-ignore
        })
    },
    /** The anvil of the yard on its stump, with a hammer that rests on it. */
    anvil(mesh) {
        mesh.cylinder(0, 0, 0, 0.42, 0.48, 10, ["bark", 4], {topRadius: 0.38, topPaint: ["oak", 5.4]})
        mesh.cylinder(0, 0.3, 0, 0.41, 0.07, 10, IRON, {top: false})
        mesh.at(0, 0.48, 0, 0, () => anvil(mesh, 1))
        mesh.at(0.02, 0.96, 0.02, 0.7, () => {
            mesh.box(0, 0, 0, 0.3, 0.16, 0.16, ["iron", 6], low)
            mesh.beam([0, 0.09, 0.05], [0.04, 0.07, 0.72], 0.055, 0.055, ["straw", 5])
        })
    },
    trough(mesh, {width, depth}) {
        mesh.box(0, 0, 0, width, 0.5, depth, ["stone", 4], low)
        mesh.box(0, 0.5, 0, width + 0.06, 0.08, depth + 0.06, ["stone", 5.4], low)
        mesh.box(0, 0.585, 0, width - 0.2, 0.006, depth - 0.2, ["water", 4.4], low)
        mesh.beam([-0.1, 0.5, 0.1], [0.3, 1.15, -0.16], 0.045, 0.045, ["iron", 6])
    }
}
function anvil(mesh, size) {
    mesh.group(() => {
        mesh.scale(size)
        mesh.box(0, 0, 0, 0.58, 0.1, 0.38, ["iron", 3], {taper: 0.03})
        mesh.box(0, 0.1, 0, 0.32, 0.16, 0.24, ["iron", 3], low)
        mesh.box(0, 0.26, 0, 0.78, 0.22, 0.34, ["iron", 5], {faces: {top: ["iron", 6.8]}})
        mesh.beam([0.37, 0.38, 0], [0.8, 0.42, 0], 0.3, 0.18, ["iron", 5.4], {taper: [0.13, 0.06], skip: "bottom"})
        mesh.beam([-0.37, 0.4, 0], [-0.56, 0.4, 0], 0.3, 0.14, ["iron", 5], low)
    })
}
const sheetFlat = (mesh, wide, deep) => {
    for (let row = 0; row < 4; row++) mesh.box(-0.03, 0, -deep / 2 + 0.05 + row * 0.07, wide * (row % 2 ? 0.6 : 0.85), 0.004, 0.018, ["ink", 5], low) // prettier-ignore
}
