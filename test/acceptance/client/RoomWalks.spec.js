// The four paper walks of plan/design-world-interiors.md to their end, inside the rooms (TownWalks has them as far as the doors), each by the
// pointer and by the keyboard alone: a visitor at the cashier's slope of a Counting house that is not theirs, as far as the tab of
// the public site; a worker at the receiving stand of the barn, from its sentence to the list it counted and back; a contributor in
// the Proof yard, at the public smithy and behind the staff's door at the code rack, on a phone and by the keys; and from the list of all
// places by the room as text. At each stop the page is read as a screen reader has it. What the page works out is VillageRooms', what each
// reading counts RoomLists', that it follows a change SlingWalk's, and how the rooms look RoomPictures'. With --param shots=true it saves a
// picture of each stop, with dark=true in the dark theme.
const WORKER = "warehouse.admin",
    WORKER_ID = "BOSS_WH_ADMIN",
    CONTRIBUTOR = "john.doe"
spec({
    timeout: 150,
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
    }
})

function open(user, path, viewport = {width: 1280, height: 800}) {
    const page = browser.newPage({user, viewport, timeout: 20})
    page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
    page.goto("/qapps/village/" + path)
    return page
}
function shot(page, name) {
    if (!params.shots) return
    // the marks have come to rest
    page.evaluate(isDark => {
        if (isDark) Quasar.Dark.set(true)
        return new Promise(done => setTimeout(done, 700))
    }, !!params.dark)
    page.screenshot(name)
}
const inTown = page => page.waitFor(() => location.pathname.endsWith("/village/Town") && !location.search && document.querySelector(".m-three-name[data-form=full]")) // prettier-ignore
/** In the room, with what its stations say read. */
const inRoom = (page, house) =>
    page.waitFor(
        house => {
            const {village} = moqui.three || {}
            return location.search === "?room=" + house && village?.inside?.data.isRead && !village.entering && document.querySelector(".m-three-name[data-form=full]") // prettier-ignore
        },
        {arg: house}
    )
/** At a house of the street, and it has been said. */
const isAt = (page, house) =>
    page.waitFor(
        house => {
            const {state, view, inside} = moqui.three.village,
                {title} = view.houses.find(({id}) => id === house)
            return !inside && !state.moving && state.action?.house === house && document.querySelector(".m-three-hud > [role=status]").innerText.startsWith(title) // prettier-ignore
        },
        {arg: house}
    )
/** At a station of the room, on foot. */
const isBy = (page, station) =>
    page.waitFor(station => !moqui.three.village.state.moving && moqui.three.village.state.station === station, {arg: station})
/** The card of a station is open, and the focus is in it. */
const cardOf = (page, station) =>
    page.waitFor(
        station =>
            moqui.three.village.state.looking === station && document.activeElement?.closest(".m-three-station, .m-three-told"),
        {arg: station}
    )
/** What a screen reader is told: the heading, where the person is, the places, what can be done, what was said, and the card. */
const heard = page =>
    page.evaluate(() => {
        const hud = document.querySelector(".m-three-hud"),
            isTold = node => node && !node.closest("[aria-hidden=true]") && node.getClientRects().length > 0,
            textOf = node =>
                node.nodeType === 3 ? node.data : node.nodeType !== 1 || node.matches("[aria-hidden=true]") ? "" : [...node.childNodes].map(textOf).join(""), // prettier-ignore
            nameOf = node => (node.getAttribute("aria-label") || textOf(node)).replace(/\s+/g, " ").trim(),
            all = selector => [...hud.querySelectorAll(selector)].filter(isTold).map(nameOf),
            card = hud.querySelector(".m-three-station, .m-three-told")
        return {
            canvases: [...document.querySelectorAll("canvas")].filter(isTold).length,
            heading: all("h1")[0],
            here: all(".m-three-line [aria-current]")[0],
            places: all(".m-three-names :is(a, button).m-three-label"),
            acts: all(".m-three-act :is(button, .m-three-no)"),
            said: hud.querySelector(":scope > [role=status]").innerText,
            card: card && {name: nameOf(document.getElementById(card.getAttribute("aria-labelledby")) || card), lines: all(".m-three-reading"), links: all(":is(.m-three-books, .m-three-told ul) :is(a, button)")}, // prettier-ignore
            unnamed: [...hud.querySelectorAll("a, button, [tabindex='0'], [role=button]")].filter(node => isTold(node) && !nameOf(node)).length // prettier-ignore
        }
    })
const isRead = ({canvases, heading, unnamed}) => canvases === 0 && !!heading && unnamed === 0
const focused = page =>
    page.evaluate(() => {
        const {activeElement: element} = document,
            place = element.closest("[data-place]")
        return place ? place.dataset.place : (element.getAttribute("href") || element.getAttribute("aria-label") || element.innerText || element.tagName).slice(0, 120) // prettier-ignore
    })
/** Tab until the focus is there; how many it took, or -1. */
function tabTo(page, isThere, arg, most = 120) {
    for (let count = 1; count <= most; count++) {
        page.keyboard.press("Tab")
        if (page.evaluate(isThere, arg)) return count
    }
    return -1
}
const toPlace = (page, place) => tabTo(page, place => document.activeElement.closest("[data-place]")?.dataset.place === place && document.activeElement.matches(".m-three-label"), place) // prettier-ignore
const toLink = (page, text) => tabTo(page, text => new RegExp(text).test(document.activeElement.innerText || "") && document.activeElement.matches("a, button"), text) // prettier-ignore
/** To a house by the small map and the arrow keys. */
function pick(page, wanted) {
    tabTo(page, () => document.activeElement.matches(".m-three-chart"))
    page.keyboard.press("ArrowUp")
    for (let picks = 0; picks < 25; picks++) {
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
}
/** The person is before a house, set down there. */
function goTo(page, house) {
    inTown(page)
    page.evaluate(house => moqui.three.village.goTo(house, {instant: true}), house)
    isAt(page, house)
}
/** Which address a link opens in a tab of its own; the tab itself is stopped, as the site is on another host. */
const watchTabs = page =>
    page.evaluate(() => {
        window.tabs = []
        window.addEventListener("click", event => {
            const link = event.target.closest("a[target=_blank]")
            if (!link || event.defaultPrevented) return
            event.preventDefault()
            window.tabs.push(link.href.replace(/^https:\/\/[^/]+/, "") + " " + link.rel)
        })
    })
const tabs = page => page.evaluate(() => window.tabs)
const appOpen = (page, app) =>
    page.waitFor(
        app =>
            location.pathname.startsWith("/qapps/" + app) &&
            !moqui.webrootVue.loading &&
            !document.querySelector(".m-three-hud") &&
            (document.querySelector("#m-canvas .m-layout-page")?.innerText || "").length > 40 &&
            location.pathname + location.search,
        {arg: app}
    )
/** The mouse over something that stands on a station, or a click on it; where nothing is named, on the floor beside. It answers what stands
 *  beside the pointer. */
const point = (page, target, isClick) =>
    page.evaluate(
        async ({target, isClick}) => {
            const {world, stage, inside} = moqui.three.village,
                canvas = world.canvas,
                box = target && inside.space.stage.targets.find(({kind, id}) => kind === target[0] && id === target[1]).box,
                spot = world.camera.position.clone()
            if (box) spot.addVectors(box.min, box.max).multiplyScalar(0.5)
            else
                spot.set(...inside.room.extent.max.map(value => value / 2))
                    .setZ(inside.room.extent.max[1] / 2)
                    .setY(0)
            spot.project(world.camera)
            const at = {clientX: ((spot.x + 1) / 2) * innerWidth, clientY: ((1 - spot.y) / 2) * innerHeight, pointerType: "mouse", pointerId: 1, isPrimary: true, bubbles: true} // prettier-ignore
            canvas.dispatchEvent(new PointerEvent("pointermove", at))
            await new Promise(done => setTimeout(done, 250))
            const tip = document.querySelector(".m-three-tip")?.innerText || ""
            if (isClick) for (const [name, buttons] of [["pointerdown", 1], ["pointerup", 0]]) canvas.dispatchEvent(new PointerEvent(name, {...at, button: 0, buttons})) // prettier-ignore
            return tip
        },
        {target, isClick: !!isClick}
    )
/** The number of rows a list says it has. */
const rowsOf = page =>
    page.waitFor(() => (document.querySelector("#m-canvas").innerText.match(/\b1\s*-\s*\d+\s*(?:\/|of)\s*(\d+)/) || [])[1])

feature(
    "a visitor comes into the front of the Counting house, sees nothing of the staff's, and finds their invoices at the cashier's",
    {
        when() {
            const page = open(WORKER, "Town")
            goTo(page, "counting")
            watchTabs(page)
            const door = heard(page)
            shot(page, "visitor-door")
            page.getByRole("button", {name: "Go in", exact: true}).click()
            inRoom(page, "counting")
            const front = heard(page),
                answer = page.evaluate(() =>
                    JSON.stringify([moqui.three.village.inside.view, moqui.three.village.inside.readings])
                )
            shot(page, "visitor-front")
            page.locator("[data-place=door-staff] .m-three-label").click()
            // there, and not merely standing: it is told that they walk with the next picture, and until then they are at the door they came in by
            page.waitFor(() => moqui.three.village.state.portal === "staff" && !moqui.three.village.state.moving)
            const shut = page.evaluate(() => [moqui.three.village.state.zone, document.querySelector(".m-three-act").innerText])
            page.locator("[data-place=cashier] .m-three-label").click()
            cardOf(page, "cashier")
            isBy(page, "cashier")
            const card = heard(page)
            shot(page, "visitor-cashier")
            page.locator(".m-three-station a").click()
            const byPointer = [tabs(page), page.evaluate(() => location.search)]
            // Back leaves the room, to the door they came in by
            page.evaluate(() => history.back())
            isAt(page, "counting")
            const back = [page.evaluate(() => location.search), focused(page)]

            // the same by the keys alone, from another house: at the door already, where this tab has them, the first Enter goes in
            page.goto("/qapps/village/Town")
            goTo(page, "barn")
            watchTabs(page)
            pick(page, "counting")
            page.keyboard.press("Enter")
            inRoom(page, "counting")
            const entered = focused(page)
            toPlace(page, "cashier")
            page.keyboard.press("Enter")
            cardOf(page, "cashier")
            toLink(page, "My invoices")
            page.keyboard.press("Enter")
            const byKeys = tabs(page)
            page.keyboard.press("Escape")
            page.waitFor(() => !document.querySelector(".m-three-station"))
            const closed = focused(page)
            page.keyboard.press("g")
            isAt(page, "counting")
            return {door, front, answer, shut, card, byPointer, back, entered, byKeys, closed, out: focused(page)}
        },
        then({door, front, answer, shut, card, byPointer, back, entered, byKeys, closed, out}) {
            ;[door, front, card].every(isRead)
            assert.deepEqual(door.acts, ["Go in"])
            door.said == "Counting house, Accounting. Its front is open to you."
            front.heading == "Counting house · Accounting"
            front.here == "Front office"
            front.said == "Counting house, Accounting. Front office."
            assert.deepEqual(front.places.map(name => name.split(",")[0]).sort(), [
                "Cashier's slope",
                "Counterfoil",
                "Door: Staff only",
                "Door: Street"
            ])
            !/Payables|Receivable|Ledger|Banking|Period|\bUSD\b/.test(answer)
            assert.deepEqual(shut, ["front", "Not open to you"])
            card.card.name == "Cashier's slope"
            assert.deepEqual(card.card.lines, [])
            assert.deepEqual(byPointer, [["/billing/Invoices noopener"], "?room=counting"])
            assert.deepEqual(back, ["", "counting"])
            // the small map keeps the focus, as it is there in the room too
            entered.startsWith("Small map")
            assert.deepEqual(byKeys, byPointer[0])
            assert.deepEqual([closed, out], ["cashier", "counting"])
        }
    }
)

feature(
    "a worker reads at the receiving stand what is expected and what is late, opens that list, and comes back to the same stand",
    {
        when() {
            const page = open(WORKER, "Town?room=barn")
            inRoom(page, "barn")
            // nothing is read before they have chosen their facility, and the room says so
            const unchosen = page.evaluate(() => {
                const link = document.querySelector(".m-three-stale a")
                return link && [link.innerText.trim().split("\n").pop(), link.getAttribute("href")]
            })
            shot(page, "worker-unchosen")
            session({user: WORKER}).post("/apps/Warehouse/Home/selectFacility", {form: {facilityId: "ZIRET_WH"}})
            page.goto("/qapps/village/Town")
            goTo(page, "barn")
            const door = heard(page)
            page.locator(".m-three-second").click()
            inRoom(page, "barn")
            const room = heard(page)
            shot(page, "worker-barn")
            page.locator("[data-place=receiving] .m-three-label").click()
            cardOf(page, "receiving")
            isBy(page, "receiving")
            page.waitFor(() => /^Receiving stand/.test(document.querySelector(".m-three-hud > [role=status]").innerText))
            const card = heard(page)
            shot(page, "worker-receiving")
            page.locator(".m-three-reading").click()
            const list = [appOpen(page, "Warehouse"), rowsOf(page)]
            shot(page, "worker-list")
            page.getByRole("button", {name: /Back to the room/}).click()
            inRoom(page, "barn")
            cardOf(page, "receiving")
            const back = [page.evaluate(() => moqui.three.village.state.station), focused(page)]
            // a click beside the card closes it; the sling and a book are picked themselves with the mouse
            point(page, null, true)
            page.waitFor(() => !document.querySelector(".m-three-station"))
            page.waitFor(() => !moqui.three.village.state.moving)
            const picked = [point(page, ["decoration", "sling"])]
            shot(page, "worker-sling")
            point(page, ["decoration", "sling"], true)
            picked.push(appOpen(page, "Warehouse"))
            page.getByRole("button", {name: /Back to the room/}).click()
            inRoom(page, "barn")
            page.waitFor(() => !moqui.three.village.state.moving)
            picked.push(focused(page), point(page, ["book", "Receiving"], true), appOpen(page, "Warehouse"))

            // the page is loaded again: the same room, where they stood; and on by the keys
            page.goto("/qapps/village/Town?room=barn")
            inRoom(page, "barn")
            const again = page.evaluate(() => moqui.three.village.state.station)
            page.waitFor(() => /Look at/.test(document.querySelector(".m-three-act").innerText))
            page.keyboard.press("Enter")
            cardOf(page, "receiving")
            tabTo(page, () => document.activeElement.matches(".m-three-reading"))
            page.keyboard.press("Enter")
            const byKeys = [appOpen(page, "Warehouse"), rowsOf(page)]
            // out of the page, to the link they left by
            page.waitFor(() => document.activeElement !== document.body)
            tabTo(page, () => document.activeElement.matches(".m-three-return"), null, 250)
            page.keyboard.press("Enter")
            inRoom(page, "barn")
            cardOf(page, "receiving")
            const returned = focused(page)
            page.keyboard.press("Escape")
            page.waitFor(() => !document.querySelector(".m-three-station"))
            return {unchosen, door, room, card, list, back, again, byKeys, returned, picked, closed: focused(page)}
        },
        then({unchosen, door, room, card, list, back, again, byKeys, returned, picked, closed}) {
            assert.deepEqual(unchosen, ["Choose a facility", "/qapps/Warehouse/Home"])
            ;[door, room, card].every(isRead)
            assert.deepEqual(door.acts, ["Open Warehouse", "Go in"])
            const [line] = card.card.lines,
                [, count] = line.match(/^(\d+) receipts? (?:is|are) expected/)
            card.said.startsWith("Receiving stand. " + line)
            room.places.some(name => name.startsWith("Receiving stand, " + count))
            list[1] == count
            list[0].includes("facilityId=ZIRET_WH")
            assert.deepEqual(back, ["receiving", list[0]])
            assert.deepEqual(picked.slice(0, 4), [line, list[0], "receiving", "Receiving"])
            picked[4].startsWith("/qapps/Warehouse/Receiving")
            again == "receiving"
            assert.deepEqual(byKeys, list)
            returned == list[0]
            closed == "receiving"
        }
    }
)

feature(
    "a contributor on a phone reads at the public smithy where to look, goes through to the staff's room, and has their reviews there",
    {
        when() {
            const page = open(CONTRIBUTOR, "Town?room=proofyard", {width: 375, height: 740})
            inRoom(page, "proofyard")
            watchTabs(page)
            const stops = [heard(page)]
            shot(page, "phone-smithy")
            const seen = {}
            for (const station of ["issues", "proof", "checks", "smithy"]) {
                page.evaluate(id => moqui.three.village.goTo(id), station)
                isBy(page, station)
                page.waitFor(() => /Look at/.test(document.querySelector(".m-three-act")?.innerText || ""))
                page.locator(".m-three-act button").click()
                cardOf(page, station)
                page.settle()
                const card = heard(page)
                stops.push(card)
                seen[station] = card.card.links
                for (let at = 0, links = page.locator(".m-three-station a[target=_blank]"); at < links.count(); at++)
                    links.nth(at).click()
                if (station === "checks") shot(page, "phone-checks")
                // the sheet leaves the person in view
                const above = page.evaluate(() => {
                    const {world, walker} = moqui.three.village,
                        spot = world.camera.position.clone().set(walker.at[0], 0, walker.at[1]).project(world.camera),
                        sheet = document.querySelector(".m-three-station").getBoundingClientRect()
                    return Math.round(sheet.top - ((1 - spot.y) / 2) * innerHeight)
                })
                seen.above = Math.min(seen.above ?? 999, above)
                page.getByRole("button", {name: "Close"}).click()
            }
            seen.tabs = tabs(page)
            const small = page.evaluate(() =>
                [...document.querySelectorAll(".m-three-hud :is(button, a)")]
                    .filter(
                        node =>
                            node.getClientRects().length &&
                            getComputedStyle(node.closest(".m-three-name") || node).visibility !== "hidden" &&
                            !node.closest("[data-form=dot], [data-form=none]")
                    ) // prettier-ignore
                    .map(node => [node.getAttribute("aria-label") || node.innerText, node.getBoundingClientRect()])
                    .filter(([, {width, height}]) => Math.min(width, height) < 43.5)
                    .map(([name, {width, height}]) => `${name} ${Math.round(width)}x${Math.round(height)}`)
            )
            const wide = page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
            // through to the staff's side, and to the reviews that wait
            page.evaluate(() => {
                const {village} = moqui.three
                village.goTo("door-" + village.inside.room.portals.find(({to}) => to === "back").id)
            })
            page.waitFor(() => /Go to/.test(document.querySelector(".m-three-act")?.innerText || ""))
            page.locator(".m-three-act button").click()
            page.waitFor(() => moqui.three.village.state.zone === "back")
            shot(page, "phone-back")
            const reviews = page.evaluate(() => moqui.three.village.inside.view.stations.find(({readings}) => readings.includes("reviewsWaiting")).id) // prettier-ignore
            page.evaluate(id => moqui.three.village.goTo(id), reviews)
            isBy(page, reviews)
            page.locator(".m-three-act button").click()
            cardOf(page, reviews)
            stops.push(heard(page))
            shot(page, "phone-reviews")
            page.getByRole("link", {name: /^\d+ reviews? wait/}).click()
            const list = appOpen(page, "Projects")
            page.getByRole("button", {name: /Back to the room/}).click()
            inRoom(page, "proofyard")
            cardOf(page, reviews)
            return {stops, seen, small, wide, list, back: focused(page)}
        },
        then({stops, seen, small, wide, list, back}) {
            stops.every(isRead)
            stops[0].here == "Public smithy"
            ;["issues", "proof", "checks", "smithy"].every(id => seen[id].length > 0)
            assert.deepEqual([...new Set(seen.tabs)].sort(), ["/code noopener", "/code/-/search?kind=issue noopener", "/code/-/search?kind=mergeRequest noopener"]) // prettier-ignore
            seen.above > 20
            assert.deepEqual(small, [])
            wide <= 0
            const {lines} = stops[stops.length - 1].card
            lines.some(line => /^\d+ reviews? waits? for you/.test(line))
            list.startsWith("/qapps/Projects")
            back == list
        }
    }
)

feature(
    "by the keyboard alone: from the list of all places to a room as text, which says what the stations say, and into the room",
    {
        when() {
            const page = open(CONTRIBUTOR, "Directory")
            page.waitFor(() => document.querySelector("#m-canvas a[href*='/village/Room?house=proofyard']"))
            tabTo(page, () => /village\/Room\?house=proofyard/.test(document.activeElement.href || ""), null, 300)
            page.keyboard.press("Enter")
            page.waitFor(
                () => location.pathname.endsWith("/village/Room") && /Walk in/.test(document.querySelector("main").innerText)
            )
            shot(page, "keys-text")
            const text = page.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " ")),
                links = page.evaluate(() =>
                    [...document.querySelectorAll("main a")].map(link => [link.target, link.getAttribute("href")])
                )
            toLink(page, "Walk in")
            page.keyboard.press("Enter")
            inRoom(page, "proofyard")
            const {lines, room} = page.evaluate(() => {
                const {readings, view} = moqui.three.village.inside
                return {lines: Object.values(readings).map(({text}) => text), room: view.stations.map(({title}) => title)}
            })
            watchTabs(page)
            toPlace(page, "issues")
            page.keyboard.press("Enter")
            cardOf(page, "issues")
            toLink(page, "Search issues")
            page.keyboard.press("Enter")
            const tab = tabs(page)
            page.keyboard.press("Escape")
            page.waitFor(() => !document.querySelector(".m-three-station"))
            const closed = focused(page)
            // through the door to the staff's side, to the code rack, and to the reviews that wait there and back
            const {door, rack} = page.evaluate(() => {
                const {room: yard, view} = moqui.three.village.inside
                return {
                    door: "door-" + yard.portals.find(({to}) => to === "back").id,
                    rack: view.stations.find(({readings}) => readings.includes("reviewsWaiting")).id
                }
            })
            toPlace(page, door)
            page.keyboard.press("Enter")
            page.waitFor(() => moqui.three.village.state.zone === "back" && !moqui.three.village.state.moving)
            page.waitFor(() => document.activeElement.closest("[data-place]"))
            const staff = [heard(page), focused(page)]
            shot(page, "keys-staff")
            toPlace(page, rack)
            page.keyboard.press("Enter")
            cardOf(page, rack)
            isBy(page, rack)
            page.waitFor(() => /waits? for you/.test(document.querySelector(".m-three-hud > [role=status]").innerText))
            const card = heard(page)
            shot(page, "keys-rack")
            const steps = toLink(page, "reviews? waits? for you")
            page.keyboard.press("Enter")
            // a list of one page says how many it has in its tab
            const list = [
                appOpen(page, "Projects"),
                page.waitFor(
                    () => (document.querySelector("#m-canvas").innerText.match(/Waiting for my review · (\d+)/) || [])[1]
                )
            ]
            page.waitFor(() => document.activeElement !== document.body)
            tabTo(page, () => document.activeElement.matches(".m-three-return"), null, 250)
            page.keyboard.press("Enter")
            inRoom(page, "proofyard")
            cardOf(page, rack)
            const returned = [focused(page)]
            page.keyboard.press("Escape")
            page.waitFor(() => !document.querySelector(".m-three-station"))
            returned.push(focused(page), rack)
            // the small map inside: the arrows pick a station
            tabTo(page, () => document.activeElement.matches(".m-three-chart"))
            page.keyboard.press("End")
            const picked = page.evaluate(() => document.activeElement.getAttribute("aria-activedescendant"))
            // from the map, by the door on the name of another house
            page.keyboard.press("m")
            page.waitFor(() => location.pathname.endsWith("/village/Map") && document.querySelector(".m-town-names.is-placed"))
            page.locator("[data-name=barn] .m-town-in").click()
            inRoom(page, "barn")
            return {text, links, lines, room, tab, closed, staff, card, steps, list, returned, picked}
        },
        then({text, links, lines, room, tab, closed, staff, card, steps, list, returned, picked}) {
            assert.deepEqual(
                lines.filter(line => !text.includes(line)),
                []
            )
            assert.deepEqual(
                room.filter(title => !text.includes(title)),
                []
            )
            links.some(([target, href]) => target === "_blank" && href.endsWith("/code/-/search?kind=issue"))
            assert.deepEqual(tab, ["/code/-/search?kind=issue noopener"])
            closed == "issues"
            // on the other side of the door they are at its name there, and hear where they are
            const [there, at] = staff
            ;[there, card].every(isRead)
            there.here != "Public smithy"
            at.startsWith("door-")
            const said = card.card.lines.find(line => /^\d+ reviews? waits? for you/.test(line))
            card.said.includes(said)
            steps > 0
            said.startsWith(list[1] + " ")
            list[0].startsWith("/qapps/Projects/Code/MergeRequests")
            assert.deepEqual(returned, [list[0], returned[2], returned[2]])
            !!picked
        }
    }
)

feature(
    "in the bargain hall the lead bench leads to its list and to a new lead, and in the winding house a name has a number only where a list has as many",
    {
        when() {
            const page = open("john.doe", "Town?room=bargain")
            inRoom(page, "bargain")
            const hall = heard(page)
            shot(page, "bargain")
            /** The card of a station, with the way back to it from each of these links. */
            const at = station => {
                page.locator(`[data-place=${station}] .m-three-label`).click()
                cardOf(page, station)
                isBy(page, station)
                return heard(page).card
            }
            const back = (room, station) => {
                page.getByRole("button", {name: /Back to the room/}).click()
                inRoom(page, room)
                cardOf(page, station)
            }
            const leads = at("leads"),
                scope = page.evaluate(() => document.querySelector(".m-three-station .m-three-scope").innerText)
            shot(page, "bargain-leads")
            page.locator(".m-three-reading").click()
            const list = [appOpen(page, "Sales"), rowsOf(page)]
            back("bargain", "leads")
            const forms = page.evaluate(() => [...document.querySelectorAll(".m-three-station a[href*=QuickCreate]")].map(link => link.innerText.trim().split("\n").pop())) // prettier-ignore
            page.locator(".m-three-station a[href*=NewLead]").click()
            const form = appOpen(page, "Sales")
            shot(page, "bargain-lead")

            page.goto("/qapps/village/Town?room=winding")
            inRoom(page, "winding")
            const works = heard(page)
            shot(page, "winding")
            return {hall, scope, leads, list, forms, form, works, governor: at("governor")}
        },
        then({hall, scope, leads, list, forms, form, works, governor}) {
            ;[hall, works].every(isRead)
            scope == "Every organization"
            const [, count] = leads.lines[0].match(/^(\d+) leads? waits? to be worked/)
            assert.deepEqual(list[1], count)
            assert.deepEqual(forms, ["Lead", "Account", "Contact of an account"])
            form.includes("/Sales/QuickCreate/NewLead")
            // what leads to the System home has no number on its name, as the page has more than that
            const isPlain = title => works.places.some(name => new RegExp(`^${title}, \\d+ metres`).test(name))
            ;["Inspection plate", "Key cabinet", "Governor"].every(isPlain)
            hall.places.some(name => name.startsWith("Lead bench, " + count) && !/^Lead bench, \d+ metres/.test(name))
            governor.lines.length === 1
        }
    }
)
