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
// What of the town can stand between a view and a person, as boxes from the layout alone: {id, min, max, isOpen?}. The camera keeps out of
// them, goes only past what is open, and what is in the way fades by its id (camera.mjs, town-stage.mjs). The houses are the stage's own.
import {stretchesOf} from "./layout.mjs"

/** What a tree is called there. */
export const treeId = ({at}) => "tree " + at.map(value => value.toFixed(1)).join(" ")

/** How high each thing of the street is that can be clicked, in metres, and by how much it is wider than its foot. */
export const TALL = {
    ...{"map-table": 1.2, swallow: 2, ceiba: 5, "notice-board": 2.6, fountain: 3.6},
    ...{handcart: 1.7, "job-board": 3, sign: 2.5, banner: 6.5, hourglass: 4, beacon: 4.6}
}
export const WIDER = {sign: 1}

/** Metres: half a wall, an arch with what is over it, and how far its leaves stand out on the side of the lesser coordinate. */
const WALL = 0.45,
    ARCH = 6,
    LEAVES = {out: 3.1, high: 3.9}

const around = ([x, z], half, low, high) => ({min: [x - half, low, z - half], max: [x + half, high, z + half]})
const crownOf = ({at, size, y = 0}, half) => around(at, half * size, y + 2.6 * size, y + 6.5 * size)

/** trees: those of the town (placeTrees); woods: those around it, among which nobody walks and the view may go; own: {blocks} by the id of
 *  a thing, where its builder says itself what is to be kept out of. */
export function blocksOf(town, {trees = [], woods = [], own = new Map()} = {}) {
    return [
        ...(town.walls || []).flatMap(wallBlocks),
        ...trees.map(tree => ({id: treeId(tree), ...crownOf(tree, 2.7)})),
        ...woods.map(tree => ({id: treeId(tree), isOpen: true, ...crownOf(tree, 2.9)})),
        // the two leaves of the gate stand open on the side of its front
        ...(town.houses || [])
            .filter(({gate}) => gate)
            .flatMap(({id, at: [x, z], gate, turn}) =>
                [-1, 1].map(side => {
                    const way = Math.cos(turn) < 0 ? -1 : 1,
                        [near, far] = [z, z + way * (gate / 2 + 0.6)]
                    return {
                        id,
                        isOpen: true,
                        min: [x + (side * gate) / 2 - 0.4, 0, Math.min(near, far)],
                        max: [x + (side * gate) / 2 + 0.4, 2.4, Math.max(near, far)]
                    }
                })
            ),
        ...(town.objects || []).flatMap(({id, kind, at}) => {
            if (own.get(id)?.blocks) return own.get(id).blocks.map(block => ({...(kind === "fountain" ? {id} : {}), ...block}))
            if (kind === "fountain") return {id, ...around(at, 2.1, 0, 4)}
            // its crown is wide, and people meet under it
            return kind === "ceiba" ? {id: treeId({at}), isOpen: true, ...around(at, 5.4, 4.6, 11.5)} : []
        })
    ]
}

/** What stands low and long before what is behind it: it fades where it hides the ground before the person too, not only them. */
function wallBlocks(wall) {
    const {height = 3} = wall
    return stretchesOf(wall).flatMap(({id, line, isUpright, arches}) => {
        const box = (a, b, top, out = WALL) => {
            // the leaves stand across the wall
            const less = isUpright ? [out, WALL] : [WALL, out]
            return {
                id,
                isLow: true,
                min: [Math.min(a[0], b[0]) - less[0], 0, Math.min(a[1], b[1]) - less[1]],
                max: [Math.max(a[0], b[0]) + WALL, top, Math.max(a[1], b[1]) + WALL]
            }
        }
        return [
            box(...line, height),
            ...arches.flatMap(({at: [x, z], width}) => {
                const half = width / 2 + 0.7,
                    ends = isUpright ? [[x, z - half], [x, z + half]] : [[x - half, z], [x + half, z]] // prettier-ignore
                return [box(...ends, ARCH), {...box(...ends, LEAVES.high, LEAVES.out), isOpen: true}]
            })
        ]
    })
}
