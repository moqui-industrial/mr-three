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
// What is put up on boards: the job board with its slips, the signs with a number, and the bunting of a day. The boards and the posts stand
// there for everybody; the slips, the numbers and the bunting are the person's own. Letters are strokes, since the town has no texture to
// write on: a number is read from across the square, and what it is of is in its name and on its card.
import {LAMP} from "./palette.mjs"
import {plate, sheet, trestle} from "./marks.mjs"
import {meshOf, randomOf} from "./mesh.mjs"

// ---- figures ----

/** Each letter of a number as lines of points on a field 4 wide and 6 high. */
const O = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]] // prettier-ignore
const STROKES = {
    0: [O],
    1: [[[0.7, 4.7], [2.1, 6], [2.1, 0]]],
    2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [0, 0], [4, 0]]],
    3: [[[0, 5.2], [1, 6], [3, 6], [4, 5], [4, 4.1], [3, 3.2], [1.4, 3.2]], [[3, 3.2], [4, 2.2], [4, 1], [3, 0], [1, 0], [0, 0.8]]],
    4: [[[3.1, 0], [3.1, 6], [0, 1.9], [4, 1.9]]],
    5: [[[3.8, 6], [0.3, 6], [0.2, 3.4], [2.8, 3.6], [4, 2.6], [4, 1], [3, 0], [1, 0], [0, 0.8]]],
    6: [[[3.4, 6], [1.6, 5.6], [0, 3.4], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [0.2, 3.1]]],
    7: [[[0, 6], [4, 6], [1.4, 0]]],
    8: [[[1, 3.2], [0, 2.2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [3, 3.2], [1, 3.2], [0.2, 4.1], [0.2, 5.1], [1, 6], [3, 6], [3.8, 5.1], [3.8, 4.1], [3, 3.2]]],
    9: [[[0.6, 0], [2.4, 0.4], [4, 2.6], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3.6], [1, 2.6], [3.8, 2.9]]],
    "-": [[[0.6, 3], [3.4, 3]]],
    K: [[[0, 0], [0, 6]], [[4, 6], [0, 2.6]], [[1.4, 3.6], [4, 0]]],
    M: [[[0, 0], [0, 6], [2, 2.6], [4, 6], [4, 0]]],
    ".": [[[0.4, 0], [0.4, 0.5]]],
    ",": [[[0.6, 0.5], [0.2, -1]]]
} // prettier-ignore
const WIDTHS = {".": 0.8, ",": 0.8, 1: 2.8}
const widthOf = letter => WIDTHS[letter] ?? 4
/** The most letters a sign has room for. */
const LETTERS = 6

/** A number as a sign says it: whole where there is room, else in thousands or millions with the figure rounded; the card has it exactly. */
export function shortFigure(value) {
    if (!Number.isFinite(value)) return ""
    const size = Math.abs(value),
        [part, letter] = size >= 999500 ? [value / 1e6, "M"] : size >= 99999.5 ? [value / 1e3, "K"] : [value, ""]
    const places = letter ? (Math.abs(part) < 100 && letter === "M" ? 1 : 0) : Number.isInteger(value) || size >= 1000 ? 0 : 1,
        text = String(Number(part.toFixed(places)))
    return (text + letter).slice(0, LETTERS)
}

/** Writes about the middle of the plane that faces +z, `high` high and no wider than `wide`. */
export function writeFigure(mesh, text, {high, wide, paint = ["ink", 3], thick = 0.95}) {
    const letters = [...text].filter(letter => STROKES[letter]),
        long = letters.reduce((sum, letter) => sum + widthOf(letter) + 1.4, -1.4),
        size = Math.min(high / 6, wide / Math.max(long, 1))
    let left = (-long * size) / 2
    for (const letter of letters) {
        for (const line of STROKES[letter])
            for (let at = 1; at < line.length; at++) {
                const [a, b] = [line[at - 1], line[at]].map(([x, y]) => [left + x * size, (y - 3) * size]),
                    [dx, dy] = [b[0] - a[0], b[1] - a[1]],
                    far = Math.hypot(dx, dy),
                    // each stroke ends a little past its point, so that corners are closed
                    [ux, uy] = [(dx / far) * thick * size * 0.38, (dy / far) * thick * size * 0.38],
                    [nx, ny] = [(-dy / far) * thick * size * 0.5, (dx / far) * thick * size * 0.5]
                mesh.face(
                    [
                        [a[0] - ux + nx, a[1] - uy + ny, 0],
                        [a[0] - ux - nx, a[1] - uy - ny, 0],
                        [b[0] + ux - nx, b[1] + uy - ny, 0],
                        [b[0] + ux + nx, b[1] + uy + ny, 0]
                    ],
                    paint
                )
            }
        left += (widthOf(letter) + 1.4) * size
    }
}

// ---- the signs ----

/** The foot of a sign, which stands at its place whether or not one is up: a low block of stone with a socket. */
export const buildSignFoot = ({seed = 1} = {}) =>
    meshOf(mesh => {
        const random = randomOf(seed)
        mesh.box(0, 0, 0, 0.5, 0.3, 0.5, ["stone", 4], {skip: "bottom", chamfer: 0.05, random, uneven: 0.015})
        mesh.box(0, 0.3, 0, 0.2, 0.08, 0.2, ["iron", 4], {skip: "bottom"})
    })

/** A sign that is up, over its foot: a board with a number between two posts' heads, under a lamp. Without a number it has a ruled sheet. */
export function drawSign(mesh, {value} = {}) {
    mesh.box(0, 0.36, 0, 0.13, 1.1, 0.13, ["doorBlue", 3.6], {skip: "bottom"})
    mesh.box(0, 1.28, 0, 1.62, 1.02, 0.1, ["doorBlue", 3.6])
    mesh.gable(0, 2.3, 0, 1.86, 0.24, 0.42, ["roofOchre", 4.6], {ends: ["oakDark", 4], skip: ""})
    for (const turn of [0, Math.PI])
        mesh.at(0, 0, 0, turn, () => {
            mesh.panel(-0.72, 0.72, 1.36, 2.22, 0.056, ["paper", 6])
            mesh.group(() => {
                if (value == null) {
                    mesh.translate(0, 1.42, 0.06)
                    sheet(mesh, 1.2, 0.74, {thick: 0.004, lines: [0.9, 0.6, 0.8]})
                } else {
                    mesh.translate(0, 1.8, 0.062)
                    writeFigure(mesh, shortFigure(value), {high: 0.56, wide: 1.26})
                }
            })
        })
    for (const x of [-0.66, 0.66]) mesh.box(x, 1.08, 0, 0.1, 0.2, 0.12, LAMP)
}

/** What throws the shadow of a sign that is up. */
export function shadeSign(mesh) {
    mesh.box(0, 0.3, 0, 0.13, 1, 0.13, ["ink", 0], {skip: "top bottom"})
    mesh.box(0, 1.28, 0, 1.7, 1.2, 0.2, ["ink", 0])
}

// ---- the job board ----

export const BOARD = {wide: 2.5, low: 0.72, high: 1.42}
/** The job board without its slips: wider than the notice board, with a slate roof, eight hooks and a hand at its head. */
export function buildJobBoard({seed = 1} = {}) {
    const random = randomOf(seed),
        {wide, low, high} = BOARD
    return meshOf(mesh => {
        for (const x of [-1, 1]) {
            mesh.box((x * wide) / 2, 0, 0, 0.16, 2.62, 0.16, ["oakDark", 4], {skip: "bottom top"})
            mesh.box((x * wide) / 2, 0, 0, 0.32, 0.2, 0.34, ["stone", 4], {skip: "bottom"})
        }
        mesh.box(0, low, 0, wide - 0.1, high, 0.1, ["oak", 3.4], {faces: {front: ["riverGreen", 3.4], back: ["riverGreen", 3]}})
        for (const y of [low - 0.06, low + high]) mesh.box(0, y, 0, wide + 0.06, 0.1, 0.2, ["oakDark", 5])
        for (const {x, y} of PEGS) mesh.box(x, y + 0.02, 0.08, 0.05, 0.05, 0.07, ["brass", 5], {skip: "back"})
        // the tools of whoever takes one, over the slips
        mesh.group(() => {
            mesh.translate(0, low + high + 0.33, 0.02)
            for (const way of [-1, 1])
                mesh.group(() => {
                    mesh.rotateZ(way * 0.72)
                    mesh.box(0, -0.26, 0, 0.06, 0.5, 0.05, ["oak", 5])
                    if (way < 0) mesh.box(0, 0.18, 0, 0.26, 0.13, 0.1, ["iron", 5])
                    else mesh.box(0, 0.2, 0, 0.17, 0.17, 0.06, ["iron", 6])
                })
        })
        for (const way of [-1, 1])
            for (let slate = 0; slate < 5; slate++) {
                const [a, b] = [-1.5 + slate * 0.6, -0.9 + slate * 0.6],
                    slope = [[a, 2.66, way * 0.5], [b, 2.66, way * 0.5], [b, 3.02, 0], [a, 3.02, 0]] // prettier-ignore
                mesh.faceTo(slope, [0, 1, 0], ["roofSlate", 4 + random.around(0, 0.8)])
                mesh.faceTo(slope, [0, -1, 0], ["oakDark", 3])
            }
    })
}
/** Where a slip hangs: two rows of four. */
const PEGS = Array.from({length: 8}, (_, at) => ({
    x: -0.87 + (at % 4) * 0.58,
    y: BOARD.low + BOARD.high - 0.16 - (at >> 2) * 0.68
}))

/** The slips on the job board, one for each record: what is late has a red seal, and with more than there is room for a sheaf hangs beside.
 *  Where one of its lists could not be read the folded trestle stands beside them. */
export function drawSlips(mesh, {lists = [], slips = [], more = 0} = {}) {
    slips.slice(0, PEGS.length).forEach(({late}, at) =>
        mesh.group(() => {
            const {x, y} = PEGS[at]
            mesh.translate(x, y - 0.52, 0.085).rotateZ(((at * 3) % 5) * 0.025 - 0.05)
            sheet(mesh, 0.44, 0.54, {
                role: at % 3 === 1 ? "straw" : "paper",
                shade: at % 3 === 1 ? 6 : 5.6,
                lines: [0.9, 0.55, 0.8].slice(at % 2),
                thick: 0.02
            })
            if (late) mesh.at(0.12, 0.1, 0.02, 0, () => plate(mesh, 0.085, 0.02, ["clothRed", 4.6], {sides: 8}))
        })
    )
    if (more > 0)
        mesh.at(BOARD.wide / 2 + 0.05, 0.95, 0.16, 0.2, () => {
            for (let page = 0; page < 3; page++) mesh.at(0, page * 0.02, page * 0.03, page * 0.08, () => sheet(mesh, 0.36, 0.5))
        })
    if (lists.some(({state}) => state === "failed")) mesh.at(BOARD.wide / 2 + 0.75, 0, 0.2, -0.25, () => trestle(mesh, [1, 1]))
}

// ---- the bunting ----

const COLORS = [["clothRed", 5], ["paper", 6], ["clothBlue", 5], ["ochre", 5.4]] // prettier-ignore
/** Bunting along lines from point to point, each hanging a little: pointed flags for an event, and for a holiday round lanterns by turns with
 *  swallow-tailed flags. */
export function drawBunting(mesh, lines, isHoliday = false) {
    for (const [from, to] of lines) {
        const far = Math.hypot(to[0] - from[0], to[2] - from[2]),
            count = Math.max(4, Math.round(far / (isHoliday ? 1.1 : 0.85))),
            sag = far * 0.04,
            spot = part => [
                from[0] + (to[0] - from[0]) * part,
                from[1] + (to[1] - from[1]) * part - sag * 4 * part * (1 - part),
                from[2] + (to[2] - from[2]) * part
            ],
            turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0])
        for (let at = 0; at < count; at++) {
            const [a, b] = [spot(at / count), spot((at + 1) / count)],
                middle = [0, 1, 2].map(axis => (a[axis] + b[axis]) / 2)
            mesh.beam(a, b, 0.035, 0.035, ["straw", 3], {skip: "top bottom back"})
            const paint = COLORS[at % COLORS.length]
            mesh.at(...middle, turn, () => {
                if (isHoliday && at % 2)
                    mesh.lathe([[0.05, -0.46], [0.2, -0.27], [0.05, -0.06]], 5, [at % 4 === 1 ? "ochre" : "paper", 6], {top: false}) // prettier-ignore
                else {
                    const [w, h] = isHoliday ? [0.2, 0.56] : [0.24, 0.52],
                        flag = isHoliday
                            ? [[-w, 0, 0], [-w, -h, 0], [0, -h * 0.62, 0], [w, -h, 0], [w, 0, 0]] // prettier-ignore
                            : [[-w, 0, 0], [0, -h, 0], [w, 0, 0]] // prettier-ignore
                    // a swallow's tail is two pointed halves
                    const parts = isHoliday ? [[flag[0], flag[1], flag[2]], [flag[0], flag[2], flag[4]], [flag[4], flag[2], flag[3]]] : [flag] // prettier-ignore
                    for (const part of parts) {
                        mesh.faceTo(part, [0, 0, 1], paint)
                        mesh.faceTo(part, [0, 0, -1], [paint[0], paint[1] - 1])
                    }
                }
            })
        }
    }
}
