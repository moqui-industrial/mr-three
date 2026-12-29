// What waits for a person at the counters in the fronts of the village (FrontSources.js), and the page of the public site that a counter shows in
// the village (village/Counter): numbers of their own alone, asked anew each time, for a customer or a supplier who acts for somebody there. How
// each is counted is mr-mantle's (its specs of the portals). And that Town/state tells a visitor these alone, whatever apps their account has.
// Run: ./moq test mr-three --spec Counters
const {SITE, GROUP, visitor, publish, unpublish, asVisitor} = ec.resource.script("component://mr-three/test/VisitorLib.js"),
    {join, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js"),
    front = ec.resource.script("component://mr-three/service/ironstone/three/FrontSources.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    {room} = ec.resource.script("component://mr-three/script/Town.js")
const ORGANIZATION = "ORG_ZIZI_RETAIL",
    WINDOW = "three@pass-window",
    GRANT = "mantle.party.ExternalAccessContact",
    HOST = /^https:\/\/[^/]+/
const store = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).createOrUpdate()
/** The first of whom something is there with an organization, for what a person may act for. */
const partyOf = (entity, field, conditions, more = find => find) =>
    more(ec.entity.find(entity).condition(conditions)).orderBy(field).limit(1).list()[0][field]
/** Lets an account act for a party in an app of the site; end() takes it back. */
function grant(partyId, outsidePartyId, app) {
    const row = ec.entity
        .makeValue(GRANT)
        .setAll({partyId, outsidePartyId, app, organizationPartyId: ORGANIZATION, fromDate: new Date(0)})
        .setSequencedIdPrimary()
        .create()
    return {end: () => void row.set("thruDate", new Date(Date.now() - 1000)).update()}
}
/** What the pages of the site list, asked of Mantle as the person. */
const listed = (service, input = {}) =>
    ec.service
        .sync()
        .name(service)
        .parameters({input: {siteId: SITE, ...input}})
        .call().result
/** A reading as [key, state, value, text, the page it opens without the site's host]. */
const saidOf = ({readings, refreshSeconds}) => ({
    said: readings.map(({key, state, value, text, url}) => [key, state, value, text, url.replace(HOST, "")]),
    refreshSeconds
})
const readBy = (username, house) => asVisitor(username, () => saidOf(front.read(house)))
const place = parameters =>
    ec.screen.makeTest().baseScreenPath("apps/village").renderMode("tui").render("Counter/place", parameters, null).output
const NOBODY = {said: [], refreshSeconds: 600}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join({"finance.ar": [], "warehouse.pick": []})
        publish()
    },
    setup() {
        ec.artifactExecution.disableAuthz()
    },
    cleanupSpec() {
        ec.artifactExecution.disableAuthz()
        unpublish()
        login("john.doe")
    }
})

feature(
    "a counter says how many of a person's own wait on the site, and no more than that; once a grant ends nothing is left of it",
    {
        when() {
            const customer = partyOf(
                    "mantle.account.invoice.InvoiceAndOrganization",
                    "toPartyId",
                    {organizationPartyId: ORGANIZATION, direction: "receivable", statusId: "InvoiceFinalized"},
                    find => find.condition("unpaidTotal", "greater", 0)
                ),
                supplier = partyOf("mantle.order.OrderPart", "vendorPartyId", {
                    customerPartyId: ORGANIZATION,
                    statusId: "OrderApproved"
                }),
                {partyId, username} = visitor("counters.payer"),
                other = visitor("counters.other").username,
                grants = [grant(partyId, customer, "billing"), grant(partyId, supplier, "supplier")]
            const open = asVisitor(username, () => {
                    const {invoiceList} = listed("mantle.account.PortalServices.find#Invoices"),
                        {documentList} = listed("mantle.order.SupplierPortalServices.get#SupplierHome")
                    return {
                        invoices: invoiceList.filter(({statusText}) => statusText === "Open").length,
                        orders: documentList.filter(({actionText}) => actionText === "Acknowledge").length,
                        quotes: documentList.filter(({actionText}) => actionText === "Answer").length
                    }
                }),
                invoices = asVisitor(username, () => front.read("counting").readings),
                supplies = readBy(username, "scales"),
                others = ["counting", "scales", "bargain", "guild", "none"].map(house => readBy(other, house)),
                staff = readBy("finance.ar", "counting")
            for (const {end} of grants) end()
            return {
                ...{open, invoices, supplies, others, staff, customer},
                ended: ["counting", "scales"].map(house => readBy(username, house)),
                // nobody signed in, and an agent at work for a person
                nobody: asVisitor(username, () => (logout(), saidOf(front.read("counting")))),
                agent: asVisitor(other, () => withWithheld({permissions: ["NONE"]}, () => saidOf(front.read("counting")))),
                keys: [
                    front.keysAt("counting", "cashier"),
                    front.keysAt("mending", "help"),
                    front.keysAt("counting", "receivables")
                ]
            }
        },
        then({open, invoices, supplies, others, staff, customer, ended, nobody, agent, keys}) {
            const none = ["front.invoices", "zero", 0, "No invoice of yours is open", "/billing/Invoices"],
                many = count => (count === 1 ? "One invoice of yours is open" : `${count} invoices of yours are open`)
            open.invoices > 0 && open.orders > 0
            const [{asOf, url, ...reading}] = invoices
            assert.deepEqual(
                [invoices.length, reading],
                [
                    1,
                    {
                        ...{
                            key: "front.invoices",
                            label: "Your open invoices",
                            text: many(open.invoices),
                            kind: "stack",
                            unit: "count"
                        },
                        ...{state: "ok", value: open.invoices, rows: [], note: null, path: null, parameters: {}, open: null}
                    }
                ]
            )
            !!asOf && HOST.test(url) && url.endsWith("/billing/Invoices")
            !JSON.stringify(invoices).includes(customer)
            assert.deepEqual(
                supplies.said.map(([key, , value, , path]) => [key, value, path]),
                [
                    ["front.supplierQuotes", open.quotes, "/supplier/SupplierHome"],
                    ["front.supplierOrders", open.orders, "/supplier/SupplierHome"]
                ]
            )
            supplies.refreshSeconds === 300
            // who is a party of their own has their own invoices and quotes, which are none, and is no supplier
            assert.deepEqual(others, [
                {said: [none], refreshSeconds: 300},
                NOBODY,
                {
                    said: [["front.quotes", "zero", 0, "No quote of yours is open", "/quotes/CustomerQuotes?state=open"]],
                    refreshSeconds: 300
                },
                NOBODY,
                NOBODY
            ])
            assert.deepEqual(staff, NOBODY)
            assert.deepEqual(ended, [{said: [none], refreshSeconds: 300}, NOBODY])
            assert.deepEqual([nobody, agent], [NOBODY, NOBODY])
            assert.deepEqual(keys, [["front.invoices"], ["front.cases", "front.returns"], []])
        }
    }
)

feature(
    "a number that cannot be read is said to be unavailable beside the others; with the site unpublished no house has a counter",
    {
        when() {
            const {username} = visitor("counters.reader"),
                support = targetId => store("mantle.public.PublicSiteApp", {siteId: SITE, appMountId: "support", targetId}),
                {targetId} = ec.entity.find("mantle.public.PublicSiteApp").condition({siteId: SITE, appMountId: "support"}).one()
            const houses = [...front.workingHouses()].sort()
            // the same house as if a mod had built it, which would then say what its counters are
            const {isOfMod} = mods
            mods.isOfMod = house => house === "counting"
            const ofMod = {read: readBy(username, "counting"), isThere: front.workingHouses().has("counting")}
            mods.isOfMod = isOfMod
            support("THREE_NONE")
            const failed = readBy(username, "mending"),
                besides = readBy(username, "counting")
            support(targetId)
            store("mantle.public.PublicSite", {siteId: SITE, statusId: "PsiDisabled"})
            const shut = {
                houses: [...front.workingHouses()],
                read: readBy(username, "counting"),
                keys: front.keysAt("counting", "cashier"),
                window: front.windowOf("counting", "invoices")
            }
            store("mantle.public.PublicSite", {siteId: SITE, statusId: "PsiPublished"})
            return {houses, ofMod, failed, besides, shut}
        },
        then({houses, ofMod, failed, besides, shut}) {
            assert.deepEqual(houses, ["bargain", "counting", "markethall", "mending", "printyard", "proofyard", "scales"])
            assert.deepEqual(ofMod, {read: NOBODY, isThere: false})
            assert.deepEqual(failed.said, [
                ["front.cases", "failed", null, "Your open cases: Reading unavailable", "/support/MyCases"],
                ["front.returns", "failed", null, "Your open returns: Reading unavailable", "/support/MyReturns"]
            ])
            besides.said.length === 1 && besides.said[0][1] === "zero"
            assert.deepEqual(shut, {houses: [], read: NOBODY, keys: [], window: null})
        }
    }
)

feature(
    "the page a counter shows in the village is the table's, whatever the request says, and in a frame only one that mr-pass lets be framed",
    {
        when() {
            signIn("finance.ar")
            ec.artifactExecution.enableAuthz()
            const asked = {house: "counting", counter: "invoices"},
                evil = {url: "https://evil.example/", siteId: "EVIL", path: "/Login", app: "account"},
                json = parameters => JSON.parse(place(parameters)),
                refused = parameters => place(parameters) || ""
            const closed = json(asked),
                shown = withConf(WINDOW, "true", () => ({
                    counter: json({...asked, ...evil}),
                    number: json({house: "mending", counter: "help", key: "front.returns", ...evil}),
                    none: [
                        {...asked, key: "front.cases"},
                        {...asked, key: "https://evil.example/"},
                        {house: "counting", counter: "help"},
                        {house: "seal", counter: "invoices"},
                        {house: "none", counter: "invoices"},
                        {}
                    ].map(refused)
                }))
            // where locked houses are hidden, who has not Accounting has no such room, and so no counter of it
            const lockedOut = withConf("three@locked-doors", "hide", () => {
                const own = refused(asked)
                ec.artifactExecution.disableAuthz()
                signIn("warehouse.pick")
                ec.artifactExecution.enableAuthz()
                return [own, refused(asked)]
            })
            ec.message.clearErrors()
            // every counter and number there is, as the village would frame it
            const pages = withConf(WINDOW, "true", () =>
                [...front.workingHouses()].flatMap(house =>
                    room(house).json.counters.flatMap(({id: counter, station}) =>
                        [undefined, ...front.keysAt(house, station)].map(key => ({
                            page: front.windowOf(house, counter, key),
                            way: front.pageOf(house, counter, key)
                        }))
                    )
                )
            )
            const headers = "component://mr-pass/screen/Shared/Headers.js"
            return {
                ...{closed, shown, lockedOut, pages},
                way: front.pageOf("counting", "invoices"),
                passes: ec.resource.getLocationReference(headers).exists ? ec.resource.script(headers).FRAMED : null
            }
        },
        then({closed, shown, lockedOut, pages, way, passes}) {
            assert.deepEqual(
                [closed.title, closed.url.replace(HOST, ""), closed.isFramed],
                ["My invoices", "/billing/Invoices", false]
            )
            way === null
            assert.deepEqual(shown.counter, {...closed, isFramed: true})
            assert.deepEqual(
                [shown.number.title, shown.number.url.replace(HOST, ""), shown.number.isFramed],
                ["Your open returns", "/support/MyReturns", true]
            )
            assert.deepEqual(
                lockedOut.map(text => text.includes("/billing/Invoices")),
                [true, false]
            )
            shown.none.every(text => !text.includes("https:") && !text.includes("isFramed"))
            pages.length === 16
            pages.every(({page, way: to}) => page.isFramed === !!to)
            const framed = [
                ...new Set(pages.filter(({page}) => page.isFramed).map(({page}) => page.url.replace(HOST, "").split("?")[0]))
            ].sort()
            framed.length === 6
            // of the same list as the site's own; that is mr-pass's, which may run elsewhere
            !passes || JSON.stringify(front.FRAMED) === JSON.stringify(passes)
        }
    }
)

feature("what waits at the counters is all that a visitor is told of a room, also with the groups of its app; staff are told what the app says", {
    when() {
        const {username} = visitor("counters.clerk", {groups: [GROUP, "BOSS_ACCOUNTING", "BOSS_ACCOUNTING_AR"]}),
            stateFor = who =>
                asVisitor(who, () => {
                    const {jsonObject, output} = ec.screen
                        .makeTest()
                        .baseScreenPath("apps/village")
                        .renderMode("tui")
                        .render("Town/state", {house: "counting", organizationPartyId: ORGANIZATION}, null)
                    return {...jsonObject, output}
                })
        return {visit: stateFor(username), own: readBy(username, "counting"), staff: stateFor("finance.ar")}
    },
    then({visit, own, staff}) {
        assert.deepEqual(saidOf(visit), own)
        assert.deepEqual([visit.readings.map(({key}) => key), visit.acts, visit.scope.text], [["front.invoices"], [], null])
        visit.readings.every(({path, open, parameters}) => path === null && open === null && !Object.keys(parameters).length)
        !/apps\/|Accounting|Receivable/.test(visit.output)
        staff.readings.length > 0 && staff.readings.every(({key}) => !key.startsWith("front."))
    }
})
