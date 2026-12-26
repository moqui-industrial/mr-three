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
const {
    checkedCall: call,
    checkedProbe: probe,
    uncheckedCall,
    find,
    nowMillis,
    reasonCode
} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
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
// is no list to count, and one asked for that is not theirs, or that there is not, is none.
const inFacility = (key, label, screen, service, field, asked) => ({
    ofFacility: true,
    parcels: [{key, label, screen}],
    find({facilityId}) {
        const facility = facilityId ? theirFacility(facilityId) : chosenFacility()
        if (!facility) return [{value: null, note: L("Choose a facility"), screen: "Warehouse/Home"}]
        const parameters = {...asked(), facilityId: facility.id}
        return [{value: probe(service, {...parameters, pageSize: 1})[field], parameters, note: facility.name}]
    }
})
const WAREHOUSE = "ironstone.warehouse.AccessServices."
function chosenFacility() {
    const {facilityId: id, facilityName: name} = call(WAREHOUSE + "get#SharedContext", {appRoot: "Warehouse"})
    return id ? {id, name} : null
}
// Asked of Warehouse's own choices, which leave out what is not theirs; its context refuses it, an error in the log for each
// address with a wrong id
function theirFacility(facilityId) {
    const asked = {appRoot: "Warehouse", choice: "facilities", selected: facilityId}
    const found = Array.from(call(WAREHOUSE + "get#Choices", asked).options || []).find(({value}) => value === facilityId)
    return found ? {id: found.value, name: found.label} : null
}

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
            {key: "commons.tasks.overdue", label: "Tasks overdue", screen: "Commons/Tasks/List"},
            {key: "commons.tasks.today", label: "Tasks due today", screen: "Commons/Tasks/List"}
        ],
        find() {
            const {counts} = probe("ironstone.commons.TaskServices.find#TaskRows", {list: "overdue", pageSize: 1})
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
                note: "In your stores",
                screen: "Commerce/Orders/Orders"
            }
        ],
        find() {
            // the stores of someone who works in some of them only, which the app's filters read
            call("ironstone.commerce.ContextServices.setup#StoreScope")
            const asked = {statusId: "OrderPlaced"}
            const found = probe("mantle.order.StoreOperationsServices.find#StoreOrders", {...asked, pageSize: 1})
            return [{value: found.ordersCount, parameters: asked}]
        }
    },
    "accounting.door.bills": {
        parcels: [{key: "accounting.bills.review", label: "Bills awaiting approval", screen: "Accounting/Payables/Bills"}],
        find(p, {activeOrg, userOrgList}) {
            if (!may("INVOICE_APPROVE")) return []
            const shared = call("ironstone.accounting.AccessServices.get#SharedContext"),
                ids = Array.from(shared.organizationPartyIds || []),
                organizationPartyId = shared.activeOrganizationPartyId || (ids.length === 1 ? ids[0] : null)
            if (!organizationPartyId) return [{value: null, note: L("Choose an organization")}]
            const asked = {organizationPartyId, queue: "review"}
            const found = probe("mantle.account.InvoiceServices.find#Payables", {...asked, pageSize: 1})
            const organization = [activeOrg, ...Array.from(userOrgList || [])].find(row => row?.partyId === organizationPartyId)
            return [{value: found.recordsCount, parameters: asked, note: organization?.organizationName}]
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
                note: "In your organizations",
                screen: "Purchasing/Requests/PurchaseRequests"
            }
        ],
        // to source them is a buyer's work
        find: () =>
            ["mineOpen", ...(may("PURCHASE_ORDER_EDIT") ? ["sourcing"] : [])].map(view => ({
                value: probe("ironstone.purchasing.RequestServices.find#PurchaseRequests", {
                    appRoot: "Purchasing",
                    view,
                    pageSize: 1
                }).requestRowsCount,
                parameters: {view}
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
        find: () => [
            {
                value: probe("ironstone.maintenance.WorkOrderServices.find#WorkOrderRows", {savedFind: "mine", pageSize: 1})
                    .workOrderListCount,
                parameters: {savedFind: "mine"}
            }
        ]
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

const now = () => new Date(nowMillis()).toISOString()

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

function count(source, p) {
    const asOf = now(),
        // what every root of the suite does first: the organizations and facilities the filters of its grants read
        organizations = call("mantle.party.PartyServices.setup#UserOrganizationInfo")
    let found
    try {
        found = source.find(p, organizations)
    } catch (error) {
        // a list that opens and then refuses the person holds nothing for them; anything else is a source that failed
        if (ec.message.errorClass(error) !== "unauthorized" && !/_DENIED$/.test(reasonCode(error) || "")) throw error
        found = []
    }
    return source.parcels.flatMap((parcel, at) => (found[at] ? [readingOf(parcel, found[at], asOf)] : []))
}

/** What an answer is kept by: the person, what they see (their organizations, the facility, the language, the zone a day begins in)
 *  and what they may do (their groups and the permissions these have), so an answer ends with a right it was counted by. What else
 *  changes a list, as a row of it does, shows when the answer's seconds are over. Null for an answer that is not kept: one the shell
 *  tells of, and any in a session that may do less than the person (an agent's, an access token's). */
function keyOf(name, {facilityId} = {}) {
    const {pushed, ofFacility} = sources[name],
        {userId, agentAtWork, loginKeyKind, locale, timeZone} = ec.user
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
            ofFacility ? facilityId || ec.user.getPreference("FacilityActive") : null,
            String(locale),
            String(timeZone),
            groupIds,
            Array.from(granted.filterByDate("fromDate", "thruDate", null), row => row.userPermissionId).sort()
        ])
    )
}

/** The readings of a source for the user, counted or as they were kept, and after how many seconds to ask again. */
function read(name, p) {
    const source = sources[name],
        refreshSeconds = source.seconds || 60,
        key = keyOf(name, p),
        kept = ec.cache.getCache("mr-three.doors"),
        known = key && kept.get(key)
    if (known && known.until > nowMillis()) return {readings: known.readings, refreshSeconds}
    const readings = count(source, p)
    if (key) kept.put(key, {until: nowMillis() + refreshSeconds * 1000, readings})
    return {readings, refreshSeconds}
}

/** The readings of a source that failed; none for a name that is not a source of this file. */
const failed = name => (sources[name]?.parcels || []).map(parcel => readingOf(parcel, null, now()))

;({read, failed, keyOf})
