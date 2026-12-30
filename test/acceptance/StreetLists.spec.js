// Every number that stands in the street (StreetSources.js) against the page it opens, as that page is sent to the person: the load of each
// handcart and those of it that are late, the lists of the job board with their slips, the checks of the beacon and the month of the
// hourglass; the pages that the guided walks have to try; and what is done on the pages of text. The rules of the street are Street.spec's.
// Run: ./moq accept mr-three --spec StreetLists
const {FACILITY, call, inside, store, join} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml",
    // the books are of one organization, the warehouse of another, and the work orders of any
    ORGANIZATIONS = ["BOSS_ACCT_ORG", "ORG_ZIZI_RETAIL", null]
/** Who reads it: an administrator of everything, and the people whose work the carts are. */
const PEOPLE = {
    "john.doe": [],
    "warehouse.admin": [],
    "finance.admin": [],
    "customerservice.agent": [],
    "purchasing.buyer": []
}

/** The handcarts at the stops of the paths, in their order. */
const CARTS = Array.from(ec.resource.script("component://mr-three/script/Town.js").layout().paths)
    .flatMap(({stops}) => stops || [])
    .flatMap(({at, waits}) => (waits || []).map(({cart}) => `${cart} ${at}`))

/** Whose timer is started and taken back. */
const WORKER = "joe.developer"

/** The page as the person is sent it for the terminal. */
function pageOf({path, parameters}) {
    ec.artifactExecution.enableAuthz()
    try {
        const {output, errorMessages} = screenTest("apps")
            .renderMode("tui")
            .render(path, {...parameters, pageNoLimit: "true"}, null)
        return errorMessages.length ? JSON.stringify(errorMessages.join()) : output
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
/** The first list of a page that has pages. */
function listIn(node) {
    if (!node || typeof node !== "object") return null
    if (node.t === "formList" && node.paging) return node
    for (const part of Object.values(node)) {
        const found = listIn(part)
        if (found) return found
    }
    return null
}
/** How many rows the longest list of a page has, of one that shows all of them. */
const mostRows = node =>
    !node || typeof node !== "object"
        ? 0
        : Math.max(node.t === "formList" ? node.rows.length : 0, ...Object.values(node).map(mostRows))
const rowsOf = link => listIn(JSON.parse(pageOf(link)))?.paging.count ?? null

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join({...PEOPLE, [WORKER]: []})
        // what the specs before this one read is kept for minutes, and they have changed since what it counts, such as the runs of jobs that failed
        ec.cache.getCache("mr-three.doors").clear()
        // of the approved bills none is overdue as delivered
        ec.entity
            .find("mantle.account.invoice.Invoice")
            .condition({invoiceId: "BOSS_ACCT_BILL_DUE"})
            .updateAll({dueDate: "2020-01-01 00:00:00"})
        // and no work order waits for materials
        const each = {quantityUomId: "OTH_ea", stockUomId: "OTH_ea", conversionFactor: "1"}
        store("mantle.work.production.ProductionRunLine", {
            ...{
                productionRunLineId: "THREE_SHORT",
                workEffortId: "BOSS_MFG_RUN_Q",
                lineRoleEnumId: "PrlrMaterial",
                lineSeqNum: "90"
            },
            ...{productId: "DEMO_1_1", quantity: "9999", stockQuantity: "9999", ...each}
        })
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("each number in the street is the rows of the list that it opens", {
    when() {
        const seen = {},
            lates = new Set(),
            wrong = []
        const each = Object.keys(PEOPLE).flatMap(username => ORGANIZATIONS.map(organization => [username, organization]))
        for (const [username, organization] of each) {
            login(username)
            ec.user.setPreference("ACTIVE_ORGANIZATION", organization)
            ec.user.setPreference("FacilityActive", FACILITY)
            const {handoffs, jobs, terrace} = inside(VILLAGE, () => call("ironstone.three.StreetServices.get#StreetState"))
            const check = (key, what, says, shows) => says === shows || wrong.push({username, key, what, says, shows})
            // in the order of the paths, each with a sentence and either a number or the page that has more
            const carts = handoffs.map(({cart, house}) => `${cart} ${house}`)
            check("carts", "order", carts.join(), CARTS.filter(cart => carts.includes(cart)).join())
            if (username === "john.doe") check("carts", "all", carts.length, CARTS.length)
            for (const {key, state, value, text, path, open} of Array.from(handoffs)) {
                check(key, "says", true, !!(text && path))
                if (state !== "missing") check(key, "number or page", !!open, value === null)
            }
            if (jobs) {
                const total = Array.from(jobs.lists).reduce((sum, {count}) => sum + count, 0)
                check("slips", "pinned", jobs.slips.length, Math.min(8, total))
                check("slips", "more", jobs.more, total - jobs.slips.length)
                for (const {title, parameters, act} of Array.from(jobs.slips))
                    check(title, "what takes it", JSON.stringify(act.parameters), JSON.stringify(parameters))
            }
            for (const {key, value, late, state, open, rows, ...link} of Array.from(handoffs)) {
                seen[key] = seen[key] || (open ? state : value)
                if (open) continue
                check(key, "rows", value, rowsOf(link))
                if (rows.length) check(key, "late", late, rowsOf(rows[0])), lates.add(key)
            }
            for (const list of Array.from(jobs?.lists || [])) {
                seen[list.title] = seen[list.title] || list.count
                const page = pageOf(list)
                check(list.title, "rows", list.count, listIn(JSON.parse(page))?.paging.count ?? null)
                for (const {title, path, act} of Array.from(jobs.slips))
                    if (path.startsWith(list.path.split("/")[0]) && !page.includes(JSON.stringify(title).slice(1, -1)))
                        wrong.push({username, title, act})
            }
            const {checks, month} = terrace
            if (checks) {
                seen.checks = checks.value
                check("checks", "rows", checks.value, mostRows(JSON.parse(pageOf(checks))))
            }
            if (month?.value) {
                seen.month = month.value
                const {timePeriodId} = month.parameters,
                    {thruDate, isClosed} = ec.entity.find("mantle.party.time.TimePeriod").condition({timePeriodId}).one(),
                    // its last day is a day of the calendar, the same in every zone; today is the person's own
                    ended = new Date(Number(thruDate)).toISOString().slice(0, 10),
                    today = ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")
                check("month", "days", month.value, (Date.parse(today) - Date.parse(ended)) / 86400000)
                check("month", "over and open", true, month.value > 0 && isClosed !== "Y")
                check("month", "page", true, pageOf(month).includes(timePeriodId))
            }
        }
        return {seen, wrong, lates: [...lates].sort()}
    },
    then({seen, wrong, lates}) {
        assert.deepEqual(wrong, [])
        // each list had a row to count for somebody
        assert.deepEqual(
            Object.keys(seen).filter(key => !seen[key]),
            []
        )
        assert.equal(Object.keys(seen).length, 12)
        assert.deepEqual(lates, ["billsApproved", "invoicesUnpaid", "picklistsOpen", "receiptsDue"])
    }
})

feature("every page that a guided walk has to try is in the menus of who may open all of it, or the walk would leave it out", {
    when() {
        login("john.doe")
        const {written} = ec.resource.script("component://mr-three/script/Walks.js"),
            {walks} = screenTest("apps/village").renderMode("tui").render("Town/walks", {}, null).jsonObject
        const lost = written().flatMap(({id, stops}, at) =>
            stops.filter((stop, index) => !!stop.try !== !!walks[at].stops[index].try).map(stop => `${id}: ${stop.try.screen}`)
        )
        return {lost, count: walks.length}
    },
    then({lost, count}) {
        assert.ok(count > 4)
        assert.deepEqual(lost, [])
    }
})

feature("on the pages of text what is done at a station is told with its Undo, and the station offers what comes next", {
    when() {
        login(WORKER)
        const page = (path, parameters = {}, method = null) =>
            screenTest("apps/village").renderMode("html").render(path, parameters, method).output
        const texts = ["Start the timer", "Stop the timer", "Undo"],
            seen = path => {
                const html = page(...path)
                return texts.filter(text => html.includes(text))
            },
            ROOM = ["Room", {house: "proofyard"}]
        const [offer] = Array.from(
            screenTest("apps/village").renderMode("tui").render("Town/state", {house: "proofyard"}, null).jsonObject.acts
        )
        page("Room/act", {act: offer.act, house: "proofyard", parameters: JSON.stringify(offer.parameters)}, "post")
        const done = [seen(ROOM), seen(["Directory", {}])]
        page("Room/undoAct", {house: "proofyard"}, "post")
        return {act: offer.act, done, back: seen(ROOM)}
    },
    then({act, done, back}) {
        act == "projects.act.startTimer"
        assert.deepEqual(done, [["Stop the timer", "Undo"], ["Undo"]])
        assert.deepEqual(back, ["Start the timer"])
    }
})
