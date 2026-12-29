// What Baskets.spec and the acceptance spec BasketLists share: the list each parcel opens and how many rows it has for the person
// signed in, and work for people of the demo data. A parcel of a source that has no list here fails both.
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const VILLAGE = "component://mr-three/screen/village.xml",
    BASKETS = "ironstone.three.SpaceServices.get#Baskets",
    FACILITY = "ZIRET_WH"
const notices = "org.moqui.ui.NotificationServices.get#UserNotifications"
/** The approval topics as an app's own Approvals screen names them. */
const topicsOf = screen => {
    const source = ec.resource.getLocationText("component://mr-boss/screen/" + screen + ".xml", false)
    return source
        .match(/field="notificationTopics"\s+from="\[([^\]]*)\]/)[1]
        .split(",")
        .map(topic => topic.trim().replace(/'/g, ""))
}
/** By parcel: its list's service, where the rows are in its answer, and what its screen asks for besides the parameters it was opened
 *  with. */
const LISTS = {
    "commons.tasks.overdue": ["ironstone.commons.TaskServices.find#TaskRows", "rowList"],
    "commons.tasks.today": ["ironstone.commons.TaskServices.find#TaskRows", "rowList"],
    // by the operation its page calls, which the suite answers with internal messages beside the mail
    "comms.inbox.unread": [
        "org.moqui.comms.InboxServices.run#Operation",
        "result.threadList",
        ({view}) => ({operation: "find#InboxRows", parameters: {view, unreadOnly: true, pageSize: 200}})
    ],
    "comms.voicemail.unheard": ["org.moqui.call.VoicemailServices.find#Voicemails", "voicemailList"],
    "commerce.orders.toApprove": ["mantle.order.StoreOperationsServices.find#StoreOrders", "orders"],
    "accounting.bills.review": ["mantle.account.InvoiceServices.find#Payables", "records"],
    "sales.opportunities.mine": [
        "mantle.sales.OpportunityServices.find#Opportunities",
        "opportunityList",
        () => ({typeEnumId: "SotOpportunity", statusId: "SalesOppOpen"})
    ],
    "sales.quotes.mine": ["mantle.order.SalesQuoteServices.find#Quotes", "quoteList", () => ({state: "open"})],
    "sales.orders.blocked": ["mantle.sales.SalesWorkspaceServices.find#SalesOrders", "orderList"],
    "marketing.approvals": [notices, "notificationList", () => ({topicList: topicsOf("Marketing/Campaigns/Approvals")})],
    "customerservice.cases.mine": [
        "ironstone.customerservice.CaseServices.find#Cases",
        "cases",
        () => ({appRoot: "CustomerService"})
    ],
    "purchasing.approvals": [notices, "notificationList", () => ({topicList: topicsOf("Purchasing/Approvals")})],
    "purchasing.requests.mine": ["ironstone.purchasing.RequestServices.find#PurchaseRequests", "requestRows"],
    "purchasing.requests.sourcing": ["ironstone.purchasing.RequestServices.find#PurchaseRequests", "requestRows"],
    "warehouse.picks.mine": ["ironstone.warehouse.PickingServices.get#Picklists", "picklistRows"],
    "warehouse.inspections.mine": ["ironstone.warehouse.InspectionServices.get#InspectionList", "inspections"],
    "warehouse.counts.mine": ["ironstone.warehouse.CountServices.get#CountList", "counts"],
    "manufacturing.orders.mine": ["mantle.work.ProductionServices.find#ProductionOrders", "orderRows"],
    "maintenance.orders.mine": ["ironstone.maintenance.WorkOrderServices.find#WorkOrderRows", "workOrderList"],
    "people.decisions": ["mantle.humanres.PeopleServices.find#DueWork", "dueWork", () => ({kinds: "decision"})],
    "people.approvals": [notices, "notificationList", () => ({topicList: topicsOf("People/Approvals")})],
    "projects.items.mine": ["ironstone.projects.WorkItemServices.find#WorkItems", "rowList", () => ({withCounts: false})],
    "projects.reviews.waiting": [
        "org.moqui.git.GitReviewServices.find#MergeRequests",
        "mergeRequestList",
        () => ({waitingForUserId: ec.user.userId})
    ],
    "projects.weeks.approve": ["mantle.work.TimesheetServices.find#Timesheets", "rowList", () => ({withCounts: false})],
    "admin.checks.notReady": ["org.moqui.admin.ReadinessServices.get#Readiness", "checks"]
}

/** Sign a person in as the framework itself does, with no password to check, which is most of what a sign-in costs. */
function signIn(username) {
    if (!ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
}
/** Run as the person, inside a screen of an app as a request to it would; its answer, or the error it was refused with. */
function inside(location, run) {
    const artifacts = ec.artifactExecution
    artifacts.enableAuthz()
    artifacts.push(location, "AT_XML_SCREEN", "AUTHZA_VIEW", true)
    try {
        return run()
    } finally {
        ec.message.clearErrors()
        artifacts.pop()
        artifacts.disableAuthz()
    }
}
/** What Accounting's own Home says is overdue from an organization's customers, for the person signed in. The demo's is no fixed amount:
 *  its credit with no due date is past due from the day after it is booked. It is booked on the loader's day, in US Central, and the
 *  organization's day is UTC's, so 380 is 355 from the evening of the load on, and at once for a load in the evening. */
const overdueAtHome = organizationPartyId =>
    inside("component://mr-boss/screen/Accounting.xml", () =>
        call("ironstone.accounting.HomeServices.get#Summary", {organizationPartyId}).summary.arOverdue.toNumber()
    )
const readBaskets = facilityId => Array.from(inside(VILLAGE, () => call(BASKETS, {facilityId}).baskets) || [])
const parcelsOf = baskets => baskets.flatMap(({parcels}) => Array.from(parcels))
/** What an app's root does before any of its screens, besides the organizations: the stores and the projects its filters read. */
const ROOTS = {
    Commerce: "ironstone.commerce.ContextServices.setup#StoreScope",
    Projects: "mantle.work.ProjectServices.setup#ClientProjectInfo"
}
/** How many rows the list of a parcel has. */
function rowsOf({key, path, parameters}) {
    const [service, field, asks] = LISTS[key],
        app = path.split("/")[0]
    return inside("component://mr-boss/screen/" + app + ".xml", () => {
        call("mantle.party.PartyServices.setup#UserOrganizationInfo")
        if (ROOTS[app]) call(ROOTS[app])
        const answer = call(service, {pageSize: 200, ...(asks ? asks(parameters) : {}), ...parameters})
        return Array.from(field.split(".").reduce((part, name) => part[name], answer)).length
    })
}

/** By parcel key, what it says and the rows of its list, for the parcels not counted yet and those that said none before. */
function count(counted, parcels) {
    for (const parcel of parcels)
        if (!counted[parcel.key] || (parcel.value && !counted[parcel.key].rows))
            counted[parcel.key] = {value: parcel.value, rows: rowsOf(parcel)}
}

const store = (entity, fields) => call("store#" + entity, fields)
const accountOf = username => ec.entity.find("moqui.security.UserAccount").condition("username", username).one()
const notify = (username, ...topics) =>
    topics.forEach(topic =>
        ec
            .makeNotificationMessage()
            .topic(topic)
            .userIds([accountOf(username).userId])
            .message({text: "Spec"})
            .send()
    )
/** Send people an internal message. */
const write = (...usernames) =>
    call("mantle.party.CommunicationServices.create#Message", {
        subject: "Spec",
        body: "Spec",
        toPartyIdList: usernames.map(username => accountOf(username).partyId)
    })
/** Put a party on a record, in a role. */
function party(entity, record, partyId, roleTypeId) {
    store("mantle.party.PartyRole", {partyId, roleTypeId})
    store(entity, {...record, partyId, roleTypeId, fromDate: ec.user.nowTimestamp})
}
/** Let people into the village and into the groups named with each, which another spec of the run may have done. */
function join(people) {
    for (const [username, groups] of Object.entries(people)) {
        const {userId} = accountOf(username)
        for (const userGroupId of ["THREE_WORLD_USERS", ...groups])
            if (!ec.entity.find("moqui.security.UserGroupMember").condition({userGroupId, userId}).count())
                store("moqui.security.UserGroupMember", {userGroupId, userId, fromDate: ec.user.nowTimestamp})
    }
}
/** The event is in the calendar of a household, which is made for it and stays, as those of other specs do. */
function inHouseholdCalendar(workEffortId) {
    const householdPartyId = atHome(workEffortId + "_OWNER"),
        calendarId = workEffortId + "_CALENDAR",
        make = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).create()
    make("mantle.work.calendar.Calendar", {
        ...{calendarId, calendarName: "Family", calendarKindEnumId: "CalkShared"},
        ...{ownerPartyId: householdPartyId, isDefault: "N"}
    })
    make("mantle.work.calendar.CalendarWorkEffort", {calendarId, workEffortId})
}
/** A person who has a household on this server and works nowhere here, with an account of that id; the household's id. They stay in the database,
 *  as those of other specs do. */
function atHome(userId) {
    const householdPartyId = userId + "_HOME",
        make = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).create(),
        party = (partyId, partyTypeEnumId) =>
            make("mantle.party.Party", {partyId, partyTypeEnumId, ownerPartyId: householdPartyId})
    party(householdPartyId, "PtyOrganization")
    make("mantle.party.Organization", {partyId: householdPartyId, organizationName: "Jones Household"})
    for (const roleTypeId of ["OrgInternal", "OrgHousehold"])
        make("mantle.party.PartyRole", {partyId: householdPartyId, roleTypeId})
    party(userId, "PtyPerson")
    make("mantle.party.Person", {partyId: userId, firstName: "Sam", lastName: "Jones"})
    make("mantle.party.PartyRelationship", {
        ...{partyRelationshipId: userId, relationshipTypeEnumId: "PrtMember", toRoleTypeId: "OrgInternal"},
        ...{fromPartyId: userId, toPartyId: householdPartyId, fromDate: ec.user.nowTimestamp}
    })
    make("moqui.security.UserAccount", {userId, partyId: userId, username: userId, userFullName: "Sam Jones"})
    return householdPartyId
}
/** Give a person of Retail an inspection, a stock count and a purchase request of the demo's, and its stores an order to approve. */
function giveRetailWork(partyId) {
    store("mantle.product.quality.QualityInspection", {qualityInspectionId: "BOSS_WH_INSP", inspectorPartyId: partyId})
    store("mantle.product.asset.InventoryCount", {physicalInventoryId: "BOSS_WH_COUNT", assigneePartyId: partyId})
    store("mantle.request.Request", {requestId: "BOSS_PUR_REQ_A", filedByPartyId: partyId})
    store("mantle.order.OrderHeader", {orderId: "BOSS_CS_SO_PICK", statusId: "OrderPlaced"})
}
/** Have a report of people.manager's ask for a morning of leave on a day of June next year, each spec for one of its own, which is then
 *  theirs to decide. */
function askForLeave(day) {
    const LEAVE = "mantle.humanres.LeaveServices.",
        partyRelationshipId = "BOSS_PPL_TOMAS_EMP",
        employment = {partyRelationshipIds: [partyRelationshipId], leavePolicyId: "BOSS_PPL_LP_ANNUAL"},
        year = new Date().getFullYear() + 1
    call(LEAVE + "assign#Policy", {...employment, fromDate: "2026-01-02", reason: "Spec"})
    call(LEAVE + "allocate#Leave", {
        ...employment,
        amount: "5",
        periodFromDate: year + "-01-01",
        periodThruDate: year + "-12-31",
        operationKey: "THREE_SPEC_LEAVE"
    })
    call(LEAVE + "submit#Request", {
        partyRelationshipId,
        leaveTypeEnumId: "PltAnnual",
        fromDate: `${year}-06-${day}`,
        dayPartEnumId: "LdpMorning"
    })
}

;({
    ...{
        FACILITY,
        LISTS,
        call,
        inside,
        signIn,
        overdueAtHome,
        readBaskets,
        parcelsOf,
        rowsOf,
        count,
        store,
        accountOf,
        notify,
        write,
        party,
        join,
        atHome,
        inHouseholdCalendar
    },
    giveRetailWork,
    askForLeave
})
