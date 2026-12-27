// The apps in the frame over the town with a call open (plan/impl-initial.md, S4): someone in the town answers a colleague's call there,
// and goes on with it in Accounting, Chat, Mail, Files and Maps, in a room and back in the street, at 1280 by 800 and 1440 by 900. The page
// ends where the call begins, with nothing of it under the call and no scroll sideways; the way back is on top at its place whatever the
// shell opens beside the call, and it and Esc lead back; the room and the person in the street are in the part of the window that is left; and
// it is one call to the end, still bringing its picture. The call itself is basic-comms' (CallFlow), and the frame without one TownWalks'. With
// --param shots=true it saves a picture of each stop. Needs a binary with the rtc feature; Chromium gives the camera and the microphone.
const HOST = "john.doe",
    GUEST = "joe.developer",
    HOST_NAME = "John Doe",
    SIZES = [[1280, 800], [1440, 900]], // prettier-ignore
    APPS = {accounting: "Accounting", chat: "Comms/Chat", mail: "Comms/Inbox", files: "Commons/Files", maps: "maps"}
spec({requires: ["rtc"], timeout: 300})

function open(user) {
    const [[width, height]] = SIZES,
        page = browser.newPage({user, viewport: {width, height}, timeout: 25})
    page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
    return page
}
const press = (page, key) => page.keyboard.press(key)
/** The town is on the page by itself, drawn, and at rest. */
const inTown = page =>
    page.waitFor(() => {
        const {village} = moqui.three || {}
        return location.pathname.endsWith("/village/Town") && !location.search && village && !village.inside && !village.state.moving && document.querySelector(".m-three-name[data-form=full]") // prettier-ignore
    })
const inRoom = page =>
    page.waitFor(() => {
        const {inside, entering} = moqui.three.village
        return inside?.data.isRead && !entering && document.querySelector(".m-three-name[data-form=full]")
    })
/** The call as this page has it: which, how many are in it, and the pictures decoded so far. */
const callOn = page =>
    page.evaluate(async () => {
        const {state, pc} = moqui.call
        let frames = 0
        for (const one of (await pc.getStats()).values())
            if (one.type === "inbound-rtp" && one.kind === "video") frames += one.framesDecoded || 0
        return {id: state.current, phase: state.phase, others: Object.keys(state.remotes).length, frames}
    })
/** Until the page has decoded more pictures than `frames`. */
const sees = (page, frames) =>
    page.waitFor(
        async frames => {
            let now = 0
            for (const one of (await moqui.call.pc?.getStats())?.values() || [])
                if (one.type === "inbound-rtp" && one.kind === "video") now += one.framesDecoded || 0
            return now > frames
        },
        {arg: frames, timeout: 30}
    )
const go = (page, path) => {
    page.evaluate(path => {
        moqui.webrootVue.setUrl("/qapps/" + path)
    }, path)
    page.waitFor(path => (location.pathname + location.search).startsWith("/qapps/" + path), {arg: path})
    page.settle({timeout: 25})
}
const wayBack = page => page.locator(".m-three-return").click()
/** What is to be true of the page beside the call, as a list of what is not: nothing, where it is right. `isDocked`, whether the call stands in
 *  its panel; `isUnder`, whether something else of the shell lies over a part of the page, as Assist may. An app is in its frame, and the
 *  town fills its page. */
const faults = (page, {isDocked = true, isUnder = false} = {}) =>
    page.evaluate(
        ([isDocked, isUnder]) => {
            const found = [],
                expect = (isSo, text) => isSo || found.push(text),
                root = document.documentElement,
                boxOf = node => node?.getClientRects().length ? node.getBoundingClientRect() : null, // prettier-ignore
                over = (x, y) => document.elementFromPoint(x, y),
                nameOf = node =>
                    (node.getAttribute("aria-label") || node.innerText || node.name || node.tagName).trim().slice(0, 40),
                frame = document.querySelector("#m-canvas .m-layout-page"),
                [page, call] = [frame, document.querySelector(".m-call-panel")].map(boxOf),
                isTown = moqui.three.isTown(location.pathname)
            expect(root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight, "the window scrolls")
            expect(!!call === isDocked, isDocked ? "the call is not in its panel" : "the call is still in its panel")
            if (call) {
                expect(Math.abs(page.right - call.left) <= 1, `the page ends at ${page.right}, the call begins at ${call.left}`)
                expect(call.right <= innerWidth, "the call is past the window")
            }
            expect(
                frame.scrollWidth <= frame.clientWidth,
                `the page scrolls sideways by ${frame.scrollWidth - frame.clientWidth}`
            )
            // each control of the page that is in sight is the page's to click; in the town, where names stand behind one another, those of its panels
            const controls = `${isTown ? "[data-three-controls] " : ""}:is(a, button, input, select, textarea, [role=button], [role=tab])`
            for (const node of frame.querySelectorAll(controls)) {
                const box = boxOf(node)
                if (!box || box.width < 2 || box.height < 2) continue
                const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2]
                if (isUnder || y < page.top || y > Math.min(page.bottom, innerHeight)) continue
                const at = over(x, y)
                expect(x >= page.left && x <= page.right && (!at || frame.contains(at)), `out of reach: ${nameOf(node)}`)
            }
            const back = document.querySelector(".m-three-return"),
                place = boxOf(back)
            if (isTown) expect(!place, "the way back is there in the town")
            else {
                expect(document.body.classList.contains("m-page-framed"), "the page is not framed")
                expect(place?.left >= 0 && place.right <= page.left, "the way back is not beside the page")
                expect(
                    place && back.contains(over((place.left + place.right) / 2, (place.top + place.bottom) / 2)),
                    "the way back is covered"
                )
            }
            return found
        },
        [isDocked, isUnder]
    )
/** How far the person stands from the middle of the page, less what the tray or Assist lies over, in pixels, once the picture is at rest. */
function offCenter(page) {
    const at = () =>
        page.evaluate(() => {
            const {world, state} = moqui.three.village,
                [{left, right: edge}, ...over] = ["#m-canvas .m-layout-page", "#m-tray", "#m-assist-drawer"].map(selector => document.querySelector(selector)?.getBoundingClientRect() || {}), // prettier-ignore
                right = Math.min(edge, ...over.filter(({width}) => width).map(({left}) => left)),
                seen = world.camera.position.clone().set(state.at[0], 1, state.at[1]).project(world.camera)
            return Math.round(((seen.x + 1) / 2) * innerWidth - (left + right) / 2)
        })
    let [was, now] = [null, at()]
    for (let tries = 0; tries < 40 && was !== now; tries++) {
        page.evaluate(() => new Promise(done => setTimeout(done, 250)))
        ;[was, now] = [now, at()]
    }
    return Math.abs(now)
}
/** The stations of the room that have neither their name nor, where names are close, its dot in sight on the page. */
const unnamed = page =>
    page.evaluate(() => {
        const {left, right} = document.querySelector("#m-canvas .m-layout-page").getBoundingClientRect(),
            {stations, bays} = moqui.three.village.inside.view,
            named = [...document.querySelectorAll(".m-three-names .m-three-label")]
                .map(node => [node.innerText, node.getBoundingClientRect()])
                .filter(([, box]) => box.width && box.left >= left && box.right <= right)
                .map(([text]) => text)
        // one in a bay is named by its door until someone goes in
        return stations
            .filter(({zone, title}) => !(zone in bays) && !named.some(text => text.includes(title)))
            .map(({title}) => title)
    })

feature("an app over the town, a room and the street have the room beside a call, and the call goes on through all of them", {
    when() {
        const page = open(HOST),
            guest = open(GUEST),
            wrong = {},
            off = {},
            rooms = {}
        guest.goto("/qapps/Comms/Home")
        page.goto("/qapps/village/Town")
        inTown(page)
        guest.evaluate(async name => {
            const {call} = moqui,
                found = await moqui.request(call.appRoot() + "/Calls/searchUsers", {params: {term: name}})
            await call.startCall({calleeUserIdList: found.json.find(({label}) => label.includes(name)).value, video: true})
        }, HOST_NAME)
        page.waitFor(() => moqui.call.state.ringing.length > 0)
        if (params.shots) page.screenshot("ringing")
        page.getByRole("button", {name: "Answer", exact: true}).click()
        sees(page, 0)
        const first = callOn(page)

        for (const [width, height] of SIZES) {
            const stop = (name, options) => {
                if (params.shots) page.screenshot(`${name}-${width}`)
                const found = faults(page, options)
                if (found.length) wrong[`${name}-${width}`] = found
            }
            const tray = isOn => page.evaluate(isOn => (isOn ? moqui.webrootVue.openTray(moqui.webrootVue.trayTabs[0].key) : moqui.webrootVue.closeTray(), null), isOn), // prettier-ignore
                assist = isOn => page.evaluate(isOn => (moqui.assist[isOn ? "openDrawer" : "closeDrawer"](), null), isOn)
            page.setViewport(width, height)
            off[`town-${width}`] = offCenter(page)
            stop("town")
            // each app from the one before, and Esc back to the street
            for (const [name, path] of Object.entries(APPS)) {
                go(page, path)
                stop(name)
            }
            press(page, "Escape")
            inTown(page)
            // a room, an app opened from it, and what the shell opens beside the call or over it: the way back is there each time
            go(page, "village/Town?room=counting")
            inRoom(page)
            rooms[width] = unnamed(page)
            stop("room")
            go(page, APPS.accounting)
            assist(true)
            stop("assist", {isUnder: true})
            tray(true)
            stop("tray", {isUnder: true})
            tray(false)
            wayBack(page)
            inRoom(page)
            press(page, "g")
            inTown(page)
            off[`assist-${width}`] = offCenter(page)
            assist(false)
            tray(true)
            off[`tray-${width}`] = offCenter(page)
            tray(false)
            // the call in a window over an app, and on its own page in the frame
            go(page, APPS.accounting)
            page.evaluate(() => moqui.call.closePanel())
            page.waitFor(() => moqui.floats.state.floats.some(({kind}) => kind === "call"))
            stop("window", {isDocked: false, isUnder: true})
            page.evaluate(() => moqui.call.open(moqui.call.state.current))
            page.waitFor(() => location.pathname.endsWith("/Calls/Call") && document.querySelector("#m-canvas video"))
            page.settle({timeout: 25})
            stop("call", {isDocked: false})
            wayBack(page)
            inTown(page)
            page.evaluate(() => moqui.call.show(moqui.call.state.current))
            page.waitFor(() => document.querySelector(".m-call-panel"))
        }
        const [last, theirs] = [callOn(page), callOn(guest)]
        page.evaluate(() => moqui.call.endForAll())
        guest.waitFor(() => !moqui.call.state.current)
        return {wrong, off, rooms, first, last, theirs}
    },
    then({wrong, off, rooms, first, last, theirs}) {
        assert.deepEqual(wrong, {})
        // every station of the room has its name or dot in the part of the window the call leaves, and the person in the street is in the middle of it
        assert.deepEqual(rooms, {1280: [], 1440: []})
        assert.deepEqual(Object.entries(off).filter(([, pixels]) => pixels > 2), []) // prettier-ignore
        // the call that was answered, which brought its picture to both all the time
        const isOn = ({id, phase, others}) => id === first.id && phase === "connected" && others === 1
        isOn(last)
        isOn(theirs)
        last.frames > first.frames + 100
        theirs.frames > 100
    }
})
