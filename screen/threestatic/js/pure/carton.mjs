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
// A shipping carton in cardboard, taped shut, built from its outside size alone. Flat pieces lie side by side and none over
// another, so nothing stands out of the size and nothing flickers; pieces that touch share their corners, so no gap shows. The
// bottom is left out: no viewer looks from below.
import {meshOf} from "./mesh.mjs"

const BOARD = "roofOchre"
const TAPE = ["oak", 5]
const SEAM = ["oak", 3]
const PRINT = ["oakDark", 5]

const spans = lines => lines.slice(1).map((line, at) => [lines[at], line])

/** A piece looking toward +z with corners along its straight sides as well: triangles around its middle. */
function rimmed(mesh, points, z, paint) {
    const middle = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
    points.forEach((point, at) =>
        mesh.face(
            [middle, point, points[(at + 1) % points.length]].map(([x, y]) => [x, y, z]),
            paint
        )
    )
}

/** The two arrows over a bar that say which way is up, in a long side's lower right corner. */
function markOf(length, height) {
    const mark = Math.min(length * 0.2, height * 0.34)
    const left = length / 2 - mark * 1.75
    const foot = mark * 0.4
    return {
        // the columns of an arrow: its stem between the two sides of its head
        arrows: [left, left + mark * 0.7].map(x => [x, x + mark * 0.17, x + mark * 0.33, x + mark * 0.5]),
        rows: [foot, ...[0.1, 0.2, 0.58, 1].map(part => foot + mark * part)]
    }
}

function longSide(mesh, length, height, z, {arrows, rows}) {
    const paint = [BOARD, 6]
    const across = [-length / 2, ...arrows.flat(), length / 2]
    spans([0, ...rows, height]).forEach(([y0, y1], row) =>
        spans(across).forEach(([x0, x1], column) => {
            const printed = column > 0 && column < 8,
                stem = column === 2 || column === 6
            // the heads of the arrows and the board over them follow
            if (row > 3 && printed && column !== 4) return
            mesh.panel(x0, x1, y0, y1, z, (row === 1 && printed) || (row === 3 && stem) ? PRINT : paint)
        })
    )
    const [head, top] = rows.slice(3)
    for (const [x0, x1, x2, x3] of arrows) {
        const tip = [(x0 + x3) / 2, top]
        const face = (points, color) =>
            mesh.face(
                points.map(([x, y]) => [x, y, z]),
                color
            )
        face([tip, [x0, head], [x1, head], [x2, head], [x3, head]], PRINT)
        face([[x0, top], [x0, head], tip], paint)
        face([tip, [x3, head], [x3, top]], paint)
        face([[x0, height], [x0, top], tip, [x3, top], [x3, height]], paint)
    }
}

/** An end, with the tape's end over its middle: strips are the lines of the tape and its seam, rows those of a long side. */
function shortSide(mesh, height, z, strips, rows, down) {
    const paint = [BOARD, 6]
    const [left, tapeLeft, , , tapeRight, right] = strips
    const upward = [0, ...rows, height]
    const upright = (x, ys) => ys.map(y => [x, y])
    rimmed(mesh, [...upright(tapeLeft, [0, down, height]), ...upright(left, upward.slice().reverse())], z, paint)
    rimmed(mesh, [...upright(right, upward), ...upright(tapeRight, [height, down, 0])], z, paint)
    mesh.panel(tapeLeft, tapeRight, 0, down, z, paint)
    const top = strips.slice(1, 5).map(x => [x, height])
    rimmed(mesh, [[tapeLeft, down], [tapeRight, down], ...top.reverse()], z, TAPE)
}

/**
 * A carton of a size [length, width, height]: length along x, width along z, its bottom on y = 0 and its middle over the
 * origin. It is built with its longest side as 1, which keeps the smallest box as exact as the largest. Answers {arrays,
 * scale}: scale is that side in metres.
 */
export function carton(size) {
    const scale = Math.max(...size)
    const [length, width, height] = size.map(side => side / scale)
    // tape is 5 cm wide, less on a small box, and wide enough to be seen on a very large one
    const tape = Math.min(Math.max(0.05 / scale, width * 0.07), width * 0.3)
    const seam = Math.min(tape * 0.08, width * 0.01)
    const strips = [-width / 2, -tape / 2, -seam / 2, seam / 2, tape / 2, width / 2]
    const down = height - Math.min(height * 0.36, tape * 1.3)
    const mark = markOf(length, height)
    const arrays = meshOf(mesh => {
        for (const turn of [0, Math.PI]) mesh.at(0, 0, 0, turn, () => longSide(mesh, length, height, width / 2, mark))
        for (const turn of [Math.PI / 2, -Math.PI / 2])
            mesh.at(0, 0, 0, turn, () => shortSide(mesh, height, length / 2, strips, mark.rows, down))
        // the top, laid flat: two flaps that meet under the tape. A long side's corners along it are the ends of its arrows
        mesh.group(() => {
            mesh.translate(0, height, 0).rotateX(-Math.PI / 2)
            const edge = [-length / 2, ...mark.arrows.flatMap(columns => [columns[0], columns[3]]), length / 2]
            // seen from above, the back flap is the front one turned half around
            const flap = (sign, paint) => {
                const points = [...edge.map(x => [x, -width / 2]), [length / 2, -tape / 2], [-length / 2, -tape / 2]]
                rimmed(
                    mesh,
                    points.map(([x, y]) => [x * sign, y * sign]),
                    0,
                    paint
                )
            }
            flap(1, [BOARD, 7])
            flap(-1, [BOARD, 6])
            spans(strips.slice(1, 5)).forEach(([y0, y1], at) =>
                mesh.panel(-length / 2, length / 2, y0, y1, 0, at === 1 ? SEAM : TAPE)
            )
        })
    })
    return {arrays, scale}
}
