// Two people in the town who talk, each in a browser of their own with Chromium's made-up microphone, over the server's own media. What is measured is what
// comes out of the listener's connection: the packets the server sent it, and the sound of them as loud as the page plays it. In the streets a voice fades with
// the distance; through a door and from the front of a house to its back comes nothing; the microphone is off behind each door and on again only by a press; a page
// that somebody changed is given nothing by it; a block, a call that rings, to be seen nowhere and another tab of one's own each end it; and once they are gone
// nothing of it is in the database, the server's log in it included. Who may hear whom is the server's (voice_tests.rs of mr-moqui), what a page makes of
// it VillagePeople's and WebrootVoice's (test/client).
//   target/release/moqui test-client mr-three --acceptance --serve --spec TwoVoices
const WALKER = {username: "new.walker", userId: "THREE_NEW_WALKER"},
    HIRE = {username: "new.hire", userId: "THREE_NEW_HIRE"},
    PROBLEMS = /userPhoto\?userId=|GPU stall|GL Driver/,
    // long enough for the server's turn and the round trip after it, and for a voice that would come to be heard
    LET_GO = 700,
    LISTENED = 1200
let admin, walker, hire, before, ringing
const lines = []
spec({
    requires: ["rtc"],
    stepwise: true,
    timeout: 60,
    setupSpec() {
        admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        walker = come(WALKER)
        hire = come(HIRE)
        before = {traces: traces(), calls: calls()}
        for (const page of [walker, hire]) isThere(page)
        for (const page of [walker, hire]) page.waitFor(() => moqui.three.village.presence.people[0]?.name)
    }
})

/** A page of the town. Every connection it makes is kept in `pcs`, whoever in the page makes it; and its microphone is taken as it is, as all made-up ones
 *  peep alike, which the browser would take for the echo of the voice it plays. */
function come({username}) {
    const page = browser.newPage({user: username, viewport: {width: 1000, height: 700}, timeout: 30})
    page.allowProblems(PROBLEMS)
    page.addInitScript(`window.pcs = []; {
        const Made = RTCPeerConnection, {mediaDevices} = navigator, {getUserMedia} = mediaDevices || {}
        window.RTCPeerConnection = class extends Made {constructor(...of) {super(...of); pcs.push(this)}}
        if (getUserMedia) mediaDevices.getUserMedia = ({audio, ...of}) => getUserMedia.call(mediaDevices, {...of, audio: audio && {echoCancellation: false, noiseSuppression: false, autoGainControl: false}})
    }`)
    page.goto("/qapps/village/Town")
    page.waitFor(() => window.moqui && moqui.three && moqui.three.village && document.querySelector(".m-three-hud.is-ready"))
    page.evaluate(() => moqui.three.village.setStill(true))
    return page
}
/** Once there are voices for it. What the server tells it of them is kept in `told`. */
function isThere(page) {
    page.evaluate(() => {
        const {village} = moqui.three
        window.told = []
        village.presence.client.registerListener("ALL", message => message.room === "voice" && told.push(message))
        return village.setShown("all")
    })
    page.waitFor(() => moqui.three.village.presence.state === "in" && moqui.three.village.voices.isOffered)
}
function rowsOf(sqlText) {
    const {errors, results = []} = admin.post("/apps/tools/Sql/run", {form: {sqlText, limit: 5000}}).json(),
        [{records, error} = {}] = results
    if (errors || error) throw new Error(errors || error)
    return records
}

const {traces, control, left} = new Function("rowsOf", files.read("test/acceptance/client/Traces.js"))(rowsOf)
/** What the call that rings and the block leave, as any call and block do. */
const OF_CALL_AND_BLOCK = ["call_participant", "call_user_log", "chat_room_member", "chat_user_change"].map(
    name => "public." + name
)
/** How many rows the calls have, without those of the one that rings here. */
function calls(but = "none") {
    const legs = `SELECT call_leg_id FROM call_leg WHERE call_session_id = '${but}'`,
        [row] = rowsOf(`SELECT ${["session", "participant", "leg"].map(name => `(SELECT count(*) FROM call_${name} WHERE call_session_id <> '${but}')`)},
            (SELECT count(*) FROM call_connection WHERE call_leg_id NOT IN (${legs}))`) // prettier-ignore
    return row.map(Number)
}

// ---- what is heard ----

/** What each page hears in a while: {packets, level}, the voices the server sends it, and how loud they come out, by the page's own volume. */
function heard(pages, ms = LISTENED) {
    const read = page =>
            page.evaluate(async () => {
                const all = {}
                for (const [n, pc] of pcs.entries())
                    if (pc.signalingState !== "closed")
                        for (const {type, kind, id, packetsReceived, totalAudioEnergy} of (await pc.getStats()).values())
                            if (type === "inbound-rtp" && kind === "audio") all[n + id] = [packetsReceived, totalAudioEnergy]
                return all
            }),
        first = pages.map(read)
    sleep(ms)
    return pages.map((page, n) => {
        const grown = Object.entries(read(page)).map(([id, now]) => now.map((part, at) => part - (first[n][id]?.[at] || 0))),
            [packets, energy] = [0, 1].map(at => grown.reduce((sum, one) => sum + one[at], 0))
        return {packets, level: Math.round(1000 * Math.sqrt((energy * 1000) / ms)) / 1000}
    })
}
/** After what was just done, once the server had its turn. */
function heardThen(pages = [walker, hire]) {
    sleep(LET_GO)
    return heard(pages)
}
/** The names of the lines a page had, which nobody but the page is to know. */
const linesOf = page => page.evaluate(() => [...new Set(told.map(({line}) => line).filter(Boolean))])
const NOTHING = {packets: 0, level: 0}
/** Voices that come and are played: the made-up microphone peeps twice a second, from a hundredth to two thirds of full loudness. */
const isHeard = ({packets, level}) => packets > 10 && level > 0.01

// ---- what they do ----

const stateOf = page => page.evaluate(() => ({...moqui.three.village.voices.state}))
const isOpen = page => stateOf(page).mic
const stands = (page, at) => page.evaluate(at => void moqui.three.village.walker.stand(at, 0), at)
/** Once the page draws the other where they went, about half a second after: by that it sets how loud they are. */
const isDrawnAt = (page, z) =>
    page.waitFor(
        `(({others, presence: {people: [one]}}) => Math.abs((others.placeOf(one.id) || {}).z - ${z}) < 0.2)(moqui.three.village)`,
        {timeout: 5}
    )
const listens = page =>
    page.waitFor(() => moqui.three.village.voices.state.listen && moqui.three.village.voices.state.state === "on")
/** The key, which turns the microphone on where it is off. */
function speaks(page) {
    page.keyboard.press("v")
    page.waitFor(() => moqui.three.village.voices.state.mic)
}
/** Through the door of a house, or out of it; `door` is when that was by the page's own time, and `atDoor` what the page had of the microphone then. */
function goes(page, house) {
    page.evaluate(house => {
        const {village} = moqui.three
        window.door = window.pressed = 0
        const end = village.on((_, what) => {
            if (what !== "space") return
            end()
            const {mic, micWhy} = village.voices.state
            Object.assign(window, {door: performance.now(), atDoor: [mic, micWhy]})
        })
        window.addEventListener("keydown", () => (window.pressed = performance.now()), {once: true, capture: true})
        if (house) village.goIn(house)
        else village.goOut()
    }, house)
    page.waitFor(() => window.door)
}

feature(
    "in the streets a voice comes to who listens once the microphone is on, which the panel says before both switches, and fades with the distance",
    {
        when() {
            stands(walker, [0, 10])
            stands(hire, [0, 12])
            const panels = [walker, hire].map(page => {
                page.locator(".m-three-talk").click()
                return page.waitFor(() => {
                    const [words, ...switches] = document.querySelectorAll(
                        ".m-three-talking .m-three-heed, .m-three-talking [role=switch]"
                    )
                    return switches.length === 2 && [words.textContent.startsWith("Anybody in this place can hear you"), ...switches.map(one => one.ariaChecked)] // prettier-ignore
                })
            })
            const quiet = [walker, hire].map(page => page.evaluate(() => pcs.length))
            walker.locator("[data-switch=listen]").click()
            listens(walker)
            const still = heard([walker])[0]
            hire.locator("[data-switch=speak]").click()
            hire.waitFor(() => moqui.three.village.voices.state.mic)
            walker.waitFor(
                () => moqui.three.village.presence.people[0].speaks && moqui.three.village.voices.state.slots.some(Boolean)
            )
            const [near, own] = heardThen(),
                at = z => (stands(hire, [0, z]), isDrawnAt(walker, z), heardThen([walker])[0]),
                [middle, far, back] = [19, 27, 12].map(at)
            const signs = [walker, hire].map(page =>
                    page.evaluate(() => moqui.three.village.presence.people.map(({hears, speaks}) => [!!hears, !!speaks])[0])
                ),
                line = hire.evaluate(() => [...document.querySelectorAll(".m-three-mic > span")].at(-1).textContent)
            for (const page of [walker, hire]) page.keyboard.press("Escape")
            hire.evaluate(() => void moqui.three.village.voices.listen(true))
            listens(hire)
            speaks(walker)
            return {panels, quiet, still, near, own, middle, far, back, signs, line, both: heardThen()}
        },
        then({panels, quiet, still, near, own, middle, far, back, signs, line, both}) {
            assert.deepEqual(panels, [[true, "false", "false"], [true, "false", "false"]]) // prettier-ignore
            assert.deepEqual([quiet, still], [[0, 0], NOTHING])
            near.packets > 10
            near.level > 0.05
            // who listens to nobody has the microphone on all the same
            assert.deepEqual(own, NOTHING)
            // a quarter as loud at nine metres; from fifteen it still comes, as the panel says, and is not heard
            middle.level < near.level * 0.7
            middle.level > near.level * 0.03
            far.packets > 10
            far.level < near.level * 0.02
            back.level > middle.level
            assert.deepEqual(signs, [[false, true], [true, false]]) // prettier-ignore
            line == "Your microphone is on. Anybody in the streets can hear you."
            both.every(isHeard)
        }
    }
)

feature("a page that was changed is not heard without its microphone, and does nothing with the line of another", {
    when() {
        hire.keyboard.press("v")
        hire.waitFor(() => !moqui.three.village.voices.state.mic)
        const sent = () => hire.evaluate(async () => [...(await pcs.at(-1).getStats()).values()].find(({type}) => type === "outbound-rtp").packetsSent) // prettier-ignore
        hire.evaluate(async () => {
            window.own = (await navigator.mediaDevices.getUserMedia({audio: true})).getTracks()[0]
            await pcs.at(-1).getSenders()[0].replaceTrack(own)
        })
        const first = sent(),
            [unheard] = heardThen([walker]),
            said = sent() - first
        hire.evaluate(async () => {
            await pcs.at(-1).getSenders()[0].replaceTrack(null)
            own.stop()
        })
        const line = walker.evaluate(() => told.findLast(one => one.line).line)
        const answers = hire.evaluate(async line => {
            const {client} = moqui.three.village.presence,
                from = told.length
            for (const more of [{do: "again"}, {do: "candidate", candidate: "candidate:1 1 udp 1 127.0.0.1 9 typ host"}, ...["begin", "restart"].map(what => ({do: what, sdp: pcs.at(-1).localDescription.sdp}))]) client.send({room: "voice", ...more, line}) // prettier-ignore
            await new Promise(done => setTimeout(done, 500))
            return told.slice(from).map(({error, answer}) => error || !!answer)
        }, line)
        speaks(hire)
        return {said, unheard, answers, both: heardThen(), lines: walker.evaluate(() => pcs.length)}
    },
    then({said, unheard, answers, both, lines}) {
        said > 10
        assert.deepEqual(unheard, NOTHING)
        assert.deepEqual(answers, ["unknown", "unknown", "unknown", "unknown"])
        both.every(isHeard)
        lines == 1
    }
})

feature(
    "nothing is heard through a door, behind which the microphone is on only by a press, also one within the first second; nor from the front to the back",
    {
        when() {
            // where there is ground in the back, and beside no bay
            const behind = [8, 6.5],
                out = {}
            goes(walker, "counting")
            walker.keyboard.press("v")
            out.door = walker.waitFor(() => moqui.three.village.voices.state.mic && [...atDoor, pressed - door])
            out.through = heardThen()
            // the other comes after her, and presses nothing
            goes(hire, "counting")
            hire.waitFor(() => moqui.three.village.presence.people[0]?.name)
            listens(hire)
            out.came = heardThen()
            out.off = isOpen(hire)
            speaks(hire)
            out.front = heardThen()
            // a second socket of her tab goes to the back: then the first hears the front no more, and is not heard there
            walker.evaluate(async at => {
                const other = (window.other = new WebSocket(location.origin.replace("http", "ws") + "/notws")),
                    // the server knows the family by its first member
                    say = frame => other.send(JSON.stringify({room: "join", ...frame})),
                    {ownTab: tab} = moqui.three.village.presence
                window.others = []
                other.addEventListener("message", ({data}) => others.push(JSON.parse(data)))
                await new Promise(done => other.addEventListener("open", done))
                say({place: "three/counting", at, turn: 0, no: 1, tab})
                say({room: "voice", do: "want", listen: true, no: 1})
            }, behind)
            out.twice = heardThen()
            out.first = stateOf(walker)
            out.second = walker.waitFor(() => others.findLast(({room, state}) => room === "voice" && state === "on")?.line)
            lines.push(out.second)
            walker.evaluate(() => other.close())
            listens(walker)
            speaks(walker)
            out.again = heardThen()
            stands(walker, behind)
            walker.waitFor(() => !moqui.three.village.voices.state.mic)
            listens(walker)
            speaks(walker)
            out.apart = heardThen()
            out.mics = [walker, hire].map(isOpen)
            stands(walker, [9.6, 13.8])
            walker.waitFor(() => !moqui.three.village.voices.state.mic)
            listens(walker)
            speaks(walker)
            return out
        },
        then({door, through, came, off, front, twice, first, second, again, apart, mics}) {
            assert.deepEqual(door.slice(0, 2), [false, "door"])
            door[2] < 1000
            assert.deepEqual(through, [NOTHING, NOTHING])
            // hers is on, the other one is not
            assert.deepEqual([came[0], off], [NOTHING, false])
            isHeard(came[1])
            front.every(isHeard)
            assert.deepEqual(twice, [NOTHING, NOTHING])
            assert.deepEqual([first.state, first.why, first.mic], ["wait", "notShown", false])
            !!second
            again.every(isHeard)
            assert.deepEqual(
                [apart, mics],
                [
                    [NOTHING, NOTHING],
                    [true, true]
                ]
            )
        }
    }
)

feature("a line that breaks comes back with the microphone as it was, and without it where it was turned off meanwhile", {
    when() {
        const breaks = () => {
            walker.evaluate(() => void ((window.from = told.length), pcs.at(-1).close()))
            return walker.waitFor(() => moqui.three.village.voices.state.isReturning && [...document.querySelectorAll(".m-three-mic > span")].at(-1).textContent) // prettier-ignore
        }
        const back = () => walker.waitFor(() => told.slice(from).some(one => one.is === "connected"))
        const line = breaks()
        back()
        walker.waitFor(() => moqui.three.village.voices.state.mic)
        const both = heardThen()
        breaks()
        walker.locator(".m-three-mic button").click()
        back()
        const [hers, theirs] = heardThen()
        return {
            line,
            both,
            hers,
            theirs,
            state: stateOf(walker),
            said: walker.evaluate(() => told.slice(from).some(({mic}) => mic))
        }
    },
    then({line, both, hers, theirs, state, said}) {
        line == "The connection was lost. Your microphone goes on again by itself if it is back within ten seconds."
        both.every(isHeard)
        isHeard(hers)
        assert.deepEqual([theirs, state.state, state.mic, said], [NOTHING, "on", false, false])
    }
})

feature("a block is silence for both; and who is to be seen nowhere has no line, and is given none by a script", {
    when() {
        speaks(walker)
        const block = what => walker.evaluate(([what, userId]) => moqui.request("/apps/Comms/Chat/" + what, {method: "POST", params: {userId}}).then(({json}) => json), [what, HIRE.userId]) // prettier-ignore
        block("blockUser")
        const blocked = heardThen(),
            mics = [walker, hire].map(isOpen)
        block("unblockUser")
        walker.waitFor(() => moqui.three.village.voices.state.slots.some(Boolean))
        const again = heardThen()
        hire.evaluate(() => moqui.three.village.setShown("none"))
        const none = heardThen(),
            // somebody not shown who asks for the place and a line by a script
            script = ws.connect("/notws", {session: session({user: HIRE.username})}),
            told = []
        script.send(JSON.stringify({room: "join", place: "three/counting", at: [9, 13], turn: 0, no: 1}))
        script.send(JSON.stringify({room: "voice", do: "want", listen: true, no: 1}))
        for (const until = Date.now() + 2500; Date.now() < until; ) {
            const text = script.receive({timeout: 0.5})
            if (text) told.push(JSON.parse(text))
        }
        script.close()
        // the line of who is in no place any more is kept for ten seconds, for the next door
        hire.waitFor(() => pcs.every(({signalingState}) => signalingState === "closed"), {timeout: 12})
        hire.evaluate(() => moqui.three.village.setShown("all"))
        listens(hire)
        const off = isOpen(hire)
        return {blocked, mics, again, none, states: told.filter(({room}) => room === "voice").map(({state, why, line}) => [state, why, line || ""]), off} // prettier-ignore
    },
    then({blocked, mics, again, none, states, off}) {
        assert.deepEqual(
            [blocked, mics],
            [
                [NOTHING, NOTHING],
                [true, true]
            ]
        )
        again.every(isHeard)
        assert.deepEqual(none, [NOTHING, NOTHING])
        assert.deepEqual(states.at(-1), ["wait", "notShown", ""])
        states.every(([, , line]) => !line)
        off == false
    }
})

feature("another tab of one's own is silent here, takes the microphone from this one, and is heard by the others", {
    when() {
        for (const page of [walker, hire]) goes(page, "")
        stands(walker, [0, 10])
        stands(hire, [0, 12])
        listens(walker)
        speaks(walker)
        const second = come(WALKER)
        stands(second, [0, 11])
        isThere(second)
        second.evaluate(() => void moqui.three.village.voices.speak(true))
        second.waitFor(() => moqui.three.village.voices.state.mic)
        walker.waitFor(() => !moqui.three.village.voices.state.mic)
        const why = stateOf(walker).micWhy,
            [hers, theirs] = heardThen(),
            own = walker.evaluate(() => moqui.three.village.presence.people.filter(one => one.own).map(one => !!one.speaks))
        lines.push(...linesOf(second))
        second.close()
        return {why, hers, theirs, own}
    },
    then({why, hers, theirs, own}) {
        why == "elsewhere"
        assert.deepEqual(hers, NOTHING)
        isHeard(theirs)
        assert.deepEqual(own, [true])
    }
})

feature(
    "an app over the town turns the microphone off and leaves the voices of the others; a look at a meeting and a call that rings end both, and only listening comes back",
    {
        when() {
            speaks(walker)
            speaks(hire)
            walker.evaluate(() => void moqui.three.village.openApp("counting"))
            walker.waitFor(() => moqui.three.village.state.screenOpen && !moqui.three.village.voices.state.mic)
            stands(
                hire,
                walker.evaluate(() => moqui.three.village.walker.goal)
            )
            const app = heardThen()
            walker.evaluate(() => void history.back())
            walker.waitFor(() => !moqui.three.village.state.screenOpen && document.querySelector(".m-three-talk")?.offsetParent)
            speaks(walker)
            // she looks in at the meeting behind a door of the town, and turns away
            walker.evaluate(() => {
                const {meetings} = moqui.three.village
                void meetings.look(meetings.placed.find(({isTheirs}) => isTheirs))
            })
            walker.waitFor(() => moqui.three.village.voices.state.why === "rest" && document.querySelector(".m-three-meeting"))
            const looks = heardThen()
            walker.keyboard.press("Escape")
            listens(walker)
            // while a dialog fades the shell keeps the keys of the page
            walker.waitFor(() => !document.querySelector(".q-dialog"))
            const turned = isOpen(walker)
            speaks(walker)
            // from somebody who is not in the town
            const {callSessionId, errors} = admin.post("/apps/BasicComms/Calls/startCall", {form: {calleeUserIdList: WALKER.userId, video: false}}).json() // prettier-ignore
            if (!callSessionId) throw new Error(errors)
            walker.waitFor(() => moqui.call.state.ringing.length > 0)
            ringing = callSessionId
            const rings = heardThen(),
                during = stateOf(walker)
            walker.evaluate(id => moqui.call.decline(id), callSessionId)
            walker.waitFor(() => !moqui.call.state.ringing.length)
            listens(walker)
            walker.waitFor(() => moqui.three.village.voices.state.slots.some(Boolean))
            return {app, looks, turned, rings, during, after: heardThen(), off: isOpen(walker)}
        },
        then({app, looks, turned, rings, during, after, off}) {
            isHeard(app[0])
            assert.deepEqual(app[1], NOTHING)
            assert.deepEqual([looks, turned], [[NOTHING, NOTHING], false])
            assert.deepEqual([rings, during.state, during.why, during.mic], [[NOTHING, NOTHING], "wait", "call", false])
            isHeard(after[0])
            assert.deepEqual([after[1], off], [NOTHING, false])
        }
    }
)

feature("once they are gone nothing of it is kept: no call, no line, no place and nobody who talked", {
    when() {
        lines.push(...[walker, hire].flatMap(linesOf))
        for (const page of [walker, hire]) page.close()
        // the log comes to its table a moment later
        sleep(3000)
        return {
            lines: new Set(lines).size,
            control: control(WALKER.userId),
            left: left(before.traces, {words: [...new Set(lines)], of: OF_CALL_AND_BLOCK}),
            calls: [before.calls, calls(ringing)]
        }
    },
    then({lines, control, left, calls}) {
        lines > 5
        assert.deepEqual(control, [1, 2, 2])
        assert.deepEqual(left, {place: [], where: [], grown: [], words: [], hasLog: true})
        assert.deepEqual(calls[1], calls[0])
    }
})
