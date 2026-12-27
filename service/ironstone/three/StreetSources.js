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
// What the street of the town shows of the apps, for the person who walks there: what stands on the handcart at a stop of a path, the slips of
// the job board, the day, the month to close, the checks and the signs. Each source runs as its app, in the frame of the screen it names
// (screen-extend/mr-boss/screen), as a service of StreetSources.xml. A number is counted by the find of the list it opens, with the
// parameters the list is opened with, so it is the rows the person then sees; where no list has just these rows there is no number, and
// `open` names the page that has more.

// hemp: mr-three:outline/TownStreet
const {
    checkedCall: call,
    checkedProbe: probe,
    find,
    nowMillis
} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const kept = ec.resource.script(THREE + "Kept.js"),
    doors = ec.resource.script(THREE + "DoorSources.js")
const L = text => ec.l10n.localize(text)
const say = (text, values) => ec.resource.expand(L(text), "", values)
/** A value as a number: a sum of amounts is a decimal, which JavaScript does not convert by itself. */
const numberOf = value => (typeof value?.toNumber === "function" ? value.toNumber() : Number(value))
const number = value => ec.l10n.format(value, "#,##0.##")
const myPartyId = () => ec.user.userAccount?.partyId || null

/** How many seconds a dear answer is kept; another is kept for a minute. */
const DEAR = 300

// ----- The handcarts -----

// what is counted twice by one find, all of it and those that are late, each by the parameters that open just these
const counted = (service, field, asked, lateAsked, note) => {
    const count = parameters => Number(probe(service, {...parameters, pageSize: 1})[field])
    return {
        value: count(asked),
        late: lateAsked ? count({...asked, ...lateAsked}) : null,
        parameters: asked,
        lateParameters: lateAsked && {...asked, ...lateAsked},
        note
    }
}
const inFacility = ask => p => {
    const facility = doors.facilityOf(p)
    return facility ? ask(facility) : {value: null, note: L("Choose a facility"), screen: "Warehouse/Home"}
}
const inOrganization = ask => (p, organizations) => {
    const organization = doors.organizationOf(p, organizations)
    return organization ? ask(organization) : {value: null, note: L("Choose an organization")}
}
const invoices = (find, queue) =>
    inOrganization(({id, name}) =>
        counted(
            "mantle.account.InvoiceServices." + find,
            "recordsCount",
            {organizationPartyId: id, queue},
            {queue: "overdue"},
            name
        )
    )

/** By name, what a source of one number has: its `key` in its app, its `label`, the `screen` it opens, what it `says` of none, of one and of many,
 *  and of those that are late; `find`, which answers the value, how many of it are late, the parameters its list is opened with and
 *  a note of whose they are; and what Kept.js reads (seconds, ofFacility, ofOrganization). A value of null is missing: it is not
 *  chosen what to count, and the note says what to choose. `flag` in its place says only that there is something. */
const counts = {
    "purchasing.street.orders": {
        seconds: DEAR,
        key: "ordersUnacknowledged",
        label: "Orders to acknowledge",
        screen: "Purchasing/Orders/Acknowledgements",
        says: [
            "Every order sent to a supplier is acknowledged",
            "1 order is sent and not acknowledged",
            "${count} orders are sent and not acknowledged"
        ],
        find: (p, organizations) =>
            counted(
                "ironstone.purchasing.OrderServices.find#Acknowledgements",
                "ackRowsCount",
                {view: "unacknowledged"},
                null,
                doors.yours(organizations)
            )
    },
    "purchasing.street.unbilled": {
        seconds: DEAR,
        key: "receiptsUnbilled",
        label: "Received, not billed",
        screen: "Purchasing/Bills/MatchExceptions",
        says: [
            "Everything that was received has its bill",
            "1 order line was received and waits for its bill",
            "${count} order lines were received and wait for their bill"
        ],
        find: (p, organizations) =>
            counted(
                "ironstone.purchasing.BillServices.find#MatchExceptions",
                "lineRowsCount",
                {view: "receivedNotBilled"},
                null,
                doors.yours(organizations)
            )
    },
    // the barn's hoist carries the same
    "warehouse.street.receipts": {
        ofFacility: true,
        key: "receiptsDue",
        label: "Due at the landing",
        screen: "Warehouse/Receiving/Receipts",
        says: [
            "No purchase is due at the landing",
            "1 purchase is due at the landing",
            "${count} purchases are due at the landing"
        ],
        find: inFacility(({id, name}) =>
            counted(
                "ironstone.warehouse.ReceiptServices.get#Receipts",
                "receiptRowsCount",
                {facilityId: id, sourceType: "purchase"},
                {overdue: "Y"},
                name
            )
        )
    },
    // the list has all that waits, whether it was made or bought, and so has the number
    "warehouse.street.putaway": {
        ofFacility: true,
        key: "stockToPutAway",
        label: "To put away",
        screen: "Warehouse/Receiving/Putaway",
        says: [
            "Nothing that was made or received waits to be put away",
            "1 item that was made or received waits to be put away",
            "${count} items that were made or received wait to be put away"
        ],
        // no list has these alone, so it is said without a number that there are some
        late: "${said}, some of them since before today",
        find: inFacility(({id, name}) => {
            const {readyCount, lateCount} = probe("ironstone.warehouse.PutawayServices.get#PutawayQueueCounts", {facilityId: id})
            return {value: Number(readyCount), late: Number(lateCount), parameters: {facilityId: id}, note: name}
        })
    },
    "warehouse.street.picking": {
        ofFacility: true,
        key: "picklistsOpen",
        label: "To pick",
        screen: "Warehouse/Picking/Picklists",
        says: ["No picklist waits to be picked", "1 picklist waits to be picked", "${count} picklists wait to be picked"],
        find: inFacility(({id, name}) =>
            counted(
                "ironstone.warehouse.PickingServices.get#Picklists",
                "picklistRowsCount",
                {facilityId: id},
                {overdue: "Y"},
                name
            )
        )
    },
    "manufacturing.street.shortages": {
        seconds: DEAR,
        key: "ordersShort",
        label: "Waiting for materials",
        screen: "Manufacturing/WorkOrders/Find",
        says: [
            "No work order waits for materials",
            "1 work order waits for materials",
            "${count} work orders wait for materials"
        ],
        // of many open work orders only those due first are looked at (Mantle's shortageRunLimit), by its list as by this
        find(p, organizations) {
            const {shortRunCount, checkedRunCount, truncated} = probe("mantle.work.ProductionServices.get#ProductionShortages"),
                value = Number(shortRunCount),
                note = truncated
                    ? say("Of the ${looked} open work orders due first", {looked: number(checkedRunCount)})
                    : doors.yours(organizations)
            return {value: truncated && !value ? null : value, parameters: {short: "Y"}, note}
        }
    },
    "accounting.street.bills": {
        seconds: DEAR,
        ofOrganization: true,
        key: "billsApproved",
        label: "Bills to pay",
        screen: "Accounting/Payables/Bills",
        says: [
            "No approved bill waits to be paid",
            "1 approved bill waits to be paid",
            "${count} approved bills wait to be paid"
        ],
        find: invoices("find#Payables", "approved")
    },
    "accounting.street.receivables": {
        seconds: DEAR,
        ofOrganization: true,
        key: "invoicesUnpaid",
        label: "Unpaid invoices",
        screen: "Accounting/Receivables/Invoices",
        says: [
            "Every invoice to a customer is paid",
            "1 invoice to a customer is not paid",
            "${count} invoices to customers are not paid"
        ],
        find: invoices("find#Receivables", "unpaid")
    }
}

const sentenceOf = ({says, late: tail = "${said}, ${late} overdue"}, {value, late, flag}) => {
    const [none, one, many] = says,
        some = flag ?? value > 0,
        said = !some ? L(none) : flag || value === 1 ? L(one) : say(many, {count: number(value)})
    return some && late ? say(tail, {said, late: number(late)}) : said
}

/** The reading of a source; found is what it found, or null for one that was not read. */
function readingOf({key, label, screen, open, ...source}, found, asOf) {
    const chosen = found && (found.flag != null || found.value != null),
        state = !found ? "failed" : !chosen ? "missing" : (found.flag ?? found.value > 0) ? "ok" : "zero"
    return {
        key,
        label: L(label),
        text: chosen
            ? sentenceOf(source, found)
            : found
              ? `${L(label)}: ${found.note}`
              : say("${label}: Reading unavailable", {label: L(label)}),
        state,
        value: found?.value ?? null,
        late: found?.late || null,
        unit: "count",
        note: chosen ? found.note || null : null,
        asOf,
        // the page it opens, where that is not the list of what is counted: where to choose, too
        open: chosen ? (open ? L(open) : null) : found?.note || null,
        path: found?.screen || screen,
        parameters: found?.parameters || {},
        // the list of those that are late alone, as a room has it
        rows:
            chosen && found.late && found.lateParameters
                ? [{title: L("Only the overdue ones"), path: screen, parameters: found.lateParameters}]
                : []
    }
}

// ----- The job board -----

/** How many slips the board has room for, of all its lists. */
const SLIPS = 8
/** By name, a list of unassigned work: its `title`, the `screen` of the list and that of one of its records, and `find`, which answers
 *  how many there are and the first of them, each its title as the app shows it, a note, and what the list and the record are opened with.
 *  `act` is the act that takes a slip and what it needs of the record, and `entity` what the record is. */
const jobs = {
    "customerservice.street.cases": {
        title: "Unassigned cases",
        screen: "CustomerService/Cases/Cases",
        record: "CustomerService/Cases/CaseDetail",
        act: "customerservice.act.takeCase",
        entity: "mantle.request.Request",
        find() {
            const parameters = {view: "unassigned"},
                asked = {appRoot: "CustomerService", ...parameters, pageSize: SLIPS},
                {cases, casesCount} = probe("ironstone.customerservice.CaseServices.find#Cases", asked)
            return {
                count: Number(casesCount),
                parameters,
                rows: Array.from(cases || [], ({requestId, requestName, queueName, overdue}) => ({
                    id: {requestId},
                    title: requestName,
                    note: queueName,
                    late: !!overdue
                }))
            }
        }
    },
    "maintenance.street.orders": {
        title: "Unassigned work orders",
        screen: "Maintenance/WorkOrders/Find",
        record: "Maintenance/WorkOrders/WorkOrderDetail",
        act: "maintenance.act.takeOrder",
        entity: "mantle.work.effort.WorkEffort",
        find() {
            const parameters = {savedFind: "unassigned"},
                found = probe("ironstone.maintenance.WorkOrderServices.find#WorkOrderRows", {...parameters, pageSize: SLIPS})
            return {
                count: Number(found.workOrderListCount),
                parameters,
                rows: Array.from(found.workOrderList || [], ({workEffortId, workEffortName, targetName, overdue}) => ({
                    id: {workEffortId},
                    title: workEffortName,
                    note: targetName,
                    late: !!overdue
                }))
            }
        }
    }
}
const listOf = ({title, screen, record, act, entity}, {count, parameters, rows}, asOf) => ({
    readings: [],
    asOf,
    list: {title: L(title), count, path: screen, parameters},
    slips: rows.map(({id, title, note, late}) => ({
        id: Object.values(id)[0],
        title: title || Object.values(id)[0],
        note: note || null,
        late,
        path: record,
        parameters: id,
        record: {entity, id: Object.values(id)[0]},
        act: {act, parameters: id}
    }))
})

// ----- The day -----

const DAY = 24 * 60 * 60 * 1000
const dayAt = millis => ec.l10n.format(new Date(millis), "yyyy-MM-dd")
/** The calendar's day: the person's own holiday, by the calendar of their employment, and the events of today for everybody. */
const CALENDAR = "Commons/Calendar",
    EVENTS = 5
function dayOf() {
    const today = dayAt(nowMillis()),
        partyId = myPartyId()
    if (!partyId) return {holiday: null, events: []}
    const {capacityList} = probe("mantle.work.ResourceServices.get#PartyCapacity", {partyId, fromDate: today, thruDate: today}),
        day = Array.from(Array.from(capacityList || [])[0]?.dayList || []).find(each => each.day === today)
    // the last day asked for is one of those answered; what is on a person's own calendar is theirs and hangs no bunting: only an event that is for everybody does
    const asked = {partyId, start: today, end: today, excludeCancelled: true, includeAllUsers: true},
        found = Array.from(probe("mantle.work.EventServices.get#FullCalendarData", asked).eventList || []).filter(
            event => event.workEffortId && !event.freeBusyOnly
        ),
        forAll = new Set(
            found.length
                ? Array.from(
                      find("mantle.work.effort.WorkEffort")
                          .condition(
                              "workEffortId",
                              "in",
                              found.map(({workEffortId}) => workEffortId)
                          )
                          .condition({visibilityEnumId: "WevAllUsers"})
                          .selectField("workEffortId")
                          .list(),
                      ({workEffortId}) => workEffortId
                  )
                : []
        ),
        nameOf = ({title, workEffortId}) => String(title || workEffortId).replace(` [${workEffortId}]`, "")
    return {
        holiday: day?.holiday ? {title: day.holiday, path: CALENDAR, parameters: {date: today}} : null,
        events: found
            .filter(({workEffortId}) => forAll.has(workEffortId))
            .slice(0, EVENTS)
            .map(event => ({
                title: nameOf(event),
                path: CALENDAR + "/EventDetail",
                parameters: {workEffortId: event.workEffortId}
            }))
    }
}

// ----- The ridge -----

/** The month that is over and not closed, of the person's organization, as Accounting's own Home finds it; none for someone who may not
 *  close one, or where there is none. */
function monthToClose(p, organizations) {
    const organization = doors.organizationOf(p, organizations)
    if (!organization) return null
    const organizationPartyId = organization.id,
        month = probe("ironstone.accounting.HomeServices.get#Summary", {organizationPartyId}).summary?.openMonth
    if (!month) return null
    const {calendarDateText} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js"),
        over = Math.round((Date.parse(dayAt(nowMillis())) - Date.parse(calendarDateText(month.thruDate))) / DAY),
        period = month.periodName || month.timePeriodId
    return {
        key: "monthToClose",
        label: L("Month to close"),
        text:
            over === 1
                ? say("${period} ended yesterday and is not closed", {period})
                : say("${period} ended ${count} days ago and is not closed", {period, count: number(over)}),
        state: "ok",
        value: over,
        unit: "day",
        note: organization.name || null,
        path: "Accounting/PeriodClose/PeriodCloseDetail",
        parameters: {organizationPartyId, timePeriodId: month.timePeriodId}
    }
}

// ----- The signs -----

const REPORTS = "org.moqui.report.ReportServices.",
    INSIGHTS = "component://mr-boss/service/ironstone/insights/Insights.js"
/** The panels that show a number, of a dashboard as the report engine reads it. */
const numberPanels = definition =>
    Object.entries(definition?.body?.panels || {}).filter(([, {visualization}]) => ["stat", "gauge"].includes(visualization))

/** What each sign says for the person: its panel run as them, in the organizations and the range that Insights opens the dashboard with. A sign
 *  whose dashboard or panel they may not read is not there, and nothing tells that it is for others. That is asked each time, as a dashboard is
 *  shared and no longer shared without anything of the person being another; only the figure is kept (DEAR), for this panel as it is defined. */
function readSigns(signs) {
    const insights = ec.resource.script(INSIGHTS),
        context = insights.context({appRoot: "Insights"}),
        {from, thru} = context.reportPolicy.range,
        // asked for first: the engine logs each query it refuses
        mine = new Set(Array.from(probe(REPORTS + "list#Datasets").datasets || [], ({id}) => id)),
        isMine = ({queries}) => Array.from(queries || []).every(({datasetId}) => !datasetId || mine.has(datasetId))
    return signs.flatMap(({worldSignId, placeId, definitionId, panelId, title}) => {
        if (!probe(REPORTS + "check#DefinitionRead", {definitionId}).readable) return []
        const {definition} = probe(REPORTS + "get#Definition", {definitionId}),
            panel = numberPanels(definition).find(([id]) => id === panelId)?.[1]
        if (!panel || !isMine(panel)) return []
        const variables = insights.scopeVariables(context, definition),
            name = `insights.sign ${definitionId} ${panelId} ${ec.resource.digestText(JSON.stringify([panel, variables, from, thru]))}`,
            {asOf, found} = kept.keep(kept.keyOf(name), DEAR, () => ({
                asOf: kept.now(),
                found: figureOf(probe(REPORTS + "render#Dashboard", {definitionId, panelId, variables, from, thru}).dashboard?.panels?.[panelId]) // prettier-ignore
            }))
        if (!found) return []
        return [
            {
                id: worldSignId,
                place: placeId,
                title: title || panel.title || definition.title,
                source: definition.title,
                state: found.value == null ? "missing" : "ok",
                value: found.value,
                figure: found.value == null ? null : number(found.value),
                note: found.value == null ? L("There is no single number to show now") : null,
                asOf,
                path: "Insights/Dashboard",
                parameters: {definitionId, from, thru}
            }
        ]
    })
}
/** The one number of a panel that was run: none where it answers no number or several, as amounts in two currencies are, or where it could not
 *  read all of it. Null for one that was refused or failed, which the engine does not tell apart. */
function figureOf(panel) {
    const notices = Array.from(panel?.notices || [])
    if (!panel || notices.some(({level}) => level === "error")) return null
    const values = Array.from(panel.frames || [])
        .flatMap(frame => Array.from(frame.fields || []))
        .filter(({type}) => type === "number")
        .flatMap(({values}) => Array.from(values || []))
        .filter(value => value != null)
    return {value: values.length === 1 && !notices.some(({complete}) => complete === false) ? numberOf(values[0]) : null}
}
/** The dashboards the person may read that have a panel with a number, for who puts up a sign. */
const readPanels = () =>
    Array.from(probe(REPORTS + "list#Definitions", {definitionType: "dashboard"}).definitions || []).flatMap(definition =>
        numberPanels(definition).map(([panelId, panel]) => ({
            definitionId: definition.id,
            panelId,
            title: definition.title,
            panelTitle: panel.title || panelId
        }))
    )

/** The facilities the person may choose in Warehouse, for who says what is usual in one. */
const readFacilities = () =>
    Array.from(
        call("ironstone.warehouse.AccessServices.get#Choices", {appRoot: "Warehouse", choice: "facilities"}).options || [],
        ({value, label}) => ({facilityId: value, text: label})
    )

// ----- What is asked -----

const askedOf = {
    "commons.street.day": () => ({
        seconds: DEAR,
        find: dayOf,
        make: day => ({readings: [], day: day || {holiday: null, events: []}})
    }),
    "accounting.street.close": () => ({
        seconds: 600,
        ofOrganization: true,
        find: monthToClose,
        make: (month, asOf) => ({readings: month ? [{...month, asOf}] : []})
    }),
    "insights.street.signs": ({signs}) => ({
        seconds: DEAR,
        isFresh: true,
        find: () => readSigns(Array.from(signs || [])),
        make: found => ({readings: [], signs: Array.from(found || [])})
    })
}
for (const [name, source] of Object.entries(counts))
    askedOf[name] = () => ({...source, make: (found, asOf) => ({readings: found ? [readingOf(source, found, asOf)] : []})})
for (const [name, source] of Object.entries(jobs))
    askedOf[name] = () => ({
        // they have the titles of records, and whose they are to see is the record's and its queue's to say
        isFresh: true,
        find: source.find,
        make: (found, asOf) => (found ? listOf(source, found, asOf) : {readings: []})
    })

/** What a source answers for the user, found or as it was kept, and after how many seconds to ask again. */
function read(name, p) {
    if (name === "admin.street.checks") return checks(p)
    const {make, ...source} = askedOf[name](p)
    return kept.read(name, source, p, make)
}
/** The checks that are not ready: what waits at the Seal house's door, counted once for both. */
function checks(p) {
    const {readings, refreshSeconds} = doors.read("admin.door.checks", p)
    return {
        refreshSeconds,
        readings: Array.from(readings, ({value, state, asOf, screen, parameters}) => ({
            key: "checksNotReady",
            label: L("Checks not ready"),
            text: !value
                ? L("Every readiness check you see is ready")
                : value === 1
                  ? L("1 readiness check of the server or an app is not ready")
                  : say("${count} readiness checks of the server and the apps are not ready", {count: number(value)}),
            state,
            value,
            unit: "count",
            asOf,
            path: screen,
            parameters
        }))
    }
}

const LABELS = {"accounting.street.close": "Month to close", "admin.street.checks": "Checks not ready"}
/** What is shown of a source that failed: its reading or its list without a number, or null for one that then has nothing to show. */
function failed(name) {
    if (jobs[name]) return {title: L(jobs[name].title), state: "failed", count: null, path: null, parameters: {}}
    const source = counts[name] || (LABELS[name] && {key: name, label: LABELS[name], screen: null})
    return source ? readingOf(source, null, kept.now()) : null
}
/** The sources of one number, each its app, its key, its label and in what it is counted (one facility, one organization or null), before any
 *  is read: what a usual amount can be set for. */
const known = () =>
    Object.entries(counts)
        .filter(([, {open}]) => !open)
        .map(([name, {key, label, ofFacility, ofOrganization}]) => ({
            appName: name.split(".")[0],
            readingKey: key,
            label: L(label),
            scope: ofFacility ? "facility" : ofOrganization ? "organization" : null
        }))

;({read, failed, figureOf, known, readPanels, readFacilities, SLIPS})
