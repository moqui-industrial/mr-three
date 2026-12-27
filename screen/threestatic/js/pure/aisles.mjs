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
// Which of a facility's aisles stand on the rack table of the barn: the drawing of it (looks.mjs) and its card (station.mjs) both ask this.

/** As many small racks as can still be told apart there. */
export const MOST = 12

const shareOf = ({share, value}) => share ?? value ?? -1

/** The rows of the aisles that have a small rack, in their own order: all of them, or of more than there is room for the fullest, so that each
 *  full one is there for as long as these are no more. */
export function standing(rows) {
    if (rows.length <= MOST) return rows
    const fullest = rows
        .map((row, at) => at)
        .sort((a, b) => shareOf(rows[b]) - shareOf(rows[a]) || a - b)
        .slice(0, MOST)
    return rows.filter((row, at) => fullest.includes(at))
}
