// Every parcel of the town's baskets (DoorSources.js), each for someone who has work in its list: the number it says is the rows that
// the list's own service answers, in its app, with the parameters the parcel gives. The rules of a basket are Baskets.spec's.
// Run: ./moq accept mr-three --spec BasketLists
const {FACILITY, LISTS, call, readBaskets, parcelsOf, count, store, accountOf, notify, write, party, join, giveRetailWork} =
    ec.resource.script("component://mr-three/test/BasketsLib.js")
const LEAVE = "mantle.humanres.LeaveServices."
/** People who between them have work in every app, each in the demo's groups and these: a Services developer who also mends, a Retail
 *  manager with a hand in most of its apps, a service agent who looks after the server, and an approver of bills who is HR
 *  too. */
const PEOPLE = {
    "joe.developer": ["BOSS_MAINTENANCE", "BOSS_MAINTENANCE_EXECUTE", "BOSS_PURCHASING", "BOSS_PURCHASING_REQUESTER"],
    "people.manager": [
        ...[
            "BOSS_SALES",
            "BOSS_SALES_REP",
            "BOSS_COMMERCE",
            "BOSS_COMMERCE_MANAGER",
            "BOSS_MARKETING",
            "BOSS_MARKETING_APPROVER"
        ],
        ...["BOSS_PURCHASING", "BOSS_PURCHASING_BUYER", "BOSS_PURCHASING_APPROVE"],
        ...["BOSS_WAREHOUSE", "BOSS_WAREHOUSE_PICK", "BOSS_WAREHOUSE_INSPECT", "BOSS_WAREHOUSE_COUNT"],
        ...["BOSS_MANUFACTURING", "BOSS_MANUFACTURING_SUPERVISE"]
    ],
    "customerservice.agent": ["BOSS_ADMIN", "BOSS_ADMIN_READ"],
    "finance.approve": ["BOSS_PEOPLE", "BOSS_PEOPLE_HR"]
}
/** The work they have, where the demo data gives it to somebody else or has none. */
function fixture() {
    const now = ec.user.nowTimestamp,
        manager = "BOSS_PPL_HANNAH",
        developer = "ORG_ZIZI_JD",
        colleague = "ORG_ZIZI_BD",
        developerId = accountOf("joe.developer").userId
    join(PEOPLE)

    // the developer: an internal message beside the mail of the demo, a voicemail not heard and one that was, a review asked, a colleague's week to approve, a work order
    write("joe.developer")
    const {voicemailBoxId} = store("moqui.call.VoicemailBox", {userId: developerId, attachAudio: "N", attachTranscript: "N"})
    for (const heardDate of [null, now])
        store("moqui.call.Voicemail", {voicemailBoxId, folder: "inbox", receivedDate: now, durationMs: 1000, heardDate})
    const [request] = ec.entity.find("moqui.resource.GitMergeRequest").condition("authorUserId", "EX_JOHN_DOE").list()
    store("moqui.resource.GitMergeRequestReviewer", {
        mergeRequestId: request.mergeRequestId,
        userId: developerId,
        statusId: "GmrrRequested"
    })
    party("mantle.work.effort.WorkEffortParty", {workEffortId: "SUPP"}, developer, "ProjectManager")
    const [week] = ec.entity.find("mantle.work.time.Timesheet").condition("statusId", "TmshCompleted").list()
    store("mantle.work.time.Timesheet", {timesheetId: week.timesheetId, partyId: colleague})
    party("mantle.work.effort.WorkEffortParty", {workEffortId: "BOSS_MNT_WO_AHU"}, developer, "Assignee")

    // the manager: a deal, a quote and an order on hold, a picklist, a production run, notices of which Marketing's list has two and
    // Purchasing's one, and a report's leave to decide
    giveRetailWork(manager)
    const {salesOpportunityId} = store("mantle.sales.opportunity.SalesOpportunity", {
        opportunityName: "Spec deal",
        typeEnumId: "SotOpportunity",
        statusId: "SalesOppOpen",
        organizationPartyId: "ORG_ZIZI_RETAIL"
    })
    for (const [partyId, roleTypeId] of [
        ["ORG_ZIZI_RETAIL", "OrgInternal"],
        [manager, "SalesRepresentative"]
    ])
        party("mantle.sales.opportunity.SalesOpportunityParty", {salesOpportunityId}, partyId, roleTypeId)
    for (const orderId of ["BOSS_SAL_QTE_WINGTIP", "BOSS_CS_SO_HELD"])
        party("mantle.order.OrderPartParty", {orderId, orderPartSeqId: "01"}, manager, "SalesRepresentative")
    party("mantle.work.effort.WorkEffortParty", {workEffortId: "BOSS_WH_LOAD"}, manager, "Worker")
    party("mantle.work.effort.WorkEffortParty", {workEffortId: "BOSS_MFG_RUN_A"}, manager, "Worker")
    notify("people.manager", "MarketingSendApproval", "MarketingPageReview", "PeopleLeaveApproval", "PurchaseOrderApproval")
    const employment = {partyRelationshipIds: ["BOSS_PPL_TOMAS_EMP"], leavePolicyId: "BOSS_PPL_LP_ANNUAL"},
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
        partyRelationshipId: "BOSS_PPL_TOMAS_EMP",
        leaveTypeEnumId: "PltAnnual",
        fromDate: year + "-06-02",
        dayPartEnumId: "LdpMorning"
    })
    notify("finance.approve", "PeopleLeaveApproval", "PayrollRunApproval")
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        fixture()
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("each parcel there is says how many rows its list has", {
    when() {
        const counted = {},
            seen = {}
        for (const username of Object.keys(PEOPLE)) {
            login(username)
            seen[username] = readBaskets(FACILITY)
            count(counted, parcelsOf(seen[username]))
        }
        const house = (username, name) => seen[username].find(basket => basket.house === name)
        return {counted, guild: house("people.manager", "guild"), seal: house("customerservice.agent", "seal")}
    },
    then({counted, guild, seal}) {
        Object.keys(counted).sort() == Object.keys(LISTS).sort()
        Object.entries(counted).filter(([, {value, rows}]) => value !== rows) == []
        Object.entries(counted)
            .filter(([, {rows}]) => !rows)
            .map(([key]) => key) == []
        // the mail and the message
        counted["comms.inbox.unread"].value == 2
        // a request that waits in My team has a notice too, and is counted once
        guild.parcels.map(({key}) => key) == ["people.decisions"]
        // the dearest list is asked for least
        seal.refreshSeconds == 600
    }
})
