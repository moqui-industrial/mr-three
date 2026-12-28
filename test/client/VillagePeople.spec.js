// The page's side of the people in a place (js/presence.mjs, choice.mjs, pure/tracks.mjs) over a socket and a clock that are made up here: what it says of where the
// person is and when it says nothing, what it does with each frame of the server's, where somebody is between two reports; and "Who is here"
// (seen.mjs). That the village says so as its person goes through a door is VillageRooms', and who is told of whom the server's own tests'.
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
            window.moqui = {t: (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name])}
            const [{Presence, tabOf}, seen] = await Promise.all(["presence", "seen"].map(name => import(js + name + ".mjs")))
            Object.assign(window, {seen, tabOf})
            // someone at a page: `sent` is what it said since it was last asked, `pass` lets time go by as the page's timer does. `kept` is what
            // the server has of their choice, and `asks` what it was asked about that: it comes to one, and answers it, with `answer`
            window.someone = (choice, place = "street", tab = "") => {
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
                it.presence = new Presence({client: it.client, choice, tab, keep, chatStatus: () => it.chat, now: () => it.time, doc: it.doc, spot: () => ({at: it.at, heading: it.heading, gait: it.gait})}) // prettier-ignore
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
            // the tab has an id that a page loaded again in it has too, and a copy of the tab has not
            assert.deepEqual(is.tabs, {
                join: "a3f20b11c9d8",
                isRandom: true,
                again: true,
                held: null,
                copy: false,
                back: null,
                late: false,
                odd: true,
                bare: true
            })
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

/** The id of a tab as its pages come and go. */
function tabsOf() {
    const storeOf = (kept = {}) => ({kept, getItem: key => kept[key] ?? null, setItem: (key, value) => (kept[key] = value), removeItem: key => delete kept[key]}), // prettier-ignore
        pageOf = sessionStorage => Object.assign(new EventTarget(), {sessionStorage}),
        TAB = "moqui.three.tab",
        [store, copied] = [storeOf(), storeOf()],
        page = pageOf(store),
        id = tabOf(page)
    const held = store.getItem(TAB)
    // a copy of the tab has what was in its storage as it was made
    Object.assign(copied.kept, store.kept)
    const copy = tabOf(pageOf(copied)) === id
    page.dispatchEvent(new Event("pagehide"))
    const again = tabOf(pageOf(storeOf({...store.kept}))) === id
    page.dispatchEvent(Object.assign(new Event("pageshow"), {persisted: true}))
    const isId = one => /^[0-9a-f]{12}$/.test(one)
    return {
        ...{join: someone("all", "street", "a3f20b11c9d8").sent()[0].tab, isRandom: isId(id), again, held, copy},
        back: store.getItem(TAB),
        // it was in a tab without the town for longer than a page takes to load
        late: tabOf(pageOf(storeOf({[TAB]: id + " " + (Date.now() - 11000)}))) === id,
        odd: isId(tabOf(pageOf(storeOf({[TAB]: "Administrator " + Date.now()})))),
        // a browser that keeps nothing for the page
        bare: isId(tabOf(pageOf({getItem() { throw new Error("denied") }}))) // prettier-ignore
    }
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
    return {chosen, join, first, early, walks, quiet, beat, door, lost, back, behind, gone, still, seen, after, other, invisible, words, visible, anew, away, none, closed, ownKeys: join.map(frame => Object.keys(frame)[0])} // prettier-ignore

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
                    const app = Vue.createApp({
                            components: {WhoIsHere: seen.WhoIsHere},
                            template: "<who-is-here place='counting'/>"
                        }),
                        read = async () => (
                            await Vue.nextTick(), document.querySelector("#app").innerText.split("\n").filter(Boolean).slice(1)
                        )
                    app.mount("#app")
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
                    return {old, who, marks, elsewhere, steps, moving, left, leap, words, said, text, events: ann.events}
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
            assert.deepEqual(is.text, [
                ["You are not in this house now, so nobody sees you there and you see nobody."],
                ["Someone", "Zoe RayAway"],
                ["<b>Lea</b>In a call", "2 are behind the glass"],
                ["Nobody sees you here, so you see nobody. Choose who sees you"],
                "/apps/village/Settings",
                0
            ])
            assert.deepEqual(is.events, ["joined", "people", "snap", "snap", "snap", "say", "people", "snap", "left ", "chosen"])
        }
    }
)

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
