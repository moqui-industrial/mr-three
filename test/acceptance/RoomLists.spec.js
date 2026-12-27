// Every reading of the three rooms (RoomSources.js) against the page it opens, for people who between them have all of them: a sentence that
// is a link says as many as the list has that it opens, with the parameters it gives, and so does its link to those overdue; a figure
// with a link beside it is the figure that page shows, or that of the card on Accounting's Home which opens the same page. And each room
// holds the whole of its app for who has it all. The rules of a reading are RoomSources.spec's, and those of a room Rooms.spec's.
// Run: ./moq accept mr-three --spec RoomLists
const {FACILITY, call, inside, store, join} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml",
    ORGANIZATION = "BOSS_ACCT_ORG"
/** By room, who reads it and for what: a manager's readings of the proof yard are the last one's. */
const ROOMS = [
    ["barn", "warehouse.admin", {facilityId: FACILITY}],
    ["counting", "finance.admin", {organizationPartyId: ORGANIZATION}],
    ["counting", "finance.admin", {organizationPartyId: ORGANIZATION, part: "close"}],
    // an administrator, of whom Accounting asks no permission by name
    ["counting", "john.doe", {organizationPartyId: ORGANIZATION}],
    ["proofyard", "joe.developer", {}],
    ["proofyard", "john.doe", {}]
]
const sources = ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js"),
    room = ec.resource.script("component://mr-three/script/Room.js"),
    readState = asked => inside(VILLAGE, () => call("ironstone.three.SpaceServices.get#SpaceState", asked))

/** The page as the person is sent it for the terminal, or its rows as text. */
function pageOf({path, parameters}, mode = "tui") {
    ec.artifactExecution.enableAuthz()
    try {
        const {output, errorMessages} = screenTest("apps")
            .renderMode(mode)
            .render(path, {...parameters, pageNoLimit: "true"}, null)
        return errorMessages.length ? errorMessages.join() : output
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
/** The first part of a page as the terminal is sent it that is what is asked for. */
function partOf(node, isIt) {
    if (!node || typeof node !== "object") return null
    if (isIt(node)) return node
    for (const part of Object.values(node)) {
        const found = partOf(part, isIt)
        if (found) return found
    }
    return null
}
/** How many rows the first list of a page has that has pages. */
function rowsOf(link) {
    // the terminal does not draw this one
    if (link.path === "Projects/WorkItems/List") return pageOf(link, "csv").trim().split("\n").length - 1
    return partOf(JSON.parse(pageOf(link)), ({t, paging}) => t === "formList" && paging)?.paging.count ?? null
}
/** What the page beside a figure shows of it, as text. */
const SHOWN = {
    racks: ({text}) => text,
    arDue: ({value}) => ec.l10n.formatCurrency(value, "USD"),
    apDue: ({value}) => ec.l10n.formatCurrency(value, "USD"),
    closeChecks: ({rows}) => Array.from(rows).find(({state}) => state === "blocked").title
}
/** The card of Accounting's Home with a figure that the page beside it counts otherwise: Home, and the room with it, takes the credits
 *  past due off what is overdue, and Collections leaves them out. */
const CARDS = {arOverdue: "Receivables overdue"}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join(Object.fromEntries(ROOMS.map(([, username]) => [username, []])))
        // an order of the demo's that the warehouse has not the stock for
        store("mantle.product.issuance.AssetReservation", {assetReservationId: "BOSS_WH_RES_SO", quantityNotAvailable: 1})
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("each reading of a room is what the page it opens shows", {
    when() {
        const seen = {},
            wrong = []
        for (const [house, username, asked] of ROOMS) {
            login(username)
            const {readings, refreshSeconds} = readState({room: house, ...asked})
            // the bay's are read as a part, and once
            if (!!asked.part !== (refreshSeconds == null)) wrong.push({house, asked, refreshSeconds})
            for (const reading of Array.from(readings)) {
                const {key, value, late, open, path, rows} = reading
                if (!!asked.part !== ["closeChecks", "periodEnd"].includes(key)) wrong.push({house, asked, key})
                // a list with a row for one of them at least
                seen[key] = seen[key] || !!open || value > 0
                const check = (what, says, shows) => says === shows || wrong.push({username, key, what, says, shows})
                if (SHOWN[key]) {
                    const text = SHOWN[key](reading)
                    if (value && !pageOf(reading).includes(text)) wrong.push({username, key, text})
                }
                if (CARDS[key]) {
                    const home = JSON.parse(pageOf({...reading, path: "Accounting/Home"})),
                        card = partOf(home, ({t, title}) => t === "numberCard" && title === CARDS[key])
                    check("card", ec.l10n.formatCurrency(value, "USD"), card?.value)
                    check("card's page", "/apps/" + path, card?.url.split("?")[0])
                    check("page has rows", true, rowsOf(reading) > 0)
                }
                if (open) continue
                check("rows", value, rowsOf(reading))
                if (late != null && rows.length) check("late", late, rowsOf(Array.from(rows).find(row => row.path === path)))
            }
        }
        return {seen, wrong}
    },
    then({seen, wrong}) {
        assert.deepEqual(wrong, [])
        // none is left out, each list had a row to count, and each reading has its words
        assert.deepEqual(Object.keys(seen).sort(), Object.keys(sources.kinds()).sort())
        assert.deepEqual(
            Object.keys(seen).filter(key => !seen[key]),
            []
        )
        assert.deepEqual(room.worded().sort(), Object.keys(sources.kinds()).sort())
    }
})

feature("a room has every section and every form of its app at a station, for one who has all of them", {
    when() {
        const people = {barn: "warehouse.admin", counting: "finance.admin", proofyard: "john.doe"}
        return {
            rooms: Object.entries(people).map(([house, username]) => {
                login(username)
                ec.artifactExecution.enableAuthz()
                try {
                    const answer = screenTest("apps/village").render("Town/room", {house}, null).jsonObject
                    const [app] = screenTest("apps")
                        .render("village/Map/town", {}, null)
                        .jsonObject.houses.filter(({id}) => id === house)
                    return {house, app, answer}
                } finally {
                    ec.artifactExecution.disableAuthz()
                }
            })
        }
    },
    then({rooms}) {
        for (const {house, app, answer} of rooms) {
            const {stations, index, layout, path} = answer,
                placed = JSON.parse(ec.resource.getLocationText(`component://mr-three/mod/millrace/world/${house}.json`, false))
            assert(app.room === "whole" && path === app.path, house)
            assert.deepEqual(
                stations.map(({id}) => id),
                placed.stations.map(({id}) => id)
            )
            const held = stations.flatMap(({books}) => books.map(({path: to}) => to.split("/")[1]))
            assert.deepEqual(
                index.map(({name}) => name).filter(name => !held.includes(name)),
                [],
                house
            )
            assert(layout.shapes.length === 0, house)
        }
        const forms = rooms.map(({answer}) => answer.stations.flatMap(({slips}) => slips.map(({label}) => label)).sort())
        assert.deepEqual(forms, [
            ["Count", "Receipt", "Stock request", "Transfer"],
            ["Bill", "Invoice", "Journal entry", "Payment"],
            ["Log time", "Project", "Work item"]
        ])
    }
})
