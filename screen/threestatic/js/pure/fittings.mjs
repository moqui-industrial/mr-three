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
// What stands in the rooms, by the name a layout gives it in `build`, each drawn in the frame of its place, as wide and as deep as the
// layout says. A piece of the furniture kit is one of `kit`'s arrays by its name; without the kit a plain block of its size stands for it. What
// has no builder is the plain shape it also has behind the glass.
import {meshOf, randomOf} from "./mesh.mjs"
import {BOOK, blankSlips, bookRow, chest, cupboard, leaning, piece, plate} from "./fitting.mjs"
import {BARN} from "./fittings-barn.mjs"
import {COUNTING} from "./fittings-counting.mjs"
import {MEETING} from "./fittings-meeting.mjs"
import {PROOFYARD} from "./fittings-proofyard.mjs"
import {COMMON_TRADES} from "./fittings-trades.mjs"
import {VENUES} from "./fittings-venues.mjs"
import {SHAPES, placeIn} from "./room.mjs"
import {tradeOf} from "./trade-styles.mjs"

/** What every room has. */
const COMMON = {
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
const BUILDS = {...COMMON, ...COMMON_TRADES, ...MEETING, ...VENUES, ...BARN, ...COUNTING, ...PROOFYARD}
export const isFitting = name => Object.hasOwn(BUILDS, name)

/** A thing as it is seen from afar and behind the glass: its shape and size alone. */
export function buildShape({shape, size: [wide, deep], at: [x, z]}, paint = ["oak", 4]) {
    return meshOf(mesh => mesh.box(x, 0, z, wide, SHAPES[shape] || 1, deep, paint, {skip: "bottom", chamfer: 0.04}))
}

/** A thing that is there and not for this person, in a room that is: it stands under a dust sheet, whose folds reach the floor. */
export function buildCovered({shape, size: [wide, deep], at: [x, z]}) {
    const high = Math.min(1.5, SHAPES[shape] || 1),
        cloth = ["limewash", 4.4]
    return meshOf(mesh => {
        mesh.box(x, 0, z, wide + 0.06, high, deep + 0.06, cloth, {
            skip: "bottom",
            chamfer: 0.07,
            taper: 0.07,
            faces: {top: ["limewash", 5.4]}
        })
        for (const [
            across,
            along,
            turn
        ] of [[wide, deep, 0], [wide, deep, Math.PI], [deep, wide, Math.PI / 2], [deep, wide, -Math.PI / 2]]) // prettier-ignore
            mesh.at(x, 0, z, turn, () => {
                const folds = Math.max(2, Math.round(across / 0.36))
                for (let at = 0; at < folds; at++) {
                    const left = -across / 2 + ((at + 0.3 + (at % 2) * 0.2) * across) / folds,
                        up = high * (0.45 + (at % 3) * 0.14)
                    mesh.faceTo([[left - 0.09, 0, along / 2 + 0.05], [left + 0.09, 0, along / 2 + 0.12], [left + 0.02, up, along / 2]], [0, 0, 1], ["limewash", 5.2]) // prettier-ignore
                    mesh.faceTo([[left + 0.09, 0, along / 2 + 0.12], [left + 0.16, 0, along / 2 + 0.03], [left + 0.02, up, along / 2]], [1, 0, 0.4], ["limewash", 3.2]) // prettier-ignore
                }
            })
    })
}

/**
 * What stands at a station or is furniture, as arrays in the frame of its place, with where its books and slips go in that frame: {mesh, books:
 * [{at, wide}], slips: [x, y, z] | null}, and for the furniture any trade has its marks and its top as well (fittings-trades.mjs). thing: a station or
 * a piece of furniture of readRoom; trade: the room's.
 */
export function buildFitting(thing, kit = null, trade = "") {
    const {build, width, depth} = thing
    if (!isFitting(build)) return {mesh: buildShape({...thing, size: [width, depth], at: [0, 0]}), books: [], slips: null}
    const how = {...thing, kit, trade: tradeOf(trade), random: randomOf(thing.id || build)}
    let told = {}
    const mesh = meshOf(whole => (told = BUILDS[build](whole, how) || {}))
    const {books, slips = null, ...more} = told
    return {...more, mesh, books: books ? books.rows || [books] : [], slips}
}

/** The books of a station on the boards it has for them: {mesh, books: [{at, box}]} in the room's metres, by their number in the list. */
export function standBooks({at, turn}, boards, count) {
    const stand = [],
        fits = boards.map(({wide}) => Math.max(1, Math.floor(wide / (BOOK.pitch * 0.62)))),
        whole = fits.reduce((sum, fit) => sum + fit, 0)
    const mesh = meshOf(room =>
        room.at(at[0], 0, at[1], turn, () => {
            let first = 0
            boards.forEach((board, row) => {
                // the rows are filled alike, and none with more than it holds
                const left = Math.min(count, whole) - first,
                    here = Math.min(fits[row], row === boards.length - 1 ? left : Math.ceil(left / (boards.length - row)))
                room.group(() => {
                    room.translate(...board.at)
                    for (const {x, wide, high} of bookRow(room, board.wide, here, first)) {
                        const [cx, , cz] = placeIn(at, turn, [board.at[0] + x, 0, board.at[2]]),
                            isAcross = Math.abs(Math.sin(turn)) > 0.5,
                            [w, d] = isAcross ? [BOOK.deep, wide] : [wide, BOOK.deep]
                        stand.push({
                            min: [cx - w / 2, board.at[1], cz - d / 2],
                            max: [cx + w / 2, board.at[1] + high, cz + d / 2]
                        })
                    }
                })
                first += here
            })
        })
    )
    return {mesh, books: stand}
}
/** The blank slips of a station: {mesh, box}. */
export function laySlips({at, turn}, place, count) {
    const mesh = meshOf(room =>
        room.at(at[0], 0, at[1], turn, () => room.group(() => blankSlips(room.translate(...place), count)))
    )
    return {mesh, box: mesh.bounds}
}
