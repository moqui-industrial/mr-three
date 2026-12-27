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
// Whether a click is the second of a double one. The page and the picture move as a thing is chosen, so by the second click another thing may
// lie under the pointer: what was meant is the first one's. A drawing asks this in place of listening for a double click, which comes too
// late for that, and not in every browser for a finger.

/** Milliseconds, and pixels, in which a second click makes a double one. */
const SOON = 450,
    NEAR = 10

let last = null

/** The thing of the first click where this one, on `id`, is the second of a double click, else "". */
export function firstOf(id, {timeStamp: at, clientX: x, clientY: y}) {
    const first = last
    last = null
    if (first && at - first.at < SOON && Math.hypot(x - first.x, y - first.y) < NEAR) return first.id
    if (id) last = {id, at, x, y}
    return ""
}
