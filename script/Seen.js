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
// What a person chose about being seen in the village, in one place: the pages, the settings and the admission to a place (Presence.js) read it
// here. Nobody is shown who has not said so.

// hemp: mr-three:outline/VillageSettings
/** all: with their place, in the houses too. town: in the streets alone. none: nowhere. */
const SHOWN = ["all", "town", "none"]
/** A name or a value of a look: one short plain word, none that every object of a script has, or a small number. How many of them there are at most. */
const WORD = /^[a-z][a-zA-Z0-9-]{0,23}$/,
    isWord = text => typeof text === "string" && WORD.test(text) && !(text in {}),
    MOST = 8

/** The person's own preference. One that a group or the server has for everybody is nobody's choice, so getPreference is not asked. */
const own = preferenceKey =>
    ec.entity.find("moqui.security.UserPreference").condition({userId: ec.user.userId, preferenceKey}).disableAuthz().one()
        ?.preferenceValue

/** A look as it is sent to others: of what was given only what has the form of one. It goes to every page near the person.
 *  No sentence and no markup gets through; a word that is no look does, and the page draws nothing for it. */
const figureOf = given =>
    Object.fromEntries(
        Object.entries(given && typeof given === "object" ? given : {})
            .filter(([name, value]) => isWord(name) && (Number.isInteger(value) ? value >= 0 && value < 100 : isWord(value)))
            .slice(0, MOST)
    )

/** What they chose: `shown`, one of SHOWN or "" where they have not been asked, and `figure`. The shell writes a preference with whatever text it is sent. */
function chosen() {
    const shown = own("THREE_SHOWN")
    let figure = {}
    try {
        figure = JSON.parse(own("THREE_FIGURE") || "{}")
    } catch (error) {
        // no look is chosen by it
    }
    return {shown: SHOWN.includes(shown) ? shown : "", figure: figureOf(figure)}
}

/** Whether a choice shows them in a place, a street or a house. */
const isShownIn = (shown, isStreet) => shown === "all" || (shown === "town" && isStreet)

;({SHOWN, chosen, figureOf, isShownIn})
