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
// What stands in every room, whatever its trade (fittings.mjs).
import {chest, cupboard, leaning, piece, plate} from "./fitting.mjs"

/** What every room has. */
export const COMMON = {
    /** The cabinet with a book for every section of the app, in the order of its menu. */
    index(mesh, {width, depth}) {
        chest(mesh, [0, 0, 0], [width, 0.86, depth], {rows: 3, columns: 4, paint: ["oakDark", 4], front: ["oak", 5]})
        // rails at the back and between keep two rows apart
        for (const x of [-1, 1]) mesh.box(x * (width / 2 - 0.05), 0.86, -0.02, 0.07, 0.34, depth - 0.12, ["oakDark", 5])
        mesh.box(0, 0.86, -0.02, width - 0.12, 0.16, depth - 0.72 > 0.2 ? depth - 0.72 : 0.16, ["oakDark", 5])
        return {
            books: {
                rows: [
                    {at: [0, 0.86, 0.2], wide: width - 0.24},
                    {at: [0, 1.02, -0.18], wide: width - 0.24}
                ]
            },
            slips: null
        }
    },
    /** A cupboard with a dial: what one sets. */
    cupboard(mesh, {width, depth}) {
        cupboard(mesh, [0, 0, 0], [width, 1.3, depth])
        leaning(mesh, [-0.18, 1.32, -0.02], () => {
            mesh.translate(0, 0.2, 0)
            plate(mesh, 0.22, 0.06, ["brass", 5], {side: ["brass", 3]})
            mesh.translate(0, 0, 0.06)
            plate(mesh, 0.16, 0.012, ["paper", 6])
            for (let at = 0; at < 8; at++) mesh.group(() => mesh.rotateZ((at * Math.PI) / 4).box(0, 0.2, -0.03, 0.09, 0.08, 0.05, ["brass", 5])) // prettier-ignore
            mesh.beam([0, 0, 0.02], [0.08, 0.09, 0.02], 0.035, 0.012, ["clothRed", 4], {up: [0, 0, 1]})
        })
        return {books: {at: [width / 2 - 0.2, 1.3, 0], wide: 0.2}, slips: null}
    },
    chair: (mesh, {kit}) => piece(mesh, kit, "chair"),
    sacks(mesh, {kit, random}) {
        piece(mesh, kit, "sack-stack", [-0.08, 0, 0], random.around(0, 0.05), 0.98)
        piece(mesh, kit, "sack", [0.86, 0, 0.05], 0.3, 0.9)
    },
    barrels(mesh, {kit}) {
        piece(mesh, kit, "barrel", [-0.4, 0, 0], 0.4, 1.02)
        piece(mesh, kit, "barrel", [0.42, 0, -0.03], 1.7, 1.02)
    }
}
