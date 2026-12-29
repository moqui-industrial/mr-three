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
// What an administrator of the village (THREE_WORLD_ADMIN) says of the town: the signs that are up, and what is usual of a pile. What may be chosen
// is read as the app it is of, so nobody binds a sign to a dashboard they may not read themselves.

// hemp: mr-three:outline/VillageSigns
const {find, checkedCall: call, nowMillis, toMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const {ask} = ec.resource.script(THREE + "Space.js")
const {amountsOf} = ec.resource.script(THREE + "Normals.js")
const town = ec.resource.script("component://mr-three/script/Town.js")
const L = text => ec.l10n.localize(text)
const say = (text, values) => ec.resource.expand(L(text), "", values)
const PERMISSION = "THREE_WORLD_ADMIN",
    SIGN = "ironstone.three.WorldSign",
    NORMAL = "ironstone.three.WorldSourceNormal"
/** The most that can be said to be usual of a pile. */
const MOST = 1000000
/** The longest title there is room for on a sign's card. */
const TITLE = 60

const mayAdmin = () => ec.user.hasPermission(PERMISSION)
/** Refuses whoever is not one, worded and marked as the framework's own refusal (403 in a request). */
function check(what) {
    if (mayAdmin()) return
    const refusal = new Error(`User ${ec.user.userId || "[No User]"} is not authorized for ${what}: it takes ${PERMISSION}`)
    refusal.moquiErrorKind = "Unauthorized"
    throw refusal
}
const refuse = (text, values) => {
    ec.message.addError(values ? say(text, values) : L(text))
    return null
}
const list = (sourceId, field) => Array.from(ask(sourceId)?.[field] || [])

// ----- The signs -----

const places = () =>
    Array.from(town.layout().objects || [])
        .filter(({kind}) => kind === "sign")
        .map(({id, title}) => ({placeId: id, title: L(title)}))
/** The panels the administrator may read, each by one key, as a drop-down sends one value. */
const panels = () =>
    list("insights.street.panels", "panels").map(panel => ({
        ...panel,
        panelKey: `${panel.definitionId}/${panel.panelId}`,
        text: `${panel.title}: ${panel.panelTitle}`
    }))

function signs() {
    check("the signs of the town")
    const now = nowMillis(),
        offered = panels(),
        titles = new Map(places().map(({placeId, title}) => [placeId, title]))
    const stateOf = ({fromDate, thruDate}) =>
        thruDate && toMillis(thruDate) <= now ? "down" : toMillis(fromDate) > now ? "later" : "up"
    const words = {up: L("Up##Town"), later: L("Goes up later"), down: L("Taken down")}
    return {
        signs: Array.from(find(SIGN).orderBy("placeId,-fromDate").list(), row => {
            const {worldSignId, placeId, definitionId, panelId, title, fromDate, thruDate} = row,
                panelKey = `${definitionId}/${panelId}`,
                // one of a dashboard that is gone, or that this administrator may not read, is called by its id
                panelText = offered.find(panel => panel.panelKey === panelKey)?.text || panelKey,
                state = stateOf(row)
            return {
                worldSignId,
                placeId,
                definitionId,
                panelId,
                panelKey,
                title,
                fromDate,
                thruDate,
                state,
                stateText: words[state],
                placeTitle: titles.get(placeId) || placeId,
                panelText,
                signName: title || panelText
            }
        }),
        places: places(),
        panels: offered
    }
}

function storeSign({worldSignId, placeId, panelKey, title, fromDate, thruDate}) {
    check("the signs of the town")
    const was = worldSignId ? find(SIGN).condition({worldSignId}).one() : null
    if (worldSignId && !was) return refuse("That sign is not there any more")
    if (!places().some(place => place.placeId === placeId)) return refuse("Choose a place for the sign")
    const isKept = was && panelKey === `${was.definitionId}/${was.panelId}`,
        panel = isKept ? was : panels().find(each => each.panelKey === panelKey)
    if (!panel) return refuse("Choose a panel with a number, of a dashboard you may read")
    const name = String(title || "").trim()
    if (name.length > TITLE) return refuse("A sign has room for a title of ${count} characters", {count: TITLE})
    const from = toMillis(fromDate || was?.fromDate) ?? nowMillis(),
        thru = toMillis(thruDate)
    if (thru && thru <= from) return refuse("A sign comes down after it goes up")
    const other = Array.from(find(SIGN).condition({placeId}).list()).find(
        row =>
            row.worldSignId !== worldSignId &&
            (!thru || toMillis(row.fromDate) < thru) &&
            (!row.thruDate || toMillis(row.thruDate) > from)
    )
    if (other) return refuse("There is a sign at that place then: take it down, or choose another place or time")
    const values = {
        placeId,
        definitionId: panel.definitionId,
        panelId: panel.panelId,
        title: name || null,
        fromDate: from,
        thruDate: thru
    }
    if (was) {
        call(`update#${SIGN}`, {worldSignId, ...values})
        return worldSignId
    }
    return call(`create#${SIGN}`, values).worldSignId
}

/** Takes a sign down, now; one that was not up yet is gone. */
function endSign({worldSignId}) {
    check("the signs of the town")
    const sign = find(SIGN)
            .condition({worldSignId: worldSignId || "_NA_"})
            .one(),
        now = nowMillis()
    if (!sign) return refuse("That sign is not there any more")
    if (toMillis(sign.fromDate) > now) call(`delete#${SIGN}`, {worldSignId})
    else if (!sign.thruDate || toMillis(sign.thruDate) > now) call(`update#${SIGN}`, {worldSignId, thruDate: now})
    return worldSignId
}

// ----- What is usual -----

/** What is piled up by its number, in the street and in the rooms, each by one key; `scope` is what it is counted in, one facility or one
 *  organization, or null for what is counted over all that the person sees. */
function piles() {
    const {known} = ec.resource.script(THREE + "StreetSources.js"),
        {kinds} = ec.resource.script(THREE + "RoomSources.js"),
        {labelOf} = ec.resource.script("component://mr-three/script/Room.js"),
        optionOf = (appName, readingKey, text, scope) => ({
            appName,
            readingKey,
            readingId: `${appName}/${readingKey}`,
            text,
            scope
        })
    const rooms = Array.from(town.layout().houses)
        .filter(({app}) => app)
        .flatMap(({id, app, title}) => {
            const read = kinds(app)
            return (town.room(id)?.json.decorations || [])
                .filter(({kind, reading}) => kind === "stack" && read[reading])
                .map(({reading}) =>
                    optionOf(app.toLowerCase(), reading, `${L(title)}: ${labelOf(app, reading)}`, read[reading].scope)
                )
        })
    const carts = known().map(({appName, readingKey, label, scope}) =>
        optionOf(appName, readingKey, `${L("Handcart")}: ${label}`, scope)
    )
    // a count that a room has as well is the cart's: what is usual of it goes for both
    return [...carts, ...rooms.filter(({readingId}) => !carts.some(cart => cart.readingId === readingId))]
}
/** By what a pile is counted in, those of it that are the administrator's: each its id and name. */
const scopes = {
    facility: () => list("warehouse.street.facilities", "facilities").map(({facilityId, text}) => ({scopeId: facilityId, text})),
    organization: () =>
        Array.from(call("mantle.party.PartyServices.setup#UserOrganizationInfo").userOrgList || [], row => ({
            scopeId: row.partyId,
            text: row.organizationName || row.partyId
        }))
}

/** The facilities or the organizations that what is usual of a pile can be said for; none for one that is counted over all of them. */
function scopesOf({readingId}) {
    check("what is usual in the town")
    return scopes[piles().find(each => each.readingId === readingId)?.scope]?.() || []
}

function normals() {
    check("what is usual in the town")
    const offered = piles(),
        named = [...scopes.facility(), ...scopes.organization()]
    return {
        normals: Array.from(find(NORMAL).orderBy("appName,readingKey").list(), row => {
            const {worldSourceNormalId, appName, readingKey, facilityId, organizationPartyId} = row,
                // one that cannot be read is there to be changed or removed
                {low = null, high = null} = amountsOf(row) || {},
                readingId = `${appName}/${readingKey}`,
                scopeId = facilityId || organizationPartyId || null
            return {
                worldSourceNormalId,
                readingId,
                scopeId,
                lowValue: low,
                highValue: high,
                readingText: offered.find(each => each.readingId === readingId)?.text || readingId,
                scopeText: scopeId ? named.find(each => each.scopeId === scopeId)?.text || scopeId : L("Everywhere")
            }
        }),
        piles: offered
    }
}

function storeNormal({worldSourceNormalId, readingId, scopeId, lowValue, highValue}) {
    check("what is usual in the town")
    const was = worldSourceNormalId ? find(NORMAL).condition({worldSourceNormalId}).one() : null
    if (worldSourceNormalId && !was) return refuse("That is not there any more")
    const pile = piles().find(each => each.readingId === readingId)
    if (!pile) return refuse("Choose what is piled up")
    const field = {facility: "facilityId", organization: "organizationPartyId"}[pile.scope]
    if (scopeId && !field) return refuse("That is counted over all of it: say what is usual everywhere")
    if (scopeId && scopeId !== was?.[field] && !scopes[pile.scope]().some(each => each.scopeId === scopeId))
        return refuse(pile.scope === "facility" ? "Choose a facility of yours" : "Choose an organization of yours")
    const [low, high] = [lowValue, highValue].map(Number)
    if (![low, high].every(value => Number.isInteger(value) && value >= 1 && value <= MOST) || low > high)
        return refuse("Give two whole numbers from 1 to ${most}, the lower one first", {most: ec.l10n.format(MOST, "#,##0")})
    const scope = {facilityId: null, organizationPartyId: null, ...(scopeId ? {[field]: scopeId} : {})},
        {appName, readingKey} = pile,
        same = Array.from(find(NORMAL).condition({appName, readingKey}).list()).find(
            row =>
                row.worldSourceNormalId !== worldSourceNormalId &&
                (row.facilityId || null) === scope.facilityId &&
                (row.organizationPartyId || null) === scope.organizationPartyId
        )
    if (same) return refuse("What is usual of that is given there already")
    const values = {appName, readingKey, ...scope, lowValue: low, highValue: high}
    if (was) {
        call(`update#${NORMAL}`, {worldSourceNormalId, ...values})
        return worldSourceNormalId
    }
    return call(`create#${NORMAL}`, values).worldSourceNormalId
}

function deleteNormal({worldSourceNormalId}) {
    check("what is usual in the town")
    if (worldSourceNormalId && find(NORMAL).condition({worldSourceNormalId}).one())
        call(`delete#${NORMAL}`, {worldSourceNormalId})
    return worldSourceNormalId
}

;({mayAdmin, check, signs, storeSign, endSign, normals, scopesOf, storeNormal, deleteNormal})
