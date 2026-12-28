// A meeting in 3D as a page has it, over a made-up call and with no server: the view before it, which asks for no device and tells nobody; how it is
// joined; what is read of the call for the room and the text (meeting.mjs); and the meeting doors of the town with what each says (meeting-doors.mjs).
// Two browsers in a real one are the acceptance suite's.
const AT = "/files/component/mr-three/"
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent('<!doctype html><html><body><div id="app"></div></body></html>')
        for (const src of ["/libs/vue/vue.global.prod.js", "/libs/quasar/quasar.umd.prod.js"]) page.addScript(src)
        page.evaluate(async at => {
            const asked = [],
                devices = [],
                state = Vue.reactive({current: null, legId: null, calls: {}, remotes: {}, stage: {kind: null}, recordingOf: {}, captions: {}, roomCalls: {}, settings: {}, speaker: null}) // prettier-ignore
            /** What a room's call answers, by the method: changed by what is tried. */
            const answers = {}
            const answered =
                name =>
                (id, how = {}) => {
                    asked.push([name, typeof id === "object" ? id.chatRoomId : id, how.through, how.listenOnly, !!how.stream])
                    const {callSessionId = null, callLegId = null, ...refusal} = answers[name] || {}
                    if (callLegId)
                        Object.assign(state, {current: callSessionId, legId: callLegId, phase: "connected", listenOnly: true})
                    return Promise.resolve({callSessionId, callLegId, ...refusal})
                }
            const call = {
                ...{state, me: "ANN", startCall: answered("start"), joinCall: answered("join")},
                request: name => (asked.push([name]), Promise.resolve({})),
                watchRooms: () => () => {},
                constraints: () => ({audio: true, video: true}),
                isScreenLeg: legId => legId === "SCREEN",
                isBrowserLeg: () => false,
                nameOf: () => "Bo",
                loadRecording: () => {},
                loadCaptions: () => {},
                leave: () => Promise.resolve((state.current = null))
            }
            const requests = []
            window.moqui = {call, t: (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ""), request: url => (requests.push(url), Promise.resolve({json: {}}))} // prettier-ignore
            Object.defineProperty(navigator, "mediaDevices", {value: {getUserMedia: async wanted => (devices.push(Object.keys(wanted).filter(kind => wanted[kind]).join()), (window.camera = document.createElement("canvas").captureStream())), enumerateDevices: async () => []}}) // prettier-ignore
            const js = at + "screen/threestatic/js/",
                [{Meeting}, {JoinView}, doors, layout, plan] = await Promise.all([
                    import(js + "meeting.mjs"),
                    import(js + "venue-page.mjs"),
                    import(js + "pure/meeting-doors.mjs"),
                    import(js + "pure/layout.mjs"),
                    fetch(at + "mod/millrace/world/exterior.json").then(answer => answer.json())
                ])
            Object.assign(window, {asked, devices, requests, answers, state, Meeting, JoinView, doors, layout, plan})
        }, AT)
    }
})
const place = {
    chatRoomId: "ROOM",
    title: "Weekly review",
    text: "In session, 1 inside",
    people: [{name: "Bo"}],
    callSessionId: "CALL"
}

feature(
    "before the meeting nothing is joined, nobody told and no device asked for; one is asked for as it is turned on, and is off again with Not now",
    {
        when() {
            return page.evaluate(async place => {
                const told = [],
                    next = () => new Promise(done => setTimeout(done)),
                    app = Vue.createApp(JoinView, {
                        given: place,
                        onClose: () => told.push("close"),
                        onJoined: () => told.push("joined")
                    })
                app.use(Quasar)
                app.mount("#app")
                await next()
                const root = document.getElementById("app"),
                button = text => [...root.querySelectorAll("button")].find(one => one.textContent.includes(text)),
                text = root.textContent,
                before = {asked: asked.length, devices: devices.length, current: state.current, requests: requests.filter(url => !/recordingState|captionState/.test(url)).length} // prettier-ignore
                button("Camera off").click()
                await next()
                const turned = [...devices, camera.getTracks()[0].readyState]
                button("Not now").click()
                await next()
                app.unmount()
                return {text, before, turned, told, after: [asked.length, state.current, camera.getTracks()[0].readyState]}
            }, place)
        },
        then({text, before, turned, told, after}) {
            ;["Weekly review", "In session, 1 inside", "Bo", "Microphone off", "Camera off", "Join", "Not now"]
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
                    full: await run({join: {reasonCode: "callFull"}})
                }
            }, place)
        },
        then({joins, begins, second, full}) {
            const join = ["join", "CALL", "/apps/venue", true, false],
                start = ["start", "ROOM", "/apps/venue", true, false]
            assert.deepEqual(joins, {asked: [["callState"], join], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(begins, {asked: [start], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(second, {asked: [start, ["callState"], join], said: "", isLive: true, id: "CALL"})
            assert.deepEqual(full, {asked: [["callState"], join], said: "The meeting is full.", isLive: false, id: null})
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
                meeting.figureOf = ({userId, isMe}) => (isMe ? "me" : userId === "BO" ? 7 : null)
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
                await shows({kind: "follow", callLegId: "BO"})
                const heard = told.length
                state.current = null
                await Vue.nextTick()
                const out = {
                    people,
                    kinds,
                    isHeard: heard > 0,
                    last: told.at(-1),
                    why: meeting.why,
                    left: [meeting.isLive, meeting.people.length]
                }
                meeting.close()
                return out
            }, place)
        },
        then({people, kinds, isHeard, last, why, left}) {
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
            isHeard === true
            last === "over" && why === "ended"
            assert.deepEqual(left, [false, 0])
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
