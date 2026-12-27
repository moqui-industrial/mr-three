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
// What the stations of a room read, for the person in it (mod/millrace/world/<house>.json). A source reads for one screen of the
// room's app, runs as that app in the frame of that screen, and is a service of RoomSources.xml. A number is counted by the
// find of the list it opens, with the parameters the list is opened with, so it is the rows the person then sees; where the app
// works it out another way, the reading says what it counts and `open` names the page beside it. The words are in script/Room.js.

// hemp: mr-three:outline/HouseRoom
const {checkedCall: call, checkedProbe: probe} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
// as Mantle and the apps read a permission: an administrator has each, but for one turned off for their agents
const {has} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const THREE = "component://mr-three/service/ironstone/three/"
const kept = ec.resource.script(THREE + "Kept.js"),
    {facilityOf, organizationOf} = ec.resource.script(THREE + "DoorSources.js")
const L = text => ec.l10n.localize(text)
const DAY = 86400000

// ----- Receiving barn: the lists of one facility -----

// Rows of a list of a facility and, where the list can show them alone, those of them that are overdue, with the words of the link to these
const listed =
    (service, field, asked = {}, overdue = null, ofOverdue = "") =>
    ({id: facilityId}) => {
        const parameters = {...asked, facilityId},
            count = more => Number(probe(service, {...parameters, ...more, pageSize: 1})[field]),
            value = count({})
        if (!overdue) return {value, parameters}
        const late = value ? count(overdue) : 0
        return {
            value,
            late,
            parameters,
            rows: late ? [{title: L(ofOverdue), parameters: {...parameters, ...overdue}}] : []
        }
    }
/** A source of the barn: readings, by key, each what it is and how it is found in a facility. A source finds only those that the user
 *  has (`this` is the source with just these): an app refuses the others, and theirs would be lost with them. */
const inFacility = (readings, seconds = 60) => ({
    ofFacility: true,
    seconds,
    readings,
    find(p) {
        const facility = facilityOf(p)
        if (!facility) return {scope: {}, choose: {note: L("Choose a facility"), screen: "Warehouse/Home"}}
        const scope = {facilityId: facility.id, facilityName: facility.name}
        return {scope, found: Object.fromEntries(this.readings.map(({key, find}) => [key, find(facility)]))}
    }
})
const WAREHOUSE = "ironstone.warehouse."
// How full each aisle is, in the words of the racks viewer
function racks({id: facilityId}) {
    const {groups, summary} = call("ironstone.three.RackServices.get#FacilityRacks", {facilityId}),
        // the rows of places on the floor come after them, by their type
        aisles = Array.from(groups || []).filter(({rackGroupId}) => !rackGroupId.startsWith("floor ")),
        shares = aisles.map(({share}) => share).filter(share => share != null)
    if (!shares.length) return {value: null, note: summary || L("This facility has no racks")}
    return {
        value: Math.max(...shares),
        parameters: {facilityId},
        about: {summary},
        rows: aisles.map(({placeText, share, shareText}) => ({
            title: placeText + (shareText ? " · " + shareText : ""),
            value: share
        }))
    }
}

// ----- Counting house: one organization's -----

/** Of which permissions one is needed to read what: for all of Accounting's, or for the one side. */
const READS = Object.fromEntries(
    Object.entries({receivables: "RECEIVABLE_VIEW", payables: "PAYABLE_VIEW", bank: "BANK_RECONCILE"}).map(([what, one]) => [
        what,
        ["ACCOUNTING_VIEW", "ACCOUNTING_ADMIN", one]
    ])
)
/** Accounting's own Home for the organization, asked once for all the stations: it goes through every open invoice. */
function summaryOf(organizationPartyId, isAnew) {
    const name = "accounting.summary"
    const read = () => {
        const {summary, workSources} = probe("ironstone.accounting.HomeServices.get#Summary", {organizationPartyId})
        return {asOf: kept.now(), summary, work: Object.fromEntries(Array.from(workSources, row => [row.key, row]))}
    }
    return kept.once(`${name} ${organizationPartyId}`, () =>
        kept.keep(kept.keyOf(name, {ofOrganization: true}, {organizationPartyId}), 300, read, isAnew)
    )
}
/** A source of the counting house: readings, by key, each what it is and how it is found, in that Home (`home`) or by a list's own find. */
const inOrganization = (readings, more = {}) => ({
    ofOrganization: true,
    seconds: 300,
    readings,
    ...more,
    find(p, organizations) {
        const organization = organizationOf(p, organizations)
        if (!organization) return {scope: {}, choose: {note: L("Choose an organization"), screen: "Accounting/Home"}}
        const home = () => summaryOf(organization.id, p.anew === "Y"),
            asked = {organizationPartyId: organization.id},
            scope = {organizationPartyId: organization.id, organizationName: organization.name}
        const found = this.readings.map(({key, find}) => {
            const one = find(home, asked)
            return [key, one && {...one, parameters: {...asked, ...one.parameters}}]
        })
        return {scope, found: Object.fromEntries(found)}
    }
})
// A figure of that Home; one that is not there for someone who may read it could not be read
const figure = (name, parameters) => home => {
    const {asOf, summary} = home()
    return summary[name] != null && {asOf, value: summary[name], parameters}
}
// Home counts only what is in the organization's own currency: where it does not know which that is, its sums are of nothing
const amount = (name, parameters) => home => {
    const {asOf, summary} = home(),
        {currencyUomId} = summary
    if (!currencyUomId) return {asOf, value: null, note: L("The currency of the organization is not known"), parameters}
    const found = figure(name, parameters)(home)
    return found && {...found, currencyUomId}
}
const work = (key, parameters) => home => {
    const {asOf, work: rows} = home()
    return rows[key]?.count != null && {asOf, value: rows[key].count, parameters}
}
// The rows of a list of the organization, by its own find
const counting = (service, field, asked) => (home, organization) => ({
    value: probe(service, {...organization, ...asked, pageSize: 1})[field],
    parameters: asked
})
/** What there is to say of the month to close, read by read(period, home); none where Home says that no month waits, and nothing where
 *  it could not find out. */
const ofMonth = (none, read) => (home, asked) => {
    const {asOf, summary, work: rows} = home()
    if (summary.openMonth) return read(summary.openMonth, asked, asOf)
    return rows.closeMonth?.state === "zero" && {asOf, ...none()}
}
// The checks that keep the month from closing. Each runs a close check, so they are asked for only as someone goes into the bay
function closeChecks(period, asked) {
    const {timePeriodId} = period,
        {checkRows} = probe("mantle.ledger.CloseServices.get#Checklist", {...asked, timePeriodId}),
        rows = Array.from(checkRows, ({title, status}) => ({title: L(title), state: status})),
        count = state => rows.filter(row => row.state === state).length
    return {
        asOf: kept.now(),
        value: count("clear"),
        of: rows.length,
        parameters: {timePeriodId},
        about: {
            period: period.periodName || timePeriodId,
            blocked: count("blocked"),
            warning: count("warning"),
            unavailable: count("unavailable")
        },
        rows
    }
}
// Both days are calendar days: the last of the month, and today where the user is
function periodEnd(period, asked, asOf) {
    const {calendarDateText} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js"),
        [end, today] = [calendarDateText(period.thruDate), ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")]
    return {
        asOf,
        value: (Date.parse(end) - Date.parse(today)) / DAY,
        state: "ok",
        parameters: {timePeriodId: period.timePeriodId},
        about: {period: period.periodName || period.timePeriodId}
    }
}

// ----- Proof yard: the person's own work, and what a manager looks after -----

const PROJECTS = "mantle.work.ProjectServices."
/** Projects' own counts for the person, asked once for all the stations; a manager's are dear and are asked for less often. */
function countsOf(managers, isAnew) {
    const name = "projects.counts" + (managers ? ".managers" : "")
    const read = () => ({asOf: kept.now(), counts: probe(PROJECTS + "get#ProjectHomeCounts", {managers}).counts || {}})
    return kept.once(name, () => kept.keep(kept.keyOf(name), managers ? 600 : 60, read, isAnew))
}
const isManager = () => ec.resource.script("component://mr-boss/service/ironstone/projects/ProjectAccess.js").manager()
const inProjects = (readings, more = {}) => ({
    readings,
    ...more,
    find({anew}) {
        call(PROJECTS + "setup#ClientProjectInfo")
        return {scope: {}, found: Object.fromEntries(this.readings.map(({key, find}) => [key, find(anew === "Y")]))}
    }
})
const counted =
    (name, parameters, managers = false) =>
    isAnew => {
        const {asOf, counts} = countsOf(managers, isAnew)
        return counts[name] != null && {asOf, value: counts[name], parameters}
    }
const mine = () => ec.user.userAccount?.partyId || "_NA_"
// The first of the person's items in the order of the list, each its own record
function myOpen() {
    const parameters = {list: "mine"},
        {rowList, rowCount} = probe("ironstone.projects.WorkItemServices.find#WorkItems", {
            ...parameters,
            withCounts: false,
            pageSize: 5
        })
    return {
        value: rowCount,
        parameters,
        rows: Array.from(rowList || [], ({workEffortId, workEffortName}) => ({
            title: `${workEffortId} ${workEffortName}`,
            screen: "Projects/WorkItems/WorkItemDetail",
            parameters: {workEffortId}
        }))
    }
}
function hoursWeek(isAnew) {
    const {asOf, counts} = countsOf(false, isAnew)
    return counts.hoursWeek != null && {asOf, value: counts.hoursWeek, of: numberOf(counts.expectedWeek) || null}
}
function weeksToApprove() {
    const parameters = {list: "toApprove"}
    const {rowListCount} = probe("mantle.work.TimesheetServices.find#Timesheets", {...parameters, withCounts: false, pageSize: 1})
    return {value: rowListCount, parameters}
}
function timer() {
    const {timer: running} = probe("mantle.work.TimesheetServices.get#Timer")
    if (!running) return {value: 0}
    return {
        value: Number(running.elapsedMinutes) || 0,
        state: "ok",
        about: {title: running.workEffortName || running.projectName}
    }
}

/** By name, what a source has:
 *  - `readings`, each its key (the layout's decorations name it), its kind, its unit when it is no count, `needs`, lists of
 *    permissions of each of which the user has to have one, the page it opens where that is not the source's own, `open`, the name of that page where it is not a list of what is counted, and `find`;
 *  - `find`, which answers the scope and for each reading what it found: value, late, of, parameters, rows, note and `about`, the words
 *    of its sentence. No answer is a reading that failed, a value of null one there is nothing to count for, which the note explains;
 *  - `screen`, the one that guards it (screen-extend/mr-boss/screen);
 *  - `part`, the secured bay it is read in, only as someone goes in;
 *  - `isFor`, who has it besides who may open its screen;
 *  - `seconds`, `ofFacility` and `ofOrganization` as in DoorSources.js. */
const sources = {
    "warehouse.room.receiving": {
        screen: "Warehouse/Receiving/Receipts",
        ...inFacility([
            {
                key: "receiving",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "ReceiptServices.get#Receipts",
                    "receiptRowsCount",
                    {sourceType: "purchase"},
                    {overdue: "Y"},
                    "Only overdue receipts"
                )
            }
        ])
    },
    "warehouse.room.putaway": {
        screen: "Warehouse/Receiving/Putaway",
        ...inFacility([
            {
                key: "putaway",
                kind: "stack",
                find({id: facilityId}) {
                    const {readyCount, lateCount} = probe(WAREHOUSE + "PutawayServices.get#PutawayQueueCounts", {facilityId})
                    return {value: readyCount, late: lateCount, parameters: {facilityId}}
                }
            }
        ])
    },
    "warehouse.room.inspection": {
        screen: "Warehouse/Inspection/Inspections",
        ...inFacility([
            {
                key: "inspection",
                kind: "stack",
                find: listed(WAREHOUSE + "InspectionServices.get#InspectionList", "inspectionsCount")
            }
        ])
    },
    "warehouse.room.cage": {
        screen: "Warehouse/Inventory/Assets",
        ...inFacility(
            [
                ["quarantine", "AstQuarantine"],
                ["onHold", "AstOnHold"]
            ].map(([key, statusId]) => ({
                key,
                kind: "stack",
                find: listed(WAREHOUSE + "InventoryServices.find#Assets", "assetListCount", {statusId})
            }))
        )
    },
    "warehouse.room.racks": {
        screen: "Warehouse/Locations/FacilityDetail/Locations",
        ...inFacility([{key: "racks", kind: "model", unit: "share", open: "Open Locations", find: racks}], 600)
    },
    "warehouse.room.transfers": {
        screen: "Warehouse/Transfers/Transfers",
        ...inFacility([
            {
                key: "transfers",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "TransferServices.get#Transfers",
                    "transferRowsCount",
                    {},
                    {overdue: "Y"},
                    "Only overdue transfers"
                )
            }
        ])
    },
    "warehouse.room.picking": {
        screen: "Warehouse/Picking/Picklists",
        ...inFacility([
            {
                key: "picking",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "PickingServices.get#Picklists",
                    "picklistRowsCount",
                    {},
                    {overdue: "Y"},
                    "Only overdue picklists"
                )
            }
        ])
    },
    "warehouse.room.backorder": {
        screen: "Warehouse/Picking/CreatePicklists",
        ...inFacility([
            {
                key: "backorder",
                kind: "stack",
                find({id: facilityId}) {
                    const {shortRowsCount} = probe(WAREHOUSE + "PickingServices.get#ShortOfStock", {facilityId, pageSize: 1})
                    return {value: shortRowsCount, parameters: {facilityId, shortOfStock: "Y"}}
                }
            }
        ])
    },
    "warehouse.room.shipping": {
        screen: "Warehouse/Shipping/Shipments",
        ...inFacility(
            [
                ["packing", "ShipPicked", "Only overdue shipments to pack"],
                ["shipping", "ShipPacked", "Only overdue shipments to send"]
            ].map(([key, statusId, ofOverdue]) => ({
                key,
                kind: "stack",
                find: listed(
                    WAREHOUSE + "PickingServices.get#Shipments",
                    "shipmentRowsCount",
                    {statusId},
                    {overdue: "Y"},
                    ofOverdue
                )
            }))
        )
    },
    "warehouse.room.returns": {
        screen: "Warehouse/Returns/Returns",
        ...inFacility([
            {
                key: "returns",
                kind: "stack",
                find: listed(WAREHOUSE + "ReturnServices.get#Returns", "returnRowsCount", {statusId: "ReturnApproved"})
            }
        ])
    },
    "warehouse.room.counts": {
        screen: "Warehouse/Counts/Counts",
        ...inFacility([
            {
                key: "counts",
                kind: "stack",
                find: listed(WAREHOUSE + "CountServices.get#CountList", "countsCount", {openOnly: "Y"})
            }
        ])
    },
    "accounting.room.receivables": {
        screen: "Accounting/Receivables/Collections",
        ...inOrganization([
            {
                key: "arOverdue",
                kind: "amount",
                needs: [READS.receivables],
                open: "Open Collections",
                find: amount("arOverdue")
            }
        ])
    },
    "accounting.room.aging": {
        screen: "Accounting/Reports/Aging",
        ...inOrganization([
            {
                key: "arDue",
                kind: "amount",
                needs: [READS.receivables],
                open: "Open Aging",
                find: amount("arDue", {invoiceType: "receivable"})
            },
            {
                key: "apDue",
                kind: "amount",
                needs: [READS.payables],
                open: "Open Aging",
                find: amount("apDue", {invoiceType: "payable"})
            }
        ])
    },
    "accounting.room.bills": {
        screen: "Accounting/Payables/Bills",
        // each by the find of its own list, and as often as the bills at the door
        ...inOrganization(
            [
                {
                    key: "billsReview",
                    kind: "stack",
                    needs: [["INVOICE_APPROVE"], READS.payables],
                    find: counting("mantle.account.InvoiceServices.find#Payables", "recordsCount", {queue: "review"})
                },
                {
                    // the list has the holds, and a bill may have several
                    key: "billsHeld",
                    kind: "stack",
                    needs: [READS.payables],
                    find: counting("ironstone.accounting.MatchServices.find#BillExceptions", "exceptionsCount", {queue: "held"})
                }
            ],
            {seconds: 60}
        )
    },
    "accounting.room.bank": {
        screen: "Accounting/Banking/BankAccounts",
        ...inOrganization([
            {
                key: "bankBalance",
                kind: "amount",
                needs: [READS.bank],
                open: "Open Bank accounts",
                find: amount("bankBalance")
            }
        ])
    },
    "accounting.room.lines": {
        screen: "Accounting/Banking/UnmatchedTransactions",
        ...inOrganization([{key: "unmatched", kind: "stack", needs: [READS.bank], find: figure("unmatched")}])
    },
    "accounting.room.entries": {
        screen: "Accounting/GeneralLedger/JournalEntries",
        ...inOrganization([
            {
                key: "unposted",
                kind: "stack",
                needs: [["ACCOUNTING_VIEW", "ACCOUNTING_GL_POST"]],
                find: figure("unposted", {isPosted: "N"})
            }
        ])
    },
    "accounting.room.batches": {
        screen: "Accounting/GeneralLedger/JournalBatches",
        ...inOrganization([
            {
                key: "batchesFailed",
                kind: "stack",
                needs: [["ACCOUNTING_GL_POST"]],
                open: "Open Journal batches",
                find: work("journalBatchesFailed")
            }
        ])
    },
    "accounting.room.close": {
        screen: "Accounting/PeriodClose/PeriodCloseDetail",
        ...inOrganization(
            [
                {
                    key: "closeChecks",
                    kind: "progress",
                    needs: [["FISCAL_CLOSE"]],
                    open: "Open the close checklist",
                    find: ofMonth(() => ({value: 0, of: 0}), closeChecks)
                },
                {
                    key: "periodEnd",
                    kind: "timeleft",
                    unit: "days",
                    needs: [["FISCAL_CLOSE"]],
                    open: "Open the close checklist",
                    find: ofMonth(() => ({value: null, note: L("No month waits to be closed")}), periodEnd)
                }
            ],
            {part: "close", seconds: 60}
        )
    },
    "projects.room.items": {
        screen: "Projects/WorkItems/List",
        ...inProjects([
            {key: "myOpen", kind: "slips", find: myOpen},
            {
                key: "overdue",
                kind: "stack",
                find: isAnew => counted("overdue", {list: "overdue", assigneePartyId: mine()})(isAnew)
            },
            {key: "dueWeek", kind: "stack", find: isAnew => counted("dueWeek", {list: "week", assigneePartyId: mine()})(isAnew)}
        ])
    },
    "projects.room.reviews": {
        screen: "Projects/Code/MergeRequests",
        ...inProjects([{key: "reviewsWaiting", kind: "stack", find: counted("reviewsWaiting", {list: "waiting"})}], {
            // git hosting is a feature of the build; without it the screen has no list
            isFor: () => ec.factory.hasFeature("git")
        })
    },
    "projects.room.time": {
        screen: "Projects/Time/MyTime",
        ...inProjects([
            {key: "hoursWeek", kind: "level", unit: "hours", open: "Open My time", find: hoursWeek},
            {key: "timer", kind: "flag", unit: "minutes", open: "Open My time", find: timer}
        ])
    },
    "projects.room.weeks": {
        screen: "Projects/Time/Timesheets",
        ...inProjects([{key: "timesheetsToApprove", kind: "flag", find: weeksToApprove}], {isFor: isManager, seconds: 600})
    },
    "projects.room.risk": {
        screen: "Projects/Projects/List",
        ...inProjects(
            [
                {
                    key: "projectsAtRisk",
                    kind: "flag",
                    open: "Open Projects at risk",
                    find: counted("projectsAtRisk", {list: "atRisk"}, true)
                }
            ],
            {isFor: isManager, seconds: 600}
        )
    },
    "projects.room.milestones": {
        screen: "Projects/Projects/Roadmap",
        ...inProjects([{key: "milestonesSoon", kind: "stack", open: "Open Roadmap", find: counted("milestonesSoon", {}, true)}], {
            isFor: isManager,
            seconds: 600
        })
    }
}

const mayHave = ({needs = []}) => needs.every(some => some.some(has))
// an amount comes as a decimal, which is no number to JavaScript
const numberOf = value => (value == null ? null : value.toNumber ? value.toNumber() : Number(value))
const stateOf = ({state, value}) => state || (value == null ? "missing" : numberOf(value) === 0 ? "zero" : "ok")

/** A reading as get#SpaceState sends it, but for its words; found is what its source found, or null for one that was not read. */
function readingOf({key, kind, unit, open}, {screen}, found, asOf) {
    return {
        key,
        kind,
        state: found ? stateOf(found) : "failed",
        value: numberOf(found?.value),
        late: numberOf(found?.late),
        unit: unit || (kind === "amount" ? "money" : "count"),
        currencyUomId: found?.currencyUomId || null,
        of: numberOf(found?.of),
        rows: Array.from(found?.rows || [], ({title, state, value, parameters, screen: to}) => ({
            title,
            state: state || null,
            value: value ?? null,
            path: to || (parameters ? screen : null),
            parameters: parameters || {}
        })),
        note: found?.note || null,
        about: found?.about || {},
        open: open ? L(open) : null,
        asOf: found?.asOf || asOf,
        path: found?.screen || screen,
        parameters: found?.parameters || {}
    }
}

/** The readings of a source for the user, found or as they were kept, their scope, and after how many seconds to ask again. */
function read(name, p) {
    const source = sources[name],
        isFor = !source.isFor || source.isFor(),
        readings = isFor ? source.readings.filter(mayHave) : []
    if (!readings.length) return {readings: [], refreshSeconds: source.seconds || 60}
    return kept.read(name, {...source, readings, lasts: true}, p, (answer, asOf) => {
        if (!answer) return {readings: []}
        const {scope, choose, found} = answer
        return {
            scope: {...scope, ...(choose ? {note: choose.note, screen: choose.screen} : {})},
            readings: readings.map(each =>
                readingOf(each, source, choose ? {value: null, ...choose} : found[each.key] || null, asOf)
            )
        }
    })
}

/** The readings of a source that failed; none for a name that is not a source of this file. */
const failed = name =>
    (sources[name]?.readings || []).filter(mayHave).map(each => readingOf(each, sources[name], null, kept.now()))

/** The bay a source is read in, or null for one of the room itself. */
const partOf = name => sources[name]?.part || null

/** The keys of the readings that the user has of these sources, before any is read. */
const keysOf = names =>
    names.flatMap(name => {
        const source = sources[name]
        return source && (!source.isFor || source.isFor()) ? source.readings.filter(mayHave).map(({key}) => key) : []
    })

/** What each reading is, by its key, of all the apps or of one: its kind, the screen that guards it, and in what it is counted, one facility,
 *  one organization or null, for what checks the layouts and for what is usual of it. */
const kinds = (app = "") =>
    Object.fromEntries(
        Object.values(sources)
            .filter(({screen}) => !app || screen.startsWith(app + "/"))
            .flatMap(({screen, readings, ofFacility, ofOrganization}) => {
                const scope = ofFacility ? "facility" : ofOrganization ? "organization" : null
                return readings.map(({key, kind}) => [key, {kind, screen, scope}])
            })
    )

;({read, failed, partOf, keysOf, kinds})
