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
// What the furniture of the rooms is put together from: benches, chests of drawers, lecterns, shelves, books, and the pieces of the
// furniture kit. All in the frame of a place: its middle on the floor is the origin, its front is to +z.
import {LEAN, leaning, plate, sheet} from "./marks.mjs"

export const flat = {up: [0, 0, 1]}
export const low = {skip: "bottom"}
/** The sizes of the kit's pieces that are used, for the plain block that stands for one where the kit did not come. */
const SIZES = {
    table: [1.55, 0.77, 1.55],
    "table-long": [3.09, 0.77, 1.55],
    "table-small": [0.77, 0.77, 0.77],
    desk: [1.74, 0.77, 0.93],
    chair: [0.58, 0.97, 0.65],
    stool: [0.58, 0.39, 0.58],
    bench: [1.55, 0.39, 0.58],
    cabinet: [1.55, 0.77, 0.77],
    "cabinet-small": [0.77, 0.77, 0.77],
    crate: [1, 0.4, 1],
    "crate-stack": [1.14, 1.2, 1.12],
    box: [0.77, 0.77, 0.77],
    barrel: [0.77, 0.79, 0.77],
    sack: [0.59, 0.36, 0.88],
    "sack-stack": [1.93, 0.66, 0.98],
    trunk: [1.16, 0.77, 1],
    lantern: [0.32, 0.46, 0.32],
    candle: [0.08, 0.26, 0.08],
    rug: [2.32, 0.08, 1.55],
    "rug-oval": [2.32, 0.08, 1.55],
    "plant-pot": [0.68, 0.64, 0.65],
    picture: [0.78, 0.93, 0.16]
}

/** A piece of the kit with its foot at a place, turned about y, in one size or in three. */
export function piece(mesh, kit, name, [x, y, z] = [0, 0, 0], turn = 0, size = 1) {
    const arrays = kit && kit.get(name),
        [sx, sy, sz] = Array.isArray(size) ? size : [size, size, size]
    mesh.at(x, y, z, turn, () => {
        mesh.scale(sx, sy, sz)
        if (arrays) mesh.append(arrays)
        else {
            const [wide, high, deep] = SIZES[name] || [0.6, 0.6, 0.6]
            mesh.box(0, 0, 0, wide, high, deep, ["oak", 4], low)
        }
    })
}

/** A work bench: a top of boards on two trestles or four legs. */
export function bench(mesh, wide, high, deep, {top = ["oak", 5], legs = ["oakDark", 4], boards = 3, isTrestle = false} = {}) {
    for (let at = 0; at < boards; at++) {
        const each = deep / boards
        mesh.box(0, high - 0.09, -deep / 2 + (at + 0.5) * each, wide - (at % 2) * 0.05, 0.09, each - 0.015, [
            top[0],
            top[1] + (at % 2 ? -0.5 : 0.3)
        ])
    }
    for (const x of [-1, 1]) {
        const at = x * (wide / 2 - 0.22)
        if (isTrestle) {
            for (const z of [-1, 1])
                mesh.beam([at, 0, z * (deep / 2 - 0.06)], [at, high - 0.1, z * 0.14], 0.1, 0.09, legs, {skip: "top"})
            mesh.box(at, high * 0.36, 0, 0.08, 0.08, deep * 0.62, legs)
        } else
            for (const z of [-1, 1]) mesh.box(at, 0, z * (deep / 2 - 0.12), 0.13, high - 0.08, 0.13, legs, {skip: "bottom top"})
    }
    mesh.box(0, high * 0.3, isTrestle ? 0 : -deep / 2 + 0.12, wide - 0.4, 0.07, 0.06, legs)
}

/** A chest: a body with a top and drawers across and down its front, each with a knob. */
export function chest(
    mesh,
    [x, y, z],
    [wide, high, deep],
    {rows = 2, columns = 2, paint = ["riverGreen", 4], front = null, top = ["oak", 5.4]} = {}
) {
    const face = front || [paint[0], paint[1] + 1]
    mesh.at(x, y, z, 0, () => {
        mesh.box(0, 0.06, 0, wide - 0.06, high - 0.13, deep - 0.06, paint, {skip: "bottom top"})
        mesh.box(0, 0, 0, wide - 0.14, 0.07, deep - 0.14, ["oakDark", 3], {skip: "bottom top"})
        mesh.box(0, high - 0.08, 0, wide, 0.08, deep, top, {chamfer: 0.015})
        const [across, up] = [(wide - 0.14) / columns, (high - 0.24) / rows]
        for (let row = 0; row < rows; row++)
            for (let column = 0; column < columns; column++) {
                const [cx, cy] = [-wide / 2 + 0.07 + (column + 0.5) * across, 0.11 + row * up]
                mesh.box(cx, cy + 0.012, deep / 2 - 0.02, across - 0.04, up - 0.03, 0.04, face, {skip: "back bottom"})
                mesh.box(cx, cy + up / 2 - 0.03, deep / 2 + 0.015, 0.055, 0.055, 0.045, ["brass", 5.6], {skip: "back"})
            }
    })
}
/** A cupboard with leaves instead of drawers. */
export function cupboard(mesh, [x, y, z], [wide, high, deep], {leaves = 2, paint = ["doorBlue", 4.6], top = ["oak", 5.4]} = {}) {
    mesh.at(x, y, z, 0, () => {
        mesh.box(0, 0, 0, wide - 0.05, high - 0.07, deep - 0.05, paint, {skip: "bottom top"})
        mesh.box(0, high - 0.08, 0, wide, 0.08, deep, top, {chamfer: 0.015})
        const across = (wide - 0.1) / leaves
        for (let leaf = 0; leaf < leaves; leaf++) {
            const cx = -wide / 2 + 0.05 + (leaf + 0.5) * across
            mesh.box(cx, 0.08, deep / 2 - 0.03, across - 0.04, high - 0.22, 0.04, [paint[0], paint[1] + 0.8], {
                skip: "back bottom"
            })
            mesh.box(cx, 0.17, deep / 2 - 0.005, across - 0.2, high - 0.4, 0.03, [paint[0], paint[1] - 0.6], {
                skip: "back bottom"
            })
            mesh.box(cx + (leaf < leaves / 2 ? 1 : -1) * (across / 2 - 0.07), high * 0.46, deep / 2 + 0.015, 0.05, 0.11, 0.05, ["brass", 5.6], {skip: "back"}) // prettier-ignore
        }
    })
}
/** A desk one stands at: a chest with a slope on it, which leans to the reader. Answers the height of the slope's middle. */
export function slope(mesh, [x, y, z], wide, deep, {rise = 0.24, paint = ["oak", 5], lip = ["oakDark", 5]} = {}) {
    mesh.at(x, y, z, 0, () => {
        const [front, back] = [deep / 2, -deep / 2],
            [l, r] = [-wide / 2, wide / 2]
        mesh.face([[l, 0.04, front], [r, 0.04, front], [r, rise, back], [l, rise, back]], [paint[0], paint[1] + 0.8]) // prettier-ignore
        mesh.face([[r, 0, front], [r, 0, back], [r, rise, back], [r, 0.04, front]], paint) // prettier-ignore
        mesh.face([[l, 0, back], [l, 0, front], [l, 0.04, front], [l, rise, back]], paint) // prettier-ignore
        mesh.face([[r, 0, back], [l, 0, back], [l, rise, back], [r, rise, back]], paint) // prettier-ignore
        mesh.box(0, 0, front + 0.02, wide + 0.04, 0.09, 0.05, lip)
    })
}
/** A case of open shelves with its back to -z. shelves: the heights of its boards. */
export function shelves(
    mesh,
    [x, y, z],
    [wide, high, deep],
    boards,
    {paint = ["oakDark", 4], back = ["oakDark", 2.6], board = ["oak", 4.6]} = {}
) {
    mesh.at(x, y, z, 0, () => {
        for (const side of [-1, 1]) mesh.box(side * (wide / 2 - 0.04), 0, 0, 0.08, high, deep, paint, low)
        mesh.box(0, 0, -deep / 2 + 0.03, wide, high, 0.05, back, low)
        for (const at of boards) mesh.box(0, at, 0, wide - 0.1, 0.06, deep - 0.04, board)
        mesh.box(0, high, 0, wide + 0.08, 0.07, deep + 0.06, paint)
    })
}
/** A lamp on a table: a brass foot, a rod and a shade that is lit in the evening. */
export function deskLamp(mesh, [x, y, z], {shade = ["riverGreen", 5], turn = 0} = {}) {
    mesh.at(x, y, z, turn, () => {
        mesh.cylinder(0, 0, 0, 0.13, 0.04, 9, ["brass", 5], {topRadius: 0.1})
        mesh.cylinder(0, 0.03, 0, 0.025, 0.4, 6, ["brass", 5.6])
        mesh.lathe([[0.2, 0.36], [0.17, 0.44], [0.09, 0.53]], 9, shade, {topPaint: [shade[0], shade[1] + 1]}) // prettier-ignore
        // what shines out under the shade, and through the top
        mesh.cylinder(0, 0.33, 0, 0.17, 0.035, 9, ["glass", 1])
        mesh.cylinder(0, 0.53, 0, 0.05, 0.02, 7, ["glass", 1])
    })
}
/** A lantern from the kit's shape on a hook out of a wall at z = 0, its light the evening's. */
export function wallLamp(mesh, [x, y, z], {reach = 0.4} = {}) {
    mesh.at(x, y, z, 0, () => {
        mesh.box(0, -0.12, 0.03, 0.1, 0.34, 0.06, ["iron", 4], {skip: "back"})
        mesh.beam([0, 0.14, 0.03], [0, 0.14, reach + 0.08], 0.05, 0.05, ["iron", 4])
        mesh.at(0, -0.36, reach, 0, () => {
            mesh.box(0, 0, 0, 0.24, 0.04, 0.24, ["iron", 4])
            mesh.box(0, 0.04, 0, 0.17, 0.27, 0.17, ["glass", 0], {skip: "bottom top", taper: -0.02})
            for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) mesh.box(sx * 0.1, 0.04, sz * 0.1, 0.03, 0.27, 0.03, ["iron", 3.6]) // prettier-ignore
            mesh.box(0, 0.31, 0, 0.3, 0.1, 0.3, ["iron", 5], {taper: 0.09})
            mesh.beam([0, 0.4, 0], [0, 0.5, 0], 0.03, 0.03, ["iron", 4])
        })
    })
}

/** The covers of books, in turn: told apart by more than their color, since each has a band of its own. */
const COVERS = [
    ["clothRed", "brass", 0.24],
    ["doorBlue", "paper", 0.2],
    ["riverGreen", "brass", 0.28],
    ["ochre", "ink", 0.22],
    ["clothBlue", "brass", 0.26],
    ["oakDark", "straw", 0.2],
    ["clothGreen", "paper", 0.24]
]
/** How wide a book is with the air beside it, and how high the highest is. */
export const BOOK = {pitch: 0.2, high: 0.44, deep: 0.3}

/** A row of books on a board of a width: `count` of them, closer together where there are many. Answers where each stands, in the present
 *  frame: [{x, wide, high}]. */
export function bookRow(mesh, wide, count, first = 0) {
    if (!count) return []
    const pitch = Math.min(BOOK.pitch, wide / count),
        from = -((count - 1) * pitch) / 2,
        stand = []
    for (let at = 0; at < count; at++) {
        const [cover, band, up] = COVERS[(at + first) % COVERS.length],
            high = BOOK.high - ((at * 7 + first * 3) % 4) * 0.035,
            thick = pitch * (0.8 + ((at * 5 + first) % 3) * 0.06),
            x = from + at * pitch,
            // the last of a short row leans on its neighbor
            isTipped = count > 1 && count < 8 && at === count - 1
        mesh.group(() => {
            mesh.translate(x + (isTipped ? 0.06 : 0), 0, 0)
            if (isTipped) mesh.rotateZ(0.16)
            mesh.box(0, 0, 0, thick, high, BOOK.deep, [cover, 4.6], {skip: "bottom", faces: {top: [cover, 5.6]}})
            mesh.box(0, 0.02, -0.012, thick * 0.64, high - 0.012, BOOK.deep - 0.02, ["paper", 5.6], {skip: "bottom front"})
            // the paper is seen from above and behind, the spine from the front
            mesh.box(0, high * up, 0, thick + 0.008, 0.05, BOOK.deep + 0.008, [band, 5], {skip: "bottom top"})
            mesh.box(0, high * 0.6, BOOK.deep / 2, thick * 0.62, high * 0.2, 0.012, ["paper", 5.6], {skip: "back"})
        })
        stand.push({x, wide: thick, high})
    }
    return stand
}
/** Blank slips under a brass weight: a new record begins there. One or two lie about their place, a third at the left of these. */
export function blankSlips(mesh, count) {
    const shown = Math.min(3, count),
        left = shown > 2 ? 1.5 : (shown - 1) / 2
    for (let at = 0; at < shown; at++)
        mesh.at((at - left) * 0.3, 0, 0, (at % 2 ? 1 : -1) * 0.06, () => {
            for (let leaf = 0; leaf < 3; leaf++) mesh.box(leaf * 0.008, leaf * 0.012, 0, 0.24, 0.012, 0.32, ["paper", leaf % 2 ? 4.6 : 6], low) // prettier-ignore
            mesh.box(0, 0.036, 0.05, 0.16, 0.004, 0.02, ["straw", 4], low)
            mesh.cylinder(0, 0.036, -0.07, 0.06, 0.05, 8, ["brass", 5], {topRadius: 0.05, topPaint: ["brass", 6.4]})
            mesh.cylinder(0, 0.086, -0.07, 0.022, 0.04, 6, ["brass", 6], {topRadius: 0.032})
        })
}
/** A sign on two posts, or on a wall at z = 0: a board with a drawing on it, which leans back. */
export function sign(mesh, [x, y, z], [wide, high], draw, {paint = ["doorBlue", 4], rim = ["oak", 6], lean = LEAN * 0.6} = {}) {
    leaning(
        mesh,
        [x, y, z],
        () => {
            mesh.box(0, 0, 0, wide, high, 0.06, rim)
            mesh.box(0, 0.05, 0.02, wide - 0.1, high - 0.1, 0.05, paint, {skip: "back"})
            mesh.group(() => draw(mesh.translate(0, high / 2, 0.048)))
        },
        lean
    )
}
export {LEAN, leaning, plate, sheet}
