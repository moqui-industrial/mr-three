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
// A box that is packed step by step: where the pieces stand in the picture, what is seen of each, and what is said of a step. Pure
// numbers in metres, checked without drawing. The box stands with its length from left to right (x) and its front toward +z; a view
// has a piece's place along the length, along the width from the back, and up.
import {meshOf} from "./mesh.mjs"
import {axesOf, meets, positionOf} from "./orbit.mjs"

/** Seen from so high that one looks into the box, a little from its right. */
export const LOOK = {yaw: 0.42, pitch: 0.66}
/** One for each product, in the order they come in, told apart by how light they are as well, and none like the
 * cardboard. The numbers tell the pieces apart. */
export const COLORS = ["#3F6FA8", "#C6D26A", "#8C4A5E", "#6FB3A8", "#5B5F73", "#E79BB0", "#57793E", "#B9A3D0"]
/** What the pieces that are in already fade to, the edges of all and the color of the step's own piece's. */
export const PAINT = {faded: "#DCD5C7", edge: "#4A3A2A", lit: "#FF7A00"}
/** How much of its color a piece keeps once it is in. */
export const KEEPS = 0.42

const board = shade => ["roofOchre", shade]

/** Where everything stands: {box: {min, max}, blocks: [{id, step, color, min, max}]}. */
export function standPieces({box, items}) {
    const labels = [...new Set(items.map(({label}) => label))]
    return {
        box: {min: [0, 0, 0], max: [box.size[0], box.size[2], box.size[1]]},
        blocks: items.map(({id, step, label, at: [x, back, up], size: [across, deep, high]}) => ({
            id,
            step,
            color: COLORS[labels.indexOf(label) % COLORS.length],
            min: [x, up, back],
            max: [x + across, up + high, back + deep]
        }))
    }
}

/** The box without its lid, as arrays: only its inner sides are drawn, so the sides toward the viewer are never in the way. */
export function openBox({max: [x, y, z]}) {
    return meshOf(mesh => {
        const wall = (points, shade) => mesh.face(points, board(shade))
        wall([[0, 0, z], [x, 0, z], [x, 0, 0], [0, 0, 0]], 5) // prettier-ignore
        wall([[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0]], 6) // prettier-ignore
        wall([[x, 0, z], [0, 0, z], [0, y, z], [x, y, z]], 6) // prettier-ignore
        wall([[0, 0, z], [0, 0, 0], [0, y, 0], [0, y, z]], 6) // prettier-ignore
        wall([[x, 0, 0], [x, 0, z], [x, y, z], [x, y, 0]], 6) // prettier-ignore
    })
}

/** The twelve edges of a block as thin bars {min, max}. */
export function edgesOf({min, max}, thick) {
    const half = thick / 2
    return [0, 1, 2].flatMap(along => {
        const [a, b] = [(along + 1) % 3, (along + 2) % 3]
        return [0, 1, 2, 3].map(corner => {
            const [low, high] = [[], []]
            low[along] = min[along] - half
            high[along] = max[along] + half
            for (const [axis, bit] of [
                [a, 1],
                [b, 2]
            ]) {
                // prettier-ignore
                const at = corner & bit ? max[axis] : min[axis]
                low[axis] = at - half
                high[axis] = at + half
            }
            return {min: low, max: high}
        })
    })
}

/** The pieces that are in at a step. The last step but one is the last piece's; at the last all are in and none is lit. */
export const shownAt = (blocks, step) => blocks.filter(block => block.step <= step)

// where on a side a number may be when its middle is hidden, as parts of its two lengths
const PARTS = [0.5, 0.15, 0.85]
const SPOTS = PARTS.flatMap(a => PARTS.map(b => [a, b]))

/**
 * A place on each block for its number, or null for one that is hidden: the middle of its top, of its front or of the side that is
 * turned to the camera, the first that is seen, and where none is, another place on them in the same order.
 */
export function facesOf(blocks, camera) {
    const from = positionOf(camera)
    const {forward} = axesOf(camera)
    return blocks.map(block => {
        const {min, max} = block
        const side = axis => (forward[axis] < 0 ? max[axis] : min[axis])
        const along = (axis, part) => min[axis] + part * (max[axis] - min[axis])
        const sides = [
            (a, b) => [along(0, a), max[1], along(2, b)],
            (a, b) => [along(0, a), along(1, b), side(2)],
            (a, b) => [side(0), along(1, a), along(2, b)]
        ]
        const points = [...sides.map(at => at(0.5, 0.5)), ...sides.flatMap(at => SPOTS.map(spot => at(...spot)))]
        const seen = points.find(point => {
            const way = point.map((value, axis) => value - from[axis])
            return blocks.every(other => other === block || meets({from, way}, other) > 1 - 1e-6)
        })
        return seen || null
    })
}
