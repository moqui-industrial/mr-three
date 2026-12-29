// The rooms behind the doors, each that a house of the plan has (mod/millrace/world/<house>.json), the small one to meet in (meeting.json) and those of
// the venues (mod/venues/<venue>/room.json): their format and its check, the ground one walks on, what a closed zone keeps, the decorations in every state, the rooms that build/rooms.mjs makes, and as few rooms as have among them
// every way to build one, each built once by js/room-stage.mjs with all that is asked of it; and the guided walks, whose stations are of these
// rooms. No server and no drawing: that what a layout names of the apps is there is RoomLayouts' (test/), how they look RoomPictures' (the
// acceptance suite), and who is in them the village's (VillageRooms).
const WORLD = "mod/millrace/world/",
    houses = JSON.parse(files.read(WORLD + "exterior.json")).houses.filter(({app}) => app),
    written = files.list(WORLD, "\\.json$").map(path => path.slice(WORLD.length, -5)),
    names = houses.map(({id}) => id).filter(id => written.includes(id)),
    // the rooms one meets in, which are no house's
    meeting = [WORLD + "meeting.json", ...files.list("mod/venues", "room\\.json$")],
    walks = files.list("mod/millrace/walks", "\\.json$").map(path => JSON.parse(files.read(path))),
    readOf = path => JSON.parse(files.read(path)),
    // every venue, and the files of those whose rows are made
    venues = files.list("mod/venues", "world\\.json$").map(path => path.split("/").at(-2)).map(id => ({id, world: readOf(`mod/venues/${id}/world.json`), room: readOf(`mod/venues/${id}/room.json`)})), // prettier-ignore
    rows = files.list("build/venues", "\\.json$").map(path => [path.split("/").pop().slice(0, -5), readOf(path)]),
    groups = files.list("build/rooms", "\\.json$").map(path => [path.split("/").pop().slice(0, -5), JSON.parse(files.read(path))])
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent(
            '<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "/files/component/mr-three/screen/threestatic/"}}</script></head><body></body></html>' // prettier-ignore
        )
        page.evaluate(
            async ({at, paths}) => {
                const js = at + "screen/threestatic/js/",
                    names = [
                        "pure/room",
                        "pure/room-check",
                        "pure/camera",
                        "pure/fittings",
                        "pure/decorations",
                        "pure/dressing",
                        "pure/cast",
                        "pure/looks",
                        "pure/aisles",
                        "pure/station",
                        "pure/trade-styles",
                        "pure/props",
                        "pure/motions",
                        "pure/room-shell",
                        "pure/plan",
                        "pure/layout",
                        "pure/guided",
                        "room-stage",
                        "kit"
                    ]
                const ask = window.fetch
                window.fetch = (what, options) => ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at + "screen/threestatic/"), options) // prettier-ignore
                const [room, check, camera, fittings, decorations, dressing, {CAST}, {LOOKS}, {standing}, {cardOf}, {TRADES}, {isProp}, {MOTIONS}, shell, {inksOf}, {readLayout}, guided, {RoomStage}, {THREE}] = await Promise.all(names.map(name => import(`${js}${name}.mjs`))), // prettier-ignore
                    layouts = await Promise.all(paths.map(async path => (await ask(at + path)).json())),
                    generator = await import(`${at}build/rooms.mjs`),
                    // the server's own, which needs nothing of it
                    {cut} = (0, eval)(await (await ask(at + "script/RoomCut.js")).text())
                const {MeshLambertMaterial, HemisphereLight, Object3D, Color, Scene, PerspectiveCamera} = THREE
                /** What a stage uses of the world, with the camera to the south. */
                const world = () => {
                    const camera = new PerspectiveCamera()
                    camera.position.set(8, 20, 30)
                    return {material: new MeshLambertMaterial(), hemisphere: new HemisphereLight(), sun: Object.assign(new Object3D(), {color: new Color()}), scene: new Scene(), camera, dark: false, still: true, wakes: 0, wake() { this.wakes++ }} // prettier-ignore
                }
                /** As few of the things as have among them each of the ways that all of them have, the one with the most of them new first. */
                const fewest = (things, waysOf) => {
                    const left = new Set(things.flatMap(waysOf)),
                        newOf = thing => new Set(waysOf(thing)).intersection(left).size
                    const taken = []
                    while (left.size) {
                        const next = things.reduce((best, one) => (newOf(one) > newOf(best) ? one : best))
                        waysOf(next).forEach(way => left.delete(way))
                        taken.push(next)
                    }
                    return taken
                }
                /** How a trade is built: its floors, its walls and its furniture, which the oldest three have of their own. */
                const waysOf = trade => {
                    const {floor, front, wall, legs, case: doors, fire, face} = TRADES[trade]
                    return floor ? [`floor ${floor[0]}`, `front ${front[0]}`, `wall ${wall[0]}`, `legs ${legs}`, `case ${doors}`, `fire ${fire}`, `face ${face}`] : [trade] // prettier-ignore
                }
                window.rooms = {fewest, waysOf, ...room, ...check, ...camera, ...fittings, ...decorations, ...dressing, CAST, LOOKS, standing, cardOf, TRADES, isProp, MOTIONS, ...shell, inksOf, readLayout, ...guided, ...generator, RoomStage, THREE, world, layouts, cut, copy: value => JSON.parse(JSON.stringify(value))} // prettier-ignore
            },
            {at: "/files/component/mr-three/", paths: [...names.map(id => `${WORLD}${id}.json`), ...meeting]}
        )
    }
})

feature(
    "each room is sound: all in it has a builder and every station can be walked to and is seen from the door; the check names what is wrong; and a closed zone keeps shapes alone",
    {
        when() {
            return page.evaluate(
                told => {
                    const {
                        layouts,
                        checkRoom,
                        cut,
                        readRoom,
                        roomGrid,
                        whereInRoom,
                        blocksOfRoom,
                        fitOf,
                        aimOf,
                        cameraOf,
                        curveOf,
                        isFitting,
                        LOOKS,
                        canHang,
                        canLie,
                        CAST,
                        TRADES,
                        MOTIONS,
                        isProp,
                        readLayout,
                        checkWalk,
                        copy
                    } = rooms
                    /** The stations that something hides in the view one has first, in a wide window and on a phone held upright. */
                    const hidden = room =>
                        [16 / 9, 375 / 812].flatMap(aspect => {
                            const fit = fitOf(room.extent, {fov: 40, aspect, curve: curveOf(room)}),
                            view = {distance: fit.distance, yaw: 0, curve: curveOf(room)},
                            {position} = cameraOf({...view, target: aimOf(room.extent, room.anchors[0].at, view, fit)}),
                            // a hoist is an arm in the air, and is seen past
                            blocks = blocksOfRoom(room).filter(({id}) => !room.stations.some(({id: station, shape}) => shape === "crane" && id === `station ${station}`)) // prettier-ignore
                            return room.stations.filter(({id, at, high}) => {
                                const way = [at[0], high, at[1]].map((to, axis) => to - position[axis])
                                return blocks.some(({id: other, min, max}) => {
                                    // the part of the way from the eye to the station's top that lies in the block
                                    const ends = way.map((by, axis) => [min[axis], max[axis]].map(side => (side - position[axis]) / by).sort((a, b) => a - b)) // prettier-ignore
                                    const [into, out] = [
                                        Math.max(...ends.map(([from]) => from)),
                                        Math.min(...ends.map(([, to]) => to))
                                    ]
                                    return other !== `station ${id}` && into < out && into < 1 && out > 0
                                })
                            })
                        })
                    const sound = layouts.map(json => {
                        const room = readRoom(json),
                            grid = roomGrid(room)
                        return [
                            ...checkRoom(json),
                            ...hidden(room).map(({id}) => `${id}: it is hidden`),
                            ...[...json.stations, ...json.furniture]
                                .filter(({build}) => !isFitting(build))
                                .map(({build}) => `no builder ${build}`),
                            ...json.decorations.filter(({kind, look}) => !LOOKS[kind][look]).map(({look}) => `no look ${look}`),
                            ...json.dressing
                                .filter(({wall, piece}) => !(wall ? canHang : canLie)(piece))
                                .map(({piece}) => `no piece ${piece}`),
                            ...json.characters.filter(({build}) => !CAST[build]).map(({build}) => `no character ${build}`),
                            ...(json.motion && !MOTIONS[json.motion.build] ? [`no motion ${json.motion.build}`] : []),
                            ...(TRADES[json.trade] ? [] : [`no trade ${json.trade}`]),
                            ...json.stations.flatMap(({on = []}) => on.filter(name => !isProp(name))).map(name => `nothing small ${name}`), // prettier-ignore
                            ...room.stations.filter(({id, stand}) => !grid.isFree(...grid.cellOf(stand)) || whereInRoom(room, stand).station !== id).map(({id}) => `${id}: one is not at it before it`), // prettier-ignore
                            ...room.portals
                                .filter(({id, stand}) => whereInRoom(room, stand).portal !== id)
                                .map(({id}) => `${id}: one is not at it before it`)
                        ]
                    })
                    /** What is wrong with the counting house with one thing changed. */
                    const counting = layouts.find(({space}) => space === "counting")
                    const broken = change => {
                        const json = copy(counting)
                        change((list, id) => json[list].find(one => one.id === id), json)
                        return checkRoom(json).join("; ")
                    }
                    const faults = [
                        broken(of => (of("stations", "payables").at = [0.3, 6.9])),
                        broken(of => (of("stations", "home").at = [9.5, 2.4])),
                        broken(of => (of("stations", "home").at = [5, 6])),
                        broken(of => (of("stations", "home").shape = "throne")),
                        broken(of => (of("decorations", "arDue").kind = "pie")),
                        broken(of => (of("decorations", "arDue").station = "attic")),
                        broken(of => (of("decorations", "arDue").at = [4, 1, 0])),
                        broken(of => delete of("decorations", "arDue").reading),
                        broken(of => (of("portals", "staff").at = [7.6, 9])),
                        broken(of => delete of("zones", "back").title),
                        broken(of => (of("zones", "front").area = [0, 9, 16, 6])),
                        broken(of => (of("zones", "close").area = [0, 11.5, 4.6, 3])),
                        broken(of => (of("stations", "home").stand = [-3, 2])),
                        broken((_, json) => json.portals.shift()),
                        broken(of => (of("anchors", "entry").face = "up")),
                        broken(of => delete of("characters", "counterfoil").at),
                        broken(of => (of("characters", "counterfoil").station = "attic")),
                        broken((_, json) => delete json.lights[0].at),
                        broken((_, json) => (json.lights[0].at = [50, 3, 5])),
                        broken(of => delete of("counters", "invoices").app),
                        broken(of => (of("stations", "ledger").acts = ["post the ledger"])),
                        broken((_, json) => (json.motion = {station: "ledger", build: "gear", at: [4, 1, 0]})),
                        broken((of, json) => {
                            // sacks on all three sides of the ledger's stand
                            json.clear = []
                            of("stations", "home").at = [9.5, 5.6]
                            json.furniture = [[6.6, 1.9, 1, 3], [12.4, 1.9, 1, 3], [9.5, 3.7, 6.8, 0.5]].map(([x, z, w, d]) => ({zone: "back", shape: "crate", build: "sacks", at: [x, z], size: [w, d], face: "south"})) // prettier-ignore
                        })
                    ]
                    const json = counting,
                        [closed, bay] = ["back", "close"].map(id => cut(json, {closed: [id]})),
                        grid = roomGrid(readRoom(closed), {closed: ["back"]}),
                        isBehind = ({zone}) => zone !== "front"
                    // what moves by itself is with its station: not in a zone that is closed, nor where the station is none to them
                    const bargain = layouts.find(({space}) => space === "bargain"),
                        motions = [{}, {closed: ["back"]}, {plain: [bargain.motion.station]}].map(
                            how => !!cut(bargain, how).motion
                        )
                    // the guided walks, whose stations are of these rooms; and one with something wrong
                    const {plan, walks} = JSON.parse(told),
                        town = readLayout(plan),
                        roomOf = house => layouts.find(({space}) => space === house) || null,
                        walked = walks.map(walk => checkWalk(walk, {town, roomOf})),
                        [first] = walks,
                        wrong = [
                            {...first, sequence: "1", about: ""},
                            {
                                ...first,
                                stops: [
                                    {at: "gate", say: "Here."},
                                    {at: "nowhere", title: "No", say: "No."}
                                ]
                            },
                            {...first, stops: [{at: "barn", station: "attic", say: "One. Two. Three."}, {at: "square", title: "Square", station: "attic", try: {screen: "Commons"}}]}, // prettier-ignore
                            {...first, path: "distribution"},
                            {...first, path: "none", stops: []}
                        ].map(walk => checkWalk(walk, {town, roomOf}).map(fault => fault.slice(first.id.length + 2)))
                    return {
                        walks: {walked, wrong},
                        sound,
                        faults,
                        motions,
                        closed: {
                            titles: [...closed.zones, ...closed.portals].map(({id, title}) => `${id} ${title}`),
                            keys: [...new Set(closed.shapes.flatMap(shape => Object.keys(shape)))].sort(),
                            shapes: closed.shapes.length - [...json.stations, ...json.furniture].filter(isBehind).length,
                            rest: ["stations", "furniture", "dressing", "lights", "characters", "clear"].flatMap(list =>
                                closed[list].filter(isBehind)
                            ),
                            decorations: closed.decorations.length,
                            free: grid.isFree(...grid.cellOf([9.5, 8]))
                        },
                        bay: [
                            bay.zones.filter(({title}) => title).length,
                            bay.shapes.length,
                            bay.stations.length - json.stations.length
                        ]
                    }
                },
                JSON.stringify({plan: JSON.parse(files.read(WORLD + "exterior.json")), walks})
            )
        },
        then({walks: {walked, wrong}, sound, faults, motions, closed, bay}) {
            assert.deepEqual(walked, walks.map(() => [])) // prettier-ignore
            assert.deepEqual(wrong, [
                ["about: there is none", "sequence: it is no number"],
                ["stop 1: it is no house and has no title", "stop 2: there is no nowhere in the town"],
                [
                    "stop 1: it is one sentence, or two",
                    "stop 1: there is no station attic in barn",
                    "stop 2: nothing is said there",
                    "stop 2: what to try is no page of an app",
                    "stop 2: only a house has a station"
                ],
                ["path: its stops are not those of distribution"],
                ["stops: a walk has two at least", "path: there is no path none"]
            ])
            // and no layout lies there that no house has
            assert.deepEqual(names.concat("exterior", "meeting").sort(), written.sort())
            assert.deepEqual(sound, [...names, ...meeting].map(() => [])) // prettier-ignore
            const wanted = [
                /payables: it stands outside back/,
                /it stands where (home|ledger) stands/,
                /home: it stands on the ground that is to stay clear/,
                /home: there is no shape throne/,
                /arDue: there is no kind pie/,
                /arDue: there is no station attic/,
                /arDue: it is not at receivables/,
                /arDue: it names no reading/,
                /staff: it is in no wall/,
                /back: it has no title/,
                /front: it lies over back/,
                /close: it does not lie in a back zone/,
                /home: one stands outside back before it/,
                /portals: no door leads to the street/,
                /entry: face up is not a side/,
                /counterfoil: at is not a place/,
                /counterfoil: there is no station attic/,
                /lights: at is not a place/,
                /lights: it is outside back/,
                /invoices: it names no app/,
                /ledger: acts is not a list of acts/,
                /motion: it is not at ledger/,
                /ledger: no way leads there from/
            ]
            wanted.forEach((pattern, at) => assert.match(faults[at], pattern))
            const titles = ["front Front office", "back undefined", "street undefined", "staff undefined"]
            assert.deepEqual(closed, {titles, keys: ["at", "shape", "size"], shapes: 0, rest: [], decorations: 0, free: false})
            assert.deepEqual(bay, [2, 1, -1])
            assert.deepEqual(motions, [true, false, false])
        }
    }
)

feature(
    "a layout that is made is what its file gives, and each venue has its seats, which one can walk to; furniture of each trade has room for books and marks and stays in its place; and what does not fit is said by name",
    {
        when() {
            return page.evaluate(
                async texts => {
                    const {groups, houses, roles, venues, rows} = JSON.parse(texts)
                    const {
                        furnish,
                        seated,
                        checkVenue,
                        copy,
                        written,
                        readRoom,
                        buildFitting,
                        buildWall,
                        buildFoot,
                        buildFloor,
                        SIDES,
                        TRADES,
                        MOTIONS
                    } = rooms
                    const made = groups.map(([id, group]) => [id, written(furnish(houses.find(house => house.id === id), group))]) // prettier-ignore
                    // ---- the venues ----
                    const seatedAs = rows.map(([id, file]) => [id, written(seated(file))])
                    const sound = await Promise.all(venues.map(({id, world, room}) => checkVenue(id, world, room))),
                        venueOf = name => venues.find(({id}) => id === name),
                        /** What is wrong with a venue with one thing changed. */
                        broken = async (name, change) => {
                            const {id, world, room} = copy(venueOf(name))
                            change({world, room})
                            return (await checkVenue(id, world, room)).join("; ")
                        },
                        of = (list, id) => list.find(one => one.id === id),
                        seats = ({places}) => places.filter(({kind}) => kind === "plaque"),
                        thing = {zone: "room", shape: "crate", build: "sacks", face: "south"}
                    const unsound = await Promise.all([
                        broken("summit", ({room}) => delete room.outside),
                        broken("summit", ({room}) => (room.outside = "moon")),
                        broken(
                            "summit",
                            ({room}) => (room.dressing = [{zone: "room", wall: "west", piece: "window", at: [5, 1]}])
                        ),
                        broken("summit", ({room}) => (room.partitions = [{kind: "solid", line: [[4, 5], [10, 5]]}])), // prettier-ignore
                        broken("greathall", ({room}) => (room.high = 40)),
                        broken("summit", ({world}) => (world.world = "peak")),
                        broken("greathall", ({world}) => (world.seats = 47)),
                        broken("greathall", ({world}) => (world.capacity = 51)),
                        broken("summit", ({world}) => (world.entry.anchor = "attic")),
                        // a seat behind sacks, in the corner beside the telescope
                        broken("summit", ({world, room}) => {
                            room.furniture = room.furniture.filter(({build}) => build !== "telescope")
                            room.furniture.push({...thing, at: [2.1, 10.2], size: [0.5, 3.4]}, {...thing, at: [0.98, 8.7], size: [1.7, 0.5]}) // prettier-ignore
                            room.places.push({kind: "plaque", at: [0.5, 0.86, 11.3], turn: 0, size: [1.3, 1.077]})
                            world.seats++
                        }),
                        (() => {
                            try {
                                const [, hall] = rows.find(([id]) => id === "greathall")
                                return seated({...hall, rows: {...hall.rows, seats: 11}})
                            } catch (err) {
                                return err.message
                            }
                        })(),
                        // into the steps behind the last row
                        broken("clifftheatre", ({room}) => delete room.within),
                        broken("clifftheatre", ({room}) => (room.within = [12, 6])),
                        broken("greathall", ({room}) => (seats(room)[0].at[0] = seats(room)[2].at[0] - 0.4)),
                        broken("greathall", ({room}) =>
                            room.places.forEach(place => place.kind === "screen" && (place.at[1] = 0.5))
                        ),
                        broken("greathall", ({room}) => (room.places = room.places.filter(({station}) => station !== "screen2"))),
                        broken("summit", ({world, room}) => {
                            room.places = room.places.filter(({kind}) => kind !== "plaque")
                            world.seats = 0
                        }),
                        broken("summit", ({world}) => delete world.title),
                        broken("clifftheatre", ({room}) => delete of(room.stations, "screen").high),
                        broken("clifftheatre", ({room}) => (of(room.stations, "screen").high = 12)),
                        broken("clifftheatre", ({room}) => (of(room.stations, "screen").wall = "up"))
                    ])
                    // ---- a screen over a stage is seen through by who speaks before it and looks at those who listen, and by who looks at all of it from behind ----
                    const fadedIn = (room, {person, yaw, distance}) => {
                        const rig = new rooms.Rig(),
                            curve = rooms.curveOf(room),
                            fit = rooms.fitOf(room.extent, {fov: 50, aspect: 1.6, yaw, curve}),
                            view = {distance: distance || fit.distance, yaw},
                            [x, z] = person
                        Object.assign(rig, {curve, person: [x, 0, z], goal: {...view, target: distance ? [x, 0, z] : rooms.aimOf(room.extent, person, view, fit)}}) // prettier-ignore
                        rig.setBlocks(rooms.blocksOfRoom(room))
                        rig.step(0.016)
                        return rig.faded.filter(id => id.startsWith("station screen")).map(id => id.slice(8)).join() // prettier-ignore
                    }
                    const seenThrough = ["greathall", "clifftheatre"].map(name => {
                        const room = readRoom(venueOf(name).room),
                            [{stand}] = room.stations,
                            [{at}] = room.anchors
                        return [
                            [6, 9, 14, 20].every(distance => fadedIn(room, {person: stand, yaw: Math.PI, distance}).includes("screen")), // prettier-ignore
                            ...[0, 1, 2, 3].map(turn => fadedIn(room, {person: at, yaw: (turn * Math.PI) / 2}))
                        ]
                    })
                    const faults = [],
                        build = ["desk", "counter", "table", "bench", "lectern", "wallboard", "cabinet", "shelf", "rack", "hearth"] // prettier-ignore
                    // the ways to build a thing differ by few words of its trade; what it is painted with is looked at as data
                    for (const [
                        trade,
                        {
                            hangs,
                            stands,
                            legs,
                            case: front,
                            fire,
                            face,
                            plan,
                            floor,
                            front: street,
                            wall,
                            carpet,
                            rose,
                            stage,
                            ...paints
                        }
                    ] of Object.entries(TRADES)) {
                        // prettier-ignore
                        const used = [plan, ...Object.values(paints), ...Object.values(rose || {}), ...(stage || []), ...Object.values(carpet || {}), ...Object.entries(wall?.[1] || {}).flatMap(([part, paint]) => (part === "stones" ? [] : [paint])), ...[floor, street].flatMap(one => one?.slice(1, 3) || [])] // prettier-ignore
                        for (const paint of used) if (paint && !(roles[paint[0]] && paint[1] >= 0 && paint[1] < 8)) faults.push(`${trade}: there is no ${paint}`) // prettier-ignore
                    }
                    for (const trade of rooms.fewest(Object.keys(TRADES), rooms.waysOf)) {
                        for (const one of build) {
                            const thing = {id: one, shape: "desk", build: one, width: 2.6, depth: 1.3, create: true, on: ["lamp"]}, // prettier-ignore
                                {mesh, books, slips, marks, top} = buildFitting(thing, null, trade),
                                {min, max} = mesh.bounds
                            const isIn = [0, 2].every(axis => min[axis] > -[1.45, 0, 0.85][axis] && max[axis] < [1.45, 0, 0.85][axis]) // prettier-ignore
                            // a leg that leans goes a little into the floor
                            if (!isIn || min[1] < -0.04 || max[1] > 2.8) faults.push(`${trade} ${one}: ${min} to ${max}`)
                            if (!(books[0].wide > 0.4 && marks.wide > 1.2 && slips && top)) faults.push(`${trade} ${one}: no room on it`) // prettier-ignore
                        }
                        const json = {...furnish(houses[0], {trade, stations: []}), space: trade},
                            emblem = json.dressing.find(({piece}) => piece === "emblem")
                        // the sign of the house is a point here, about which nothing of the wall stands out
                        emblem.size = 0
                        const room = readRoom(json),
                            walls = SIDES.map(side => buildWall(room, side).wall)
                        for (const mesh of [...walls, ...SIDES.map(side => buildFoot(room, side)), buildFloor(room)])
                            if (!(mesh.triangles > 10)) faults.push(`${trade}: a part of the room is not there`)
                        const {positions} = walls[SIDES.indexOf(emblem.wall)]
                        for (let at = 0; at < positions.length; at += 3) {
                            const aside = Math.abs(positions[at] - emblem.at[0])
                            if (aside > 0.001 && aside < 0.6 && positions[at + 2] > 0.13) {
                                faults.push(`${trade}: a post stands through the sign of the house`)
                                break
                            }
                        }
                    }
                    // on the small map a room is told from one that is closed and from that of another trade, by day and in the evening
                    for (const dark of [false, true]) {
                        const inks = rooms.inksOf(roles, {dark}),
                            partsOf = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)),
                            floors = [["closed", ["roofSlate", 5]], ...Object.entries(TRADES).map(([trade, {plan}]) => [trade, plan])]
                                .map(([trade, plan]) => [trade, partsOf(inks(...plan))]) // prettier-ignore
                        floors.forEach(([trade, floor], at) => {
                            for (const [other, one] of floors.slice(at + 1))
                                if (Math.hypot(...floor.map((part, of) => part - one[of])) < (trade === "closed" ? 25 : dark ? 8 : 20)) faults.push(`${trade} and ${other}: one floor on the small map`) // prettier-ignore
                        })
                    }
                    // a third slip lies at the left of the other two, on ground that no mark has
                    const slipsOf = create => {
                        const {marks, slips} = buildFitting({id: "a", shape: "desk", build: "desk", width: 2.6, depth: 1.3, create}, null, "hall"), // prettier-ignore
                            {min, max} = rooms.laySlips({at: [0, 0], turn: 0}, slips, create.length || 2).box
                        return {left: min[0] - marks.at[0] - marks.wide / 2, right: max[0]}
                    }
                    const slips = [true, ["a", "b", "c"]].map(slipsOf)
                    for (const [name, one] of Object.entries(MOTIONS)) if (!(one().moving.triangles > 10 && one().act)) faults.push(name) // prettier-ignore
                    const desk = {id: "a", title: "A", build: "desk", screens: []},
                        saw = {build: "yard.saw", shape: "table", wide: 2, deep: 1},
                        refused = [
                            {stations: Array.from({length: 12}, (_, at) => ({...desk, id: "a" + at, wide: 3}))},
                            {stations: [{...desk, build: "throne"}]},
                            {stations: [{...desk, readings: [{reading: "sales", kind: "stack", look: "cakes"}]}]},
                            {stations: [{...desk, readings: ["one", "two", "three"].map(reading => ({reading, kind: "slips", look: "slips"}))}]}, // prettier-ignore
                            {stations: [desk], motion: {station: "attic", build: "gear"}},
                            {stations: [{...desk, on: ["lamp", "lamp", "lamp", "lamp"]}]},
                            {stations: [{...desk, on: ["unicorn"]}]},
                            {stations: [{...desk, create: ["a", "b", "c", "d"]}]},
                            {stations: [desk], bay: {...desk, id: "b", wide: 4}},
                            {stations: [desk], motion: {station: "a", build: "gear"}, character: {id: "tag", title: "Tag", build: "tallystick", station: "a"}}, // prettier-ignore
                            {stations: [{...desk, build: "yard.saw", wide: 2}]},
                            {stations: [{...desk, build: "yard.saw", shape: "table", wide: 2, deep: 1, readings: [{reading: "one", kind: "slips", look: "slips"}]}]}, // prettier-ignore
                            {
                                stations: [{...desk, ...saw}],
                                character: {id: "tag", title: "Tag", build: "tallystick", station: "a"}
                            },
                            {stations: [{...desk, ...saw}], motion: {station: "a", build: "gear"}},
                            {stations: [desk], hangs: ["moon"]},
                            {stations: [desk], trade: "circus"}
                        ].map(group => {
                            try {
                                furnish(houses[0], {trade: "hall", ...group})
                            } catch (err) {
                                return err.message
                            }
                        })
                    // what a mod builds is taken as its file says it
                    const {stations: [table, home], motion} = furnish(houses[0], {trade: "hall", stations: [{...desk, ...saw}], home: {...saw, screens: [], deep: 2.2}, motion: {station: "a", build: "yard.wheel", at: [0, 1, 0]}}), // prettier-ignore
                        ofMod = [table.build, table.shape, table.size.toSorted().join(), home.size.join(), motion.build].join(" ")
                    return {made, faults, refused, ofMod, slips, seatedAs, sound, unsound, seenThrough}
                },
                // as text: lists that lie so deep do not arrive
                JSON.stringify({
                    groups,
                    houses,
                    venues,
                    rows,
                    roles: JSON.parse(files.read("screen/threestatic/kits/palette.json")).roles
                })
            )
        },
        then({made, faults, refused, ofMod, slips, seatedAs, sound, unsound, seenThrough}) {
            for (const [id, text] of seatedAs) assert.equal(text, files.read(`mod/venues/${id}/room.json`), `${id}: run node build/rooms.mjs`) // prettier-ignore
            assert.ok(venues.length >= 4 && rows.length >= 2)
            assert.deepEqual(sound, venues.map(() => [])) // prettier-ignore
            const wrong = [/room: it is open to nothing/, /there is no moon/, /it hangs on a wall of an open room/, /an open room has none/, /high/, /it is not called summit/, /it says 47 and has 48/, /capacity: 51/, /entry: there is no such anchor/, /seat 9: nobody can walk to it/, /row 1 is not in two halves/, /ground: at [\d., ]+ it is 0\.\d+ m high/, /within: it is not a point/, /seat 1: seat 3 is on it/, /screen: from seat \d+ it is behind seat/, /screen2: there is nothing on it/, /seats: it has none/, /title: /, /screen: it is drawn 7\.8 m high, and says 1\.9/, /screen: it is drawn 7\.8 m high, and says 12/, /screen: there is no wall up/] // prettier-ignore
            assert.equal(unsound.length, wrong.length)
            wrong.forEach((pattern, at) => assert.match(unsound[at], pattern))
            assert.deepEqual(seenThrough, [[true, "", "", "screen,screen2", ""], [true, "", "", "screen", ""]]) // prettier-ignore
            for (const [house, text] of made) assert.equal(text, files.read(`mod/millrace/world/${house}.json`), `${house}: run node build/rooms.mjs`) // prettier-ignore
            assert.deepEqual(faults, [])
            const wanted = [/do not fit along the walls/, /no furniture throne/, /no look cakes/, /need .* m more than it has/, /no station attic/, /a: 4 small things/, /a: .* called unicorn/, /a: 4 forms/, /b: it is 4 m wide/, /a: a motion has the place of the character tag/, /a: yard\.saw is a mod's, which needs its shape/, /a: no reading has a place on yard\.saw/, /tag: nobody can stand on yard\.saw/, /a: a motion on yard\.saw.* needs its at/, /called moon/, /no trade circus/] // prettier-ignore
            assert.equal(refused.length, wanted.length)
            ofMod == "yard.saw table 1,2 2,2.2 yard.wheel"
            for (const {left, right} of slips) assert.ok(left > -0.02 && right < 1.3, JSON.stringify(slips))
            wanted.forEach((pattern, at) => assert.match(refused[at], pattern))
        }
    }
)

feature(
    "a decoration of any look is another picture in each state, says no number it has not, and is not there when its reading is missing",
    {
        when() {
            return page.evaluate(() => {
                const {layouts, STATES, KINDS, LOOKS, buildDecoration} = rooms,
                    faults = []
                for (const {kind, look} of Object.entries(LOOKS).flatMap(([kind, each]) =>
                    Object.keys(each).map(look => ({kind, look}))
                )) {
                    const rows = ["clear", "blocked"].map(state => ({title: "a", state, value: 0.5})),
                    built = STATES.map(state => buildDecoration({kind, look, state, value: state === "zero" ? 0 : 7, other: 4, before: 9, of: 10, late: 0, rows: state === "zero" ? [] : rows})),
                    prints = built.filter(Boolean).map(({positions, uvs}) => `${positions.length} ${positions.reduce((sum, at, i) => sum + at * ((i % 7) + 1), 0).toFixed(3)} ${uvs.reduce((sum, at) => sum + at, 0).toFixed(3)}`) // prettier-ignore
                    if (built[STATES.indexOf("missing")]) faults.push(`${look}: it is there without a reading`)
                    if (new Set(prints).size !== 5) faults.push(`${look}: ${new Set(prints).size} pictures in five states`)
                    if (built.some(one => one && one.triangles > 3000)) faults.push(`${look}: ${Math.max(...built.map(one => (one ? one.triangles : 0)))} triangles`) // prettier-ignore
                    // the foot of a board that leans back goes a little deeper than its middle
                    if (built.some(one => one && one.bounds.min[1] < -0.04))
                        faults.push(
                            `${look}: it goes ${built.map(one => one && one.bounds.min[1].toFixed(3)).join()} into what it stands on`
                        )
                }
                // a facility with more aisles than small racks stand on the table: the full ones are among them, and the card says how many there are
                const shares = Array.from({length: 30}, (_, at) => (at === 9 || at > 27 ? 0.95 : at / 50)),
                    of = list => ({kind: "model", look: "racks", state: "ok", value: 0.95, rows: list.map(value => ({title: "a", value}))}), // prettier-ignore
                    trianglesOf = list => buildDecoration(of(list)).triangles,
                    [shown] = rooms.cardOf("racks", {room: rooms.readRoom(layouts.find(({space}) => space === "barn")), view: {stations: [{id: "racks", readings: ["racks"]}]}, readings: {racks: of(shares)}}, String, (text, {count, all}) => `${count} of ${all}`).readings // prettier-ignore
                return {
                    faults,
                    kinds: [KINDS, Object.keys(LOOKS)],
                    // a pile follows what is said to be normal there
                    steps: [1, 5, 20, 30, 31].map(value => [rooms.stepOf(value), rooms.stepOf(value, {low: 20, high: 30})]),
                    unknown: buildDecoration({kind: "pie", state: "ok", value: 1}),
                    aisles: rooms.standing(of(shares).rows).map(({value}) => shares.indexOf(value)),
                    isDrawn: trianglesOf(shares) === trianglesOf([0.95, ...shares.slice(-11)]),
                    note: shown.note
                }
            })
        },
        then({faults, kinds, steps, unknown, aisles, isDrawn, note}) {
            assert.deepEqual(faults, [])
            assert.deepEqual(kinds[0].slice().sort(), kinds[1].sort())
            assert.deepEqual(steps, [[1, 1], [2, 1], [3, 2], [3, 2], [3, 3]]) // prettier-ignore
            assert.equal(unknown, null)
            // the first 0.95 is that of the three
            assert.deepEqual([aisles, isDrawn, note], [[9, 19, 20, 21, 22, 23, 24, 25, 26, 27, 9, 9], true, "12 of 30"]) // prettier-ignore
        }
    }
)

feature(
    "a room of every way to build one is within its budget, with its books, readings and counters to pick, sinks and fades what is in the way, moves only when it may, and gives all back",
    {
        when() {
            return page.evaluate(async () => {
                const {layouts, readRoom, blocksOfRoom, RoomStage, THREE, world: make} = rooms,
                    answers = []
                // what is made is counted, to see that it is all given back
                let alive = 0
                for (const kind of [
                    THREE.BufferGeometry,
                    THREE.MeshLambertMaterial,
                    THREE.MeshBasicMaterial,
                    THREE.DataTexture
                ]) {
                    const {dispose} = kind.prototype
                    kind.prototype.dispose = function () {
                        if (this.counted) alive--
                        this.counted = false
                        return dispose.call(this)
                    }
                }
                const count = stage => {
                    for (const thing of stage.owned) {
                        if (!thing.counted) alive++
                        thing.counted = true
                    }
                }
                // the fullest first; the others differ in what is said of them alone, which is looked at as data
                const full = ({stations, furniture, dressing, decorations}) => [stations, furniture, dressing, decorations].flat().length, // prettier-ignore
                    waysOf = ({trade, zones, motion, counters = []}) =>
                        [...rooms.waysOf(trade), ...zones.map(({access}) => access), motion ? "moves" : "rests", ...(counters.length ? ["counters"] : [])] // prettier-ignore
                for (const json of rooms.fewest(
                    // a room one meets in has no shelf of books; how one looks is VenuePictures' (the acceptance suite)
                    layouts.filter(({places}) => !places).sort((a, b) => full(b) - full(a)),
                    waysOf
                )) {
                    const room = readRoom(json),
                        world = make(),
                        faults = [],
                        [bay] = room.bays
                    const view = {
                        stations: room.stations.map(({id, screens, create}) => ({id, books: screens.map(name => ({name, title: name, path: name})), slips: create ? [{path: "New"}] : []})), // prettier-ignore
                        index: Array.from({length: 24}, (_, at) => ({name: "Section" + at, path: "Section" + at})),
                        counters: room.counters.slice(0, 1),
                        bays: bay ? {[bay.id]: "closed"} : {}
                    }
                    const stage = await RoomStage.make(world, {
                        room,
                        view,
                        level: "high",
                        report: (part, err) => faults.push(`${part}: ${err.message}`)
                    })
                    const kinds = () => stage.targets.reduce((sum, {kind}) => ({...sum, [kind]: (sum[kind] || 0) + 1}), {}),
                        bare = kinds()
                    stage.setReadings(Object.fromEntries(room.decorations.map(({reading}, at) => [reading, at ? {state: "ok", value: 7, of: 10, rows: [{value: 0.5, state: "clear"}]} : {state: "missing"}]))) // prettier-ignore
                    stage.update(0.016, {still: true})
                    count(stage)
                    let [calls, triangles] = [0, 0]
                    stage.group.traverseVisible(thing => {
                        if (!thing.isMesh) return
                        calls++
                        triangles += thing.geometry.index.count / 3
                    })
                    // a wall sinks where the camera is, and comes back
                    const walls = () => [...stage.walls].filter(([, {high}]) => !high).map(([side]) => side).join() // prettier-ignore
                    const sunk = [walls()]
                    world.camera.position.set(-20, 20, 5)
                    stage.update(0.016, {still: true})
                    sunk.push(walls())
                    // what is looked through is not picked
                    const [station] = room.stations,
                        at = () => stage.targets.filter(one => (one.station || one.id) === station.id).length,
                        before = at(),
                        blocks = blocksOfRoom(room).filter(({id}) => !stage.solids.has(id))
                    stage.fade([`station ${station.id}`])
                    stage.update(0.016, {still: true})
                    const faded = at(),
                        // drawn after the plaques, or who is behind it would not be there
                        orders = () => new Set(stage.solids.get(`station ${station.id}`).group.getObjectsByProperty("isMesh", true).map(({renderOrder, material}) => renderOrder > 3 && material.transparent)), // prettier-ignore
                        ghosts = [...orders()]
                    stage.fade([])
                    stage.update(0.016, {still: true})
                    ghosts.push(...orders())
                    // in a still world nothing moves; in another the comedy plays, ends, and the drawing rests
                    stage.perform()
                    const isStill = !stage.update(0.016, {still: true})
                    stage.perform()
                    let seconds = 0
                    // it is played again after a while, unless nobody did anything meanwhile
                    const {setTimeout} = window
                    let again = null
                    window.setTimeout = then => (again = then)
                    while (stage.update(0.1, {still: false}) && seconds < 20) seconds += 0.1
                    const plays = [false, true].map(isAwake => {
                        world.isAwake = isAwake
                        again()
                        return stage.motion.playing.size > 0
                    })
                    window.setTimeout = setTimeout
                    stage.setDark(true)
                    const lamps = () => stage.bulbs.filter(({visible}) => visible).length,
                        lit = lamps(),
                        {intensity} = world.hemisphere
                    stage.setLevel("low")
                    // no lamp then, and more light over all in their place
                    const low = [lamps(), world.hemisphere.intensity > intensity]
                    stage.setView({...view, bays: bay ? {[bay.id]: "open"} : {}})
                    count(stage)
                    const {length} = stage.group.children
                    stage.dispose()
                    answers.push({house: json.space, faults, calls, triangles, bare, full: kinds(), wanted: {book: view.stations.flatMap(({books}) => books).length + 24, decoration: Math.max(0, room.decorations.length - 1), counter: view.counters.length, character: room.characters.length}, moves: [room.motion?.build, stage.members.has("the motion")], sunk, blocks: blocks.map(({id}) => id), picks: [before > 0, faded, at() - before], ghosts, isStill, seconds, plays, lit: lit === json.lights.length, low, left: [alive, stage.owned.size, stage.group.children.length], had: length > 10, timer: stage.motion.comedy}) // prettier-ignore
                }
                // a pack whose paints, sky and partition are none shuts no room: each part it cannot build is as without it
                const js = "/files/component/mr-three/screen/threestatic/js/pure/",
                    [{Theme}, {ROOMS}, {meshOf}] = await Promise.all(
                        ["theme", "theme-millrace-rooms", "mesh"].map(name => import(`${js}${name}.mjs`))
                    ),
                    said = [],
                    theme = new Theme(id => said.push(id)),
                    layout = layouts.find(({partitions}) => partitions.length)
                theme.add("base", ROOMS, "millrace")
                theme.add(
                    "pack",
                    {
                        trade: {
                            "*": {
                                floor: ["marble", ["oak", 4]],
                                front: ["marble", ["oak", 4]],
                                wall: ["papered", {}],
                                door: "red"
                            }
                        },
                        outside: {city: () => ({...{base() {}, around: () => "#FFFFFF"}, build: () => ({})})},
                        shell: {partition: () => ({solid: meshOf(mesh => mesh.box(0, 0, 0, 1, 1, 1, "oak")), pane: {}})},
                        // nobody else has this one: what stands there is seen all the same
                        fitting: {"yard.saw": () => ({books: {}})}
                    },
                    "office"
                )
                const stage = await RoomStage.make(make(), {room: readRoom({...layout, outside: "city", stations: layout.stations.map((one, at) => (at ? one : {...one, build: "yard.saw"}))}), theme, report: id => said.push(id)}), // prettier-ignore
                    worn = {
                        saw: stage.solids.get(`station ${layout.stations[0].id}`).group.children.length > 0,
                        said: [...new Set(said)].sort().join(),
                        walls: stage.walls.size,
                        isOut: !!stage.outside.build([9, 9], {}).ground
                    }
                stage.dispose()
                return {answers, worn}
            })
        },
        then({answers, worn}) {
            assert.deepEqual(worn, {saw: true, said: "outside city of office,shell partition of office,shop,the door,the floor,the foot,the wall", walls: 4, isOut: true}) // prettier-ignore
            for (const {
                house,
                faults,
                calls,
                triangles,
                bare,
                full,
                wanted,
                moves: [motion, isThere],
                sunk,
                blocks,
                picks,
                ghosts,
                isStill,
                seconds,
                plays,
                lit,
                low,
                left,
                had,
                timer
            } of answers) {
                log.info(`${house}: ${calls} meshes, ${triangles} triangles`)
                assert.deepEqual(faults, [])
                // each that casts a shadow is drawn twice when the shadow is
                assert.ok(calls <= 80 && triangles <= 150000, `${house}: ${calls} meshes, ${triangles} triangles`)
                assert.ok(!bare.decoration, "a decoration stands before its reading came")
                for (const [kind, count] of Object.entries(wanted)) assert.equal(full[kind] || 0, count, `${house}: ${kind}`)
                assert.equal(isThere, !!motion, `${house}: what moves by itself`)
                assert.deepEqual(sunk, ["south", "west"])
                assert.deepEqual(blocks, [])
                assert.deepEqual(picks, [true, 0, 0])
                assert.deepEqual(ghosts, [true, false])
                assert.ok(isStill && seconds > 1 && seconds < 8, `${house}: it moves for ${seconds} s`)
                assert.deepEqual(plays, [false, true])
                assert.ok(lit && had)
                assert.deepEqual(low, [0, true])
                assert.deepEqual(left, [0, 0, 0])
                assert.equal(timer, null)
            }
        }
    }
)
