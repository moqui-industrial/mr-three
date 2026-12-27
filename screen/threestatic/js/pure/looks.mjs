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
// How each kind of decoration can look, by the name a layout gives it in `look`: the pile of a hoist is bales in a sling, that of a bank desk
// coins in a tray. A look is {size: [wide, high, deep] of what it stands on and carries, draw(mesh, told), tagAt?: where its late tag hangs,
// sealAt?: where the seal of a zero stands, hang?: the height of the hook it swings from}. told is {level: 0 to 3, value, share: 0 to 1 or null,
// of, other, before, rows, random}. A level of 0 is the tidy empty place. The first look of a kind is the one it has without a name.
import {standing} from "./aisles.mjs"
import {LAMP} from "./palette.mjs"
import {LEAN, leaning, plate, sheet} from "./marks.mjs"
import {sheaf, stack} from "./looks-stack.mjs"
import {deskPiles} from "./looks-desk.mjs"
import {signs} from "./looks-signs.mjs"

const flat = {up: [0, 0, 1]}
const low = {skip: "bottom"}

/** A ribbon that stands up, its end cut in two. */
function ribbon(mesh, x, y, z, high, role, wide = 0.15) {
    leaning(
        mesh,
        [x, y, z],
        () =>
            mesh.group(
                () =>
                mesh.translate(0, 0, 0.01).extrude([[-wide / 2, 0], [wide / 2, 0], [wide / 2, high], [0, high - wide * 0.6], [-wide / 2, high]], 0.03, [role, 5], {side: [role, 3]}) // prettier-ignore
            ),
        0.3
    )
}
/** A big book that lies open on a slope toward the reader, or closed. */
function book(mesh, wide, deep, {isOpen = true, cover = ["clothRed", 2.6], rule = true, slope = 0.3} = {}) {
    mesh.group(() => {
        // the desk's slope is its own: a wedge under it
        mesh.face([[-wide / 2, 0, deep / 2], [wide / 2, 0, deep / 2], [wide / 2, 0.06, deep / 2], [-wide / 2, 0.06, deep / 2]], ["oakDark", 5]) // prettier-ignore
        mesh.translate(0, 0.06, deep / 2).rotateX(slope)
        mesh.box(0, -0.02, -deep / 2, wide + 0.08, 0.05, deep + 0.06, cover)
        if (!isOpen) {
            mesh.box(wide * 0.02, 0.03, -deep / 2, wide * 0.94, 0.13, deep * 0.94, ["paper", 4])
            mesh.box(0, 0.16, -deep / 2, wide + 0.08, 0.05, deep + 0.06, [cover[0], cover[1] + 1.6])
            mesh.box(-wide / 2, 0, -deep / 2, 0.08, 0.2, deep + 0.06, [cover[0], cover[1] + 0.6])
            for (const [x, z] of [[1, -0.06], [1, -0.94], [-1, -0.06], [-1, -0.94]]) // prettier-ignore
                mesh.box(x * wide * 0.46, 0.19, deep * z, 0.1, 0.035, 0.1, ["brass", 5.4])
            return
        }
        for (const way of [-1, 1]) {
            // the leaves rise from the edge to the fold
            const [edge, fold] = [way * wide * 0.48, way * 0.015]
            const points = [[edge, 0.07, -0.02], [fold, 0.15, -0.02], [fold, 0.15, -deep + 0.02], [edge, 0.07, -deep + 0.02]] // prettier-ignore
            mesh.faceTo(points, [0, 1, 0], ["paper", way < 0 ? 5.6 : 6.2])
            mesh.faceTo([[edge, 0.02, -0.02], [fold, 0.02, -0.02], [fold, 0.15, -0.02], [edge, 0.07, -0.02]], [0, 0, 1], ["paper", 4]) // prettier-ignore
            const on = (x, z, up = 0.006) => [way * x, 0.15 - ((x - 0.015) / (wide * 0.48 - 0.015)) * 0.08 + up, z]
            const line = (from, to, z, thick, paint) =>
                mesh.faceTo([on(from, z), on(to, z), on(to, z - thick), on(from, z - thick)], [0, 1, 0], paint)
            for (let row = 0; row < 5; row++) line(wide * 0.07, wide * (row % 2 ? 0.27 : 0.31), -deep * (0.2 + row * 0.15), 0.028, ["ink", 5.4]) // prettier-ignore
            if (!rule) continue
            for (const x of [0.345, 0.375])
                mesh.faceTo([on(wide * x, -0.03, 0.008), on(wide * x + 0.016, -0.03, 0.008), on(wide * x + 0.016, -deep + 0.03, 0.008), on(wide * x, -deep + 0.03, 0.008)], [0, 1, 0], ["clothRed", 5]) // prettier-ignore
        }
    })
}

const amount = {
    // up when money is owed, closed on a round nought when none is
    "ruled-book": {
        size: [1.1, 0.42, 0.72],
        sealAt: [0, 0.3, 0.12],
        draw(mesh, {value}) {
            book(mesh, 1.02, 0.7, {isOpen: value !== 0})
            if (value > 0) ribbon(mesh, 0.03, 0.26, -0.1, 0.66, "clothRed", 0.2)
            else if (value < 0) tab(mesh, 0.56, "leaf")
        }
    },
    ribbon: {
        size: [0.42, 0.3, 0.56],
        sealAt: [0, 0.16, 0.14],
        draw(mesh, {value}) {
            mesh.box(0, 0, 0, 0.4, 0.16, 0.54, ["paper", 4.4], low)
            mesh.box(0, 0.14, 0, 0.44, 0.045, 0.58, ["doorBlue", 5], low)
            mesh.box(-0.2, 0, 0, 0.06, 0.185, 0.58, ["doorBlue", 4], low)
            if (value > 0) ribbon(mesh, 0.04, 0.14, -0.06, 0.5, "ochre", 0.15)
            else if (value < 0) tab(mesh, 0.22, "clothRed", 0.1)
        }
    },
    // a rule with its slide: right of the middle for what one has, left of it for what is missing
    straightedge: {
        size: [0.95, 0.42, 0.5],
        sealAt: [0, 0.12, 0.2],
        draw(mesh, {value}) {
            mesh.box(0, 0, -0.02, 0.95, 0.06, 0.44, ["oakDark", 4], {skip: "bottom", chamfer: 0.015})
            leaning(mesh, [0, 0.07, 0.06], () => {
                mesh.box(0, 0, 0, 0.9, 0.17, 0.04, ["brass", 5.6], {faces: {top: ["brass", 7]}})
                for (let at = 0; at <= 12; at++) {
                    const long = at % 6 ? (at % 3 ? 0.05 : 0.075) : 0.11
                    mesh.panel(-0.42 + at * 0.07 - 0.006, -0.42 + at * 0.07 + 0.006, 0.165 - long, 0.165, 0.024, ["ink", 3])
                }
                const x = value > 0 ? 0.24 : value < 0 ? -0.24 : 0
                mesh.box(x, -0.03, 0.02, 0.15, 0.25, 0.06, [value < 0 ? "clothRed" : "riverGreen", 4.4])
                mesh.box(x, 0.24, 0.02, 0.1, 0.05, 0.05, ["brass", 6])
                mesh.panel(x - 0.045, x + 0.045, 0.02, 0.15, 0.054, ["paper", 6])
            })
        }
    }
}
/** What is owed the other way: a tab at the side of the book. */
const tab = (mesh, x, role, y = 0.16) => {
    mesh.box(x + 0.07, y, 0.06, 0.2, 0.05, 0.2, [role, 5])
    mesh.panel(x + 0.02, x + 0.14, y + 0.012, y + 0.036, 0.165, ["paper", 6])
}

const slips = {
    slips: {
        size: [1.4, 0.8, 0.3],
        sealAt: [0, 0.16, 0.14],
        tagAt: [0.86, 0.6, 0.1],
        draw(mesh, {rows, value}) {
            const count = Math.min(5, rows.length || value)
            leaning(
                mesh,
                [0, 0, 0],
                () => {
                    mesh.box(0, 0, -0.04, 1.4, 0.8, 0.06, ["oakDark", 4])
                    mesh.box(0, 0.06, 0, 1.28, 0.68, 0.03, ["riverGreen", 3.4])
                    mesh.box(0, 0.68, 0.03, 1.4, 0.06, 0.08, ["oak", 6])
                    for (let at = 0; at < 5; at++) {
                        const x = -0.5 + at * 0.25
                        mesh.box(x, 0.66, 0.09, 0.05, 0.05, 0.07, ["brass", 5.6])
                        if (at >= count) continue
                        const isLast = at === 4 && value > 5
                        for (let more = isLast ? 2 : 0; more >= 0; more--)
                            mesh.at(x + more * 0.02, 0.2 - more * 0.03 - (at % 2) * 0.03, 0.05 - more * 0.012, 0, () => {
                                mesh.rotateZ((at % 2 ? 1 : -1) * 0.03)
                                sheet(mesh, 0.21, 0.45, {shade: 6 - more, lines: more ? [] : [0.95, 0.7, 0.85, 0.5]})
                            })
                    }
                },
                0.5
            )
        }
    }
}

const flag = {
    // up when there is something to see to, furled at the foot of its pole when there is not
    flag: {
        size: [0.6, 1.0, 0.34],
        sealAt: [0.1, 0.12, 0.16],
        draw(mesh, {value}) {
            mesh.cylinder(-0.12, 0, 0, 0.17, 0.1, 9, ["stone", 5], {topRadius: 0.13})
            mesh.cylinder(-0.12, 0.1, 0, 0.028, 1.0, 6, ["oak", 6])
            mesh.cylinder(-0.12, 1.1, 0, 0.055, 0.09, 7, ["brass", 6], {topRadius: 0.02})
            const y = value ? 0.68 : 0.14
            if (!value) {
                mesh.beam([-0.09, y, 0.03], [-0.09, y + 0.38, 0.03], 0.1, 0.1, ["clothRed", 3.6])
                return
            }
            // it blows a little: two leaves that turn about their seam
            const wave = [[-0.1, 0], [0.12, 0.07], [0.3, 0.02], [0.52, 0.1]] // prettier-ignore
            for (let at = 1; at < wave.length; at++) {
                const [[a, b], [c, d]] = [wave[at - 1], wave[at]],
                    [narrow, next] = [(at - 1) * 0.045, at * 0.045]
                const points = [[a, y + narrow, b], [c, y + next, d], [c, y + 0.36 - next, d], [a, y + 0.36 - narrow, b]] // prettier-ignore
                mesh.face(points, ["clothRed", at % 2 ? 5.4 : 4.4]).face([...points].reverse(), ["clothRed", 3.4])
            }
        }
    },
    // it runs while the person's timer does, and lies on its side when it does not
    sandglass: {
        size: [0.5, 0.8, 0.44],
        sealAt: [0, 0.1, 0.24],
        draw(mesh, {value}) {
            mesh.group(() => {
                if (value) mesh.translate(0, 0.02, 0)
                else mesh.translate(-0.36, 0.26, 0).rotateZ(-Math.PI / 2)
                glass(mesh, value ? 0.55 : 0, {isRunning: !!value})
            })
        }
    },
    // wax on what waits for this person's word
    seal: {
        size: [0.66, 0.34, 0.54],
        draw(mesh, {value, random}) {
            mesh.box(0, 0, 0, 0.66, 0.035, 0.54, ["oakDark", 5], low)
            if (value) {
                sheaf(mesh.translate(0, 0.035, 0), 0.5, 0.42, 0.1, random)
                const lobes = Array.from({length: 14}, (_, at) => [Math.cos((at * Math.PI) / 7) * (at % 2 ? 0.135 : 0.165), Math.sin((at * Math.PI) / 7) * (at % 2 ? 0.135 : 0.165)]) // prettier-ignore
                mesh.group(() => {
                    mesh.translate(0.09, 0.1, 0.05).rotateX(-Math.PI / 2)
                    mesh.extrude(lobes, 0.05, ["clothRed", 5], {side: ["clothRed", 3]})
                    mesh.translate(0, 0, 0.05).ring(0.06, 0.1, 0.02, 10, ["clothRed", 6.4], {skip: "back"})
                })
                for (const x of [0.05, 0.13]) mesh.box(x, 0.095, 0.2, 0.05, 0.02, 0.14, ["riverGreen", 4.6], low)
            } else {
                // the stamp rests beside its stick of wax
                mesh.cylinder(-0.12, 0.035, 0, 0.09, 0.07, 9, ["brass", 5], {topRadius: 0.06})
                mesh.cylinder(-0.12, 0.1, 0, 0.04, 0.2, 7, ["oakDark", 6], {topRadius: 0.065})
                mesh.beam([0.08, 0.07, 0.1], [0.26, 0.07, -0.06], 0.06, 0.06, ["clothRed", 5])
            }
        }
    }
}

/** An hourglass of 0.76 m: the part of its sand that is still above. */
function glass(mesh, left, {isRunning = false} = {}) {
    const [foot, waist, high] = [0.06, 0.36, 0.66],
        glassy = shade => ["foam", shade]
    for (const y of [0, high]) mesh.cylinder(0, y, 0, 0.23, 0.07, 10, ["oakDark", 5], {topPaint: ["oak", 6]})
    for (let at = 0; at < 3; at++) {
        const angle = (at * 2 * Math.PI) / 3 + Math.PI / 2,
            [x, z] = [Math.cos(angle) * 0.19, -Math.sin(angle) * 0.19]
        mesh.beam([x, foot, z], [x, high, z], 0.045, 0.045, ["brass", 5], {skip: "top bottom"})
    }
    // the sand is seen as what the glass is filled with; what is empty is pale glass
    const wide = y => 0.035 + 0.125 * Math.sqrt(Math.min(1, Math.abs(y - waist) / 0.2))
    const part = (from, to, paint) => {
        const steps = 4
        mesh.lathe(Array.from({length: steps + 1}, (_, at) => from + ((to - from) * at) / steps).map(y => [wide(y), y]), 9, paint, {topPaint: paint}) // prettier-ignore
    }
    const [above, below] = [
        waist + (high - waist) * Math.min(1, 0.12 + left * 0.8),
        foot + 0.02 + (waist - foot) * (1 - left) * 0.75
    ]
    part(foot, below, ["ochre", 5.4])
    part(below, waist, glassy(3.4))
    if (left > 0) {
        part(waist, above, ["ochre", 5.4])
        part(above, high, glassy(4.6))
    } else part(waist, high, glassy(4.6))
    if (isRunning) mesh.beam([0, below, 0.05], [0, waist, 0.05], 0.02, 0.02, ["ochre", 6.4])
}
/** A candle of so much of its length, lit or burnt out, on its dish. */
function candle(mesh, x, left, {radius = 0.1, long = 0.72, isLit = true} = {}) {
    const high = Math.max(0.07, long * left)
    mesh.lathe([[0.16, 0], [0.24, 0.03], [0.24, 0.06]].map(([r, y]) => [r, y]), 11, ["brass", 5], {topPaint: ["brass", 4]}) // prettier-ignore
    mesh.cylinder(x, 0.05, 0, radius * 1.25, 0.03, 9, ["paper", 4.6], {topRadius: radius})
    mesh.cylinder(x, 0.07, 0, radius, high, 9, ["paper", 5], {topRadius: radius * 0.94, topPaint: ["paper", 6.4]})
    mesh.box(x, 0.07 + high, 0, 0.022, 0.05, 0.022, ["charcoal", 3], low)
    if (!isLit) return
    mesh.at(x, 0.1 + high, 0, 0, () => mesh.lathe([[0.012, 0], [0.05, 0.06], [0.03, 0.13], [0.002, 0.2]], 6, LAMP)) // prettier-ignore
}

const timeleft = {
    // the sand above is the time that is left: of all of it where that is known, else of a month
    hourglass: {
        size: [0.5, 0.8, 0.46],
        tagAt: [0.42, 0.5, 0.12],
        draw(mesh, {value, of}) {
            glass(mesh, value > 0 ? Math.min(1, value / (of > 0 ? of : 30)) : 0, {isRunning: value > 0})
        }
    },
    candle: {
        size: [0.5, 0.9, 0.46],
        draw(mesh, {value, of}) {
            candle(mesh, 0, value > 0 ? Math.min(1, value / (of > 0 ? of : 30)) : 0, {isLit: value > 0})
        }
    }
}

const progress = {
    // a peg for each check: home when it passed, out and red when it blocks, half out for a warning, and a bare hole with a cross where
    // the check itself failed
    pegs: {
        size: [1.5, 0.75, 0.3],
        sealAt: null,
        draw(mesh, {rows, value, of, share}) {
            const all = rows.length
                    ? rows.map(({state}) => state)
                    : Array.from({length: Math.min(12, of || 0)}, (_, at, count = Math.min(12, of || 0)) => (at < Math.round((share ?? 0) * count) ? "clear" : "open")), // prettier-ignore
                shown = all.slice(0, 16),
                columns = Math.max(4, Math.ceil(shown.length / 2))
            leaning(
                mesh,
                [0, 0, 0],
                () => {
                    mesh.box(0, 0, -0.05, 1.5, 0.75, 0.08, ["oakDark", 4.6])
                    mesh.box(0, 0.06, 0, 1.4, 0.63, 0.03, ["oak", 6])
                    shown.forEach((state, at) => {
                        const [x, y] = [-0.6 + ((at % columns) + 0.5) * (1.2 / columns), at < columns ? 0.52 : 0.23]
                        PEGS[state in PEGS ? state : "open"](mesh, x, y)
                    })
                },
                0.42
            )
        }
    }
}
const peg = (mesh, x, y, out, paint) =>
    mesh.group(() => {
        mesh.translate(x, y, 0.02)
        plate(mesh, 0.05, out, [paint[0], paint[1] - 1.4], {sides: 8, side: [paint[0], paint[1] - 1.6]})
        mesh.translate(0, 0, out)
        plate(mesh, 0.075, 0.035, paint, {sides: 9, side: [paint[0], paint[1] - 1.4]})
    })
const hole = (mesh, x, y) =>
    mesh.group(() => mesh.translate(x, y, 0.018).ring(0, 0.055, 0.006, 8, ["charcoal", 3], {skip: "back"}))
const PEGS = {
    clear: (mesh, x, y) => peg(mesh, x, y, 0.03, ["riverGreen", 5.4]),
    blocked: (mesh, x, y) => peg(mesh, x, y, 0.3, ["clothRed", 5.4]),
    warning: (mesh, x, y) => peg(mesh, x, y, 0.15, ["ochre", 5.4]),
    open: hole,
    unavailable(mesh, x, y) {
        hole(mesh, x, y)
        for (const way of [-1, 1])
            mesh.beam([x - 0.075, y - 0.075 * way, 0.04], [x + 0.075, y + 0.075 * way, 0.04], 0.035, 0.02, ["iron", 5], flat)
    }
}

const level = {
    // a candle that burns down with the hours, before a scale that says how far
    candle: {
        size: [0.72, 0.95, 0.46],
        sealAt: [0.0, 0.1, 0.26],
        draw(mesh, {share, value}) {
            const long = 0.78
            mesh.box(0.24, 0, -0.06, 0.13, long + 0.12, 0.05, ["brass", 5], low)
            for (let at = 0; at <= 8; at++) {
                const y = 0.07 + (long * at) / 8
                mesh.panel(0.18, at % 4 ? 0.24 : 0.29, y - 0.008, y + 0.008, -0.03, ["ink", 3])
            }
            mesh.group(() =>
                candle(mesh.translate(-0.1, 0, 0), 0, 1 - (share ?? (value > 0 ? 0.5 : 0)), {
                    long,
                    isLit: value > 0,
                    radius: 0.12
                })
            )
            // the slide of the scale is at the flame
            const y = 0.07 + long * (1 - (share ?? 0))
            mesh.box(0.24, y - 0.035, -0.02, 0.2, 0.07, 0.09, [share >= 1 ? "leaf" : "clothRed", 5])
        }
    },
    // a cask with a glass on its front that shows how full it is
    cask: {
        size: [0.8, 0.9, 0.8],
        draw(mesh, {share}) {
            mesh.lathe([[0.3, 0], [0.38, 0.28], [0.39, 0.5], [0.31, 0.85]], 12, ["oak", 4.6], {topPaint: ["oakDark", 4]}) // prettier-ignore
            for (const [y, radius] of [[0.1, 0.345], [0.68, 0.36]]) mesh.cylinder(0, y, 0, radius, 0.08, 12, ["iron", 4], {top: false}) // prettier-ignore
            mesh.box(0, 0.14, 0.38, 0.14, 0.58, 0.05, ["foam", 4])
            mesh.box(0, 0.16, 0.4, 0.1, Math.max(0.02, 0.54 * (share ?? 0)), 0.04, ["ochre", 5])
        }
    },
    // a dial with one hand, and the way it has come marked behind it
    dial: {
        size: [0.8, 0.92, 0.44],
        sealAt: [0, 0.06, 0.2],
        draw(mesh, {share}) {
            const [from, whole] = [(7 * Math.PI) / 6, (4 * Math.PI) / 3],
                turn = from - whole * (share ?? 0)
            mesh.box(0, 0, 0, 0.5, 0.07, 0.36, ["oakDark", 5], low)
            mesh.box(0, 0.07, -0.08, 0.12, 0.2, 0.1, ["iron", 4.6], low)
            leaning(
                mesh,
                [0, 0.12, -0.02],
                () => {
                    mesh.translate(0, 0.38, 0)
                    plate(mesh, 0.39, 0.07, ["brass", 5.4], {side: ["brass", 3.4], sides: 20})
                    mesh.translate(0, 0, 0.07)
                    plate(mesh, 0.34, 0.012, ["paper", 6.4], {sides: 20})
                    if (share > 0.02) mesh.group(() => mesh.translate(0, 0, 0.012).ring(0.2, 0.29, 0.008, Math.max(2, Math.ceil(share * 14)), ["clothRed", 5], {from: turn, to: from, skip: "back"})) // prettier-ignore
                    for (let at = 0; at <= 8; at++) mesh.group(() => mesh.rotateZ(from - (whole * at) / 8).box(at % 4 ? 0.3 : 0.285, -0.008, 0.016, at % 4 ? 0.04 : 0.07, 0.016, 0.012, ["ink", 3])) // prettier-ignore
                    mesh.beam([0, 0, 0.03], [Math.cos(turn) * 0.27, Math.sin(turn) * 0.27, 0.03], 0.034, 0.014, ["ink", 2], flat)
                    plate(mesh, 0.045, 0.045, ["brass", 6.4], {sides: 9})
                },
                0.3
            )
        }
    }
}

const model = {
    // the facility's aisles in small, each a rack that leans back and is filled from the floor up in the steps its own picture has: empty, less
    // than half, half or more, full. A full one has a pennant as well, with a pale edge that shows on the shelf behind it, so it is told
    // without its color
    racks: {
        size: [2.5, 0.75, 0.9],
        sealAt: null,
        draw(mesh, {rows}) {
            mesh.box(0, 0, 0, 2.5, 0.06, 0.9, ["oakDark", 5], {skip: "bottom", faces: {top: ["stone", 5.6]}})
            const aisles = standing(rows),
                step = 2.36 / Math.max(4, aisles.length),
                wide = Math.min(0.44, step * 0.82),
                post = Math.min(0.04, wide * 0.14),
                cloth = Math.min(0.18, step * 0.8)
            aisles.forEach((row, at) => {
                const share = row.share ?? row.value ?? 0,
                    fill = !(share > 0) ? 0 : share < 0.5 ? 1 : share < 0.9 ? 2 : 3,
                    isFull = fill === 3
                leaning(
                    mesh,
                    [(at - (aisles.length - 1) / 2) * step, 0.06, 0.26],
                    () => {
                        for (const side of [-1, 1]) mesh.box((side * wide) / 2, 0, 0, post, 0.74, 0.2, ["doorBlue", 5.4])
                        mesh.box(0, 0, -0.09, wide, 0.74, 0.02, ["doorBlue", 3])
                        for (let shelf = 0; shelf < 3; shelf++) {
                            mesh.box(0, shelf * 0.24, 0, wide, 0.035, 0.2, ["iron", 6.4])
                            if (shelf >= fill) continue
                            for (const [bin, side] of [-1, 1].entries())
                                mesh.box((side * wide) / 4.4, shelf * 0.24 + 0.035, 0.01, wide * 0.4, 0.15 - ((bin + shelf) % 2) * 0.025, 0.18, [isFull ? "clothRed" : (bin + shelf) % 2 ? "straw" : "roofOchre", 5.4]) // prettier-ignore
                        }
                        if (!isFull) return
                        // on a white field, so the red stands out of what is behind it without its color too
                        mesh.box(wide / 2, 0.74, 0, 0.03, 0.34, 0.03, ["oakDark", 5])
                        mesh.box(wide / 2 - (cloth + 0.04) / 2 - 0.01, 0.88, 0, cloth + 0.04, 0.2, 0.02, ["limewash", 6])
                        mesh.box(wide / 2 - (cloth + 0.04) / 2, 0.92, 0.012, cloth - 0.02, 0.12, 0.012, ["clothRed", 4.6])
                    },
                    0.5
                )
            })
        }
    }
}

/** Those of a balance, a trend, of pegs, a tray and a bell are looks-signs.mjs's, and the piles are looks-stack.mjs's and looks-desk.mjs's. */
export const LOOKS = {stack: {...stack, ...deskPiles}, amount, slips, flag, timeleft, progress, level, model, ...signs}
