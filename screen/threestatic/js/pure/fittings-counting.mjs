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
// The furniture of the counting house (plan/design-world-interiors.md, 06): the cashier's slope before the glass, and behind it the desks in the
// order money passes them, the ledger table, the shelf of stores, the partners' desk and the board of the period close. Each draws in the frame of
// its place (fitting.mjs) and says where its books and slips are.
import {bench, chest, cupboard, deskLamp, leaning, low, piece, shelves, slope} from "./fitting.mjs"
import {plate, sheet} from "./marks.mjs"

const DARK = ["oakDark", 4.6]
const LEATHER = ["riverGreen", 3.4]

/** A pen in its ink. */
const inkwell = (mesh, [x, y, z]) => {
    mesh.cylinder(x, y, z, 0.075, 0.08, 8, ["ink", 3], {topRadius: 0.06, topPaint: ["ink", 1.6]})
    mesh.beam([x, y + 0.05, z], [x + 0.11, y + 0.34, z - 0.05], 0.03, 0.012, ["paper", 6])
}
/** A clerk's desk: drawers at both ends, a leather top with a rail behind it, and a lamp. */
function clerksDesk(mesh, wide, deep, {lamp = 1} = {}) {
    for (const side of [-1, 1]) chest(mesh, [side * (wide / 2 - 0.3), 0, 0], [0.6, 0.74, deep - 0.1], {rows: 3, columns: 1, paint: DARK, front: ["oak", 5]}) // prettier-ignore
    mesh.box(0, 0.3, -deep / 2 + 0.1, wide - 0.9, 0.42, 0.05, DARK)
    mesh.box(0, 0.74, 0, wide, 0.09, deep, ["oakDark", 5.6], {chamfer: 0.02})
    mesh.box(0, 0.83, 0.03, wide - 0.16, 0.008, deep - 0.2, LEATHER, low)
    mesh.box(0, 0.83, -deep / 2 + 0.05, wide - 0.06, 0.09, 0.05, ["brass", 5])
    if (lamp) deskLamp(mesh, [lamp * (wide / 2 - 0.17), 0.83, -deep / 2 + 0.24])
}

export const COUNTING = {
    /** The long counter for visitors: a slope to write at in its middle, a small brass bell and the desk's own end for Counterfoil. */
    cashier(mesh, {width, depth}) {
        mesh.box(0, 0, -0.04, width - 0.1, 0.94, depth - 0.2, ["riverGreen", 3.6], low)
        const panels = 5
        for (let at = 0; at < panels; at++) {
            const x = -width / 2 + 0.05 + ((at + 0.5) * (width - 0.1)) / panels
            mesh.box(x, 0.12, depth / 2 - 0.13, (width - 0.1) / panels - 0.1, 0.7, 0.05, ["riverGreen", 4.8], {skip: "back"})
            mesh.box(x, 0.2, depth / 2 - 0.105, (width - 0.1) / panels - 0.26, 0.54, 0.04, ["riverGreen", 3], {skip: "back"})
        }
        mesh.box(0, 0, 0, width, 0.1, depth - 0.04, ["oakDark", 3], low)
        mesh.box(0, 0.94, 0, width, 0.1, depth, ["oakDark", 5.6], {chamfer: 0.025})
        // a rail of brass along the front, as at any bank
        for (const x of [-width / 2 + 0.2, 0, width / 2 - 0.2])
            mesh.box(x, 0.2, depth / 2 + 0.03, 0.05, 0.05, 0.16, ["brass", 4.6])
        mesh.beam([-width / 2 + 0.1, 0.22, depth / 2 + 0.12], [width / 2 - 0.1, 0.22, depth / 2 + 0.12], 0.055, 0.055, [
            "brass",
            5.6
        ])
        // the hinged slope with the green ribboned book of invoices
        slope(mesh, [-0.35, 1.04, 0.02], 1.35, 0.78, {rise: 0.26, paint: ["oak", 5]})
        leaning(
            mesh,
            [-0.35, 1.1, 0.33],
            () => {
                mesh.box(0, 0, 0.02, 0.92, 0.6, 0.04, ["riverGreen", 4])
                for (const side of [-1, 1])
                    mesh.at(side * 0.22, 0.03, 0.045, 0, () => sheet(mesh, 0.42, 0.54, {thick: 0.05, shade: side < 0 ? 5.6 : 6.2, lines: [0.9, 0.7, 0.8, 0.5, 0.85]})) // prettier-ignore
                mesh.box(0.02, -0.16, 0.09, 0.075, 0.76, 0.012, ["riverGreen", 5.6])
            },
            Math.PI / 2 - 0.32
        )
        // the bell, and a dish for calling cards
        mesh.cylinder(0.72, 1.04, 0.2, 0.13, 0.03, 10, ["oakDark", 4])
        mesh.group(() => mesh.translate(0.72, 1.07, 0.2).lathe([[0.12, 0], [0.11, 0.06], [0.06, 0.11], [0.02, 0.12]], 11, ["brass", 5.6], {topPaint: ["brass", 7]})) // prettier-ignore
        mesh.cylinder(0.72, 1.18, 0.2, 0.025, 0.04, 6, ["brass", 7])
        inkwell(mesh, [-1.25, 1.04, -0.08])
        mesh.at(-1.6, 1.04, 0.05, 0.2, () =>
            mesh.box(0, 0, 0, 0.34, 0.06, 0.26, ["paper", 5], {skip: "bottom", faces: {top: ["paper", 6.4]}})
        )
        deskLamp(mesh, [-width / 2 + 0.2, 1.04, -0.28])
        return {books: null, slips: null}
    },
    /** A high double desk for the great ledger of what is owed to the house. */
    receivables(mesh, {width, depth}) {
        for (const x of [-1, 1]) {
            for (const z of [-1, 1]) mesh.box(x * (width / 2 - 0.12), 0, z * (depth / 2 - 0.14), 0.12, 0.96, 0.12, DARK, low)
            mesh.box(x * (width / 2 - 0.12), 0.18, 0, 0.08, 0.08, depth - 0.3, ["oakDark", 5.6])
        }
        mesh.box(0, 0.2, 0, width - 0.3, 0.06, 0.12, ["brass", 5])
        chest(mesh, [0, 0.42, 0], [width - 0.02, 0.6, depth - 0.12], {rows: 1, columns: 3, paint: DARK, front: ["oak", 5]})
        mesh.box(0, 1.02, -depth / 2 + 0.26, width - 0.1, 0.1, 0.4, ["oakDark", 5.6])
        deskLamp(mesh, [width / 2 - 0.2, 1.12, -depth / 2 + 0.2])
        return {books: {at: [-width / 2 + 0.6, 1.12, -depth / 2 + 0.26], wide: 0.95}, slips: [width / 2 - 0.36, 1.02, 0.34]}
    },
    payables(mesh, {width, depth}) {
        clerksDesk(mesh, width, depth)
        // a spike for what has been paid
        mesh.cylinder(-width / 2 + 0.2, 0.83, 0.36, 0.085, 0.03, 9, ["brass", 5])
        mesh.beam([-width / 2 + 0.2, 0.86, 0.36], [-width / 2 + 0.2, 1.12, 0.36], 0.02, 0.02, ["iron", 6])
        for (const [at, y] of [0.88, 0.93, 0.98].entries()) mesh.at(-width / 2 + 0.2, y, 0.36, at * 0.5, () => mesh.box(0, 0, 0, 0.2, 0.012, 0.15, ["paper", 5 + (at % 2)])) // prettier-ignore
        return {books: {at: [-0.18, 0.84, -depth / 2 + 0.26], wide: 1.0}, slips: [width / 2 - 0.3, 0.84, 0.4]}
    },
    /** The banking desk, with the strongbox beside it. */
    banking(mesh, {width, depth}) {
        mesh.at(-0.38, 0, 0, 0, () => clerksDesk(mesh, width - 0.78, depth, {lamp: 0}))
        mesh.at(width / 2 - 0.36, 0, -0.04, 0, () => {
            mesh.box(0, 0, 0, 0.7, 1.0, depth - 0.12, ["iron", 3.6], {skip: "bottom", chamfer: 0.03})
            mesh.box(0, 0.1, (depth - 0.12) / 2, 0.58, 0.8, 0.06, ["iron", 5], {skip: "back"})
            mesh.group(() => {
                mesh.translate(0.02, 0.52, (depth - 0.12) / 2 + 0.06)
                plate(mesh, 0.17, 0.05, ["brass", 5], {side: ["brass", 3]})
                for (let at = 0; at < 3; at++) mesh.group(() => mesh.translate(0, 0, 0.05).rotateZ((at * Math.PI) / 3).box(0, -0.2, 0.02, 0.04, 0.4, 0.03, ["brass", 6.4])) // prettier-ignore
            })
            for (const y of [0.24, 0.76]) mesh.box(-0.31, y, (depth - 0.12) / 2 + 0.01, 0.08, 0.14, 0.08, ["brass", 5])
        })
        inkwell(mesh, [-width / 2 + 0.14, 0.83, 0.1])
        return {books: {at: [-0.38, 0.84, -depth / 2 + 0.26], wide: 1.0}, slips: [width / 2 - 0.36, 1.0, 0.1]}
    },
    /** The long table where the accounts of all desks come together. */
    ledger(mesh, {width, depth, kit}) {
        piece(mesh, kit, "table-long", [0, 0, 0], 0, [width / 3.09, 1.06, depth / 1.6])
        mesh.box(0, 0.815, 0.0, width - 0.7, 0.01, depth - 0.45, ["clothRed", 3], low)
        deskLamp(mesh, [0, 0.82, -0.4], {shade: ["brass", 5]})
        deskLamp(mesh, [width / 2 - 0.4, 0.82, -0.4])
        // an abacus stands ready
        mesh.at(width / 2 - 0.62, 0.82, 0.28, -0.12, () =>
            leaning(mesh, [0, 0, 0], () => {
                for (const x of [-0.28, 0.28]) mesh.box(x, 0, 0, 0.05, 0.42, 0.07, ["oakDark", 5])
                for (const y of [0, 0.38]) mesh.box(0, y, 0, 0.6, 0.05, 0.07, ["oakDark", 5.6])
                for (let row = 0; row < 4; row++)
                    for (let bead = 0; bead < 6; bead++)
                        mesh.box(-0.22 + bead * 0.055 + (bead > row + 1 ? 0.13 : 0), 0.075 + row * 0.08, 0, 0.045, 0.06, 0.06, [["clothRed", "ochre", "riverGreen", "clothBlue"][row], 5]) // prettier-ignore
            })
        )
        return {books: {at: [-width / 2 + 0.85, 0.82, -0.42], wide: 1.1}, slips: [0.02, 0.83, 0.34]}
    },
    /** Shelves with a model of a mill and a chest of stock: what the house owns. */
    stores(mesh, {width, depth, kit}) {
        const top = 1.45
        shelves(mesh, [0, 0, -0.05], [width, top - 0.07, depth - 0.2], [0.08, 0.78], {paint: DARK, back: ["riverGreen", 3]})
        piece(mesh, kit, "trunk", [-width / 2 + 0.6, 0.14, -0.05], 0, [0.72, 0.6, 0.6])
        piece(mesh, kit, "crate", [0.2, 0.14, -0.05], 0, [0.62, 0.9, 0.62])
        piece(mesh, kit, "barrel", [0.95, 0.14, -0.05], 0.3, 0.58)
        for (const [x, count] of [[-0.86, 3], [-0.1, 2], [0.66, 3]]) // prettier-ignore
            for (let at = 0; at < count; at++) mesh.box(x + at * 0.21, 0.84, -0.05, 0.18, 0.3 + (at % 2) * 0.08, 0.44, [["oak", "straw", "ironstone"][at % 3], 5]) // prettier-ignore
        // the mill, in small
        mesh.at(-0.8, top, -0.04, 0.2, () => {
            mesh.box(0, 0, 0, 0.7, 0.03, 0.5, ["leaf", 4])
            mesh.box(-0.05, 0.03, 0, 0.4, 0.22, 0.3, ["limewash", 5])
            mesh.gable(-0.05, 0.25, 0, 0.46, 0.18, 0.38, ["roofSlate", 5], {ends: ["limewash", 5]})
            mesh.at(0.24, 0.17, 0, Math.PI / 2, () => mesh.ring(0.09, 0.14, 0.06, 10, ["oak", 4]))
        })
        return {books: {at: [0.35, top, -0.1], wide: 1.3}, slips: [1.15, top, 0.05]}
    },
    /** The partners' desk in the middle of the room, with the great brass coin of the house. */
    home(mesh, {width, depth}) {
        clerksDesk(mesh, width, depth)
        mesh.at(-width / 2 + 0.38, 0.83, -0.12, 0, () => {
            mesh.box(0, 0, 0, 0.42, 0.07, 0.24, ["oakDark", 5], {chamfer: 0.015})
            leaning(mesh, [0, 0.06, 0], () => {
                mesh.translate(0, 0.27, 0)
                plate(mesh, 0.28, 0.07, ["brass", 4.6], {sides: 18, side: ["brass", 3]})
                mesh.translate(0, 0, 0.07)
                mesh.ring(0.21, 0.26, 0.02, 18, ["brass", 6.4], {skip: "back"})
                mesh.group(() => mesh.rotateZ(Math.PI / 4).box(0, -0.09, 0.01, 0.18, 0.18, 0.03, ["brass", 6.4], {skip: "back"}))
            })
        })
        inkwell(mesh, [0.36, 0.83, -0.24])
        mesh.at(0.02, 0.84, 0.2, -0.04, () => {
            mesh.box(0, 0, 0, 0.82, 0.012, 0.52, ["doorBlue", 4], low)
            mesh.at(-0.08, 0.012, 0, 0.08, () => mesh.box(0, 0, 0, 0.34, 0.012, 0.42, ["paper", 6.2], low))
        })
        return {books: {at: [0.0, 0.84, -depth / 2 + 0.26], wide: 0.5}, slips: null}
    },
    /** The board of the period close behind its bars: the pegs hang on it, and a lectern with the calendar of the month before it. */
    closeboard(mesh, {width, depth}) {
        cupboard(mesh, [0, 0, 0], [width, 0.88, depth - 0.06], {leaves: 4, paint: ["clothRed", 2.6]})
        mesh.box(0, 0.88, -depth / 2 + 0.1, width - 0.1, 0.78, 0.08, ["oakDark", 3.6], low)
        mesh.box(0, 1.66, -depth / 2 + 0.12, width, 0.1, 0.16, ["oakDark", 5.6])
        // the days of the month
        mesh.at(width / 2 - 0.36, 1.02, -depth / 2 + 0.15, 0, () => {
            mesh.box(0, 0, 0, 0.5, 0.52, 0.03, ["paper", 6])
            mesh.panel(-0.25, 0.25, 0.42, 0.52, 0.02, ["clothRed", 4.6])
            for (let day = 0; day < 20; day++) mesh.panel(-0.215 + (day % 5) * 0.09, -0.155 + (day % 5) * 0.09, 0.3 - Math.floor(day / 5) * 0.09, 0.36 - Math.floor(day / 5) * 0.09, 0.02, ["ink", day % 5 === 4 ? 6.4 : 5]) // prettier-ignore
        })
        return {books: {at: [-width / 2 + 0.3, 0.88, 0], wide: 0.42}, slips: null}
    },
    /** A bench to wait on, with a cushion. */
    settle(mesh, {width, depth}) {
        bench(mesh, width, 0.46, depth - 0.12, {top: ["oakDark", 5.6], legs: DARK, boards: 2})
        mesh.box(0, 0.46, 0.02, width - 0.16, 0.1, depth - 0.24, ["clothRed", 4.4], {skip: "bottom", chamfer: 0.03})
        mesh.box(0, 0.46, -depth / 2 + 0.07, width, 0.56, 0.08, DARK, low)
        mesh.box(0, 1.0, -depth / 2 + 0.07, width + 0.06, 0.08, 0.12, ["oakDark", 5.6])
    },
    plant: (mesh, {kit}) => {
        piece(mesh, kit, "plant-pot", [0, 0, 0], 0.4, 1.15)
    }
}
