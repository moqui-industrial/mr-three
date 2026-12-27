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
// The figure preset's checked view: how someone looks in the village, for the picture beside what they choose in Settings. The view is
// {look: {part: id}}, ids of kits/figures.json; what is no plain word is left out, and the picture takes the first there is.
const WORD = /^[a-z][a-z0-9]{0,15}$/

export function read(raw) {
    const given = raw.look && typeof raw.look === "object" ? raw.look : {}
    return {
        look: Object.fromEntries(
            Object.entries(given).filter(([part, id]) => WORD.test(part) && typeof id === "string" && WORD.test(id))
        )
    }
}
// there is nothing in it to be chosen: what they choose is beside it
export const said = () => null
