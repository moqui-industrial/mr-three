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
// The piles of the trades that handle no goods, by the names a layout gives them, as looks-stack.mjs has those of the others: calling cards,
// sealed tubes, tied bundles, forms, keys, jigs, jars, mugs and the dies of a seal. Each has three steps.
import {leaning, sheet} from "./marks.mjs"
import {pile, sheaf, traced, weight} from "./looks-stack.mjs"

const low = {skip: "bottom"}

/** A roll of paper with a seal, lying along x. */
function tube(mesh, long, radius) {
    mesh.group(() => {
        mesh.translate(-long / 2, radius, 0).rotateZ(-Math.PI / 2)
        mesh.cylinder(0, 0, 0, radius, long, 10, ["paper", 5.4], {bottom: true, topPaint: ["paper", 3.4]})
        for (const at of [0.04, long - 0.1]) mesh.cylinder(0, at, 0, radius + 0.012, 0.06, 10, ["oakDark", 5], {bottom: true})
        mesh.cylinder(0, long * 0.42, 0, radius + 0.014, 0.05, 10, ["riverGreen", 4.4])
    })
    mesh.box(0.0, radius * 2 - 0.02, 0, 0.13, 0.035, 0.12, ["clothRed", 5], {chamfer: 0.02})
}
export const deskPiles = {
    // calling cards that stand on the ledge of a box, one behind the other
    cards: {
        size: [0.9, 0.5, 0.56],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 0.9, 0.09, 0.56, ["oakDark", 5], {skip: "bottom", faces: {top: ["oakDark", 3.4]}})
            mesh.box(0, 0.07, 0.25, 0.9, 0.09, 0.05, ["oak", 6])
            const all = [[-0.2, 0.17], [0.22, 0.13], [0, 0.05], [-0.26, -0.03], [0.25, -0.06], [0, -0.14], [-0.17, -0.2], [0.2, -0.21]] // prettier-ignore
            for (const [at, [x, z]] of all.slice(0, [0, 2, 5, 8][level]).entries())
                leaning(
                    mesh,
                    [x, 0.08, z],
                    () => sheet(mesh, 0.4, 0.27 + (at > 2 ? 0.07 : 0) + (at > 5 ? 0.06 : 0), {shade: 6.4 - (at % 3) * 0.5, lines: [0.6, 0.9]}), // prettier-ignore
                    0.3
                )
        }
    },
    // offers rolled and sealed, in a cradle
    tubes: {
        size: [1.05, 0.5, 0.6],
        draw(mesh, {level}) {
            for (const way of [-1, 1]) {
                mesh.box(way * 0.34, 0, 0, 0.07, 0.07, 0.6, ["oakDark", 5], low)
                for (const end of [-1, 1]) mesh.box(way * 0.34, 0.05, end * 0.27, 0.07, 0.15, 0.06, ["oakDark", 5.6], low)
            }
            const places = [
                {at: [0, 0.07, 0.13], turn: 0.04},
                {at: [0.03, 0.07, -0.13], turn: -0.05},
                {at: [-0.02, 0.27, 0], turn: 0.08}
            ]
            pile(mesh, places, level, () => tube(mesh, 0.92, 0.12))
        }
    },
    // papers tied together that do not go on: a cord crosswise, and the knot on top
    bundles: {
        size: [0.95, 0.5, 0.62],
        draw(mesh, {level, random}) {
            traced(mesh, 0.95, 0.62)
            const places = [
                {at: [-0.19, 0.04, 0.03], turn: 0.12},
                {at: [0.24, 0.04, -0.02], turn: -0.2},
                {at: [0.02, 0.22, 0], turn: 0.34}
            ]
            pile(mesh, places, level, () => {
                sheaf(mesh, 0.4, 0.5, 0.15, random, {lines: false})
                mesh.box(0, 0, 0, 0.43, 0.165, 0.05, ["clothRed", 4.4], low)
                mesh.box(0, 0, 0, 0.05, 0.168, 0.53, ["clothRed", 4.4], low)
                for (const turn of [0.7, -0.7]) mesh.at(0, 0.165, 0, turn, () => mesh.box(0, 0, 0, 0.2, 0.03, 0.05, ["clothRed", 5.6], low)) // prettier-ignore
            })
        }
    },
    // forms on a clip board, each lower than the one before it
    forms: {
        size: [0.9, 0.62, 0.4],
        sealAt: [0, 0.14, 0.14],
        draw(mesh, {level}) {
            leaning(mesh, [0, 0, 0], () => {
                mesh.box(0, 0, -0.03, 0.86, 0.64, 0.05, ["oakDark", 5], {faces: {top: ["oakDark", 6.6]}})
                for (let at = level - 1; at >= 0; at--)
                    mesh.at(-0.1 + at * 0.1, 0.03 + (at % 2) * 0.03, 0.012 + (level - at) * 0.022, 0, () =>
                        sheet(mesh.rotateZ((at - 1) * -0.05), 0.46, 0.52, {
                            shade: 6.4 - at * 0.6,
                            lines: [0.5, 0.95, 0.95, 0.8, 0.95]
                        })
                    )
                mesh.box(0, 0.55, 0.05, 0.3, 0.09, 0.07, ["brass", 5.4], {faces: {top: ["brass", 7]}})
            })
        }
    },
    // keys with their tags, on a ring that lies there
    keys: {
        size: [0.8, 0.3, 0.6],
        draw(mesh, {level}) {
            traced(mesh, 0.8, 0.6)
            const places = [
                {at: [-0.2, 0.05, 0.05], turn: 0.5},
                {at: [0.14, 0.05, 0.1], turn: -0.35},
                {at: [0.05, 0.08, -0.12], turn: 1.2}
            ]
            pile(mesh, places, level, index => {
                mesh.group(() => mesh.rotateX(-Math.PI / 2).ring(0.055, 0.1, 0.04, 9, ["brass", 5.6], {skip: "back"}))
                mesh.box(0.23, 0, 0, 0.28, 0.045, 0.05, ["brass", 5.6], low)
                for (const x of [0.28, 0.35]) mesh.box(x, 0, 0.06, 0.04, 0.045, 0.09, ["brass", 4.6], low)
                mesh.box(-0.2, 0, 0.02, 0.18, 0.03, 0.13, ["paper", 6 - index * 0.4], low)
            })
        }
    },
    // a jig with what is made in it, for a bench
    jigs: {
        size: [1.2, 0.5, 0.6],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 1.2, 0.04, 0.6, ["oakDark", 4], low)
            pile(mesh, [{at: [-0.38, 0.04, 0]}, {at: [0.38, 0.04, 0]}, {at: [0, 0.04, 0]}], level, index => {
                mesh.box(0, 0, 0, 0.34, 0.08, 0.5, ["iron", 4.4], {skip: "bottom", faces: {top: ["iron", 6]}})
                for (const way of [-1, 1]) mesh.box(way * 0.14, 0.08, 0, 0.05, 0.22, 0.42, ["iron", 5.2], low)
                mesh.cylinder(0, 0.08, 0, 0.1, 0.28 + (index % 2) * 0.06, 8, ["straw", 5], {topPaint: ["straw", 6.6]})
                mesh.beam([-0.2, 0.24, 0.16], [0.2, 0.24, 0.16], 0.04, 0.04, ["brass", 6])
            })
        }
    },
    // jars with a label, for a shelf
    jars: {
        size: [0.95, 0.44, 0.5],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 0.95, 0.04, 0.5, ["oak", 5], low)
            pile(mesh, [{at: [-0.3, 0.04, 0]}, {at: [0.3, 0.04, 0]}, {at: [0, 0.04, 0.02]}], level, index => {
                const high = 0.28 + (index % 2) * 0.06
                mesh.cylinder(0, 0, 0, 0.13, high, 11, [["riverGreen", "ochre", "doorBlue"][index], 5], {topRadius: 0.12})
                mesh.cylinder(0, high, 0, 0.1, 0.05, 10, ["straw", 5], {topPaint: ["straw", 6.6]})
                mesh.box(0, high * 0.3, 0.125, 0.15, high * 0.4, 0.02, ["paper", 6.4])
            })
        }
    },
    // sheets under a weight: what is ready to be taken
    weighed: {
        size: [0.66, 0.4, 0.62],
        draw(mesh, {level, random}) {
            traced(mesh, 0.66, 0.62)
            if (!level) return
            sheaf(mesh.translate(0, 0.04, 0), 0.44, 0.52, level * 0.08, random)
            weight(mesh, 0.09, Math.max(1, Math.round((level * 0.08) / 0.05)) * 0.05, -0.08, 0.1)
        }
    },
    // mugs on a tray, one for each who comes: of a few, of a table and of a house
    mugs: {
        size: [1.1, 0.34, 0.6],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 1.1, 0.035, 0.6, ["oak", 5], {skip: "bottom", faces: {top: ["oak", 6]}})
            for (const side of [-1, 1]) mesh.box(side * 0.53, 0.035, 0, 0.04, 0.05, 0.6, ["oakDark", 5], low)
            const all = [[-0.13, 0.12], [0.16, 0.14], [-0.38, 0.1], [0.4, 0.08], [0.02, -0.1], [-0.26, -0.14], [0.28, -0.14], [-0.44, -0.18], [0.46, -0.2]] // prettier-ignore
            for (const [at, [x, z]] of all.slice(0, [0, 2, 5, 9][level]).entries()) {
                const role = ["clothRed", "doorBlue", "ochre", "riverGreen"][at % 4]
                mesh.cylinder(x, 0.035, z, 0.085, 0.2 + (at % 3) * 0.02, 10, [role, 5], {topRadius: 0.09, topPaint: ["oakDark", 2.6]}) // prettier-ignore
                mesh.group(() => mesh.translate(x + 0.095, 0.14, z - 0.012).ring(0.035, 0.065, 0.024, 8, [role, 5.8]))
            }
        }
    },
    // the dies of a seal in their bed: one that failed stands out of it, and is cracked
    dies: {
        size: [1.1, 0.36, 0.6],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 1.1, 0.1, 0.6, ["oakDark", 4.6], {skip: "bottom", faces: {top: ["clothRed", 3]}})
            for (let at = 0; at < 6; at++) {
                const [x, z] = [(at % 3) * 0.34 - 0.34, at < 3 ? 0.13 : -0.13],
                    isOut = [4, 0, 5, 2, 3, 1].indexOf(at) < [0, 1, 3, 6][level]
                if (!isOut) {
                    mesh.cylinder(x, 0.1, z, 0.1, 0.05, 10, ["iron", 5], {topPaint: ["brass", 5.6]})
                    mesh.box(x, 0.15, z, at % 2 ? 0.11 : 0.03, 0.01, at % 3 ? 0.11 : 0.03, ["oakDark", 3], low)
                    continue
                }
                mesh.cylinder(x, 0.1, z, 0.1, 0.17, 10, ["iron", 4], {topPaint: ["brass", 6.4]})
                // the crack goes over its face and down its side
                for (const [a, b] of [[[-0.07, 0.274, -0.05], [0.01, 0.274, 0.02]], [[0.01, 0.274, 0.02], [0.02, 0.274, 0.09]], [[0.02, 0.27, 0.098], [-0.01, 0.13, 0.1]]]) mesh.beam([x + a[0], a[1], z + a[2]], [x + b[0], b[1], z + b[2]], 0.03, 0.012, ["ink", 1]) // prettier-ignore
            }
        }
    }
}
