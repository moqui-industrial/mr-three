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
const town = ec.resource.script("component://mr-three/script/Town.js")
const L = text => ec.l10n.localize(text)
const say = (text, values) => ec.resource.expand(L(text), "", values)
const PERMISSION = "THREE_WORLD_ADMIN",
    SIGN = "ironstone.three.WorldSign",
    NORMAL = "ironstone.three.WorldSourceNormal"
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
    const words = {up: L("Up"), later: L("Goes up later"), down: L("Taken down")}
    return {
        signs: Array.from(find(SIGN).orderBy("placeId,-fromDate").list(), row => {
            const {worldSignId, placeId, definitionId, panelId, title, fromDate, thruDate} = row,
                panelKey = `${definitionId}/${panelId}`,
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
                // one of a dashboard that is gone, or that this administrator may not read, is called by its id
                panelText: offered.find(panel => panel.panelKey === panelKey)?.text || panelKey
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

/** What is piled up by its number, in the street and in the rooms, each by one key. */
function piles() {
    const {known} = ec.resource.script(THREE + "StreetSources.js"),
        optionOf = (appName, readingKey, text) => ({appName, readingKey, readingId: `${appName}/${readingKey}`, text})
    const rooms = Array.from(town.layout().houses)
        .filter(({app}) => app)
        .flatMap(({id, app, title}) => {
            const room = town.room(id)?.json,
                stationOf = station => (room.stations || []).find(each => each.id === station)
            return (room?.decorations || [])
                .filter(({kind, reading}) => kind === "stack" && reading)
                .map(({reading, station}) =>
                    optionOf(app.toLowerCase(), reading, `${L(title)}: ${L(stationOf(station)?.title || station)} (${reading})`)
                )
        })
    return [
        ...known().map(({appName, readingKey, label}) => optionOf(appName, readingKey, `${L("Handcart")}: ${label}`)),
        ...rooms
    ]
}
const facilities = () => list("warehouse.street.facilities", "facilities")
const organizations = () =>
    Array.from(call("mantle.party.PartyServices.setup#UserOrganizationInfo").userOrgList || [], row => ({
        organizationPartyId: row.partyId,
        text: row.organizationName || row.partyId
    }))

function normals() {
    check("what is usual in the town")
    const offered = piles(),
        ofFacilities = facilities(),
        ofOrganizations = organizations()
    return {
        normals: Array.from(find(NORMAL).orderBy("appName,readingKey").list(), row => {
            const {worldSourceNormalId, appName, readingKey, facilityId, organizationPartyId, lowValue, highValue} = row,
                readingId = `${appName}/${readingKey}`
            return {
                worldSourceNormalId,
                readingId,
                facilityId,
                organizationPartyId,
                lowValue: Number(lowValue),
                highValue: Number(highValue),
                readingText: offered.find(each => each.readingId === readingId)?.text || readingId,
                scopeText: facilityId
                    ? ofFacilities.find(each => each.facilityId === facilityId)?.text || facilityId
                    : organizationPartyId
                      ? ofOrganizations.find(each => each.organizationPartyId === organizationPartyId)?.text ||
                        organizationPartyId
                      : L("Everywhere")
            }
        }),
        piles: offered,
        facilities: ofFacilities,
        organizations: ofOrganizations
    }
}

function storeNormal({worldSourceNormalId, readingId, facilityId, organizationPartyId, lowValue, highValue}) {
    check("what is usual in the town")
    const was = worldSourceNormalId ? find(NORMAL).condition({worldSourceNormalId}).one() : null
    if (worldSourceNormalId && !was) return refuse("That is not there any more")
    const pile = piles().find(each => each.readingId === readingId)
    if (!pile) return refuse("Choose what is piled up")
    if (facilityId && organizationPartyId) return refuse("Choose a facility or an organization, not both")
    if (facilityId && facilityId !== was?.facilityId && !facilities().some(each => each.facilityId === facilityId))
        return refuse("Choose a facility of yours")
    if (
        organizationPartyId &&
        organizationPartyId !== was?.organizationPartyId &&
        !organizations().some(each => each.organizationPartyId === organizationPartyId)
    )
        return refuse("Choose an organization of yours")
    const [low, high] = [lowValue, highValue].map(Number)
    if (![low, high].every(value => Number.isInteger(value) && value >= 1) || low > high)
        return refuse("Give two whole numbers from 1 on, the lower one first")
    const scope = {facilityId: facilityId || null, organizationPartyId: organizationPartyId || null},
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

;({mayAdmin, check, signs, storeSign, endSign, normals, storeNormal, deleteNormal})
