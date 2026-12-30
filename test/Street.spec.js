// What stands in the street (get#StreetState, StreetSources.js) and what an administrator of the village says of it (StreetAdmin.js). Who
// gets nothing of an app is WorldSources.spec's; what the apps themselves answer, each number the rows of its list, is
// acceptance/StreetLists.spec's.
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {inHouseholdCalendar} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml",
    STREET = "ironstone.three.StreetServices.",
    REPORTS = "org.moqui.report.ReportServices.",
    ORG = "ORG_ZIZI_RETAIL"
const INSIGHTS = "component://mr-boss/screen/Insights.xml"
const layout = ec.resource.script("component://mr-three/script/Town.js").layout()

// run in the village, or another app, as a request of the user would: what it answers, or the errors
function as(username, run, root = VILLAGE) {
    const artifacts = ec.artifactExecution,
        disabled = artifacts.authzDisabled()
    // who is signed in stays so: a sign-in is much of what one of these costs
    const isOther = ec.user.username !== username
    if (isOther && !ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
    try {
        artifacts.enableAuthz()
        artifacts.push(root, "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            const out = run()
            return ec.message.hasError() ? {refused: ec.message.errorsString} : out
        } finally {
            artifacts.pop()
        }
    } catch (error) {
        return {refused: String(error.message || error)}
    } finally {
        ec.message.clearErrors()
        if (disabled) artifacts.disableAuthz()
        if (isOther) ec.user.internalLoginUser("john.doe")
    }
}
const run = (name, parameters) =>
    ec.service
        .sync()
        .name(STREET + name)
        .parameters(parameters || {})
        .call() || {}
const entered = []
const enter = (userId, ...groups) =>
    ["THREE_WORLD_USERS", ...groups].forEach(userGroupId => {
        entered.push({userGroupId, userId})
        call("store#moqui.security.UserGroupMember", {userGroupId, userId, fromDate: ec.user.nowTimestamp})
    })
const userIdOf = username => ec.entity.find("moqui.security.UserAccount").condition("username", username).one().userId
const THREE = "component://mr-three/service/ironstone/three/"
/** A module as it is, but for those it asks that are given in its stead. */
const load = (location, stubs) =>
    runInContext(ec.resource.getLocationText(location, false), {
        ec: {
            message: ec.message,
            l10n: ec.l10n,
            entity: ec.entity,
            resource: {
                expand: (...given) => ec.resource.expand(...given),
                script: location => stubs[location] || ec.resource.script(location)
            }
        }
    })
/** The street of a person with another Space.js than the village has, in the frame of the service, whose grant reads the sources. */
const streetWith = (space, username = "john.doe") =>
    as(username, () => {
        ec.artifactExecution.push(STREET + "get#StreetState", "AT_SERVICE", "AUTHZA_VIEW", true)
        try {
            return load(THREE + "Street.js", {[THREE + "Space.js"]: space}).state()
        } finally {
            ec.artifactExecution.pop()
        }
    })
/** Space.js as it is, but for the sources of the street that are open to the person: of them only this one, as no other is asked for here. */
const only = source => {
    const space = ec.resource.script(THREE + "Space.js")
    return {...space, open: () => space.open().filter(({sourceId}) => sourceId === source)}
}
const today = (later = 0) => ec.l10n.format(new Date(Number(ec.user.nowTimestamp) + later * 86400000), "yyyy-MM-dd")

const PANEL = {
    visualization: "stat",
    queries: [
        {
            datasetId: "mantle-sales-orders",
            aggregations: [{id: "orders", type: "cardinality", role: "metric", params: {field: "orderId"}}]
        }
    ]
}
const saveBoard = (id, userGroupId, panels) =>
    call(REPORTS + "save#Definition", {
        definition: {
            ...{id, type: "dashboard", title: "Spec board", userGroupId},
            body: {panels, layout: {type: "autoGrid", items: Object.keys(panels).map(panelId => ({panelId}))}}
        }
    })

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        // in all of their organizations, unless a feature says of which
        ec.user.setPreference("ACTIVE_ORGANIZATION", null)
    },
    // the specs share a database, and another asks as the same people without the grant
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        entered.forEach(where => ec.entity.find("moqui.security.UserGroupMember").condition(where).deleteAll())
    }
})

feature("the day has the person's own holiday, and an event only where it is for everybody and not of a household", {
    when() {
        const partyId = ec.user.userAccount.partyId,
            days = {workEffortTypeEnumId: "WetEvent", allDayStart: today(), allDayEnd: today(), ownerPartyId: partyId}
        // the source alone, as nothing else of the street is asked here
        const dayOf = () => {
            ec.cache.getCache("mr-three.doors").clear()
            return call("ironstone.three.StreetSources.get#CommonsDay").day
        }
        const before = dayOf()
        for (const [workEffortId, visibilityEnumId, more] of [
            ["THREE_FAIR", "WevAllUsers"],
            ["THREE_DINNER", "WevAllUsers"],
            ["THREE_MINE", "WevRestricted"],
            ["THREE_NEXT", "WevAllUsers", {allDayStart: today(1), allDayEnd: today(1)}],
            ["THREE_OFF", "WevAllUsers", {statusId: "WeCancelled"}]
        ]) {
            call("create#mantle.work.effort.WorkEffort", {
                ...{...days, workEffortId, visibilityEnumId, workEffortName: workEffortId},
                ...more
            })
            call("create#mantle.work.effort.WorkEffortParty", {
                workEffortId,
                partyId,
                roleTypeId: "Attendee",
                fromDate: "2020-01-01 00:00:00"
            })
        }
        inHouseholdCalendar("THREE_DINNER")
        return {before, day: dayOf()}
    },
    then({before, day}) {
        assert.deepEqual(before.events, [])
        assert.deepEqual(day.events, [
            {title: "THREE_FAIR", path: "Commons/Calendar/EventDetail", parameters: {workEffortId: "THREE_FAIR"}}
        ])
        day.holiday === null
    }
})

feature("a sign is up for who may read its dashboard and for nobody else, and only an administrator of the village puts one up", {
    when() {
        const [readerId, staffId] = ["insights.author", "warehouse.receive"].map(userIdOf)
        enter(readerId)
        enter(staffId)

        const share = userGroupId =>
            saveBoard("THREE_OPEN", userGroupId, {
                orders: {title: "Orders", ...PANEL},
                table: {title: "Table", ...PANEL, visualization: "table"}
            })
        share("BOSS_INSIGHTS")
        saveBoard("THREE_OWN", null, {orders: {title: "Orders", ...PANEL}})
        const sign = {placeId: "sign-market", panelKey: "THREE_OPEN/orders"},
            store = more => as("john.doe", () => run("store#Sign", {...sign, ...more})),
            signsOf = username => streetWith(only("insights.street.signs"), username).signs
        const byStaff = ["get#Signs", "store#Sign", "end#Sign", "get#Normals", "get#NormalScopes", "store#Normal", "delete#Normal"].map(name => as("insights.author", () => run(name, sign))) // prettier-ignore
        const wrong = [
            {placeId: "fountain"},
            {panelKey: "THREE_OPEN/table"},
            {panelKey: "NONE/orders"},
            {title: "x".repeat(61)}
        ].map(store)
        const first = store({}),
            taken = store({title: "Another"})
        // the author may read the dashboard, and not the orders it is of until their steward admits them
        const noOrders = signsOf("insights.author")
        as(
            "insights.steward",
            () =>
                ec.service
                    .sync()
                    .name(REPORTS + "store#BusinessDataset")
                    .parameters({datasetId: "mantle-sales-orders", admit: true})
                    .call(),
            INSIGHTS
        )
        // another sign is read at once, whatever is kept
        const second = store({placeId: "sign-landing", panelKey: "THREE_OWN/orders", title: "Mine"})
        const seen = ["john.doe", "insights.author", "warehouse.receive"].map(signsOf)
        // nothing of the reader changes with that, and their figure was kept
        share(null)
        const unshared = signsOf("insights.author")
        share("BOSS_INSIGHTS")
        // by the page's button: the page is then at no sign, not at the one that is down
        const downAt = as("john.doe", () =>
            String(
                ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .render("apps/village/SettingsSigns/endSign", {worldSignId: first.worldSignId}, "post")
                    .header("Location")
            )
        )
        return {byStaff, wrong, first, second, taken, noOrders, seen, unshared, downAt, after: signsOf("insights.author")}
    },
    then({byStaff, wrong, first, second, taken, noOrders, seen, unshared, downAt, after}) {
        assert.match(String(downAt), /\/village\/SettingsSigns$/)
        assert.ok(
            byStaff.every(({refused}) => /THREE_WORLD_ADMIN/.test(refused)),
            JSON.stringify(byStaff)
        )
        assert.deepEqual(
            wrong.map(({refused}) => !!refused),
            [true, true, true, true]
        )
        assert.ok(first.worldSignId && second.worldSignId, JSON.stringify([first, second]))
        assert.match(taken.refused, /There is a sign at that place then/)
        const [john, reader, staff] = seen
        assert.deepEqual(john.map(({place, title}) => `${place} ${title}`).sort(), ["sign-landing Mine", "sign-market Orders"])
        assert.deepEqual(
            reader.map(({place, source, path}) => [place, source, path]),
            [["sign-market", "Spec board", "Insights/Dashboard"]]
        )
        // the number is each one's own, of the organizations they see
        assert.equal(reader[0].state, "ok")
        assert.equal(reader[0].figure, ec.l10n.format(reader[0].value, "#,##0.##"))
        assert.deepEqual([staff, noOrders, unshared], [[], [], []])
        assert.deepEqual(after, [])
    }
})

feature("what is usual of a pile goes with its reading, the narrowest that fits, and one is said once", {
    when() {
        const store = more =>
                as("john.doe", () =>
                    run("store#Normal", {readingId: "accounting/invoicesUnpaid", lowValue: "1", highValue: "9", ...more})
                ),
            // the one pile that is looked at, in the organization they work in
            normalOf = () =>
                streetWith(only("accounting.street.receivables")).handoffs.find(({cart}) => cart === "cart-invoices").normal
        ec.user.setPreference("ACTIVE_ORGANIZATION", ORG)
        const without = normalOf(),
            all = store({}),
            wide = normalOf(),
            own = store({scopeId: ORG, lowValue: "2", highValue: "3"}),
            narrow = normalOf()
        const wrong = [
            {},
            {lowValue: "5", highValue: "2", readingId: "warehouse/picklistsOpen"},
            {readingId: "accounting/salaries"},
            {scopeId: "NONE"},
            {lowValue: "0.5"},
            // more than a pile ever has, and more than a script can hold
            {highValue: "1000001"},
            {readingId: "purchasing/ordersUnacknowledged", lowValue: "1000000000000000", highValue: "1000000000000000000"},
            // what can never be read: a pile is counted in facilities, in organizations or over all of it, in the street and in a room
            {scopeId: "ZIRET_WH"},
            {readingId: "warehouse/picklistsOpen", scopeId: ORG},
            {readingId: "warehouse/returns", scopeId: ORG},
            {readingId: "purchasing/ordersUnacknowledged", scopeId: ORG},
            {readingId: "projects/overdue", scopeId: ORG}
        ].map(store)
        const {piles, normals} = as("john.doe", () => run("get#Normals")),
            offered = ["accounting/invoicesUnpaid", "warehouse/returns", "projects/overdue"].map(readingId =>
                as("john.doe", () => run("get#NormalScopes", {readingId})).scopes.map(({scopeId}) => scopeId)
            )
        // one that was saved without this service takes nothing with it, and is there to be removed
        const worldSourceNormalId = own.worldSourceNormalId,
            amount = highValue => call("update#ironstone.three.WorldSourceNormal", {worldSourceNormalId, highValue})
        amount("1000000000000000000")
        const unread = [normalOf(), as("john.doe", () => run("get#Normals")).normals.find(one => one.worldSourceNormalId === worldSourceNormalId).highValue] // prettier-ignore
        amount("3")
        ec.user.setPreference("ACTIVE_ORGANIZATION", null)
        return {
            unread,
            ...{without, all, wide, own, narrow, wrong, offered},
            said: normals.map(({scopeId}) => scopeId),
            texts: piles.map(({text}) => text),
            piles: piles.map(({readingId}) => readingId)
        }
    },
    then({unread, without, all, wide, own, narrow, wrong, offered, said, texts, piles}) {
        without === undefined
        assert.deepEqual(unread, [undefined, null])
        assert.ok(all.worldSourceNormalId && own.worldSourceNormalId, JSON.stringify([all, own]))
        assert.deepEqual(
            [wide, narrow],
            [
                {low: 1, high: 9},
                {low: 2, high: 3}
            ]
        )
        assert.ok(
            wrong.every(({refused}) => refused),
            JSON.stringify(wrong)
        )
        assert.deepEqual(said.sort(), [ORG, null].sort())
        const [organizations, facilities, none] = offered
        assert.ok(organizations.includes(ORG) && facilities.includes("ZIRET_WH") && !facilities.includes(ORG))
        assert.deepEqual(none, [])
        // each by its name, and none by its key
        assert.ok(texts.includes("Receiving barn: Returns") && texts.includes("Handcart: To put away"), texts.join())
        assert.ok(!texts.some(text => /\(|[a-z][A-Z]/.test(text)), texts.join())
        // the carts' and the rooms', each once
        assert.ok(
            piles.includes("warehouse/receiving") &&
                piles.includes("warehouse/picklistsOpen") &&
                piles.includes("manufacturing/ordersShort")
        )
        assert.equal(new Set(piles).size, piles.length)
    }
})

feature("bills to pay that are overdue have the red tag of their cart and a list of their own", {
    when() {
        const organizationPartyId = "BOSS_ACCT_ORG",
            payables = queue => call("mantle.account.InvoiceServices.find#Payables", {organizationPartyId, queue}),
            count = queue => payables(queue).recordsCount,
            // one that is unpaid now: a payment run of another spec may have paid any
            {invoiceId} = payables("approved").records[0]
        // the source alone
        const cartOf = () => {
            ec.cache.getCache("mr-three.doors").clear()
            return call("ironstone.three.StreetSources.get#AccountingBills", {organizationPartyId}).readings[0]
        }
        const {dueDate} = ec.entity.find("mantle.account.invoice.Invoice").condition({invoiceId}).one(),
            due = dueDate => ec.entity.find("mantle.account.invoice.Invoice").condition({invoiceId}).updateAll({dueDate})
        due("2020-01-01 00:00:00")
        try {
            return {cart: cartOf(), counts: [count("approved"), count("overdue")].map(Number)}
        } finally {
            due(dueDate)
        }
    },
    then({cart, counts}) {
        const [approved, overdue] = counts
        overdue > 0 && overdue <= approved
        assert.deepEqual([cart.value, cart.late, cart.parameters.queue], [approved, overdue, "approved"])
        assert.deepEqual(
            cart.rows.map(({path, parameters}) => [path, parameters.queue]),
            [["Accounting/Payables/Bills", "overdue"]]
        )
    }
})

feature(
    "each stop has its handcarts in the order of the paths, slips are eight at most, one of each list in turn; and one that fails is without a number and leaves the others as they are",
    {
        when() {
            const slipsOf = (count, act) => Array.from({length: count}, (_, at) => ({title: `${act} ${at}`, act: {act}})),
                stops = layout.paths
                    .flatMap(({stops}) => stops || [])
                    .flatMap(({at, waits}) => (waits || []).map(one => ({...one, at}))),
                answers = {
                    ...Object.fromEntries(
                        stops.map(({source}, at) => [
                            source,
                            {readings: [{key: source, state: "ok", value: at + 1}], refreshSeconds: 90}
                        ])
                    ),
                    "customerservice.street.cases": {list: {title: "Cases", count: 11}, slips: slipsOf(8, "case")},
                    "maintenance.street.orders": {list: {title: "Orders", count: 9}, slips: slipsOf(8, "order")},
                    "admin.street.checks": {readings: [{key: "checks", state: "ok", value: 2}]}
                },
                open = () => Object.keys(answers).map(sourceId => ({sourceId})),
                streetOf = (...failing) =>
                    streetWith({open, ask: name => (failing.includes(name) ? {failed: true} : answers[name])})
            return {
                stops,
                whole: streetOf(),
                broken: streetOf("purchasing.street.orders", "customerservice.street.cases", "admin.street.checks")
            }
        },
        then({stops, whole, broken}) {
            assert.equal(whole.refused, undefined)
            assert.deepEqual(
                whole.handoffs.map(({cart, house, value}) => [cart, house, value]),
                stops.map(({cart, at: house}, at) => [cart, house, at + 1])
            )
            assert.deepEqual(
                [whole.jobs.slips.map(({title}) => title).join(), whole.jobs.more],
                ["case 0,order 0,case 1,order 1,case 2,order 2,case 3,order 3", 12]
            )
            whole.refreshSeconds == 60
            assert.ok(whole.terrace.organization.text)

            assert.deepEqual(
                broken.handoffs.filter(({state}) => state === "failed").map(({cart, value, text}) => [cart, value, text]),
                [["cart-orders", null, "Orders to acknowledge: Reading unavailable"]]
            )
            const others = ({handoffs}) => handoffs.filter(({cart}) => cart !== "cart-orders")
            assert.deepEqual(others(broken), others(whole))
            assert.deepEqual(
                broken.jobs.lists.map(({state, count}) => [state, count]),
                [
                    ["failed", null],
                    ["ok", 9]
                ]
            )
            // those of one list alone where the other failed
            assert.deepEqual([broken.jobs.slips.map(({title}) => title[0]).join(""), broken.jobs.more], ["oooooooo", 1])
            assert.deepEqual([broken.terrace.checks.state, broken.terrace.checks.value], ["failed", null])
            assert.deepEqual(broken.terrace.organization, whole.terrace.organization)
        }
    }
)

feature(
    "what is said of a source that failed is its name without a number; a sign has the one number of its panel or none; and who belongs to no organization is told so",
    {
        when() {
            const {failed, figureOf} = ec.resource.script("component://mr-three/service/ironstone/three/StreetSources.js")
            const panelOf = (values, more) => figureOf({frames: [{fields: [{type: "number", values}]}], ...more})
            return {
                // a sum of amounts is a decimal
                figures: [panelOf([toDecimal("12.50")]), panelOf([3, null]), panelOf([3, 4]), panelOf([]), panelOf([3], {notices: [{complete: false}]})].map(({value}) => value), // prettier-ignore
                refused: [figureOf(null), panelOf([3], {notices: [{level: "error"}]})],
                cart: failed("warehouse.street.putaway"),
                list: failed("maintenance.street.orders"),
                checks: failed("admin.street.checks"),
                day: failed("commons.street.day"),
                banner: (() => {
                    enter(call("store#moqui.security.UserAccount", {username: "three.spec.nobody"}).userId)
                    return streetWith({open: () => [], ask: () => null}, "three.spec.nobody").terrace.organization
                })()
            }
        },
        then({figures, refused, cart, list, checks, day, banner}) {
            assert.deepEqual(banner, {name: null, text: "You belong to no organization"})
            assert.deepEqual(figures, [12.5, 3, null, null, null])
            assert.deepEqual(refused, [null, null])
            assert.deepEqual([cart.state, cart.value, cart.text], ["failed", null, "To put away: Reading unavailable"])
            assert.deepEqual([list.title, list.state, list.count], ["Unassigned work orders", "failed", null])
            assert.equal(checks.state, "failed")
            day === null
        }
    }
)
