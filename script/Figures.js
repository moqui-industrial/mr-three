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
// How someone may look in the village, on the server: what there is to choose, threestatic/kits/figures.json, which the browser reads too. A look is
// ids of that file and nothing else, so no word of anybody's own goes to others by it. What the user chose is Seen.js' to read and
// store#Presence's to keep; who leaves it to chance looks by the random id of their visit, never by who they are (js/pure/figures.mjs, lookOf).

const PARTS = ["body", "coat", "skin", "hair", "hat", "cloak"]
const choices = () => JSON.parse(ec.resource.getLocationText("component://mr-three/screen/threestatic/kits/figures.json"))

/** Of what is given only what there is to choose: {part: id}, every part of it, or {} where one is missing or is none of the choices. */
function lookOf(given) {
    const all = choices(),
        look = Object.fromEntries(PARTS.map(part => [part, given && typeof given === "object" ? given[part] : null]))
    return PARTS.every(part => all[part].some(({id}) => id === look[part])) ? look : {}
}

;({PARTS, choices, lookOf})
