// A meeting in 3D as a page has it, over a made-up call and with no server: the view before it, which asks for no device and tells nobody; how it is
// joined; what is read of the call for the room and the text (meeting.mjs), a leg at a time; what the page has of it while something lies flat; and the meeting doors of the town with what each says (meeting-doors.mjs).
// Two browsers in a real one are the acceptance suite's.
const AT = "/files/component/mr-three/"
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}screen/threestatic/"}}</script></head><body><div id="app"></div></body></html>` // prettier-ignore
        )
        for (const src of ["/libs/vue/vue.global.prod.js", "/libs/quasar/quasar.umd.prod.js"]) page.addScript(src)
        page.evaluate(async at => {
            const asked = [],
                sent = [],
                devices = [],
                state = Vue.reactive({current: null, legId: null, calls: {}, remotes: {}, stage: {kind: null}, recordingOf: {}, captions: {}, roomCalls: {}, settings: {}, speaker: null, volumes: {}, lobbies: []}) // prettier-ignore
            /** What a room's call answers, by the method: changed by what is tried. */
            const answers = {}
            const answered =
                name =>
                async (id, how = {}) => {
                    asked.push([name, typeof id === "object" ? id.chatRoomId : id, how.through, how.listenOnly, !!how.stream, ...(how.fromLegId ? [how.fromLegId] : [])]) // prettier-ignore
                    window.without = how.without
                    // on a slow line
                    await window.late
                    // it leaves the leg it was given, and this page is in nothing by it
                    if (how.signal?.aborted) return {reasonCode: "aborted"}
                    const {callSessionId = null, callLegId = null, ...refusal} = answers[name] || {}
                    if (callLegId)
                        Object.assign(state, {current: callSessionId, legId: callLegId, phase: "connected", listenOnly: true})
                    return {callSessionId, callLegId, ...refusal}
                }
            const call = {
                ...{state, me: "ANN", startCall: answered("start"), joinCall: answered("join"), moveHere: answered("move")},
                request: name => (asked.push([name]), Promise.resolve(name === "meetingBoards" ? {shown: [{wikiPageId: "PAGE", title: "Boards/Plan"}]} : {})), // prettier-ignore
                wish: () => ({set: legs => (window.wished = legs), end() {}}),
                watchRooms: () => () => {},
                showLobby: id => (state.lobbies.push(id), () => state.lobbies.splice(state.lobbies.indexOf(id), 1)),
                volumeOf: legId => state.volumes[legId] || 0,
                setVolume: (legId, volume) => (state.volumes[legId] = volume),
                constraints: () => ({audio: true, video: true}),
                isScreenLeg: legId => legId === "SCREEN",
                isBrowserLeg: () => false,
                nameOf: () => "Bo",
                loadRecording: () => {},
                loadCaptions: () => {},
                leave: async () => (asked.push(["leave"]), (state.current = null)),
                hangUp: () => (state.current = null),
                left: new Set()
            }
            const requests = []
            window.moqui = {call, t: (text, values = {}) => text.replace(/##\w+$/, "").replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ""), request: (url, {params} = {}) => (requests.push(url), params && sent.push([url, params]), Promise.resolve({json: {}})), notifyMessages: ([{message}]) => sent.push(message)} // prettier-ignore
            Object.defineProperty(navigator, "mediaDevices", {value: {getUserMedia: async wanted => (devices.push(Object.keys(wanted).filter(kind => wanted[kind]).join()), await window.prompted, (window.camera = document.createElement("canvas").captureStream())), enumerateDevices: async () => []}}) // prettier-ignore
            // three.js is asked for by its own address
            const ask = window.fetch
            window.fetch = (what, options) => ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at + "screen/threestatic/"), options) // prettier-ignore
            const js = at + "screen/threestatic/js/",
                [{Meeting}, {JoinView, VenuePage, namedBy, readPlace}, doors, layout, plan] = await Promise.all([
                    import(js + "meeting.mjs"),
                    import(js + "venue-page.mjs"),
                    import(js + "pure/meeting-doors.mjs"),
                    import(js + "pure/layout.mjs"),
                    fetch(at + "mod/millrace/world/exterior.json").then(answer => answer.json())
                ])
            Object.assign(window, {
                asked,
                sent,
                js,
                devices,
                requests,
                answers,
                state,
                Meeting,
                VenuePage,
                namedBy,
                readPlace,
                doors,
                layout,
                plan
            })
            const next = () => new Promise(done => setTimeout(done))
            /** The view before a meeting, on the page: {root, press(text), told, end}. */
            window.openView = async place => {
                const told = [],
                    root = document.getElementById("app"),
                    app = Vue.createApp(JoinView, {given: place, onClose: () => told.push("close"), onJoined: () => told.push("joined")}) // prettier-ignore
                app.use(Quasar)
                app.mount("#app")
                await next()
                const press = text => ([...root.querySelectorAll("button")].find(one => one.textContent.includes(text)).click(), next()) // prettier-ignore
                return {root, told, press, end: () => app.unmount()}
            }
        }, AT)
    }
})
const place = {
    chatRoomId: "ROOM",
    title: "Weekly review",
    where: "Counting house · Board room · Summit table",
    text: "In session, 1 inside",
    people: [{name: "Bo"}],
    callSessionId: "CALL"
}

feature(
    "before the meeting nothing is joined, nobody told and no device asked for; one is asked for as it is turned on, and is off again with Not now",
    {
        when() {
            return page.evaluate(async place => {
                const {root, told, press, end} = await openView(place),
                    text = root.textContent,
                    before = {asked: asked.length, devices: devices.length, current: state.current, requests: requests.filter(url => !/recordingState|captionState/.test(url)).length} // prettier-ignore
                await press("Camera off")
                const turned = [...devices, camera.getTracks()[0].readyState]
                await press("Not now")
                end()
                return {text, before, turned, told, after: [asked.length, state.current, camera.getTracks()[0].readyState]}
            }, place)
        },
        then({text, before, turned, told, after}) {
            ;["Weekly review", place.where, "In session, 1 inside", "Bo", "Microphone off", "Camera off", "Join", "Not now"]
                .filter(part => !text.includes(part))
                .join() === ""
            assert.deepEqual(before, {asked: 0, devices: 0, current: null, requests: 0})
            assert.deepEqual(turned, ["video", "live"])
            assert.deepEqual(told, ["close"])
            assert.deepEqual(after, [0, null, "ended"])
        }
    }
)

feature(
    "who goes away while they are joining is not in the meeting, and what they turned on is off at once; a camera the browser gives after Join is off, as the view says",
    {
        when() {
            return page.evaluate(async place => {
                const hold = name => {
                    let release
                    window[name] = new Promise(done => (release = done))
                    return async () => (release(), await new Promise(done => setTimeout(done, 5)))
                }
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                const out = []
                // by the button, and by going elsewhere as the browser's Back does
                for (const isByButton of [true, false]) {
                    asked.length = 0
                    const {told, press, end} = await openView(place),
                        answer = hold("late")
                    await press("Camera off")
                    await press("Join")
                    if (isByButton) await press("Not now")
                    else end()
                    const off = camera.getTracks()[0].readyState
                    await answer()
                    out.push([asked.map(([name]) => name).join(), off, state.current, moqui.threeVenue.isOn, told.join()])
                    if (isByButton) end()
                }
                answers.join = {reasonCode: "callFull"}
                const {root, press, end} = await openView(place),
                    answer = hold("late"),
                    give = hold("prompted")
                await press("Camera off")
                await press("Join")
                await give()
                await answer()
                const late = [camera.getTracks()[0].readyState, ...["Camera off", "The meeting is full."].map(text => root.textContent.includes(text))] // prettier-ignore
                end()
                delete answers.join
                window.late = window.prompted = null
                return {out, late}
            }, place)
        },
        then({out, late}) {
            const LEFT = ["callState,join", "ended", null, false]
            assert.deepEqual(out, [
                [...LEFT, "close"],
                [...LEFT, ""]
            ])
            assert.deepEqual(late, ["ended", true, true])
        }
    }
)

feature(
    "who joins comes in to listen, by the venue's own requests; two who begin at once are in one call; a refusal is said in words and leaves them outside",
    {
        when() {
            return page.evaluate(async place => {
                const run = async (answer, more = {}) => {
                    asked.length = 0
                    for (const name of ["start", "join"]) delete answers[name]
                    Object.assign(answers, answer)
                    Object.assign(state, {current: null, legId: null})
                    const meeting = new Meeting({place: {...place, ...more}}),
                        said = await meeting.join().then(
                            () => "",
                            err => err.message
                        )
                    const out = {asked: asked.slice(), said, isLive: meeting.isLive, id: meeting.callSessionId}
                    meeting.close()
                    return out
                }
                const LEG = {callSessionId: "CALL", callLegId: "ME"}
                return {
                    joins: await run({join: LEG}),
                    begins: await run({start: LEG}, {callSessionId: null}),
                    second: await run(
                        {start: {callSessionId: "CALL", reasonCode: "callActive"}, join: LEG},
                        {callSessionId: null}
                    ),
                    full: await run({join: {reasonCode: "callFull"}}),
                    without: without.includes("addParticipant")
                }
            }, place)
        },
        then({joins, begins, second, full, without}) {
            const join = ["join", "CALL", "/apps/venue", true, false],
                start = ["start", "ROOM", "/apps/venue", true, false]
            assert.deepEqual(joins, {asked: [["callState"], join], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(begins, {asked: [start], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(second, {asked: [start, ["callState"], join], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(full, {asked: [["callState"], join], said: "The meeting is full.", isLive: false, id: null})
            !!without
        }
    }
)

feature(
    "the meeting is the call's: everybody in it by the call's names, a figure only by the account that has it, hands in their order, what is shown; and it is over for who is taken out",
    {
        when() {
            return page.evaluate(async place => {
                const stream = {getVideoTracks: () => [{readyState: "live"}]},
                    leg = (callLegId, more = {}) => ({callLegId, status: "answered", type: "web", ...more}),
                    one = (displayName, userId, legs, inCall = true) => ({displayName, userId, inCall, legs})
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                Object.assign(state, {current: null, stage: {kind: null}, remotes: {}})
                const meeting = new Meeting({place, commsPath: "/qapps/Comms"}),
                    told = []
                meeting.figures = () => ({others: [{id: 7, userId: "BO"}], own: "me"})
                await meeting.join()
                meeting.on((_, what) => told.push(what))
                state.calls = {CALL: {roomName: "Weekly review", participants: [one("Ann", "ANN", [leg("ME")]), one("Bo", "BO", [leg("BO"), leg("SCREEN", {type: "screen"})]), one("Guest", null, [leg("GUEST")]), one("Gone", "GONE", [leg("GONE", {status: "ended"})], false)]}} // prettier-ignore
                state.remotes = {BO: {legId: "BO", stream, connected: true, hand: true, handOrder: 2}, GUEST: {legId: "GUEST", stream, connected: false, cameraOff: true, muted: true, hand: true, handOrder: 1}} // prettier-ignore
                await Vue.nextTick()
                const people = meeting.people.map(({legId, name, isMe, isMuted, hand, connection, camera, figure}) => [legId, name, isMe, isMuted, hand, connection, !!camera, figure]), // prettier-ignore
                    kinds = [meeting.stage.kind]
                const shows = async stage => {
                    state.stage = stage
                    await Vue.nextTick()
                    const {kind, by, stream, address, path} = meeting.stage
                    kinds.push([kind, by, !!stream, address, path])
                }
                state.remotes.BO.screen = stream
                await shows({kind: "screen", callLegId: "BO"})
                await shows({kind: "board", callLegId: "BO", wikiPageId: "PAGE"})
                // what it is called comes a moment later
                await new Promise(done => setTimeout(done))
                const {title} = meeting.stage
                await shows({kind: "follow", callLegId: "BO"})
                const heard = told.length
                // a sentence of the call's is read, and a code of its own is not
                const errors = []
                for (const error of ["unknownLeg", "No microphone or camera"]) {
                    state.error = error
                    await Vue.nextTick()
                    errors.push(meeting.error)
                }
                // the server has neither their leg nor them in the call: they left on another page
                state.error = "unknownLeg"
                state.calls = {CALL: {participants: [one("Bo", "BO", [leg("BO")])]}}
                await Vue.nextTick()
                await Vue.nextTick()
                const out = {
                    people,
                    kinds,
                    title,
                    isHeard: heard > 0,
                    errors,
                    last: told.at(-1),
                    why: [
                        meeting.why,
                        ...["ELSE", "CALL"].map(callSessionId => {
                            // that it moved to another tab is told after its end, or before it
                            state.movedAway = {callSessionId}
                            return meeting.why
                        })
                    ],
                    left: [meeting.isLive, meeting.people.length]
                }
                state.movedAway = null
                meeting.close()
                return out
            }, place)
        },
        then({people, kinds, title, isHeard, errors, last, why, left}) {
            assert.deepEqual(people, [
                ["ME", "Ann", true, true, 0, "good", false, "me"],
                ["BO", "Bo", false, false, 2, "good", true, 7],
                ["GUEST", "Guest", false, true, 1, "reconnecting", false, null]
            ])
            assert.deepEqual(kinds, [
                "none",
                ["video", "BO", true, null, null],
                ["board", "BO", false, "/qapps/Comms/Boards/Board?wikiPageId=PAGE&callSessionId=CALL&callLegId=ME", null],
                ["follow", "BO", false, null, null]
            ])
            title === "Plan"
            isHeard === true
            assert.deepEqual(errors, ["", "No microphone or camera"])
            last === "over"
            assert.deepEqual(why, ["ended", "ended", "moved"])
            assert.deepEqual(left, [false, 0])
        }
    }
)

feature(
    "each leg of a person is one there, told apart where there are two and counted once; a figure is whose tab it is; on a poor network a share leaves no camera; and nothing is received for a page nobody sees",
    {
        when() {
            return page.evaluate(async place => {
                const stream = {getVideoTracks: () => [{readyState: "live"}]},
                    leg = (callLegId, more = {}) => ({callLegId, status: "answered", type: "web", ...more}),
                    one = (displayName, userId, legs) => ({
                        callParticipantId: "P" + userId,
                        displayName,
                        userId,
                        inCall: true,
                        legs
                    }),
                    remote = legId => [legId, {legId, stream, connected: true}]
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                Object.assign(state, {current: null, error: null, stage: {kind: null}, remotes: {}})
                const meeting = new Meeting({place})
                let others = []
                meeting.figures = () => ({others, own: "me"})
                await meeting.join()
                const show = async participants => {
                    state.remotes = Object.fromEntries(participants.flatMap(({legs}) => legs.map(({callLegId}) => callLegId)).filter(id => id !== "ME").map(remote)) // prettier-ignore
                    state.calls = {CALL: {participants}}
                    await Vue.nextTick()
                    return meeting.people.map(({legId, name, isMe, isOwn, figure}) => [legId, name, isMe ? "me" : isOwn ? "own" : "", figure].join("|")) // prettier-ignore
                }
                const ann = one("Ann", "ANN", [leg("ME", {tab: "0a1b"}), leg("ME2", {tab: "77fe"})]),
                    bo = one("Bo", "BO", [leg("BO1", {tab: "a3f2"}), leg("BO2", {tab: "9b7e"})]),
                    // a telephone walks nowhere, though it was there first
                    cy = one("Cy", "CY", [leg("CYTEL", {type: "pstn"}), leg("CY")])
                // both of him walk here, and the letters say which is which
                others = [{id: 5, userId: "BO", tab: "9b7e"}, {id: 6, userId: "BO", tab: "a3f2"}, {id: 8, userId: "CY"}, {id: 9, userId: "ANN", tab: "77fe"}] // prettier-ignore
                const both = await show([ann, bo, cy]),
                    count = [meeting.count, meeting.people.length],
                    // her other tab is silent here until she asks for it, and nobody else is said to be
                    heard = () => meeting.people.map(({isHeard}) => (isHeard === undefined ? "" : String(isHeard))).join(),
                    sound = [heard()]
                meeting.hear("ME2", true)
                await Vue.nextTick()
                sound.push(heard())
                meeting.hear("ME2", false)
                // one of him is here as a figure, of which nothing says which it is: it is one of them and not both
                others = [{id: 5, userId: "BO"}]
                const single = await show([one("Ann", "ANN", [leg("ME")]), bo])
                // the letters of a third tab are of neither
                others = [{id: 5, userId: "BO", tab: "0000"}]
                const neither = await show([one("Ann", "ANN", [leg("ME")]), bo])
                // on their way to another device, one of the two is there; and a view from before this page came has the user still
                others = [{id: 5, userId: "BO"}]
                const moving = await show([one("Ann", "ANN", [leg("OLD")]), one("Bo", "BO", [leg("BO1"), leg("BO2", {movedFromLegId: "BO1"})])]) // prettier-ignore
                // ---- a share on a poor network ----
                await show([one("Ann", "ANN", [leg("ME")]), one("Bo", "BO", [leg("BO1")]), cy])
                const cameras = () => meeting.people.filter(({camera}) => camera).map(({legId}) => legId).join() // prettier-ignore
                state.stage = {kind: "screen", callLegId: "BO1"}
                state.network = {level: "poor"}
                moqui.call.windowAway = true
                await Vue.nextTick()
                const poor = [cameras()]
                for (const isInView of [true, false]) {
                    meeting.want({CY: "low"}, {screen: isInView})
                    poor.push(cameras())
                }
                // ---- a leg whose page is gone from the media, as while it loads again; of a phone nothing says so ----
                state.remotes = {}
                await Vue.nextTick()
                const lone = meeting.people.map(({legId, isMuted, connection}) => [legId, isMuted, connection].join())
                // ---- nobody looks at the page ----
                const seen = [wished]
                for (const isHidden of [true, false]) {
                    Object.defineProperty(document, "hidden", {configurable: true, value: isHidden})
                    document.dispatchEvent(new Event("visibilitychange"))
                    seen.push(wished)
                }
                delete document.hidden
                // ---- this page's leg is gone, and their other tab is there ----
                state.network = null
                state.error = "unknownLeg"
                await show([one("Ann", "ANN", [leg("ME", {status: "left"}), leg("ME2")])])
                await Vue.nextTick()
                const gone = [meeting.isLive, meeting.why]
                meeting.close()
                Object.assign(state, {error: null, stage: {kind: null}, remotes: {}})
                return {both, count, sound, single, neither, moving, poor, lone, seen, gone}
            }, place)
        },
        then({both, count, sound, single, neither, moving, poor, lone, seen, gone}) {
            assert.deepEqual(both, ["ME|Ann · 0a1b|me|me", "ME2|Your tab 77fe|own|9", "BO1|Bo · a3f2||6", "BO2|Bo · 9b7e||5", "CYTEL|Cy (phone)||", "CY|Cy||8"]) // prettier-ignore
            assert.deepEqual(count, [3, 6])
            assert.deepEqual(sound, [",false,,,,", ",true,,,,"])
            assert.deepEqual(single, ["ME|Ann|me|me", "BO1|Bo · a3f2||5", "BO2|Bo · 9b7e||"])
            assert.deepEqual(neither, ["ME|Ann|me|me", "BO1|Bo · a3f2||", "BO2|Bo · 9b7e||"])
            assert.deepEqual(moving.slice(0, 2), ["OLD|Ann|me|me", "BO2|Bo||5"])
            assert.deepEqual(poor, ["BO1,CYTEL,CY", "BO1", "BO1,CYTEL,CY"])
            assert.deepEqual(lone, ["ME,true,good", "BO1,true,reconnecting", "CYTEL,false,good", "CY,true,reconnecting"])
            const LOW = {CY: {camera: "low", screen: false}}
            assert.deepEqual(seen, [LOW, {}, LOW])
            assert.deepEqual(gone, [false, "ended"])
        }
    }
)

feature(
    "what is chosen in the room leads to its part of the text, and Enter does what is offered there; it is turned and zoomed by the keys and the buttons of the town; and that the meeting is recorded stays in sight while something lies flat over it, with the way to one's answer",
    {
        when() {
            return page.evaluate(async place => {
                const next = () => new Promise(done => setTimeout(done, 5)),
                    {threeVenue: venue} = moqui,
                    leg = callLegId => ({callLegId, status: "answered", type: "web"})
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                Object.assign(state, {current: null, hand: false, calls: {CALL: {participants: [{displayName: "Ann", userId: "ANN", inCall: true, legs: [leg("ME")]}, {displayName: "Bo", userId: "BO", inCall: true, legs: [leg("BO")]}]}}}) // prettier-ignore
                state.remotes = {BO: {legId: "BO", connected: true, hand: true, handOrder: 1, screen: {getVideoTracks: () => []}}}
                state.recordingOf = {CALL: {recording: {state: "recording", ackRequired: true}}}
                state.stage = {kind: "screen", callLegId: "BO"}
                const scopes = [],
                    looked = {}
                moqui.keymap = {registerScope: (...scope) => (scopes.push(scope), () => scopes.splice(scopes.indexOf(scope), 1))}
                const meeting = new Meeting({place})
                await meeting.join()
                venue.meeting = meeting
                venue.wishAsText()
                const root = document.getElementById("app"),
                    app = Vue.createApp(VenuePage, {named: {chatRoomId: "ROOM"}})
                app.config.warnHandler = () => {}
                app.component("m-call-presentation", {template: "<div></div>"})
                app.use(Quasar)
                app.mount("#app")
                // the part that shows what is flat comes with the page
                for (let at = 0; at < 100 && !root.querySelector("[data-flat]"); at++) await next()
                const where = root.querySelector(".m-meet-text .m-meet-where").textContent,
                    [[scope, keys]] = scopes,
                    areOn = () => keys.filter(({when}) => when()).length
                looked.asText = [areOn(), !!root.querySelector(".m-meet-ways, [data-more]")]
                const focused = async what => {
                    venue.chosen(what)
                    await next()
                    const {dataset, tagName} = document.activeElement
                    return dataset.part || dataset.leg || tagName
                }
                const parts = []
                for (const what of [{what: "plaque", opens: {list: "people"}}, {what: "order", opens: {list: "order"}}, {what: "plaque", opens: {legId: "BO"}}, {what: "scribe", opens: null}, {what: "notes", opens: null}]) parts.push(await focused(what)) // prettier-ignore
                const kept = () => root.querySelector("[data-kept]"),
                    rests = () => [".m-meet-text", "[aria-live]", ".m-meet-bar"].map(name => root.querySelector(name).inert),
                    before = [!!kept(), wished]
                await focused({what: "screen", opens: {flat: "video"}})
                await next()
                const flat = [!!root.querySelector(".m-three-flat"), kept()?.textContent.trim(), !!kept()?.inert, rests(), wished.BO?.screen] // prettier-ignore
                kept()?.click()
                await next()
                await next()
                const after = [!!root.querySelector(".m-three-flat"), !!kept(), document.activeElement.dataset.part, wished]
                // ---- with a room: Enter does what is offered where one stands, and the button of the text leads out of what lies flat to it ----
                let acted = 0
                const text = () => root.querySelector('.m-meet-bar [aria-label="The meeting as text"]')
                venue.room = {
                    state: {action: {label: "Go out", run: () => acted++}},
                    on: () => () => {},
                    cover() {},
                    setFlat() {},
                    turn: way => ways.push("turn " + way),
                    zoom: factor => ways.push("zoom " + factor.toFixed(2))
                }
                const ways = [],
                    press = () => (document.querySelectorAll(".m-meet-ways button").forEach(one => one.click()), ways.splice(0).join(", ")) // prettier-ignore
                venue.tell("room")
                await next()
                looked.keys = [scope, areOn(), keys.map(({keys, label}) => keys + (label ? "" : "*")).join(" ")]
                for (const {run} of keys) run()
                looked.byKey = ways.splice(0).join(", ")
                looked.byButton = press()
                // on a phone they are behind More, with what there is no room for
                root.style.width = "375px"
                const more = async () => {
                    for (let at = 0; at < 100 && !root.querySelector("[data-more]"); at++) await next()
                    return root.querySelector("[data-more]")
                }
                const button = await more()
                looked.narrow = [!!root.querySelector(".m-meet-ways"), !!root.querySelector('[aria-label="Call window"]')]
                button.click()
                for (let at = 0; at < 100 && !document.querySelector(".q-menu .m-meet-ways"); at++) await next()
                looked.behindMore = [press(), document.querySelector(".q-menu").textContent.includes("Call window")]
                button.click()
                root.style.width = ""
                document.activeElement.blur()
                for (const repeat of [false, true]) dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", cancelable: true, repeat})) // prettier-ignore
                await focused({what: "screen", opens: {flat: "video"}})
                await next()
                const pressed = [text().ariaPressed]
                looked.flat = [areOn(), !!root.querySelector(".m-meet-ways, [data-more]")]
                text().click()
                await next()
                pressed.push(text().ariaPressed, !!root.querySelector(".m-three-flat"), !!root.querySelector(".m-meet-text"))
                venue.room = null
                app.unmount()
                venue.meeting = null
                meeting.close()
                delete moqui.keymap
                Object.assign(state, {stage: {kind: null}, remotes: {}, recordingOf: {}})
                return {parts, before, flat, after, acted, pressed, where, looked, scopes: scopes.length}
            }, place)
        },
        then({parts, before, flat, after, acted, pressed, where, looked, scopes}) {
            assert.equal(where, "Counting house · Board room · Summit table")
            const WAYS = "turn -1, turn 1, zoom 1.40, zoom 0.71"
            assert.deepEqual(looked, {
                asText: [0, false],
                keys: ["Meeting", 7, "Enter Up q e - + =*"],
                byKey: WAYS + ", zoom 0.71",
                byButton: WAYS,
                narrow: [false, false],
                behindMore: [WAYS, true],
                flat: [0, false]
            })
            scopes == 0
            assert.deepEqual(parts, ["people", "order", "BO", "kept", "P"])
            assert.deepEqual(before, [false, {}])
            assert.deepEqual(flat, [true, "fiber_manual_record This meeting is being recorded.", false, [true, false, false], true]) // prettier-ignore
            assert.deepEqual(after, [false, false, "kept", {}])
            acted == 1
            assert.deepEqual(pressed, ["false", "true", false, true])
        }
    }
)

feature(
    "while another page lies over the meeting a line says that it is recorded or kept as text, which leads to one's answer; and that it begins is told there",
    {
        when() {
            return page.evaluate(async place => {
                const next = () => new Promise(done => setTimeout(done, 5)),
                    {threeVenue: venue} = moqui,
                    leg = callLegId => ({callLegId, status: "answered", type: "web"}),
                    line = () => {
                        const one = document.querySelector("[data-kept-over]")
                        return one && !one.hidden && one.matches("[data-no-analytics]") ? one.lastChild.textContent : ""
                    }
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                Object.assign(state, {current: null, captions: {}, recordingOf: {}, calls: {CALL: {participants: [{displayName: "Ann", userId: "ANN", inCall: true, legs: [leg("ME")]}]}}}) // prettier-ignore
                await venue.join(place)
                sent.length = 0
                venue.sync("/qapps/venue/ROOM")
                const said = [line()]
                // without a room too the page has a frame, beside which the way back stands
                venue.sync("/qapps/Comms/Home")
                said.push(line())
                const frame = document.body.className.split(" ").filter(name => /framed|returns/.test(name))
                state.recordingOf = {CALL: {recording: {state: "recording"}}}
                await next()
                said.push(line())
                state.captions = {transcript: {}}
                await next()
                said.push(line())
                document.querySelector("[data-kept-over]").click()
                venue.sync("/qapps/venue/ROOM")
                said.push(line())
                const root = document.getElementById("app"),
                    app = Vue.createApp(VenuePage, {named: {chatRoomId: "ROOM"}})
                app.config.warnHandler = () => {}
                app.use(Quasar)
                app.mount("#app")
                await next()
                const focused = document.activeElement.dataset.part
                app.unmount()
                venue.sync("/qapps/Comms/Home")
                const notices = sent.splice(0)
                venue.close()
                said.push(line())
                Object.assign(state, {current: null, captions: {}, recordingOf: {}})
                return {said, frame, focused, notices}
            }, place)
        },
        then({said, frame, focused, notices}) {
            const [RECORDED, KEPT] = ["This meeting is being recorded.", "What is said is kept as text."]
            assert.deepEqual(said, ["", "", RECORDED, `${RECORDED} ${KEPT}`, "", ""])
            assert.deepEqual(frame.sort(), ["m-page-framed", "m-three-returns"])
            focused == "kept"
            assert.deepEqual(notices, [`Weekly review: ${RECORDED}`, `Weekly review: ${RECORDED} ${KEPT}`])
        }
    }
)

feature(
    "who is in the meeting already is told by what: this tab before it was loaded again, which Not now takes out; another tab, beside which one may come in or whose place one may take; or a page that is gone",
    {
        when() {
            return page.evaluate(async place => {
                const leg = (callLegId, more = {}) => ({callLegId, tab: null, isLive: true, isHere: false, ...more}),
                    said = ({root}) => [...root.querySelectorAll(".m-meet-acts button")].map(({textContent}) => textContent.trim()).concat(root.querySelector(".m-meet-note").textContent.split(/[.,:]/)[0]), // prettier-ignore
                    inIt = legs => openView({...place, legs, people: [{name: "Ann", isMe: true}, {name: "Bo"}]})
                Object.assign(state, {current: null, calls: {}})
                const out = {}
                for (const [name, legs] of Object.entries({
                    here: [leg("OLD", {isHere: true})],
                    other: [leg("TAB1")],
                    others: [leg("TAB1", {tab: "a3f2"}), leg("TAB2", {tab: "9b7e"})],
                    gone: [leg("OLD", {isLive: false})],
                    none: []
                })) {
                    sent.length = 0
                    const view = await inIt(legs),
                        bar = [...state.lobbies]
                    out[name] = {said: said(view), bar}
                    await view.press("Not now")
                    view.end()
                    out[name].left = sent.filter(([url]) => /leaveCall/.test(url)).map(([, params]) => params)
                    out[name].after = state.lobbies.length
                }
                // ---- what they choose is asked for, and the fifth is told why not ----
                const chosen = async (text, answer) => {
                    asked.length = 0
                    Object.assign(state, {current: null})
                    Object.assign(answers, {join: answer, move: answer})
                    const view = await inIt([leg("TAB1")])
                    await view.press(text)
                    await new Promise(done => setTimeout(done, 5))
                    const {told, root} = view,
                        trouble = root.querySelector(".m-meet-join > [role=alert]")?.textContent ?? null
                    view.end()
                    moqui.threeVenue.close()
                    return [asked.at(-1), told.join(), trouble]
                }
                const IN = {callSessionId: "CALL", callLegId: "ME"}
                out.chosen = [await chosen("Come in here too", IN), await chosen("Move the meeting here", IN), await chosen("Come in here too", {reasonCode: "tooManyTabs", errors: "Four"})] // prettier-ignore
                Object.assign(state, {current: null})
                // ---- which tab this is goes in the request, and in no address ----
                moqui.tab = {id: "a3f20b11c9d8", label: "a3f2"}
                sent.length = requests.length = 0
                await readPlace({chatRoomId: "ROOM"})
                delete moqui.tab
                out.asks = [requests[0], sent[0][1]]
                return out
            }, place)
        },
        then({here, other, others, gone, none, chosen, asks}) {
            assert.deepEqual(here, {said: ["Go in again", "Not now", "You are still in this meeting from before this page was loaded again"], bar: ["CALL"], left: [{callSessionId: "CALL", callLegId: "OLD"}], after: 0}) // prettier-ignore
            const ELSEWHERE = "You are in this meeting already"
            assert.deepEqual(other, {said: ["Come in here too", "Move the meeting here", "Not now", ELSEWHERE], bar: ["CALL"], left: [], after: 0}) // prettier-ignore
            assert.deepEqual(others.said, ["Come in here too", "Move here from tab a3f2", "Move here from tab 9b7e", "Not now", ELSEWHERE]) // prettier-ignore
            assert.deepEqual([gone.said, gone.left], [["Join", "Not now", ELSEWHERE], []])
            assert.deepEqual(none.said, ["Join", "Not now", "Until you join nobody in the meeting is told"])
            assert.deepEqual(chosen, [
                [["join", "CALL", "/apps/venue", true, false], "joined", null],
                [["move", "CALL", "/apps/venue", true, false, "TAB1"], "joined", null],
                [["join", "CALL", "/apps/venue", true, false], "", "You are in this meeting in four tabs already. Leave it in one of them first, or move it here."] // prettier-ignore
            ])
            assert.deepEqual(asks, ["/apps/venue/place", {chatRoomId: "ROOM", tab: "a3f20b11c9d8"}])
        }
    }
)

feature(
    "each house has room for a meeting door that one can walk to, apart from its own; to who may not join it is a shut door with no more than Meeting room on it",
    {
        when() {
            return page.evaluate(() => {
                const {readLayout, walkGrid, reachFrom} = layout,
                    town = readLayout(plan),
                    grid = walkGrid(town),
                    reach = reachFrom(grid, town.anchors.find(({id}) => id === "gate").at),
                    placed = doors.placeDoors(
                        town,
                        grid,
                        plan.houses.map(({id}) => ({house: id}))
                    )
                const faults = placed.filter(({house, goal, at}) => {
                    const {step} = town.houseOf(house),
                        [column, row] = grid.cellOf(goal)
                    return !(reach[row * grid.columns + column] >= 0) || Math.hypot(goal[0] - step[0], goal[1] - step[1]) < 1.5 || Math.hypot(at[0] - goal[0], at[1] - goal[1]) > 2 // prettier-ignore
                })
                const told = {callSessionId: "CALL", inCount: 2, title: "Weekly review", house: "scales"},
                    said = ({names, isOn, isTheirs, title}) => ({names, isOn, isTheirs, title})
                return {count: [placed.length, plan.houses.length], faults: faults.map(({house}) => house), others: said(doors.describe(told)), theirs: said(doors.describe({...told, chatRoomId: "ROOM"}, moqui.t))} // prettier-ignore
            })
        },
        then({count, faults, others, theirs}) {
            count[0] === count[1]
            assert.deepEqual(faults, [])
            assert.deepEqual(others, {names: ["Meeting room"], isOn: false, isTheirs: false, title: ""})
            assert.deepEqual(theirs, {names: ["Weekly review", "In session, 2 inside"], isOn: true, isTheirs: true, title: "Weekly review"}) // prettier-ignore
        }
    }
)

feature(
    "who leaves is back where they came from, but not on the page of the call they left, which asks to join it; both forms of its address are the meeting's page; and a call made one with another is said to go on",
    {
        when() {
            return page.evaluate(async place => {
                const {threeVenue: venue} = moqui,
                    went = [],
                    tick = () => new Promise(done => setTimeout(done, 5)),
                    history = [],
                    shell = {currentLinkUrl: "/qapps/Comms/Home", linkBasePath: "/qapps", setUrl: url => went.push(url), addUrlListener() {}, urlListeners: [], get navHistoryList() { return history.map(pathWithParams => ({pathWithParams})) }} // prettier-ignore
                moqui.webrootVue = shell
                Object.assign(answers, {join: {callSessionId: "CALL", callLegId: "ME"}})
                Object.assign(state, {current: null, mergedTo: {}, calls: {CALL: {participants: []}}})
                const inAndOut = async (from, out) => {
                    history.splice(0, 9, from)
                    await venue.join({...place, chatUrl: "/qapps/Comms/Chat?chatRoomId=ROOM"})
                    went.length = 0
                    venue.framed = false
                    await out()
                    await tick()
                    return went.splice(0)
                }
                const leave = () => venue.leave(),
                    CALL = "/qapps/Comms/Calls/Call?callSessionId="
                const back = [await inAndOut(CALL + "CALL", leave), await inAndOut(CALL + "OTHER", leave), await inAndOut("/qapps/village/Town", leave)] // prettier-ignore
                // by the red button of the call's own window, which is the call's to do
                back.push(await inAndOut("/qapps/village/Town", async () => (moqui.call.left.add("CALL"), (state.current = null))))
                moqui.call.left.clear()
                // ---- where it is, by either form ----
                await inAndOut("/qapps/village/Town", async () => {})
                const isOver = ["/qapps/venue/ROOM", "/qapps/venue?chatRoomId=ROOM", "/apps/venue/ROOM", "/qapps/venue?chatRoomId=OTHER", "/qapps/venue", "/qapps/Comms/Home"].map(url => (venue.sync(url), venue.framed)) // prettier-ignore
                shell.currentLinkUrl = "/qapps/Comms/Home"
                venue.show()
                const shown = went.splice(0)
                // ---- its call becomes part of another ----
                const root = document.getElementById("app"),
                    app = Vue.createApp(VenuePage, {named: {chatRoomId: "ROOM"}})
                app.config.warnHandler = () => {}
                app.use(Quasar)
                app.mount("#app")
                await tick()
                venue.sync("/qapps/venue?chatRoomId=ROOM")
                state.mergedTo.CALL = "OTHER"
                state.current = "OTHER"
                await tick()
                const said = root.querySelector("[role=alert]")?.textContent
                app.unmount()
                Object.assign(state, {current: null, mergedTo: {}})
                delete moqui.webrootVue
                return {back, isOver, shown, said}
            }, place)
        },
        then({back, isOver, shown, said}) {
            assert.deepEqual(back, [["/qapps/Comms/Chat?chatRoomId=ROOM"], ["/qapps/Comms/Calls/Call?callSessionId=OTHER"], ["/qapps/village/Town"], ["/qapps/village/Town"]]) // prettier-ignore
            assert.deepEqual(isOver, [false, false, false, true, true, true])
            assert.deepEqual(shown, ["/qapps/venue?chatRoomId=ROOM"])
            assert.match(said || "", /made one with another call, which goes on, and you are in it/)
        }
    }
)

feature(
    "the door of the room is offered once they have been away from it, and a place of it while the meeting has something there, which opens as by a click",
    {
        when() {
            return page.evaluate(async () => {
                const [{VenueWorld}, {Inside}] = await Promise.all(["venue-world.mjs", "inside.mjs"].map(name => import(js + name))),
                    opened = [],
                    meeting = {people: [], stage: {kind: "none"}, event: null, notes: null, board: null},
                    room = {portalOf: () => ({id: "door", to: "exterior", at: [0, 0]}), stationOf: id => ({id, title: id}), zoneOf: () => null, counters: []} // prettier-ignore
                const world = Object.assign(Object.create(VenueWorld.prototype), {meeting, state: {}, tell() {}, others: {people: {}}, host: {open: what => opened.push(what)}}) // prettier-ignore
                const offered = (portal, station) => {
                    Object.assign(world.state, {portal, station})
                    Inside.prototype.offer.call({village: world, room, isShut: () => false})
                    return world.state.action?.label || ""
                }
                const door = [offered("door", null), offered(null, null), offered("door", null)]
                const PLACES = ["screen", "board", "order", "agenda", "notes", "scribe"],
                    all = () => PLACES.map(id => offered(null, id)),
                    none = all()
                Object.assign(meeting, {people: [{legId: "BO", hand: 1}], stage: {kind: "video"}, event: {url: "/e"}, notes: {url: "/n"}, board: {url: "/b"}, isKept: true}) // prettier-ignore
                const some = all()
                for (const id of PLACES) offered(null, id), world.act()
                return {door, none, some, opened: opened.map(({opens}) => Object.entries(opens || {}).join())}
            })
        },
        then({door, none, some, opened}) {
            assert.deepEqual(door, ["", "", "Go out"])
            assert.deepEqual(none, ["", "", "", "", "", ""])
            assert.deepEqual(some, ["Look at what is shown", "Open the board", "See who speaks next", "Open the agenda", "Open the notes", "See what is kept of the meeting"]) // prettier-ignore
            assert.deepEqual(opened, ["flat,video", "url,/b", "list,order", "url,/e", "url,/n", ""])
        }
    }
)

feature("who knocked and is let into the chat room is told so and has the door at once; K knocks at a door as Enter does", {
    when() {
        return page.evaluate(async () => {
            const {MeetingDoors, knockOf} = await import(js + "meeting-doors.mjs"),
                {request} = moqui,
                reads = []
            let hear = null,
                isMember = false
            moqui.webrootVue = {notificationClient: {registerListener: (topic, listener) => ((hear = {topic, listener}), () => (hear = null))}} // prettier-ignore
            moqui.request = async url => {
                reads.push(url.split("/").pop())
                return {json: /knock$/.test(url) ? {text: "You knock."} : {doors: [{house: "scales", ...(isMember ? {chatRoomId: "ROOM", title: "Weekly review"} : {})}]}} // prettier-ignore
            }
            sent.length = 0
            const at = new MeetingDoors({three: {townUrl: () => "/t"}, shell: {}})
            at.show = () => {}
            const settle = ms => new Promise(done => setTimeout(done, ms))
            await at.load()
            await at.knock({house: "scales"})
            await at.load()
            const {topic} = hear
            hear.listener({message: JSON.stringify({kind: "room", action: "settings"})})
            isMember = true
            for (let push = 0; push < 2; push++) hear.listener({message: JSON.stringify({kind: "room", action: "joined", chatRoomId: "ROOM"})}) // prettier-ignore
            await settle(450)
            at.close()
            const keys = [{kind: "knock"}, {kind: "closed", second: {kind: "ring"}}, {kind: "open"}, null].map(
                action => knockOf(action)?.kind || ""
            )
            Object.assign(moqui, {request})
            delete moqui.webrootVue
            return {topic, reads, said: sent.splice(0), isHeard: !!hear, keys}
        })
    },
    then({topic, reads, said, isHeard, keys}) {
        topic == "chatUser:ANN"
        assert.deepEqual(reads, ["meetings", "knock", "meetings"])
        assert.deepEqual(said, ["You knock.", "You can go in now: Weekly review"])
        isHeard == false
        assert.deepEqual(keys, ["knock", "ring", "", ""])
    }
})

feature(
    "Join in 3D is offered at a call whose room meets in 3D for this user, which is asked once, and not at one that ended or in that meeting itself",
    {
        when() {
            return page.evaluate(async js => {
                const {request, threeVenue} = moqui,
                    [answered, offers] = [[], {}]
                Object.assign(moqui, {
                    qvt: {registerLate() {}},
                    ext: {offer: (name, test) => (offers[name] = test)},
                    request: async url => (
                        answered.push(url), {json: {roomCallList: url.endsWith("=ROOM") ? [{chatRoomId: "ROOM"}] : []}}
                    )
                })
                const script = Object.assign(document.createElement("script"), {src: js + "three-view.js"})
                await new Promise(done => ((script.onload = done), document.head.append(script)))
                const isOffered = offers["three.joinMeeting"],
                    items = [{chatRoomId: "ROOM"}, {chatRoomId: "PLAIN"}, {chatRoomId: "ROOM", status: "ended"}, {}],
                    all = () => items.map(isOffered)
                const first = all()
                await new Promise(done => setTimeout(done))
                const then = all()
                const inside = ["ROOM", "OTHER"].map(chatRoomId => {
                    moqui.threeVenue = {isOn: true, meeting: {place: {chatRoomId}}}
                    return isOffered(items[0])
                })
                Object.assign(moqui, {request, threeVenue})
                delete moqui.qvt
                delete moqui.ext
                return {first, then, inside, answered}
            }, AT + "screen/threestatic/js/")
        },
        then({first, then, inside, answered}) {
            assert.deepEqual(first, [false, false, false, false])
            assert.deepEqual(then, [true, false, false, false])
            assert.deepEqual(inside, [false, true])
            assert.deepEqual(
                answered,
                ["ROOM", "PLAIN"].map(id => "/apps/venue/roomCalls?chatRoomIdList=" + id)
            )
        }
    }
)

feature("an address of the venue is of one meeting, as the server has it: a longer one, or one that says two, is of none", {
    when() {
        return page.evaluate(() => ({named: ["", "/", "/A", "/A/?callSessionId=C", "?chatRoomId=A", "?callSessionId=C", "/A%2FB", "/A?chatRoomId=A", "/A/x", "/A?chatRoomId=B", "/%"].map(rest => Object.entries(namedBy("https://town.example/qapps/venue" + rest)).join(" "))})) // prettier-ignore
    },
    then({named}) {
        const [A, C, NONE] = ["chatRoomId,A", "callSessionId,C", "isMissing,true"]
        assert.deepEqual(named, ["", "", A, `${A} ${C}`, A, C, "chatRoomId,A/B", A, NONE, NONE, NONE])
    }
})
