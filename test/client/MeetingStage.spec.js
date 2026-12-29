// What a meeting shows in its room (js/meeting-stage.mjs with its rules in js/pure/meeting-view.mjs) and flat in the page (js/flat.mjs), over a meeting, a
// board and a camera that are made up here: that nobody is left out, that what is not in view is neither wished for nor drawn, that a picture is asked for
// where something changed and for nothing else, when a board is live and that it is taken down, what a choice opens, and that all is given back. No server and no drawing to the window: how it looks and what it costs is
// VenuePictures' (the acceptance suite), and what a meeting is told by the call Meetings'.
const AT = "/files/component/mr-three/"
let page
spec({
    server: false,
    timeout: 30,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}screen/threestatic/"}}</script></head><body><div id="app"></div></body></html>` // prettier-ignore
        )
        page.addScript("/libs/vue/vue.global.prod.js")
        page.evaluate(
            async ({at, text}) => {
                window.moqui = {
                    t: (text, values = {}) => text.replace(/##\w+$/, "").replace(/\{(\w+)\}/g, (_, name) => values[name])
                }
                const ask = window.fetch
                window.fetch = (what, options) => ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at + "screen/threestatic/"), options) // prettier-ignore
                const [{MeetingStage}, view, {readRoom}, {THREE}, {MeetingFlat}, {Videos}] = await Promise.all(
                    ["meeting-stage", "pure/meeting-view", "pure/room", "kit", "flat", "meeting-pictures"].map(name => import(`${at}screen/threestatic/js/${name}.mjs`)) // prettier-ignore
                )
                const things = await import(`${at}screen/threestatic/js/pure/meeting-things.mjs`)
                const [room, hall] = JSON.parse(text).map(readRoom)
                const person = (at, more = {}) => ({legId: "leg" + at, name: "Ann Number" + at, isMe: false, isMuted: false, isSpeaking: false, hand: 0, connection: "good", camera: null, figure: null, ...more}) // prettier-ignore
                /** A room with its stage: `asked` has the streams of which a picture was asked for since it was last read, `boards` what the board was asked. */
                const stand = (town = room) => {
                    const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200),
                        group = new THREE.Group(),
                        faded = new Set(),
                        asked = [],
                        boards = {paints: 0, watches: 0, all: [], answers: () => ({isEmpty: false})}
                    boards.paint = async (address, canvas) => {
                        boards.paints++
                        const answer = await boards.answers()
                        Object.assign(canvas, {width: 40, height: 20})
                        return answer
                    }
                    boards.watch = (address, listener) => {
                        boards.watches++
                        boards.tell = listener
                        return () => boards.watches--
                    }
                    const world = {camera, level: "high", still: false, followed: {at: [7.5, 10.9]}, wakes: 0, wake: () => world.wakes++, material: new THREE.MeshBasicMaterial()} // prettier-ignore
                    const stage = MeetingStage.make(world, {town, stage: {group, isFaded: name => faded.has(name)}}, {t: String, board: boards}) // prettier-ignore
                    // a camera's picture is a canvas that is always another, but of a stream that is still
                    const films = new Map()
                    stage.videos.of = stream => {
                        asked.push(stream.id)
                        if (!films.has(stream.id)) films.set(stream.id, {id: stream.id, frame: 0, video: Object.assign(document.createElement("canvas"), {width: 32, height: 18, videoWidth: 32, videoHeight: 18, readyState: 4})}) // prettier-ignore
                        const film = films.get(stream.id)
                        if (!stream.isStill) film.frame++
                        return film
                    }
                    const look = (from, to) => {
                        camera.position.set(...from)
                        camera.lookAt(...to)
                    }
                    look([7.5, 14, 19], [7.5, 0, 5.5])
                    const it = {room: town, world, stage, group, faded, asked, boards, films, look, now: 1000, meeting: {title: "Weekly", isLive: true, people: [], stage: {kind: "none"}, event: null, notes: null, board: null}} // prettier-ignore
                    it.pass = (ms, how, level = "high") => stage.update(it.meeting, (it.now += ms), level, how)
                    it.read = () => asked.splice(0)
                    return it
                }
                window.meetings = {...view, ...things, person, stand, hall, THREE, MeetingFlat, Videos, turns: async () => { for (let turn = 0; turn < 8; turn++) await null }} // prettier-ignore
            },
            {
                at: AT,
                text: JSON.stringify(["clockface", "greathall"].map(id => JSON.parse(files.read(`mod/venues/${id}/room.json`))))
            }
        )
    },
    cleanupSpec() {
        page.close()
    }
})

feature(
    "everybody who has no figure has a plaque or is counted, whoever speaks among them; what is not in view is not wished for and not drawn, what is over is off the wall at once, and a room under a flat page wishes for that alone",
    {
        when() {
            return page.evaluate(() => {
                const {person, stand, seatsOf} = meetings,
                    legs = seats => seats.map(seat => seat && (seat.more ? "+" + seat.more : seat.legId.slice(3))).join(" ")
                // ---- the seats ----
                const all = Array.from({length: 8}, (_, at) => person(at)),
                    first = seatsOf(all.slice(0, 3), 4),
                    // one more than there are seats, and then another who has a figure
                    full = seatsOf([...all.slice(0, 5), person(9, {figure: "f"})], 4, {was: first}),
                    spoke = new Map([["leg0", 50], ["leg1", 10], ["leg2", 30]]), // prettier-ignore
                    loud = seatsOf(all.slice(0, 5).map(one => (one.legId === "leg4" ? {...one, isSpeaking: true} : one)), 4, {was: full, spoke}), // prettier-ignore
                    gone = seatsOf([all[0], all[4]], 4, {was: loud})
                // a hand that goes up beyond the seats, and then somebody speaks while all who sit have one up
                const raised = (...who) => all.map((one, at) => ({...one, hand: who.indexOf(at) + 1})),
                    hands = seatsOf(raised(6, 7), 4, {was: loud, spoke}),
                    crowded = seatsOf(raised(6, 7, 3).map(one => (one.legId === "leg1" ? {...one, isSpeaking: true} : one)), 4, {was: seatsOf(raised(6, 7, 3), 4, {was: hands, spoke}), spoke: new Map([["leg3", 60]])}) // prettier-ignore
                const seats = [first, full, loud, gone, hands, crowded].map(legs)
                // ---- what is in view ----
                const it = stand(),
                    stream = id => ({id}),
                    wished = ({cameras, screen}) => [Object.values(cameras).filter(layer => layer !== "none").length, screen],
                    answers = {}
                it.meeting.people = Array.from({length: 12}, (_, at) => person(at, {camera: at < 6 ? stream("c" + at) : null}))
                it.meeting.stage = {kind: "video", by: "leg1", stream: stream("shared")}
                answers.seen = [wished(it.pass(100)), new Set(it.read()).size]
                // to the south, away from all of it
                it.look([7.5, 14, 19], [7.5, 0, 40])
                answers.away = [wished(it.pass(100)), it.read().length]
                // at the screen from behind, over its frame
                it.look([-6, 3, -6], [2.4, 1, 2.4])
                it.pass(100)
                answers.behind = [it.pass(100).screen, it.read().includes("shared")]
                it.look([7.5, 14, 19], [7.5, 0, 5.5])
                it.faded.add("station screen")
                answers.faded = [it.pass(100).screen, it.read().includes("shared")]
                it.faded.clear()
                // who speaks fills the wall and is wished for as large as that
                it.meeting.stage = {kind: "speaker", by: "leg7", stream: null}
                it.look([4.6, 2.2, 4.6], [2.4, 1.6, 2.4])
                answers.speaker = it.pass(100).cameras.leg7
                // the one with a figure has a card beside it once there is a picture, and is wished for before
                it.look([7.5, 14, 19], [7.5, 0, 5.5])
                it.meeting.people = [person(0, {figure: "f0"}), person(1, {figure: "f1", camera: stream("c1")}), person(2, {figure: "far"})] // prettier-ignore
                const placeOf = figure => ({f0: {x: 6, z: 9}, f1: {x: 9, z: 9}})[figure] || null
                const beside = it.pass(100, {placeOf})
                answers.beside = [Object.values(beside.cameras), it.stage.labels.map(({legId}) => legId).sort()]
                // whoever speaks has one without a camera too, and nobody whom the camera does not see
                it.meeting.people[0].isSpeaking = true
                const behind = figure => (figure === "f1" ? {x: 7.5, z: 40} : placeOf(figure))
                it.pass(100, {placeOf: behind})
                answers.spoken = it.stage.labels.map(({legId}) => legId).sort()
                it.read()
                it.meeting.stage = {kind: "speaker", by: "leg1", stream: stream("c1")}
                answers.flat = [it.pass(100, {isFlat: true}), it.read().length]
                // ---- what is over ----
                const {plaques} = it.stage,
                    {draw} = plaques,
                    last = []
                // whether a cell has a camera's picture by now
                plaques.draw = (cell, who, video, what) => {
                    last[cell] = !!video
                    draw.call(plaques, cell, who, video, what)
                }
                const [wall] = it.stage.walls,
                    shown = () => [last[0], wall.surface.drawn === "picture", it.stage.labels.length]
                it.meeting.people = [person(0, {camera: stream("c0")}), person(1)]
                it.meeting.stage = {kind: "speaker", by: "leg0", stream: stream("c0")}
                it.pass(100)
                answers.over = [shown()]
                // the camera off, and then its person gone
                it.meeting.people = [person(0), person(1)]
                it.meeting.stage = {kind: "none"}
                it.pass(16)
                answers.over.push(shown())
                it.meeting.people = [person(1)]
                it.pass(16)
                answers.over.push(shown())
                it.stage.dispose()
                return {seats, answers}
            })
        },
        then({seats, answers}) {
            assert.deepEqual(seats, ["0 1 2 ", "0 1 2 +2", "0 4 2 +2", "0 4  ", "0 6 7 +5", "1 6 7 +5"])
            assert.deepEqual(answers.seen, [[12, true], 7])
            assert.deepEqual(answers.away, [[0, false], 0])
            assert.deepEqual([answers.behind, answers.faded], [[false, false], [false, false]]) // prettier-ignore
            assert.equal(answers.speaker, "high")
            assert.deepEqual(answers.beside, [
                ["low", "low", "low"],
                ["leg1", "leg2"]
            ])
            assert.deepEqual(answers.spoken, ["leg0", "leg2"])
            assert.deepEqual(answers.over, [[true, true, 2], [false, false, 2], [false, false, 1]]) // prettier-ignore
            assert.deepEqual(answers.flat, [{cameras: {leg0: "none", leg1: "high", leg2: "none"}, screen: false}, 0])
        }
    }
)

feature(
    "with more cameras in view than are received at once, whoever speaks and whoever has a hand up is among them, then the largest, however they came in, and one's own is none of them; the others have their initials; and a second screen offers what the first does",
    {
        when() {
            return page.evaluate(() => {
                const {hall, person, stand, receivedOf, offeredAt, opensOf} = meetings,
                    it = stand(hall),
                    answers = {},
                    wished = ({cameras}) => Object.keys(cameras).filter(legId => cameras[legId] !== "none"),
                    // the last of the seats is the farthest from the stage and the nearest to who looks
                    camera = at => (at >= 20 || at === 2 || at === 5 ? {id: "c" + at} : null)
                it.look([12.5, 19, 33], [12.5, 0, 8])
                it.meeting.people = Array.from({length: 48}, (_, at) => person(at, {camera: camera(at), isSpeaking: at === 2, hand: at === 5 ? 1 : 0, isMe: at === 36})) // prettier-ignore
                answers.on = it.meeting.people.filter(({camera}) => camera).length
                const {plaques} = it.stage,
                    {draw} = plaques,
                    films = new Set()
                plaques.draw = (cell, who, video, what) => {
                    if (video) films.add(who.person.legId)
                    draw.call(plaques, cell, who, video, what)
                }
                const high = wished(it.pass(100))
                answers.high = [high.length, high.includes("leg2"), high.includes("leg5"), it.stage.labels.length]
                answers.asked = new Set(it.read()).size
                // one's own picture is there beside them, and is received from nobody
                answers.films = [films.size, [...films].filter(legId => !high.includes(legId))]
                answers.levels = ["medium", "low"].map(level => wished(it.pass(100, {}, level)).length)
                it.stage.dispose()
                // ---- the rule: the largest, and one that has it already before one that is hardly larger ----
                const of = (at, high, more) => ({person: person(at, {camera: {}, ...more}), high}),
                    said = (all, most, how) => [...receivedOf(all, most, how)].map(legId => legId.slice(3)).join(" "),
                    some = [
                        of(0, 40),
                        of(1, 60),
                        of(2, 58.5),
                        of(3, 90, {camera: null}),
                        of(4, 10, {hand: 2}),
                        of(5, 9, {hand: 1})
                    ]
                answers.rule = [
                    said(some, 4),
                    said(some, 4, {had: new Set(["leg2"])}),
                    said(some, 2, {by: "leg0"}),
                    said(some, 6),
                    // who spoke a moment ago and is received stays, and nobody comes by that alone
                    said(some, 3, {had: new Set(["leg0"]), spoke: new Map([["leg0", 1000], ["leg2", 1000]]), now: 9000}), // prettier-ignore
                    said(some, 3, {had: new Set(["leg0"]), spoke: new Map([["leg0", 1000]]), now: 30000})
                ]
                // ---- a hall that fills from the front, one after the other: at rest those near by are received and not those who came first ----
                const eye = [12.5, 19, 33],
                    sizes = it.room.places.filter(({kind}) => kind === "plaque").map(({at}) => 1000 / Math.hypot(...at.map((value, axis) => value - eye[axis]))), // prettier-ignore
                    near = sizes.map((size, at) => ({size, id: "leg" + at})).sort((a, b) => b.size - a.size).slice(0, 16) // prettier-ignore
                let had = new Set()
                for (let count = 1; count <= 48; count++)
                    had = receivedOf(
                        sizes.slice(0, count).map((size, at) => of(at, size)),
                        16,
                        {had}
                    )
                answers.near = near.filter(({id}) => had.has(id)).length
                // ---- the second screen ----
                const stage = {kind: "video", by: "leg1"}
                answers.second = ["screen", "screen2"].map(id => [offeredAt({stage}, id, String), opensOf({stage}, id)])
                return answers
            })
        },
        then({on, high, asked, films, levels, rule, near, second}) {
            assert.equal(on, 30)
            assert.deepEqual(high, [16, true, true, 48])
            assert.deepEqual([asked, films], [17, [17, ["leg36"]]])
            assert.deepEqual(levels, [9, 4])
            assert.deepEqual(rule, ["5 4 1 2", "5 4 2 1", "0 5", "0 1 2 3 4 5", "5 4 0", "5 4 1"])
            assert.ok(near >= 12, `${near} of the 16 nearest are received`)
            assert.deepEqual(second[0], ["Look at what is shown", {flat: "video"}])
            assert.deepEqual(second[1], second[0])
        }
    }
)

feature(
    "a board is asked for once it is looked at, is live only near it, and comes down as soon as it may not be read; no letters are too small to read; and all is given back",
    {
        when() {
            return page.evaluate(async () => {
                const {stand, turns, person, lettersOf, opensOf, THREE} = meetings,
                    it = stand(),
                    {boards, stage, world} = it,
                    [, wall] = stage.walls,
                    drawn = () => wall.surface.drawn.split(" ")[0],
                    said = []
                const say = () => said.push([boards.paints, boards.watches, drawn() === "board" ? "picture" : "card"].join(" "))
                it.meeting.board = {title: "Plan", address: "/b", url: "/apps/Board"}
                it.pass(100)
                say()
                // looked at from afar
                it.pass(800)
                await turns()
                it.pass(100)
                say()
                // near it, where a change is drawn again
                world.followed.at = [11, 4]
                it.pass(100)
                boards.tell({live: true})
                it.pass(500)
                await turns()
                it.pass(100)
                say()
                // away from it for a while
                world.followed.at = [7.5, 10.9]
                it.pass(5000)
                say()
                // near again, and it may not be read any more, while a picture of it is on its way
                world.followed.at = [11, 4]
                it.pass(100)
                let answer
                boards.answers = () => new Promise(done => (answer = done))
                boards.tell({live: true})
                it.pass(500)
                boards.tell({live: false, error: "Forbidden"})
                it.pass(100)
                say()
                answer({isEmpty: false})
                await turns()
                it.pass(100)
                say()
                // the wall is out of view with somebody near it
                boards.answers = () => ({isEmpty: false})
                it.pass(31000)
                await turns()
                it.pass(100)
                say()
                it.look([7.5, 14, 19], [7.5, 0, 40])
                it.pass(5000)
                say()
                // ---- what is chosen ----
                it.look([7.5, 14, 19], [7.5, 0, 5.5])
                it.meeting.people = [person(0)]
                it.meeting.stage = {kind: "follow", path: "/apps/Orders", title: "Orders"}
                it.pass(100)
                const [seat] = it.room.places.filter(({kind}) => kind === "plaque"),
                    eye = [7.5, 14, 19],
                    toward = ([x, y, z], high) => ({origin: eye, direction: [x - eye[0], y + high - eye[1], z - eye[2]]}),
                    [screen] = it.room.places.filter(({kind}) => kind === "screen"),
                    picked = [toward(seat.at, 0.4), toward(screen.at, 0.8), {origin: eye, direction: [0, 1, 0]}].map(ray => stage.pick(ray)) // prettier-ignore
                const chosen = picked.map(one => one && [one.kind, one.opens])
                const opens = ["video", "speaker", "board", "none"].map(kind => opensOf({stage: {kind}, event: null}, "screen"))
                // ---- letters ----
                const measure = (text, size) => text.length * size * 0.5,
                    lettersAt = scale => lettersOf("Quarterly numbers of all houses", {measure, wide: 3, sizes: [0.5, 0.2], scale}) // prettier-ignore
                const letters = [10, 45, 200].map(lettersAt)
                // ---- the end ----
                const made = []
                it.group.traverse(thing => thing.isMesh && made.push(thing.geometry, thing.material.map))
                const held = new Set(made.filter(Boolean)),
                    size = held.size
                for (const one of held) one.addEventListener("dispose", () => held.delete(one))
                world.followed.at = [11, 4]
                it.pass(1000)
                it.pass(1000)
                const before = boards.watches
                stage.dispose()
                return {said, chosen, opens, letters, end: [size > 10, held.size, it.group.children.length, before, boards.watches, document.querySelectorAll("body > [aria-hidden]").length], after: it.pass(100)} // prettier-ignore
            })
        },
        then({said, chosen, opens, letters, end, after}) {
            assert.deepEqual(said, ["0 0 card", "1 0 picture", "2 1 picture", "2 0 picture", "3 0 card", "3 0 card", "4 1 picture", "4 0 picture"]) // prettier-ignore
            assert.deepEqual(chosen, [["plaque", {legId: "leg0"}], ["screen", {path: "/apps/Orders"}], null]) // prettier-ignore
            assert.deepEqual(opens, [{flat: "video"}, {flat: "speaker"}, {flat: "board"}, null])
            assert.equal(letters[0], null)
            for (const [at, scale] of [[1, 45], [2, 200]]) assert.ok(letters[at].size * scale >= 10 && letters[at].lines.length <= 2) // prettier-ignore
            assert.deepEqual(end, [true, 0, 0, 1, 0, 0])
            assert.deepEqual(after, {cameras: {}, screen: false})
        }
    }
)

feature(
    "a picture is drawn for what changed and for another frame, and for nothing that stands still; what is no longer shown is given back without one; and what is small, upright or beyond the seats is told",
    {
        when() {
            return page.evaluate(() => {
                const {person, stand, Videos, cardsOf, laidIn, marksOf, opensOf, tokensOf} = meetings,
                    it = stand(),
                    {stage, world, films} = it,
                    [wall] = stage.walls,
                    stream = (id, isStill = true) => ({id, isStill}),
                    answers = {},
                    // the clocks of the page are set by hand
                    {setTimeout: later} = window,
                    due = []
                window.setTimeout = (run, ms = 0) => due.push({run, ms})
                /** How many pictures are asked for by what is due at once. */
                const asked = () => {
                    const before = world.wakes
                    for (const {run, ms} of due.splice(0)) if (!ms) run()
                    return world.wakes - before
                }
                try {
                    world.frames = 1
                    it.meeting.people = [person(0), person(1, {camera: stream("c1")})]
                    it.meeting.stage = {kind: "video", by: "leg0", stream: stream("shared")}
                    it.pass(1000)
                    // drawn after this update, or not: then what it changed waits for a picture
                    answers.after = [asked()]
                    it.pass(1000)
                    answers.after.push(asked())
                    it.meeting.people[0].isMuted = true
                    it.pass(16)
                    answers.after.push(asked())
                    it.meeting.people[0].isMuted = false
                    it.pass(16)
                    world.frames++
                    answers.after.push(asked())
                    // nothing moves, for a while; and then there is a frame
                    it.pass(16)
                    answers.still = [stage.wakesAt === Infinity]
                    const {drawnAt} = wall
                    it.pass(16)
                    const shared = films.get("shared")
                    shared.frame++
                    stage.heard(shared)
                    answers.still.push(stage.wakesAt - performance.now() < 100, wall.drawnAt === drawnAt)
                    it.pass(16)
                    answers.still.push(wall.drawnAt === it.now)
                    // another speaks whose camera stands still, and which a plaque has shown already
                    it.meeting.stage = {kind: "speaker", by: "leg1", stream: it.meeting.people[1].camera}
                    it.pass(16)
                    answers.other = wall.film.one.id
                    it.meeting.isRecorded = true
                    it.pass(16)
                    answers.recorded = [stage.things.get("recorded").meshes.length]
                    it.meeting.isRecorded = false
                    it.pass(16)
                    answers.recorded.push(stage.things.get("recorded").meshes.length)
                    // the glass is looked at again as the end comes
                    it.meeting.event = {title: "Weekly", thru: Date.now() + 1000}
                    it.pass(16)
                    answers.sand = [stage.things.get("sandglass").key, Math.round((stage.wakesAt - performance.now()) / 1000)]
                    stage.dispose()
                    // a stream plays while it is drawn, and its element goes soon after, with no picture between
                    const videos = new Videos(),
                        playing = () => document.querySelectorAll("video").length
                    videos.of(new MediaStream(), 0)
                    due.length = 0
                    videos.tidy(100)
                    answers.videos = [playing(), due.length, due[0]?.ms]
                    due[0]?.run()
                    answers.videos.push(playing())
                    videos.dispose()
                } finally {
                    window.setTimeout = later
                }
                // ---- who has a card, when not all can ----
                const of = (at, away, more) => ({person: person(at, more), away}),
                camera = {id: "c"},
                some = cardsOf([of(0, 1), of(1, 2), of(2, 3, {camera}), of(3, 4, {camera}), of(4, 9, {hand: 1}), of(5, 8, {isSpeaking: true}), of(6, 5)], 4) // prettier-ignore
                answers.cards = [some.cards, some.awaited].map(list => list.map(({person: {legId}}) => legId.slice(3)).join(" "))
                // ---- a face at a quarter of the height of an upright picture; and one that is wide ----
                answers.laid = [laidIn([360, 640], [1024, 576]), laidIn([360, 640], [236, 192], {least: 0.75}), laidIn([640, 360], [236, 192], {least: 0.75}), laidIn([1000, 500], [100, 100], {isWhole: true})].map(({from, to}) => [from, to].map(list => list.map(Math.round))) // prettier-ignore
                // ---- a plaque on a phone ----
                answers.marks = [true, false].map(isSpeaking => {
                    const {rim, sign, hasNumber} = marksOf(23, isSpeaking)
                    return [rim * 23, sign * 23, hasNumber]
                })
                // ---- the hands ----
                const hands = Array.from({length: 8}, (_, at) => person(at, {hand: at + 1}))
                answers.tokens = tokensOf(hands, {at: [0, 1, 0]}).map(({person: one, more}) => one?.legId.slice(3) || "+" + more).join(" ") // prettier-ignore
                answers.lists = [
                    opensOf({people: hands}, "order"),
                    opensOf({people: []}, "order"),
                    opensOf({people: hands}, "plaque")
                ]
                return answers
            })
        },
        then({after, still, other, recorded, sand, videos, cards, laid, marks, tokens, lists}) {
            assert.deepEqual(after, [1, 0, 1, 0])
            assert.deepEqual(still, [true, true, true, true])
            assert.equal(other, "c1")
            assert.deepEqual(recorded, [1, 0])
            assert.deepEqual(sand, [1, 1])
            assert.deepEqual(videos, [1, 1, 1901, 0])
            assert.deepEqual(cards, ["5 4 2 3", "5 4 0 1"])
            const [upright, small, wide, whole] = laid
            assert.deepEqual(upright, [[0, 0, 360, 640], [350, 0, 324, 576]]) // prettier-ignore
            assert.deepEqual(small, [[0, 32, 360, 480], [46, 0, 144, 192]]) // prettier-ignore
            assert.deepEqual(wide, [[99, 0, 443, 360], [0, 0, 236, 192]]) // prettier-ignore
            assert.deepEqual(whole, [[0, 0, 1000, 500], [0, 25, 100, 50]]) // prettier-ignore
            const [loud, quiet] = marks
            assert.ok(loud[0] >= 2.9 && loud[0] > 2 * quiet[0] && loud[1] >= 4.5 && !loud[2], JSON.stringify(marks))
            assert.equal(tokens, "0 1 2 3 4 +3")
            assert.deepEqual(lists, [{list: "order"}, null, {list: "people"}])
        }
    }
)

feature(
    "no name lies on anybody's camera, at a seat either, however the view is turned; each is over its own, and goes back there as soon as there is room",
    {
        when() {
            return page.evaluate(async at => {
                const {person, stand} = meetings
                moqui.call = {state: {}}
                document.head.append(Object.assign(document.createElement("link"), {rel: "stylesheet", href: at + "screen/threestatic/css/three-meet.css"})) // prettier-ignore
                await new Promise(done => (document.head.lastChild.onload = done))
                const {MeetNames} = await import(at + "screen/threestatic/js/venue-page.mjs"),
                    it = stand(),
                    root = document.getElementById("app"),
                    app = Vue.createApp({
                        template: "<div class='m-meet' style='position:fixed;inset:0'><names ref='names'/></div>"
                    })
                app.component("names", MeetNames)
                const {names} = app.mount(root).$refs,
                    room = {world: it.world, others: {placeOf: () => null}, stage: it.stage, meeting: it.meeting}
                it.meeting.people = Array.from({length: 12}, (_, at) => person(at, {name: "Ann Marie Number" + at, camera: {id: "c" + at}})) // prettier-ignore
                const {camera} = it.world,
                    /** Where the names and the cameras are in the window as the room is looked at from there. */
                    look = async (...from) => {
                        it.look(from, [7.5, 0, 5.5])
                        it.pass(100)
                        for (let turn = 0; turn < 3; turn++) {
                            names.place(room)
                            await Vue.nextTick()
                        }
                        const cameras = it.stage.faces.filter(({seen}) => seen).map(({person, corners}) => {
                                const spots = corners.map(corner => new meetings.THREE.Vector3(...corner).project(camera)),
                                    [xs, ys] = [spots.map(({x}) => ((x + 1) / 2) * innerWidth), spots.map(({y}) => ((1 - y) / 2) * innerHeight)] // prettier-ignore
                                return {name: person.name, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)}
                            }), // prettier-ignore
                            shown = [...root.querySelectorAll(".m-meet-over > span:not(.is-out)")].map(one => [one.textContent, one.getBoundingClientRect()]) // prettier-ignore
                        const over = shown.filter(([, name]) => cameras.some(({left, right, top, bottom}) => name.left < right && name.right > left && name.top < bottom - 1 && name.bottom > top + 7)), // prettier-ignore
                            home = shown.filter(([name, {bottom, left, width}]) => {
                                const own = cameras.find(one => one.name === name)
                                return Math.abs(bottom - own.top) < 2 && Math.min(left + width, own.right) - Math.max(left, own.left) > 18 // prettier-ignore
                            })
                        return {cameras: cameras.length, shown: shown.length, over: over.map(([name]) => name), home: home.map(([name]) => name)} // prettier-ignore
                    }
                const views = [await look(7.5, 14, 19), await look(16, 5, 14), await look(-4, 3.5, 9), await look(7.5, 14, 19)]
                app.unmount()
                delete moqui.call
                return {views}
            }, AT)
        },
        then({views}) {
            assert.deepEqual(views.map(({over}) => over), [[], [], [], []]) // prettier-ignore
            // of twelve around a table a few are behind others
            assert.ok(views.every(({cameras, shown, home}) => cameras === 12 && shown >= 9 && home.length >= 7), JSON.stringify(views)) // prettier-ignore
            assert.deepEqual(views[3].home, views[0].home)
        }
    }
)

feature("what is shown lies flat over the room, whose keys rest meanwhile but those of the call, and it goes when it is over", {
    when() {
        return page.evaluate(async () => {
            const {MeetingFlat, person} = meetings,
                hears = new Set(),
                meeting = {isLive: true, people: [person(1)], stage: {kind: "speaker", by: "leg1", stream: null}, on: hear => (hears.add(hear), () => hears.delete(hear))}, // prettier-ignore
                {createApp, h, nextTick, ref, markRaw} = Vue,
                isOpen = ref(false)
            const app = createApp({
                render: () => h("div", [h("button", {id: "names"}), h("button", {id: "mute", "data-flat-stays": ""}), isOpen.value ? h(MeetingFlat, {meeting: markRaw(meeting), onClose: () => (isOpen.value = false)}) : null]) // prettier-ignore
            })
            app.component("q-btn", {props: ["label"], template: "<button>{{ label }}</button>"})
            app.component("m-call-presentation", {props: ["view"], template: "<div class='page'></div>"})
            app.mount("#app")
            const find = name => document.querySelector(name),
                rest = () => ["#names", "#mute"].map(name => find(name).inert)
            find("#names").focus()
            const before = rest()
            isOpen.value = true
            await nextTick()
            const open = [rest(), document.activeElement.textContent, !!find(".m-three-flat video"), !!find(".page")]
            meeting.stage = {kind: "video", by: "leg1", title: "Numbers"}
            hears.forEach(hear => hear())
            await nextTick()
            const other = [find(".m-three-flat h2").textContent, !!find(".page")]
            meeting.stage = {kind: "none"}
            hears.forEach(hear => hear())
            await nextTick()
            return {before, open, other, over: [!!find(".m-three-flat"), rest(), document.activeElement.id, hears.size]}
        })
    },
    then({before, open, other, over}) {
        assert.deepEqual(before, [false, false])
        assert.deepEqual(open, [[true, false], "Ann Number1", true, false])
        assert.deepEqual(other, ["Numbers", true])
        assert.deepEqual(over, [false, [false, false], "names", 0])
    }
})
