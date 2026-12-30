// The page's side of the people in a place (js/presence.mjs, choice.mjs, pure/tracks.mjs) over a socket and a clock that are made up here: what it says of where the
// person is and when it says nothing, what it does with each frame of the server's, where somebody is between two reports; and "Who is here"
// (seen.mjs); and talking to who is near (voices.mjs, talk-page.mjs, pure/earshot.mjs, and its mark over a page, hud.mjs) with a moqui.voice that is made up: the real one is webroot's
// WebrootVoice. That the village says so as its person goes through a door is VillageRooms', and who is told of whom the server's own tests'.
const JS = "/files/component/mr-three/screen/threestatic/js/"
let page
spec({
    server: false,
    timeout: 30,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body><div id='app'></div></body></html>")
        page.addScript("/libs/vue/vue.global.prod.js")
        page.evaluate(async js => {
            window.moqui = {t: (text, values = {}) => text.replace(/##\w+$/, "").replace(/\{(\w+)\}/g, (_, name) => values[name])}
            const [{Presence, followSession}, seen, {People, nameOf, offersFor}, {Voices}, talking, people, earshot, hud, {Reader}] = await Promise.all(["presence", "seen", "pure/people", "voices", "talk-page", "people-page", "pure/earshot", "hud", "reader"].map(name => import(js + name + ".mjs"))) // prettier-ignore
            Object.assign(window, {followSession, Reader, seen, People, nameOf, offersFor, Voices, talking, people, earshot, hud})
            // someone at a page: `sent` is what it said since it was last asked, `pass` lets time go by as the page's timer does. `kept` is what
            // the server has of their choice, and `asks` what it was asked about that: it comes to one, and answers it, with `answer`
            window.someone = (choice, place = "street") => {
                const listeners = {},
                    states = [],
                    it = {open: true, time: 1000, said: [], events: [], at: [1.234, -5], heading: -Math.PI / 2, gait: 0, kept: choice, asks: [], chat: undefined, doc: Object.assign(new EventTarget(), {hidden: false})} // prettier-ignore
                it.client = {
                    isOpen: () => it.open,
                    send: frame => it.said.push(frame),
                    registerListener: (topic, hear) => ((listeners[topic] = hear), () => delete listeners[topic]),
                    onState: hear => (states.push(hear), () => states.splice(0))
                }
                const keep = value => new Promise((done, fail) => it.asks.push({value, done, fail}))
                it.presence = new Presence({client: it.client, choice, keep, chatStatus: () => it.chat, now: () => it.time, doc: it.doc, spot: () => ({at: it.at, heading: it.heading, gait: it.gait})}) // prettier-ignore
                clearInterval(it.presence.timer)
                it.presence.on(({type, why}) => it.events.push(why === undefined ? type : type + " " + why))
                Object.assign(it, {
                    answer: async (index = 0, isLost = false) => {
                        const [{value, done, fail}] = it.asks.splice(index, 1)
                        if (isLost) fail(new Error("Lost"))
                        else done((it.kept = value || it.kept))
                        for (let turn = 0; turn < 10; turn++) await null
                    },
                    tell: message => listeners.ALL(message),
                    connect: open => ((it.open = open), states.forEach(hear => hear(open ? "open" : "closed"))),
                    pass: (time, step = 200) => {
                        for (const end = it.time + time; it.time < end; ) {
                            it.time += step
                            it.presence.tick()
                        }
                    },
                    sent: () => it.said.splice(0),
                    kinds: () => it.said.splice(0).map(({room, place, no}) => [room, place, no].filter(Boolean).join(" ")),
                    joined: (more = {}) =>
                        it.tell({room: "joined", place: "three/" + it.presence.wanted, no: it.presence.number, me: 9, full: ["street"], veiled: [], shown: true, people: [], ...more}) // prettier-ignore
                })
                it.presence.enter(place)
                return it
            }
        }, JS)
    },
    cleanupSpec() {
        page.close()
    }
})

feature(
    "a page says where its person is only where they chose to be seen, while it is looked at and connected; the last choice holds, in whatever order the server gets two and tells of them, and nowhere holds at once",
    {
        when() {
            return {is: {...page.evaluate(says), tabs: page.evaluate(tabsOf)}, choice: page.evaluate(choosing)}
        },
        then({is, choice: {late, word, lost, missed, why, work, gone, worn}}) {
            assert.deepEqual(is.chosen, [0, 0, 1, 0, 1])
            // metres to the centimetre and whole degrees, and no word of who they are; the family is the first member
            assert.deepEqual(is.join, [{room: "join", place: "three/street", at: [1.23, -5], turn: 270, no: 1}])
            assert.deepEqual(is.ownKeys, ["room"])
            assert.deepEqual(is.tabs, ["a3f20b11c9d8", null])
            assert.deepEqual(is.first, [])
            assert.deepEqual([is.early, is.walks], [0, [{room: "at", at: [2, 3], turn: 270, gait: 1}]])
            assert.deepEqual([is.quiet, is.beat], [0, 1])
            assert.deepEqual(is.door, ["leave", "join three/counting 2"])
            assert.deepEqual([is.lost, is.back], [["away", 0, []], ["join three/counting 5"]])
            assert.deepEqual([is.behind, is.gone, is.still, is.seen], [[], ["leave"], [], ["join three/counting 6"]])
            assert.deepEqual(is.after, {
                gone: ["in", 1, "again"],
                full: ["in", 0, "again"],
                elsewhere: ["in", 0, "refused: Another tab of yours took the place of this one"],
                refused: ["in", 0, "refused"],
                off: ["in", 0, "refused"]
            })
            assert.deepEqual(is.signedIn, [
                [0, "closed,new,off", "join three/street 2", 0, "off"],
                [0, "closed,new,off", "", 0, "off"]
            ])
            assert.deepEqual(is.reads, [false, 1])
            assert.deepEqual([is.other, is.invisible, is.visible], [[], ["leave", "join three/street 2"], ["join three/street 3"]]) // prettier-ignore
            // what the others see of them is asked for anew, once for each change, and nobody is told that they went meanwhile
            assert.deepEqual(is.anew, [["join three/street 4"], [], ["join three/street 5"], ["in", 1, true], [true, 0]])
            is.away == "Not connected. Trying again."
            is.words == "Your chat status is invisible, so nobody sees you and you see nobody."
            assert.deepEqual(is.none, [["leave"], "off", false, "Nobody sees you here, so you see nobody."])
            assert.deepEqual(is.closed, [["leave"], 4, []])
            // each time what holds here, what the server has, and what it is asked: a choice, or "?" for the one it has
            assert.deepEqual(late, ["none//all,none", "none/all/?,?", "none/none/", []])
            assert.deepEqual(word, ["none/none/", [], "none/none/", "all/all/", ["join three/street 1"]])
            assert.deepEqual(lost, ["lost", "none/all/", ["leave"], "none/all/none", "none/none/", [], "lost", "none/none/"])
            assert.deepEqual(missed, [["join three/street 2"], ["leave"], "none/none/"])
            assert.deepEqual(why, [
                ["Nobody sees you here, so you see nobody.", false],
                ["Your chat status is invisible, so nobody sees you and you see nobody.", true]
            ])
            assert.deepEqual(work, [
                [["leave"], "Nobody sees you here, so you see nobody.", ["join 30,30"]],
                [["at 30,30"], "Nobody else is here", []]
            ])
            assert.deepEqual(gone, [false, true, false, 0])
            assert.deepEqual(worn, [["join three/street 2"], [], ["join three/street 3"], [{hat: "straw", hair: "gray"}, {}]]) // prettier-ignore
        }
    }
)

/** The tab a page says it is in: the webroot's own id of it, and none where the page has none. */
function tabsOf() {
    const said = () => someone("all").sent()[0].tab ?? null
    moqui.tab = {id: "a3f20b11c9d8", label: "a3f2"}
    const out = [said()]
    delete moqui.tab
    return [...out, said()]
}

/** What a page says as its person walks, goes through doors and looks away, and as the connection and the choice come and go. */
function says() {
    const kindsOf = (choice, place) => someone(choice, place).kinds().length,
                chosen = [["", "street"], ["none", "street"], ["town", "street"], ["town", "counting"], ["all", "counting"]].map(each => kindsOf(...each)) // prettier-ignore
    // walking, standing, and the last step told
    const ann = someone("all"),
        join = ann.sent()
    ann.joined()
    ann.pass(200)
    const first = ann.sent()
    ann.at = [2, 2]
    ann.pass(100, 100)
    ann.sent()
    ann.at = [2, 3]
    ann.gait = 1
    ann.pass(100, 100)
    const early = ann.sent().length
    ann.pass(100, 100)
    const walks = ann.sent()
    ann.pass(19800)
    const quiet = ann.sent().length
    ann.pass(400)
    const beat = ann.sent().length
    // through a door, and into the same room made again
    ann.presence.enter("counting")
    ann.presence.enter("counting")
    const door = ann.kinds()
    ann.joined()
    // the connection is lost and comes back: nothing waits for it meanwhile
    ann.presence.byId.set(4, {id: 4})
    ann.connect(false)
    ann.pass(400)
    ann.presence.enter("street")
    ann.presence.enter("counting")
    const lost = [ann.presence.state, ann.presence.people.length, ann.kinds()]
    ann.connect(true)
    const back = ann.kinds()
    ann.joined()
    // in a tab behind for a moment, for long, and looked at again
    ann.doc.hidden = true
    ann.pass(59000)
    const behind = ann.kinds().filter(kind => kind !== "at")
    ann.pass(4000)
    const gone = ann.kinds().filter(kind => kind !== "at")
    ann.connect(true)
    const still = ann.kinds()
    ann.doc.hidden = false
    ann.doc.dispatchEvent(new Event("visibilitychange"))
    const seen = ann.kinds()
    // what the server ends: after a while again, or never by itself
    const after = Object.fromEntries(
        ["gone", "full", "elsewhere", "refused", "off"].map(why => {
            const one = someone("all")
            one.joined()
            one.sent()
            one.tell({room: "left", place: "three/barn", why})
            const isStill = one.presence.state
            one.tell({room: "left", place: "three/street", why})
            one.pass(3000)
            const soon = one.kinds().length
            one.pass(120000, 1000)
            one.connect(true)
            const [told] = window.seen.whoIn("street", one.presence).notes,
                state = one.presence.state + (why === "elsewhere" ? ": " + told.split(",")[0] : "")
            return [why, [isStill, soon, one.kinds().length ? "again" : state]]
        })
    )
    // their session ended, and they sign in again: one new connection, by which they are asked for once; and not where another tab of theirs has the place
    const signedIn = ["refused", "elsewhere"].map(why => {
        const one = someone("all"),
            made = []
        let sees
        Object.assign(one.client, {webSocket: {close: () => made.push("closed")}, wake: () => made.push("new")})
        const off = window.followSession(one.presence, {$watch: (_, hear) => ((sees = hear), () => made.push("off"))})
        one.joined()
        one.sent()
        one.tell({room: "left", place: "three/street", why})
        one.connect(false)
        one.pass(60000, 1000)
        const before = one.kinds().length
        sees("another")
        one.connect(true)
        const asked = one.kinds().join()
        one.joined()
        one.connect(false)
        one.connect(true)
        one.sent()
        // and somebody else, who does not stand here
        sees("")
        one.connect(true)
        one.pass(3000)
        off()
        return [before, made.join(), asked, one.kinds().filter(kind => kind !== "leave").length, one.presence.state]
    })
    // what waits is asked for again too, and not for somebody else
    const reads = (() => {
        const {hidden} = document,
            log = []
        let sees
        const reader = new window.Reader({$watch: (of, hear) => (/Token/.test(of) && (sees = hear), () => {})})
        Object.assign(reader, {isThere: true, ask: () => (log.push("asked"), new Promise(() => {})), due: Date.now() + 60000})
        sees("another")
        sees("")
        reader.due = 0
        reader.goOn()
        return [hidden, log.length]
    })()
    // another choice on another page of theirs, and invisible in the chat, which is not told of somebody else's
    const bob = someone("all")
    bob.joined()
    bob.sent()
    bob.tell({topic: "userStatus", message: JSON.stringify({userId: "X", status: "invisible"})})
    const other = bob.kinds()
    bob.tell({topic: "userStatus", message: JSON.stringify({self: true, status: "invisible"})})
    const invisible = bob.kinds()
    bob.joined({shown: false})
    const words = seen_(bob)
    bob.tell({topic: "userStatus", message: {self: true, status: "away"}})
    const visible = bob.kinds(),
        call = {topic: "userStatus", message: {self: true, status: "away", presence: "active", inCall: true}},
        zoe = {id: 5, name: "Zoe"}
    bob.joined({people: [zoe]})
    bob.tell({room: "snap", place: "three/street", at: [[5, 0, 0, 0, 0]]})
    const had = bob.events.length,
        anew = [call, call].map(message => (bob.tell(message), bob.kinds()))
    bob.presence.choose("town")
    anew.push(bob.kinds(), [bob.presence.state, bob.presence.people.length, !!bob.presence.at(5)])
    bob.joined({people: [zoe]})
    anew.push([!!bob.presence.at(5), bob.events.slice(had).filter(event => event.startsWith("left")).length])
    bob.connect(false)
    const away = seen_(bob)
    bob.connect(true)
    bob.joined()
    bob.sent()
    bob.tell({topic: "ThreeSeen", message: {shown: "none", figure: {}}})
    bob.pass(1000)
    const none = [bob.kinds(), bob.presence.state, bob.presence.say("wave"), seen_(bob)]
    ann.presence.close()
    const closed = [ann.kinds(), ann.presence.offs.length]
    ann.presence.enter("street")
    closed.push(ann.kinds())
    return {chosen, join, first, early, walks, quiet, beat, door, lost, back, behind, gone, still, seen, after, signedIn, reads, other, invisible, words, visible, anew, away, none, closed, ownKeys: join.map(frame => Object.keys(frame)[0])} // prettier-ignore

    function seen_({presence}) {
        return window.seen.whoIn("street", presence).notes.join()
    }
}

/** Choices that come through late, in another order or not at all, and what is made of each. */
async function choosing() {
    const told = (one, shown) => one.tell({topic: "ThreeSeen", message: {shown}}),
        is = one => [one.presence.choice, one.kept, one.asks.map(({value}) => value || "?").join()].join("/"),
        inside = choice => {
            const one = someone(choice)
            one.joined()
            one.sent()
            return one
        },
        seen = {}
    // the first of two comes to the server last
    const ann = someone("")
    const both = [ann.presence.kept.set("all"), ann.presence.kept.set("none")]
    seen.late = [is(ann)]
    await ann.answer(1)
    told(ann, "none")
    await ann.answer()
    told(ann, "all")
    await Promise.all(both)
    seen.late.push(is(ann))
    while (ann.asks.length) await ann.answer()
    seen.late.push(is(ann), ann.kinds())
    // word of an earlier choice comes after the last one was kept, and one of a later choice from another page
    ann.kept = "none"
    told(ann, "all")
    await ann.answer()
    seen.word = [is(ann), ann.kinds()]
    // and what was asked for before that choice, as the town itself
    ann.presence.kept.take("all", ann.time - 1)
    seen.word.push(is(ann))
    ann.kept = "all"
    told(ann, "all")
    await ann.answer()
    seen.word.push(is(ann), ann.kinds())
    // nowhere did not come through: it holds here, and is sent again with the next connection
    const bob = inside("all"),
        lost = bob.presence.kept.set("none").catch(() => "lost")
    await bob.answer(0, true)
    seen.lost = [await lost, is(bob), bob.kinds()]
    bob.connect(false)
    bob.connect(true)
    await bob.answer()
    seen.lost.push(is(bob))
    await bob.answer()
    seen.lost.push(is(bob), bob.kinds())
    // more than nowhere is not: what held before holds
    const more = bob.presence.kept.set("all").catch(() => "lost")
    await bob.answer(0, true)
    seen.lost.push(await more, is(bob))
    // chosen on another page while this one was not connected
    const cam = inside("all")
    cam.connect(false)
    cam.kept = "none"
    cam.connect(true)
    seen.missed = [cam.kinds()]
    await cam.answer()
    seen.missed.push(cam.kinds(), is(cam))
    // not shown, and why, as far as the page knows
    const why = [undefined, "invisible"].map(chat => {
        const one = someone("all")
        one.chat = chat
        one.joined({shown: false})
        const {notes, isChosen} = window.seen.whoIn("street", one.presence)
        return [notes.join(), isChosen]
    })
    // at the house of an app that is open: in the streets alone they are not there meanwhile
    const work = ["town", "all"].map(choice => {
        const one = inside(choice)
        one.presence.work(true)
        one.at = [30, 30]
        one.pass(1000)
        const open = one.sent().map(({room, at}) => room + (at ? " " + at : "")),
            words = window.seen.whoIn("street", one.presence).notes.join()
        one.presence.work(false)
        return [open, words, one.sent().map(({room, at}) => room + " " + at)]
    })
    // who was there before the server's answer was another, or went, is nowhere any more
    const dan = inside("all"),
        {presence} = dan,
        place = "three/street"
    dan.tell({room: "people", place, in: [{id: 5, name: "Zoe"}, {id: 6, name: "Lea"}]}) // prettier-ignore
    dan.tell({room: "snap", place, at: [[5, 0, 0, 0, 0], [6, 0, 0, 0, 0]], veiled: [[70, 1, 1, 0]]}) // prettier-ignore
    dan.tell({room: "people", place, in: [], out: [5]})
    const gone = [!!presence.at(5), !!presence.at(6)]
    dan.joined()
    gone.push(!!presence.at(6), presence.marks.length)
    // another look, chosen here or on another page: who sees them is told with a new join, but not of the same look
    const eve = inside("all"),
        looks = []
    eve.presence.on(({type, figure}) => type === "chosen" && looks.push(figure))
    eve.presence.wear({hat: "straw", hair: "gray"})
    const worn = [eve.kinds()]
    eve.tell({topic: "ThreeSeen", message: {shown: "all", figure: {hair: "gray", hat: "straw"}}})
    worn.push(eve.kinds())
    eve.tell({topic: "ThreeSeen", message: {shown: "all", figure: {}}})
    worn.push(eve.kinds(), looks)
    return {...seen, why, work, gone, worn}
}

feature(
    "whom the server tells of is there by name, goes with the next word, and walks between two reports; who is behind the glass is counted and no more",
    {
        when() {
            const even = page.evaluate(evenly),
                is = page.evaluate(async () => {
                    const ann = someone("all", "counting"),
                {presence} = ann,
                place = "three/counting",
                snap = (at, veiled = [], more = 0) => ann.tell({room: "snap", place, at, veiled, more}),
                at = id => { const spot = presence.at(id); return spot && [spot.x, spot.z, spot.turn, spot.gait].map(part => Math.round(part * 100) / 100) } // prettier-ignore
                    // an answer to an earlier join, and what is said of a place that was left
                    ann.joined({no: 0, people: [{id: 1, name: "Old"}]})
                    const old = [presence.state, presence.people.length]
                    ann.joined({
                        voice: true,
                        full: ["front"],
                        veiled: ["back"],
                        people: [{id: 5, name: "Zoe Ray", figure: {}, status: "busy", userId: "Z"}]
                    })
                    ann.tell({room: "people", place: "three/street", in: [{id: 2, name: "Elsewhere"}], out: [5]})
                    ann.tell({room: "people", place, in: [{id: 6, name: null, status: "available"}, {id: 5, name: "Zoe Ray", status: "away"}], out: []}) // prettier-ignore
                    snap([[5, 100, 0, 350, 0], [6, 0, 0, 0, 0]], [[70, 500, 100, 1]], 3) // prettier-ignore
                    const who = seen.whoIn("counting", presence),
                        marks = presence.marks,
                        elsewhere = seen.whoIn("street", presence).notes
                    // Zoe stood for long, sets out, and walks a meter in 200 ms; the shorter way round
                    ann.time += 5000
                    snap([[5, 200, 0, 10, 1]], [[70, 500, 100, 0]])
                    const steps = [0, 400, 500, 700, 1500].map(later => {
                        ann.time += later
                        const spot = at(5)
                        ann.time -= later
                        return spot
                    })
                    const moving = [presence.isMoving(), presence.isMoving(ann.time + 5000)]
                    const left = [at(6), presence.people.length, presence.more]
                    // farther than anybody goes: they are set down there
                    ann.time += 200
                    snap([[5, 4000, 0, 10, 0]])
                    ann.time += 400
                    const leap = [at(5)[0]]
                    ann.time += 200
                    leap.push(at(5)[0])
                    const words = []
                    presence.on(({type, ...said}) => type === "say" && words.push(said))
                    ann.tell({room: "say", place, from: 5, what: "point", to: null, at: [150, 250]})
                    ann.sent()
                    presence.say("wave", {to: 5})
                    const said = ann.sent()
                    // the same words on a page of text, as they come and go, and what a name holds is text
                    window.moqui.three = {listeners: new Set(), village: null}
                    // beside it what the town's page has of who can be talked to, for the same picture
                    const [hears, speaks] = [{hears: true}, {speaks: true}].map(earshot.signsOf),
                        zoe = {
                            id: 5,
                            name: "Zoe Ray",
                            status: null,
                            metres: 4,
                            way: "ahead",
                            signs: [...hears, ...speaks],
                            offers: []
                        },
                        note = "Your browser gives none.",
                        talk = {icon: "sym_o_hearing", label: "", where: "In the streets", count: "Others here: 1 listens", listen: {isOn: true, note: "You hear"}, mic: {isOn: false, note}, open: ""}, // prettier-ignore
                        pressed = []
                    const app = Vue.createApp({
                            components: {WhoIsHere: seen.WhoIsHere, TalkPanel: talking.TalkPanel, MicLine: talking.MicLine, PersonCard: people.PersonCard, PeopleList: people.PeopleList}, // prettier-ignore
                            data: () => ({zoe, talk, others: {all: [zoe], isHere: true, count: 1, text: "", choice: "all"}}),
                            methods: {press: what => pressed.push(what)},
                            template: `<who-is-here place='counting'/><talk-panel :talk='talk' has-keys @listen='press("listen")' @speak='press("speak")' @read='press("read")'/>
                                <person-card :person='zoe'/><people-list :others='others' text-href=''/><mic-line text='It is on.' @off='press("off")'/>`
                        }),
                        read = async () => (
                            await Vue.nextTick(),
                            document.querySelector(".m-three-present").innerText.split("\n").filter(Boolean).slice(1)
                        )
                    for (const name of ["q-icon", "q-btn"])
                        app.component(name, {props: ["name"], template: "<i :data-icon='name'></i>"})
                    app.mount("#app")
                    const plain = element => element.innerText.replace(/\s+/g, " ").trim(),
                        [panel, line] = [".m-three-talking", ".m-three-mic"].map(one => document.querySelector(one)),
                        switches = [...panel.querySelectorAll("[role=switch]")]
                    for (const button of [...switches, line.querySelector("button")]) button.click()
                    const spoken = {
                        // what stands before the first of the switches
                        before: plain(panel).slice(0, plain(panel).indexOf("Listen")),
                        switches: switches.map(one => [...["aria-labelledby", "aria-describedby"].map(name => document.getElementById(one.getAttribute(name)).innerText), one.getAttribute("aria-checked")].join(" | ")), // prettier-ignore
                        icons: new Set(switches.map(one => one.querySelector("i").dataset.icon)).size,
                        signs: [".m-three-person", ".m-three-folk li"].map(one => [...document.querySelectorAll(one + " [data-sign]")].map(sign => sign.querySelector("i").dataset.icon + " " + plain(sign)).join()), // prettier-ignore
                        pressed
                    }
                    const text = [await read()]
                    moqui.three.village = {presence}
                    moqui.three.listeners.forEach(listener => listener())
                    text.push(await read())
                    ann.tell({room: "people", place, in: [{id: 6, name: "<b>Lea</b>", status: "call"}], out: [5]})
                    snap([], [[70, 1, 1, 0], [71, 2, 2, 0]]) // prettier-ignore
                    text.push(await read())
                    presence.choose("town")
                    text.push(await read(), document.querySelector("#app a").getAttribute("href"))
                    app.unmount()
                    text.push(moqui.three.listeners.size)
                    // a visitor from outside: said to be one by whoever sees them, whatever they are called; and what is offered of them
                    const guests = [{id: 1, name: "Zoe Ray", outside: true, userId: "Z"}, {id: 2, name: null, outside: true}, {id: 3, name: "Bo", userId: "B"}], // prettier-ignore
                        there = new People(),
                        has = {hasChat: true, hasCall: true},
                        doneBy = how => [1, 3].map(id => offersFor(there.roster.get(id), {...has, ...how}).map(({what}) => what).join(" ")), // prettier-ignore
                        eve = someone("all")
                    there.hear({type: "joined", place: "three/street", me: 9, shown: true, outside: true, people: guests}, 0)
                    eve.joined({outside: true, name: "Eve Lind", voice: true, people: guests})
                    eve.sent()
                    // over their head a long name is cut, and what they are is not
                    document.head.insertAdjacentHTML("beforeend", "<link rel='stylesheet' href='/files/component/mr-three/screen/threestatic/css/three-hud.css'>")
                    await new Promise(done => (document.head.lastElementChild.onload = done))
                    const over = Vue.createApp({components: {PeopleNames: people.PeopleNames}, template: "<people-names :all='all'/>", data: () => ({all: [{id: 1, name: "x (visitor)", chosen: "Alexander ".repeat(6), signs: []}, {id: 3, name: "Bo", chosen: "", signs: []}]})}) // prettier-ignore
                    over.mount("#app")
                    const [long, short] = document.querySelectorAll(".m-three-who"),
                        mark = long.querySelector("b"),
                        [inner, outer] = [mark, long].map(element => element.getBoundingClientRect()),
                        label = [mark.textContent, inner.width > 20 && inner.right <= outer.right, outer.width < 200, short.textContent.trim()]
                    over.unmount()
                    const guest = {
                        label,
                        is: there.isOutside,
                        names: [...there.roster.values()].map(person => nameOf(person, moqui.t)),
                        here: seen.whoIn("street", eve.presence).people.map(({name}) => name),
                        offers: [doneBy({}), doneBy({isBehind: true}), doneBy({isVisit: true})],
                        // the server's `voice` is of the place
                        own: [eve.presence.outside, eve.presence.name, eve.presence.voice]
                    }
                    // their choice to be named, made on another page of theirs: the server is asked anew, once
                    guest.anew = [true, true, false].map(showsName => (eve.tell({topic: "ThreeSeen", message: {shown: "all", figure: {}, showsName}}), eve.kinds().length)) // prettier-ignore
                    // what they are offered and asked: no pointing, and their name only where one is recorded
                    const asks = [],
                        list = {all: [], isHere: true, count: 0, text: "", choice: "all"},
                        page = Vue.createApp({
                            components: {PeopleList: people.PeopleList, SeenAsk: seen.SeenAsk},
                            data: () => ({lists: [null, {name: "", isShown: false}, {name: "Eve Lind", isShown: false}].map(visit => ({...list, visit}))}), // prettier-ignore
                            methods: {ask: is => asks.push(is)},
                            template: `<div v-for='(one, at) in lists' :key='at' class='list'><people-list :others='one' text-href='' @name='ask'/></div>
                                <div class='list'><seen-ask/></div><div class='list'><seen-ask is-visit recorded-name='Eve Lind' @name='ask'/></div>`
                        })
                    for (const name of ["q-icon", "q-btn"]) page.component(name, {template: "<i></i>"})
                    page.mount("#app")
                    const lists = [...document.querySelectorAll(".list")]
                    guest.lists = lists.map(one => [/Point/, /mark of a visitor/, /Show my name to everybody: Eve Lind/, /No name is recorded/, /only if you share a chat/, /app/].map(what => (what.test(one.innerText) ? "x" : "-")).join("")) // prettier-ignore
                    for (const at of [2, 4]) lists[at].querySelector("[type=checkbox]").click()
                    guest.asks = [asks, lists[2].querySelector("[type=checkbox]").checked]
                    page.unmount()
                    return {guest, old, who, marks, elsewhere, steps, moving, left, leap, words, said, text, spoken, events: ann.events}
                })
            return {...is, even}
        },
        then(is) {
            assert.deepEqual(is.old, ["asked", 0])
            assert.deepEqual(is.who, {
                people: [
                    {id: 6, name: "Someone", state: ""},
                    {id: 5, name: "Zoe Ray", state: "Away"}
                ],
                notes: ["and 3 more", "Somebody is behind the glass"],
                isChosen: true
            })
            assert.deepEqual([is.marks, is.elsewhere], [[70], ["You are not in the streets now, so nobody sees you there and you see nobody."]]) // prettier-ignore
            // the half of a second they are drawn behind: standing, walking a half, nearly there, there, and no step on the spot
            assert.deepEqual(is.steps, [
                [1, 0, 6.11, 0],
                [1.5, 0, 6.28, 1],
                [1.75, 0, 6.37, 1],
                [2, 0, 0.17, 1],
                [2, 0, 0.17, 0]
            ])
            assert.deepEqual(
                [is.moving, is.left],
                [
                    [true, false],
                    [null, 2, 0]
                ]
            )
            assert.deepEqual(is.leap, [2, 40])
            // who walks 3.5 metres a second never stands for it, nor goes twice as fast
            assert.deepEqual(is.even, [0, 0, true])
            assert.deepEqual([is.words, is.said], [[{room: "say", place: "three/counting", from: 5, what: "point", to: null, at: [1.5, 2.5]}], [{room: "say", what: "wave", to: 5}]]) // prettier-ignore
            const TALK = "There is no sound to turn on here. In the town in 3D you can talk to who is near, under Talk."
            assert.deepEqual(is.text, [
                ["You are not in this house now, so nobody sees you there and you see nobody."],
                ["Someone", "Zoe RayAway", TALK],
                ["<b>Lea</b>In a call", "2 are behind the glass", TALK],
                ["Nobody sees you here, so you see nobody. Choose who sees you"],
                "/apps/village/Settings",
                0
            ])
            const {before, ...spoken} = is.spoken
            assert.ok(/^In the streets Anybody in this place can hear you, however far away they stand\. Distance only turns a voice down .* The server records nothing .* cannot keep anybody from recording at home\. For what is private, use a call or a meeting\. $/.test(before), before) // prettier-ignore
            assert.deepEqual(spoken, {
                switches: ["Listen | You hear | true", "Microphone | Your browser gives none. | false"],
                icons: 2,
                signs: Array(2).fill("sym_o_hearing listens,sym_o_mic microphone on"),
                pressed: ["read", "listen", "speak", "off"]
            })
            assert.deepEqual(is.guest, {
                label: ["(visitor)", true, true, "Bo"],
                is: true,
                names: ["Zoe Ray (visitor)", "Visitor", "Bo"],
                here: ["Bo", "Visitor", "Zoe Ray (visitor)"],
                offers: [
                    ["wave", "wave follow chat call"],
                    ["", "wave follow chat call"],
                    ["", ""]
                ],
                own: [true, "Eve Lind", false],
                anew: [1, 0, 1],
                // pointing, the mark, the box, why there is none, what staff read of visitors, and an app
                lists: ["x----x", "-x-x--", "-xx---", "----xx", "-xx---"],
                asks: [[true, true], false]
            })
            assert.deepEqual(is.events, ["joined", "people", "snap", "snap", "snap", "say", "people", "snap", "left ", "chosen"])
        }
    }
)

feature(
    "who is near is heard the nearer the louder, and nobody else; another part of the place is silent before the server is told of it; and what turned the microphone off is said, and no way back on is taken by itself",
    {
        when() {
            return page.evaluate(talkingTo)
        },
        then({
            curve,
            none,
            off,
            heard,
            held,
            idle,
            silent,
            crossed,
            unread,
            counted,
            turned,
            app,
            covered,
            refused,
            resting,
            lost,
            gone,
            nowhere,
            coming,
            over
        }) {
            assert.deepEqual(curve, [1, 1, 1, 0.25, 0, 0, 0])
            assert.deepEqual(none, [0, null, null])
            assert.deepEqual(off, [1, "sym_o_hearing_disabled", false, false, "In the Front office of the Counting house"])
            // three metres away, nine, one whose place nobody knows, one a metre away in the next room; and not one who is silent, nor another tab of theirs
            assert.deepEqual(heard, {5: 1, 6: 0.25, 7: 0, 8: 0})
            // with a page over the town they are where the presence has them, as nobody is drawn
            assert.deepEqual(held, {5: 0, 6: 0, 7: 0, 8: 0})
            assert.deepEqual(idle, [
                [true, 4],
                [false, {}],
                [false, {}]
            ])
            assert.deepEqual(silent, [
                "on",
                "sym_o_hearing_disabled",
                "Your browser plays nothing yet. Press anywhere on the page."
            ])
            assert.deepEqual(crossed, {
                order: ["hush", "at"],
                again: ["hush", "leave", "join"],
                said: "Your microphone went off as you came to another place.",
                panel: [
                    "In the Staff room of the Counting house",
                    true,
                    false,
                    "Your microphone went off as you came to another place."
                ]
            })
            assert.deepEqual(unread, ["", "Your microphone went off as this page was hidden."])
            counted == "Others here: 4 listen, 1 has the microphone on"
            assert.deepEqual(turned, [
                "Your microphone is on. Anybody in the streets can hear you.",
                "Your microphone is off",
                "sym_o_hearing",
                ""
            ])
            // the page says it itself, as the town's is not there
            assert.deepEqual(app, [["speak false"], "Your microphone went off as you opened a page.", true, "Nobody walks", ["Your microphone went off as you opened a page."]]) // prettier-ignore
            // while it lies over the town: that they hear is there for as long as they do, and ends by a press or by L, which a page may have for itself
            assert.deepEqual(covered, {
                there: "hearingYou hear who is near Stop L",
                waits: "hearing_disabledA call comes first. You hear who is near again when it is over. Stop L",
                keys: [["Village", "l"], true, false],
                pressed: [false, true, 0, "You hear nobody any more", "m-three-return"],
                byKey: [false, true],
                back: [true, 0],
                closed: 0
            })
            assert.deepEqual(refused, ["Turning on…", "Your browser does not let this page use the microphone. You can allow it in the browser's settings for this page.", true]) // prettier-ignore
            // also where they looked in at a meeting before there were voices
            assert.deepEqual(resting, ["rest true", "rest false", "rest true", "rest false"])
            // a line that was lost: it is said to come back, the switch and the line are there to turn it off, and what was written goes as it is on
            const RETURNS = "The connection was lost. Your microphone goes on again by itself if it is back within ten seconds."
            assert.deepEqual(lost, {
                said: [RETURNS, "Your microphone is on. Anybody in the streets can hear you."],
                panel: [true, RETURNS, RETURNS, "sym_o_mic"],
                off: ["speak false", "Your microphone is off", ""],
                late: "The connection was lost, and your microphone went off with it.",
                holds: [true, false]
            })
            // each reason in the words for one that was on, and for one that did not go on
            assert.deepEqual(gone, [
                ["Your microphone went off for a call.", "A call comes first, so your microphone stayed off."],
                ["Your microphone went off, as nobody sees you here.", "Who is not seen here is not heard, so your microphone stayed off."],
                ["Your microphone went off, as there is no sound where you are now.", "There is no sound where you are now, so your microphone stayed off."],
                ["Your microphone went off.", ""]
            ]) // prettier-ignore
            // before the server answers, and also as they turn invisible in the chat
            const STAYED = "Who is not seen here is not heard, so your microphone stayed off."
            assert.deepEqual(
                nowhere.map(([did, note]) => [did, note]),
                Array(2).fill([["leave", "hush notShown"], "Your microphone went off, as nobody sees you here."])
            )
            // the server says that there is no sound: for who chose it that is not why. As they are seen again nothing is left of it
            assert.deepEqual(
                nowhere.map(([, , ...more]) => more),
                [
                    ["Nobody sees you here, so you see nobody. Who is not seen here hears nobody and is not heard.", STAYED + " Choose under People who sees you.", "Nobody hears you"],
                    ["Your chat status is invisible, so nobody sees you and you see nobody. Who is not seen here hears nobody and is not heard.", STAYED, "Nobody hears you"]
                ]
            ) // prettier-ignore
            // who has only just come there, or is not connected, does not hide
            assert.deepEqual(coming, ["You have only just come here. In a moment you hear who is near.", "Not connected. Trying again."]) // prettier-ignore
            assert.deepEqual(over, [["close"], false, null])
        }
    }
)

/** Somebody in the front of a house with others about, and what they hear and are told as they go through doors and turn it on and off. */
async function talkingTo() {
    const ann = someone("all", "counting"),
        {presence} = ann,
        place = "three/counting",
        log = [],
        listeners = new Set(),
        state = {state: "off", why: "asked", listen: false, mic: false, micWhy: "", isSilent: false, slots: []},
        change = more => {
            const was = {...state}
            Object.assign(state, more)
            listeners.forEach(listener => listener(state, was))
        }
    let [volumes, answer, asked] = [null, null, 0]
    const voice = {
        state,
        on: listener => (listeners.add(listener), () => listeners.delete(listener)),
        volumes: given => void (volumes = given),
        hush: (why = "door") => (
            log.push(why === "door" ? "hush" : "hush " + why), state.mic && change({mic: false, micWhy: why})
        ),
        rest: is => log.push("rest " + is),
        close: () => log.push("close"),
        listen: async isOn => (change({listen: isOn, state: isOn ? "on" : "off", why: isOn ? "" : "asked"}), {ok: isOn, why: ""}),
        speak: isOn => {
            log.push("speak " + isOn)
            change(isOn ? {micWhy: ""} : {mic: false, micWhy: "", isReturning: false})
            return new Promise(done => (answer = why => (change({mic: !why}), done({ok: !why, why}))))
        }
    }
    window.moqui.voice = {open: () => voice}
    const rooms = [{id: "back", title: "Staff room"}, {id: "front", title: "Front office"}],
        told = [],
        others = {presence, people: new People(), unsaid: "", placeOf: id => drawn[id], tell: (text, {isTheirs, holds} = {}) => (told.push(text), (written = !!isTheirs), (stays = holds))}, // prettier-ignore
        // the front lies from z 11 on
        drawn = {5: {x: 3, z: 12}, 6: {x: 2, z: 12}, 8: {x: 0, z: 10.9}, 4: {x: 1, z: 12}, 10: {x: 1, z: 12}},
        village = {presence, others, walker: {at: [0, 12]}, world: {held: false}, working: null, tell() {},
            inside: {house: "counting", view: {title: "Counting house"}, room: {zones: rooms}, zoneAt: (room, [, z]) => rooms[z < 11 ? 0 : 1]}} // prettier-ignore
    let written = false,
        stays
    const settle = async () => {
        for (let turn = 0; turn < 10; turn++) await null
    }
    presence.on(frame => others.people.hear(frame, 0))
    const doc = {hidden: false},
        /** A page over the town, with what hud.mjs has beside it. */
        underPage = async () => {
            const hears = new Set(),
                scopes = [],
                own = [],
                three = {framed: true, village}
            Object.assign(village, {on: hear => (hears.add(hear), () => hears.delete(hear)), tell: what => hears.forEach(hear => hear(village, what))}) // prettier-ignore
            window.moqui.keymap = {
                screenBindings: () => own,
                registerScope: (...scope) => (scopes.push(scope), () => scopes.splice(scopes.indexOf(scope), 1))
            }
            const bar = hud.returnBar(three, {}),
                button = document.querySelector(".m-three-ear"),
                words = () => button.innerText.replace(/\s+/g, " ").trim(),
                out = {there: words()}
            change({state: "wait", why: "call"})
            out.waits = words()
            change({state: "on", why: ""})
            const [[scope, [key]]] = scopes
            out.keys = [[scope, key.keys], key.when()]
            own.push({keys: "l"})
            out.keys.push(key.when())
            button.focus()
            button.click()
            out.pressed = [state.listen, button.hidden, scopes.length, document.querySelector("[role=status]").textContent, document.activeElement.className] // prettier-ignore
            await voices.listen()
            scopes[0][1][0].run()
            out.byKey = [state.listen, button.hidden]
            await voices.listen()
            // the town's own page is there again
            three.framed = false
            bar.update()
            out.back = [button.hidden, scopes.length]
            bar.dispose()
            out.closed = document.querySelectorAll(".m-three-ear, .m-three-return, [role=status]").length
            Object.assign(village, {on: undefined, tell() {}})
            delete window.moqui.keymap
            return out
        },
        voices = (village.voices = new Voices(village, {load: async () => void asked++, doc})),
        read = () => talking.readTalk(village),
        seen = {curve: [0, 2, 3, 9, 15, 16, NaN].map(earshot.volumeAt)}
    presence.spot = () => (voices.look(), village.working || {at: village.walker.at, heading: 0, gait: 0})
    // no voices on this server, and then some
    voices.rest(true)
    ann.joined()
    await settle()
    seen.none = [asked, read()]
    const speaks = true,
        hears = true,
        people = [{id: 5, name: "Zoe", speaks, hears}, {id: 6, speaks}, {id: 7, speaks}, {id: 8, speaks}, {id: 4, hears}, {id: 10, speaks, hears, own: true}] // prettier-ignore
    ann.joined({voice: true, people})
    ann.joined({voice: true, people})
    await settle()
    const early = log.splice(0)
    voices.rest(false)
    early.push(...log.splice(0))
    const first = read()
    seen.off = [asked, first.icon, first.listen.isOn, first.mic.isOn, first.where]
    await voices.listen()
    const isRunning = () => !!voices.timer
    drawn[6].x = 9
    seen.idle = [[isRunning(), Object.keys(volumes).length]]
    ann.tell({room: "snap", place, at: [5, 6].map(id => [id, 4000, 1200, 0, 0]), veiled: [], more: 0})
    seen.heard = volumes
    village.world.held = true
    voices.turnUp()
    seen.held = volumes
    village.world.held = false
    // nobody has the microphone on any more; and somebody has, but the person does not listen
    ann.tell({room: "people", place, in: people.map(({speaks, ...one}) => one), out: []})
    seen.idle.push([isRunning(), volumes])
    await voices.listen(false)
    ann.tell({room: "people", place, in: people, out: []})
    seen.idle.push([isRunning(), volumes])
    await voices.listen()
    change({isSilent: true})
    seen.silent = [state.state, read().icon, read().listen.note]
    change({isSilent: false})
    // through the door to the back with the microphone on, and out to the street
    const turnOn = async why => {
        const done = voices.speak()
        answer(why)
        await done
    }
    await turnOn("")
    ann.sent()
    log.length = 0
    const send = ann.client.send
    ann.client.send = frame => log.push(frame.room)
    village.walker.at = [0, 9]
    ann.pass(400)
    await settle()
    const order = [...new Set(log.splice(0))],
        there = read()
    seen.crossed = {order, said: told.at(-1), panel: [there.where, there.listen.isOn, there.mic.isOn, there.mic.note]}
    await turnOn("")
    log.length = 0
    village.inside = null
    voices.look()
    presence.enter("street")
    seen.crossed.again = log.splice(0)
    ann.client.send = send
    ann.joined({voice: true, people: [...people, {id: 11, hears}, {id: 12, hears}].map(({speaks, ...one}) => ({...one, speaks: one.id === 6}))}) // prettier-ignore
    seen.counted = read().count
    // off while nobody looks at the page: they are told as they come back to it
    await turnOn("")
    doc.hidden = true
    told.length = 0
    change({mic: false, micWhy: "hidden"})
    await settle()
    seen.unread = [told.join()]
    doc.hidden = false
    voices.seen()
    seen.unread.push(told.join())
    await turnOn("")
    seen.turned = [told.at(-1)]
    await Promise.resolve(voices.speak(false))
    seen.turned.push(told.at(-1), read().icon, read().open)
    // a page over the town, and a browser that gives no microphone
    await turnOn("")
    others.unsaid = "Nobody walks"
    log.length = 0
    const notices = []
    window.moqui.notifyMessages = text => notices.push(text)
    voices.cover()
    seen.app = [log.splice(0), read().mic.note, read().listen.isOn, others.unsaid, notices]
    seen.covered = await underPage()
    const pressed = voices.speak()
    seen.refused = [read().mic.note]
    answer("refused")
    await pressed
    seen.refused.push(read().mic.note, written)
    log.length = 0
    voices.rest(true)
    voices.rest(false)
    seen.resting = [...early, ...log.splice(0)]
    // the line is lost and comes back; is lost and they turn it off; and is lost for good
    const lose = () => change({state: "wait", why: "later", mic: false, micWhy: "lost", isReturning: true})
    await turnOn("")
    told.length = 0
    lose()
    seen.lost = {panel: [read().mic.isOn, read().mic.note, read().open, read().icon]}
    change({state: "on", why: "", mic: true, micWhy: "", isReturning: false})
    seen.lost.said = told.splice(0)
    lose()
    log.length = 0
    voices.speak()
    seen.lost.off = [...log.splice(0), told.at(-1), read().open]
    await turnOn("")
    lose()
    change({isReturning: false})
    await settle()
    seen.lost.late = told.at(-1)
    const holds = stays
    seen.lost.holds = [holds()]
    change({state: "on", why: ""})
    await turnOn("")
    seen.lost.holds.push(holds())
    seen.gone = []
    for (const why of ["call", "notShown", "noSound", ""]) {
        change({mic: false, micWhy: why})
        await settle()
        const words = [read().mic.note]
        if (why) await turnOn(why)
        words.push(why && read().mic.note)
        seen.gone.push(words)
        await turnOn("")
    }
    // seen nowhere, by their choice and by their chat status
    seen.nowhere = []
    ann.client.send = frame => log.push(frame.room)
    for (const hide of [() => presence.choose("none"), () => presence.hearStatus({self: true, status: "invisible"})]) {
        log.length = 0
        hide()
        const did = log.slice(0, 2)
        await settle()
        const was = [did, read().mic.note]
        if (presence.choice === "all") ann.joined({voice: true, shown: false})
        change({state: "wait", why: "noSound"})
        await turnOn("later")
        was.push(read().listen.note, read().mic.note)
        presence.choose("all")
        presence.hearStatus({self: true, status: "available"})
        const coming = [read().listen.note]
        ann.connect(false)
        seen.coming ||= [...coming, read().listen.note]
        ann.connect(true)
        ann.joined({voice: true, people})
        change({state: "on", why: ""})
        seen.nowhere.push([...was, read().mic.note])
        await turnOn("")
    }
    ann.client.send = send
    log.length = 0
    // another server is there now, so there are no voices any more
    ann.joined({people})
    seen.none.push(read())
    voices.close()
    seen.over = [log.splice(0), isRunning(), read() && read().icon]
    return seen
}

/** Someone walks evenly for twenty seconds, as another page has it: the timer of the one and the turns of the server are both a few milliseconds early
 *  or late, and now and then the one is before the other. How many of the pictures have them stand, how many have them go twice as fast, and whether there were enough. */
function evenly() {
    const [bob, cy] = [someone("all", "counting"), someone("all", "counting")],
        place = "three/counting",
        late = [3, -7, 11, -2, 8, -12, 1, -4, 14, -9],
        speeds = []
    bob.joined()
    cy.joined({people: [{id: 9, name: "Bob"}]})
    bob.gait = 1
    let [beat, turn, spot, told, was] = [0, 0, null, null, null]
    for (let time = 0; time < 20000; time++) {
        bob.time = cy.time = 5000 + time
        bob.at = [0, (time * 3.5) / 1000]
        if (time === 200 * beat + 20 + late[beat % 10]) {
            beat++
            bob.presence.tick()
            spot =
                bob
                    .sent()
                    .filter(({room}) => room === "at")
                    .at(-1) || spot
        }
        if (time === 200 * turn + 22 + late[(turn * 3) % 7]) {
            turn++
            if (spot !== told) cy.tell({room: "snap", place, at: [[9, spot.at[0] * 100, spot.at[1] * 100, 0, 1]]})
            told = spot
        }
        if (time < 2000 || time % 16) continue
        const {z} = cy.presence.at(9)
        if (was !== null) speeds.push(((z - was) * 1000) / 16)
        was = z
    }
    return [speeds.filter(speed => speed < 0.5).length, speeds.filter(speed => speed > 7).length, speeds.length > 1000]
}
