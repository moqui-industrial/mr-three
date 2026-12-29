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
// What the village asks the apps for: the baskets at the doors by house, what the stations of a room read, and for Street.js what
// stands in the street. Each source runs as the app that declares it (world-source), and one whose screen is not open to the user is not there:
// nothing is said of it, nor of its house.

// hemp: mr-three:outline/TownDirectory
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = text => ec.l10n.localize(text)
const HOOK = "world-source",
    PROVIDERS = "org.moqui.ui.ShellServices.get#Providers"
/** A source is named app.place.what: at the door is what waits for the person (DoorSources.js), in the room what its stations read
 *  (RoomSources.js), and on the street what the scene shows (Street.js). */
const AT_DOOR = /^\w+\.door\./,
    IN_ROOM = /^\w+\.room\./
const {keyIn} = ec.resource.script("component://mr-three/script/ModPatch.js")
const {withNormals} = ec.resource.script("component://mr-three/service/ironstone/three/Normals.js")
const roomSources = () => ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js")

/** The sources open to the user, each its sourceId and app, in their order. */
const open = () => Array.from(call(PROVIDERS, {hook: HOOK}).providerList || [])

/** What one source answers, `{failed: true}` for one that failed (the framework logs why), or null for one not open to the user. */
function ask(sourceId, parameters = {}) {
    const said = Array.from(ec.message.messageInfos || []),
        out = call("org.moqui.ui.ShellServices.call#Providers", {hook: HOOK, sourceId, parameters})
    // a find may tell the person on its own page how much it read; that is not for this one
    if (Array.from(ec.message.messageInfos || []).length > said.length) {
        ec.message.clearAll()
        for (const {message, typeString} of said) ec.message.addMessage(message, typeString)
    }
    return Array.from(out.results || [])[0] || (Array.from(out.failedParts || []).length ? {failed: true} : null)
}

/** A reading as a parcel: how much waits, and the way to the list of exactly that. */
const parcelOf = ({key, label, state, value, late, note, asOf, screen, parameters}) => ({
    key,
    label,
    state,
    value: value ?? null,
    late: late ?? null,
    note: note ?? null,
    asOf: asOf ?? null,
    path: screen ?? null,
    parameters: parameters || {}
})

// what a basket says as a whole: that something waits, else that a part could not be read, else that nothing waits
const stateOf = parcels =>
    ["ok", "failed", "zero", "missing"].find(state => parcels.some(parcel => parcel.state === state)) || "missing"

// what is shown of a source that failed: its parcels by name, without a number
function failedReadings(sourceId) {
    const known = ec.resource.script("component://mr-three/service/ironstone/three/DoorSources.js").failed(sourceId)
    return known.length ? known : [{key: sourceId, label: L("Reading unavailable"), state: "failed"}]
}

/** What waits at each door, for the houses that have something to say. */
function baskets({facilityId}) {
    const town = ec.resource.script("component://mr-three/script/Town.js"),
        {houses} = town.layout(),
        {isThere} = town.told(),
        found = new Map()
    for (const {sourceId, app} of open()) {
        const house = AT_DOOR.test(sourceId) && houses.find(each => each.app && each.app === app)
        const answer = house && isThere(house.id) && ask(sourceId, {facilityId: facilityId || null})
        if (!answer) continue
        const parcels = (answer.failed ? failedReadings(sourceId) : Array.from(answer.readings || [])).map(parcelOf)
        if (!parcels.length) continue
        const basket = found.get(house.id) || {parcels: [], refreshSeconds: Infinity}
        basket.parcels.push(...parcels)
        basket.refreshSeconds = Math.min(basket.refreshSeconds, answer.refreshSeconds || 60)
        found.set(house.id, basket)
    }
    return Array.from(found, ([house, {parcels, refreshSeconds}]) => ({
        house,
        state: stateOf(parcels),
        count: parcels.reduce((sum, {state, value}) => (state === "ok" ? sum + value : sum), 0),
        asOf:
            parcels
                .map(({asOf}) => asOf)
                .filter(Boolean)
                .sort()[0] || null,
        refreshSeconds,
        parcels
    }))
}

// the longest a page is told to wait before it asks again, also where there is nothing to ask
const LONGEST = 600

const frontSources = () => ec.resource.script("component://mr-three/service/ironstone/three/FrontSources.js")

/** The same for a visitor: what waits for them at the counters and nothing else. No app is asked, not even for its name, whatever the account may open. */
function stateOfVisit(room) {
    const {scopeText} = ec.resource.script("component://mr-three/script/Room.js"),
        house = ec.resource.script("component://mr-three/script/Town.js").told().house(room),
        {readings, refreshSeconds} = house ? frontSources().read(house.id) : {readings: [], refreshSeconds: LONGEST}
    return {room, scope: scopeText({}), asOf: oldestOf(readings), acts: [], readings, refreshSeconds}
}
const oldestOf = readings => readings.map(({asOf}) => asOf).filter(Boolean).sort()[0] || null // prettier-ignore

/** What the stations of a room read for the user, or those of one secured bay of it: nothing for someone whose room it is not, as no
 *  source of its app is open to them. */
function state({room, part, facilityId, organizationPartyId, anew}) {
    if (ec.resource.script("component://mr-three/script/Entry.js").mayVisit()) return stateOfVisit(room)
    const {wordsOf, scopeText} = ec.resource.script("component://mr-three/script/Room.js"),
        town = ec.resource.script("component://mr-three/script/Town.js"),
        said = town.told(),
        house = said.house(room),
        sources = roomSources(),
        // of the mods that have a station there
        guests = ((house?.app && said.room(room)?.json.guests) || []).filter(said.hasApp),
        found = open().filter(({sourceId, app}) => house?.app && [house.app, ...guests].includes(app) && IN_ROOM.test(sourceId)),
        appOf = new Map(found.map(({sourceId, app}) => [sourceId, app])),
        names = found.map(({sourceId}) => sourceId).filter(name => sources.partOf(name) === (part || null)),
        parameters = {
            facilityId: facilityId || null,
            organizationPartyId: organizationPartyId || null,
            anew: anew === "Y" ? "Y" : null
        }
    let scope = {},
        refreshSeconds = LONGEST
    const answerOf = name => {
        const answer = ask(name, parameters)
        if (!answer) return []
        const app = appOf.get(name),
            isGuest = app !== house.app,
            told = readings =>
                Array.from(readings || [], ({about, ...reading}) => ({
                    ...reading,
                    ...wordsOf(app, {about, ...reading}),
                    ...(isGuest ? {key: keyIn(app, reading.key)} : {})
                }))
        // what is said of the room is of its own app
        if (!isGuest && !answer.failed) scope = Object.keys(scope).length ? scope : {...answer.scope}
        const read = () => told(answer.failed ? sources.failed(name) : withNormals(name, answer.readings, answer.scope)),
            // what the script of a mod says of its readings may fail, and the room is not the mod's
            readings = isGuest ? sources.guarded(name, read) || [] : read()
        if (!answer.failed) refreshSeconds = Math.min(refreshSeconds, answer.refreshSeconds || 60)
        return readings
    }
    const {together} = ec.resource.script("component://mr-three/service/ironstone/three/Kept.js"),
        [readings, acts] = together(() => [
            names.flatMap(answerOf),
            part || !house?.app ? [] : ec.resource.script("component://mr-three/service/ironstone/three/Tracker.js").offers(room, house.app, parameters, said) // prettier-ignore
        ]),
        // what waits for them at its counters as for anybody who comes there, after what the app says
        front = part || !house ? null : frontSources().read(house.id)
    if (front) {
        readings.push(...front.readings)
        refreshSeconds = Math.min(refreshSeconds, front.refreshSeconds)
    }
    return {
        room,
        scope: scopeText(scope),
        asOf: oldestOf(readings),
        acts,
        readings,
        // what a bay reads is read as someone goes in, and never again by itself
        refreshSeconds: part ? null : refreshSeconds
    }
}

/** The keys of what the stations of a room read for the user, before any of it is read, those of the mods that have a station there too (guests). A screen of the village asks this, whose
 *  grant hands no right on: the list is asked for with one of its own, and still has only what is open to the user. */
function keysOf(app, guests = []) {
    const there = Array.from(
            ec.service.sync().name(PROVIDERS).parameters({hook: HOOK}).disableAuthz().call()?.providerList || []
        ),
        of = name =>
            roomSources().keysOf(
                there.filter(source => source.app === name && IN_ROOM.test(source.sourceId)).map(({sourceId}) => sourceId)
            )
    return [...of(app), ...guests.flatMap(guest => of(guest).map(key => keyIn(guest, key)))]
}

/** What a mod's part of the page reads by the name of a source (api.source): null for one that no mod of the world which is on declares, for one of a mod
 *  whose app is hidden from the user or which they turned off, and for one that is not open to them, which is the same to who asks. */
function reading({worldId, source}) {
    const {sources} = ec.resource.script("component://mr-three/script/Mods.js"),
        mod = sources(worldId).find(one => one.source === source)
    if (!mod) return null
    return ec.resource.script("component://mr-three/script/Town.js").told().hasMod(mod.id) ? ask(source) : null
}

;({open, ask, baskets, state, keysOf, reading})
