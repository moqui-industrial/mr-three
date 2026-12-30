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
// How the sources of the village are asked and kept (DoorSources.js, RoomSources.js): an app is asked once in a while and not by each
// page that is open. The framework has decided who may ask before anything kept is given (world-source), and an answer is
// kept for one person, for what they see and what they may do.

// hemp: mr-three:outline/HouseRoom
const {
    checkedCall: call,
    uncheckedCall,
    find,
    nowMillis,
    reasonCode
} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")

const now = () => new Date(nowMillis()).toISOString()

/** What gives a person work and with it a right to its titles: what they are on, the cases that are theirs, and the teams they are in. */
const HELD = [
    ["mantle.work.effort.WorkEffortParty", "partyId"],
    ["mantle.request.RequestParty", "partyId"],
    ["mantle.party.PartyRelationship", "fromPartyId"]
]
/** How much of each a person has by now and when the last of it was written, which is another as soon as one is given to them, taken or ended. */
function heldBy(partyId) {
    if (!partyId) return []
    return once(`held ${partyId}`, () =>
        HELD.flatMap(([entity, field]) => {
            const held = () => find(entity).condition(field, partyId).conditionDate("fromDate", "thruDate", null).disableAuthz(),
                last = held().selectField("lastUpdatedStamp").orderBy("-lastUpdatedStamp").limit(1).list()
            return [Number(held().count()), Array.from(last, row => String(row.lastUpdatedStamp))[0] || null]
        })
    )
}

/** The preference that has the facility chosen in Warehouse, and in every app that has none of its own. */
const FACILITY = "FacilityActive"
/** What an answer is kept by: the person, what they see (their organizations, the facility, the language, the zone a day begins in)
 *  and what they may do (their groups and the permissions these have, the work, the cases and the teams that are theirs), so an answer ends with
 *  a right it was counted by. What else changes a list, as a row of it does, shows when the answer's seconds are over, or at once after what
 *  the person did from here (forget). The facility is the one asked for, else the one of the source's preference (chosenBy).
 *  A name begins with its app's. Null for an answer that is not kept: one the shell
 *  tells of, and any in a session that may do less than the person (an agent's, an access token's). */
function keyOf(name, {pushed, ofFacility, chosenBy = FACILITY, ofOrganization} = {}, {facilityId, organizationPartyId} = {}) {
    const {userId, agentAtWork, loginKeyKind, locale, timeZone} = ec.user
    if (pushed || agentAtWork || loginKeyKind === "token") return null
    const organizations = uncheckedCall("mantle.party.PartyServices.get#PartyOrganizationInfo"),
        groupIds = Array.from(ec.user.getUserGroupIdSet() || []).sort(),
        granted = find("moqui.security.UserGroupPermission").condition("userGroupId", "in", groupIds).useCache(true).list()
    return ec.resource.digestText(
        JSON.stringify([
            name,
            userId,
            organizations.activeOrgId,
            Array.from(organizations.userOrgIds || []).sort(),
            ofFacility ? facilityId || ec.user.getPreference(chosenBy) : null,
            String(locale),
            String(timeZone),
            groupIds,
            Array.from(granted.filterByDate("fromDate", "thruDate", null), row => row.userPermissionId).sort(),
            heldBy(ec.user.userAccount?.partyId),
            ...(ofOrganization ? [organizationPartyId || null] : []),
            ...(cache().get(doneBy(userId, name.split(".")[0]))?.at ?? [])
        ])
    )
}

const cache = () => ec.cache.getCache("mr-three.doors")

// where it is kept that a person has done something in an app, which outlives every answer that was kept before
const doneBy = (userId, app) => `done ${userId} ${app}`
/** Nothing kept of an app is given to the user again: they have changed what it counts, and each of its sources is asked anew. To be
 *  called once the change is there for others to read. */
function forget(app) {
    const name = doneBy(ec.user.userId, app.toLowerCase()),
        [, times] = cache().get(name)?.at || []
    cache().put(name, {at: [nowMillis(), (times || 0) + 1]})
}

/** How many seconds an answer is good for to someone who comes back from a page, where they may have changed what it counts. */
const ANEW = 10

/** What run answers, or what it did within the seconds before, kept by the key; without a key it is always asked. isAnew: asked for as
 *  someone comes back, so an answer older than `anew` seconds is asked for again. */
function keep(key, seconds, run, isAnew = false, anew = ANEW) {
    const known = key && cache().get(key)
    if (known && known.at + (isAnew ? Math.min(anew, seconds) : seconds) * 1000 > nowMillis()) return known.answer
    const answer = run()
    if (key) cache().put(key, {at: nowMillis(), answer})
    return answer
}

const TOGETHER = "_threeTogether"
/** Runs what asks several sources for one answer: what these share (once) is worked out one time in it, in any session. */
function together(run) {
    const shared = ec.context.sharedMap
    shared[TOGETHER] = {}
    try {
        return run()
    } finally {
        delete shared[TOGETHER]
    }
}
/** What run answers by its name, one time for all that is asked together. */
function once(name, run) {
    const shared = ec.context.sharedMap,
        known = shared[TOGETHER]
    if (known && name in known) return known[name]
    const answer = run()
    // the map gives copies, so it is put back whole
    if (known) shared[TOGETHER] = {...shared[TOGETHER], [name]: answer}
    return answer
}

/** Whether an app refused what was asked: the code of its error, which the framework puts "Error: " before. */
const isDenied = error => /_DENIED$/.test(reasonCode(String(error?.message ?? "").replace(/^(Error: )+/, "")) || "")
/** What a source finds for the user, made into its answer; made of nothing for one whose list opens and then refuses them. */
function ask(source, p, make) {
    const asOf = now(),
        // what every root of the suite does first: the organizations and facilities the filters of its grants read
        organizations = call("mantle.party.PartyServices.setup#UserOrganizationInfo")
    let found = null
    try {
        found = source.find(p, organizations)
    } catch (error) {
        // a list that opens and then refuses the person holds nothing for them; anything else is a source that failed
        if (ec.message.errorClass(error) !== "unauthorized" && !isDenied(error)) throw error
    }
    return make(found, asOf)
}

/** The readings of a source for the user, asked for or as they were kept, and after how many seconds to ask again: its own, or for an answer
 *  that was kept what is left of them, so that what someone sees as they come in, or in a second window, is no older than what others
 *  see. One that asks many apps is good for its own `anew` seconds to someone who comes back. Nothing is kept of one that `isFresh`: it is
 *  asked each time. A source that `lasts` answers what it last knew where it fails, marked stale and with its own time. */
function read(name, source, p, make) {
    const seconds = source.seconds || 60,
        key = source.isFresh ? null : keyOf(name, source, p),
        last = source.lasts && key ? cache().get(key)?.answer : null
    const lastly = reading => {
        const known = Array.from(last?.readings || []).find(each => each.key === reading.key)
        return known && ["ok", "zero", "stale"].includes(known.state) ? {...known, state: "stale"} : reading
    }
    let isKept = true
    try {
        const find = () => {
            isKept = false
            const {readings, ...rest} = ask(source, p, make)
            return {...rest, readings: readings.map(each => (each.state === "failed" ? lastly(each) : each))}
        }
        const answer = keep(key, seconds, find, p?.anew === "Y", source.anew),
            now = nowMillis(),
            left = isKept ? Math.ceil(seconds - (now - (cache().get(key)?.at ?? now)) / 1000) : seconds
        return {...answer, refreshSeconds: Math.max(1, left)}
    } catch (error) {
        if (!last) throw error
        ec.logger.error(`The village's source ${name} failed, and its last answer is shown: ${error.message}`)
        return {...last, readings: Array.from(last.readings, lastly), refreshSeconds: seconds}
    }
}

;({now, keyOf, forget, keep, together, once, read})
