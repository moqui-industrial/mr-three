// The paper walks of plan/design-world-interiors.md in the town in 3D, as far as the doors, each once by the pointer and once by the keyboard
// alone: a visitor to the Counting house, of which only the front is open to them (someone of the staff without Accounting here: who comes from
// outside is Visitor's); a worker at Warehouse to the Receiving barn; a contributor to the Proof yard, by the pointer on a phone; and from the town by
// the list of all places. At each stop the page is read as a screen reader has it. Then an app is opened from the town and from the App
// List, one after the other. What the page works out is VillageHud's, and how the figure finds its way VillageWalk's. With
// --param shots=true it saves a picture of each stop.
const WORKER = "warehouse.admin",
    WORKER_ID = "BOSS_WH_ADMIN",
    CONTRIBUTOR = "john.doe",
    FACILITY = "ZIRET_WH"
let count = null
spec({
    timeout: 200,
    setupSpec() {
        const admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        admin.post("/apps/system/Security/UserAccount/UserAccountDetail/createUserGroupMember", {
            form: {userGroupId: "THREE_WORLD_USERS", userId: WORKER_ID, fromDate: "2025-01-01 00:00:00"}
        })
        // they are seen to walk, whatever a spec before this one had stand still
        for (const user of [WORKER, CONTRIBUTOR]) {
            const own = session({user})
            own.get("/apps/AppList", {follow: true})
            own.post("/apps/setPreference", {form: {preferenceKey: "THREE_STILL", preferenceValue: "N"}})
        }
        // a count waits for the worker at the barn, in the facility they work in, whatever a spec before this one chose
        const worker = session({user: WORKER})
        worker.post("/apps/Warehouse/Home/selectFacility", {form: {facilityId: FACILITY}})
        const {location} = worker.post("/apps/Warehouse/NewCount/createCount", {
            form: {
                facilityId: FACILITY,
                scopeLocationSeqId: "01020301",
                countModeEnumId: "CntModeSpot",
                assigneePartyId: WORKER_ID
            }
        })
        ;[, count] = /physicalInventoryId=(\w+)/.exec(location) || []
        assert.ok(count, `no count was planned: ${location}`)
    },
    cleanupSpec() {
        if (count)
            session({user: WORKER}).post("/apps/Warehouse/Counts/CountDetail/cancelCount", {form: {physicalInventoryId: count}})
    }
})

const open = (user, more = {}) => {
    const page = browser.newPage({user, viewport: {width: 1280, height: 800}, timeout: 20, ...more})
    page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
    return page
}
const inTown = page =>
    page.waitFor(() => location.pathname.endsWith("/village/Town") && document.querySelector(".m-three-name[data-form=full]"))
function enter(user, more) {
    const page = open(user, more)
    page.goto("/qapps/village/Town")
    // on a phone the question who may see them lies over the houses until it is answered or put off
    if (more) page.getByRole("button", {name: "Ask me later"}).click()
    inTown(page)
    // what waits has been read
    page.waitFor(() => Object.keys(moqui.three.village.baskets).length)
    return page
}
function shot(page, name) {
    if (params.shots) page.screenshot(name)
}
// the person stands at a door, and it has been said
const isAt = (page, house) =>
    page.waitFor(
        house => {
            const {state, view} = moqui.three.village,
                {title} = view.houses.find(({id}) => id === house),
                said = document.querySelector(".m-three-hud [role=status][aria-live]")
            return !state.moving && state.house === house && state.action?.house === house && said.innerText.startsWith(title)
        },
        {arg: house}
    )
// what a screen reader is told at a stop: the headings, where the person is, the places by their distance, what can be done, what was said. On
// a page over the town, the headings
const heard = page =>
    page.evaluate(() => {
        const hud = document.querySelector(".m-three-hud") || document.querySelector("#m-canvas .m-layout-page"),
            isTown = hud.matches(".m-three-hud"),
            isTold = node => node && !node.closest("[aria-hidden=true]") && node.getClientRects().length > 0,
            // its label, or its text without what is hidden from a screen reader
            textOf = node =>
                node.nodeType === 3 ? node.data : node.nodeType !== 1 || node.matches("[aria-hidden=true]") ? "" : [...node.childNodes].map(textOf).join(""), // prettier-ignore
            nameOf = node => (node.getAttribute("aria-label") || textOf(node)).replace(/\s+/g, " ").trim(),
            all = selector => [...hud.querySelectorAll(selector)].filter(isTold).map(nameOf)
        return {
            // the town's picture, and the small map's; a chart of an app is the app's
            canvases: [...document.querySelectorAll(isTown ? "canvas" : ".m-three-canvas")].filter(isTold).length,
            headings: all(isTown ? "h1" : "h1, h2, h3, h4, h5, h6, [role=heading]"),
            here: all(".m-three-line [aria-current]")[0],
            places: all(".m-three-names :is(a, button).m-three-label"),
            act: all(".m-three-act :is(button, .m-three-no)")[0],
            said: isTown ? hud.querySelector("[role=status][aria-live]").innerText : "",
            // whatever takes the focus or a click has a name; that of an app's page is the app's
            unnamed: [...hud.querySelectorAll("a, button, [tabindex='0'], [role=button]")].filter(
                node => isTown && isTold(node) && !nameOf(node)
            ).length
        }
    })
const isRead = ({canvases, headings, unnamed}) => canvases === 0 && headings.length > 0 && unnamed === 0
const focused = page =>
    page.evaluate(() => {
        const {activeElement: element} = document
        return {
            place: element.closest("[data-place]") ? element.closest("[data-place]").dataset.place : "",
            name: (element.getAttribute("aria-label") || element.innerText || element.tagName).slice(0, 80)
        }
    })
// Tab until the focus is where it should come to; how many it took, or -1
function tabTo(page, isThere, most = 60) {
    for (let count = 1; count <= most; count++) {
        page.keyboard.press("Tab")
        if (page.evaluate(isThere)) return count
    }
    return -1
}
// to a house by the small map and the keys: whichever arrow leads nearer, then Enter; how many arrows it took
function pick(page, wanted) {
    tabTo(page, () => document.activeElement.matches(".m-three-chart"), 120)
    let picks = 0
    page.keyboard.press("ArrowUp")
    for (; picks < 25; picks++) {
        const way = page.evaluate(wanted => {
            const {town, state} = moqui.three.village,
                id = (document.activeElement.getAttribute("aria-activedescendant") || "").replace("TownSmall-", "")
            if (id === wanted) return ""
            const spot = town.houseOf(id),
                goal = town.houseOf(wanted),
                at = spot ? spot.at : state.at,
                [x, z] = [goal.at[0] - at[0], goal.at[1] - at[1]]
            return Math.abs(x) > Math.abs(z) ? (x > 0 ? "ArrowRight" : "ArrowLeft") : z > 0 ? "ArrowDown" : "ArrowUp"
        }, wanted)
        if (!way) break
        page.keyboard.press(way)
    }
    page.keyboard.press("Enter")
    isAt(page, wanted)
    return picks
}
// out of the app by the button beside it; the focus is at its house then
function backByKeys(page) {
    page.waitFor(() => document.activeElement !== document.body)
    const isInside = page.evaluate(() => !!document.activeElement.closest("#m-canvas, .m-three-return"))
    tabTo(page, () => document.activeElement.matches(".m-three-return"), 200)
    page.keyboard.press("Enter")
    inTown(page)
    page.waitFor(() => document.activeElement.closest("[data-place]"))
    return [isInside, focused(page).place]
}
// a click on a house of the small map, seen whole
function clickChart(page, house) {
    for (const more = page.getByRole("button", {name: "Show more of the town"}); more.isEnabled(); ) more.click()
    page.evaluate(async house => {
        const {frameAt} = await import(new URL(moqui.config.three.base + "js/pure/minimap.mjs", location.href).href),
            {town, state} = moqui.three.village,
            box = document.querySelector(".m-three-chart canvas").getBoundingClientRect(),
            [x, y] = frameAt(town, {at: state.at, size: box.width, reach: 0}).toPixel(town.houseOf(house).at),
            [clientX, clientY] = [box.left + x, box.top + y]
        document
            .elementFromPoint(clientX, clientY)
            .dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true, clientX, clientY}))
    }, house)
}
const appOpen = (page, app) =>
    page.waitFor(
        app =>
            location.pathname.startsWith("/qapps/" + app) &&
            !moqui.webrootVue.loading &&
            // the town's own heading is no page of an app
            !document.querySelector(".m-three-hud, .m-town-map") &&
            document.querySelector("#m-canvas .m-layout-page :is(h1, h2, h3, .m-page-title, .text-h6)") &&
            location.pathname,
        {arg: app}
    )

// ---- by pointer ----

feature(
    "by pointer: a visitor comes to the Counting house, which says that its front is open to them, and a worker to the barn and its list",
    {
        when() {
            const page = enter(WORKER),
                stops = [heard(page)]
            shot(page, "gate")
            // a click on the street ahead walks there
            const from = page.evaluate(() => moqui.three.village.state.at.slice())
            page.locator(".m-three-canvas").click()
            page.waitFor(from => Math.hypot(...moqui.three.village.state.at.map((x, at) => x - from[at])) > 2, {arg: from})
            const isStill = page.waitFor(() => !moqui.three.village.state.moving && location.pathname)
            // to the square by the small map's own button, and on by the place on it
            page.getByRole("button", {name: "Square", exact: true}).click()
            page.waitFor(() => !moqui.three.village.state.moving && moqui.three.village.state.street === "square")
            stops.push(heard(page))
            shot(page, "square")
            clickChart(page, "counting")
            isAt(page, "counting")
            stops.push(heard(page))
            const shut = page.evaluate(() => location.pathname)
            shot(page, "counting")
            // the barn is seen from the river's bank: its name opens it from there
            clickChart(page, "barn")
            isAt(page, "barn")
            page.locator("[data-place=barn] .m-three-label").click()
            const opened = appOpen(page, "Warehouse")
            const app = heard(page)
            shot(page, "warehouse")
            page.getByRole("button", {name: /Back to the town/}).click()
            inTown(page)
            isAt(page, "barn")
            const back = focused(page)
            stops.push(heard(page))
            shot(page, "barn")
            // what the basket counted is what its list holds
            const basket = page.waitFor(() => document.querySelector(".m-three-act .m-town-basket")?.innerText)
            page.locator(".m-three-act .m-town-basket").click()
            const listed = page.waitFor(() => {
                const links = [...document.querySelectorAll("#m-canvas a[href*='physicalInventoryId=']")],
                    ids = links.map(({search}) => new URLSearchParams(search).get("physicalInventoryId"))
                return location.pathname.startsWith("/qapps/Warehouse/Counts") && ids.length && [...new Set(ids)]
            })
            const list = {basket, listed}
            return {stops, app, isStill, shut, opened, back, list}
        },
        then({stops, app, isStill, shut, opened, back, list}) {
            const [gate, square, counting, barn] = stops
            isStill.endsWith("/village/Town")
            stops.concat(app).every(isRead)
            gate.places.length >= 8
            gate.places.every(name => /metres|here/.test(name))
            square.here == "The Square"
            shut.endsWith("/village/Town")
            counting.here == "Counting house · Accounting"
            // its front is open to anybody: what is in there is RoomWalks'
            counting.act == "Go in"
            counting.said.startsWith("Counting house, Accounting. Its front is open to you")
            !counting.places.some(name => /BOSS_|THREE_/.test(name))
            opened.startsWith("/qapps/Warehouse")
            back.place == "barn"
            barn.act == "Open Warehouse"
            barn.said.startsWith("Receiving barn, Warehouse")
            assert.deepEqual(list, {basket: "1", listed: [count]})
        }
    }
)

// ---- by keyboard alone ----

feature("by keyboard alone: a visitor finds a house shut, and a worker goes into the barn and back", {
    when() {
        const page = enter(WORKER),
            stops = [heard(page)]
        // the front of the Counting house is open to them; the Wheel mill, which is the staff's alone, is not at all, and Enter opens nothing there
        const picks = [pick(page, "counting")]
        stops.push(heard(page))
        picks.push(pick(page, "wheelmill"))
        page.keyboard.press("Enter")
        page.settle()
        const shut = [page.evaluate(() => location.pathname + location.search), heard(page).act]
        picks.push(pick(page, "barn"))
        stops.push(heard(page))
        shot(page, "keys-barn")
        page.keyboard.press("Enter")
        const opened = appOpen(page, "Warehouse")
        stops.push(heard(page))
        const back = backByKeys(page)
        stops.push(heard(page))
        return {stops, picks, shut, opened, back}
    },
    then({stops, picks, shut, opened, back}) {
        const [, counting, barn, , again] = stops
        stops.every(isRead)
        Math.max(...picks) < 25
        counting.act == "Go in"
        counting.said.startsWith("Counting house, Accounting. Its front is open to you")
        assert.deepEqual(shut, ["/qapps/village/Town", "Not open to you"])
        barn.act == "Open Warehouse"
        barn.said.startsWith("Receiving barn, Warehouse")
        opened.startsWith("/qapps/Warehouse")
        assert.deepEqual(back, [true, "barn"])
        again.here == "Receiving barn · Warehouse"
    }
})

feature("by keyboard alone: a contributor walks from the gate, goes to the Proof yard, in and back", {
    when() {
        const page = enter(CONTRIBUTOR),
            seen = {stops: [heard(page)]}
        // the arrows walk; a touch goes a step
        const from = page.evaluate(() => moqui.three.village.state.at.slice())
        for (let step = 0; step < 4; step++) page.keyboard.press("ArrowUp")
        page.waitFor(from => Math.hypot(...moqui.three.village.state.at.map((x, at) => x - from[at])) > 0.5, {arg: from})
        page.waitFor(() => !moqui.three.village.state.moving)
        // the names come nearest first
        tabTo(page, () => !!document.activeElement.closest("[data-place]"))
        const order = page.evaluate(() => [...document.querySelectorAll(".m-three-name")].map(one => one.dataset.place)),
            first = focused(page)
        seen.first = [first.place, order[0]]
        seen.picks = pick(page, "proofyard")
        seen.stops.push(heard(page))
        shot(page, "keys-proofyard")
        // Enter does what the prompt says once they are there, and the prompt itself is come to as well
        seen.prompt = page.evaluate(() => document.querySelector(".m-three-act").innerText.replace(/\s+/g, " ").trim())
        tabTo(page, () => document.activeElement.closest(".m-three-act") && document.activeElement.matches("button"))
        page.keyboard.press("Enter")
        seen.opened = appOpen(page, "Projects")
        seen.stops.push(heard(page))
        seen.back = backByKeys(page)
        return seen
    },
    then({stops, first, picks, prompt, opened, back}) {
        const [, proof] = stops
        stops.every(isRead)
        first[0] == first[1]
        picks < 25
        proof.act == "Open Projects"
        !!proof.said.match(/^Proof yard, Projects\. \d+ waiting\./)
        prompt.startsWith("Enter Open Projects")
        opened.startsWith("/qapps/Projects")
        assert.deepEqual(back, [true, "proofyard"])
    }
})

feature("by keyboard alone: from the town to the map and back, and by the list of all places into the Receiving barn", {
    when() {
        const page = enter(CONTRIBUTOR),
            seen = {}
        const opens = () => {
            page.goto("/qapps/village")
            page.waitFor(() => !!document.querySelector(".m-town-map, .m-three-hud"))
            return page.evaluate(() => (document.querySelector(".m-town-map") ? "map" : "town"))
        }
        page.keyboard.press("m")
        page.waitFor(() => location.pathname.endsWith("/village/Map") && document.querySelector(".m-town-names"))
        page.settle()
        // the village opens where they were last
        seen.last = [opens()]
        tabTo(page, () => /Walk$/.test(document.activeElement.innerText || ""), 120)
        page.keyboard.press("Enter")
        inTown(page)
        page.settle()
        seen.last.push(opens())
        page.waitFor(() => document.querySelector(".m-three-name[data-form=full]"))
        tabTo(page, () => /^Directory$/.test(document.activeElement.innerText || ""), 120)
        page.keyboard.press("Enter")
        page.waitFor(
            () =>
                location.pathname.endsWith("/village/Directory") &&
                document.querySelector("#m-canvas a[href^='/qapps/Warehouse']")
        )
        seen.stops = [heard(page)]
        shot(page, "keys-directory")
        tabTo(page, () => /Receiving barn/.test(document.activeElement.innerText || "") && !!document.activeElement.href, 200)
        page.keyboard.press("Enter")
        seen.listed = appOpen(page, "Warehouse")
        seen.stops.push(heard(page))
        return seen
    },
    then({stops, listed, last}) {
        assert.deepEqual(last, ["map", "town"])
        stops.every(isRead)
        listed.startsWith("/qapps/Warehouse")
    }
})

feature("by the pointer on a phone: a contributor goes to the Proof yard and in, and what can be touched is large enough", {
    when() {
        const page = enter(CONTRIBUTOR, {viewport: {width: 375, height: 740}}),
            stops = [heard(page)]
        page.locator(".m-three-compass").click()
        page.waitFor(() => document.querySelector("#TownTools").getClientRects().length)
        const small = page.evaluate(() =>
            [...document.querySelectorAll(".m-three-hud :is(button, .m-three-ways a)")]
                .filter(
                    node =>
                        node.getClientRects().length &&
                        getComputedStyle(node.closest(".m-three-name") || node).visibility !== "hidden"
                )
                .map(node => {
                    // a number is touched past its edge too
                    const {width, height} = node.getBoundingClientRect(),
                        past = getComputedStyle(node, "::after"),
                        sizes = [[width, past.width], [height, past.height]].map(([own, more]) => Math.max(own, parseFloat(more) || 0)) // prettier-ignore
                    return {name: node.getAttribute("aria-label") || node.innerText, sizes}
                })
                .filter(({sizes}) => Math.min(...sizes) < 43.5)
                .map(({name, sizes}) => `${name} ${sizes.map(Math.round).join("x")}`)
        )
        const wide = page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        shot(page, "phone")
        clickChart(page, "proofyard")
        isAt(page, "proofyard")
        stops.push(heard(page))
        shot(page, "phone-proofyard")
        page.getByRole("button", {name: "Open Projects"}).click()
        const opened = appOpen(page, "Projects")
        stops.push(heard(page))
        shot(page, "phone-open")
        page.getByRole("button", {name: /Back to the town/}).click()
        inTown(page)
        isAt(page, "proofyard")
        stops.push(heard(page))
        return {stops, small, wide, opened}
    },
    then({stops, small, wide, opened}) {
        stops.every(isRead)
        stops[1].here == "Proof yard · Projects"
        stops[1].act == "Open Projects"
        assert.deepEqual(small, [])
        wide <= 0
        opened.startsWith("/qapps/Projects")
    }
})

// ---- the time ----

feature("an app opens from the town about as fast as from the App List", {
    when() {
        const page = open(CONTRIBUTOR),
            APPS = ["Sales", "Projects", "Warehouse"],
            HOUSES = {Sales: "bargain", Projects: "proofyard", Warehouse: "barn"}
        // from the click until the page of the app is there and nothing loads any more
        const timed = (selector, app) =>
            page.evaluate(
                ({selector, app}) =>
                    new Promise((done, fail) => {
                        // the page that is left has headings too: only one that was not there counts
                        const headings = () =>
                                document.querySelectorAll("#m-canvas .m-layout-page :is(h1, h2, h3, .m-page-title, .text-h6)"),
                            left = new Set(headings()),
                            since = performance.now(),
                            isThere = () =>
                                location.pathname.startsWith("/qapps/" + app) &&
                                !moqui.webrootVue.loading &&
                                [...headings()].some(one => !left.has(one) && one.isConnected)
                        document.querySelector(selector).click()
                        ;(function wait() {
                            if (isThere()) done(Math.round(performance.now() - since))
                            else if (performance.now() - since > 30000) fail(new Error("No page of " + app))
                            else setTimeout(wait, 5)
                        })()
                    }),
                {selector, app}
            )
        const times = {list: [], town: []}
        page.goto("/qapps/AppList")
        // the first round of each only warms the server and the browser
        for (let round = 0; round < 3; round++) {
            for (const app of APPS) {
                page.evaluate(() => moqui.webrootVue.setUrl("/qapps/AppList"))
                page.waitFor(app => document.querySelector(`#m-canvas a[href^="/qapps/${app}"]`), {arg: app})
                page.settle()
                const time = timed(`#m-canvas a[href^="/qapps/${app}"]`, app)
                if (round) times.list.push(time)
            }
            for (const app of APPS) {
                page.evaluate(() => moqui.webrootVue.setUrl("/qapps/village/Town"))
                inTown(page)
                page.waitFor(house => document.querySelector(`[data-place=${house}] .m-three-label[href]`), {arg: HOUSES[app]})
                page.settle()
                const time = timed(`[data-place=${HOUSES[app]}] .m-three-label`, app)
                if (round) times.town.push(time)
            }
        }
        const middle = all => [...all].sort((a, b) => a - b)[all.length >> 1]
        log.warn(`App List ${times.list.join(" ")}, town ${times.town.join(" ")} ms`)
        return {list: middle(times.list), town: middle(times.town)}
    },
    then({list, town}) {
        // the town is drawn in software here, which takes the processor from the page: it is not held to the same time
        town < 2 * list + 500
    }
})
