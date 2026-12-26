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
// The furniture of the receiving barn (plan/design-world-interiors.md, 12), in the order goods pass it: the hoist with its receiving stand, the
// inspection table, the roped cage beside it, the putaway barrow, the racks, the counts locker, the picking rails, the packing trestle, the
// shipping desk, and what comes back. Each draws in the frame of its place (fitting.mjs) and says where its books and slips are.
import {bench, chest, cupboard, deskLamp, flat, leaning, low, piece, shelves, sign, slope} from "./fitting.mjs"

const TIMBER = ["doorBlue", 5]
const IRON = ["iron", 4.6]

/** A rope along points. */
const rope = (mesh, points, thick = 0.05, paint = ["straw", 5]) =>
    points.slice(1).forEach((to, at) => mesh.beam(points[at], to, thick, thick, paint, {skip: "top bottom"}))
/** A stripe of paint on the floor. */
const stripe = (mesh, x, z, wide, deep, paint) => mesh.box(x, 0, z, wide, 0.012, deep, paint, low)

export const BARN = {
    /** The jib with its windlass, from whose hook the working sling hangs; the stand with the receipt book to the left of it, and the
     *  post on the right where the Tallystick has its peg. */
    hoist(mesh, {depth, kit}) {
        const back = -depth / 2 + 0.35,
            hook = 1.3
        // where the load comes down
        mesh.box(0, 0, hook, 2.0, 0.05, 1.9, ["oakDark", 4.4], low)
        for (let at = 0; at < 8; at++)
            for (const z of [-0.86, 0.86]) mesh.box(-0.88 + at * 0.25, 0.05, hook + z, 0.13, 0.01, 0.13, ["ochre", 5], low)
        // the mast stands on a cross of timbers, held to the wall
        mesh.box(0, 0, back, 1.3, 0.16, 0.34, TIMBER, low).box(0, 0, back + 0.4, 0.34, 0.16, 1.2, TIMBER, low)
        mesh.box(0, 0.12, back, 0.36, 3.35, 0.36, TIMBER, {skip: "bottom", chamfer: 0.04})
        for (const y of [0.5, 2.55]) mesh.box(0, y, back, 0.42, 0.14, 0.42, IRON)
        mesh.beam([0, 3.12, back], [0, 3.3, hook + 0.55], 0.26, 0.28, ["doorBlue", 5.8])
        mesh.beam([0, 1.55, back + 0.1], [0, 3.05, back + 1.65], 0.2, 0.22, TIMBER, {skip: "top bottom"})
        mesh.box(0, 3.02, hook, 0.36, 0.2, 0.3, IRON)
        mesh.group(() =>
            mesh
                .translate(-0.06, 2.92, hook)
                .rotateY(Math.PI / 2)
                .ring(0.05, 0.17, 0.12, 12, ["brass", 5])
        )
        // the rope runs back along the arm and down to the windlass
        rope(mesh, [[0, 2.42, hook], [0, 2.92, hook - 0.16], [0, 3.06, hook - 0.3]], 0.05) // prettier-ignore
        rope(mesh, [[0.2, 3.0, hook - 0.3], [0.2, 2.9, back + 0.3], [0.2, 1.1, back + 0.34]], 0.05) // prettier-ignore
        mesh.group(() => mesh.translate(-0.42, 1.0, back + 0.4).rotateZ(-Math.PI / 2).lathe([[0.2, 0], [0.13, 0.05], [0.13, 0.72], [0.2, 0.77]], 10, ["straw", 4.4], {bottom: true, paints: [["oakDark", 4], ["straw", 4.4], ["oakDark", 4]]})) // prettier-ignore
        for (const x of [-0.5, 0.42]) mesh.box(x, 0.5, back + 0.36, 0.09, 0.7, 0.36, TIMBER)
        mesh.beam([0.5, 1.0, back + 0.4], [0.66, 1.0, back + 0.4], 0.07, 0.07, IRON, flat)
        mesh.beam([0.66, 0.98, back + 0.4], [0.66, 1.32, back + 0.56], 0.06, 0.06, IRON)
        mesh.beam([0.62, 1.32, back + 0.56], [0.86, 1.32, back + 0.56], 0.07, 0.07, ["oak", 6], flat)
        // the receiving stand, waist high
        const [x, z] = [-1.2, -0.75]
        mesh.box(x, 0, z, 0.62, 0.94, 0.5, ["riverGreen", 4], low)
        mesh.box(x, 0.12, z + 0.24, 0.48, 0.66, 0.04, ["riverGreen", 5], {skip: "back"})
        slope(mesh, [x, 0.94, z], 0.78, 0.66)
        leaning(mesh, [x, 1.0, z + 0.26], () => receipts(mesh), Math.PI / 2 - 0.3)
        chest(mesh, [x, 0, back - 0.05], [0.8, 0.9, 0.5], {rows: 2, columns: 1})
        // where the tally stick has its peg
        mesh.box(1.25, 0, -0.7, 0.4, 0.09, 0.4, ["oakDark", 4], low)
        mesh.box(1.25, 0.05, -0.7, 0.15, 1.75, 0.15, ["oak", 5], low)
        mesh.beam([1.25, 1.66, -0.66], [1.25, 1.72, -0.4], 0.06, 0.06, ["brass", 5])
        return {books: {at: [x, 0.9, back - 0.05], wide: 0.72}, slips: [-0.55, 0.055, 0.55]}
    },
    /** A table with a glass to look through. */
    inspection(mesh) {
        mesh.at(0, 0, 0.05, 0, () => {
            bench(mesh, 1.34, 0.84, 1.15, {legs: ["riverGreen", 4]})
            // the glass on its arm
            mesh.cylinder(0.44, 0.84, -0.34, 0.14, 0.05, 9, ["iron", 4], {topRadius: 0.11})
            mesh.beam([0.44, 0.88, -0.34], [0.42, 1.4, -0.3], 0.05, 0.05, ["brass", 5])
            mesh.beam([0.42, 1.38, -0.3], [0.08, 1.42, -0.02], 0.05, 0.05, ["brass", 5])
            mesh.group(() => {
                mesh.translate(-0.06, 1.38, 0.08).rotateX(-1.1)
                mesh.ring(0.16, 0.21, 0.05, 12, ["brass", 5.6])
                mesh.group(() => mesh.translate(0, 0, 0.02).ring(0, 0.165, 0.012, 12, ["foam", 6]))
            })
        })
        return {books: {at: [-0.25, 0.84, -0.3], wide: 0.6}, slips: [-0.34, 0.85, 0.36]}
    },
    /** A cage of ropes, where goods stand apart until someone has decided about them. */
    cage(mesh, {width}) {
        const [from, to, back, front] = [-width / 2 + 0.02, width / 2 - 0.02, -0.62, 0.62]
        mesh.box((from + to) / 2, 0, 0, to - from, 0.03, front - back, ["stone", 4], low)
        const posts = [[from, back], [to, back], [to, front], [from, front]] // prettier-ignore
        for (const [x, z] of posts) {
            mesh.box(x, 0, z, 0.09, 0.95, 0.09, ["clothRed", 4.4], low)
            mesh.box(x, 0.95, z, 0.13, 0.07, 0.13, ["brass", 5])
        }
        posts.forEach(([x, z], at) => {
            const [nextX, nextZ] = posts[(at + 1) % 4]
            for (const y of at === 2 ? [0.42] : [0.42, 0.82])
                rope(mesh, [[x, y, z], [(x + nextX) / 2, y - 0.07, (z + nextZ) / 2], [nextX, y, nextZ]], 0.045, ["straw", 6]) // prettier-ignore
        })
        // a board across the posts at the wall, for the book
        mesh.box(0, 1.02, back, to - from, 0.05, 0.34, ["oak", 5.4])
        return {books: {at: [0, 1.07, back], wide: 0.6}, slips: null}
    },
    /** A handcart: what is ready to be put away lies on it. */
    barrow(mesh, {width}) {
        const wide = width - 0.75
        mesh.at(0.18, 0, 0, 0, () => {
            for (let board = 0; board < 4; board++)
                mesh.box(0, 0.42, -0.42 + board * 0.28, wide, 0.07, 0.26, ["oak", 4.6 + (board % 2) * 0.7])
            for (const z of [-0.58, 0.58]) mesh.box(0, 0.38, z, wide + 0.06, 0.16, 0.07, ["riverGreen", 4.6])
            for (const z of [-0.52, 0.52])
                mesh.beam([-wide / 2 + 0.1, 0.45, z], [-wide / 2 - 0.62, 0.78, z * 0.72], 0.09, 0.09, ["oak", 6])
            mesh.box(wide / 2, 0.38, 0, 0.07, 0.5, 1.2, ["riverGreen", 5])
            for (const z of [-0.7, 0.7])
                mesh.at(0.12, 0.34, z - 0.05, 0, () => {
                    mesh.ring(0.23, 0.34, 0.1, 14, ["oakDark", 5], {side: ["iron", 5]})
                    for (let spoke = 0; spoke < 3; spoke++)
                        mesh.group(() => mesh.rotateZ((spoke * Math.PI) / 3).box(0, -0.26, 0.05, 0.06, 0.52, 0.05, ["oak", 5]))
                    mesh.group(() => mesh.translate(0, 0, -0.02).ring(0, 0.08, 0.14, 8, ["iron", 5]))
                })
            mesh.box(-wide / 2 + 0.12, 0, 0, 0.08, 0.42, 0.7, ["oakDark", 4], low)
        })
        return {books: {at: [width / 2 - 0.42, 0.49, -0.3], wide: 0.4}, slips: null}
    },
    /** The wall of racks, a table before it for its miniature, and a pallet for what goes to another barn. */
    racks(mesh, {width, depth, kit, random}) {
        const [deep, back] = [1.05, -depth / 2 + 0.56],
            bays = 4,
            wide = width / bays,
            levels = [0.12, 0.98, 1.8]
        for (let post = 0; post <= bays; post++) {
            const x = -width / 2 + 0.06 + ((width - 0.12) * post) / bays
            for (const z of [-1, 1]) mesh.box(x, 0, back + (z * (deep - 0.1)) / 2, 0.11, 2.5, 0.11, TIMBER, low)
            mesh.beam([x, 0.25, back - deep / 2 + 0.1], [x, 1.75, back + deep / 2 - 0.1], 0.05, 0.05, ["iron", 5], {
                skip: "top bottom"
            })
        }
        for (const y of levels)
            for (let bay = 0; bay < bays; bay++) {
                const x = -width / 2 + (bay + 0.5) * wide
                for (const z of [-1, 1])
                    mesh.box(x, y - 0.1, back + (z * (deep - 0.1)) / 2, wide - 0.1, 0.13, 0.08, ["ochre", 4.6])
                mesh.box(x, y, back, wide - 0.12, 0.04, deep - 0.16, ["oak", 5])
            }
        // what lies there is anybody's store and says nothing: how full the racks are is the miniature's to say
        const goods = [
            (x, y) => piece(mesh, kit, "box", [x, y, back], random.around(0, 0.1), 0.78),
            (x, y) => piece(mesh, kit, "barrel", [x, y, back], 0, 0.8),
            (x, y) => piece(mesh, kit, "crate", [x, y, back], 0, [0.72, 0.9, 0.78]),
            (x, y) => piece(mesh, kit, "sack", [x, y, back], random.around(0, 0.2), 0.86),
            (x, y) => piece(mesh, kit, "crate-stack", [x, y, back], 0, [0.6, 0.5, 0.6])
        ]
        levels.forEach((y, level) => {
            for (let place = 0; place < bays * 2; place++) {
                const pick = Math.floor(random.next() * goods.length)
                if ((place * 3 + level * 5) % 7 === 0) continue
                goods[(pick + place) % goods.length](
                    -width / 2 + (place + 0.5) * (wide / 2) + (place % 2 ? -0.03 : 0.03),
                    y + 0.04
                )
            }
        })
        // the table for the miniature
        mesh.at(-1.3, 0, depth / 2 - 0.6, 0, () => bench(mesh, 2.7, 0.7, 1.05, {isTrestle: true}))
        // the pallet of what goes elsewhere, with its painted ground
        const pallet = [2.45, depth / 2 - 0.62]
        stripe(mesh, ...pallet, 1.7, 1.15, ["ochre", 4])
        stripe(mesh, pallet[0], pallet[1], 1.56, 1.01, ["oakDark", 5])
        chest(mesh, [0.72, 0, depth / 2 - 0.55], [0.72, 0.8, 0.6], {rows: 2, columns: 1})
        return {books: {at: [0.72, 0.8, depth / 2 - 0.6], wide: 0.66}, slips: null}
    },
    /** A locker with pigeonholes, and the slates of counts on its board. */
    locker(mesh, {width, depth}) {
        const back = -depth / 2
        cupboard(mesh, [0, 0, 0], [width, 0.9, depth], {leaves: 4, paint: ["riverGreen", 4]})
        mesh.at(0, 0.9, back + 0.2, 0, () => {
            shelves(mesh, [0, 0, 0], [width - 0.1, 0.92, 0.38], [0.3, 0.6], {paint: ["riverGreen", 4], back: ["riverGreen", 2.4]})
            for (let at = 1; at < 6; at++) mesh.box(-width / 2 + 0.05 + ((width - 0.1) * at) / 6, 0, 0, 0.04, 0.92, 0.34, ["riverGreen", 4.6]) // prettier-ignore
            for (const [x, y] of [[-0.95, 0.06], [-0.55, 0.36], [0.2, 0.06], [0.6, 0.66], [1.0, 0.36], [-0.2, 0.66]]) // prettier-ignore
                mesh.box(x, y, 0.02, 0.26, 0.1, 0.26, ["paper", 5], {faces: {front: ["straw", 5]}})
        })
        return {books: {at: [-width / 2 + 0.62, 0.9, 0.24], wide: 0.9}, slips: [width / 2 - 0.5, 0.905, 0.3]}
    },
    /** Rails on which the boxes of a pick roll toward the packing trestle. */
    rails(mesh, {width, depth}) {
        const wide = width - 0.2
        mesh.at(0, 0, 0.12, 0, () => {
            for (const z of [-0.36, 0.36]) mesh.beam([-wide / 2, 0.72, z], [wide / 2, 0.58, z], 0.07, 0.12, ["iron", 5])
            for (let roll = 0; roll < 12; roll++) {
                const part = (roll + 0.5) / 12
                mesh.group(() => mesh.translate(-wide / 2 + wide * part, 0.71 - 0.14 * part, -0.34).rotateX(Math.PI / 2).cylinder(0, 0, 0, 0.05, 0.68, 6, ["stone", 6], {top: false})) // prettier-ignore
            }
            for (const x of [-wide / 2 + 0.2, 0, wide / 2 - 0.2])
                for (const z of [-0.36, 0.36]) mesh.box(x, 0, z, 0.09, 0.62, 0.09, TIMBER, low)
        })
        // behind them a frame with slats, where what is short hangs
        for (const x of [-wide / 2, wide / 2]) mesh.box(x, 0, -depth / 2 + 0.12, 0.11, 1.75, 0.11, TIMBER, low)
        for (const y of [0.95, 1.6]) mesh.box(0, y, -depth / 2 + 0.12, wide, 0.12, 0.06, ["oak", 5.4])
        mesh.box(0, 1.06, -depth / 2 + 0.22, wide, 0.05, 0.36, ["oak", 5])
        return {books: {at: [-wide / 2 + 0.55, 1.11, -depth / 2 + 0.2], wide: 0.8}, slips: null}
    },
    /** Boards on trestles, with paper on its roll and string: here the boxes are packed. */
    trestle(mesh, {width, depth}) {
        bench(mesh, width - 0.1, 0.86, depth - 0.4, {isTrestle: true, top: ["straw", 4.6], legs: TIMBER, boards: 4})
        const back = -depth / 2 + 0.42
        for (const x of [-0.42, 0.42]) mesh.box(width / 2 - 0.68 + x, 0.86, back, 0.06, 0.4, 0.2, ["iron", 5], low)
        mesh.group(() =>
            mesh
                .translate(width / 2 - 1.08, 1.14, back)
                .rotateZ(-Math.PI / 2)
                .cylinder(0, 0, 0, 0.17, 0.8, 12, ["straw", 6], {bottom: true, topPaint: ["oakDark", 4]})
        )
        mesh.face([[width / 2 - 1.05, 1.0, back + 0.16], [width / 2 - 0.31, 1.0, back + 0.16], [width / 2 - 0.31, 0.875, back + 0.5], [width / 2 - 1.05, 0.875, back + 0.5]].map(at => at), ["straw", 6.4]) // prettier-ignore
        mesh.cylinder(width / 2 - 0.35, 0.86, 0.3, 0.12, 0.16, 9, ["clothRed", 5], {topRadius: 0.1})
        mesh.cylinder(width / 2 - 0.35, 1.02, 0.3, 0.035, 0.05, 6, ["oakDark", 5])
        return {books: {at: [-width / 2 + 0.5, 0.86, back - 0.03], wide: 0.66}, slips: null}
    },
    /** The desk where parcels are weighed and labeled. */
    shipping(mesh, {width, depth, kit}) {
        piece(mesh, kit, "desk", [0, 0, 0], 0, [(width - 0.05) / 1.74, 1.18, (depth - 0.2) / 0.93])
        const top = 0.91
        // a platform to weigh on, with a dial
        mesh.box(width / 2 - 0.62, top, 0.0, 0.9, 0.1, 0.84, IRON, {skip: "bottom", chamfer: 0.02})
        mesh.box(width / 2 - 0.12, top, -0.38, 0.12, 0.72, 0.12, IRON, low)
        leaning(mesh, [width / 2 - 0.12, top + 0.62, -0.3], () => {
            mesh.group(() => mesh.translate(0, 0.16, 0).ring(0, 0.2, 0.06, 12, ["brass", 5]))
            mesh.group(() => mesh.translate(0, 0.16, 0.06).ring(0, 0.155, 0.012, 12, ["paper", 6]))
            mesh.beam([0, 0.16, 0.08], [0.08, 0.26, 0.08], 0.03, 0.01, ["clothRed", 4], flat)
        })
        return {books: {at: [-width / 2 + 0.55, top, -0.28], wide: 0.76}, slips: [-width / 2 + 0.5, top + 0.005, 0.24]}
    },
    /** A pen of boards for what comes back, with an arrow that turns round on its floor. */
    returns(mesh, {width, depth}) {
        mesh.box(0, 0, 0, width, 0.04, depth, ["stone", 4], low)
        const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]] // prettier-ignore
        for (const [x, z] of posts) mesh.box((x * (width - 0.12)) / 2, 0, (z * (depth - 0.12)) / 2, 0.12, 0.82, 0.12, TIMBER, low)
        for (const y of [0.22, 0.52]) {
            mesh.box(0, y, -depth / 2 + 0.06, width - 0.2, 0.17, 0.06, ["oak", 5])
            for (const x of [-1, 1]) mesh.box((x * (width - 0.12)) / 2, y, 0, 0.06, 0.17, depth - 0.2, ["oak", 4.6])
        }
        mesh.group(() => {
            mesh.translate(0, 0.045, depth / 2 - 0.42).rotateX(-Math.PI / 2)
            mesh.ring(0.17, 0.27, 0.008, 12, ["clothRed", 5], {from: -0.3, to: 4.1})
            mesh.group(() => mesh.translate(0.21, -0.08, 0).rotateZ(-0.25).extrude([[-0.15, 0.06], [0, -0.18], [0.15, 0.06]], 0.008, ["clothRed", 5])) // prettier-ignore
        })
        chest(mesh, [width / 2 - 0.42, 0, -depth / 2 + 0.42], [0.66, 0.72, 0.5], {rows: 2, columns: 1})
        return {books: {at: [width / 2 - 0.42, 0.72, -depth / 2 + 0.42], wide: 0.58}, slips: null}
    },
    /** A stand that holds the handheld one takes along the racks. */
    cradle(mesh) {
        mesh.box(0, 0, 0, 0.62, 0.07, 0.6, ["oakDark", 4], low)
        mesh.box(0, 0.05, -0.02, 0.32, 0.86, 0.3, ["riverGreen", 4], low)
        slope(mesh, [0, 0.9, 0], 0.72, 0.6, {rise: 0.3})
        leaning(
            mesh,
            [-0.12, 0.98, 0.2],
            () => {
                mesh.box(0, 0, 0.03, 0.3, 0.46, 0.09, ["charcoal", 5], {chamfer: 0.01})
                mesh.panel(-0.12, 0.12, 0.17, 0.43, 0.078, ["glass", 2])
                for (let key = 0; key < 6; key++) mesh.box(-0.08 + (key % 3) * 0.08, 0.04 + Math.floor(key / 3) * 0.06, 0.08, 0.05, 0.035, 0.012, ["paper", 5]) // prettier-ignore
            },
            Math.PI / 2 - 0.5
        )
        return {books: {at: [0.22, 1.07, -0.1], wide: 0.2}, slips: null}
    },
    /** The board that says which barn this is, over a small desk. */
    board(mesh, {width, depth, kit}) {
        chest(mesh, [0, 0, 0], [width, 0.86, depth - 0.1], {rows: 2, columns: 3, paint: ["riverGreen", 4]})
        for (const x of [-0.62, 0.62]) mesh.box(x, 0.86, -depth / 2 + 0.2, 0.08, 0.3, 0.08, ["oakDark", 5], low)
        sign(mesh, [0, 1.0, -depth / 2 + 0.26], [1.44, 0.66], () => {
            // a barn with its big door
            mesh.group(() => mesh.translate(0, -0.23, 0).extrude([[-0.3, 0], [0.3, 0], [0.3, 0.24], [0.16, 0.4], [-0.16, 0.4], [-0.3, 0.24]], 0.03, ["limewash", 5.6], {side: ["limewash", 3], skip: "back"})) // prettier-ignore
            mesh.box(0, -0.23, 0.035, 0.24, 0.24, 0.02, ["clothRed", 4.4], {skip: "back"})
            for (const x of [-0.5, 0.5]) mesh.box(x, -0.05, 0.015, 0.16, 0.06, 0.02, ["brass", 5.6], {skip: "back"})
        }) // prettier-ignore
        deskLamp(mesh, [width / 2 - 0.24, 0.86, 0.1])
        return {books: {at: [-width / 2 + 0.36, 0.86, 0.14], wide: 0.5}, slips: null}
    }
}
/** The book of receipts, open on its stand. */
function receipts(mesh) {
    mesh.box(0, 0, 0, 0.6, 0.44, 0.03, ["clothRed", 3])
    for (const way of [-1, 1]) {
        mesh.box(way * 0.14, 0.02, 0.03, 0.27, 0.4, 0.04, ["paper", way < 0 ? 5.4 : 6])
        for (let row = 0; row < 4; row++)
            mesh.panel(way * 0.14 - 0.1, way * 0.14 + (row % 2 ? 0.05 : 0.1), 0.33 - row * 0.08, 0.35 - row * 0.08, 0.053, [
                "ink",
                5
            ])
    }
}
