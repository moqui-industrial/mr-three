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
// What waits behind each door of the town, for the person who stands there. A source is one list of an app: its parcels are counted
// by the find service that list calls, with the parameters the list is opened with, so a parcel's number is the rows the person
// then sees. Each source runs as its app, in the frame of the list it names (screen-extend/mr-boss/screen), as a service of
// DoorSources.xml.

// hemp: mr-three:outline/TownDirectory
const {checkedCall: call, checkedProbe: probe, one} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {has} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const kept = ec.resource.script("component://mr-three/service/ironstone/three/Kept.js")
const L = text => ec.l10n.localize(text)
const may = permission => ec.user.hasPermission(permission)
const myPartyId = () => ec.user.userAccount?.partyId || null

/** How many seconds a dear count is kept; another is kept for a minute. */
const DEAR = 300

// An app's list of approvals (its Approvals screen, which names the same topics): the person's own notices, less those they read. One
// that is read leaves the list whether or not it was decided, so the label says "unread".
const notices = (key, screen, topicList, mine = () => true) => ({
    pushed: true,
    topicList,
    mine,
    parcels: [{key, label: "Unread approvals", screen}],
    find: () =>
        mine()
            ? [
                  {
                      value: probe("org.moqui.ui.NotificationServices.get#UserNotifications", {
                          topicList,
                          viewed: "N",
                          pageSize: 1
                      }).notificationListCount,
                      parameters: {viewed: "N"}
                  }
              ]
            : []
})

// One of the person's lists of a facility: the one asked for, else the one chosen in Warehouse, else their only one. With none there
// is no list to count (noFacility), and one asked for that is not theirs, or that there is not, is none.
const inFacility = (key, label, screen, service, field, asked) => ({
    ofFacility: true,
    parcels: [{key, label, screen}],
    find(p) {
        const facility = facilityOf(p)
        if (!facility) return [{value: null, ...noFacility()}]
        const parameters = {...asked(), facilityId: facility.id}
        return [{value: probe(service, {...parameters, pageSize: 1})[field], parameters, note: facility.name}]
    }
})
const WAREHOUSE = "ironstone.warehouse.AccessServices."
const facilityOf = ({facilityId} = {}) => (facilityId ? theirFacility(facilityId) : chosenFacility())
const warehouse = () => call(WAREHOUSE + "get#SharedContext", {appRoot: "Warehouse"})
function chosenFacility() {
    const {facilityId: id, facilityName: name} = warehouse()
    return id ? {id, name} : null
}
/** What a list of a facility says while there is none to count in: that one is to be chosen and where, or that the person has none. */
const noFacility = () => ({
    note: L(warehouse().facilityCount ? "Choose a facility" : "You have no facility to work in"),
    screen: "Warehouse/Home"
})
// Asked of Warehouse's own choices, which leave out what is not theirs; its context refuses it, an error in the log for each
// address with a wrong id
function theirFacility(facilityId) {
    const asked = {appRoot: "Warehouse", choice: "facilities", selected: facilityId}
    const found = Array.from(call(WAREHOUSE + "get#Choices", asked).options || []).find(({value}) => value === facilityId)
    return found ? {id: found.value, name: found.label} : null
}

// The person's organization in Accounting, or in the app whose shared context is given: the one asked for when it is theirs, else the
// active one, else their only one. An administrator's may be one that they belong to no more than to the others, so its name is not among
// those of their own
function organizationOf(
    {organizationPartyId} = {},
    {activeOrg, userOrgList} = {},
    context = "ironstone.accounting.AccessServices.get#SharedContext"
) {
    const shared = call(context),
        ids = Array.from(shared.organizationPartyIds || []),
        chosen = shared.activeOrganizationPartyId || (ids.length === 1 ? ids[0] : null),
        id = organizationPartyId ? ids.find(each => each === organizationPartyId) : chosen
    const row = [activeOrg, ...Array.from(userOrgList || [])].find(each => each?.partyId === id)
    return id ? {id, name: row?.organizationName || one("mantle.party.Organization", {partyId: id})?.organizationName} : null
}

/** Whether the person has a store of Commerce to work in, and whether some of them only. */
const storesOf = () =>
    kept.once("commerce.stores", () => {
        const {storeOptions, storeLimited} = call("ironstone.commerce.ContextServices.get#SharedContext", {appRoot: "Commerce"})
        return {isThere: storeOptions?.length > 0, isLimited: !!storeLimited}
    })
/** What is said to one who has none: no number, as nothing was counted. */
const noStore = organization =>
    organization
        ? ec.resource.expand("No store of ${organization} is yours to work in", "", {organization})
        : L("No store is yours to work in")

/** Who reads the work of Maintenance: its lists refuse the others, who may have the app for the requests or the equipment. */
const readsMaintenance = () => ["MAINTENANCE_VIEW", "MAINTENANCE_ASSIGNED_VIEW"].some(has)

/** Whose the rows are of a list that takes no organization: those of the active one alone, or of all of the person's while none is active. */
const yours = ({activeOrg} = {}) => activeOrg?.organizationName || L("In your organizations")

/** By name, what a source has:
 *  - `parcels`, each its key, its label, the list it opens and, where the work is not the person's own, a note that says whose it is;
 *  - `find`, which answers for each parcel its value, the parameters its list is opened with and a note that only it can know. No
 *    answer is no parcel, and a value of null is missing: it is not chosen what to count. Its note says what to choose, and its
 *    screen where, when that is not on the list;
 *  - `seconds`, how long an answer is kept and after how long a page asks again;
 *  - `ofFacility`, that it counts in one facility, so an answer is kept for that one;
 *  - `pushed`, that the shell tells the page when the count changes (shellCounts): the page then asks at once, so none is kept. */
const sources = {
    "commons.door.tasks": {
        pushed: true,
        parcels: [
            {key: "commons.tasks.overdue", label: "Overdue in your task list", screen: "Commons/Tasks/List"},
            {key: "commons.tasks.today", label: "Due today in your task list", screen: "Commons/Tasks/List"}
        ],
        find() {
            const {counts} = probe("ironstone.commons.TaskServices.find#TaskRows", {list: "overdue", dueOnly: true, pageSize: 1})
            return ["overdue", "today"].map(list => ({value: counts[list], parameters: {list}}))
        }
    },
    "comms.door.inbox": {
        pushed: true,
        parcels: [{key: "comms.inbox.unread", label: "Unread in the Inbox", screen: "Comms/Inbox/Mail"}],
        // the list has no count of its own: these are its two stores', with its conditions. It shows mail by conversation or, by the
        // person's choice, by message; internal messages are always conversations
        find() {
            const mail = probe("org.moqui.mail.EmailClientServices.count#UnreadEmail"),
                internal = probe("mantle.party.CommunicationServices.count#UnreadInternalMessages"),
                byMessage = ec.user.getPreference("MAIL_CONVERSATION") === "messages"
            return [
                {
                    value: (byMessage ? mail.unreadCount : mail.unreadThreadCount) + internal.unreadThreadCount,
                    parameters: {view: "inbox", unread: "Y"}
                }
            ]
        }
    },
    "comms.door.voicemail": {
        pushed: true,
        parcels: [{key: "comms.voicemail.unheard", label: "Unheard voicemail", screen: "Comms/Calls/History"}],
        find() {
            const {hasBox, unheardCount} = probe("org.moqui.call.VoicemailServices.count#UnheardVoicemails")
            return hasBox ? [{value: unheardCount, parameters: {outcome: "voicemail", heard: "unheard"}}] : []
        }
    },
    "commerce.door.orders": {
        parcels: [
            {
                key: "commerce.orders.toApprove",
                label: "Orders to approve",
                screen: "Commerce/Orders/Orders"
            }
        ],
        find(p, {activeOrg} = {}) {
            // the stores of someone who works in some of them only, which the app's filters read
            call("ironstone.commerce.ContextServices.setup#StoreScope")
            const organization = activeOrg?.organizationName
            if (!storesOf().isThere) return [{value: null, note: noStore(organization)}]
            const asked = {statusId: "OrderPlaced"}
            const found = probe("mantle.order.StoreOperationsServices.find#StoreOrders", {...asked, pageSize: 1})
            const note = organization ? ec.resource.expand("In your stores of ${organization}", "", {organization}) : L("In your stores") // prettier-ignore
            return [{value: found.ordersCount, parameters: asked, note}]
        }
    },
    "accounting.door.bills": {
        parcels: [{key: "accounting.bills.review", label: "Bills awaiting approval", screen: "Accounting/Payables/Bills"}],
        find(p, organizations) {
            if (!may("INVOICE_APPROVE")) return []
            const organization = organizationOf(p, organizations)
            if (!organization) return [{value: null, note: L("Choose an organization")}]
            const asked = {organizationPartyId: organization.id, queue: "review"}
            const found = probe("mantle.account.InvoiceServices.find#Payables", {...asked, pageSize: 1})
            return [{value: found.recordsCount, parameters: asked, note: organization.name}]
        }
    },
    "sales.door.opportunities": {
        parcels: [{key: "sales.opportunities.mine", label: "Your open opportunities", screen: "Sales/Pipeline/Opportunities"}],
        find: () => [
            {
                value: probe("mantle.sales.OpportunityServices.find#Opportunities", {
                    typeEnumId: "SotOpportunity",
                    statusId: "SalesOppOpen",
                    mine: "Y",
                    pageSize: 1
                }).opportunityListCount,
                parameters: {mine: "Y"}
            }
        ]
    },
    "sales.door.quotes": {
        parcels: [{key: "sales.quotes.mine", label: "Your open quotes", screen: "Sales/Quotes/Quotes"}],
        find: () => [
            {
                value: probe("mantle.order.SalesQuoteServices.find#Quotes", {mine: "Y", state: "open", pageSize: 1})
                    .quoteListCount,
                parameters: {mine: "Y"}
            }
        ]
    },
    "sales.door.orders": {
        parcels: [
            {key: "sales.orders.blocked", label: "Your orders awaiting approval or on hold", screen: "Sales/Orders/Orders"}
        ],
        find() {
            const asked = {mine: "Y", list: "blocked"}
            return [
                {
                    value: probe("mantle.sales.SalesWorkspaceServices.find#SalesOrders", {...asked, pageSize: 1}).orderListCount,
                    parameters: asked
                }
            ]
        }
    },
    // the screen refuses who may not approve, an administrator among them
    "marketing.door.approvals": notices(
        "marketing.approvals",
        "Marketing/Campaigns/Approvals/Notifications",
        ["MarketingCampaignApproval", "MarketingSendApproval", "MarketingAutomationApproval", "MarketingPageReview"],
        () => may("MARKETING_APPROVE")
    ),
    "customerservice.door.cases": {
        parcels: [{key: "customerservice.cases.mine", label: "Your open cases", screen: "CustomerService/Cases/Cases"}],
        find() {
            const asked = {view: "mine", statusCategoryEnumId: "CscOpen,CscPaused"}
            const found = probe("ironstone.customerservice.CaseServices.find#Cases", {
                appRoot: "CustomerService",
                ...asked,
                pageSize: 1
            })
            return [{value: found.casesCount, parameters: asked}]
        }
    },
    "purchasing.door.approvals": notices("purchasing.approvals", "Purchasing/Approvals/Notifications", [
        "PurchaseOrderApproval",
        "PurchaseSupplierApproval",
        "PurchaseRequestApproval",
        "PurchaseAwardApproval"
    ]),
    "purchasing.door.requests": {
        seconds: DEAR,
        parcels: [
            {
                key: "purchasing.requests.mine",
                label: "Your open purchase requests",
                screen: "Purchasing/Requests/PurchaseRequests"
            },
            {
                key: "purchasing.requests.sourcing",
                label: "Requests awaiting sourcing",
                screen: "Purchasing/Requests/PurchaseRequests"
            }
        ],
        // to source them is a buyer's work
        find: (p, organizations) =>
            ["mineOpen", ...(may("PURCHASE_ORDER_EDIT") ? ["sourcing"] : [])].map(view => ({
                value: probe("ironstone.purchasing.RequestServices.find#PurchaseRequests", {
                    appRoot: "Purchasing",
                    view,
                    pageSize: 1
                }).requestRowsCount,
                parameters: {view},
                // the others are the person's own
                note: view === "sourcing" ? yours(organizations) : null
            }))
    },
    "warehouse.door.picks": inFacility(
        "warehouse.picks.mine",
        "Picklists assigned to you",
        "Warehouse/Picking/Picklists",
        "ironstone.warehouse.PickingServices.get#Picklists",
        "picklistRowsCount",
        () => ({assigneePartyId: myPartyId() || "_NA_"})
    ),
    "warehouse.door.inspections": inFacility(
        "warehouse.inspections.mine",
        "Inspections assigned to you",
        "Warehouse/Inspection/Inspections",
        "ironstone.warehouse.InspectionServices.get#InspectionList",
        "inspectionsCount",
        () => ({assignedOnly: "Y"})
    ),
    "warehouse.door.counts": inFacility(
        "warehouse.counts.mine",
        "Counts assigned to you",
        "Warehouse/Counts/Counts",
        "ironstone.warehouse.CountServices.get#CountList",
        "countsCount",
        () => ({assigneePartyId: myPartyId() || "_NA_", openOnly: "Y"})
    ),
    "manufacturing.door.orders": {
        parcels: [{key: "manufacturing.orders.mine", label: "Work orders you are on", screen: "Manufacturing/WorkOrders/Find"}],
        find: () => [
            {
                value: probe("mantle.work.ProductionServices.find#ProductionOrders", {mine: "Y", pageSize: 1}).orderRowsCount,
                parameters: {mine: "Y"}
            }
        ]
    },
    "maintenance.door.orders": {
        parcels: [{key: "maintenance.orders.mine", label: "Work orders assigned to you", screen: "Maintenance/WorkOrders/Find"}],
        find: () =>
            readsMaintenance()
                ? [
                      {
                          value: probe("ironstone.maintenance.WorkOrderServices.find#WorkOrderRows", {
                              savedFind: "mine",
                              pageSize: 1
                          }).workOrderListCount,
                          parameters: {savedFind: "mine"}
                      }
                  ]
                : []
    },
    "people.door.decisions": {
        seconds: DEAR,
        parcels: [{key: "people.decisions", label: "Decisions waiting for you", screen: "People/MyTeam"}],
        find: () =>
            may("PEOPLE_REQUEST_APPROVE")
                ? [{value: probe("mantle.humanres.PeopleServices.find#DueWork", {kinds: "decision", pageSize: 1}).dueWorkCount}]
                : []
    },
    // for one who decides without a team: a request that waits in My team has a notice too, and is counted once
    "people.door.approvals": notices(
        "people.approvals",
        "People/Approvals/Notifications",
        [
            "PeoplePositionApproval",
            "PeopleEmploymentChangeApproval",
            "PeopleLeaveApproval",
            "PeopleAttendanceApproval",
            "PeopleExpenseApproval",
            "PeopleAdvanceApproval",
            "PeopleOfferApproval",
            "PeopleTrainingApproval",
            "PeopleReviewStep",
            "PeoplePayrollConfigApproval",
            "PeoplePayAdjustmentApproval",
            "PayrollRunApproval"
        ],
        () => !(may("PEOPLE_REQUEST_APPROVE") && isOpen("people.door.decisions"))
    ),
    "projects.door.items": {
        parcels: [{key: "projects.items.mine", label: "Work items assigned to you", screen: "Projects/WorkItems/List"}],
        find: () => [
            {
                value: inProjects("ironstone.projects.WorkItemServices.find#WorkItems", {list: "mine", withCounts: false})
                    .rowCount,
                parameters: {list: "mine"}
            }
        ]
    },
    "projects.door.reviews": {
        parcels: [{key: "projects.reviews.waiting", label: "Reviews waiting for you", screen: "Projects/Code/MergeRequests"}],
        // git hosting is a feature of the build; without it the screen has no list
        find: () =>
            ec.factory.hasFeature("git")
                ? [
                      {
                          value: inProjects("org.moqui.git.GitReviewServices.find#MergeRequests", {
                              waitingForUserId: ec.user.userId
                          }).mergeRequestListCount,
                          parameters: {list: "waiting"}
                      }
                  ]
                : []
    },
    "projects.door.weeks": {
        seconds: DEAR,
        parcels: [{key: "projects.weeks.approve", label: "Weeks to approve", screen: "Projects/Time/Timesheets"}],
        find: () => [
            {
                value: inProjects("mantle.work.TimesheetServices.find#Timesheets", {list: "toApprove", withCounts: false})
                    .rowListCount,
                parameters: {list: "toApprove"}
            }
        ]
    },
    "admin.door.checks": {
        seconds: 600,
        parcels: [{key: "admin.checks.notReady", label: "Checks not ready", screen: "Admin/Operations/Health"}],
        find: () => [
            {
                value: Array.from(probe("org.moqui.admin.ReadinessServices.get#Readiness", {state: "notReady"}).checks || [])
                    .length,
                parameters: {state: "notReady"}
            }
        ]
    }
}

// a find of Projects, after what its root sets up for the filters of a client's grant
function inProjects(service, parameters) {
    call("mantle.work.ProjectServices.setup#ClientProjectInfo")
    return probe(service, {...parameters, pageSize: 1})
}

// whether the list of another source opens to the user
const isOpen = name =>
    Array.from(call("org.moqui.ui.ShellServices.get#Providers", {hook: "world-source"}).providerList || []).some(
        ({sourceId}) => sourceId === name
    )

/** A parcel's reading; found is its value, parameters and note, or null for one that was not read. */
const readingOf = ({key, label, note, screen}, found, asOf) => ({
    key,
    label: L(label),
    state: !found ? "failed" : found.value == null ? "missing" : Number(found.value) > 0 ? "ok" : "zero",
    value: found?.value == null ? null : Number(found.value),
    late: null,
    unit: "count",
    note: found?.note || (note ? L(note) : null),
    asOf,
    screen: found?.screen || screen,
    parameters: found?.parameters || {}
})

/** What an answer of a source is kept by (Kept.js). */
const keyOf = (name, p) => kept.keyOf(name, sources[name], p)

/** The readings of a source for the user, counted or as they were kept, and after how many seconds to ask again. */
const read = (name, p) =>
    kept.read(name, sources[name], p, (found, asOf) => ({
        readings: sources[name].parcels.flatMap((parcel, at) => (found?.[at] ? [readingOf(parcel, found[at], asOf)] : []))
    }))

/** The readings of a source that failed; none for a name that is not a source of this file. */
const failed = name => (sources[name]?.parcels || []).map(parcel => readingOf(parcel, null, kept.now()))

/** What a source finds now for the user, for a room of the house that counts the same: its values with their parameters. */
const foundBy = name => sources[name].find({})
/** Whether a list of approvals is the user's at all, for a room of the house. */
const isMine = name => sources[name].mine()

;({read, failed, keyOf, facilityOf, noFacility, organizationOf, yours, storesOf, noStore, readsMaintenance, foundBy, isMine})
