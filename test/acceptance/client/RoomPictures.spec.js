// Pictures of the rooms, from the layouts and the engine alone, without a server: what they are judged by when their furniture, their light, a
// decoration or a layout changes. It checks only that each is drawn and what a view costs with everything in it; whether it looks
// right is for whoever opens them. By hand, from the repository's root:
//   target/debug/moqui test-client mr-three --acceptance --offline --spec RoomPictures --out target/room-pictures
// --param rooms=barn,winding takes some of them, by their houses; "all", as without it, is each there is and "plans", what the small map has of them;
//     "looks-1", "looks-2" and so on are the looks a decoration can have, ten to a picture, each in every state, --param kind=pegs those of these kinds
//     "people" what somebody can do, near by and from afar, a few looks and what they leave in a place
// --param size=375x812, light=dark, level=low, gray=true: another size, one light, less detail, all of it without color: what then looks alike
//     differs by color alone
// --param from=receiving a near view of a station, yaw=90 from another side, moment=0.8 so many seconds into the small comedy it plays
// --param closed=back as someone has it for whom that zone is closed, without=settings with a station they have no part in
// --param people=50 so many made-up people in it, those behind a closed zone behind the glass, state=failed every reading in one state, aisles=30 so many aisles on the rack table
spec({server: false, timeout: 180})
const AT = "/files/component/mr-three/screen/threestatic/"
/** The layouts as they are written, by house, and what the specs know of each: a reading for each of their decorations as a day's work has it (test/rooms/<house>.js). */
const ROOMS = Object.fromEntries(
        files
            .list("mod/millrace/world", "\\.json$")
            .map(path => [path.split("/").pop().replace(".json", ""), JSON.parse(files.read(path))])
            // the one to meet in is no house's, and is VenuePictures'
            .filter(([, {stations, places}]) => stations && !places)
    ),
    houses = Object.keys(ROOMS),
    known = houses.map(house => [house, files.read(`test/rooms/${house}.js`)])
const [width, height] = (params.size || "1280x720").split("x").map(Number),
    names = (params.rooms || "all").split(",").flatMap(name => (name === "all" ? [...houses, "plans"] : name)),
    lights = params.light ? [params.light] : ["day", "dark"]

feature("the rooms are drawn whole, by day and in the evening, within the calls and triangles of a room", {
    when() {
        const page = browser.newPage({viewport: {width, height}, timeout: 60})
        page.allowProblems(/GPU stall|GL Driver/)
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; overflow: hidden"><style>.m-three-canvas {position: fixed; inset: 0; width: 100vw; height: 100vh}${params.gray ? " html {filter: grayscale(1)}" : ""}</style></body></html>` // prettier-ignore
        )
        page.evaluate(
            async ({at, texts, level, cutter, people}) => {
                const layouts = JSON.parse(texts)
                const ask = window.fetch
                window.fetch = (what, options) =>
                    ask(
                        String(what.url || what)
                            .replace(location.origin, "")
                            .replace(/^\/threestatic\//, at),
                        options
                    )
                const js = at + "js/"
                const [
                    material,
                    {World},
                    camera,
                    {TURN},
                    room,
                    {RoomStage, lightRoom},
                    {figureMaker},
                    decorations,
                    {LOOKS},
                    {THREE},
                    {LIMITS, PeopleStage},
                    {DemoPresence},
                    {People},
                    {waysOf},
                    {Crowd},
                    figures
                ] = await Promise.all(
                    [
                        "material",
                        "world",
                        "pure/camera",
                        "pure/layout",
                        "pure/room",
                        "room-stage",
                        "figures",
                        "pure/decorations",
                        "pure/looks",
                        "kits",
                        "people-stage",
                        "people-demo",
                        "pure/people",
                        "pure/walk",
                        "crowd",
                        "pure/figures"
                    ].map(name => import(`${js}${name}.mjs`))
                )
                const {cut} = (0, eval)(cutter),
                    roles = await material.paletteRoles(),
                    world = new World({roles, level}),
                    make = await figureMaker(world),
                    person = {at: [0, 0], figure: make(make.lookOf()), update: () => false}
                world.still = true
                world.scene.add(person.figure.group)
                world.followed = person
                /** So many made-up people in the room, those in a zone that is shut behind the glass. */
                let crowd = null
                const fill = (plan, closed, at) => {
                    if (crowd) crowd.dispose()
                    crowd = null
                    if (!people) return
                    const grid = room.roomGrid(plan, {closed: closed ? [closed] : []}),
                        inside = {room: plan, zoneAt: room.zoneAt, isShut: ({id}) => id === closed},
                        presence = new DemoPresence(
                            {inside, world, space: {grid}, walker: {ways: waysOf(plan, grid), at}},
                            people
                        ),
                        known = new People()
                    presence.on(frame => known.hear(frame, 0))
                    presence.stop()
                    crowd = PeopleStage.make(world, make)
                    // the nearest to the camera have a body, so it has to stand first
                    world.persons = () => crowd.update(presence, performance.now(), level, {people: known, limits: LIMITS.room, person: {at, heading: 0, isStanding: true}}) // prettier-ignore
                }
                const settle = async () => {
                    for (let frame = 0; frame < 3; frame++) {
                        world.shaded = 0
                        world.wake()
                        await new Promise(done => requestAnimationFrame(() => setTimeout(done, 30)))
                    }
                    const {calls, triangles} = world.renderer.info.render
                    return {calls, triangles, geometries: world.renderer.info.memory.geometries}
                }
                /** Puts a room in the world with someone at a station of it, or at its entry. */
                window.enter = async (id, {readings, dark, near, yaw = 0, closed, without, moment}) => {
                    let layout = structuredClone(layouts[id])
                    const written = layout
                    if (closed) layout = cut(layout, {closed: [closed]})
                    layout.shapes = [
                        ...(layout.shapes || []),
                        ...layout.stations.filter(({id}) => without.includes(id)).map(({shape, at, size}) => ({shape, at, size}))
                    ]
                    layout.stations = layout.stations.filter(({id}) => !without.includes(id))
                    layout.decorations = layout.decorations.filter(({station}) => !without.includes(station))
                    const plan = room.readRoom(layout),
                        faults = []
                    const book = (name, at) => ({name: name + at, title: name, path: name})
                    const view = {
                        zones: {front: true, back: closed === "back" ? "closed" : "open"},
                        bays: {close: "open"},
                        stations: plan.stations.map(({id, zone, title}) => {
                            const {screens, create} = written.stations.find(one => one.id === id)
                            return {
                                id,
                                zone,
                                title,
                                books: screens.flatMap(name => [1, 2, 3].map(at => book(name, at))),
                                // those it names, or two where it has room for as many
                                slips: Array.from(create === true ? [1, 2] : create || [], () => ({label: "New", path: "New"})),
                                readings: []
                            }
                        }),
                        index: Array.from({length: 16}, (_, at) => book("Section ", at)),
                        counters: plan.counters.map(({id}) => ({id, label: id, url: "#"}))
                    }
                    const stage = await RoomStage.make(world, {room: plan, view, level, report: (part, err) => faults.push(`${id} ${part}: ${err.stack}`)}) // prettier-ignore
                    const fit = camera.fitOf(plan.extent, {
                        fov: world.camera.fov,
                        aspect: innerWidth / innerHeight,
                        yaw: (yaw * Math.PI) / 180,
                        clear: {top: 0.06, bottom: 0.03, side: 0.02}
                    })
                    world.show({
                        id,
                        stage,
                        blocks: room.blocksOfRoom(plan),
                        curve: camera.INDOORS,
                        aim: at => (near ? [at[0], 0, at[1]] : camera.aimOf(plan.extent, at, world.rig.goal, fit))
                    })
                    stage.setReadings(readings)
                    world.setDark(dark)
                    const station = near && plan.stationOf(near),
                        entry = plan.anchors.find(({id}) => id === "entry"),
                        [at, heading] = station ? [station.stand, station.heading] : [entry.at, TURN[entry.face]]
                    person.at = at
                    person.figure.show(at, heading, 0, 0)
                    world.look({distance: near ? 8.5 : fit.distance, yaw: (yaw * Math.PI) / 180}, true)
                    fill(plan, closed, at)
                    if (crowd) {
                        await settle()
                        world.persons()
                    }
                    if (moment) {
                        // it is held there, since a frame takes longer in software than the pose lasts
                        await settle()
                        stage.update(0, {still: false})
                        stage.perform()
                        stage.update(moment, {still: false})
                        stage.update = () => false
                    }
                    return {cost: await settle(), faults, stage: stage.targets.length}
                }
                /** The rooms as the small map has them, open and with their staff rooms closed. */
                window.plans = async ({dark}) => {
                    const {roomPicture} = await import(js + "pure/minimap.mjs"),
                        sheet = document.createElement("div")
                    sheet.style = `position: fixed; inset: 0; display: flex; flex-wrap: wrap; gap: 16px; padding: 16px; background: ${dark ? "#1B242B" : "#CFD8C9"}`
                    for (const written of Object.values(layouts))
                        for (const closed of written.zones.some(({access}) => access === "front") ? [[], ["back"]] : [[]]) {
                            const layout = cut(structuredClone(written), {closed})
                            sheet.insertAdjacentHTML(
                                "beforeend",
                                (await roomPicture({room: room.readRoom(layout), view: {}}, roles, dark)).svg
                            )
                        }
                    // all of them in the window, however many there are
                    const across = Math.ceil(Math.sqrt(sheet.children.length * 1.4)),
                        down = Math.ceil(sheet.children.length / across)
                    for (const svg of sheet.children)
                        svg.style = `width: calc(${100 / across}vw - 24px); height: calc(${100 / down}vh - 24px)`
                    document.querySelectorAll(".plans").forEach(old => old.remove())
                    sheet.className = "plans"
                    document.body.append(sheet)
                    return {cost: {}, faults: [], looks: ["plans"]}
                }
                /** The people: in what they can do, near by in the back row and from afar before it; then their looks, and what somebody leaves in a place. */
                window.lineUpPeople = async ({dark, isPlain}) => {
                    const DOING = [[], [1.2], [5], [0, 3], [0, 0, "wave"], [0, 0, "nod"], [0, 0, "shrug"], [0, 0, "point"], [0, 0, "knock"], [1.2, 0, "wave"]], // prettier-ignore
                        group = new THREE.Group(),
                        crowd = new Crowd(world),
                        far = [],
                        lookAt = at => make.lookOf(null, "look " + at)
                    DOING.forEach(([speed = 0, gait = 0, act = ""], at) => {
                        const figure = make(lookAt(at), at % 2 === 0),
                            x = at * 1.7
                        figure.show([x, 0], 0.4, speed, 0.25, 1, gait === 3)
                        figure.does(act, 0.15)
                        figure.show([x, 0], 0.4, speed, 0.25, 1, gait === 3)
                        group.add(figure.group)
                        far.push({
                            x,
                            z: 2.2,
                            heading: 0.4,
                            gait: speed ? (speed > 3 ? 2 : 1) : gait,
                            phase: 0.25,
                            act,
                            since: 0.4,
                            look: lookAt(at)
                        })
                    })
                    for (let at = 0; at < 9; at++) {
                        const figure = make(lookAt(20 + at)),
                            x = at * 1.7
                        figure.show([x, 4.4], at % 3 ? 0.3 : 2.6, 0, 0)
                        group.add(figure.group)
                    }
                    group.add(crowd.group)
                    // in front the shapes beside them, and somebody in the rings of the one whose card is open
                    const shapes = Object.keys(figures.SHAPES).map((what, at) => ({what, x: at * 1.7, z: 6.6, heading: 0.4}))
                    far.push({x: shapes.find(({what}) => what === "chosen").x, z: 6.6, heading: 0.4, look: lookAt(40)})
                    const show = () => crowd.show(far, shapes)
                    const floor = new THREE.Mesh(
                        new THREE.PlaneGeometry(80, 80),
                        new THREE.MeshLambertMaterial({color: "#B99C78"})
                    )
                    floor.rotation.x = -Math.PI / 2
                    floor.receiveShadow = true
                    group.add(floor)
                    person.figure.show([-30, 0], 0, 0, 0)
                    person.at = [7.6, 3]
                    world.show({
                        id: "people",
                        stage: {group, targets: [], update: () => false, fade() {}, setDark: dark => lightRoom(world, {dark, level}), dispose() {}}, // prettier-ignore
                        blocks: [],
                        curve: camera.INDOORS,
                        aim: ([x, z]) => [x, 0, z]
                    })
                    world.setDark(dark)
                    world.look({distance: 13, yaw: 0}, true)
                    await settle()
                    // as near as the camera is, or as from afar
                    show()
                    if (isPlain) for (const one of far) if (!one.isVeiled) crowd.throng.person({...one, z: one.z + 1.1}, true)
                    if (isPlain) crowd.mesh.geometry.setDrawRange(0, crowd.throng.count)
                    return {cost: await settle(), faults: [], looks: ["people"]}
                }
                /** Ten looks in every state, side by side on a plain floor: the looks from left to right, the states from the back to the front. */
                window.lineUp = async ({part, kind: only, dark}) => {
                    const some = {
                        amount: {value: 5200, unit: "money"},
                        progress: {value: 6, of: 10, rows: ["clear", "clear", "blocked", "clear", "warning", "clear", "unavailable", "open"].map(state => ({title: "a", state}))}, // prettier-ignore
                        slips: {value: 7, rows: [1, 2, 3, 4, 5].map(() => ({title: "a"}))},
                        level: {value: 26, of: 40},
                        timeleft: {value: 9, of: 31},
                        model: {value: 1, rows: [0.92, 0.55, 0.31, 0.74, 0].map(share => ({title: "a", share}))},
                        balance: {value: 12000, other: 9100},
                        trend: {value: 12000, before: 9100},
                        pegs: {value: 5, of: 8},
                        bell: {value: 1}
                    }
                    const looks = Object.entries(LOOKS)
                        .filter(([kind]) => !only || only.split(",").includes(kind))
                        .flatMap(([kind, each]) => Object.keys(each).map(look => ({value: 12, ...some[kind], kind, look})))
                    const group = new THREE.Group(),
                        states = decorations.STATES.filter(state => state !== "missing"),
                        shown = looks.slice((part - 1) * 10, part * 10)
                    shown.forEach((reading, column) =>
                        states.forEach((state, row) => {
                            const told = {...reading, state, ...(state === "zero" ? {value: 0, late: 0} : {})},
                                mesh = new THREE.Mesh(material.geometryOf(decorations.buildDecoration(told)), world.material)
                            mesh.position.set(column * 1.7, 0, row * 1.7)
                            mesh.castShadow = mesh.receiveShadow = true
                            group.add(mesh)
                        })
                    )
                    const floor = new THREE.Mesh(
                        new THREE.PlaneGeometry(80, 80),
                        new THREE.MeshLambertMaterial({color: "#B99C78"})
                    )
                    floor.rotation.x = -Math.PI / 2
                    floor.receiveShadow = true
                    group.add(floor)
                    person.figure.show([-1.6, 0], 0, 0, 0)
                    person.at = [(shown.length - 1) * 0.85, 4]
                    world.show({
                        id: "states",
                        // under the light of a room
                        stage: {group, targets: [], update: () => false, fade() {}, setDark: dark => lightRoom(world, {dark, level}), dispose() {}}, // prettier-ignore
                        blocks: [],
                        curve: camera.INDOORS,
                        aim: ([x, z]) => [x, 0, z]
                    })
                    world.setDark(dark)
                    world.look({distance: 5 + shown.length * 0.7, yaw: 0}, true)
                    return {cost: await settle(), faults: [], looks: shown.map(({look}) => look)}
                }
            },
            {
                at: AT,
                texts: JSON.stringify(ROOMS),
                level: params.level || "high",
                cutter: files.read("script/RoomCut.js"),
                people: +(params.people || 0)
            }
        )
        const SHARES = Array.from({length: +(params.aisles || 0)}, (_, at) => (at % 9 === 2 ? 0.95 : ((at * 7) % 10) / 12))
        const answers = {},
            // each file is one expression, whose functions are for the specs of the server
            samples = page.evaluate(
                known => Object.fromEntries(known.map(([house, text]) => [house, (0, eval)(text).samples])),
                known
            )
        for (const name of names)
            for (const light of lights) {
                const dark = light === "dark",
                    sample = {...samples[name]}
                if (SHARES.length && sample.racks)
                    sample.racks.rows = SHARES.map((share, at) => ({title: `Aisle ${at + 1}`, share}))
                const readings = Object.fromEntries(
                    Object.entries(sample).map(([key, reading]) => [
                        key,
                        {state: params.state || "ok", ...reading, ...(params.state === "zero" ? {value: 0, late: 0} : {})}
                    ])
                )
                // the plans lie over the engine's view
                page.evaluate(() => document.querySelector(".plans")?.remove())
                answers[`${name} ${light}`] =
                    name === "plans"
                        ? page.evaluate(what => plans(what), {dark})
                        : name === "people"
                          ? page.evaluate(what => lineUpPeople(what), {dark, isPlain: !!params.plain})
                          : name.startsWith("looks")
                            ? page.evaluate(what => lineUp(what), {part: +name.split("-")[1] || 1, kind: params.kind, dark})
                            : page.evaluate(({name, how}) => enter(name, how), {
                                  name,
                                  how: {
                                      readings,
                                      dark,
                                      near: params.from,
                                      yaw: +(params.yaw || 0),
                                      closed: params.closed,
                                      without: (params.without || "").split(","),
                                      moment: +(params.moment || 0)
                                  }
                              })
                page.screenshot(`room-${name}-${params.from || "whole"}-${light}`)
            }
        return {answers}
    },
    then({answers}) {
        for (const [view, {cost, faults, looks}] of Object.entries(answers)) {
            assert.deepEqual(faults, [])
            // the plans are no view of the engine's
            if (view.startsWith("plans")) continue
            const {calls, triangles, geometries} = cost
            log.warn(
                `${view}: ${calls} calls, ${triangles} triangles, ${geometries} geometries${looks ? ": " + looks.join(", ") : ""}`
            )
            if (!looks)
                assert.ok(calls > 10 && calls <= 120 && triangles <= 150000, `${view}: ${calls} calls, ${triangles} triangles`) // prettier-ignore
        }
    }
})
