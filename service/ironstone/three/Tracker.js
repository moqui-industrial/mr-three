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
// What lies over the town for the person in it: whose work they see, what is due, and the records they keep at hand (TrackerServices.xml), and
// what they can do at a station of a room. Each is asked of its app (TrackerSources.js).

// hemp: mr-three:outline/TownWalk
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const {open, ask} = ec.resource.script(THREE + "Space.js"),
    {together} = ec.resource.script(THREE + "Kept.js")
const L = text => ec.l10n.localize(text)

/** How many records the satchel holds. */
const HOLDS = 5
const PINS = "THREE_SATCHEL"
/** The longest a page is told to wait before it asks again. */
const LONGEST = 600

/** Puts to each of those the house of the app its page is of, where that is there for the person. */
function housed(all) {
    const town = ec.resource.script("component://mr-three/script/Town.js"),
        {houses} = town.layout(),
        {isThere} = town.told()
    return Array.from(all || [], one => {
        const app = String(one.path || "").split("/")[0],
            house = houses.find(each => each.app === app)?.id
        return {...one, house: house && isThere(house) ? house : null}
    })
}

/** The records that were put into the satchel, as they are kept: [{entity, id}], and no more than it holds. A preference is written by the shell
 *  too, with whatever text it is sent. */
function pins() {
    let found = []
    try {
        found = JSON.parse(ec.user.getPreference(PINS) || "[]")
    } catch (error) {
        ec.logger.warn(`The satchel of ${ec.user.userId} was not read: ${error.message}`)
    }
    return (Array.isArray(found) ? found : [])
        .filter(one => Array.isArray(one) && one.length === 2 && one.every(part => typeof part === "string" && part))
        .slice(0, HOLDS)
        .map(([entity, id]) => ({entity, id}))
}
const keep = list => ec.user.setPreference(PINS, JSON.stringify(list.map(({entity, id}) => [entity, id])))

/** The satchel as the person may see it by now, or null for someone whose apps tell nothing of a record, and where it could not be read. */
function satchel(records) {
    const answer = ask("commons.hud.records", {records})
    return answer && !answer.failed ? housed(answer.records) : null
}

/** The organization they work in, or that they work in all of theirs; one who has none is told nothing. */
function organization(way) {
    const {activeOrg, userOrgList} = call("mantle.party.PartyServices.setup#UserOrganizationInfo"),
        mine = Array.from(userOrgList || []),
        name = (activeOrg || (mine.length === 1 ? mine[0] : null))?.organizationName
    if (!name && !mine.length) return null
    return {
        text: name || ec.resource.expand(L("Your organizations (${count})"), "", {count: mine.length}),
        isChosen: !!name,
        path: way?.path || null
    }
}

/** The services that say what is due in each of the person's apps, for get#HudState, by the screen that asks it. */
const todaySources = sri =>
    Array.from(sri.getShellProviders("todaySources")?.apps || []).flatMap(({providers}) =>
        Array.from(providers?.todaySources || [])
    )

/** All of it, for the page of the town and the directory. */
function state({counts, anew, todaySources}) {
    const there = new Set(Array.from(open(), ({sourceId}) => sourceId)),
        asked = []
    const answerOf = (name, parameters = {}) => {
        const answer = there.has(name) ? ask(name, {anew: anew === "Y" ? "Y" : null, ...parameters}) : null
        if (!answer || answer.failed) return answer
        asked.push(answer.refreshSeconds || 60)
        return answer
    }
    return together(() => {
        const day = answerOf("commons.hud.today", {counts: /^[\d.]{1,20}$/.test(counts || "") ? counts : null, todaySources}),
            facility = answerOf("warehouse.hud.scope")?.scope,
            hasSatchel = there.has("commons.hud.records"),
            records = hasSatchel ? pins() : [],
            held = records.length ? satchel(records) : []
        return {
            scope: {
                organization: organization(answerOf("accounting.hud.scope")?.scope),
                facility: facility
                    ? {text: facility.name || L("No facility is chosen"), isChosen: !!facility.name, path: facility.path}
                    : null
            },
            // one that could not be read is told as that, and one of an app that is not theirs is nothing
            tracker: day && {
                isFailed: !!day.failed,
                lines: housed(day.lines),
                counts: day.counts || {},
                asOf: day.asOf || null
            },
            satchel: hasSatchel ? held : null,
            isSatchelUnread: !held,
            refreshSeconds: Math.min(LONGEST, ...asked)
        }
    })
}

/** Puts a record into the satchel or takes it out, and answers what is in it. */
function pin({entity, id, isPinned}) {
    const others = pins().filter(one => one.entity !== entity || one.id !== id),
        refuse = text => void ec.message.addError(L(text))
    if (isPinned === false) {
        keep(others)
        return {satchel: satchel(others)}
    }
    const found = satchel([...others, {entity, id}])
    if (!found?.some(one => one.entity === entity && one.id === id))
        return refuse("No page of an app shows you this, so it cannot go into the satchel")
    // one that they may no longer see leaves its place to another
    if (found.length > HOLDS) return refuse("The satchel holds five records: take one out first")
    keep(found)
    return {satchel: found}
}

/** What the person can do at the stations of a room that name an act: [{station, act, title, parameters, note, confirm}]. One whose button is not
 *  open to them is not there. said is Town.js' word on the user (told). */
function offers(room, app, parameters, said = ec.resource.script("component://mr-three/script/Town.js").told()) {
    const {known} = ec.resource.script("component://mr-three/script/Acts.js"),
        stations = Array.from(said.room(room)?.json.stations || []).filter(station => station.acts?.length)
    if (!stations.length) return []
    // a source offers only what the person may do in its app (TrackerSources.js)
    const found = open()
        .filter(({sourceId, app: of}) => of === app && /^\w+\.acts\./.test(sourceId))
        .flatMap(({sourceId}) => Array.from(ask(sourceId, parameters)?.offers || []))
    return stations.flatMap(({id: station, acts: names}) =>
        found
            // one that a mod offers and does not name has no button
            .filter(({act}) => names.includes(act) && known(act)?.title)
            .map(offer => ({station, ...offer, title: known(offer.act).title(offer.parameters), confirm: offer.confirm || null}))
    )
}

;({state, pin, offers, todaySources, HOLDS})
