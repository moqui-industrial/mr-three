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
// What stands in the street for the person who walks there: the handcarts at the stops of the paths, the slips of the job board, the day, the
// ridge terrace and the signs, each asked of the app it is of (StreetSources.js). What is not open to them is not there, and
// nothing says so.

// hemp: mr-three:outline/TownStreet
const {checkedCall: call, find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const L = text => ec.l10n.localize(text)
const sources = ec.resource.script(THREE + "StreetSources.js"),
    {open, ask} = ec.resource.script(THREE + "Space.js"),
    {withNormals} = ec.resource.script(THREE + "Normals.js"),
    {now, together} = ec.resource.script(THREE + "Kept.js")
const layout = () => ec.resource.script("component://mr-three/script/Town.js").layout()

/** The longest a page is told to wait before it asks again, also where there is nothing to ask. */
const LONGEST = 600
/** The board's lists, in the order their slips are pinned. */
const JOBS = ["customerservice.street.cases", "maintenance.street.orders"]

/** What stands in the street, for the page of the town, the map and the directory. */
function state() {
    const there = new Set(Array.from(open(), ({sourceId}) => sourceId)),
        asked = []
    // the first of what a source answers under a name; what `failed` has for it where it failed, and null where it is not the person's
    const answerOf = (name, parameters) => {
        if (!there.has(name)) return null
        const answer = ask(name, parameters)
        if (answer && !answer.failed) asked.push(answer.refreshSeconds || 60)
        return answer
    }
    const readingOf = name => {
        const answer = answerOf(name)
        if (!answer) return null
        const reading = answer.failed ? sources.failed(name) : Array.from(answer.readings || [])[0]
        return reading ? withNormals(name, [reading])[0] : null
    }
    return together(() => {
        const found = {
            handoffs: handoffs(readingOf),
            jobs: jobBoard(answerOf),
            day: dayOf(answerOf("commons.street.day")),
            terrace: {
                organization: banner(),
                month: readingOf("accounting.street.close"),
                checks: readingOf("admin.street.checks")
            },
            signs: signsFor(answerOf)
        }
        return {...found, asOf: now(), refreshSeconds: Math.min(LONGEST, ...asked)}
    })
}

/** What stands on each handcart: the reading of the stop that it is at, with the cart, the path of the business, which of its stops it is
 *  (from 0, as the plan has them) and the house. */
const handoffs = readingOf =>
    Array.from(layout().paths || []).flatMap(({id: way, stops}) =>
        (stops || []).flatMap(({at: house, waits}, stop) =>
            (waits || []).flatMap(({cart, source}) => {
                const reading = readingOf(source)
                return reading ? [{cart, way, stop, house, ...reading}] : []
            })
        )
    )

/** The job board: its lists, each with how many there are, and the first slips of all of them, one of each in turn; null for someone who
 *  has none of the lists. */
function jobBoard(answerOf) {
    const answers = JOBS.map(name => [name, answerOf(name)]).filter(([, answer]) => answer?.failed || answer?.list)
    if (!answers.length) return null
    const lists = answers.map(([name, answer]) =>
            answer.failed ? sources.failed(name) : {...answer.list, state: answer.list.count ? "ok" : "zero"}
        ),
        slips = answers.map(([, answer]) => Array.from(answer.slips || [])),
        most = Math.max(...slips.map(({length}) => length)),
        inTurn = Array.from({length: most}, (_, at) => slips.flatMap(list => (list[at] ? [list[at]] : []))).flat(),
        pinned = inTurn.slice(0, sources.SLIPS)
    return {lists, slips: pinned, more: lists.reduce((sum, {count}) => sum + (count || 0), 0) - pinned.length}
}

const dayOf = answer => ({holiday: answer?.day?.holiday || null, events: Array.from(answer?.day?.events || [])})

/** The organization the person works in, that they work in all of theirs, or that they have none. */
function banner() {
    const {activeOrg, userOrgList} = call("mantle.party.PartyServices.setup#UserOrganizationInfo"),
        mine = Array.from(userOrgList || []),
        name = (activeOrg || (mine.length === 1 ? mine[0] : null))?.organizationName || null
    return {
        name,
        text: name
            ? ec.resource.expand(L("You work in ${organization}"), "", {organization: name})
            : L(mine.length ? "You work in your organizations: none of them is chosen" : "You belong to no organization")
    }
}

/** The signs that are up, each as the person may read it. One place has one sign, the last that was put up. */
function signsFor(answerOf) {
    const places = new Set(Array.from(layout().objects || []).filter(({kind}) => kind === "sign").map(({id}) => id)), // prettier-ignore
        up = new Map()
    for (const sign of find("ironstone.three.WorldSign")
        .useCache(true)
        .orderBy("fromDate")
        .list()
        .filterByDate("fromDate", "thruDate", null))
        if (places.has(sign.placeId)) up.set(sign.placeId, sign)
    if (!up.size) return []
    const signs = Array.from(up.values(), ({worldSignId, placeId, definitionId, panelId, title}) => ({
        worldSignId,
        placeId,
        definitionId,
        panelId,
        title: title || null
    }))
    return Array.from(answerOf("insights.street.signs", {signs})?.signs || [])
}

;({state})
