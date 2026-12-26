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
// What the village asks the apps for: the readings of its scene, and the baskets at the doors by house. Each source runs as the app that
// declares it (world-source), and one whose screen is not open to the user is not there: nothing is said of it, nor of its house.

// hemp: mr-three:outline/TownDirectory
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = text => ec.l10n.localize(text)
const HOOK = "world-source"
/** A source is named app.place.what; what waits for the person is at the door (DoorSources.js), the rest is the scene's. */
const AT_DOOR = /^\w+\.door\./

/** The sources open to the user, each its sourceId and app, in their order. */
const open = () => Array.from(call("org.moqui.ui.ShellServices.get#Providers", {hook: HOOK}).providerList || [])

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

/** The scene's sources with their readings, or the one source named. */
function readings(sourceId) {
    const names = sourceId
        ? [sourceId]
        : open()
              .map(source => source.sourceId)
              .filter(name => !AT_DOOR.test(name))
    return names.flatMap(name => {
        const answer = ask(name)
        if (!answer) return []
        return [
            {
                sourceId: name,
                state: answer.failed ? "failed" : "ok",
                milliseconds: answer.milliseconds ?? null,
                readings: Array.from(answer.readings || [])
            }
        ]
    })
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
    const houses = ec.resource.script("component://mr-three/script/Town.js").layout().houses,
        found = new Map()
    for (const {sourceId, app} of open()) {
        const house = AT_DOOR.test(sourceId) && houses.find(each => each.app && each.app === app)
        const answer = house && ask(sourceId, {facilityId: facilityId || null})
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

;({readings, baskets})
