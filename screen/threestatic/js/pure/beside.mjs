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
// A product and the thing it is measured against, side by side at the same distance from who looks, so the picture compares them
// truly: where each stands, and what the camera frames. Pure numbers, as pure/box-view.mjs's.
import {axesOf} from "./orbit.mjs"

const LOOK = {yaw: 0.5, pitch: 0.28}
/** Room for the line of the thing's height, for the texts of the product's sides, and for the name under the thing. */
const INSETS = {left: 26, right: 58, top: 22, bottom: 50}
/** Pixels between the two, where the product's height is written. */
const BETWEEN = 86

const blockAt = ([x, z], [across, up, back]) => ({
    min: [x - across / 2, 0, z - back / 2],
    max: [x + across / 2, up, z + back / 2]
})

/**
 * {product, thing, look, insets}: the product, of size [across, back, up] in metres, as a block {min, max} over the origin, and
 * the thing, of size [across, up, back], as a block with its height at the product's left, or null when there is none.
 */
export function standBeside([across, back, up], thing, frame) {
    const product = blockAt([0, 0], [across, up, back])
    if (!thing) return {product, thing: null, look: LOOK, insets: {...INSETS, left: BETWEEN - 20}}
    const {right} = axesOf(LOOK)
    // how wide a block is in the picture
    const seen = (x, z) => x * Math.abs(right[0]) + z * Math.abs(right[2])
    const [productWide, thingWide] = [seen(across, back), seen(thing.size[0], thing.size[2])]
    // nearly the metres a pixel is once both fit
    const pixel = Math.max(
        (productWide + thingWide) / Math.max(40, frame.width - INSETS.left - INSETS.right - BETWEEN),
        Math.max(up, thing.size[1]) / Math.max(40, frame.height - INSETS.top - INSETS.bottom)
    )
    const away = (productWide + thingWide) / 2 + BETWEEN * pixel
    const stood = {height: thing.size[1], reach: thingWide / 2, ...blockAt([-right[0] * away, -right[2] * away], thing.size)}
    return {product, thing: stood, look: LOOK, insets: INSETS}
}
