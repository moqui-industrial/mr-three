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
// The styles of the rooms by their trade: what the floor, the walls, the partitions and the doors are of (room-shell.mjs), how the common furniture is
// made there (fittings-trades.mjs), what hangs and stands about (build/rooms.mjs), and its floor on the small map: no slate, which
// says there that a room is closed, and not the color of another trade. A layout names one in `trade`; several
// houses may share one. A paint is [role, shade] of palette.mjs. Data alone.
//   floor, front   [pattern, paint, second paint, pitch]: boards, flags, tiles, bricks or herringbone; front is what the public walks on
//   wall           [pattern, paints]: panelled, masoned, timbered or tiled, with `low` (its lower part), `high`, `beam` and `rail`
//   partition, door, carpet: {field, border, inner}, plan
//   wood, dark, front of a drawer, paint (of a painted body), cloth (what lies on a desk), metal, shade (of a lamp)
//   legs           what a desk or a bench stands on: "drawers", "trestle", "iron" or "panel"
//   case           what a cabinet has in front: "drawers", "leaves" or "holes"
//   fire           what a hearth is: "chimney", "stove" or "tiled"
//   face           what a board is of: "slate", "felt" or "paper"
//   hangs, stands  what the generator hangs between the lamps, and sets in the corners, in turn
export const TRADES = {
    barn: {
        partition: ["doorBlue", 4],
        door: ["riverGreen", 4.6],
        plan: ["road", 4.6],
        wood: ["oak", 4.8],
        dark: ["oakDark", 4.6],
        drawer: ["oak", 5.4],
        paint: ["riverGreen", 4],
        cloth: ["straw", 4],
        metal: ["iron", 5],
        shade: ["riverGreen", 5],
        ...{legs: "trestle", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "coil", "hooks"],
        stands: ["barrels", "sacks", "plant"]
    },
    counting: {
        partition: ["oakDark", 4.6],
        door: ["clothRed", 3.4],
        plan: ["oak", 6],
        wood: ["oakDark", 5.2],
        dark: ["oakDark", 4.4],
        drawer: ["oak", 5],
        paint: ["riverGreen", 3.8],
        cloth: ["riverGreen", 3.4],
        metal: ["brass", 5.4],
        shade: ["riverGreen", 5],
        ...{legs: "drawers", case: "drawers", fire: "chimney", face: "felt"},
        hangs: ["window", "picture", "shelf"],
        stands: ["plant"]
    },
    proofyard: {
        partition: ["doorBlue", 4.4],
        door: ["doorBlue", 5],
        plan: ["stone", 5],
        wood: ["oak", 4.4],
        dark: ["oakDark", 4],
        drawer: ["doorBlue", 5],
        paint: ["doorBlue", 4],
        cloth: ["doorBlue", 3],
        metal: ["iron", 5],
        shade: ["brass", 5],
        ...{legs: "trestle", case: "leaves", fire: "chimney", face: "paper"},
        hangs: ["window", "drawings", "tools"],
        stands: ["barrels", "plant"]
    },
    // merchants: lime wash between timbers, a floor of warm boards and red cloth
    hall: {
        floor: ["boards", ["oak", 4.6], null, 0.46],
        front: ["flags", ["ironstone", 5.6], ["ironstone", 6.8], 0.9],
        wall: ["timbered", {low: ["clothRed", 2.8], high: ["limewash", 5], beam: ["oakDark", 4.8], rail: ["oak", 5.6]}],
        carpet: {field: ["clothRed", 3.2], border: ["straw", 5.4], inner: ["clothRed", 4.4]},
        partition: ["oakDark", 5],
        door: ["riverGreen", 4],
        plan: ["skinMid", 6.6],
        wood: ["oak", 5],
        dark: ["oakDark", 4.8],
        drawer: ["oak", 5.8],
        paint: ["clothRed", 3],
        cloth: ["riverGreen", 3.6],
        metal: ["brass", 5.6],
        shade: ["ochre", 5],
        ...{legs: "drawers", case: "drawers", fire: "chimney", face: "felt"},
        hangs: ["window", "picture", "banner", "shelf"],
        stands: ["plant", "sacks"]
    },
    // where an engine runs: brick between iron columns, and plates on the floor
    works: {
        floor: ["flags", ["stone", 4.4], ["stone", 5.4], 1.15],
        front: ["bricks", ["roofOchre", 4], ["roofOchre", 3.4], 0.5],
        wall: ["masoned", {low: ["roofOchre", 2.6], high: ["roofOchre", 3], beam: ["iron", 4.6], rail: ["brass", 4.6]}],
        carpet: {field: ["charcoal", 4.6], border: ["brass", 4.6], inner: ["charcoal", 5.4]},
        partition: ["iron", 4.4],
        door: ["doorBlue", 4.6],
        plan: ["roofOchre", 4.6],
        wood: ["oak", 4.4],
        dark: ["iron", 3.8],
        drawer: ["doorBlue", 5],
        paint: ["doorBlue", 3.8],
        cloth: ["iron", 5.6],
        metal: ["brass", 5.4],
        shade: ["iron", 5.4],
        ...{legs: "iron", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "gauges", "tools", "pipes"],
        stands: ["barrels", "crates"]
    },
    // where letters are written and people are heard: blue panels, pale plaster and a light floor
    clerks: {
        floor: ["boards", ["straw", 4.4], null, 0.4],
        front: ["tiles", ["limewash", 4.6], ["doorBlue", 5.4], 0.8],
        wall: ["panelled", {low: ["doorBlue", 4], high: ["straw", 6.2], beam: ["doorBlue", 5], rail: ["limewash", 6]}],
        carpet: {field: ["doorBlue", 3.8], border: ["straw", 5.6], inner: ["doorBlue", 5]},
        partition: ["doorBlue", 4],
        door: ["ochre", 4.2],
        plan: ["straw", 5.4],
        wood: ["oak", 5.6],
        dark: ["oakDark", 5.4],
        drawer: ["limewash", 5],
        paint: ["doorBlue", 4.2],
        cloth: ["doorBlue", 3.4],
        metal: ["brass", 5.4],
        shade: ["doorBlue", 5.4],
        ...{legs: "drawers", case: "holes", fire: "tiled", face: "felt"},
        hangs: ["window", "picture", "shelf", "clock"],
        stands: ["plant"]
    },
    // behind a counter where goods are shown: glazed tiles, green shelves and a floor of clay
    shop: {
        floor: ["tiles", ["roofOchre", 5], ["roofOchre", 4.2], 0.75],
        front: ["tiles", ["limewash", 5], ["riverGreen", 5], 0.8],
        wall: ["tiled", {low: ["limewash", 5.4], high: ["riverGreen", 5.4], beam: ["riverGreen", 3.6], rail: ["riverGreen", 3]}],
        carpet: {field: ["riverGreen", 3.6], border: ["straw", 5.6], inner: ["riverGreen", 4.6]},
        partition: ["riverGreen", 4],
        door: ["clothRed", 4.4],
        plan: ["roofOchre", 6],
        wood: ["oak", 5.4],
        dark: ["riverGreen", 3.6],
        drawer: ["limewash", 5],
        paint: ["riverGreen", 4.2],
        cloth: ["limewash", 5],
        metal: ["brass", 5.6],
        shade: ["clothRed", 5],
        ...{legs: "panel", case: "holes", fire: "tiled", face: "slate"},
        hangs: ["window", "shelf", "hooks"],
        stands: ["crates", "sacks", "plant"]
    },
    // where one measures and draws: a herringbone floor, dark cases and walls the color of parchment
    study: {
        floor: ["herringbone", ["oak", 5.2], ["oakDark", 5.8], 0.9],
        front: ["flags", ["stone", 5.6], ["stone", 6.2], 0.9],
        wall: ["panelled", {low: ["oakDark", 4.6], high: ["ochre", 5.6], beam: ["oakDark", 5.4], rail: ["brass", 5.4]}],
        carpet: {field: ["clothBlue", 3.4], border: ["ochre", 5], inner: ["clothBlue", 4.6]},
        partition: ["oakDark", 5],
        door: ["clothBlue", 4.4],
        plan: ["oak", 3],
        wood: ["oak", 5],
        dark: ["oakDark", 5],
        drawer: ["straw", 5],
        paint: ["clothBlue", 3.8],
        cloth: ["clothBlue", 3],
        metal: ["brass", 5.6],
        shade: ["clothBlue", 5.4],
        ...{legs: "trestle", case: "drawers", fire: "chimney", face: "paper"},
        hangs: ["window", "drawings", "shelf", "picture"],
        stands: ["plant", "globe"]
    },
    // under a dovecote: gray boards, lime wash and the yellow of a post horn
    loft: {
        floor: ["boards", ["stone", 5.4], null, 0.62],
        front: ["boards", ["stone", 4.8], null, 0.62],
        wall: ["timbered", {low: ["ochre", 4.4], high: ["limewash", 6], beam: ["oak", 5.6], rail: ["ochre", 5.6]}],
        carpet: {field: ["ochre", 4], border: ["charcoal", 5], inner: ["ochre", 5.4]},
        partition: ["oak", 5.4],
        door: ["ochre", 4.6],
        plan: ["ochre", 5.6],
        wood: ["oak", 6],
        dark: ["oak", 4.4],
        drawer: ["ochre", 5.4],
        paint: ["ochre", 4.2],
        cloth: ["ochre", 3.6],
        metal: ["brass", 5.8],
        shade: ["ochre", 5.4],
        ...{legs: "panel", case: "holes", fire: "stove", face: "felt"},
        hangs: ["window", "coil", "hooks", "window"],
        stands: ["sacks", "crates"]
    },
    // black, white and one red: ink, paper and what is printed last
    print: {
        floor: ["bricks", ["ironstone", 6], ["ironstone", 5.2], 0.6],
        front: ["tiles", ["limewash", 5], ["charcoal", 5], 0.8],
        wall: [
            "masoned",
            {
                low: ["charcoal", 4],
                high: ["limewash", 4.4],
                beam: ["charcoal", 4.4],
                rail: ["clothRed", 4.4],
                stones: [0.1, 0.4, 0.7]
            }
        ],
        carpet: {field: ["charcoal", 4.4], border: ["paper", 5], inner: ["clothRed", 4.4]},
        partition: ["charcoal", 4.6],
        door: ["clothRed", 4.6],
        plan: ["limewash", 5],
        wood: ["oak", 5],
        dark: ["charcoal", 4.4],
        drawer: ["paper", 5],
        paint: ["charcoal", 4.4],
        cloth: ["paper", 4.6],
        metal: ["iron", 5.6],
        shade: ["clothRed", 5],
        ...{legs: "iron", case: "leaves", fire: "stove", face: "paper"},
        hangs: ["window", "drawings", "shelf", "drawings"],
        stands: ["crates", "barrels"]
    },
    // where things are mended in good light: moss green, canvas and clay
    porch: {
        floor: ["boards", ["oak", 6], null, 0.5],
        front: ["bricks", ["roofOchre", 5.4], ["roofOchre", 4.8], 0.6],
        wall: ["timbered", {low: ["clothGreen", 4], high: ["straw", 6.4], beam: ["clothGreen", 5], rail: ["straw", 6]}],
        carpet: {field: ["roofOchre", 4.4], border: ["straw", 6], inner: ["clothGreen", 5]},
        partition: ["clothGreen", 4.4],
        door: ["roofOchre", 5],
        plan: ["leaf", 6.4],
        wood: ["oak", 5.8],
        dark: ["clothGreen", 3.6],
        drawer: ["straw", 5.8],
        paint: ["clothGreen", 4.2],
        cloth: ["roofOchre", 5],
        metal: ["brass", 5.4],
        shade: ["straw", 5.6],
        ...{legs: "trestle", case: "drawers", fire: "tiled", face: "felt"},
        hangs: ["window", "hooks", "picture", "shelf"],
        stands: ["plant", "plant"]
    }
}
/** The style of a room; that of the counting house for a trade that has none. */
export const tradeOf = trade => TRADES[trade] || TRADES.counting
