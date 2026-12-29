/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// How a text of the town is said to the user: as their look calls it (`words` of a theme pack, Themes.js), and in their language. For what the village itself
// says, on the page, in the directory and in the terminal. What an app answers is not said so, as it is kept for more than one look; nor is what is sent to
// others or kept: between people a house goes by its id, and each reads their own name of it.

// hemp: mr-three:outline/VillageSettings
/** The words of a person in a world, for as long as this script is, which is one request. */
const tables = {}

/** A key as it reads: a word that has another sense elsewhere is asked for as "Gate##Town", and a look names it "Gate". */
const plain = text => String(text).replace(/##\w+$/, "")
/** The text for the user; the world is the one it is of. */
function say(text, worldId) {
    if (!text) return text
    const key = `${worldId} ${ec.user.userId}`,
        table = (tables[key] ||= ec.resource.script("component://mr-three/script/Themes.js").wordsFor(worldId))
    const known = [text, plain(text)].find(one => Object.hasOwn(table, one))
    return ec.l10n.localize(known === undefined ? text : table[known])
}
/** The same for a text with places in it, such as "Others: ${count}". Only these are filled: a look has its own words for the sentence, and nothing in them
 *  is run. */
const fill = (text, values, worldId) =>
    String(say(text, worldId)).replace(/\$\{(\w+)\}/g, (whole, name) =>
        Object.hasOwn(values, name) ? String(values[name] ?? "") : whole
    )
/** To be asked anew: the user has chosen another look, or an administrator another pack. */
const forget = () => Object.keys(tables).forEach(key => delete tables[key])

;({say, fill, forget})
