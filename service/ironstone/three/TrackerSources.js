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
// What lies over the town asks of the apps for the person in it: their day, the records they keep at hand, the facility and the
// organization they work in, and what they can do at a station. Each runs as its app, in the frame of the screen it names
// (screen-extend/mr-boss/screen), as a service of TrackerSources.xml.

// hemp: mr-three:outline/TownWalk
const {checkedCall: call, checkedProbe: probe} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const kept = ec.resource.script(THREE + "Kept.js"),
    doors = ec.resource.script(THREE + "DoorSources.js")
const L = text => ec.l10n.localize(text)

/** An address of the shell as a path under its apps, whichever client it is for, and its parameters; null for one that is no page of an app. */
function wayOf(url) {
    const [, path, query = ""] = /^\/?[a-z]*apps\/([^?#]+)(?:\?([^#]*))?/.exec(String(url || "")) || []
    if (!path) return null
    const pairs = query
        .split("&")
        .filter(Boolean)
        .map(pair => pair.split("=").map(part => decodeURIComponent(part.replace(/\+/g, " "))))
    return {path, parameters: Object.fromEntries(pairs)}
}

/** How many of the day's items have a line over the town. */
const LINES = 3
/** The first of the person's Today as Commons shows it, those overdue first. Its items are of all the apps that have a today-source. */
function today({todaySources}) {
    const found = probe("ironstone.commons.CommonsServices.get#TodayView", {
            sourceServiceNames: Array.from(todaySources || []),
            itemLimit: LINES
        }),
        items = Array.from(found.groups || []).flatMap(({items}) => Array.from(items || [])),
        // Commons counts the tasks, the events and what the apps add each by itself, and what has begun today is with what is due today
        {overdue, dueToday, laterToday, eventsToday, total} = Object.fromEntries(Object.entries(found.counts).map(([name, count]) => [name, Number(count) || 0])), // prettier-ignore
        today = dueToday - (eventsToday - laterToday)
    const recordOf = ({workEffortId, requestId}) =>
        workEffortId
            ? {entity: "mantle.work.effort.WorkEffort", id: workEffortId}
            : requestId
              ? {entity: "mantle.request.Request", id: requestId}
              : null
    return {
        lines: items.slice(0, LINES).map(item => ({
            // the page keeps it for the tab, so it has no title in it
            key: [item.kind, item.workEffortId || item.requestId || item.timeEntryId || ec.resource.digestText(String(item.title))].join(" "), // prettier-ignore
            title: item.title,
            note: [item.timeText, item.recordCaption].filter(Boolean).join(" \u00b7 "),
            late: !!item.overdue,
            icon: item.icon,
            record: recordOf(item),
            ...(wayOf(item.url) || {path: null, parameters: {}})
        })),
        counts: {
            overdue,
            today,
            others: total - overdue - today,
            more: Math.max(0, total - LINES)
        }
    }
}

/** The records the person may see and open, each with its title as they read it. */
const records = asked =>
    Array.from(asked || []).flatMap(({entity, id}) => {
        const {visible, title, typeLabel, url, icon} = call("ironstone.shared.ChatterServices.get#RecordInfo", {
                recordEntityName: entity,
                recordId: id
            }),
            way = visible && wayOf(url)
        return way ? [{entity, id, title: title || id, kind: typeLabel || null, icon: icon || "sym_o_description", ...way}] : []
    })

/** The facility they chose in Warehouse, and the page where they choose where they have more than one. */
function facility() {
    const chosen = doors.facilityOf({}),
        options = Array.from(
            call("ironstone.warehouse.AccessServices.get#Choices", {appRoot: "Warehouse", choice: "facilities"}).options || []
        )
    return options.length ? {name: chosen?.name || null, path: options.length > 1 ? "Warehouse/Home" : null} : null
}
/** Accounting is where one chooses the organization that every app then works in. */
const organization = (p, {userOrgIds}) => ({
    name: null,
    // by their ids: once one is chosen, the list of them is that one
    path: Array.from(userOrgIds || []).length > 1 ? "Accounting/Home" : null
})

/** Whether the person may do an act of ActServices.xml in the app that asks here, and not only look at it: as the act itself is asked (world-act). */
const mayDo = service => ec.artifactExecution.isPermitted("ironstone.three.ActServices." + service, "AT_SERVICE", "AUTHZA_ALL")
/** What each of the person's own clocks says it does next. */
const clock = () => (mayDo("record#Punch") ? clocks() : [])
const clocks = () =>
    Array.from(call("mantle.humanres.AttendanceServices.get#MyClock").employments || [])
        .filter(({clockingEnabled}) => clockingEnabled)
        .map(({partyRelationshipId, directionEnumId, organizationName, stateText}, _, all) => ({
            act: "people.act.punch",
            parameters: {partyRelationshipId, directionEnumId},
            // of which clock, where there are several: how the one stands is said beside it
            note: all.length > 1 ? [organizationName, stateText && L(stateText)].filter(Boolean).join(" \u00b7 ") : "",
            confirm:
                directionEnumId === "AtdOut"
                    ? L("Clock out now? The time is recorded.")
                    : L("Clock in now? The time is recorded.")
        }))
/** On how many of their own items one can start the timer from here; the others have their own page. */
const ITEMS = 3
function timer() {
    if (!mayDo("start#Timer")) return []
    call("mantle.work.ProjectServices.setup#ClientProjectInfo")
    const running = probe("mantle.work.TimesheetServices.get#Timer").timer
    if (running)
        return [
            {
                act: "projects.act.stopTimer",
                parameters: {timeEntryId: running.timeEntryId},
                note: running.workEffortName || running.projectName || ""
            }
        ]
    const {rowList} = probe("ironstone.projects.WorkItemServices.find#WorkItems", {
        list: "mine",
        withCounts: false,
        pageSize: ITEMS
    })
    return Array.from(rowList || [], ({workEffortId, workEffortName}) => ({
        act: "projects.act.startTimer",
        parameters: {workEffortId},
        note: workEffortName || workEffortId
    }))
}

/** By name: `find`, what is made of it, how long it is kept or that it is not (`isFresh`), and what else than the person an answer is kept `by`. */
const sources = {
    // it asks each app that has a today-source
    "commons.hud.today": {seconds: 300, anew: 60, by: ({counts}) => counts, find: today, make: found => found || {}},
    // a record may be shut to the person, or have another title, without anything that an answer is kept by being another
    "commons.hud.records": {
        isFresh: true,
        find: ({records: asked}) => records(asked),
        make: found => ({records: found || []})
    },
    "warehouse.hud.scope": {seconds: 300, ofFacility: true, find: facility, make: scope => ({scope})},
    "accounting.hud.scope": {seconds: 300, find: organization, make: scope => ({scope})},
    "people.acts.clock": {find: clock, make: offers => ({offers: offers || []})},
    "projects.acts.timer": {find: timer, make: offers => ({offers: offers || []})}
}

/** What a source answers for the user, found or as it was kept, and after how many seconds to ask again. */
function read(name, p) {
    const {by, make, ...source} = sources[name]
    return kept.read(by ? `${name} ${by(p) || ""}` : name, source, p, (found, asOf) => ({readings: [], asOf, ...make(found)}))
}

;({read, wayOf})
