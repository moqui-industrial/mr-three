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
// How the decorations of five kinds look, as looks.mjs has those of the others: a balance is a pair of scales, a trend an arrow, pegs are
// coats or tools on a board, a tray is letters in their slots, and a bell has rung or hangs still. What each tells is in its form, the
// tilt, the arrow's way, the gap on the board, and never in a color alone.
import {plate, leaning} from "./marks.mjs"
import {sheaf} from "./looks-stack.mjs"

const flat = {up: [0, 0, 1]}
const low = {skip: "bottom"}
/** How far a pair of amounts leans, -1 to 1: 0 where they are the same, and whole where there is but one of them. */
export const leanOf = (value, other) => {
    const most = Math.max(Math.abs(value || 0), Math.abs(other || 0))
    return most ? ((value || 0) - (other || 0)) / most : 0
}

/** A dish on three cords, from the hook at the origin down. */
function pan(mesh, load) {
    const [down, wide] = [0.42, 0.24]
    for (let at = 0; at < 3; at++) {
        const angle = (at * 2 * Math.PI) / 3 + Math.PI / 2
        mesh.beam([0, 0, 0], [Math.cos(angle) * wide, -down + 0.05, Math.sin(angle) * wide], 0.018, 0.018, ["straw", 5.6], {
            skip: "top bottom"
        })
    }
    mesh.lathe([[0.06, -down], [0.2, -down + 0.02], [wide, -down + 0.07]], 12, ["brass", 5], {topPaint: ["brass", 3.6]}) // prettier-ignore
    mesh.group(() => {
        mesh.translate(0, -down + 0.07, 0)
        load()
    })
}
const balance = {
    // what is due in lies left as coins, what is due out right as square weights; the heavier side is down
    scales: {
        size: [1.36, 1.05, 0.56],
        sealAt: [0, 0.12, 0.3],
        draw(mesh, {value, other}) {
            const tilt = leanOf(value, other) * 0.34,
                [high, arm] = [0.94, 0.5],
                heaps = [value, other].map(one => (one > 0 ? 1 + Math.round((2 * one) / Math.max(value, other, 1e-9)) : 0))
            mesh.box(0, 0, 0, 0.62, 0.09, 0.42, ["oakDark", 5], {skip: "bottom", chamfer: 0.02, faces: {top: ["oak", 6]}})
            mesh.cylinder(0, 0.09, 0, 0.09, 0.08, 10, ["brass", 4], {topRadius: 0.05})
            mesh.cylinder(0, 0.16, 0, 0.035, high - 0.16, 8, ["brass", 5], {topRadius: 0.028})
            // the scale the tongue points at
            leaning(mesh, [0, 0.52, 0.035], () => mesh.panel(-0.13, 0.13, 0, 0.07, 0.02, ["paper", 6]), 0.2)
            mesh.group(() => {
                mesh.translate(0, high, 0).rotateZ(tilt)
                mesh.box(0, -0.035, 0, arm * 2 + 0.08, 0.07, 0.06, ["brass", 5.6], {faces: {top: ["brass", 7]}})
                mesh.beam([0, 0, 0.045], [0, -0.36, 0.045], 0.03, 0.015, ["clothRed", 4.6], flat)
                mesh.cylinder(0, 0.03, 0, 0.05, 0.08, 8, ["brass", 6], {topRadius: 0.015})
            })
            const end = way => [way * arm * Math.cos(tilt), high + way * arm * Math.sin(tilt), 0]
            mesh.group(() => {
                mesh.translate(...end(-1))
                pan(mesh, () => {
                    for (let at = 0; at < heaps[0]; at++)
                        mesh.cylinder(0.012 * (at % 2), at * 0.055, 0, 0.13, 0.05, 11, ["brass", 5.4 + (at % 2)], {
                            topPaint: ["brass", 7]
                        })
                })
            })
            mesh.group(() => {
                mesh.translate(...end(1))
                pan(mesh, () => {
                    for (let at = 0; at < heaps[1]; at++)
                        mesh.at(0, at * 0.085, 0, at * 0.3, () =>
                            mesh.box(0, 0, 0, 0.24 - at * 0.05, 0.08, 0.24 - at * 0.05, ["iron", 4 + at], {
                                faces: {top: ["iron", 6.4]}
                            })
                        )
                })
            })
        }
    }
}

/** Up, down or as before: 1, -1 or 0; null where it is not known what was before. */
export const wayOf = (value, before) => (before == null ? null : Math.sign((value || 0) - before))
/** An arrow in the plane that faces +z, about its middle, to the right; the end of a vane's is wide, so that the wind takes it. */
function arrow(mesh, long, thick, paint, side, {tail = false} = {}) {
    const [half, foot, head] = [long / 2, thick / 2, thick * 1.7],
        neck = half - head * 1.2,
        end = tail
            ? [[-half + thick, foot], [-half - thick * 0.4, thick * 1.3], [-half + thick * 0.2, 0], [-half - thick * 0.4, -thick * 1.3], [-half + thick, -foot]] // prettier-ignore
            : [[-half, foot], [-half, -foot]] // prettier-ignore
    mesh.extrude([...end, [neck, -foot], [neck, -head], [half, 0], [neck, head], [neck, foot]], 0.045, paint, {side})
}
const TURNS = {1: 0.62, 0: 0, "-1": -0.62}
const trend = {
    // it points up or down as it is now against the time before, and level where it is as it was; without that time it is not there
    vane: {
        size: [0.86, 1.15, 0.42],
        sealAt: [0.1, 0.1, 0.2],
        draw(mesh, {value, before}) {
            const way = wayOf(value, before)
            mesh.cylinder(0, 0, 0, 0.2, 0.1, 10, ["stone", 5], {topRadius: 0.15, topPaint: ["stone", 6.4]})
            mesh.cylinder(0, 0.1, 0, 0.03, 0.95, 7, ["iron", 4.6], {topRadius: 0.022})
            for (const turn of [0, Math.PI / 2])
                mesh.at(0, 0.36, 0, turn, () => {
                    mesh.box(0, 0, 0, 0.5, 0.03, 0.03, ["iron", 5])
                    for (const side of [-1, 1]) mesh.box(side * 0.25, -0.025, 0, 0.07, 0.08, 0.07, ["brass", 5.4])
                })
            mesh.cylinder(0, 1.03, 0, 0.045, 0.08, 8, ["brass", 6], {topRadius: 0.012})
            if (way === null) return
            mesh.group(() => {
                mesh.translate(0, 0.76, 0.03).rotateZ(TURNS[way])
                arrow(mesh, 0.72, 0.1, ["brass", 6.4], ["brass", 3.4], {tail: true})
            })
        }
    },
    // the same on a slate, for a counter
    slate: {
        size: [0.8, 0.66, 0.3],
        sealAt: [0.0, 0.04, 0.14],
        draw(mesh, {value, before}) {
            const way = wayOf(value, before)
            leaning(
                mesh,
                [0, 0, 0],
                () => {
                    mesh.box(0, 0, -0.03, 0.8, 0.64, 0.05, ["oak", 5], {faces: {top: ["oak", 6.6]}})
                    mesh.panel(-0.34, 0.34, 0.06, 0.58, 0.012, ["roofSlate", 2.6])
                    // before and now, as two strokes, and the arrow between
                    const heights = way === null ? [0, 0.2] : way > 0 ? [0.12, 0.34] : way < 0 ? [0.34, 0.12] : [0.24, 0.24]
                    heights.forEach((high, at) => {
                        if (high) mesh.panel(-0.3 + at * 0.5, -0.2 + at * 0.5, 0.11, 0.11 + high, 0.02, [at ? "paper" : "stone", at ? 6.6 : 4.6]) // prettier-ignore
                    })
                    if (way === null) return
                    mesh.group(() => {
                        mesh.translate(0.0, 0.34, 0.016).rotateZ(TURNS[way])
                        arrow(mesh, 0.28, 0.07, ["paper", 6.6], ["paper", 5])
                    })
                },
                0.5
            )
        }
    }
}

/** How many of a board's hooks are hung: of a whole its part, so that a full board alone is full and an empty one alone is bare; else in steps. */
export function hungOf({value, of, level, rows}) {
    const all = Math.min(8, Math.max(3, rows.length || of || 6))
    if (!(value > 0)) return {all, hung: 0}
    if (!(of > 0)) return {all, hung: Math.min(all, rows.length ? value : level * 2)}
    if (value >= of) return {all, hung: all}
    return {all, hung: Math.min(all - 1, Math.max(1, Math.round((value / of) * all)))}
}
const COATS = [["doorBlue", 4.6], ["clothRed", 4.4], ["riverGreen", 4.4], ["ochre", 4.8]] // prettier-ignore
/** The tools of a shadow board, each a shape in the plane that faces +z about its hook. */
const TOOLS = [
    // a hammer
    (mesh, paint, side) => {
        mesh.box(0, -0.36, 0, 0.04, 0.34, 0.03, paint(["straw", 6.2]), side)
        mesh.box(0, -0.06, 0, 0.17, 0.08, 0.05, paint(["limewash", 6]), side)
    },
    // a square
    (mesh, paint, side) => {
        mesh.box(-0.06, -0.36, 0, 0.045, 0.36, 0.03, paint(["limewash", 6]), side)
        mesh.box(0.02, -0.05, 0, 0.2, 0.05, 0.03, paint(["straw", 6.2]), side)
    },
    // a spanner
    (mesh, paint, side) => {
        mesh.box(0, -0.34, 0, 0.05, 0.28, 0.03, paint(["limewash", 6]), side)
        for (const way of [-1, 1]) mesh.box(way * 0.05, -0.1, 0, 0.04, 0.1, 0.03, paint(["limewash", 6.6]), side)
    },
    // a trowel
    (mesh, paint, side) => {
        mesh.box(0, -0.12, 0, 0.045, 0.12, 0.04, paint(["straw", 6.2]), side)
        mesh.box(0, -0.35, 0, 0.13, 0.22, 0.025, paint(["limewash", 6]), side)
    }
]
function board(mesh, all, draw) {
    leaning(
        mesh,
        [0, 0, 0],
        () => {
            mesh.box(0, 0, -0.05, 1.5, 0.8, 0.07, ["oak", 5], {faces: {top: ["oak", 6.6]}})
            mesh.box(0, 0.62, -0.01, 1.5, 0.12, 0.05, ["oakDark", 5])
            for (let at = 0; at < all; at++) {
                const x = ((at + 0.5) / all - 0.5) * 1.4
                draw(x, at)
                mesh.beam([x, 0.68, 0.01], [x, 0.71, 0.12], 0.04, 0.04, ["brass", 6])
            }
        },
        0.42
    )
}
const pegs = {
    // a coat on each peg that is taken
    coats: {
        size: [1.5, 0.8, 0.34],
        sealAt: [0, 0.06, 0.12],
        draw(mesh, told) {
            const {all, hung} = hungOf(told),
                wide = Math.min(0.24, 1.2 / all)
            board(mesh, all, (x, at) => {
                if (at >= hung) return
                const half = wide / 2,
                    long = 0.5 - (at % 3) * 0.05
                const coat = [[-half * 0.35, 0], [-half * 0.95, -0.09], [-half * 1.05, -long], [half * 1.05, -long], [half * 0.95, -0.09], [half * 0.35, 0]] // prettier-ignore
                const [role, shade] = COATS[at % COATS.length]
                mesh.group(() => {
                    mesh.translate(x, 0.7, 0.04).extrude(coat, 0.07, [role, shade], {side: [role, shade - 1.6]})
                    mesh.panel(-0.008, 0.008, -long + 0.02, -0.05, 0.075, [role, shade - 2])
                    mesh.box(0, -0.03, 0.05, half * 0.8, 0.05, 0.05, [role, shade + 1.4])
                })
            })
        }
    },
    // bright tools before a board that has the shadow of each: what is out leaves its dark shape
    tools: {
        size: [1.5, 0.8, 0.34],
        sealAt: [0, 0.06, 0.12],
        draw(mesh, told) {
            const {all, hung} = hungOf(told)
            board(mesh, all, (x, at) => {
                const tool = TOOLS[at % TOOLS.length]
                mesh.group(() => {
                    mesh.translate(x, 0.68, at < hung ? 0.055 : -0.008)
                    tool(mesh, paint => (at < hung ? paint : ["oakDark", 3.4]), at < hung ? {} : {skip: "back"})
                })
            })
        }
    },
    // the same board where what is counted is what is out: a ticket hangs over each shadow, and all else is in its place
    shadows: {
        size: [1.5, 0.8, 0.34],
        sealAt: [0, 0.06, 0.12],
        draw(mesh, told) {
            const {all, hung} = hungOf(told)
            board(mesh, all, (x, at) => {
                const isOut = at < hung,
                    tool = TOOLS[at % TOOLS.length]
                mesh.group(() => tool(mesh.translate(x, 0.68, isOut ? -0.008 : 0.055), paint => (isOut ? ["oakDark", 3.4] : paint), isOut ? {skip: "back"} : {})) // prettier-ignore
                if (!isOut) return
                mesh.beam([x, 0.68, 0.09], [x, 0.6, 0.06], 0.012, 0.012, ["straw", 6])
                mesh.box(x, 0.46, 0.06, 0.12, 0.15, 0.012, ["clothRed", 5])
                mesh.box(x, 0.515, 0.067, 0.07, 0.022, 0.008, ["paper", 6.4])
            })
        }
    },
    // the chairs at a table's side: over the back of one that is taken hangs a cloth, and on a free one lies a card
    chairs: {
        size: [1.5, 0.62, 0.5],
        sealAt: [0, 0.02, 0.27],
        draw(mesh, told) {
            const {all, hung} = hungOf(told),
                count = Math.min(5, all),
                free = hung ? Math.max(1, Math.round((hung / all) * count)) : 0
            for (let at = 0; at < count; at++) {
                const isFree = at < free,
                    x = ((at + 0.5) / count - 0.5) * 1.46
                mesh.at(x, 0, isFree ? 0.06 : -0.04, isFree ? 0.35 : 0, () => {
                    for (const [side, z] of [[-1, 0.1], [1, 0.1], [-1, -0.1], [1, -0.1]]) mesh.box(side * 0.09, 0, z, 0.03, z > 0 ? 0.26 : 0.6, 0.03, ["oak", 4.4], low) // prettier-ignore
                    mesh.box(0, 0.26, 0, 0.23, 0.035, 0.25, ["straw", 5])
                    for (const y of [0.4, 0.52]) mesh.box(0, y, -0.1, 0.2, 0.05, 0.025, ["oak", 5.6])
                    if (isFree) mesh.box(0, 0.295, 0.01, 0.13, 0.012, 0.17, ["paper", 6.6], low)
                    else mesh.box(0, 0.32, -0.1, 0.2, 0.27, 0.06, COATS[at % COATS.length], {taper: [0.02, 0]})
                })
            }
        }
    }
}

/** A letter that stands, folded and sealed, about the middle of its foot. */
function letter(mesh, wide, high, shade = 6) {
    mesh.box(0, 0, 0, wide, high, 0.025, ["paper", shade], {faces: {left: ["paper", 3.6], right: ["paper", 3.6]}})
    for (const way of [-1, 1])
        mesh.beam([way * wide * 0.46, high * 0.94, 0.016], [0, high * 0.5, 0.016], 0.016, 0.006, ["ink", 5.6], flat)
    mesh.group(() => {
        mesh.translate(0, high * 0.5, 0.014)
        plate(mesh, 0.04, 0.018, ["clothRed", 5], {sides: 8, side: ["clothRed", 3]})
    })
}
const LETTERS = [[1, 0], [0, 2], [2, 1], [1, 2], [0, 1], [2, 0], [2, 2], [0, 0]] // prettier-ignore
const tray = {
    // letters stand in the slots of a rack
    letters: {
        size: [0.95, 0.56, 0.6],
        sealAt: [0, 0.1, 0.32],
        draw(mesh, {level, random}) {
            mesh.box(0, 0, 0, 0.95, 0.05, 0.6, ["oakDark", 5], low)
            for (const way of [-1, 1]) mesh.box(way * 0.45, 0, 0, 0.05, 0.24, 0.6, ["oak", 5.6], low)
            for (let slot = 0; slot < 4; slot++) {
                const z = 0.27 - slot * 0.18
                mesh.box(0, 0, z, 0.9, 0.14 + slot * 0.05, 0.03, ["oak", 5 + slot * 0.3], low)
            }
            for (const [column, slot] of LETTERS.slice(0, [0, 2, 5, 8][level]))
                mesh.at((column - 1) * 0.28, 0.05, 0.18 - slot * 0.18, random.around(0, 0.05), () =>
                    letter(mesh.rotateX(-0.12), 0.27, 0.3 + slot * 0.06, 6 - (column % 2) * 0.5)
                )
        }
    },
    // the holes of a post room: those with something in them are seen by its end
    pigeonholes: {
        size: [1.3, 0.86, 0.36],
        sealAt: [0, 0.04, 0.2],
        draw(mesh, {level, random}) {
            const [columns, rows, wide, high] = [4, 2, 1.3, 0.8]
            leaning(
                mesh,
                [0, 0, -0.04],
                () => {
                    mesh.box(0, 0, -0.1, wide, high, 0.04, ["oakDark", 2.6])
                    for (let row = 0; row <= rows; row++)
                        mesh.box(0, (row * (high - 0.05)) / rows, 0.03, wide, 0.05, 0.26, ["oak", 5], {
                            faces: {front: ["oak", 6.4]}
                        })
                    for (let column = 0; column <= columns; column++)
                        mesh.box((column / columns - 0.5) * (wide - 0.05), 0, 0.03, 0.05, high, 0.25, ["oak", 5], {
                            faces: {front: ["oak", 6]}
                        })
                    const filled = [5, 2, 0, 7, 3, 4, 1, 6].slice(0, [0, 2, 5, 8][level])
                    for (const at of filled) {
                        const [column, row] = [at % columns, Math.floor(at / columns)]
                        mesh.at(
                            ((column + 0.5) / columns - 0.5) * (wide - 0.05),
                            0.05 + (row * (high - 0.05)) / rows,
                            0.1,
                            0,
                            () => {
                                mesh.rotateZ(random.around(0, 0.05))
                                letter(mesh, 0.2, 0.24)
                                if (level > 1) mesh.group(() => letter(mesh.translate(0.02, 0, -0.05), 0.2, 0.29, 5))
                            }
                        )
                    }
                },
                0.3
            )
        }
    }
}

/** What a bell throws off as it rings: three strokes on either side. */
function ringing(mesh, y, out) {
    for (const way of [-1, 1])
        for (const [at, angle] of [-0.5, 0.05, 0.6].entries()) {
            const [cos, sin] = [Math.cos(angle) * way, Math.sin(angle)],
                from = at === 1 ? out + 0.03 : out
            mesh.beam([cos * from, y + sin * from, 0.06], [cos * (from + 0.16), y + sin * (from + 0.16), 0.06], 0.045, 0.03, ["paper", 6.6], flat) // prettier-ignore
        }
}
const BELL = [[0.27, 0], [0.25, 0.05], [0.17, 0.12], [0.13, 0.24], [0.07, 0.32]] // prettier-ignore
const bell = {
    // on a desk: struck, its knob is down and it leans; else it stands under its own quiet ring
    desk: {
        size: [0.62, 0.56, 0.56],
        sealAt: [0, 0.08, 0.3],
        tagAt: [0.52, 0.42, 0.1],
        draw(mesh, {value}) {
            mesh.cylinder(0, 0, 0, 0.29, 0.07, 14, ["oakDark", 5], {topPaint: ["oak", 6]})
            mesh.group(() => {
                mesh.translate(0, 0.09, 0)
                if (value) mesh.rotateZ(-0.26)
                mesh.lathe(BELL, 14, ["brass", 5.4], {topPaint: ["brass", 7]})
                mesh.cylinder(0, 0.32, 0, 0.035, value ? 0.03 : 0.1, 8, ["iron", 5])
                mesh.cylinder(0, value ? 0.35 : 0.42, 0, 0.065, 0.05, 9, ["oakDark", 6], {topRadius: 0.05})
            })
            if (value) ringing(mesh, 0.24, 0.36)
        }
    },
    // in its frame, on a rope
    hung: {
        size: [0.86, 1.0, 0.42],
        sealAt: [0.0, 0.1, 0.22],
        tagAt: [0.6, 0.6, 0.12],
        draw(mesh, {value}) {
            mesh.box(0, 0, 0, 0.86, 0.07, 0.42, ["oakDark", 5], low)
            for (const way of [-1, 1]) mesh.box(way * 0.38, 0.07, 0, 0.07, 0.88, 0.1, ["oak", 5.4], low)
            mesh.box(0, 0.92, 0, 0.9, 0.08, 0.12, ["oak", 6], {faces: {top: ["oak", 7]}})
            mesh.group(() => {
                mesh.translate(0, 0.9, 0)
                if (value) mesh.rotateZ(0.55)
                mesh.box(0, -0.12, 0, 0.09, 0.12, 0.09, ["iron", 5])
                mesh.group(() => mesh.translate(0, -0.44, 0).lathe(BELL, 14, ["brass", 5.4], {topPaint: ["brass", 7]}))
                mesh.cylinder(value ? -0.08 : 0, -0.5, 0, 0.06, 0.1, 8, ["iron", 4])
            })
            if (value) for (const [x, y] of [[-0.2, 0.36], [-0.28, 0.5]]) mesh.beam([x - 0.09, y - 0.05, 0.1], [x, y + 0.03, 0.1], 0.045, 0.03, ["paper", 6.6], flat) // prettier-ignore
        }
    }
}

export const signs = {balance, trend, pegs, tray, bell}
