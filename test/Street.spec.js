// What stands in the street (get#StreetState, StreetSources.js) and what an administrator of the village says of it (StreetAdmin.js). Who
// gets nothing of an app is WorldSources.spec's; that each number is the rows of its list is acceptance/StreetLists.spec's.
const {checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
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
    if (!ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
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
        ec.user.internalLoginUser("john.doe")
    }
}
const run = (name, parameters) =>
    ec.service
        .sync()
        .name(STREET + name)
        .parameters(parameters || {})
        .call() || {}
const street = username => as(username, () => run("get#StreetState"))
const enter = (userId, ...groups) =>
    ["THREE_WORLD_USERS", ...groups].forEach(userGroupId =>
        call("store#moqui.security.UserGroupMember", {userGroupId, userId, fromDate: ec.user.nowTimestamp})
    )
const userIdOf = username => ec.entity.find("moqui.security.UserAccount").condition("username", username).one().userId
const today = () => ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")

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
        ec.user.setPreference("ACTIVE_ORGANIZATION", ORG)
    }
})

feature("the day has the person's own holiday, and an event only where it is for everybody", {
    when() {
        const partyId = ec.user.userAccount.partyId,
            days = {workEffortTypeEnumId: "WetEvent", allDayStart: today(), allDayEnd: today(), ownerPartyId: partyId}
        // the source alone, as nothing else of the street is asked here
        const dayOf = () => {
            ec.cache.getCache("mr-three.doors").clear()
            return call("ironstone.three.StreetSources.get#CommonsDay").day
        }
        const before = dayOf()
        for (const [workEffortId, visibilityEnumId] of [
            ["THREE_FAIR", "WevAllUsers"],
            ["THREE_MINE", "WevRestricted"]
        ]) {
            call("create#mantle.work.effort.WorkEffort", {...days, workEffortId, visibilityEnumId, workEffortName: workEffortId})
            call("create#mantle.work.effort.WorkEffortParty", {
                workEffortId,
                partyId,
                roleTypeId: "Attendee",
                fromDate: "2020-01-01 00:00:00"
            })
        }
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

feature("a stop of a path has its handcart, with one sentence and the list of just these; slips are eight at most of all lists", {
    when() {
        const answer = street("john.doe"),
            stops = layout.paths
                .flatMap(({stops}) => stops || [])
                .flatMap(({at, waits}) => (waits || []).map(one => ({...one, at})))
        return {answer, stops, seconds: answer.refreshSeconds}
    },
    then({answer, stops, seconds}) {
        const {handoffs, jobs, terrace} = answer
        assert.deepEqual(
            handoffs.map(({cart, house}) => `${cart} ${house}`),
            stops.map(({cart, at}) => `${cart} ${at}`)
        )
        for (const {cart, state, value, text, path, open} of handoffs) {
            assert.ok(text && path, cart)
            assert.ok(
                state === "missing" || !!open === (value === null),
                `${cart} has a number or names its page: ${value} ${open}`
            )
        }
        // no list has the work orders that wait for materials alone
        assert.equal(handoffs.find(({cart}) => cart === "cart-shortages").open, "Work orders")
        const total = jobs.lists.reduce((sum, {count}) => sum + count, 0)
        assert.equal(jobs.slips.length, Math.min(8, total))
        assert.equal(jobs.more, total - jobs.slips.length)
        // one of each list in turn, each with what takes it
        assert.deepEqual(
            new Set(jobs.slips.slice(0, 2).map(({act}) => act.act)),
            new Set(["customerservice.act.takeCase", "maintenance.act.takeOrder"])
        )
        assert.ok(
            jobs.slips.every(
                ({title, path, parameters, act}) => title && path && JSON.stringify(parameters) === JSON.stringify(act.parameters)
            )
        )
        assert.ok(terrace.organization.text)
        assert.ok(terrace.checks.value > 0 && terrace.checks.text)
        seconds > 0 && seconds <= 600
    }
})

feature("a sign is up for who may read its dashboard and for nobody else, and only an administrator of the village puts one up", {
    when() {
        const [readerId, staffId] = ["insights.author", "warehouse.receive"].map(userIdOf)
        enter(readerId)
        enter(staffId)

        saveBoard("THREE_OPEN", "BOSS_INSIGHTS", {
            orders: {title: "Orders", ...PANEL},
            table: {title: "Table", ...PANEL, visualization: "table"}
        })
        saveBoard("THREE_OWN", null, {orders: {title: "Orders", ...PANEL}})
        const sign = {placeId: "sign-market", panelKey: "THREE_OPEN/orders"},
            store = more => as("john.doe", () => run("store#Sign", {...sign, ...more}))
        const byStaff = ["get#Signs", "store#Sign", "end#Sign", "get#Normals", "store#Normal", "delete#Normal"].map(name =>
            as("insights.author", () => run(name, sign))
        )
        const wrong = [
            {placeId: "fountain"},
            {panelKey: "THREE_OPEN/table"},
            {panelKey: "NONE/orders"},
            {title: "x".repeat(61)}
        ].map(store)
        const first = store({}),
            taken = store({title: "Another"})
        // the author may read the dashboard, and not the orders it is of until their steward admits them
        const noOrders = street("insights.author").signs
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
        const seen = ["john.doe", "insights.author", "warehouse.receive"].map(name => street(name).signs)
        as("john.doe", () => run("end#Sign", {worldSignId: first.worldSignId}))
        return {byStaff, wrong, first, second, taken, noOrders, seen, after: street("insights.author").signs}
    },
    then({byStaff, wrong, first, second, taken, noOrders, seen, after}) {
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
        assert.deepEqual([staff, noOrders], [[], []])
        assert.deepEqual(after, [])
    }
})

feature("what is usual of a pile goes with its reading, the narrowest that fits, and one is said once", {
    when() {
        const store = more =>
                as("john.doe", () =>
                    run("store#Normal", {readingId: "accounting/invoicesUnpaid", lowValue: "1", highValue: "9", ...more})
                ),
            normalOf = () => street("john.doe").handoffs.find(({cart}) => cart === "cart-invoices").normal
        const without = normalOf(),
            all = store({}),
            wide = normalOf(),
            own = store({organizationPartyId: ORG, lowValue: "2", highValue: "3"}),
            narrow = normalOf()
        const wrong = [
            {},
            {lowValue: "5", highValue: "2", facilityId: "ZIRET_WH"},
            {readingId: "accounting/salaries"},
            {facilityId: "NONE"},
            {lowValue: "0.5"}
        ].map(store)
        const {piles} = as("john.doe", () => run("get#Normals"))
        return {without, all, wide, own, narrow, wrong, piles: piles.map(({readingId}) => readingId)}
    },
    then({without, all, wide, own, narrow, wrong, piles}) {
        without === undefined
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
        // the carts' and the rooms', each once
        assert.ok(
            piles.includes("warehouse/receiving") &&
                piles.includes("warehouse/picklistsOpen") &&
                !piles.includes("manufacturing/ordersShort")
        )
        assert.equal(new Set(piles).size, piles.length)
    }
})

feature(
    "one source that fails is one cart without a number, and the others say theirs; a sign has the one number of its panel or none",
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
                day: failed("commons.street.day")
            }
        },
        then({figures, refused, cart, list, checks, day}) {
            assert.deepEqual(figures, [12.5, 3, null, null, null])
            assert.deepEqual(refused, [null, null])
            assert.deepEqual([cart.state, cart.value, cart.text], ["failed", null, "To put away: Reading unavailable"])
            assert.deepEqual([list.title, list.state, list.count], ["Unassigned work orders", "failed", null])
            assert.equal(checks.state, "failed")
            day === null
        }
    }
)
