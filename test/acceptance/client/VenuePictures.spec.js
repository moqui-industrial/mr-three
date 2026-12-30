// Pictures of the rooms one meets in, the small one behind a meeting door (mod/millrace/world/meeting.json) and each venue (mod/venues/<id>/room.json), with a
// made-up meeting in them (js/meeting-demo.mjs) whose cameras move: what they are judged by, and what they cost. From the layouts and the engine alone,
// without a server. It checks that all of it is drawn within the calls and triangles of a room, that the cameras move on the plaques, that what a
// meeting may show on its screen each has its picture, and that every texture is given back. By hand, from the repository's root:
//   target/debug/moqui test-client mr-three --acceptance --offline --spec VenuePictures --out target/venue-pictures
// --param rooms=clockface takes one of them; light=dark one light, size=375x812 another window, level=low less detail, gray=true all of it without color
// --param stage=video,board what is on the screen, of none, speaker, video, board and follow; people=12 how many there are and cameras=6 how many with one on
// --param trades=all the small room as each house has it; from=screen a near view of a station; yaw=90 from another side
spec({server: false, timeout: 180})
const AT = "/files/component/mr-three/screen/threestatic/",
    venues = files
        .list("mod/venues", "^[^/]*/?room\\.json$|room\\.json$")
        .map(path => [path.split("/").at(-2), JSON.parse(files.read(path))]),
    ROOMS = {meeting: JSON.parse(files.read("mod/millrace/world/meeting.json")), ...Object.fromEntries(venues)},
    names = params.rooms && params.rooms !== "all" ? params.rooms.split(",") : Object.keys(ROOMS),
    [width, height] = (params.size || "1280x720").split("x").map(Number),
    lights = params.light ? [params.light] : ["day", "dark"],
    stages = (params.stage || "speaker,video,board,follow,none").split(",")

feature(
    "a room to meet in is drawn whole with as many people as come, whose cameras move, within the calls and triangles of a room, and gives all back",
    {
        when() {
            const page = browser.newPage({viewport: {width, height}, timeout: 60})
            page.allowProblems(/GPU stall|GL Driver/)
            page.setContent(
                `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; overflow: hidden"><style>.m-three-canvas {position: fixed; inset: 0; width: 100vw; height: 100vh}${params.gray ? " html {filter: grayscale(1)}" : ""}</style></body></html>` // prettier-ignore
            )
            page.evaluate(
                async ({at, texts, level, people, cameras}) => {
                    const layouts = JSON.parse(texts),
                        ask = window.fetch,
                        js = at + "js/"
                    window.fetch = (what, options) => ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at), options) // prettier-ignore
                    const [
                        {paletteRoles},
                        {World},
                        camera,
                        {TURN},
                        room,
                        {RoomStage},
                        {figureMaker},
                        {MeetingStage},
                        {DemoMeeting},
                        {TRADES},
                        {PeopleStage, LIMITS},
                        {People}
                    ] = await Promise.all(
                        ["material", "world", "pure/camera", "pure/layout", "pure/room", "room-stage", "figures", "meeting-stage", "meeting-demo", "pure/trade-styles", "people-stage", "pure/people"].map(name => import(`${js}${name}.mjs`)) // prettier-ignore
                    )
                    const world = new World({roles: await paletteRoles(), level}),
                        make = await figureMaker(world),
                        person = {at: [0, 0], figure: make(make.lookOf()), update: () => false}
                    world.still = true
                    world.scene.add(person.figure.group)
                    world.followed = person
                    /** A board as the page of the whiteboards paints one, which the engine only asks for. */
                    const boards = {
                        painted: 0,
                        watches: 0,
                        async paint(address, canvas, {width}) {
                            Object.assign(canvas, {width, height: Math.round(width * 0.6)})
                            const ink = canvas.getContext("2d")
                            ink.fillStyle = "#FFFFFF"
                            ink.fillRect(0, 0, canvas.width, canvas.height)
                            Object.assign(ink, {lineWidth: 9, strokeStyle: "#1E1E1E", lineCap: "round"})
                            for (const [x, y, w, h] of [[90, 90, 240, 150], [420, 200, 240, 150], [740, 90, 200, 150]]) ink.strokeRect(x, y, w, h) // prettier-ignore
                            ink.strokeStyle = "#1971C2"
                            for (const [a, b, c, d] of [[335, 170, 415, 260], [665, 260, 735, 170], [200, 250, 200, 480], [200, 480, 840, 480], [840, 480, 840, 250]]) { ink.beginPath(); ink.moveTo(a, b); ink.lineTo(c, d); ink.stroke() } // prettier-ignore
                            boards.painted++
                            return {width: canvas.width, height: canvas.height, isEmpty: false}
                        },
                        watch(address, listener) {
                            boards.watches++
                            setTimeout(() => listener({live: true}), 10)
                            return () => boards.watches--
                        }
                    }
                    let meeting = null,
                        wall = null
                    const rest = time => new Promise(done => setTimeout(done, time))
                    world.actors.add({
                        isOther: true,
                        update() {
                            persons?.()
                            if (wall) {
                                const {cameras, screen} = wall.update(meeting, performance.now(), level, {
                                    placeOf: crowd && (id => crowd.placeOf(id))
                                })
                                meeting.want(cameras, {screen})
                            }
                            return false
                        }
                    })
                    // those who are there as a figure, one at each seat and the rest behind them, with a picture over who is near and has a camera on
                    let crowd = null,
                        persons = null
                    const gather = ({places}, count, roster) => {
                        const seats = places.filter(({kind}) => kind === "plaque"),
                            spots = Array.from({length: count}, (_, at) => {
                                const seat = seats[at % seats.length],
                                    far = at < seats.length ? 0 : 1.6
                                return {
                                    x: seat.at[0] - Math.sin(seat.turn) * far,
                                    z: seat.at[2] - Math.cos(seat.turn) * far,
                                    turn: seat.turn,
                                    gait: far ? 0 : 3
                                }
                            }),
                            ids = spots.map((_, at) => "f" + at),
                            known = new People()
                        crowd = PeopleStage.make(world, make)
                        known.hear({type: "joined", place: "three/demo", me: "me", shown: true, full: [], veiled: [], people: ids.map((id, at) => ({id, name: roster[at].name, figure: {}}))}, 0) // prettier-ignore
                        known.hear({type: "snap", place: "three/demo", at: ids.map(id => [id]), veiled: [], more: 0}, 0)
                        persons = () => crowd.update({at: id => spots[ids.indexOf(id)]}, performance.now(), level, {people: known, limits: LIMITS.room, person: {at: person.at, heading: 0, isStanding: true}}) // prettier-ignore
                        return ids
                    }
                    window.trades = Object.keys(TRADES)
                    window.enter = async (id, {dark, near, yaw = 0, stage: shown, trade, isThere}) => {
                        const layout = {...layouts[id], ...(trade ? {trade} : {})},
                            plan = room.readRoom(layout),
                            faults = []
                        const stage = await RoomStage.make(world, {room: plan, view: {stations: plan.stations.map(({id}) => ({id}))}, level, report: (part, err) => faults.push(`${id} ${part}: ${err.stack}`)}) // prettier-ignore
                        const fit = camera.fitOf(plan.extent, {fov: world.camera.fov, aspect: innerWidth / innerHeight, yaw: (yaw * Math.PI) / 180, curve: camera.curveOf(plan), clear: {top: 0.08, bottom: 0.05, side: 0.02}}) // prettier-ignore
                        wall?.dispose()
                        meeting?.dispose()
                        crowd?.dispose()
                        persons = crowd = null
                        const roster = Array.from({length: people}, (_, at) => ({name: "Person " + (at + 1)})),
                            ids = isThere ? gather(plan, people, roster) : []
                        // once whoever speaks, and so the big screen, has the upright picture of a phone
                        meeting = new DemoMeeting({figures: ids, count: people, cameras, upright: isThere ? [2] : [4], stage: shown, board: {title: "Plan of the yard", address: "/b", url: "/b"}}) // prettier-ignore
                        const space = {
                            id,
                            town: plan,
                            stage,
                            blocks: room.blocksOfRoom(plan),
                            curve: camera.curveOf(plan),
                            aim: at => (near ? [at[0], 0, at[1]] : camera.aimOf(plan.extent, at, world.rig.goal, fit))
                        }
                        world.show(space)
                        wall = MeetingStage.make(world, space, {t: String, board: boards})
                        world.setDark(dark)
                        const station = near && plan.stationOf(near),
                            entry = plan.anchors.find(({id}) => id === "entry"),
                            [at, heading] = station ? [station.stand, station.heading] : [entry.at, TURN[entry.face]]
                        person.at = at
                        person.figure.show(at, heading, 0, 0)
                        world.look({distance: near ? 8.5 : fit.distance, yaw: (yaw * Math.PI) / 180}, true)
                        // the cameras begin, and somebody has looked at the board for a moment
                        for (let step = 0; step < 14; step++) {
                            world.shaded = 0
                            world.wake()
                            await rest(110)
                        }
                        const {render, memory} = world.renderer.info
                        return {cost: {calls: render.calls, triangles: render.triangles, textures: memory.textures}, faults, wanted: meeting.wanted, videos: wall.videos.byStream.size, moving: wall.faces.filter(({person}) => person?.camera).length, words: wall.walls[0].surface.words, room: trade || id} // prettier-ignore
                    }
                    /** What the pictures of the meeting take: the milliseconds of an update and of a frame, with all cameras moving and without. */
                    window.measure = async () => {
                        world.still = false
                        const run = async () => {
                            const times = [],
                                until = performance.now() + 1500
                            while (performance.now() < until) {
                                const from = performance.now()
                                wall.drawnAt = 0
                                wall.update(meeting, performance.now(), level)
                                times.push(performance.now() - from)
                                await rest(70)
                            }
                            const frames = [0, 0, 0].map(() => world.cost()).sort((a, b) => a - b)
                            times.sort((a, b) => a - b)
                            return {update: times[times.length >> 1], frame: frames[1]}
                        }
                        const moving = await run()
                        for (const one of meeting.people) one.camera = null
                        const bare = await run()
                        world.still = true
                        return {moving, bare}
                    }
                    /** What is left once the meeting is over. */
                    window.leave = async () => {
                        // the figures have textures of their own
                        crowd?.dispose()
                        persons = crowd = null
                        const before = world.renderer.info.memory.textures
                        wall.dispose()
                        meeting.dispose()
                        wall = null
                        world.wake()
                        await rest(120)
                        return {before, after: world.renderer.info.memory.textures, boxes: document.querySelectorAll("video").length, watches: boards.watches} // prettier-ignore
                    }
                },
                {
                    at: AT,
                    texts: JSON.stringify(ROOMS),
                    level: params.level || "high",
                    people: +(params.people || 12),
                    cameras: +(params.cameras || params.people || 12)
                }
            )
            const answers = {}
            const take = (name, how, label) => {
                answers[label] = page.evaluate(({name, how}) => enter(name, how), {name, how: {near: params.from, yaw: +(params.yaw || 0), ...how}}) // prettier-ignore
                page.screenshot(`venue-${label}`)
            }
            if (params.trades) {
                const all = page.evaluate(() => trades)
                for (const trade of params.trades === "all" ? all : params.trades.split(",")) for (const light of lights) take("meeting", {dark: light === "dark", stage: stages[0], trade}, `meeting-${trade}-${light}`) // prettier-ignore
            } else
                for (const name of names)
                    stages.forEach((stage, at) => {
                        // each light with the first of them, the rest of them by turns
                        for (const light of at ? [lights[at % lights.length]] : lights) take(name, {dark: light === "dark", stage}, `${name}-${stage}-${light}`) // prettier-ignore
                    })
            // the same with everybody there as a figure
            if (!params.trades)
                for (const name of names) take(name, {dark: true, stage: stages[0], isThere: true}, `${name}-there-dark`)
            // what the page has loaded for all of these, before it is compressed
            const loaded = page.evaluate(() => {
                    const files = performance.getEntriesByType("resource"),
                        sizes = part => files.filter(({name}) => /\/outside-/.test(name) === part).map(({decodedBodySize}) => decodedBodySize) // prettier-ignore
                    return sizes(false).reduce((sum, size) => sum + size, Math.max(0, ...sizes(true)))
                }),
                cost = page.evaluate(() => measure()),
                left = page.evaluate(() => leave())
            return {answers, cost, left, loaded}
        },
        then({answers, cost, left, loaded}) {
            // (RECEIVED of meeting-view.mjs)
            const most = {high: 16, medium: 9, low: 4}[params.level || "high"]
            for (const [
                view,
                {
                    cost: {calls, triangles, textures},
                    faults,
                    wanted,
                    moving,
                    videos,
                    words
                }
            ] of Object.entries(answers)) {
                log.warn(
                    `${view}: ${calls} calls, ${triangles} triangles, ${textures} textures, ${videos} videos, ${JSON.stringify(wanted)}`
                )
                assert.deepEqual(faults, [])
                // what is followed can be opened, wherever its card can be read
                if (view.includes("-follow-") && width >= 1000) assert.deepEqual(words, ["Receivables", "Open here"])
                assert.ok(calls > 10 && calls <= 120 && triangles <= 150000, `${view}: ${calls} calls, ${triangles} triangles`)
                // a near view has few of them
                const wished = Object.values(wanted.cameras).filter(layer => layer !== "none").length
                assert.ok(wished <= most, `${view}: ${wished} cameras are wished for`)
                if (!params.from) assert.ok(moving > 0 && videos >= Math.min(moving, most) && videos <= most + 1, `${view}: ${videos} videos for ${moving} cameras`) // prettier-ignore
            }
            // what is around a room is loaded with that room alone
            log.warn(`loaded for one: ${Math.round(loaded / 1024)} KB`)
            assert.ok(loaded > 300000 && loaded < 2.25 * 1024 * 1024, `${loaded} bytes`)
            log.warn(`the cameras: ${JSON.stringify(cost)}; left: ${JSON.stringify(left)}`)
            // the sheet of the plaques, the screen and the board
            assert.equal(left.before - left.after, 3)
            assert.deepEqual([left.boxes, left.watches], [0, 0])
        }
    }
)
