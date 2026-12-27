// Pictures of the rooms, from the layouts and the engine alone, without a server: what they are judged by when their furniture, their light, a
// decoration or a layout changes. It checks only that each is drawn and what a view costs with everything in it; whether it looks
// right is for whoever opens them. By hand, from the repository's root:
//   target/debug/moqui test-client mr-three --acceptance --offline --spec RoomPictures --out target/room-pictures
// --param rooms=barn,states-1 takes some of them, --param size=375x812 another size, --param light=dark one light, --param level=low another
// level of detail, --param state=failed
// every reading in one state, --param aisles=30 so many aisles on the rack table, --param from=receiving a near view of a station, --param yaw=90 another side, --param closed=back a room as
// someone has it for whom that zone is closed, --param without=settings with a station they have no part in, --param moment=0.8 the room so many
// seconds into the small comedy it plays, --param gray=true all of it without color: states that then look alike differ by color alone.
spec({server: false, timeout: 180})
const AT = "/files/component/mr-three/screen/threestatic/",
    LAYOUTS = "/files/component/mr-three/mod/millrace/world/"
const [width, height] = (params.size || "1280x720").split("x").map(Number),
    names = (params.rooms || "barn,counting,proofyard,states-1,states-2,states-3,plans").split(","),
    lights = params.light ? [params.light] : ["day", "dark"]

/** How full the aisles are: five of a small facility, or as many as are asked for, of which every ninth is full. */
const SHARES = params.aisles
    ? Array.from({length: +params.aisles}, (_, at) => (at % 9 === 2 ? 0.95 : ((at * 7) % 10) / 12))
    : [0.92, 0.55, 0.31, 0.74, 0]
/** A reading for each decoration, as a day's work has them. */
const READINGS = {
    receiving: {value: 24, late: 3},
    inspection: {value: 6, late: 1},
    quarantine: {value: 4},
    onHold: {value: 1},
    putaway: {value: 9},
    racks: {
        value: 1,
        of: 5,
        rows: SHARES.map((share, at) => ({title: `Aisle ${at + 1}`, state: "ok", share}))
    },
    transfers: {value: 3},
    counts: {value: 2},
    picking: {value: 12, late: 2},
    backorder: {value: 3},
    packing: {value: 22},
    shipping: {value: 7},
    returns: {value: 5},
    arOverdue: {value: 48250.5, unit: "money"},
    arDue: {value: 12000, unit: "money"},
    billsReview: {value: 6},
    billsHeld: {value: 2},
    apDue: {value: 9100, unit: "money"},
    bankBalance: {value: 88310, unit: "money"},
    unmatched: {value: 31},
    unposted: {value: 4},
    batchesFailed: {value: 1},
    closeChecks: {
        value: 6,
        of: 10,
        rows: ["clear", "clear", "blocked", "clear", "warning", "clear", "clear", "unavailable", "clear", "blocked"].map((state, at) => ({title: `Check ${at + 1}`, state})) // prettier-ignore
    },
    periodEnd: {value: 9, of: 31, unit: "days"},
    myOpen: {
        value: 7,
        rows: ["Fix the hinge", "Write the notes", "Call the mill", "Sort the tags", "Plan the week"].map(title => ({title}))
    },
    overdue: {value: 2},
    dueWeek: {value: 5},
    milestonesSoon: {value: 2},
    projectsAtRisk: {value: 1},
    reviewsWaiting: {value: 6},
    hoursWeek: {value: 26, of: 40, unit: "hours"},
    timer: {value: 1},
    timesheetsToApprove: {value: 3}
}

feature("the rooms are drawn whole, by day and in the evening, within the calls and triangles of a room", {
    when() {
        const page = browser.newPage({viewport: {width, height}, timeout: 60})
        page.allowProblems(/GPU stall|GL Driver/)
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; overflow: hidden"><style>.m-three-canvas {position: fixed; inset: 0; width: 100vw; height: 100vh}${params.gray ? " html {filter: grayscale(1)}" : ""}</style></body></html>` // prettier-ignore
        )
        page.evaluate(
            async ({at, layouts, level, cutter}) => {
                const ask = window.fetch
                window.fetch = (what, options) =>
                    ask(
                        String(what.url || what)
                            .replace(location.origin, "")
                            .replace(/^\/threestatic\//, at),
                        options
                    )
                const js = at + "js/"
                const [material, {World}, camera, {TURN}, room, {RoomStage, lightRoom}, {figureMaker}, decorations, {THREE}] =
                    await Promise.all(
                        [
                            "material",
                            "world",
                            "pure/camera",
                            "pure/layout",
                            "pure/room",
                            "room-stage",
                            "figures",
                            "pure/decorations",
                            "kits"
                        ].map(name => import(`${js}${name}.mjs`))
                    )
                const {cut} = (0, eval)(cutter),
                    roles = await material.paletteRoles(),
                    world = new World({roles, level}),
                    make = await figureMaker(world),
                    person = {at: [0, 0], figure: make(0), update: () => false}
                world.still = true
                world.scene.add(person.figure.group)
                world.followed = person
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
                    let layout = await (await fetch(layouts + id + ".json")).json()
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
                                slips: create ? [{label: "New", path: "New"}] : [],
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
                    for (const id of ["barn", "counting", "proofyard"])
                        for (const closed of id === "barn" ? [[]] : [[], ["back"]]) {
                            const layout = cut(await (await fetch(layouts + id + ".json")).json(), {closed})
                            sheet.insertAdjacentHTML(
                                "beforeend",
                                (await roomPicture({room: room.readRoom(layout), view: {}}, roles, dark)).svg
                            )
                        }
                    for (const svg of sheet.children) svg.style = "width: 30vw; height: 42vh"
                    document.querySelectorAll(".plans").forEach(old => old.remove())
                    sheet.className = "plans"
                    document.body.append(sheet)
                    return {cost: {}, faults: [], looks: ["plans"]}
                }
                /** Ten looks in every state, side by side on a plain floor: the looks from left to right, the states from the back to the front. */
                window.lineUp = async ({part, readings, dark}) => {
                    const looks = []
                    for (const id of ["barn", "counting", "proofyard"])
                        for (const {kind, look, reading} of (await (await fetch(layouts + id + ".json")).json()).decorations)
                            if (!looks.some(one => one.look === look)) looks.push({kind, look, ...readings[reading]})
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
                    world.look({distance: 12, yaw: 0}, true)
                    return {cost: await settle(), faults: [], looks: shown.map(({look}) => look)}
                }
            },
            {at: AT, layouts: LAYOUTS, level: params.level || "high", cutter: files.read("script/RoomCut.js")}
        )
        const answers = {}
        for (const name of names)
            for (const light of lights) {
                const dark = light === "dark",
                    readings = Object.fromEntries(
                        Object.entries(READINGS).map(([key, reading]) => [
                            key,
                            {state: params.state || "ok", ...reading, ...(params.state === "zero" ? {value: 0, late: 0} : {})}
                        ])
                    )
                answers[`${name} ${light}`] =
                    name === "plans"
                        ? page.evaluate(what => plans(what), {dark})
                        : name.startsWith("states")
                          ? page.evaluate(what => lineUp(what), {part: +name.split("-")[1] || 1, readings, dark})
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
                assert.ok(calls > 10 && calls <= 120 && triangles <= 150000, `${view}: ${calls} calls, ${triangles} triangles`)
        }
    }
})
