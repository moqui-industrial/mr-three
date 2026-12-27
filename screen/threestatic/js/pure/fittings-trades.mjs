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
// The furniture any trade has, made as it is made there (trade-styles.mjs): a desk, a counter, a table, a bench, a lectern, a wallboard, a cabinet, a shelf, a rack
// and a hearth. Each is as wide and as deep as its layout says, 1 m deep or more where marks and books are to stand on it, and answers,
// besides where its books and its blank slips go,
//   marks: {at: [x, y, z], wide}   the ground that decorations have, before the books, beside the slips
//   top: [x, y, z]                 where what moves by itself may stand (motions.mjs)
// What stands on it for the trade's sake are the station's own props (props.mjs), at most three: they take the back, from the right.
import {bench, chest, cupboard, flat, leaning, low, piece, plate, sheet, slope} from "./fitting.mjs"
import {drawProp} from "./props.mjs"
import {LAMP} from "./palette.mjs"

const by = ([role, shade], more) => [role, shade + more]
/** Two blank slips lie side by side at the right of the front. */
const SLIPS = 0.62

/** Puts the props on the back of a top, from the right, and says where the rest goes. front: how far the middle of the marks is from the edge. */
function laid(mesh, {width, depth, on = [], trade, create, books = true}, y, {front = 0.36, back = 0.24, inset = 0.1} = {}) {
    const [left, right] = [-width / 2 + inset, width / 2 - inset]
    on.forEach((name, at) => drawProp(mesh, name, [right - 0.2 - at * 0.42, y, -depth / 2 + back], trade))
    const free = right - on.length * 0.42 - left,
        wide = Math.min(1.5, free - 0.12),
        slips = create ? SLIPS : 0
    return {
        books: books ? {at: [left + 0.06 + wide / 2, y, -depth / 2 + back], wide} : null,
        slips: [right - 0.31, y, depth / 2 - front + 0.06],
        marks: {at: [-slips / 2, y, depth / 2 - front], wide: right - left - slips},
        top: [on.length ? right - 0.2 - on.length * 0.42 : right - 0.25, y, -depth / 2 + back]
    }
}
/** What a top stands on, up to a height. */
function stand(mesh, wide, high, deep, {legs, wood, dark, drawer, paint}) {
    if (legs === "drawers") {
        const each = Math.min(0.66, wide * 0.3)
        for (const side of [-1, 1]) chest(mesh, [side * (wide / 2 - each / 2 - 0.03), 0, 0], [each, high, deep - 0.1], {rows: 3, columns: 1, paint: dark, front: drawer}) // prettier-ignore
        mesh.box(0, high * 0.4, -deep / 2 + 0.1, wide - 2 * each, high * 0.55, 0.05, dark)
    } else if (legs === "panel") {
        mesh.box(0, 0, -0.03, wide - 0.14, high, deep - 0.2, paint, {skip: "bottom top"})
        mesh.box(0, 0, 0, wide - 0.06, 0.1, deep - 0.1, by(dark, -0.6), low)
        const panels = Math.max(2, Math.round(wide / 0.62)),
            each = (wide - 0.16) / panels
        for (let at = 0; at < panels; at++) {
            const x = -wide / 2 + 0.08 + (at + 0.5) * each
            mesh.box(x, 0.16, deep / 2 - 0.12, each - 0.1, high - 0.26, 0.05, by(paint, 1.2), {skip: "back"})
            mesh.box(x, 0.24, deep / 2 - 0.095, each - 0.26, high - 0.42, 0.04, by(paint, -0.5), {skip: "back"})
        }
    } else if (legs === "iron") {
        // two cast frames and a rod between them
        for (const side of [-1, 1]) {
            const x = side * (wide / 2 - 0.16)
            for (const z of [-1, 1]) {
                mesh.beam([x, 0, z * (deep / 2 - 0.08)], [x, high * 0.55, z * 0.12], 0.09, 0.09, dark)
                mesh.beam([x, high * 0.5, z * 0.12], [x, high, z * (deep / 2 - 0.14)], 0.09, 0.09, dark)
                mesh.box(x, 0, z * (deep / 2 - 0.08), 0.16, 0.06, 0.18, by(dark, 0.6), low)
            }
        }
        mesh.beam([-wide / 2 + 0.16, high * 0.52, 0], [wide / 2 - 0.16, high * 0.52, 0], 0.07, 0.07, ["brass", 4.6])
        mesh.box(0, high * 0.16, 0, wide - 0.4, 0.05, deep * 0.5, wood)
    } else {
        for (const side of [-1, 1]) {
            const x = side * (wide / 2 - 0.24)
            for (const z of [-1, 1]) mesh.beam([x, 0, z * (deep / 2 - 0.06)], [x, high, z * 0.16], 0.1, 0.09, dark, {skip: "top"}) // prettier-ignore
            mesh.box(x, high * 0.36, 0, 0.08, 0.08, deep * 0.62, dark)
        }
        mesh.box(0, high * 0.37, 0, wide - 0.4, 0.07, 0.07, dark)
        // what is kept below lies on a board
        mesh.box(0, high * 0.42, 0, wide - 0.6, 0.04, deep * 0.44, wood)
        for (const [at, x] of [-0.3, 0.05, 0.36].entries()) mesh.box(x * wide * 0.7, high * 0.42 + 0.04, 0, 0.3, 0.14 + (at % 2) * 0.05, 0.3, [["straw", "oak", "paper"][at], 4.6], low) // prettier-ignore
    }
}
/** A top of boards or of one plank, with cloth let into it. */
function top(mesh, wide, y, deep, {wood, cloth, legs}, {isBare = false} = {}) {
    mesh.box(0, y, 0, wide, 0.09, deep, by(wood, 0.6), {chamfer: 0.02})
    if (!isBare && legs !== "trestle") mesh.box(0, y + 0.09, 0.03, wide - 0.16, 0.008, deep - 0.2, cloth, low)
    return y + 0.095
}

/** What a wall has above the back of a shelf or a board: books of the trade, that open nothing, are dressing's. */
const FACES = {
    slate(mesh, wide, high) {
        mesh.panel(-wide / 2, wide / 2, 0, high, 0.006, ["roofSlate", 2.8])
        for (let row = 0; row < 3; row++) {
            const y = high * (0.74 - row * 0.24)
            mesh.panel(-wide * 0.4, -wide * (0.1 - row * 0.12), y, y + 0.03, 0.012, ["paper", 5.6])
            mesh.panel(wide * 0.18, wide * (0.42 - row * 0.05), y, y + 0.03, 0.012, ["stone", 6])
        }
        mesh.panel(wide * 0.09, wide * 0.1, high * 0.12, high * 0.88, 0.012, ["stone", 5])
    },
    felt(mesh, wide, high, {cloth}) {
        mesh.panel(-wide / 2, wide / 2, 0, high, 0.006, by(cloth, 0.8))
        // ribbons crosswise, that hold what is pinned
        for (let at = 0; at < 4; at++) {
            const x = (at - 1.5) * wide * 0.25
            for (const way of [-1, 1]) mesh.beam([x - way * wide * 0.12, 0.02, 0.012], [x + way * wide * 0.12, high - 0.02, 0.012], 0.025, 0.008, ["straw", 5], flat) // prettier-ignore
        }
        for (const [x, y, w] of [[-0.36, 0.34, 0.3], [0.02, 0.5, 0.26], [0.34, 0.3, 0.32]]) mesh.at(x * wide, high * y - 0.1, 0.02, 0, () => sheet(mesh, w, 0.32, {lines: [0.5, 0.9, 0.7]})) // prettier-ignore
    },
    paper(mesh, wide, high) {
        mesh.panel(-wide / 2, wide / 2, 0, high, 0.006, ["paper", 5])
        // a plan: walls, a stair and its measure
        const ink = ["doorBlue", 4],
            line = (x0, x1, y0, y1) => mesh.panel(x0 * wide, x1 * wide, y0 * high, y1 * high, 0.012, ink)
        for (const [x0, x1, y0, y1] of [[-0.42, 0.1, 0.8, 0.83], [-0.42, 0.1, 0.2, 0.23], [-0.42, -0.405, 0.2, 0.83], [0.085, 0.1, 0.2, 0.83], [-0.2, -0.185, 0.2, 0.55], [-0.42, -0.2, 0.52, 0.55]]) line(x0, x1, y0, y1) // prettier-ignore
        for (let step = 0; step < 5; step++) line(0.16 + step * 0.05, 0.2 + step * 0.05, 0.2, 0.26 + step * 0.1)
        line(0.16, 0.42, 0.12, 0.14)
    }
}

export const COMMON_TRADES = {
    /** A desk with a leather top. */
    desk(mesh, thing) {
        const {width, depth, trade} = thing
        stand(mesh, width, 0.74, depth, trade)
        const y = top(mesh, width, 0.74, depth, trade)
        mesh.box(0, y, -depth / 2 + 0.05, width - 0.06, 0.08, 0.05, trade.metal)
        return laid(mesh, thing, y)
    },
    /** The counter one is served at: a front that faces who comes, a rail of brass along its foot. */
    counter(mesh, thing) {
        const {width, depth, trade} = thing
        stand(mesh, width, 0.92, depth, {...trade, legs: "panel"})
        mesh.box(0, 0.92, 0, width, 0.1, depth, by(trade.dark, 1), {chamfer: 0.025})
        mesh.box(0, 1.02, 0, width - 0.2, 0.008, depth - 0.24, by(trade.wood, 1), low)
        for (const x of [-width / 2 + 0.2, 0, width / 2 - 0.2])
            mesh.box(x, 0.2, depth / 2 + 0.03, 0.05, 0.05, 0.16, by(trade.metal, -0.8))
        mesh.beam([-width / 2 + 0.1, 0.22, depth / 2 + 0.12], [width / 2 - 0.1, 0.22, depth / 2 + 0.12], 0.055, 0.055, trade.metal) // prettier-ignore
        return laid(mesh, thing, 1.03)
    },
    /** A counter with a slope to write on, for who comes from the street. */
    window(mesh, thing) {
        const {width, trade} = thing,
            told = COMMON_TRADES.counter(mesh, thing)
        slope(mesh, [-0.1, 1.03, 0.04], 1.3, 0.72, {rise: 0.24, paint: by(trade.wood, 0.4)})
        leaning(
            mesh,
            [-0.1, 1.08, 0.33],
            () => {
                sheet(mesh.translate(0, 0.02, 0.02), 0.46, 0.56, {lines: [0.6, 0.9, 0.9, 0.4]})
                mesh.at(0.14, 0.12, 0.03, 0, () => plate(mesh, 0.06, 0.05, trade.metal, {side: by(trade.metal, -2)}))
            },
            Math.PI / 2 - 0.32
        )
        drawProp(mesh, "bell", [Math.min(width / 2 - 0.3, 0.95), 1.03, 0.2], trade)
        return {...told, books: null, slips: null}
    },
    /** A table one stands around. */
    table(mesh, thing) {
        const {width, depth, kit, trade} = thing
        piece(mesh, kit, width > 2.2 ? "table-long" : "table", [0, 0, 0], 0, width > 2.2 ? [width / 3.09, 1.06, depth / 1.6] : [width / 1.55, 1.06, depth / 1.55]) // prettier-ignore
        mesh.box(0, 0.815, 0, width - 0.5, 0.01, depth - 0.36, trade.cloth, low)
        return laid(mesh, thing, 0.825, {back: 0.3, front: 0.42, inset: 0.18})
    },
    /** A bench to work at, with a rail for tools along its back. */
    bench(mesh, thing) {
        const {width, depth, trade} = thing
        bench(mesh, width, 0.86, depth, {top: trade.wood, legs: trade.dark, boards: 4, isTrestle: trade.legs !== "iron"})
        mesh.box(0, 0.86, -depth / 2 + 0.05, width - 0.08, 0.2, 0.06, by(trade.wood, -0.4), {faces: {top: by(trade.wood, 1)}})
        for (let at = 0; at < 5; at++) mesh.box(-width / 2 + 0.3 + (at * (width - 0.6)) / 4, 0.94, -depth / 2 + 0.09, 0.05, 0.05, 0.08, trade.metal) // prettier-ignore
        mesh.box(-width * 0.16, 0.26, 0, width * 0.36, 0.26, depth * 0.44, by(trade.paint, 0.4), {
            faces: {top: by(trade.paint, 1.6)}
        })
        return laid(mesh, thing, 0.865, {back: 0.26})
    },
    /** A high desk one stands at, with drawers under its lid. */
    lectern(mesh, thing) {
        const {width, depth, trade} = thing
        for (const x of [-1, 1]) {
            for (const z of [-1, 1]) mesh.box(x * (width / 2 - 0.12), 0, z * (depth / 2 - 0.14), 0.12, 0.5, 0.12, trade.dark, low)
            mesh.box(x * (width / 2 - 0.12), 0.18, 0, 0.08, 0.08, depth - 0.3, by(trade.dark, 0.8))
        }
        mesh.box(0, 0.2, 0, width - 0.3, 0.06, 0.12, trade.metal)
        chest(mesh, [0, 0.44, 0], [width - 0.02, 0.58, depth - 0.12], {rows: 1, columns: Math.max(2, Math.round(width / 0.7)), paint: trade.dark, front: trade.drawer, top: by(trade.wood, 0.6)}) // prettier-ignore
        return laid(mesh, thing, 1.025)
    },
    /** A cupboard with a board above it, of slate, of felt or a plan on paper. */
    wallboard(mesh, thing) {
        const {width, depth, trade} = thing
        cupboard(mesh, [0, 0, 0], [width, 0.86, depth - 0.04], {leaves: Math.max(2, Math.round(width / 0.75)), paint: trade.paint, top: by(trade.wood, 0.6)}) // prettier-ignore
        const high = 0.92
        mesh.at(0, 1.02, -depth / 2 + 0.14, 0, () => {
            mesh.box(0, -0.1, -0.05, width - 0.1, high + 0.16, 0.08, by(trade.wood, -0.6), {faces: {top: by(trade.wood, 1)}})
            FACES[trade.face](mesh, width - 0.24, high, trade)
        })
        return laid(mesh, thing, 0.86, {back: 0.36})
    },
    /** A cabinet: drawers, leaves, or rows of small holes. */
    cabinet(mesh, thing) {
        const {width, depth, trade} = thing,
            high = 1.02
        if (trade.case === "leaves")
            cupboard(mesh, [0, 0, 0], [width, high, depth], {leaves: Math.max(2, Math.round(width / 0.65)), paint: trade.paint, top: by(trade.wood, 0.6)}) // prettier-ignore
        else {
            const isHoles = trade.case === "holes"
            chest(mesh, [0, 0, 0], [width, high, depth], {rows: isHoles ? 4 : 3, columns: Math.max(2, Math.round(width / (isHoles ? 0.38 : 0.7))), paint: trade.dark, front: trade.drawer, top: by(trade.wood, 0.6)}) // prettier-ignore
        }
        return laid(mesh, thing, high)
    },
    /** Shelves above a chest: what is kept, and room before it. */
    shelf(mesh, thing) {
        const {width, depth, trade, random} = thing
        chest(mesh, [0, 0, 0], [width, 0.84, depth], {rows: 2, columns: Math.max(2, Math.round(width / 0.8)), paint: trade.dark, front: trade.drawer, top: by(trade.wood, 0.6)}) // prettier-ignore
        mesh.at(0, 0.84, -depth / 2 + 0.17, 0, () => {
            for (const side of [-1, 0, 1]) mesh.box(side * (width / 2 - 0.05), 0, 0, 0.07, 1.0, 0.3, trade.dark, low)
            mesh.box(0, 0, -0.13, width - 0.06, 1.0, 0.04, by(trade.dark, -1.4), low)
            for (const y of [0.52, 1.0]) mesh.box(0, y, 0, width, 0.06, 0.34, trade.wood)
            // boxes and jars of the trade above the books
            for (let at = 0; at < Math.round(width / 0.32); at++) {
                const x = -width / 2 + 0.24 + at * 0.32
                if (Math.abs(x) < 0.12 || random.chance(0.2)) continue
                const high = random.between(0.18, 0.34)
                if (at % 3 === 1) mesh.cylinder(x, 0.58, 0.02, 0.1, high, 8, by(trade.paint, 1.4), {topPaint: ["straw", 5.6]})
                else mesh.box(x, 0.58, 0.02, 0.24, high, 0.24, [["straw", "oak", "limewash"][at % 3], 4.8], low)
            }
        })
        const told = laid(mesh, {...thing, on: []}, 0.84, {back: 0.19})
        ;(thing.on || []).forEach((name, at) => drawProp(mesh, name, [width / 2 - 0.32 - at * 0.42, 1.9, -depth / 2 + 0.17], trade)) // prettier-ignore
        return {
            ...told,
            books: {at: [-width / 4, 0.84, -depth / 2 + 0.19], wide: width / 2 - 0.2},
            top: [-width / 2 + 0.4, 1.9, -depth / 2 + 0.17]
        }
    },
    /** A rack from the floor up, filled with what the trade moves, and a board across it to set things down on. */
    rack(mesh, thing) {
        const {width, depth, trade, random} = thing,
            bays = Math.max(2, Math.round(width / 1.1)),
            each = (width - 0.1) / bays,
            back = -depth / 2 + 0.32
        for (let at = 0; at <= bays; at++)
            for (const z of [back - 0.24, back + 0.24])
                mesh.box(-width / 2 + 0.05 + at * each, 0, z, 0.09, 2.2, 0.09, trade.dark, low)
        for (const y of [0.14, 1.46, 2.1]) mesh.box(0, y, back, width, 0.07, 0.6, trade.wood)
        mesh.box(0, 0.8, 0.02, width, 0.08, depth - 0.06, by(trade.wood, 0.4), {chamfer: 0.02})
        for (const side of [-1, 1]) mesh.beam([side * (width / 2 - 0.08), 0, depth / 2 - 0.14], [side * (width / 2 - 0.08), 0.8, depth / 2 - 0.14], 0.09, 0.09, trade.dark) // prettier-ignore
        for (const [y, tall] of [[0.21, 0.46], [1.53, 0.44]]) // prettier-ignore
            for (let bay = 0; bay < bays; bay++)
                for (const side of [-1, 1]) {
                    if (random.chance(0.14)) continue
                    const x = -width / 2 + 0.05 + (bay + 0.5) * each + side * each * 0.23,
                        high = tall * random.between(0.62, 1)
                    mesh.at(x, y, back, random.around(0, 0.05), () => {
                        const [role, shade] = random.pick([["straw", 4.6], ["oak", 5], ["paper", 4.8], trade.paint])
                        mesh.box(0, 0, 0, each * 0.4, high, 0.44, [role, shade], {skip: "bottom", faces: {top: [role, shade + 1.2]}}) // prettier-ignore
                        mesh.box(0, high * 0.3, 0.222, each * 0.2, high * 0.34, 0.008, ["paper", 6])
                    })
                }
        return laid(mesh, thing, 0.88, {back: 0.3})
    },
    /** A hearth: a chimney of stone, a stove of iron, or one of tiles; it is lit in the evening. */
    hearth(mesh, thing) {
        const {width, depth, trade} = thing,
            z = -depth / 2 + 0.36
        const stone = {chimney: ["stone", 4.6], stove: ["iron", 3.8], tiled: ["limewash", 5]}[trade.fire],
            mouth = Math.min(1.1, width * 0.46)
        mesh.box(0, 0, 0.04, width, 0.12, depth - 0.08, ["stone", 3.8], {faces: {top: ["stone", 5.4]}})
        for (const side of [-1, 1]) mesh.box(side * (width / 2 - (width - mouth) / 4), 0.12, z, (width - mouth) / 2, 0.86, 0.66, stone) // prettier-ignore
        mesh.box(0, 0.74, z, mouth, 0.24, 0.66, by(stone, -0.4))
        mesh.box(0, 0.12, z - 0.24, mouth, 0.62, 0.1, ["charcoal", 2])
        if (trade.fire === "tiled")
            for (const side of [-1, 1])
                for (let row = 0; row < 3; row++)
                    for (const column of [0, 1]) {
                        const wide = (width - mouth) / 4
                        mesh.panel(side * (mouth / 2 + (column + 0.5) * wide) - wide / 2 + 0.02, side * (mouth / 2 + (column + 0.5) * wide) + wide / 2 - 0.02, 0.15 + row * 0.27, 0.4 + row * 0.27, z + 0.336, (row + column) % 2 ? ["doorBlue", 5] : ["limewash", 6.2]) // prettier-ignore
                    }
        // logs, and the flame, which the evening lights
        for (const [x, turn] of [[-0.12, 0.3], [0.12, -0.4]]) mesh.at(x, 0.12, z + 0.06, turn, () => mesh.beam([-0.3, 0.08, 0], [0.3, 0.08, 0], 0.13, 0.13, ["bark", 4.6])) // prettier-ignore
        for (const [x, high] of [[-0.14, 0.26], [0.02, 0.4], [0.17, 0.22]]) mesh.at(x, 0.24, z + 0.04, 0, () => mesh.lathe([[0.03, 0], [0.085, high * 0.35], [0.05, high * 0.7], [0.004, high]], 6, LAMP)) // prettier-ignore
        // the mantel is what things stand on
        mesh.box(0, 0.98, z + 0.06, width + 0.1, 0.09, 0.86, by(trade.wood, 0.4), {chamfer: 0.02})
        const [chimney, high] = trade.fire === "stove" ? [0.34, 1.5] : [width * 0.56, 1.42]
        mesh.box(0, 1.07, z - 0.17, chimney, high, 0.3, by(stone, trade.fire === "stove" ? 0.4 : -0.2), {faces: {top: ["charcoal", 2]}}) // prettier-ignore
        const y = 1.075
        ;(thing.on || []).forEach((name, at) => drawProp(mesh, name, [width / 2 - 0.2 - at * 0.42, y, z - 0.1], trade))
        const wide = (width - chimney) / 2 - 0.1
        return {
            books: {at: [-width / 2 + 0.05 + wide / 2, y, z - 0.12], wide},
            slips: [width / 2 - 0.3, y, z + 0.3],
            marks: {at: [thing.create ? -SLIPS / 2 : 0, y, z + 0.24], wide: width - 0.2 - (thing.create ? SLIPS : 0), deep: 0.44},
            top: [0, y + high, z - 0.17]
        }
    },
    /** A stool, a stack of crates and a globe on its feet: what else stands about. */
    stool: (mesh, {kit}) => piece(mesh, kit, "stool", [0, 0, 0], 0.3, 1.05),
    crates(mesh, {kit}) {
        piece(mesh, kit, "crate-stack", [0, 0, 0], 0.08, 0.92)
    },
    globe(mesh, {trade}) {
        for (let at = 0; at < 3; at++) {
            const angle = (at * 2 * Math.PI) / 3
            mesh.beam([0, 0.42, 0], [Math.sin(angle) * 0.3, 0, Math.cos(angle) * 0.3], 0.07, 0.07, trade.dark)
        }
        mesh.group(() =>
            mesh
                .translate(0, 0.62, 0)
                .rotateX(Math.PI / 2)
                .ring(0.36, 0.44, 0.05, 18, trade.wood)
        )
        mesh.group(() => {
            mesh.translate(0, 0.64, 0).rotateZ(0.4)
            const ball = [-1, -0.7, -0.3, 0.1, 0.5, 0.8, 1].map(up => [Math.max(0.02, Math.sqrt(1 - up * up) * 0.34), up * 0.34])
            mesh.lathe(ball, 12, ["water", 5], {topPaint: ["foam", 6], paints: [["foam", 5], ["water", 4.4], ["leaf", 5], ["water", 5], ["leaf", 5.6], ["water", 6]]}) // prettier-ignore
        })
    }
}
/** How deep the ground of the marks is, for a look to stand on it before the books. */
export const MARKS_DEEP = 0.66
