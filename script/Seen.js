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

/** What draws the look of a person who leaves it to chance, {chance}: random, of nobody in particular, and the same at every door and in every tab
 *  of theirs until they are away for half a day. It is in no table, and each server has its own. */
function byChance() {
    const looks = ec.cache.getCache("mr-three.looks"),
        {userId} = ec.user
    if (!userId) return {}
    const known = looks.get(userId)
    // read again: of two pages that open at once the last one put holds
    if (!known) looks.put(userId, StringUtilities.getRandomString(12))
    return {chance: known || looks.get(userId)}
}

/** What they chose: `shown`, one of SHOWN or "" where they have not been asked, and `figure`, their look or {chance} for by chance. The shell writes a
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
    const look = given ? lookOf(given) : {}
    return {shown: SHOWN.includes(shown) ? shown : "", figure: look.body ? look : byChance()}
}

/** The name that is recorded for them here, or null where the first or the last is not: that of the party of their account and of nothing else, as nobody has
 *  confirmed that a contact with the same address is theirs. */
function recordedName() {
    const partyId = ec.user.userAccount?.partyId,
        {firstName, lastName} =
            (partyId && ec.entity.find("mantle.party.Person").condition("partyId", partyId).disableAuthz().one()) || {},
        [first, last] = [firstName, lastName].map(name => String(name ?? "").trim())
    return first && last ? ec.resource.script("component://mr-mantle/service/mantle/party/PartyNames.js").personName(first, null, last) : null // prettier-ignore
}
/** The name that everybody is told of a visitor, or null: only one that they chose to show themselves. */
const publicName = () => (own("THREE_SHOW_NAME") === "Y" ? recordedName() : null)

/** Whether a choice shows them in a place, a street or a house. */
const isShownIn = (shown, isStreet) => shown === "all" || (shown === "town" && isStreet)

;({SHOWN, chosen, isShownIn, recordedName, publicName})
