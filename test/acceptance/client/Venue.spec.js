// A meeting in 3D with several browsers in one call of the server's own media, whose cameras are Chromium's made-up ones: two walk in at once and are in one
// call, of which nobody is rung; one of them may not enter the village, and does not; whoever is on the ordinary page of the call and whoever walked in see
// each other's camera; a shared screen and a board are on the wall as they are, and open flat from it with all that the call can do with them; the board
// on its own wall is live for who stands before it; somebody with two tabs is there twice, each with a figure, a microphone, a camera and a hand, silent to
// the other, or moves the meeting from one to the other; out of the door is out of the meeting; another page over the room has the way back and says that the
// meeting is recorded, the town's says why it is closed; and who loads the page again is told that they are still inside. What a page makes of a made-up call is Meeting's and
// MeetingStage's (test/client), how the rooms look VenuePictures'. By hand, with pictures of each step by day and dark, also on a phone:
//   target/debug/moqui test-client mr-three --acceptance --serve --spec Venue --param shots=true --out target/venue
const PROBLEMS = /userPhoto\?userId=|GPU stall|GL Driver/
let host, walker, guest, meeting
const open = (user, viewport) => {
    const page = browser.newPage({user, viewport, timeout: 30})
    page.allowProblems(PROBLEMS)
    page.goto("/qapps/Comms/Home")
    return page
}
spec({
    requires: ["rtc"],
    stepwise: true,
    timeout: 120,
    setupSpec() {
        host = open("john.doe", {width: 1440, height: 900})
        walker = open("new.walker", {width: 1440, height: 900})
        // of the staff, and nobody has let them into the village
        guest = open("finance.approve", {width: 375, height: 812})
        // the village, which she asks for and is refused
        guest.allowProblems(/403 Forbidden \S+\/apps\/village\/Town\/meetings/)
    }
})

const wait = (page, ms) => page.evaluate(ms => new Promise(done => setTimeout(done, ms)), ms)
const post = (page, url, params) => page.evaluate(([url, params]) => moqui.request(url, {method: "POST", params}).then(({json}) => json), [url, params]) // prettier-ignore
function rowsOf(sqlText) {
    const {errors, results = []} = post(host, "/apps/tools/Sql/run", {sqlText, limit: 5000}),
        [{records, error} = {}] = results
    if (errors || error) throw new Error(errors || error)
    return records
}
const me = page => page.evaluate(() => moqui.call.me)
/** The page of the meeting, and the view before it. */
function stand(page) {
    page.evaluate(url => void moqui.webrootVue.setUrl(url), "/qapps/venue?chatRoomId=" + meeting.chatRoomId)
    page.waitFor(() => !!document.querySelector("[data-join]"))
}
/** In it, with its room, seen by the others there. */
function arrive(page) {
    page.waitFor(() => moqui.threeVenue.isOn && !!moqui.threeVenue.room, {timeout: 40})
    page.evaluate(() => {
        const {room} = moqui.threeVenue
        room.choices.still = true
        room.quiet()
    })
    // on a phone the text is away at first
    const isAway = page.evaluate(() => !document.querySelector(".m-meet-text")),
        text = page.locator('.m-meet-bar [aria-label="The meeting as text"]')
    if (isAway) text.click()
    page.locator("[name=MeetSeen][value=all]").click()
    if (isAway) text.click()
    page.waitFor(() => moqui.threeVenue.room.presence.shown)
}
/** Everybody there by their first name, and how the room has them: as a figure, by a plaque at a seat, or both. */
const everybody = page =>
    page.evaluate(() => {
        const {meeting, room} = moqui.threeVenue,
            seats = room.stage.seats.filter(Boolean).map(({legId}) => legId)
        return Object.fromEntries(meeting.people.map(({name, isMe, legId, figure}) => [name.split(" ")[0], [isMe && "me", figure && "figure", seats.includes(legId) && "plaque"].filter(Boolean).join("+")])) // prettier-ignore
    })
/** Clicks what the camera has at a point of the room: over one of its places by its kind, or over the figure of a leg. */
const clickPlace = (page, kind, up) =>
    page.evaluate(
        async ([kind, up]) => {
            const {world, stage, others, meeting} = moqui.threeVenue.room,
                figure = meeting.people.find(({legId}) => legId === kind)?.figure,
                {x: aside, z} = figure ? others.placeOf(figure) : {},
                at = figure ? [aside, 0, z] : stage.places[kind][0].at,
                {project} = await import(new URL(moqui.config.three.base + "js/pure/places.mjs", location.href).href),
                {x, y} = project([at[0], at[1] + up, at[2]], world.camera.matrixWorldInverse.elements, world.camera.projectionMatrix.elements, {width: innerWidth, height: innerHeight}), // prettier-ignore
                canvas = document.querySelector(".m-three-canvas"),
                how = {bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0} // prettier-ignore
            for (const type of ["pointermove", "pointerdown", "pointerup"]) canvas.dispatchEvent(new PointerEvent(type, {...how, buttons: type === "pointerdown" ? 1 : 0})) // prettier-ignore
            canvas.dispatchEvent(new MouseEvent("click", how))
            return [Math.round(x), Math.round(y)]
        },
        [kind, up]
    )
/** Another page over the room, and what of the way back and of the line that says what is kept lies clear there, at five points of each. */
const under = page => {
    page.evaluate(() => void moqui.webrootVue.setUrl("/qapps/Comms/Home"))
    page.waitFor(() => moqui.threeVenue.framed && location.pathname === "/qapps/Comms/Home")
    page.settle({timeout: 25})
    return page.evaluate(() =>
        [".m-three-return", "[data-kept-over]"].map(name => {
            const one = document.querySelector(name),
                {left, top, width, height} = one.getBoundingClientRect(),
                isClear = part => one.contains(document.elementFromPoint(left + width * part, top + height / 2))
            return left >= 0 && [0.05, 0.3, 0.5, 0.7, 0.95].every(isClear)
        })
    )
}
const over = page => {
    page.locator(".m-three-return").click()
    page.waitFor(() => !moqui.threeVenue.framed && !!document.querySelector(".m-meet-bar"))
}
/** The server's word that the meeting is recorded, or no more, made up in the page. */
const record = (page, isOn) =>
    page.evaluate(isOn => {
        const {state} = moqui.call
        if (isOn) state.recordingOf[state.current] = {recording: {state: "recording"}}
        else delete state.recordingOf[state.current]
    }, isOn)
/** What hangs on a wall by now: "picture", "board" or the words of a card. */
const onWall = (page, at) => page.evaluate(at => String(moqui.threeVenue.room.stage.walls[at].surface.drawn).split(" ")[0], at)
/** By day and in the dark theme, where pictures are asked for. */
function shoot(page, name) {
    if (!params.shots) return
    for (const isDark of [false, true]) {
        page.evaluate(isDark => void moqui.webrootVue.setPreference("QUASAR_DARK", String(isDark)), isDark)
        wait(page, 1200)
        page.screenshot(`${name}-${isDark ? "dark" : "day"}`)
    }
    page.evaluate(() => void moqui.webrootVue.setPreference("QUASAR_DARK", "false"))
}

feature(
    "two who walk in at once are in one meeting, of which nobody is rung; one may not enter the village and does not, and each is one there: a figure and no plaque",
    {
        when() {
            const {chatRoomId, errors} = post(host, "/apps/Comms/Chat/createRoom", {roomTypeEnumId: "private", encrypted: false, roomName: "Weekly review", memberUserIds: [walker, guest].map(me).join()}) // prettier-ignore
            if (!chatRoomId) throw new Error(errors)
            meeting = {chatRoomId}
            const bound = post(host, "/apps/village/SettingsRooms/storeRoom", {chatRoomId, placeId: "counting", worldId: "clockface"})?.errors || "" // prettier-ignore
            const outside = guest.evaluate(() => moqui.request("/apps/village/Town/meetings").then(({status}) => status, ({status}) => status)) // prettier-ignore
            for (const page of [walker, guest]) stand(page)
            const before = everyCall()
            shoot(guest, "join-phone")
            // both before either is answered
            for (const page of [walker, guest]) page.evaluate(() => void document.querySelector("[data-join]").click())
            for (const page of [walker, guest]) arrive(page)
            // the door behind them is not offered, or Enter would lead out again at once
            const offered = [walker, guest].map(page => page.evaluate(() => moqui.threeVenue.room.state.action?.kind || ""))
            // the plaque of who has a figure by now goes with the picture that is drawn next, and not as the figure is told of
            for (const page of [walker, guest])
                page.waitFor(() => {
                    const {meeting, room} = moqui.threeVenue,
                        seats = room.stage.seats.filter(Boolean).map(({legId}) => legId)
                    return meeting.people.filter(({legId, figure}) => figure && !seats.includes(legId)).length === 2
                })
            const at = [walker, guest].map(page => page.evaluate(() => moqui.call.state.current)),
                roster = [walker, guest].map(everybody),
                // she may not learn it from the village, and is told of nobody but by the call
                card = guest.evaluate(() => moqui.threeVenue.room.presence.people.map(({memberId}) => memberId)),
                // whoever began it and whoever joined it: each leg knows its tab
                tabs = [walker, guest].map(page => page.evaluate(() => moqui.tab.id)),
                legs = rowsOf(`SELECT tab_id FROM call_leg WHERE call_session_id = '${at[0]}'`).map(([id]) => id),
                rung = host.evaluate(() => [moqui.call.state.ringing.length, moqui.call.state.current])
            shoot(walker, "two")
            shoot(guest, "two-phone")
            // she steps aside, and a click on her leads to her line in the text
            const leg = walker.evaluate(() => {
                const {room, meeting} = moqui.threeVenue,
                    {legId, figure} = meeting.people.find(({isMe}) => !isMe)
                room.stood = room.others.placeOf(figure).x
                return legId
            })
            guest.evaluate(() => {
                const {room} = moqui.threeVenue,
                    [x, z] = room.walker.at
                room.goTo([x + 2, z])
            })
            walker.waitFor(leg => {
                const {room, meeting} = moqui.threeVenue,
                    {x, gait} = room.others.placeOf(meeting.people.find(({legId}) => legId === leg).figure)
                return Math.abs(x - room.stood) > 1 && !gait
            }, {arg: leg}) // prettier-ignore
            clickPlace(walker, leg, 1)
            const chosen = walker.waitFor(leg => document.activeElement?.dataset.leg === leg, {arg: leg})
            return {
                bound,
                outside,
                before,
                at,
                tabs,
                legs,
                after: everyCall(),
                roster,
                card,
                walks: me(walker),
                rung,
                chosen,
                offered
            }
        },
        then({bound, outside, before, at, tabs, legs, after, roster, card, walks, rung, chosen, offered}) {
            chosen
            assert.deepEqual(offered, ["", ""])
            bound == ""
            outside == 403
            assert.deepEqual(before, [])
            at[0] != null
            at[0] == at[1]
            assert.deepEqual(legs.sort(), tabs.sort())
            // one call, with a leg of each of the two that nobody was offered, and nobody missed it
            assert.deepEqual(after, [[at[0], 2, 0, 0]])
            assert.deepEqual(roster, [
                {Wanda: "me+figure", Finance: "figure"},
                {Wanda: "figure", Finance: "me+figure"}
            ])
            assert.deepEqual(card, [walks])
            assert.deepEqual(rung, [0, null])
        }
    }
)
/** The calls the chat room has had: each with its legs, those that rang and were not answered, and those who missed it. */
function everyCall() {
    const {chatRoomId} = meeting,
        of = "FROM call_participant p WHERE p.call_session_id = s.call_session_id"
    return rowsOf(`SELECT s.call_session_id,
            (SELECT count(*) FROM call_leg l WHERE l.call_session_id = s.call_session_id),
            (SELECT count(*) FROM call_leg l WHERE l.call_session_id = s.call_session_id AND l.answered_date IS NULL),
            (SELECT count(*) FROM call_user_log u WHERE u.call_session_id = s.call_session_id AND u.outcome_enum_id = 'CuoMissed')
        FROM call_session s WHERE s.chat_room_id = '${chatRoomId}' AND EXISTS (SELECT 1 ${of})`).map(([id, ...counts]) => [id, ...counts.map(Number)]) // prettier-ignore
}

feature("who is on the ordinary page of the call and who walked in see each other's camera, over a figure and on a plaque", {
    when() {
        const {chatRoomId} = meeting
        host.evaluate(async chatRoomId => {
            const {json} = await moqui.request("/apps/Comms/Calls/roomCalls", {params: {chatRoomIdList: chatRoomId}}),
                [{callSessionId}] = json.roomCallList
            await moqui.call.joinCall(callSessionId, {video: true})
        }, chatRoomId)
        host.waitFor(() => moqui.call.state.phase === "connected" && moqui.call.state.localStream)
        const inGuests = () => moqui.threeVenue.meeting.people.length === 3
        for (const page of [walker, guest]) page.waitFor(inGuests)
        // only now the browser asks for hers
        walker.locator('.m-meet-bar [aria-label="Camera"]').click()
        walker.waitFor(() => moqui.threeVenue.meeting.people.find(({isMe}) => isMe).camera)
        // on the page of the call: her frames
        const seen = host.waitFor(() =>
            [...document.querySelectorAll("video")].some(({srcObject, videoWidth}) => videoWidth && srcObject && srcObject !== moqui.call.state.localStream)
        ) // prettier-ignore
        /** Whose cameras are drawn in the room, by the first name. */
        const drawn = page =>
            page.waitFor(() => {
                const {stage, meeting} = moqui.threeVenue.room,
                    faces = stage.faces.filter(({seen, cell}) => seen && stage.plaques.films[cell]).map(({person, isOver}) => person.name.split(" ")[0] + (isOver ? " over the figure" : "")) // prettier-ignore
                return faces.length === meeting.people.filter(({camera, isMe}) => camera && !isMe).length && faces.length && faces.sort().join() // prettier-ignore
            })
        const cameras = [drawn(walker), drawn(guest)]
        shoot(walker, "cameras")
        shoot(guest, "cameras-phone")
        // the call's own window, with what the venue has requests for and nothing else
        const offered = () =>
            walker.evaluate(() => [...document.querySelectorAll(".m-float button, .m-float .q-btn")].filter(one => one.offsetParent).map(one => one.getAttribute("aria-label") || one.textContent.trim())) // prettier-ignore
        walker.locator('.m-meet-bar [aria-label="Call window"]').click()
        walker.waitFor(() => [...document.querySelectorAll(".m-float .q-btn")].some(one => one.offsetParent))
        shoot(walker, "window")
        const window = offered()
        // the window is called by the room's name and has the call's buttons in it, whatever else is said there
        record(walker, true)
        wait(walker, 300)
        shoot(walker, "window-recorded")
        const fits = walker.evaluate(() => {
            const float = document.querySelector(".m-float:not(.m-float--hidden)"),
                {left, right, bottom} = float.getBoundingClientRect(),
                title = float.querySelector(".m-float-title").textContent.trim()
            const isOut = [...float.querySelectorAll(".m-call-controls button")].filter(one => {
                const rect = one.getBoundingClientRect()
                return rect.left < left || rect.right > right || rect.bottom > bottom || !one.contains(document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2)) // prettier-ignore
            })
            return [
                title,
                float.querySelectorAll(".m-call-controls button").length > 3,
                isOut.map(({ariaLabel}) => ariaLabel).join()
            ]
        })
        record(walker, false)
        walker.locator('[data-float-action="close"]').click()
        // to the same meeting in 3D from the window of who is on the ordinary page, and not from that of who is there
        const leads = page => {
            page.evaluate(() => void [...document.querySelectorAll('.m-call-controls [aria-label="More"]')].at(-1).click())
            page.waitFor(() => !!document.querySelector(".q-menu .q-item"))
            wait(page, 900)
            const found = page.evaluate(() => document.querySelectorAll('.q-menu [data-ext-action="three.joinMeeting"]').length)
            shoot(page, "window-more")
            page.keyboard.press("Escape")
            return found
        }
        const led = leads(host)
        return {seen, cameras, window, fits, led, roster: everybody(guest), names: guest.evaluate(() => [...document.querySelectorAll(".m-meet-over > :not(.is-out)")].map(({textContent}) => textContent).sort())} // prettier-ignore
    },
    then({seen, cameras, window, fits, led, roster, names}) {
        seen
        assert.deepEqual(fits, ["Weekly review", true, ""])
        led == 1
        assert.deepEqual(
            window.filter(name => /add people|keypad|transfer|hold|assist|merge/i.test(name)),
            []
        )
        window.length > 3
        assert.deepEqual(cameras, ["John", "John,Wanda over the figure"])
        assert.deepEqual(roster, {Wanda: "figure", Finance: "me+figure", John: "plaque"})
        names.length > 0
    }
})

feature(
    "who is in it by one tab comes in with another too and is there twice: two figures, each with its camera, microphone and hand, told apart by the letters each tab has everywhere, silent to each other until asked; one leaves alone, and the meeting moves from one to the other",
    {
        when() {
            const second = open("new.walker", {width: 1440, height: 900}),
                buttons = page => page.evaluate(() => [...document.querySelectorAll(".m-meet-acts button")].map(({textContent}) => textContent.trim())), // prettier-ignore
                bars = page => page.evaluate(() => document.querySelectorAll(".m-call-elsewhere").length),
                /** Those of her two that a page has: by the letters of the tab, what is so of each. */
                hers = page =>
                    page.evaluate(() => {
                        const {meeting, room} = moqui.threeVenue
                        return Object.fromEntries(meeting.people.filter(({called}) => /^Wanda/.test(called)).map(({tab, name, figure, isMuted, hand, camera, isMe, isHeard, legId}) => [tab, {name, figure: isMe ? "me" : room.presence.people.find(({id}) => id === figure)?.tab, isMuted, hand: !!hand, camera: !!camera, heard: isHeard, volume: isMe ? 1 : moqui.call.volumeOf(legId)}])) // prettier-ignore
                    })
            // on another page the call is told of by the room's name, over the head of it until it was read
            const told = second.waitFor(() => document.querySelector(".m-call-elsewhere")?.textContent.includes("You are in a call: Weekly review")) // prettier-ignore
            if (params.shots) {
                shoot(second, "bar")
                wait(second, 9000)
                shoot(second, "bar-folded")
            }
            stand(second)
            const view = {buttons: buttons(second), bars: bars(second), note: second.evaluate(() => document.querySelector(".m-meet-note").textContent.split(".")[0])} // prettier-ignore
            shoot(second, "tab-view")
            second.setViewport(375, 812)
            shoot(second, "tab-view-phone")
            second.setViewport(1440, 900)
            second.locator("[data-join]").click()
            arrive(second)
            for (const page of [walker, second, guest]) page.waitFor(() => moqui.threeVenue.meeting.people.length === 4)
            const [first, next] = [walker, second].map(page => page.evaluate(() => moqui.tab.label))
            guest.waitFor(() => moqui.threeVenue.meeting.people.filter(({figure, tab}) => figure && tab).length === 2)
            // beside where she came in, or the two are one behind the other
            second.evaluate(() => {
                const {room} = moqui.threeVenue,
                    [x, z] = room.walker.at
                room.goTo([x - 2, z])
            })
            const came = second.evaluate(() => [moqui.call.state.listenOnly, !!moqui.call.state.localStream])
            // what she does in one of them is of that one
            for (const name of ["Raise your hand", "Camera", "Microphone"]) second.locator(`.m-meet-bar [aria-label="${name}"]`).click() // prettier-ignore
            guest.waitFor(tab => {
                const one = moqui.threeVenue.meeting.people.find(one => one.tab === tab)
                return one.hand && one.camera && !one.isMuted
            }, {arg: next}) // prettier-ignore
            walker.waitFor(() => moqui.threeVenue.meeting.people.find(({isOwn}) => isOwn)?.camera)
            const seen = {guest: hers(guest), walker: hers(walker)},
                called = guest.evaluate(() => moqui.threeVenue.meeting.people.find(({called}) => /^Wanda/.test(called)).called),
                count = guest.evaluate(() => [moqui.threeVenue.meeting.count, moqui.threeVenue.room.stage.seats.filter(Boolean).length]) // prettier-ignore
            wait(walker, 1500)
            shoot(walker, "tabs")
            shoot(second, "tabs-second")
            const text = guest.locator('.m-meet-bar [aria-label="The meeting as text"]')
            shoot(guest, "tabs-phone")
            text.click()
            guest.evaluate(() => void document.querySelector("[data-roster]").scrollIntoView())
            shoot(guest, "tabs-phone-text")
            text.click()
            const hear = walker.locator("[data-hear]"),
                heard = []
            for (let press = 0; press < 2; press++) {
                hear.click()
                heard.push(walker.evaluate(() => [moqui.threeVenue.meeting.people.find(({isOwn}) => isOwn).isHeard, document.querySelector("[data-hear]").ariaPressed])) // prettier-ignore
            }
            // ---- one leaves, and the other is there by the plain name ----
            second.locator("[data-leave]").click()
            second.waitFor(() => !moqui.threeVenue.isOn)
            for (const page of [walker, guest]) page.waitFor(() => moqui.threeVenue.meeting.people.length === 3)
            guest.waitFor(() => moqui.threeVenue.meeting.people.find(({called}) => /^Wanda/.test(called)).tab === "")
            const plain = everybody(guest)
            // ---- the meeting moves to the other tab, and back ----
            const move = page => {
                page.waitFor(() => !!document.querySelector("[data-move]"))
                page.locator("[data-move]").click()
                arrive(page)
            }
            stand(second)
            move(second)
            // that it moved is told in a message of its own, which may come after the end of the media
            const moved = walker.waitFor(() => !moqui.threeVenue.isOn && /^You moved/.test(document.querySelector(".m-meet-join [role=alert]")?.textContent) && document.querySelector(".m-meet-join [role=alert]").textContent) // prettier-ignore
            const above = bars(walker)
            shoot(walker, "moved")
            const alone = guest.waitFor(() => moqui.threeVenue.meeting.people.length === 3) && everybody(guest)
            walker.getByRole("button", {name: "Look again"}).click()
            move(walker)
            second.waitFor(() => !moqui.threeVenue.isOn)
            second.close()
            guest.waitFor(() => moqui.threeVenue.meeting.people.filter(({figure}) => figure).length === 2)
            return {
                told,
                view,
                came,
                called,
                seen,
                count,
                heard,
                plain,
                moved,
                above,
                alone,
                back: everybody(guest),
                tabs: [first, next]
            }
        },
        then({told, view, came, called, seen, count, heard, plain, moved, above, alone, back, tabs: [first, next]}) {
            told
            assert.deepEqual(view, {
                buttons: ["Come in here too", "Move the meeting here", "Not now"],
                bars: 0,
                note: "You are in this meeting already, in another tab or on another device"
            })
            assert.deepEqual(came, [true, false])
            first != next
            const FIRST = {isMuted: true, hand: false, camera: true},
                NEXT = {isMuted: false, hand: true, camera: true}
            assert.deepEqual(seen.guest, {
                [first]: {name: `${called} · ${first}`, figure: first, ...FIRST, volume: 1},
                [next]: {name: `${called} · ${next}`, figure: next, ...NEXT, volume: 1}
            })
            assert.deepEqual(seen.walker, {
                [first]: {name: `${called} · ${first}`, figure: "me", ...FIRST, volume: 1},
                [next]: {name: `Your tab ${next}`, figure: next, ...NEXT, heard: false, volume: 0}
            })
            // three people, of whom one sits at the table by a plaque
            assert.deepEqual(count, [3, 1])
            assert.deepEqual(heard, [
                [true, "true"],
                [false, "false"]
            ])
            const THREE = {Wanda: "figure", Finance: "me+figure", John: "plaque"}
            assert.deepEqual([plain, alone, back], [THREE, THREE, THREE])
            moved == "You moved this meeting to another tab or device, and it goes on there."
            above == 0
        }
    }
)

feature(
    "a shared screen is on the wall and opens flat from it, playing, with what the call can do with it; that it is recorded stays in sight; and it is received while somebody looks and not else",
    {
        when() {
            host.evaluate(async () => {
                const canvas = document.createElement("canvas"),
                    ink = Object.assign(canvas, {width: 1280, height: 720}).getContext("2d")
                let count = 0
                window.drawing = setInterval(() => {
                    ink.fillStyle = "#FFFFFF"
                    ink.fillRect(0, 0, 1280, 720)
                    Object.assign(ink, {fillStyle: "#1A4D8F", font: "bold 90px sans-serif"})
                    ink.fillText("Quarter results " + count++, 120, 340)
                    ink.fillRect(120, 420, 80 + (count % 900), 90)
                }, 100)
                navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(10)
                await moqui.call.requestPresentation("screen")
                await new Promise(done => setTimeout(done, 1000))
                await moqui.call.shareScreen()
            })
            walker.waitFor(() => moqui.threeVenue.room.stage.walls[0].surface.drawn === "picture", {timeout: 40})
            shoot(walker, "shared")
            shoot(guest, "shared-phone")
            const wanted = page => page.evaluate(() => {
                const {meeting} = moqui.threeVenue
                return !!Object.values(JSON.parse(meeting.wanted)).find(({screen}) => screen)
            }) // prettier-ignore
            const onTheWall = wanted(walker)
            clickPlace(walker, "screen", 1)
            walker.waitFor(() => !!document.querySelector(".m-three-flat .m-call-presentation"))
            const plays = walker.waitFor(() => {
                const video = document.querySelector(".m-three-flat video")
                return video && !video.paused && video.videoWidth > 600 && video.currentTime > 0.2
            })
            // what is told of a recording lies in the text, which is covered by now
            for (const page of [walker, guest]) record(page, true)
            const kept = walker.waitFor(() => {
                const line = document.querySelector("[data-kept]"),
                    {left, top, width, height} = line?.getBoundingClientRect() || {}
                return line && document.elementFromPoint(left + width / 2, top + height / 2) === line && line.textContent.trim()
            })
            shoot(walker, "flat")
            // on a phone from the text
            guest.locator('.m-meet-bar [aria-label="The meeting as text"]').click()
            guest.locator("[data-flat]").click()
            guest.waitFor(() => document.querySelector(".m-three-flat video")?.videoWidth)
            shoot(guest, "flat-phone")
            // the line lies under what is shown, and on none of it
            const beside = guest.evaluate(() => {
                const [shown, line] = [".m-three-flat-page", "[data-kept]"].map(name =>
                    document.querySelector(name).getBoundingClientRect()
                )
                return shown.bottom <= line.top && line.width > innerWidth / 2
            })
            guest.evaluate(() => void document.querySelector(".m-three-flat header button").click())
            // what is offered at the big screen stands above the text and not on the wall
            guest.evaluate(() => void moqui.threeVenue.room.goTo("screen", {instant: true}))
            const offer = guest.waitFor(() => {
                const prompt = document.querySelector(".m-meet-prompt"),
                    [{bottom, top}, text] = [prompt, document.querySelector(".m-meet-text")].map(one => one?.getBoundingClientRect() || {}) // prettier-ignore
                return prompt && bottom <= text.top && text.top - top < 100 && prompt.textContent.replace("Enter", "").trim()
            })
            wait(guest, 900)
            shoot(guest, "prompt-phone")
            // and no name lies under it
            const covered = guest.evaluate(() => {
                const at = document.querySelector(".m-meet-prompt").getBoundingClientRect()
                return [...document.querySelectorAll(".m-meet-over > span:not(.is-out) bdi")].filter(name => {
                    const {left, right, top, bottom} = name.getBoundingClientRect()
                    return left < at.right && right > at.left && top < at.bottom && bottom > at.top
                }).length
            })
            // from the buttons beside it as well
            const bar = name => walker.locator(`.m-meet-bar [aria-label="${name}"]`)
            bar("Raise your hand").click()
            walker.keyboard.press("Escape")
            const closed = walker.waitFor(() => !document.querySelector(".m-three-flat") && document.activeElement.closest("[aria-label]")?.ariaLabel) // prettier-ignore
            bar("Raise your hand").click()
            walker.locator("[data-flat]").click()
            bar("The meeting as text").click()
            const asText = walker.waitFor(
                () => !document.querySelector(".m-three-flat") && !!document.querySelector(".m-meet-text")
            )
            // another page over all of it, which has its own way back and the same line
            const clear = [walker, guest].map(under)
            shoot(walker, "over")
            shoot(guest, "over-phone")
            // on a phone the chat over the room has its composer to itself: the call is a line of buttons above it, and larger when asked
            guest.evaluate(id => void moqui.webrootVue.setUrl("/qapps/Comms/Chat?chatRoomId=" + id), meeting.chatRoomId)
            guest.waitFor(() => !!document.querySelector(".m-chat-composer")?.offsetParent, {timeout: 40})
            guest.settle({timeout: 25})
            const isClear = () =>
                guest.waitFor(() => {
                    const [call, composer] = [".m-live-call", ".m-chat-composer"].map(name => document.querySelector(name).getBoundingClientRect()) // prettier-ignore
                    return call.bottom <= composer.top && call.top >= 0
                })
            const small = [isClear()]
            shoot(guest, "chat-phone")
            guest.locator(".m-live-call-fold").click()
            small.push(
                isClear(),
                guest.evaluate(() => document.querySelector(".m-live-call-fold").ariaExpanded)
            )
            shoot(guest, "chat-phone-call")
            guest.locator(".m-live-call-fold").click()
            for (const page of [walker, guest]) {
                over(page)
                record(page, false)
            }
            // she goes to look at the notes, near by, where the wall is out of the picture
            const away = walker.evaluate(async () => {
                const {room, meeting} = moqui.threeVenue
                room.world.look({distance: 4, yaw: Math.PI}, true)
                room.world.wake()
                await new Promise(done => setTimeout(done, 1200))
                const isWanted = Object.values(JSON.parse(meeting.wanted)).some(({screen}) => screen)
                room.world.look({distance: room.inside.fitAt(0).distance, yaw: 0}, true)
                room.world.wake()
                return isWanted
            })
            return {onTheWall, plays, offer, covered, kept: kept.replace(/^\S+ /, ""), closed, asText, beside, clear, small, away}
        },
        then({onTheWall, plays, offer, covered, kept, closed, asText, beside, clear, small, away}) {
            assert.deepEqual(small, [true, true, "true"])
            offer == "Look at what is shown"
            covered == 0
            onTheWall
            plays
            kept == "This meeting is being recorded."
            closed == "Raise your hand"
            asText
            beside
            assert.deepEqual(clear, [
                [true, true],
                [true, true]
            ])
            away == false
        }
    }
)

feature("a board that is shown is on the wall as it is drawn, by its name; and it is drawn on where it lies flat", {
    when() {
        const board = host.evaluate(async () => {
            const {wikiPageId, errors} = await moqui.call.request("createMeetingBoard", {callSessionId: moqui.call.state.current, pageName: "Plan of the yard"}) // prettier-ignore
            if (!wikiPageId) throw new Error(errors)
            await moqui.call.requestPresentation("board", wikiPageId)
            return wikiPageId
        })
        meeting.board = board
        walker.waitFor(() => moqui.threeVenue.meeting.stage.kind === "board" && moqui.threeVenue.meeting.stage.title !== "Whiteboard") // prettier-ignore
        const title = walker.waitFor(() => [...document.querySelectorAll(".m-meet-text p")].map(({textContent}) => textContent).find(text => text.startsWith("Board: "))) // prettier-ignore
        clickPlace(walker, "screen", 1)
        walker.waitFor(() => !!document.querySelector(".m-three-flat .m-meeting-board canvas.interactive"), {timeout: 40})
        walker.locator(".m-meeting-board label[title^=Rectangle]").click()
        walker.evaluate(async () => {
            const canvas = document.querySelector(".m-meeting-board canvas.interactive"),
                {x, y, width, height} = canvas.getBoundingClientRect(),
                send = (type, dx, dy, buttons) => canvas.dispatchEvent(new PointerEvent(type, {bubbles: true, cancelable: true, clientX: x + width / 2 + dx, clientY: y + height / 2 + dy, pointerType: "mouse", pointerId: 1, isPrimary: true, button: 0, buttons})), // prettier-ignore
                next = () => new Promise(requestAnimationFrame)
            send("pointermove", 0, 0, 0)
            send("pointerdown", 0, 0, 1)
            await next()
            send("pointermove", 162, 88, 1)
            await next()
            send("pointerup", 162, 88, 0)
            await next()
        })
        shoot(walker, "board-flat")
        walker.evaluate(() => void document.querySelector(".m-three-flat header button").click())
        // what she drew hangs there, for the others as well
        const isDrawn = () => {
            const {surface, shared} = moqui.threeVenue.room.stage.walls[0]
            return String(surface.drawn).startsWith("board") && !shared.isEmpty
        }
        const drawn = [walker, guest].map(page => page.waitFor(isDrawn, {timeout: 40}))
        shoot(walker, "board-shown")
        shoot(guest, "board-shown-phone")
        host.evaluate(() => (clearInterval(window.drawing), moqui.call.stopShare(), moqui.call.stageCommand("stop", {previousLegId: moqui.call.state.legId}), true)) // prettier-ignore
        const after = walker.waitFor(() => ["none", "speaker"].includes(moqui.threeVenue.meeting.stage.kind))
        return {title, drawn, after}
    },
    then({title, drawn, after}) {
        title == "Board: Plan of the yard"
        assert.deepEqual(drawn, [true, true])
        after
    }
})

feature(
    "out of the door is out of the meeting, which goes on for the others; back in it, the board of the room is on its own wall, live for who stands before it",
    {
        when() {
            const out = walker.evaluate(() => {
                const {room} = moqui.threeVenue
                room.goTo("door-door", {instant: true})
                return room.goOut()
            })
            walker.waitFor(() => !moqui.threeVenue.isOn && !moqui.call.state.current)
            const back = walker.evaluate(() => location.pathname),
                left = guest.waitFor(() => moqui.threeVenue.meeting.people.length === 2) && everybody(guest),
                // hers are off, and nothing of the room is there
                rest = walker.evaluate(() => [document.querySelectorAll(".m-three-canvas").length, document.body.className.includes("m-three")]) // prettier-ignore
            const [[worldRoomId]] = rowsOf(`SELECT world_room_id FROM world_room WHERE chat_room_id = '${meeting.chatRoomId}'`),
                bound = post(host, "/apps/village/SettingsRooms/storeRoom", {worldRoomId, chatRoomId: meeting.chatRoomId, placeId: "counting", worldId: "clockface", boardPage: meeting.board})?.errors || "" // prettier-ignore
            stand(walker)
            walker.locator("[data-join]").click()
            arrive(walker)
            // it is looked at for a moment, and then from near by
            const far = walker.waitFor(() => String(moqui.threeVenue.room.stage.walls[1].surface.drawn).startsWith("board"), {timeout: 40}) // prettier-ignore
            const live = page => page.evaluate(() => !!moqui.threeVenue.room.stage.walls[1].shared.unwatch)
            const lives = [live(walker)]
            walker.evaluate(() => void moqui.threeVenue.room.goTo("board", {instant: true}))
            walker.waitFor(() => !!moqui.threeVenue.room.stage.walls[1].shared.unwatch)
            lives.push(live(walker))
            wait(walker, 800)
            shoot(walker, "board-wall")
            // by the key where one stands its page is over the room, as by a click on it
            walker.evaluate(() => void document.activeElement.blur())
            walker.keyboard.press("Enter")
            const opened = walker.waitFor(() => moqui.threeVenue.framed && location.pathname.endsWith("/Boards/Board") && location.search) // prettier-ignore
            over(walker)
            const calls = everyCall().length
            for (const page of [walker, guest, host]) page.evaluate(() => moqui.call.leave())
            return {out, back, left, rest, bound, far, lives, opened, calls}
        },
        then({back, left, rest, bound, far, lives, opened, calls}) {
            back == "/qapps/Comms/Home"
            assert.deepEqual(left, {Finance: "me+figure", John: "plaque"})
            assert.deepEqual(rest, [0, false])
            bound == ""
            far
            assert.deepEqual(lives, [false, true])
            opened.includes("wikiPageId=") == true
            calls == 1
        }
    }
)

feature(
    "who came by the town and goes back to it is told that they are in the meeting, with the way back and out; and who loads the page of the meeting again is still inside until they say Not now",
    {
        when() {
            walker.evaluate(() => void moqui.webrootVue.setUrl("/qapps/village/Town"))
            walker.waitFor(() => !!moqui.three.village && !document.querySelector(".m-three-wait"), {timeout: 60})
            for (const page of [guest, walker]) {
                stand(page)
                page.locator("[data-join]").click()
                arrive(page)
            }
            guest.waitFor(() => moqui.threeVenue.meeting.people.length === 2)
            walker.evaluate(() => void history.back())
            const said = walker.waitFor(() => location.pathname === "/qapps/village/Town" && document.querySelector(".m-three-wait p")?.textContent), // prettier-ignore
                closed = walker.evaluate(() => {
                    const {left, right} = document.querySelector(".m-three-return").getBoundingClientRect()
                    return [left >= 0 && right <= innerWidth, moqui.three.village]
                })
            shoot(walker, "town")
            walker.locator("[data-back]").click()
            walker.waitFor(() => !moqui.threeVenue.framed && !!document.querySelector(".m-meet-bar"))
            // out of the meeting from there is into the town
            walker.evaluate(() => void moqui.webrootVue.setUrl("/qapps/village/Town"))
            walker.locator(".m-three-wait [data-leave]").click()
            const town = walker.waitFor(() => !moqui.threeVenue.isOn && !!moqui.three.village && !document.querySelector(".m-three-wait"), {timeout: 60}) // prettier-ignore
            guest.waitFor(() => moqui.threeVenue.meeting.people.length === 1)
            stand(walker)
            walker.locator("[data-join]").click()
            arrive(walker)
            guest.waitFor(() => moqui.threeVenue.meeting.people.length === 2)
            // ---- the page is loaded again ----
            walker.goto("/qapps/venue/" + meeting.chatRoomId)
            walker.waitFor(() => !!document.querySelector("[data-join]"))
            const note = walker.evaluate(() => document.querySelector(".m-meet-note").textContent),
                bars = walker.evaluate(() => document.querySelectorAll(".m-call-elsewhere").length)
            shoot(walker, "again")
            // she is there yet, whom nobody hears
            const lost = guest.waitFor(() => {
                const her = moqui.threeVenue.meeting.people.find(({isMe}) => !isMe)
                return her?.isMuted && her.connection
            })
            walker.evaluate(() => void [...document.querySelectorAll(".m-meet-acts button")].at(-1).click())
            const gone = guest.waitFor(() => moqui.threeVenue.meeting.people.length === 1, {timeout: 10})
            guest.evaluate(() => moqui.call.leave())
            return {said, closed, town, note, bars, lost, gone}
        },
        then({said, closed, town, note, bars, lost, gone}) {
            said == "You are in the meeting Weekly review, and the town is closed meanwhile."
            assert.deepEqual(closed, [true, null])
            town
            note == "You are still in this meeting from before this page was loaded again: the others see you there."
            // the page says it, and nothing over it says it again
            bars == 0
            lost == "reconnecting"
            gone
        }
    }
)

feature(
    "who goes from the page of the call into the room in 3D and leaves is in the chat room, with nothing of theirs turned on",
    {
        when() {
            stand(guest)
            guest.locator("[data-join]").click()
            arrive(guest)
            host.evaluate(async chatRoomId => {
                const {json} = await moqui.request("/apps/Comms/Calls/roomCalls", {params: {chatRoomIdList: chatRoomId}})
                moqui.webrootVue.setUrl("/qapps/Comms/Calls/Call?callSessionId=" + json.roomCallList[0].callSessionId)
            }, meeting.chatRoomId)
            // what comes before the call leads there as well
            const lobby = '.m-call [data-ext-action="three.joinMeeting"]'
            host.waitFor(name => document.querySelector(name)?.offsetParent, {arg: lobby})
            shoot(host, "lobby")
            host.evaluate(() => void [...document.querySelectorAll(".m-call button")].find(({textContent}) => /^\S+?Join$/.test(textContent.trim())).click()) // prettier-ignore
            host.waitFor(() => moqui.call.state.phase === "connected")
            host.waitFor(name => document.querySelector(name)?.offsetParent, {arg: lobby})
            host.locator(lobby).click()
            host.waitFor(() => !!document.querySelector("[data-join]"))
            host.locator("[data-join]").click()
            arrive(host)
            const opens = host.evaluate(() => {
                const {mediaDevices} = navigator,
                    {getUserMedia} = mediaDevices
                window.opens = 0
                mediaDevices.getUserMedia = (...of) => (window.opens++, getUserMedia.apply(mediaDevices, of))
                return !!moqui.call.state.localStream
            })
            host.locator("[data-leave]").click()
            const at = host.waitFor(() => !moqui.threeVenue.isOn && location.pathname !== "/qapps/venue" && location.pathname)
            wait(host, 1500)
            const on = host.evaluate(() => [window.opens, !!moqui.call.state.localStream, moqui.call.state.panel])
            shoot(host, "left")
            guest.evaluate(() => moqui.call.leave())
            return {at, on, opens}
        },
        then({at, on}) {
            at == "/qapps/Comms/Chat"
            assert.deepEqual(on, [0, false, null])
        }
    }
)

feature("who is in one meeting goes to another in the same page, and takes part in that one, in a venue of its own", {
    when() {
        stand(guest)
        guest.locator("[data-join]").click()
        arrive(guest)
        const first = guest.evaluate(() => ((window.stays = true), moqui.call.state.current))
        const {chatRoomId, errors} = post(host, "/apps/Comms/Chat/createRoom", {roomTypeEnumId: "private", encrypted: false, roomName: "Harvest plans", memberUserIds: me(guest)}) // prettier-ignore
        if (!chatRoomId) throw new Error(errors)
        const bound = post(host, "/apps/village/SettingsRooms/storeRoom", {chatRoomId, worldId: "summit"})?.errors || ""
        // the list of the meetings, which is the page without one
        guest.evaluate(() => void moqui.webrootVue.setUrl("/qapps/venue"))
        const listed = guest.waitFor(() => ["Weekly review", "Harvest plans"].every(name => document.querySelector("main, .q-page, body").innerText.includes(name))) // prettier-ignore
        meeting = {chatRoomId}
        stand(guest)
        guest.locator("[data-join]").click()
        guest.waitFor(first => moqui.call.state.current && moqui.call.state.current !== first, {arg: first})
        arrive(guest)
        guest.evaluate(() => void moqui.threeVenue.meeting.hand(true))
        guest.waitFor(() => moqui.threeVenue.meeting.people.find(({isMe}) => isMe)?.hand)
        const is = guest.evaluate(() => {
            const {room, meeting} = moqui.threeVenue
            return {stays: !!window.stays, title: meeting.title, plaques: room.stage.places.plaque.length}
        })
        shoot(guest, "summit-phone")
        const inFirst = rowsOf(`SELECT status_id FROM call_session WHERE call_session_id = '${first}'`)[0][0]
        guest.evaluate(() => moqui.call.leave())
        return {bound, listed, is, inFirst}
    },
    then({bound, listed, is, inFirst}) {
        bound == ""
        listed
        assert.deepEqual(is, {stays: true, title: "Harvest plans", plaques: 8})
        // she was the last in it
        inFirst == "CssEnded"
    }
})
