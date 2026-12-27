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
// How someone looks in the village, on the server: what there is to choose (threestatic/kits/figures.json, which the browser reads too) and what
// the user chose of it, the preference THREE_FIGURE. It holds ids of that file and nothing else, and is empty for who leaves it to
// chance: their figure then comes of the random id of their visit, never of who they are (js/pure/figures.mjs, lookOf).

const PARTS = ["body", "coat", "skin", "hair", "hat", "cloak"],
    KEY = "THREE_FIGURE"
const choices = () => JSON.parse(ec.resource.getLocationText("component://mr-three/screen/threestatic/kits/figures.json"))

/** Of what is given only what there is to choose: {part: id}, every part of it, or {} where one is missing or is none of the choices. */
function lookOf(given) {
    const all = choices(),
        look = Object.fromEntries(PARTS.map(part => [part, given && typeof given === "object" ? given[part] : null]))
    return PARTS.every(part => all[part].some(({id}) => id === look[part])) ? look : {}
}
/** The user's own choice, {} for none. The shell writes a preference with whatever text it is sent. */
function chosen() {
    try {
        return lookOf(JSON.parse(ec.user.getPreference(KEY) || "{}"))
    } catch (error) {
        return {}
    }
}
/** Keeps a look, or none at all; false where it is not one of those there are. */
function store(given) {
    const look = given ? lookOf(given) : {}
    if (given && !look.body) return false
    ec.user.setPreference(KEY, look.body ? JSON.stringify(look) : "")
    return true
}

;({PARTS, choices, chosen, store})
