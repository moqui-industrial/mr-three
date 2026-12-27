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
// What a person chose about being seen in the village and how they look there, in one place: the pages, the settings and the admission to a place
// (Presence.js) read it here, and store#Presence keeps it. Nobody is shown who has not said so.

// hemp: mr-three:outline/VillageSettings
/** all: with their place, in the houses too. town: in the streets alone. none: nowhere. */
const SHOWN = ["all", "town", "none"]
/** The person's own preference. One that a group or the server has for everybody is nobody's choice, so getPreference is not asked. */
const own = preferenceKey =>
    ec.entity.find("moqui.security.UserPreference").condition({userId: ec.user.userId, preferenceKey}).disableAuthz().one()
        ?.preferenceValue

/** What they chose: `shown`, one of SHOWN or "" where they have not been asked, and `figure`, their look or {} for by chance. The shell writes a
 *  preference with whatever text it is sent, so each is read against what there is to choose. */
function chosen() {
    const shown = own("THREE_SHOWN"),
        text = own("THREE_FIGURE")
    let given = null
    try {
        given = text && JSON.parse(text)
    } catch (error) {
        // no look is chosen by it
    }
    const {lookOf} = ec.resource.script("component://mr-three/script/Figures.js")
    return {shown: SHOWN.includes(shown) ? shown : "", figure: given ? lookOf(given) : {}}
}

/** Whether a choice shows them in a place, a street or a house. */
const isShownIn = (shown, isStreet) => shown === "all" || (shown === "town" && isStreet)

;({SHOWN, chosen, isShownIn})
