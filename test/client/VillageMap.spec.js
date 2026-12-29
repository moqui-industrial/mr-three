// The town's map: what js/pure/map.mjs works out (where the names and the numbers of the stops go, what a search finds, where an arrow
// key leads, what a basket shows, the view beside the card), and the page itself with its paths of the business
// (screen/village/Map.qvue) mounted once with a sample answer made from the real layout. No server.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 768, height: 900}})
        page.allowProblems(/The village( map)? did not load/)
        page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="/libs/quasar/quasar.prod.css"></head><body style="margin:0">
            <main class="q-page m-layout-page"><div id="app"></div></main></body></html>`)
        for (const src of [
            "/libs/vue/vue.global.prod.js",
            "/libs/quasar/quasar.umd.prod.js",
            "/js/MoquiLib.js",
            "/js/MoquiL10n.js",
            "/js/WebrootVue.qvt.js"
        ])
            page.addScript(src)
        page.evaluate(async at => {
            const js = at + "screen/threestatic/js/pure/"
            const [map, layout, paths, places] = await Promise.all(
                ["map", "layout", "paths", "places"].map(name => import(`${js}${name}.mjs`))
            )
            const read = async path => (await fetch(at + path)).text()
            const town = JSON.parse((await read("mod/millrace/world/exterior.json")).replace(/##\w+/g, ""))
            Object.assign(window, {map, layout, paths, places, read, at, town, plan: layout.readLayout(town)})
        }, "/files/component/mr-three/")
    }
})
let page

feature(
    "names cover no other, no open door and no stop's number, keep by their own houses, and every open house keeps a mark; a search knows either name, and keys, baskets, view and paths follow their rules",
    {
        when() {
            const placed = page.evaluate(() => {
                const {placeNames, placeBoth, roomOf, roomOfRow, stepOf, viewOf, builtOf, weightOf, UNIT} = map
                const rooms = ["barn", "counting", "proofyard"]
                // within a few pixels of what the page has: narrow letters and wide ones, larger for a landmark, and the way into a room
                const long = words => [...words].reduce((sum, one) => sum + (/[ifjlrt ’]/i.test(one) ? 4.6 : /[mw]/i.test(one) ? 11.5 : 8.2), 0), // prettier-ignore
                    widthOf = ({title, app, landmark, isRoom}) => Math.max(long(title) * (landmark ? 1.12 : 1), long(app) * 0.9) + (isRoom ? 50 : 16) // prettier-ignore
                const all = paths.pathsOf(plan),
                    stops = Object.entries(paths.stopsAt(paths.shownOf(all, paths.chosenOf("full", all))))
                const built = builtOf(plan),
                    faults = [],
                    named = {},
                    paid = {}
                const meets = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
                const around = ([x, z], scale, by) => ({x: x * scale - by, y: z * scale - by, width: by * 2, height: by * 2})
                const far = ({x, y, width, height}, {min, max}, scale) => {
                    const [a, b] = [x + width / 2, y + height / 2]
                    const [aside, down] = [[a, min[0], max[0]], [b, min[1], max[1]]].map(([at, low, high]) => Math.max(low * scale - at, 0, at - high * scale)) // prettier-ignore
                    return Math.hypot(aside, down)
                }
                const gap = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width), Math.max(0, a.y - b.y - b.height, b.y - a.y - a.height)) // prettier-ignore
                // the numbers of the stops stand in four of them
                for (const [size, width, height, text, few, isWalked] of [
                    ["small phone", 360, 640, 1, true],
                    ["phone", 375, 761, 1, true, true],
                    ["phone, all open", 375, 761, 1, false, true],
                    ["laptop", 1024, 717, 1, true],
                    ["laptop, all open", 1280, 669, 1, false, true],
                    ["desk", 1440, 850, 1, false, true],
                    ["large text", 1280, 800, 2, true],
                    ["large text, all open", 1280, 800, 2, false, true]
                ]) {
                    const isOpen = ({id, app}) => !!app && (!few || ["barn", "clockhouse", "postloft"].includes(id)),
                        houses = plan.houses.map(house => ({
                            ...house,
                            doorAt: house.app ? house.doorAt : null,
                            open: isOpen(house)
                        }))
                    const names = houses
                        .filter(({app}) => app)
                        .map(({id, box, title, app, door, front, landmark, open}) => ({
                            id,
                            box,
                            open,
                            side: door || front,
                            weight: weightOf({door: open ? "open" : "shuttered", landmark}),
                            width: widthOf({title, app, landmark, isRoom: open && rooms.includes(id)}) * text,
                            height: (landmark ? 44 : 40) * text,
                            small: open ? {width: 16 * text, height: 16 * text} : {width: 8, height: 8},
                            ...(open && {mark: {width: 27 * text, height: 24 * text, past: 27 * text - 7, over: 13 * text}})
                        }))
                    // another house that a name would be read as: any for a closed one, and for an open one another that is open and plainly nearer
                    const nearer = (id, open, room, scale) => {
                        const own = far(room, plan.houseOf(id).box, scale) - (open ? 12.01 : 0.01)
                        return houses.find(house => house.id !== id && (house.open || !open) && far(room, house.box, scale) < own)
                    }
                    const whole = viewOf(built, {width, height}, width < 700 ? {top: 110} : {}).k * UNIT
                    for (const scale of [whole * 0.8, whole, whole * 1.3, whole * 2.21]) {
                        const step = stepOf(scale, whole),
                            places = placeNames(names, houses, step, built),
                            say = text => faults.push(`${size}, scale ${scale.toFixed(1)}: ${text}`)
                        if (!(step <= scale * 1.0001 && scale < step * 1.1201)) say(`its step is ${step}`)
                        if (scale === whole) named[size] = names.filter(({id, open}) => open && places[id].form === "full").length
                        // the names of closed houses take only the room that is left
                        const alone = few ? placeNames(names.filter(({open}) => open), houses, step, built) : {} // prettier-ignore
                        for (const [id, {place, form}] of Object.entries(alone))
                            if (place !== places[id].place || form !== places[id].form) say(`${id} gives way to a closed house`)
                        // the names hold still within a step, so they are looked at where it ends as well
                        for (const seen of [step, step * 1.119]) {
                            const shown = names
                                .filter(({id}) => places[id].form === "full")
                                .map(item => ({...item, room: roomOf(item, places[item.id].place, seen, built)}))
                                .map(item => ({...item, parts: [item.room.name, item.room.mark].filter(Boolean)}))
                            for (const {id, open, parts, room} of shown) {
                                const covers = thing => parts.some(part => meets(part, thing))
                                for (const other of shown)
                                    if (id < other.id && other.parts.some(covers)) say(`${id} covers ${other.id}`)
                                for (const {id: other, at, doorAt, open: isEntered} of houses) {
                                    if (other === id) continue
                                    if (doorAt && (isEntered || !open) && covers(around(doorAt, seen, 0.01)))
                                        say(`${id} covers the door of ${other}`)
                                    if (places[other]?.form === "small" && isEntered && covers(around(at, seen, 6)))
                                        say(`${id} covers the mark of ${other}`)
                                }
                                const near = nearer(id, open, room.name, seen)
                                if (near) say(`${id} stands by ${near.id}`)
                            }
                        }
                        for (const {id, open} of names) if (open && places[id].form === "out") say(`nothing is left of ${id}`)
                        if (!isWalked || scale > whole * 2) continue
                        // with the full walk on, about the scale of the whole town: its numbers stand free of each other, of every name and of
                        // what waits, and each by its own house; and where there is no such place, the shapes without them
                        const rows = stops.map(([id, {length}]) => {
                                const {at, step, out} = plan.houseOf(id),
                                    wide = side => ({width: (length * (side + 2) - 2) * text, height: side * text})
                                return {id, at, step, out, ...wide(22), small: wide(10), clear: 16 * text}
                            }),
                            both = placeBoth(names, rows, houses, step, built),
                            boxes = rows.map(row => ({
                                id: row.id,
                                ...both.rows[row.id],
                                ...roomOfRow(row, both.rows[row.id], step)
                            })),
                            kept = names.filter(({id}) => both.names[id].form === "full"),
                            signs = [
                                ...houses.map(({id, step: at}) => ({id, ...around(at, step, 0)})),
                                ...kept.flatMap(item => Object.values(roomOf(item, both.names[item.id].place, step, built)).filter(part => part?.width).map(part => ({id: item.id, ...part}))) // prettier-ignore
                            ]
                        for (const item of kept) {
                            const near = nearer(item.id, item.open, roomOf(item, both.names[item.id].place, step, built).name, step) // prettier-ignore
                            if (near) say(`with the numbers ${item.id} stands by ${near.id}`)
                        }
                        let close = 0
                        for (const box of boxes) {
                            const covers = thing => meets(box, thing),
                                nearest = (...ids) =>
                                    Math.min(...signs.filter(({id}) => ids.includes(id)).map(sign => gap(box, sign)))
                            for (const other of [...boxes, ...signs.slice(houses.length)])
                                if (other !== box && covers(other)) say(`the number at ${box.id} covers ${other.id}`)
                            for (const {id, at, open} of houses)
                                if (covers(around(at, step, open ? 12 * text : 4)))
                                    say(`the number at ${box.id} covers the middle of ${id}`)
                            if (box.x < built.min[0] * step || box.x + box.width > built.max[0] * step)
                                say(`the number at ${box.id} is cut off`)
                            if (box.form !== "full") continue
                            const own = nearest(box.id)
                            if (own > 22 * text) say(`the number at ${box.id} is far from it`)
                            const [by] = houses.filter(({id}) => id !== box.id).sort((a, b) => nearest(a.id) - nearest(b.id))
                            if (nearest(by.id) < own) say(`the number at ${box.id} stands by ${by.id}`)
                            if (nearest(by.id) < 11 * text) close++
                        }
                        const count = places => names.filter(({id, open}) => open && places[id].form === "full").length
                        const small = boxes.filter(({form}) => form !== "full").length
                        if (scale >= whole)
                            paid[size] = [...(paid[size] || []), {lost: count(places) - count(both.names), small, close}]
                    }
                }
                return {faults, named, paid}
            })
            const ruled = page.evaluate(async () => {
                const {
                    found,
                    nextPlace,
                    markOf,
                    changedCounts,
                    viewOf,
                    viewsOf,
                    heldView,
                    viewWith,
                    besideCard,
                    houseAt,
                    frameOf,
                    builtOf,
                    UNIT
                } = map
                const entries = [
                    {id: "counting", names: ["Counting house", "Contabilidad"], place: "The Square"},
                    {id: "clock", names: ["Clock house", "Común"], place: "The Square"},
                    {id: "scales", names: ["Factors’ scales", "Purchasing"], place: "Waterside"},
                    {id: "seal", names: ["Seal house", "Admin"], place: "Guildside", closed: true},
                    {id: "loft", names: ["Atelier de l’horloge", "R & D"], place: "Waterside"}
                ]
                const find = text => found(entries, text).map(({id}) => id).join(" ") // prettier-ignore
                const parcel = (state, value) => ({state, value})
                const failed = markOf({state: "failed", parcels: [parcel("failed", null)]}),
                    stale = markOf({state: "stale", parcels: [parcel("stale", 2), parcel("zero", 0), parcel("missing", null)]})
                // three lists that wait for the same choice say so once
                const choice = markOf({
                    state: "missing",
                    parcels: [1, 2, 3].map(() => ({...parcel("missing", null), label: "Picks", note: "Choose a facility"}))
                })
                const size = {width: 400, height: 600},
                    whole = viewOf(plan.extent, size, {top: 100}),
                    near = {x: 0, y: 0, k: 2},
                    ground = frameOf(plan.extent),
                    held = heldView({x: 1e6, y: -1e6, k: 1}, size, ground)
                // where a name of 100 by 60 pixels at the barn comes to be in the window, under what lies over it
                const shown = (...covers) => {
                    const {x, y} = viewWith(near, {x: 1200, y: -380, width: 100, height: 60}, size, covers)
                    return [1200 + x, -380 + y]
                }
                // names of 100 by 40 pixels, the first of them under a card of 300 by 150 that lies over the woods: how far the map goes to the right
                const names = [
                        [250, 20],
                        [200, 300],
                        [600, 20]
                    ].map(([x, y]) => ({x, y, width: 100, height: 40})),
                    besides = [
                        [names, 1280],
                        // no more room than that at the right, and none that is needed, and a card as wide as a phone, which the view goes below
                        [names, 750],
                        [names.slice(1), 1280],
                        [names, 400]
                    ].map(
                        ([names, width]) =>
                            besideCard({x: 0, y: 0, k: 1}, names, {width: 300, height: 150}, {width, height: 800}).x
                    )
                const at = ([x, z], {x: left, y: top, k}) => [x * UNIT * k + left, z * UNIT * k + top]
                // the switches of the paths open over the corner, on windows and with text of any size: the town keeps seven tenths of its scale,
                // and the stops are in view beside the card or under it, but for one window that is too low for that (a tablet, text at 150 %);
                // shut, and when it is asked for, all of the town is in view
                const built = builtOf(plan),
                    boxes = paths.pathsOf(plan).flatMap(path => (path.stops || []).map(({at}) => plan.houseOf(at).box)),
                    stops = {
                        min: [0, 1].map(axis => Math.min(...boxes.map(({min}) => min[axis]))),
                        max: [0, 1].map(axis => Math.max(...boxes.map(({max}) => max[axis])))
                    },
                    crowded = []
                for (const [width, height, card, high, shut, isLow] of [
                    [375, 650, 344, 384, 90],
                    [760, 650, 348, 568, 100],
                    [768, 974, 348, 755, 100],
                    [768, 974, 522, 546, 106, true],
                    [1024, 718, 522, 550, 106],
                    [1280, 750, 348, 668, 100]
                ]) {
                    const size = {width, height},
                        {first, whole} = viewsOf(built, size, {width: card, height: high, shut}, stops),
                        alone = viewsOf(built, size, {width: card, height: shut, shut}, stops).first,
                        isClear = (part, view, low) => {
                            const [[left, top], [right, bottom]] = [at(part.min, view), at(part.max, view)]
                            return right <= width && bottom <= height && (left >= card || top >= low)
                        }
                    const faults = [
                        first.k < alone.k * 0.689 && "small",
                        !isLow && !isClear(stops, first, high) && "stops",
                        !isClear(built, whole, high) && "whole",
                        card > width * 0.45 && !isClear(built, alone, shut) && "shut"
                    ].filter(Boolean)
                    if (faults.length) crowded.push(`${width}x${height}, a card of ${card}: ${faults}`)
                }
                // a map too small for the street's own widths has all of a line as much wider
                const line = {id: "one", mark: "bale", legs: [{parts: [{line: [[0, 0], [9, 0]], long: 9}]}]} // prettier-ignore
                const wide = [1, 2].map(wider => /stroke-width="([\d.]+)" stroke-dash/.exec(paths.drawPaths([line], {wider}))[1])
                // the directory, on the server, has the rule of what is offered written again: with a garden, shut gates, and a chain in another order
                // what is said of a door too, for each door there can be
                const [shared, source] = await Promise.all(
                        [["Town", /const shutIn[^]*?\nconst doorWords.*\n/], ["Directory", /function pathRows[^]*?\n}\n/]].map(async ([name, part]) => part.exec(await read(`script/${name}.js`))[0]) // prettier-ignore
                    ),
                    // as ec.l10n.localize has a key without a language
                    L = text => text.replace(/##\w+$/, ""),
                    onServer = new Function("L", shared + "return {shutIn, doorWords, nameOf: ({id}) => id}")(L),
                    pathRows = new Function("town", "L", source + "return pathRows")(onServer, L),
                    said = [onServer, places].map(({doorWords}) =>
                        ["open", "none", "shuttered"].flatMap(door => ["front", null].map(room => doorWords({door, room})))
                    ),
                    turned = {...plan, paths: plan.paths.map(path => (path.of ? {...path, of: path.of.toReversed()} : path))},
                    listed = [
                        [plan, {}],
                        [plan, {wheelmill: "garden"}],
                        // none of the works is open, and Dev AIDE is not there or is
                        ...["garden", "shuttered"].map(door => [plan, {...Object.fromEntries(plan.walls[0].houses.map(id => [id, "shuttered"])), drawing: door}]), // prettier-ignore
                        [turned, {}]
                    ].map(([layoutOf, doors]) => {
                        const houses = town.houses.map(({id}) => ({id, door: doors[id] || "open"})),
                            rows = pathRows({layout: layoutOf, houses}),
                            offered = paths.pathsOf(layoutOf, doors),
                            titleOf = id => offered.find(path => path.id === id).title
                        return [
                            [
                                rows.stops.map(({pathTitle, stopNumber, stopHouse}) =>
                                    [pathTitle, stopNumber, stopHouse].join(" ")
                                ),
                                rows.walks.map(({joins}) => joins)
                            ],
                            [
                                offered.flatMap(({title, stops}) =>
                                    (stops || []).map((stop, index) => [title, index + 1, stop.at].join(" "))
                                ),
                                offered.filter(({of}) => of).map(({of}) => of.map(titleOf).join(", "))
                            ]
                        ].map(one => JSON.stringify(one))
                    })
                return {
                    find: [
                        find("CONTA"),
                        find("comun"),
                        find("factors'"),
                        find("s'"),
                        find("l’horloge"),
                        find("&"),
                        find("-"),
                        find("square"),
                        find("house"),
                        find("clock square"),
                        find("zz"),
                        find(" ")
                    ],
                    keys: ["ArrowRight", "ArrowUp", "Enter"].map(key => nextPlace(plan.houses, "markethall", key)?.id || null),
                    nothing: [markOf(null), markOf({state: "zero", parcels: [parcel("zero", 0)]})],
                    failed: [failed.count, failed.failed],
                    stale: [stale.count, stale.stale, stale.unchosen, stale.parcels.length],
                    unchosen: [choice.count, choice.failed, choice.unchosen, choice.parcels.length],
                    changed: changedCounts(
                        [{house: "barn", parcels: [parcel("ok", 3)]}, {house: "seal", parcels: [parcel("ok", 1)]}], // prettier-ignore
                        [{house: "barn", parcels: [parcel("ok", 4)]}, {house: "seal", parcels: [parcel("ok", 1)]}] // prettier-ignore
                    ),
                    fits: [at(plan.extent.min, whole), at(plan.extent.max, whole)].every(
                        ([x, y]) => x > -1 && x < 401 && y > 99 && y < 601
                    ),
                    edge: at(ground.min, held)[0] < 1 && at(ground.max, held)[1] > 599,
                    seen: [
                        shown(),
                        shown({x: 0, y: 0, width: 400, height: 100}),
                        shown({x: 340, y: 0, width: 60, height: 300}, {x: 0, y: 0, width: 300, height: 100})
                    ],
                    roof: [houseAt(plan.houses, [39, -11])?.id, houseAt(plan.houses, [0, -3])],
                    crowded,
                    besides,
                    wide: wide[1] / wide[0],
                    said,
                    listed
                }
            })
            return {...placed, ...ruled}
        },
        then({
            faults,
            named,
            paid,
            find,
            keys,
            nothing,
            failed,
            stale,
            unchosen,
            changed,
            fits,
            edge,
            seen,
            roof,
            crowded,
            besides,
            wide,
            said,
            listed
        }) {
            assert.deepEqual(faults, [])
            // who can open three has the three names on any window, and who can open all has them on a desk
            assert.deepEqual(
                ["small phone", "phone", "laptop", "large text"].map(size => named[size]),
                [3, 3, 3, 3]
            )
            named.desk == 21
            named["phone, all open"] >= 5
            // what the numbers cost: names that go, stops that have their shape alone, and numbers close by another house. None on a desk
            assert.deepEqual(paid.desk, [
                {lost: 0, small: 0, close: 0},
                {lost: 0, small: 0, close: 0}
            ])
            const most = what => Math.max(...Object.values(paid).flatMap(all => all.map(one => one[what]))) // prettier-ignore
            most("lost") <= 3
            most("small") <= 4

            assert.deepEqual(find, [
                "counting",
                "clock",
                "scales",
                "scales",
                "loft",
                "loft",
                "",
                "counting clock",
                "counting clock seal",
                "clock",
                "",
                ""
            ])
            assert.deepEqual(keys, ["mending", "bargain", null])
            assert.deepEqual(nothing, [null, null])
            assert.deepEqual(failed, [0, true])
            assert.deepEqual(stale, [2, true, "", 2])
            assert.deepEqual(unchosen, [0, false, "Choose a facility", 1])
            assert.deepEqual(changed, [{house: "barn", count: 4}])
            fits && edge
            assert.deepEqual(seen, [
                [288, 12],
                [288, 112],
                [228, 112]
            ])
            assert.deepEqual(roof, ["barn", null])
            assert.deepEqual(crowded, [])
            assert.deepEqual(besides, [72, 40, 0, 0])
            wide == 2
            assert.deepEqual(said, Array(2).fill(["", "", "", "", "Its front is open to you", "Not open to you"]))
            for (const [directory, map] of listed) assert.equal(directory, map)
        }
    }
)

feature(
    "the page names every house a person may enter with what waits there, opens it as a link does, and keeps what it has when an answer fails",
    {
        when() {
            return page.evaluate(async () => {
                const parcel = (key, value, path, state = "ok") => ({
                    key,
                    label: "Tasks " + key,
                    state,
                    value,
                    path,
                    parameters: {mine: "Y"}
                })
                const basket = (house, state, parcels, more = {}) => ({house, state, parcels, asOf: "2026-12-26T10:00:00Z", refreshSeconds: 60, ...more}) // prettier-ignore
                const street = {
                    handoffs: [{cart: "cart-landing", way: "procurement", house: "barn", state: "ok", value: 3, text: "3 purchases are due", note: "East", path: "Warehouse/Receipts", parameters: {facilityId: "E"}}], // prettier-ignore
                    jobs: {lists: [{title: "Cases", state: "ok", count: 1204, path: "Cases"}], slips: [{title: "No water", late: true, path: "Case", act: {act: "take", parameters: {id: "1"}, title: "Take it"}}], more: 1203}, // prettier-ignore
                    day: {holiday: null, events: [{title: "Fair", path: "Event"}]},
                    terrace: {organization: {name: "Mill", text: "You work in Mill"}, month: null, checks: null},
                    signs: [
                        {
                            place: "sign-market",
                            title: "Orders",
                            source: "Sales",
                            figure: "12",
                            asOf: "2026-12-26T09:41:00Z",
                            path: "Board"
                        }
                    ],
                    asOf: "2026-12-26T09:41:00Z",
                    refreshSeconds: 60
                }
                const {roles} = JSON.parse(await read("screen/threestatic/kits/palette.json"))
                const townWith = (open, names, gardens = ["modelshed"]) => ({
                    title: "Millrace",
                    layout: town,
                    roles,
                    names,
                    choices: {view: "town"},
                    districts: town.districts,
                    houses: town.houses.map(({id, title, app, district}) =>
                        gardens.includes(id)
                            ? {id, district, door: "garden"}
                            : {
                                  id,
                                  title,
                                  district,
                                  door: !app ? "none" : open.includes(id) ? "open" : "shuttered",
                                  ...(app && {appTitle: app}),
                                  ...(open.includes(id) ? {path: app} : id === "postloft" && {room: "front"})
                              }
                    ),
                    mapsPath: "maps",
                    otherApps: [{title: "Marble ERP", path: "marble"}]
                })
                const basketsWith = late => ({
                    baskets: [
                        basket("counting", "ok", [parcel("late", late, "Accounting/Tasks")], {refreshSeconds: 20}),
                        basket("clockhouse", "ok", [parcel("late", 1293, "Commons/Tasks"), parcel("today", 7, "Commons/Tasks")], {asOf: "2026-12-26T09:41:00Z"}), // prettier-ignore
                        basket("barn", "zero", [parcel("late", 0, "Warehouse/Tasks", "zero")]),
                        basket("markethall", "missing", [{...parcel("late", null, "Warehouse/Home", "missing"), note: "Choose a store", parameters: {}}]), // prettier-ignore
                        basket("seal", "failed", [parcel("late", null, "Admin/Tasks", "failed")])
                    ]
                })
                // enough of them that a name which moves would push another
                const shut = ["postloft", "winding", "instrument", "picture", "drawing"],
                    open = town.houses.filter(({id, app}) => app && !shut.includes(id)).map(({id}) => id),
                    answers = {town: townWith(open, "both"), baskets: null},
                    asked = [],
                    gone = [],
                    kept = [],
                    later = []
                let answered
                const waits = new Promise(done => (answered = done))
                // what is to run in a second or more runs when the spec says so
                const [soon, noMore] = [window.setTimeout, window.clearTimeout]
                window.setTimeout = (run, ms, ...rest) => (ms >= 1000 ? later.push({run, ms, id: {}}) && later.at(-1).id : soon(run, 0, ...rest)) // prettier-ignore
                window.clearTimeout = id => {
                    const at = later.findIndex(item => item.id === id)
                    at < 0 ? noMore(id) : later.splice(at, 1)
                }
                // what waits and what stands in the street are asked for by readers of their own, each with its time
                const runAfter = ms => later.filter(item => Math.abs(item.ms - ms) < 100).forEach(({run}) => run())
                const text = await read("screen/village/Map.qvue"),
                    part = tag => text.slice(text.indexOf(`<${tag}>`) + tag.length + 2, text.lastIndexOf(`</${tag}>`)),
                    module = {}
                new Function("module", part("script"))(module)
                const sheet = moqui.loadStylesheet
                moqui.loadStylesheet = href => sheet(href.replace("/threestatic/", at + "screen/threestatic/"))
                moqui.config = {three: {base: at + "screen/threestatic/"}}
                moqui.l10n.setTimeZone("Asia/Tokyo")
                moqui.request = async url => {
                    const name = url.split("/").pop()
                    if (name === "street") return {json: street}
                    asked.push(name)
                    if (name === "baskets") await waits
                    const answer = answers[name]
                    if (answer.status) throw Object.assign(new Error("refused"), answer)
                    return {json: answer}
                }
                // the town did not open, and the map stands in for it
                moqui.three = {said: "So here is the map."}
                const app = Vue.createApp({
                    data: () => ({linkBasePath: "/qapps", userId: "STAFF", shellCounts: {}, shown: true}),
                    methods: {setUrl: url => gone.push(url), setPreference: (...pair) => kept.push(pair.join("="))},
                    template: "<town-map v-if='shown' ref='map'/>"
                })
                app.use(Quasar)
                for (const [name, component] of Object.entries(moqui.qvt.components)) app.component(name, component)
                moqui.qvt.registerLate = (name, component) => app.component(name, component)
                app.component("town-map", Object.assign(module.exports, {template: part("template")}))
                const root = app.mount("#app")
                const until = async holds => {
                    for (let tries = 0; tries < 200 && !holds(); tries++) await new Promise(done => soon(done))
                }
                const one = selector => document.querySelector(selector),
                    all = selector => [...document.querySelectorAll(selector)],
                    name = id => one(`[data-name="${id}"] .m-town-name`),
                    mark = id => one(`[data-name="${id}"] .m-town-basket`),
                    spots = () => all("[data-name]").map(({dataset, style, className}) => [dataset.name, style.left, style.top, /is-(full|small|out)/.exec(className)[0]].join(" ")), // prettier-ignore
                    status = () => one("[role=status]").innerText
                const remount = async () => {
                    root.shown = false
                    await Vue.nextTick()
                    document.activeElement?.blur()
                    root.shown = true
                }
                await until(() => one(".m-town-names.is-placed"))
                // the names stand before anyone has said what waits, and that moves none of them
                const before = spots()
                // why it is the map is said, and that is no choice of the person's; what waits is asked for once, however often one goes on
                await until(() => asked.includes("baskets"))
                const {answers: reading} = root.$refs.map
                reading.resume()
                reading.resume()
                const instead = [one(".m-town-stale[role=alert] > span:last-of-type")?.innerText, kept.join(), asked.join()]
                one(".m-town-stale[role=alert] button").click()
                answers.baskets = basketsWith(3)
                answered()
                await until(() => mark("counting"))
                const seen = {
                    instead,
                    moved: spots().filter((spot, at) => spot !== before[at]),
                    shown: before.filter(spot => spot.endsWith("full")).length,
                    names: all(".m-town-names [data-name] > a.m-town-name[aria-label]").map(link =>
                        link.getAttribute("aria-label")
                    ),
                    links: ["counting", "postloft"].map(id => name(id).getAttribute("href")),
                    works: one("[data-name=works]").innerText.trim(),
                    behind: ["winding", "modelshed"].map(name),
                    one: [
                        mark("counting").tagName,
                        mark("counting").getAttribute("href"),
                        mark("counting").getAttribute("aria-label")
                    ],
                    more: [
                        mark("clockhouse").tagName,
                        mark("clockhouse").getAttribute("aria-label"),
                        mark("clockhouse").innerText
                    ],
                    none: mark("barn"),
                    choice: [mark("markethall").getAttribute("href"), mark("markethall").getAttribute("aria-label"), mark("markethall").innerText.trim()], // prettier-ignore
                    failed: mark("seal").getAttribute("aria-label"),
                    tabs: all(".m-town-names a.m-town-name[aria-label]").filter(link => link.tabIndex === 0).length,
                    heading: all("h1").map(heading => heading.innerText),
                    // from the heading the Tab key comes to the search, the houses and the zoom, in this order
                    order: [one("h1"), one("#TownSearch"), name("counting"), one(".m-town-zoom button")].every(
                        (item, at, items) => !at || items[at - 1].compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING
                    )
                }
                // a number is written as the person's language has it, and in full but on the mark
                moqui.l10n.setLocale("de")
                mark("clockhouse").click()
                await until(() => one(".m-town-count"))
                seen.menu = all(".m-town-count").map(({innerText}) => innerText)
                mark("clockhouse").click()
                await until(() => !one(".m-town-count"))
                moqui.l10n.setLocale("en_US")
                // a plain click stays in the shell; one with a key is the browser's, and a closed house opens nothing
                const page = root.$refs.map,
                    left = []
                const leave = event => {
                    left.push(!event.defaultPrevented)
                    event.preventDefault()
                }
                document.addEventListener("click", leave)
                const click = (element, more) =>
                    element.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true, ...more}))
                click(name("counting"))
                click(name("counting"), {ctrlKey: true})
                click(name("counting"), {shiftKey: true})
                click(name("postloft"))
                // the barn by its roof, under no name
                const {left: x, top: y} = page.$refs.layer.$el.getBoundingClientRect(),
                    [east, south] = page.plan.houseOf("barn").at
                click(page.$refs.layer.$el, {clientX: x + page.$refs.layer.view.x + east * page.scale, clientY: y + page.$refs.layer.view.y + south * page.scale}) // prettier-ignore
                document.removeEventListener("click", leave)
                seen.left = left
                const press = (element, key) =>
                    element.dispatchEvent(new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true}))
                name("counting").focus()
                press(name("counting"), "ArrowUp")
                await Vue.nextTick()
                seen.up = document.activeElement.getAttribute("aria-label")
                one("#TownSearch").focus()
                page.query = "WAREH"
                await Vue.nextTick()
                seen.pointed = one("[data-name=barn]").classList.contains("is-asked")
                seen.said = status()
                press(one("#TownSearch"), "Enter")
                page.query = ""
                // asked again after the shortest time a basket gives, and a moment after a push of the shell's counts; what changed is said
                const again = async ms => {
                    const count = asked.length
                    runAfter(ms)
                    await until(() => asked.length > count && !page.stale)
                    return asked.slice(count)
                }
                answers.baskets = basketsWith(1304)
                seen.timed = await again(20000)
                await until(() => mark("counting").innerText === "999+")
                seen.changed = status()
                root.shellCounts = {alerts: 1}
                await Vue.nextTick()
                root.shellCounts = {alerts: 2}
                await Vue.nextTick()
                seen.pushed = await again(1000)
                // nothing is asked for while the window is not seen or a page lies over the town; what became due meanwhile is, after it
                const hide = isHidden => {
                    Object.defineProperty(document, "hidden", {configurable: true, get: () => isHidden})
                    document.dispatchEvent(new Event("visibilitychange"))
                }
                const push = async () => {
                    root.shellCounts = {alerts: Math.random()}
                    await Vue.nextTick()
                    runAfter(1000)
                }
                seen.unseen = []
                for (const [leave, back] of [
                    [() => hide(true), () => hide(false)],
                    [() => (page.answers.pause(), hide(true), hide(false)), () => page.answers.resume()]
                ]) {
                    const count = asked.length
                    leave()
                    await push()
                    seen.unseen.push(asked.length - count)
                    back()
                    seen.unseen.push(asked.length - count)
                    await until(() => page.answers.due < Infinity)
                }
                delete document.hidden
                // the last answer stays, marked as old, with the time its oldest count was made, in the user's zone
                // for a session that ended as well, which is no refusal
                answers.baskets = {status: 401}
                moqui.handleAjaxError = ({status}) => (seen.ended = status)
                await page.readBaskets()
                await Vue.nextTick()
                const old = () => [mark("counting")?.classList.contains("is-stale"), one(".m-town-stale")?.innerText.match(/as of [\d:]+/)?.[0]] // prettier-ignore
                seen.stale = old()
                // the view is there again after the page was left, and the focus at the house last opened; so is the town, when no one answers
                page.zoom(1.5)
                const scale = page.scale
                answers.town = {status: 503}
                await remount()
                await until(() => one(".m-town-stale") && document.activeElement !== document.body)
                seen.kept = Math.abs(root.$refs.map.scale - scale) < 0.01
                seen.focus = document.activeElement.getAttribute("aria-label")
                seen.unanswered = old()
                seen.last = kept.join()
                // the paths of the business: none is on, and the switches are shut, until a person says so
                const button = () => one("button.m-town-tool"),
                    turn = async id => {
                        one(`.m-town-switch[data-path=${id}]`).click()
                        await Vue.nextTick()
                        await until(() => !!root.$refs.map.chosen.length === !!one(".m-town-row"))
                    },
                    label = id => name(id).getAttribute("aria-label"),
                    key = () => moqui.keymap.active().find(({binding}) => binding.action === "paths")
                seen.paths = {
                    none: [
                        button().getAttribute("aria-expanded"),
                        one(".m-town-row"),
                        one(".m-town-ways").innerHTML,
                        one("#TownPaths")
                    ]
                }
                root.$refs.map.fit()
                const bare = root.$refs.map.scale
                // what stands in the street is beside the map as text, each line with its list, in place of the switches
                all("button.m-town-tool")[1].click()
                await until(() => one("#TownStreet"))
                const [cart] = all("#TownStreet a")
                click(cart)
                seen.street = [one("#TownStreet").innerText.replace(/\s+/g, " ").trim(), cart.getAttribute("href"), gone.pop()]
                // a slip taken by the keyboard is said where all is said here, and the focus goes on at the way back
                answers.act = {text: "It is yours", undo: {act: "back", parameters: {id: "1"}}, stale: []}
                one("#TownStreet .m-town-do").focus()
                document.activeElement.click()
                await until(() => one(".m-town-notice"))
                await Vue.nextTick()
                await Vue.nextTick()
                seen.taken = [status(), one(".m-town-notice").getAttribute("role"), document.activeElement.innerText]
                root.$refs.map.acts.close()
                button().click()
                await until(() => one("#TownPaths")?.innerText.includes(" m"))
                seen.street.push(one("#TownStreet"))
                // the guided walks did not come here, and it is said
                await until(() => one(".m-town-unread"))
                seen.taken.push(one(".m-town-unread").innerText.replace(/\s+/g, " "))
                seen.paths.offered = all(".m-town-switch").map(item => [item.getAttribute("aria-pressed"), item.querySelector(".m-town-lines").innerText.replace(/\s+/g, " ").trim()].join(" ")) // prettier-ignore
                await turn("distribution")
                seen.paths.one = [
                    status(),
                    label("barn"),
                    all("#TownPaths li:not(.m-town-unread)").length,
                    one(".m-town-ways").innerHTML.match(/data-path/g).length
                ]
                await turn("full")
                const numbers = () => all(".m-town-row .m-town-stop").filter(stop => getComputedStyle(stop).visibility === "visible") // prettier-ignore
                seen.paths.all = [status(), label("barn"), label("postloft"), numbers().length, getComputedStyle(one(".m-town-row")).pointerEvents] // prettier-ignore
                // the town keeps its scale beside the switches, with every stop in view, on a tablet and with large text
                const seenBeside = () => {
                    const {right, bottom} = one(".m-town-card").getBoundingClientRect(),
                        clear = numbers().map(stop => stop.getBoundingClientRect()).filter(({left, top}) => left >= right || top >= bottom) // prettier-ignore
                    return [clear.length, (root.$refs.map.scale / bare).toFixed(1)].join(" at ")
                }
                seen.paths.beside = [seenBeside()]
                // as the browser prints it: the title, the map, and after it every stop
                const forPaper = [...document.styleSheets]
                    .filter(({href}) => /three-map\.css/.test(href))
                    .flatMap(({cssRules}) => [...cssRules])
                    .filter(({media}) => media?.mediaText === "print")
                forPaper.forEach(({media}) => (media.mediaText = "all"))
                const [title, drawn, whole, ...stops] = [one("h1"), one(".m-town-pane"), one(".m-town-map"), ...all("#TownPaths li")].map(part => part.getBoundingClientRect()) // prettier-ignore
                seen.paths.paper = [
                    title.bottom <= drawn.top && drawn.width <= 700.5,
                    stops.filter(({top, bottom}) => top >= drawn.bottom && bottom <= whole.bottom).length
                ]
                // and one of a tall window is on the sheet its title is on
                const {map} = root.$refs,
                    {height} = map
                map.height = 1300
                await Vue.nextTick()
                seen.paths.paper.push(one(".m-town-pane").getBoundingClientRect().height <= 880.5)
                map.height = height
                await Vue.nextTick()
                forPaper.forEach(({media}) => (media.mediaText = "print"))
                document.documentElement.style.fontSize = "24px"
                await turn("improvement")
                seen.paths.beside.push(seenBeside())
                // the numbers, and the shapes that stand for them, are as wide as the places are worked out for
                const {rows, rowPlaces} = root.$refs.map
                seen.paths.rows = rows.map(({id, small, width}) => {
                    const {form} = rowPlaces[id]
                    return [
                        form,
                        Math.abs(one(`[data-stops=${id}]`).offsetWidth - (form === "full" ? width : small.width)) < 1
                    ].join(" ")
                })
                document.documentElement.style.fontSize = ""
                seen.paths.off = [status(), label("barn")]
                await turn("full")
                // a stop is pointed at, and nothing opens
                const opened = gone.length
                const stop = all("#TownPaths li button")[1]
                stop.focus()
                stop.click()
                await until(() => one("[data-name=scales].is-asked"))
                seen.paths.stop = [status(), gone.length - opened]
                await turn("full")
                seen.paths.none.push(status())
                seen.paths.kept = kept.filter(pair => pair.startsWith("THREE_PATHS")).map(pair => pair.split("=")[1])
                // one name for each, as the person chose, and the works by their own names where one of them is open
                // all other stops of Improvement are gardens there, so it is no path. The switches are open as they were left
                answers.town = townWith([...open, "winding"], "trade", [
                    "modelshed",
                    "wheelmill",
                    "proofyard",
                    "drawing",
                    "repair"
                ])
                // what is on is what the server says by now, and no more what this page kept last
                answers.town.choices.paths = ["distribution"]
                window.moqui.threePaths.ids = []
                answers.baskets = basketsWith(4)
                await remount()
                await until(() => name("winding"))
                seen.one_name = [
                    name("counting").innerText.trim(),
                    name("counting").getAttribute("aria-label"),
                    one("[data-name=works]")
                ]
                await until(() => one(".m-town-row"))
                seen.paths.without = all(".m-town-switch").map(
                    item => item.dataset.path + " " + item.getAttribute("aria-pressed")
                )
                // what a search finds takes the place of the switches, and the button brings them back
                const switches = () => [button().getAttribute("aria-expanded"), one("#TownPaths")?.offsetHeight > 0].join(" ")
                root.$refs.map.query = "barn"
                await Vue.nextTick()
                seen.paths.beneath = [switches()]
                button().click()
                await Vue.nextTick()
                seen.paths.beneath.push(switches())
                key().binding.run()
                await Vue.nextTick()
                seen.paths.shut = [
                    one("#TownPaths"),
                    [...button().children]
                        .slice(1)
                        .map(part => part.innerText)
                        .join(" ")
                ]
                // someone who may no longer enter keeps nothing of it
                answers.town = {status: 403}
                await remount()
                await until(() => one(".m-town-message[role=alert]"))
                seen.refused = [!!one(".m-town-message[role=alert]"), all(".m-town-basket").length, moqui.threeTown]
                window.setTimeout = soon
                Object.assign(window, {mapOf: {root, answers, asked, remount, until}})
                return {...seen, gone}
            })
        },
        then(seen) {
            assert.deepEqual(seen.instead, ["So here is the map.", "", "town,baskets"])
            assert.deepEqual(seen.moved, [])
            seen.shown >= 14
            seen.names.length == 16
            seen.names.includes("Counting house, Accounting, 3 waiting")
            seen.names.includes("Receiving barn, Warehouse")
            seen.names.includes("Post loft, Comms, its front is open to you")
            assert.deepEqual(seen.links, ["/qapps/Accounting", null])
            seen.works == "The works: not open to you"
            assert.deepEqual(seen.behind, [null, null])
            assert.deepEqual(seen.one, ["A", "/qapps/Accounting/Tasks?mine=Y", "Counting house, 3 waiting: Tasks late"])
            assert.deepEqual(seen.more, ["BUTTON", "Clock house, 1,300 waiting", "999+"])
            assert.deepEqual(seen.menu, ["1.293", "7"])
            seen.none == null
            assert.deepEqual(seen.choice, ["/qapps/Warehouse/Home", "Market hall, Choose a store", "?"])
            seen.failed == "Seal house, Reading unavailable"
            seen.tabs == 1
            assert.deepEqual(seen.heading, ["Millrace"])
            seen.order
            assert.deepEqual(seen.left, [false, true, true, false, false])
            assert.deepEqual(seen.gone, ["/qapps/Accounting", "/qapps/Warehouse", "/qapps/Warehouse"])
            seen.up == "Bargain hall, Sales"
            seen.pointed
            seen.said.includes("Receiving barn, Warehouse")
            assert.deepEqual(seen.timed, ["baskets"])
            seen.changed == "Counting house, Accounting: 1,304 waiting"
            assert.deepEqual(seen.pushed, ["baskets"])
            assert.deepEqual(seen.unseen, [0, 1, 0, 1])
            seen.ended == 401
            assert.deepEqual(seen.stale, [true, "as of 6:41"])
            seen.kept
            seen.focus == "Receiving barn, Warehouse"
            assert.deepEqual(seen.unanswered, [true, "as of 6:41"])
            seen.last == "THREE_VIEW=map"
            assert.deepEqual(seen.one_name, ["Counting house", "Counting house, 4 waiting, stop 5 of Distribution", null])
            const {paths} = seen
            assert.deepEqual(paths.none, ["false", null, "", null, "Full walk is not shown, nor any of its paths"])
            assert.deepEqual(paths.beside, ["15 at 1.0", "10 at 0.7"])
            assert.deepEqual(paths.paper, [true, 15, true])
            assert.deepEqual([...new Set(paths.rows)].sort(), ["full true", "small true"])
            assert.deepEqual(paths.offered, [
                "false Procurement 4 stops, 54 m",
                "false Improvement 5 stops, 121 m",
                "false Distribution 6 stops, 122 m",
                "false Full walk 15 stops, 393 m"
            ])
            assert.deepEqual(paths.one, [
                "Distribution is shown: 6 stops, 122 m",
                "Receiving barn, Warehouse, stop 4 of Distribution",
                6,
                5
            ])
            assert.deepEqual(paths.all, [
                "Full walk is shown: 15 stops, 393 m",
                "Receiving barn, Warehouse, stop 3 of the full walk, Procurement, stop 6 of the full walk, Improvement, stop 8 of the full walk, Improvement, stop 13 of the full walk, Distribution",
                "Post loft, Comms, its front is open to you",
                15,
                "none"
            ])
            assert.deepEqual(paths.off, [
                "Improvement is not shown. Full walk is not shown",
                "Receiving barn, Warehouse, stop 3 of Procurement, stop 4 of Distribution"
            ])
            assert.deepEqual(paths.stop, ["Factors’ scales, Purchasing, stop 2 of the full walk, Procurement", 0])
            assert.deepEqual(paths.kept, [
                "distribution",
                "procurement,improvement,distribution,full",
                "procurement,distribution",
                "procurement,improvement,distribution,full",
                ""
            ])
            assert.deepEqual(paths.without, ["procurement false", "distribution true", "full false"])
            assert.deepEqual(paths.beneath, ["false false", "true true"])
            assert.deepEqual(seen.taken, ["It is yours", null, "Undo", "The guided walks could not be read. Try again"])
            assert.deepEqual(seen.street, [
                "Handcarts 3 purchases are due Procurement · East Job board Cases: 1,204 No water late Take it and 1,203 more Today Fair Ridge terrace You work in Mill Signs Orders: 12 Sales · As of 6:41 PM",
                "/qapps/Warehouse/Receipts?facilityId=E",
                "/qapps/Warehouse/Receipts?facilityId=E",
                null
            ])
            assert.deepEqual(paths.shut, [null, "Paths 1 shown"])
            assert.deepEqual(seen.refused, [true, 0, null])
        }
    }
)

feature("a visitor's map names the fronts that are open to them and offers no app, path or street, and asks for the town alone", {
    when() {
        // the page of the feature before, come to by somebody else
        return page.evaluate(async () => {
            const {root, answers, asked, remount, until} = mapOf,
                fronts = ["counting", "postloft"],
                one = selector => document.querySelector(selector),
                texts = selector => [...document.querySelectorAll(selector)].map(({innerText}) => innerText.trim())
            // as script/Town.js answers one: of the town no app, meeting or path is named, and what has no counter is a garden
            answers.town = {
                visit: true,
                title: "Millrace",
                layout: {...town, paths: [], houses: town.houses.map(({app, component, meeting, ...house}) => house)},
                roles: JSON.parse(await read("screen/threestatic/kits/palette.json")).roles,
                names: "both",
                choices: {view: "map", showsName: false},
                districts: town.districts,
                houses: town.houses.map(
                    ({id, title, district, app}) =>
                    fronts.includes(id) ? {id, title, district, door: "shuttered", room: "front"} : {id, district, door: app ? "garden" : "none", ...(app ? {} : {title})} // prettier-ignore
                ),
                mods: [],
                asks: {},
                mapsPath: null,
                otherApps: []
            }
            root.userId = "GUEST"
            // the switches and the street are open as this window was left
            root.$refs.map.store({paths: true, street: true})
            asked.length = 0
            await remount()
            await until(() => one(".m-town-names.is-placed"))
            // what would be asked for beside the town would be by now
            await new Promise(done => setTimeout(done, 50))
            const said = {
                asked: [...asked],
                tools: texts(".m-town-tool > span:not(.m-visually-hidden)"),
                panels: [
                    "#TownPaths",
                    "#TownStreet",
                    ".m-town-row",
                    ".m-town-basket",
                    "[data-name=table]",
                    "[data-name=works]"
                ].filter(one),
                names: [...document.querySelectorAll(".m-town-names [data-name] > a.m-town-name")].map(name => [name.getAttribute("aria-label"), name.getAttribute("href")]), // prettier-ignore
                rooms: [...document.querySelectorAll(".m-town-in")].map(link => link.getAttribute("href")),
                find: one("#TownSearch").getAttribute("placeholder"),
                key: moqui.keymap.active().some(({binding}) => binding.action === "paths")
            }
            root.$refs.map.query = "accounting"
            await Vue.nextTick()
            said.found = [texts(".m-town-match").length]
            root.$refs.map.query = "counting"
            await Vue.nextTick()
            said.found.push(...texts(".m-town-match").map(text => text.replace(/\s+/g, " ")))
            return said
        })
    },
    then({asked, tools, panels, names, rooms, find, key, found}) {
        assert.deepEqual(asked, ["town"])
        assert.deepEqual(tools, ["Directory", "Walk"])
        assert.deepEqual(panels, [])
        assert.deepEqual(names, [
            ["Post loft, its front is open to you", null],
            ["Counting house, its front is open to you", null]
        ])
        assert.deepEqual(rooms, ["/qapps/village/Town?room=postloft", "/qapps/village/Town?room=counting"])
        find == "Find a building"
        key == false
        assert.deepEqual(found, [0, "Counting house Its front is open to you"])
    }
})
