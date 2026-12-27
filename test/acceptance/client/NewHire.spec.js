// Someone new, with the rights of ordinary people of five apps and none in Marketing (WalkPeople), learns how the business gets a product to
// the customer: they say where they work, and follow Distribution by its guided walk from end to end by the keyboard alone, open each list
// that a cart or a station of a stop counts, and the page to try there. Each count is the rows of the list it opens; the house that is
// not theirs is told as that and stays a stop. And one who may only read Customer Service is refused a case from the job board, in words. What
// the page works out is VillageRooms', what each cart counts StreetLists'. With --param shots=true it saves a picture of each stop.
spec({timeout: 240})
const FACILITY = "Biziwork Retail Warehouse",
    ORGANIZATION = "Biziwork Retail & Wholesale"
/** Tab until the focus is there; fails where it never is. */
function tabTo(page, isThere, arg, most = 250) {
    for (let count = 1; count <= most; count++) {
        page.keyboard.press("Tab")
        if (page.evaluate(isThere, arg)) return
    }
    throw new Error("The keyboard never came there: " + isThere + " " + arg)
}
const press = (page, selector, text = "") => {
    tabTo(page, ([selector, text]) => document.activeElement.matches(selector) && document.activeElement.innerText.includes(text), [selector, text]) // prettier-ignore
    page.keyboard.press("Enter")
}
/** The town or a room of it is what one has, and nobody is under way. */
const isThere = page =>
    page.waitFor(() => {
        const {village} = moqui.three || {}
        return village?.isFull && document.querySelector(".m-three-hud") && !village.state.screenOpen && !village.entering && !village.state.moving // prettier-ignore
    })
const appOpen = page =>
    page.waitFor(
        () =>
            !location.pathname.startsWith("/qapps/village") &&
            !moqui.webrootVue.loading &&
            (document.querySelector("#m-canvas .m-layout-page")?.innerText || "").length > 40 &&
            location.pathname.replace("/qapps/", "")
    )
/** Out of the page and back to where they stood. */
function back(page) {
    press(page, ".m-three-return")
    isThere(page)
}
/** How many rows the list that is open has: what it says of its pages, or those that are there where it is one page. */
const rowsOf = page =>
    page.evaluate(() => {
        const list = document.querySelector("#m-canvas"),
            [, count] = list.innerText.match(/\b1\s*-\s*\d+\s*(?:\/|of)\s*(\d+)/) || []
        return count ? Number(count) : list.querySelectorAll("[role=row]:has([role=gridcell])").length
    })
const textOf = (page, selector) =>
    page.evaluate(selector => (document.querySelector(selector)?.innerText || "").replace(/\s+/g, " ").trim(), selector)

/** One of the two pages where it is said where one works, from the line over the town: a drop-down and its button. */
function chooseAt(page, line, label, option, button) {
    press(page, ".m-three-scopes a", line)
    appOpen(page)
    tabTo(page, label => document.activeElement.matches("input") && document.activeElement.getAttribute("aria-label") === label, label) // prettier-ignore
    page.keyboard.type(option)
    page.getByRole("option", {name: option, exact: true}).first().waitFor()
    // the list goes on from what is marked in it
    for (let count = 0; count < 9 && !page.evaluate(option => document.querySelector("[role=option].q-manual-focusable--focused")?.innerText.trim() === option, option); count++) page.keyboard.press("ArrowDown") // prettier-ignore
    page.keyboard.press("Enter")
    press(page, "button", button)
    page.waitFor(() => !moqui.webrootVue.loading)
    back(page)
    page.waitFor(option => document.querySelector(".m-three-scopes")?.innerText.includes(option), {arg: option})
}
/** The number that a sentence says: "Nothing …" and "No …" say none. */
const countIn = text => Number((/\d[\d,]*/.exec(text) || ["0"])[0].replace(/,/g, ""))

feature(
    "someone new follows Distribution by its walk with the keyboard alone, and each count on the way is the rows of its list",
    {
        when() {
            const page = browser.newPage({user: "new.hire", viewport: {width: 1280, height: 800}, timeout: 30})
            page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
            const shot = name => params.shots && page.screenshot(name),
            scopes = () => page.evaluate(() => [...document.querySelectorAll(".m-three-scopes a > span")].map(one => one.innerText)) // prettier-ignore
            page.goto("/qapps/village/Town")
            page.waitFor(
                () => moqui.three?.village?.isFull && moqui.three.village.tracker.hud && document.querySelector(".m-three-scopes")
            )
            // in the still world they are set down at a stop, and need not walk there
            page.evaluate(() => moqui.three.village.setStill(true))
            isThere(page)
            const before = scopes()
            chooseAt(page, "facility", "Facility", FACILITY, "Choose facility")
            chooseAt(page, "organizations", "Organization", ORGANIZATION, "Choose organization")
            const after = scopes()

            press(page, ".m-three-tours")
            press(page, "[data-walk=distribution]")
            const stops = [],
                wrong = [],
                opened = []
            /** Each link of these that says a count, opened by the keyboard. */
            const openEach = (selector, where) => {
                const all = page.evaluate(selector => [...document.querySelectorAll(selector)].map(one => one.innerText.trim()), selector) // prettier-ignore
                for (const text of all) {
                    press(page, selector, text)
                    const list = appOpen(page),
                        rows = rowsOf(page)
                    opened.push([where, text, list, rows])
                    if (countIn(text) !== rows) wrong.push([where, text, list, rows])
                    shot(`stop-${where}-list`)
                    back(page)
                }
            }
            for (let number = 1; ; number++) {
                page.waitFor(number => new RegExp("stop " + number + " of").test(document.querySelector(".m-three-walk")?.innerText), {arg: number}) // prettier-ignore
                isThere(page)
                // set down before its door, or inside it, and the page says so
                page.waitFor(() => moqui.three.village.way.told?.isHere && !document.querySelector(".m-three-whither"))
                const told = page.evaluate(() => document.querySelector(".m-three-hud > [role=status]").innerText),
                    stop = {told, text: textOf(page, ".m-three-walk")}
                stops.push(stop)
                shot("stop-" + number)
                openEach(".m-three-waits a", number + " cart")
                // who has no more of the house than its front is told so on the button, and comes there
                const [, front] = /Go in: (.*?) (?:Try it|Next|Done)/.exec(stop.text) || []
                if (front) {
                    press(page, ".m-three-walk .m-town-do", "Go in: ")
                    page.waitFor(() => moqui.three.village.inside?.data.isRead)
                    isThere(page)
                    stop.front = page.evaluate(() => {
                        const {inside, state} = moqui.three.village
                        return [inside.house, inside.room.zoneOf(state.zone).title]
                    })
                    stop.inFront = textOf(page, ".m-three-walk")
                    shot("stop-" + number + "-front")
                }
                if (/ Go in (?!:)/.test(stop.text)) {
                    press(page, ".m-three-walk .m-town-do", "Go in")
                    page.waitFor(() => moqui.three.village.inside?.data.isRead && moqui.three.village.state.station)
                    isThere(page)
                    stop.station = page.evaluate(() => moqui.three.village.state.station)
                    page.evaluate(() => document.activeElement.blur())
                    page.keyboard.press("Enter")
                    page.waitFor(() => document.activeElement?.closest(".m-three-station"))
                    shot("stop-" + number + "-station")
                    openEach("a.m-three-reading", number + " " + stop.station)
                    page.keyboard.press("Escape")
                    page.waitFor(() => !document.querySelector(".m-three-station"))
                }
                if (/Try it/.test(stop.text)) {
                    page.keyboard.press("t")
                    stop.tried = appOpen(page)
                    back(page)
                }
                const isLast = / Done$/.test(stop.text)
                page.keyboard.press("n")
                if (isLast) break
            }
            page.waitFor(() => !document.querySelector(".m-three-walk"))
            const end = page.evaluate(() => document.querySelector(".m-three-hud > [role=status]").innerText)
            return {end, before, after, stops, opened, wrong}
        },
        then({end, before, after, stops, opened, wrong}) {
            assert.deepEqual(before, ["Your organizations (2)", "No facility is chosen"])
            assert.deepEqual(after, [ORGANIZATION, FACILITY])
            // each stop is told in one breath: where, what is done there, and what waits
            assert.deepEqual(
                stops.map(({told}) => told.replace(/\d+/g, "#")),
                [
                    "Print yard, Marketing. Its front is open to you. Tell customers what is new.",
                    "Market hall, Commerce. Offer it in the store.",
                    "Bargain hall, Sales. Quote and take the order.",
                    "Receiving barn, Warehouse. Pick, pack and ship. # picklist waits to be picked, # overdue.",
                    "Counting house, Accounting. Invoice and collect the payment. # invoices to customers are not paid.",
                    "Mending porch, Customer Service. Help the customer and take returns."
                ].map(text => "Distribution, stop # of #. " + text)
            )
            const [{front, inFront}, ...others] = stops
            assert.deepEqual([front, others.some(one => one.front)], [["printyard", "Front office"], false])
            assert.match(inFront, /Tell customers what is new Its front is open to you Back Next$/)
            assert.deepEqual(stops.map(({station, tried}) => [station, tried]), [
                [undefined, undefined],
                ["orders", "Commerce/Orders/Orders"],
                ["orders", "Sales/Orders/Orders"],
                ["picking", "Warehouse/Picking/Picklists"],
                ["receivables", "Accounting/Receivables/Invoices"],
                ["slips", "CustomerService/Cases/Cases"]
            ]) // prettier-ignore
            assert.deepEqual(wrong, [], JSON.stringify(opened))
            end == "You finished the walk"
            // a cart and a station had something to count
            assert.deepEqual(opened.filter(([, , , rows]) => rows > 0).map(([where]) => where), ["2 orders", "4 cart", "4 picking", "5 cart", "5 receivables"]) // prettier-ignore
            assert.equal(opened.length, 11, JSON.stringify(opened))
        }
    }
)

feature("one who may only read Customer Service is refused a case from the job board, in words, and nobody has taken it", {
    when() {
        const page = browser.newPage({user: "new.viewer", viewport: {width: 1280, height: 800}, timeout: 30})
        page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver|40[03]/)
        page.goto("/qapps/village/Map")
        page.getByRole("button", {name: "Street"}).click()
        page.waitFor(() => !!document.querySelector("#TownStreet"))
        page.getByRole("button", {name: /Take it/})
            .first()
            .waitFor()
        const board = () => textOf(page, "#TownStreet").match(/Unassigned cases: \d+.*?Take it/)[0],
            before = board()
        tabTo(page, () => /^Take it/.test(document.activeElement.innerText))
        page.keyboard.press("Enter")
        page.waitFor(() => !!document.querySelector(".m-town-notice"))
        if (params.shots) page.screenshot("viewer-refused")
        const told = page.evaluate(() => {
            const notice = document.querySelector(".m-town-notice")
            return [
                notice.getAttribute("role"),
                notice.querySelector(":scope > span").innerText,
                !!notice.querySelector(".m-town-do"),
                // the keyboard is where it was
                document.activeElement.innerText.trim()
            ]
        })
        // read again, with the list still open
        page.goto("/qapps/village/Map")
        page.getByRole("button", {name: /Take it/})
            .first()
            .waitFor()
        return {before, told, after: board()}
    },
    then({before, told, after}) {
        assert.match(before, /^Unassigned cases: [1-9]/)
        assert.deepEqual(told, ["alert", "You may look at Mending porch and change nothing there", false, "Take it"])
        after == before
    }
})
