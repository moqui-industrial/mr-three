// The baskets at the doors (get#Baskets, DoorSources.js): each person is shown the parcels that are
// theirs and nothing of another; an answer is kept for one person and for as long as what it was counted by holds; and a source
// that fails is said to have failed while the others answer. Each person's baskets are read once. That the number
// of a parcel is the rows of the list it opens is the acceptance spec BasketLists.
// Run: ./moq test mr-three --spec Baskets
const {FACILITY, call, inside, readBaskets, parcelsOf, store, accountOf, notify, write, join, giveRetailWork, signIn} =
    ec.resource.script("component://mr-three/test/BasketsLib.js")
/** A group that may do nothing yet. */
const CLERKS = "THREE_SPEC_CLERKS"
const WORK = "mantle.work.effort.WorkEffortParty"
const [doors, kept, street] = ["DoorSources", "Kept", "StreetSources"].map(name =>
    ec.resource.script(`component://mr-three/service/ironstone/three/${name}.js`)
)
/** Each in the demo's groups and these: a picker of Retail who buys for it too, an approver of bills who is HR and picks too, a
 *  clerk of bills, who approves none and may ask for a purchase, and one who works in one of the stores only. */
const PEOPLE = {
    "warehouse.pick": ["BOSS_PURCHASING", "BOSS_PURCHASING_BUYER"],
    "finance.approve": ["BOSS_PEOPLE", "BOSS_PEOPLE_HR", "BOSS_WAREHOUSE", "BOSS_WAREHOUSE_PICK"],
    "finance.ap": [CLERKS, "BOSS_PURCHASING", "BOSS_PURCHASING_REQUESTER"],
    "commerce.storestaff": []
}
/** Let a party work in an organization. */
const employ = (partyId, toPartyId) =>
    store("mantle.party.PartyRelationship", {
        relationshipTypeEnumId: "PrtAgent",
        fromPartyId: partyId,
        toPartyId,
        toRoleTypeId: "OrgInternal",
        fromDate: ec.user.nowTimestamp
    })
/** Give a group a permission. */
const grant = (userGroupId, userPermissionId) =>
    store("moqui.security.UserGroupPermission", {userGroupId, userPermissionId, fromDate: ec.user.nowTimestamp})

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        store("moqui.security.UserGroup", {userGroupId: CLERKS, description: "Spec"})
        join(PEOPLE)
        // another component's spec in the same database may have left orders to approve in their store: none waits before these
        ec.artifactExecution.disableEntityEca()
        try {
            ec.entity
                .find("mantle.order.OrderHeader")
                .condition({productStoreId: "POPC_DEFAULT", statusId: "OrderPlaced"})
                .updateAll({statusId: "OrderApproved"})
        } finally {
            ec.artifactExecution.enableEntityEca()
        }
        giveRetailWork("BOSS_WH_PICK")
        // one more to approve, in a store of the other organization
        store("mantle.order.OrderHeader", {
            orderId: "BOSS_CS_SO_OTHER",
            productStoreId: "BOSS_COM_DIGITAL",
            statusId: "OrderPlaced"
        })
        write("finance.ap")
        // the last is not People's to list
        notify("finance.approve", "PeopleLeaveApproval", "PayrollRunApproval", "PurchaseOrderApproval")
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("each person has the parcels that are theirs, of the work that is theirs, and a facility that is not is none", {
    when() {
        const seen = {}
        for (const username of Object.keys(PEOPLE)) {
            signIn(username)
            seen[username] = readBaskets(username === "finance.approve" ? "THREE_SPEC_NONE" : FACILITY)
        }
        const basket = (username, name) => seen[username].find(({house}) => house === name)
        const valueOf = (username, name) => parcelsOf(seen[username]).find(({key}) => key === name).value
        return {
            // of the two orders that wait, the one of their store; and of the messages the one that is theirs
            orders: valueOf("commerce.storestaff", "commerce.orders.toApprove"),
            unread: valueOf("finance.ap", "comms.inbox.unread"),
            shown: Object.fromEntries(
                Object.entries(seen).map(([username, baskets]) => [
                    username,
                    parcelsOf(baskets)
                        .map(({key}) => key)
                        .filter(key => !/^comm(on)?s\./.test(key))
                        .sort()
                ])
            ),
            houses: seen["finance.ap"].map(({house}) => house).sort(),
            clock: basket("warehouse.pick", "clockhouse"),
            picker: basket("warehouse.pick", "barn"),
            barn: basket("finance.approve", "barn"),
            scales: basket("finance.ap", "scales")
        }
    },
    then({orders, unread, shown, houses, clock, picker, barn, scales}) {
        // no tasks, which is said too
        clock.state == "zero"
        clock.count == 0
        clock.refreshSeconds == 60
        // beside everyone's tasks and Inbox. To source requests is a buyer's work and to approve bills an approver's, and
        // nothing says that there is more
        shown["warehouse.pick"] == ["purchasing.requests.mine", "purchasing.requests.sourcing", "warehouse.picks.mine"]
        shown["finance.approve"] == ["accounting.bills.review", "people.approvals", "warehouse.picks.mine"]
        shown["finance.ap"] == ["purchasing.requests.mine"]
        shown["commerce.storestaff"] == ["commerce.orders.toApprove"]
        houses == ["clockhouse", "postloft", "scales"]
        orders == 1
        unread == 1
        // a basket is asked for again after its sources' own time
        picker.state == "ok"
        picker.count == 1
        // theirs, and not everybody's
        picker.parcels[0].parameters.assigneePartyId == accountOf("warehouse.pick").partyId
        picker.parcels[0].note == "Biziwork Retail Warehouse"
        scales.refreshSeconds == 300
        // a facility that is not theirs is none
        barn.state == "missing"
        barn.count == 0
        barn.parcels.map(({key, label, state, value, note}) => [key, label, state, value, note]) ==
            [["warehouse.picks.mine", "Picklists assigned to you", "missing", null, "Choose a facility"]]
    }
})

feature("an answer is kept for one person, for what they see and what they may do", {
    when() {
        const picks = "warehouse.door.picks"
        // two people of one organization, in no group
        const [first, second] = ["three.spec.first", "three.spec.second"].map(username => {
            const {partyId} = store("mantle.party.Party", {partyTypeEnumId: "PtyPerson"})
            employ(partyId, "ORG_ZIZI_RETAIL")
            const {userId} = store("moqui.security.UserAccount", {username, partyId})
            return {username, userId, partyId}
        })
        // each changes one thing of what an answer is kept by
        const keys = [
            () => ec.user.internalLoginUser(first.username),
            () => ec.user.internalLoginUser(second.username),
            () => ec.user.setPreference("FacilityActive", FACILITY),
            () => ec.user.setPreference("ACTIVE_ORGANIZATION", "ORG_ZIZI_RETAIL"),
            () => ec.user.setLocale("fr"),
            () => ec.user.setTimeZone("Asia/Tokyo"),
            () =>
                store("moqui.security.UserGroupMember", {
                    userGroupId: CLERKS,
                    userId: second.userId,
                    fromDate: ec.user.nowTimestamp
                }),
            () => grant(CLERKS, "SALES_APPROVE"),
            () => employ(second.partyId, "ORG_ZIZI_SERVICES"),
            // a piece of work, which gives its title; once it is over they are who they were before it
            () => store(WORK, {workEffortId: "IRON-3", partyId: second.partyId, roleTypeId: "Assignee", fromDate: "2026-01-01 00:00:00"}), // prettier-ignore
            () => ec.entity.find(WORK).condition({partyId: second.partyId}).updateAll({thruDate: ec.user.nowTimestamp})
        ].map(change => {
            change()
            return doors.keyOf(picks)
        })
        const orders = "sales.door.orders",
            asked = {facilityId: "BOSS_WH_RETURNS"}
        const same = [
            [doors.keyOf(picks), keys[keys.length - 1]],
            [doors.keyOf(orders, asked), doors.keyOf(orders)]
        ]
        // the wheel mill has a plant of its own, chosen in Manufacturing
        const {sources} = ec.resource.script("component://mr-three/service/ironstone/three/rooms/manufacturing.js"),
            mill = () => kept.keyOf("manufacturing.room.orders", sources["manufacturing.room.orders"])
        same.push([mill(), (ec.user.setPreference("FacilityActive", "BOSS_WH_RETURNS"), mill())])
        const former = mill()
        ec.user.setPreference("ManufacturingPlantActive", "BOSS_MFG_LINE_A")
        keys.push(doors.keyOf(picks, asked), doors.keyOf(orders), former, mill())
        // one the shell tells of, and sessions that may do less than the person: their agent's, and by an access token
        const none = [
            doors.keyOf("commons.door.tasks"),
            withWithheld({permissions: ["PURCHASE_REQUEST_CREATE"]}, () => doors.keyOf(picks))
        ]
        const {accessToken} = call("org.moqui.impl.UserServices.create#UserAccessToken", {description: "Spec"})
        ec.user.logoutUser()
        const signedIn = ec.user.loginUserKey(accessToken, "git")
        none.push(doors.keyOf(picks))
        return {keys, same, none, signedIn}
    },
    then({keys, same, none, signedIn}) {
        keys.every(key => /^[0-9a-f]{64}$/.test(key))
        new Set(keys).size == 14
        same.filter(([key, other]) => key !== other) == []
        signedIn
        none == [null, null, null]
    }
})

feature(
    "who has no facility and no store is told so, and is asked to choose none; who reads no work orders has none, and no list of them",
    {
        when() {
            const {partyId} = store("mantle.party.Party", {partyTypeEnumId: "PtyPerson"})
            employ(partyId, "BOSS_ACCT_NEWCO")
            store("moqui.security.UserAccount", {username: "three.spec.new", partyId})
            join({"three.spec.new": ["BOSS_WAREHOUSE", "BOSS_COMMERCE"]})
            signIn("three.spec.new")
            const read = name => doors.read(name, {}).readings.map(({state, value, note}) => [state, value, note])
            return {
                carts: street.read("warehouse.street.putaway", {}).readings.map(({state, text}) => [state, text]),
                picks: read("warehouse.door.picks"),
                orders: read("commerce.door.orders"),
                repairs: [read("maintenance.door.orders"), street.read("maintenance.street.orders", {})],
                // an organization that is not among the person's own has its name all the same
                named: doors.organizationOf({}, {}, "ironstone.warehouse.AccessServices.get#SharedContext")
            }
        },
        then({carts, picks, orders, repairs: [mine, {list, readings}], named}) {
            const none = "You have no facility to work in"
            assert.deepEqual([carts, picks], [[["missing", "To put away: " + none]], [["missing", null, none]]])
            assert.deepEqual(orders, [["missing", null, "No store is yours to work in"]])
            mine == []
            !list && readings == []
            named.id == "BOSS_ACCT_NEWCO"
            named.name == "Accounting Demo Startup"
        }
    }
)

feature("an answer is given again until its time is over, and not once the right it was counted by has ended", {
    when() {
        const start = Number(ec.user.nowTimestamp),
            at = seconds => ec.user.setEffectiveTime(start + seconds * 1000),
            // each parcel's state, and how many seconds after the start it was counted
            bills = () =>
                inside("component://mr-boss/screen/Accounting.xml", () => doors.read("accounting.door.bills", {}).readings).map(
                    ({state, asOf}) => [state, (Date.parse(asOf) - start) / 1000]
                )
        at(0)
        signIn("finance.ap")
        const {userGroupPermissionId} = grant(CLERKS, "INVOICE_APPROVE")
        const read = [0, 59, 60].map(seconds => {
            at(seconds)
            return bills()
        })
        // in two organizations, with none of them chosen
        const {partyRelationshipId} = employ(ec.user.userAccount.partyId, "ORG_ZIZI_SERVICES")
        read.push(bills())
        store("mantle.party.PartyRelationship", {partyRelationshipId, thruDate: ec.user.nowTimestamp})
        store("moqui.security.UserGroupPermission", {userGroupPermissionId, thruDate: ec.user.nowTimestamp})
        read.push(bills())
        return {read}
    },
    then({read}) {
        read == [[["ok", 0]], [["ok", 0]], [["ok", 60]], [["missing", 60]], []]
    }
})

feature(
    "notices are nobody's who may not approve, though their list opens to an administrator, nor theirs who decide in My team",
    {
        when() {
            const notices = (username, name) => {
                signIn(username)
                return doors.read(name, {}).readings.map(({key, state}) => [key, state])
            }
            return {
                clerk: notices("finance.ap", "marketing.door.approvals"),
                manager: notices("people.manager", "people.door.approvals"),
                hr: notices("finance.approve", "people.door.approvals")
            }
        },
        then({clerk, manager, hr}) {
            clerk == []
            manager == []
            hr == [["people.approvals", "ok"]]
        }
    }
)

feature("a source that fails is said to have failed, by the names of its parcels, and the others answer", {
    when() {
        // the framework names a source that failed (call#Providers, failedParts), and tells nothing else of it
        const answers = {
                "warehouse.door.picks": null,
                "warehouse.door.counts": [2, 3].map(value => ({key: "counts", state: "ok", value}))
            },
            services = {
                "get#Providers": () => ({
                    providerList: Object.keys(answers).map(sourceId => ({sourceId, app: "Warehouse"}))
                }),
                "call#Providers": ({sourceId}) =>
                    answers[sourceId]
                        ? {results: [{readings: answers[sourceId], refreshSeconds: 60}]}
                        : {failedParts: [{sourceId}]}
            }
        const module = ec.resource.getLocationText("component://mr-three/service/ironstone/three/Space.js", false)
        const {baskets} = runInContext(module, {
            ec: {
                message: {messageInfos: []},
                resource: {
                    script: location =>
                        location.endsWith("/ScriptLib.js")
                            ? {checkedCall: (name, parameters) => services[name.split(".").pop()](parameters)}
                            : ec.resource.script(location)
                }
            }
        })
        return {baskets: baskets({}).map(({house, state, count, parcels}) => [house, state, count, parcels])}
    },
    then({baskets}) {
        // the sum of those that were read
        baskets.map(([house, state, count]) => [house, state, count]) == [["barn", "ok", 5]]
        baskets[0][3].map(({key, label, state, value}) => [key, label, state, value]) ==
            [
                ["warehouse.picks.mine", "Picklists assigned to you", "failed", null],
                ["counts", null, "ok", 2],
                ["counts", null, "ok", 3]
            ]
    }
})
