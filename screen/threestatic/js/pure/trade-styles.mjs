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
import {ROLES} from "./palette.mjs"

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
    },
    // where water turns the machines: gray stone between oak posts, pale planks and the blue of the river
    mill: {
        floor: ["boards", ["road", 5], null, 0.62],
        front: ["flags", ["stone", 5], ["stone", 6], 0.9],
        wall: ["masoned", {low: ["stone", 2.4], high: ["stone", 3.6], beam: ["oak", 3.4], rail: ["iron", 5]}],
        carpet: {field: ["water", 2.6], border: ["road", 5.6], inner: ["water", 3.8]},
        partition: ["oak", 4],
        door: ["water", 3],
        plan: ["water", 6.8],
        wood: ["oak", 5.4],
        dark: ["oak", 3.4],
        drawer: ["water", 4.4],
        paint: ["water", 3],
        cloth: ["stone", 5.6],
        metal: ["iron", 5.6],
        shade: ["ochre", 5],
        ...{legs: "iron", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "shaft", "tools"],
        stands: ["crates", "barrels"]
    },
    // where things are mended: a floor of old brick, sacking between the posts and doors of moss green
    shed: {
        floor: ["bricks", ["road", 3.6], ["bark", 6.4], 0.62],
        front: ["flags", ["stone", 5], ["stone", 6], 0.9],
        wall: ["timbered", {low: ["bark", 4.4], high: ["road", 5.6], beam: ["bark", 3.4], rail: ["leafDark", 5]}],
        carpet: {field: ["leafDark", 3.2], border: ["road", 5.6], inner: ["leafDark", 4.4]},
        partition: ["bark", 4.6],
        door: ["leafDark", 4.4],
        plan: ["stone", 3.8],
        wood: ["road", 3.6],
        dark: ["bark", 4],
        drawer: ["leafDark", 5.4],
        paint: ["leafDark", 4],
        cloth: ["road", 5],
        metal: ["iron", 5.6],
        shade: ["leafDark", 5.4],
        ...{legs: "trestle", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "ladder", "tools", "coil"],
        stands: ["barrels", "sacks", "crates"]
    },
    // where one sits down together: red and cream tiles, green panels under plaster, and copper
    kitchen: {
        floor: ["tiles", ["clothRed", 5.4], ["limewash", 4], 0.7],
        front: ["flags", ["stone", 5.6], ["stone", 6.2], 0.9],
        wall: ["timbered", {low: ["clothGreen", 5], high: ["limewash", 5.4], beam: ["oak", 4.4], rail: ["straw", 5.4]}],
        carpet: {field: ["clothGreen", 3.6], border: ["straw", 5.6], inner: ["clothGreen", 4.8]},
        partition: ["clothGreen", 4.4],
        door: ["clothGreen", 3.8],
        plan: ["straw", 6.8],
        wood: ["oak", 6],
        dark: ["clothGreen", 4],
        drawer: ["limewash", 5],
        paint: ["clothGreen", 4.6],
        cloth: ["clothRed", 4.8],
        metal: ["roofOchre", 5.4],
        shade: ["clothRed", 5],
        ...{legs: "panel", case: "leaves", fire: "tiled", face: "felt"},
        hangs: ["window", "pots", "shelf"],
        stands: ["sacks", "plant"]
    },
    // where a seal is given: red damask over walnut, and stone in two tones
    seals: {
        floor: ["tiles", ["stone", 5.6], ["stone", 2.6], 0.9],
        front: ["tiles", ["stone", 5.6], ["stone", 2.6], 0.9],
        wall: ["panelled", {low: ["oakDark", 3.6], high: ["clothRed", 3.4], beam: ["oakDark", 5], rail: ["brass", 5.6]}],
        carpet: {field: ["ink", 4], border: ["brass", 5], inner: ["ink", 5]},
        partition: ["oakDark", 4],
        door: ["ink", 4.4],
        plan: ["stone", 6.6],
        wood: ["oakDark", 5.6],
        dark: ["oakDark", 3.8],
        drawer: ["oakDark", 6],
        paint: ["clothRed", 3],
        cloth: ["clothRed", 3.6],
        metal: ["brass", 6],
        shade: ["clothRed", 5],
        ...{legs: "drawers", case: "drawers", fire: "chimney", face: "felt"},
        hangs: ["window", "keyboard", "picture"],
        stands: ["plant"]
    },
    // where one tries things: white glaze and pale blue, with nothing in the way
    laboratory: {
        floor: ["tiles", ["foam", 4.4], ["limewash", 5], 1],
        front: ["tiles", ["foam", 4.4], ["limewash", 5], 1],
        wall: ["tiled", {low: ["foam", 5], high: ["clothBlue", 6], beam: ["clothBlue", 3.4], rail: ["brass", 5]}],
        carpet: {field: ["clothBlue", 5], border: ["foam", 5], inner: ["clothBlue", 6]},
        partition: ["clothBlue", 4.4],
        door: ["brass", 4],
        plan: ["foam", 4.4],
        wood: ["straw", 4.4],
        dark: ["clothBlue", 3.6],
        drawer: ["foam", 5],
        paint: ["clothBlue", 5.2],
        cloth: ["foam", 4],
        metal: ["brass", 5.6],
        shade: ["brass", 5],
        ...{legs: "iron", case: "drawers", fire: "stove", face: "paper"},
        hangs: ["window", "rules", "gauges", "clock"],
        stands: ["globe", "plant"]
    },
    // where pictures hang: dark walls, gilt, and a light floor laid in herringbone
    gallery: {
        floor: ["herringbone", ["straw", 4.4], ["straw", 3.6], 0.75],
        front: ["tiles", ["limewash", 5], ["charcoal", 5], 0.8],
        wall: ["panelled", {low: ["charcoal", 4.6], high: ["charcoal", 5.4], beam: ["brass", 4.6], rail: ["brass", 5.6]}],
        carpet: {field: ["clothRed", 3], border: ["brass", 5.4], inner: ["clothRed", 4.2]},
        partition: ["charcoal", 5],
        door: ["clothRed", 4],
        plan: ["brass", 4.6],
        wood: ["oak", 4],
        dark: ["charcoal", 5],
        drawer: ["brass", 4.4],
        paint: ["charcoal", 5.4],
        cloth: ["clothRed", 4],
        metal: ["brass", 6],
        shade: ["brass", 5.6],
        ...{legs: "panel", case: "holes", fire: "chimney", face: "felt"},
        hangs: ["frames", "window", "picture", "banner"],
        stands: ["plant"]
    },
    // where plans are drawn: walls as blue as a blueprint over white panels, long pale boards and paper on every board
    draughts: {
        floor: ["boards", ["limewash", 4], null, 0.36],
        front: ["flags", ["stone", 5.6], ["stone", 6.2], 0.9],
        wall: ["panelled", {low: ["paper", 3.4], high: ["clothBlue", 3.2], beam: ["paper", 4], rail: ["paper", 4]}],
        carpet: {field: ["clothBlue", 3], border: ["paper", 5], inner: ["clothBlue", 4]},
        partition: ["clothBlue", 5],
        door: ["ochre", 4.4],
        plan: ["limewash", 3.6],
        wood: ["straw", 5],
        dark: ["clothBlue", 3.4],
        drawer: ["paper", 4.4],
        paint: ["clothBlue", 4.4],
        cloth: ["paper", 5],
        metal: ["iron", 6],
        shade: ["ochre", 5],
        ...{legs: "trestle", case: "drawers", fire: "stove", face: "paper"},
        hangs: ["window", "drawings", "rules"],
        stands: ["plant", "crates"]
    },
    // where small towns are built: the paints of a toy box
    models: {
        floor: ["boards", ["straw", 5], null, 0.5],
        front: ["flags", ["stone", 5.6], ["stone", 6.2], 0.9],
        wall: ["timbered", {low: ["clothRed", 5], high: ["foam", 4.6], beam: ["limewash", 5.4], rail: ["ochre", 5]}],
        carpet: {field: ["grass", 4], border: ["limewash", 5], inner: ["grass", 5]},
        partition: ["clothRed", 4.4],
        door: ["grass", 3.4],
        plan: ["grass", 4],
        wood: ["straw", 5.6],
        dark: ["clothRed", 4],
        drawer: ["ochre", 5],
        paint: ["grass", 4],
        cloth: ["foam", 5],
        metal: ["brass", 5.6],
        shade: ["clothRed", 5.4],
        ...{legs: "panel", case: "drawers", fire: "tiled", face: "slate"},
        hangs: ["window", "houses", "shelf"],
        stands: ["crates", "plant"]
    },
    // under the sighting frame: walls of the night with the stars on them, and a floor of pale planks that a compass rose is painted on
    survey: {
        floor: ["boards", ["road", 5.6], null, 0.8],
        front: ["flags", ["stone", 5.6], ["stone", 6.2], 0.9],
        wall: ["timbered", {low: ["roofSlate", 3.4], high: ["ink", 5.4], beam: ["road", 5], rail: ["brass", 5.6]}],
        carpet: {field: ["ink", 4.4], border: ["brass", 5.4], inner: ["water", 4]},
        partition: ["ink", 5],
        door: ["brass", 4.6],
        plan: ["clothBlue", 7.2],
        wood: ["road", 4.6],
        dark: ["ink", 5],
        drawer: ["brass", 5.4],
        paint: ["ink", 5.6],
        cloth: ["water", 4],
        metal: ["brass", 6],
        shade: ["brass", 5.4],
        ...{legs: "iron", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["stars", "window", "rules", "stars"],
        stands: ["globe", "crates"]
    },
    // behind the dial of a great clock: slate and iron, and brass where a hand goes
    belfry: {
        floor: ["flags", ["roofSlate", 2.2], ["roofSlate", 2.9], 1.2],
        front: ["bricks", ["roofSlate", 3], ["roofSlate", 2.4], 0.6],
        wall: ["masoned", {low: ["stone", 1.8], high: ["stone", 2.6], beam: ["iron", 3.8], rail: ["brass", 5], stones: [0.2, 0.5, 0.9]}], // prettier-ignore
        carpet: {field: ["clothBlue", 2.6], border: ["brass", 5], inner: ["clothBlue", 3.8]},
        partition: ["iron", 4],
        door: ["brass", 4],
        plan: ["ochre", 2.4],
        wood: ["oak", 4.6],
        dark: ["iron", 3.6],
        drawer: ["oak", 5.4],
        paint: ["doorBlue", 4.4],
        cloth: ["clothBlue", 3.2],
        metal: ["brass", 5.6],
        shade: ["brass", 5],
        ...{legs: "iron", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "gauges", "clock"],
        stands: ["plant", "globe"]
    },
    // on the top of a mountain: bare stone, wood bleached by the weather, and brass. A room in the open has `stone`, what is hewn there, and `gate`
    summit: {
        floor: ["paving", ["stone", 5.4], ["roofSlate", 6.3], 1.2, 0],
        front: ["paving", ["stone", 5.4], ["roofSlate", 6.3], 1.2, 0],
        wall: ["masoned", {low: ["stone", 2.4], high: ["stone", 4], beam: ["road", 3.4], rail: ["brass", 5]}],
        carpet: {field: ["clothRed", 4], border: ["straw", 5], inner: ["clothRed", 5]},
        rose: {light: ["limewash", 3.6], dark: ["roofSlate", 3.6]},
        stone: ["stone", 5],
        gate: ["stone", 5.2],
        partition: ["road", 4],
        door: ["stone", 4],
        plan: ["foam", 2.4],
        wood: ["road", 3.8],
        dark: ["bark", 4],
        drawer: ["road", 5],
        paint: ["stone", 4],
        cloth: ["clothRed", 4.4],
        metal: ["brass", 5.4],
        shade: ["brass", 5],
        ...{legs: "trestle", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "coil"],
        stands: ["crates"]
    },
    // where all of a house meet: pale stone over dark oak, a floor of flags, crimson and gilt
    greathall: {
        floor: ["flags", ["limewash", 3.4], ["road", 4.4], 1.3],
        front: ["flags", ["limewash", 3.4], ["road", 4.4], 1.3],
        wall: ["vaulted", {low: ["oakDark", 4.4], high: ["limewash", 3.7], beam: ["oakDark", 4.8], rail: ["brass", 4.8]}],
        carpet: {field: ["clothRed", 3.6], border: ["straw", 5.4], inner: ["clothRed", 4.6]},
        partition: ["oakDark", 5],
        door: ["clothRed", 4],
        plan: ["clothRed", 3],
        wood: ["oak", 4.4],
        dark: ["oakDark", 4.2],
        drawer: ["oak", 5.4],
        paint: ["clothRed", 3.4],
        cloth: ["clothRed", 4],
        metal: ["brass", 5.6],
        shade: ["ochre", 5],
        ...{legs: "panel", case: "drawers", fire: "chimney", face: "felt"},
        hangs: ["window", "banner", "picture"],
        stands: ["plant"]
    },
    // under the sky over the sea: limestone and marble, blue cushions and bronze
    theatre: {
        floor: ["paving", ["road", 5.2], ["limewash", 3.4], 1.35],
        front: ["paving", ["road", 5.2], ["limewash", 3.4], 1.35],
        wall: ["masoned", {low: ["road", 3], high: ["limewash", 3.4], beam: ["road", 4], rail: ["brass", 5]}],
        carpet: {field: ["water", 3.4], border: ["straw", 5.4], inner: ["water", 4.4]},
        stage: [
            ["limewash", 4.4],
            ["water", 3.8],
            ["clothRed", 4.6]
        ],
        stone: ["limewash", 3.6],
        gate: ["limewash", 3.8],
        partition: ["road", 4],
        door: ["water", 3],
        plan: ["road", 2.6],
        wood: ["oak", 5],
        dark: ["bark", 3.6],
        drawer: ["straw", 5],
        paint: ["water", 3.6],
        cloth: ["water", 3.6],
        metal: ["brass", 5.2],
        shade: ["brass", 5],
        ...{legs: "trestle", case: "leaves", fire: "stove", face: "slate"},
        hangs: ["window", "coil"],
        stands: ["plant"]
    }
}
/** The style of a room; that of the counting house for a trade that has none. */
export const tradeOf = trade => TRADES[trade] || TRADES.counting
/** The same in a theme (theme.mjs), whose layers may each have a part of it, for one trade or for all ("*"); that built in without a theme. */
export const styleOf = (theme, trade) =>
    theme ? theme.merged("trade", "*", theme.find("trade", trade) ? trade : "counting") : tradeOf(trade)

const isMap = value => !!value && typeof value === "object" && !Array.isArray(value),
    isPaint = value => Array.isArray(value) && value.length === 2 && ROLES.includes(value[0]) && Number.isFinite(value[1]),
    arePaints = (value, ...names) => isMap(value) && names.every(name => isPaint(value[name])),
    isPattern = (value, ...names) => Array.isArray(value) && names.includes(value[0]),
    areShades = value => value === undefined || (Array.isArray(value) && value.length > 0 && value.every(Number.isFinite)),
    areNames = value => Array.isArray(value) && value.length > 0 && value.every(name => typeof name === "string"),
    one = (...names) => [value => names.includes(value), `it is one of ${names.join(", ")}`],
    paint = [isPaint, "it is no paint, [role, shade]"],
    // a pitch that is much finer would be a floor of a million stones
    floor = [
        value => isPattern(value, "boards", "flags", "tiles", "bricks", "herringbone", "paving") && isPaint(value[1]) && (value[2] == null || isPaint(value[2])) && value[3] >= 0.2 && value[3] <= 2.5 && (value[4] === undefined || Number.isFinite(value[4])), // prettier-ignore
        "it is [pattern, paint, second paint or null, pitch from 0.2 to 2.5 m], of boards, flags, tiles, bricks, herringbone or paving"
    ]
/** By key of a style: whether it can be that, and what it has to be. */
const STYLE = {
    ...Object.fromEntries(["partition", "door", "plan", "wood", "dark", "drawer", "paint", "cloth", "metal", "shade", "stone", "gate"].map(name => [name, paint])), // prettier-ignore
    ...{floor, front: floor},
    wall: [
        value => isPattern(value, "panelled", "masoned", "timbered", "tiled", "vaulted") && arePaints(value[1], "low", "high", "beam", "rail") && areShades(value[1].foot) && areShades(value[1].stones), // prettier-ignore
        "it is [pattern, {low, high, beam, rail}] with a paint each, of panelled, masoned, timbered, tiled or vaulted"
    ],
    carpet: [value => arePaints(value, "field", "border", "inner"), "it is {field, border, inner} with a paint each"],
    rose: [value => arePaints(value, "light", "dark"), "it is {light, dark} with a paint each"],
    stage: [value => Array.isArray(value) && value.length === 3 && value.every(isPaint), "it is three paints"],
    legs: one("drawers", "trestle", "iron", "panel"),
    case: one("drawers", "leaves", "holes"),
    fire: one("chimney", "stove", "tiled"),
    face: one("slate", "felt", "paper"),
    ...{hangs: [areNames, "it is no list of names"], stands: [areNames, "it is no list of names"]}
}
/** What of a style somebody else brings can be used, and what is wrong with the rest: {style, faults: [{key, text}]}. */
export function readStyle(told) {
    const faults = Object.entries(told).flatMap(([key, value]) => {
        const [is, text] = Object.hasOwn(STYLE, key) ? STYLE[key] : [() => false, "a style has no such key"]
        return is(value) ? [] : [{key, text}]
    })
    return {style: Object.fromEntries(Object.entries(told).filter(([key]) => !faults.some(fault => fault.key === key))), faults}
}
