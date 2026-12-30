// What lies over the town in 3D: the rules of where a name goes, which way a place is and what the small map shows (js/pure/places.mjs,
// minimap.mjs), and the town's page (screen/village/Town.qvue) mounted once over a stand-in of the village with the same shape as
// js/village.mjs makes: no engine, no WebGL and no server. With --param shots=true it saves pictures of the page.
const AT = "/files/component/mr-three/"
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 1280, height: 800}})
        page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="/libs/quasar/quasar.prod.css">
            <link rel="stylesheet" href="/libs/material-symbols/outlined.css"><link rel="stylesheet" href="/css/WebrootVue.qvt.css"><link rel="stylesheet" href="${AT}screen/threestatic/css/three-world.css"></head>
            <body class="m-three-on m-three-town" style="margin:0;background:#a0b174"><main class="q-page m-layout-page"><div id="app"></div></main></body></html>`)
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
            const [places, minimap, layout, paths, words] = await Promise.all(
                ["places", "minimap", "layout", "paths", "street-words"].map(name => import(js + name + ".mjs"))
            )
            const read = async path => (await fetch(at + path)).text()
            const plan = JSON.parse((await read("mod/millrace/world/exterior.json")).replace(/##\w+/g, "")),
                {roles} = JSON.parse(await read("screen/threestatic/kits/palette.json")),
                town = layout.readLayout(plan)
            // the works are closed as one, and the Survey loft is not there
            const open = plan.houses
                    .filter(({id, app, district}) => app && district !== "works" && !["seal", "survey"].includes(id))
                    .map(({id}) => id),
                view = {
                    title: plan.title,
                    layout: plan,
                    roles,
                    names: "both",
                    choices: {view: "map", hud: "full", still: false, walk: false, turns: false},
                    districts: plan.districts,
                    houses: plan.houses.map(({id, title, app, district}) =>
                        id === "survey"
                            ? {id, district, door: "garden"}
                            : {
                                  id,
                                  title,
                                  district,
                                  door: !app ? "none" : open.includes(id) ? "open" : "shuttered",
                                  ...(app && {appTitle: app}),
                                  ...(open.includes(id) && {path: app})
                              }
                    ),
                    mapsPath: "maps",
                    otherApps: []
                }
            Object.assign(window, {places, minimap, layout, paths, words, read, at, town, view})
        }, AT)
    }
})

feature(
    "names in the window cover neither each other nor what lies over the town, and what is open comes first; a way is said as the view looks, and the small map and the town lead to each other",
    {
        when() {
            const named = page.evaluate(() => {
                const {arrange} = places,
                    size = {width: 1000, height: 600},
                    covers = [{x: 780, y: 0, width: 220, height: 240}]
                const name = (id, x, y, more = {}) => ({id, x, y, before: true, far: 20, door: "open", kind: "house", width: 120, height: 40, ...more}) // prettier-ignore
                const meets = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
                const crowd = Array.from(
                    {length: 24},
                    (_, at) =>
                name("n" + at, 60 + ((at * 137) % 900), 60 + ((at * 83) % 500), {far: 5 + at * 3, waits: at % 3, stops: at % 7 ? 0 : 1 + (at % 4), door: at % 5 ? "open" : "shuttered"}) // prettier-ignore
                )
                const faults = []
                let was = {}
                for (let step = 0; step < 12; step++) {
                    const items = crowd.map(item => ({...item, x: item.x + step * 3, asked: item.id === "n23"})),
                        now = arrange(items, size, {covers, most: 8, was}),
                        rooms = items
                            .filter(({id}) => now[id].form !== "out")
                            .map(({id, width, height, waits, stops, door}) => {
                                const {form, x, y} = now[id],
                                    side = door !== "open" ? 0 : waits ? 24 : 12
                                // the numbers of its stops are before the dot
                                if (form === "stops") return {id, x: x - side / 2 - stops * 24, y: y - 12, width: side + stops * 24, height: 24} // prettier-ignore
                                return form === "full" ? {id, x: x - width / 2, y: y - height, width, height} : {id, x: x - side / 2, y: y - side / 2, width: side, height: side} // prettier-ignore
                            })
                    for (const room of rooms) {
                        if (covers.some(cover => meets(room, cover))) faults.push(`${room.id} is under a cover`)
                        if (room.x < 0 || room.y < 0 || room.x + room.width > 1000 || room.y + room.height > 600)
                            faults.push(`${room.id} is cut off`)
                        for (const other of rooms)
                            if (room.id < other.id && meets(room, other)) faults.push(`${room.id} covers ${other.id}`)
                    }
                    const full = Object.values(now).filter(({form}) => form === "full").length
                    if (full > 9) faults.push(`${full} names`)
                    if (now.n23.form !== "full") faults.push("the one asked for is not there")
                    was = now
                }
                const forms = items => {
                    const now = arrange(items, size, {covers})
                    return items.map(({id}) => now[id].form).join(" ")
                }
                return {
                    faults,
                    // the numbers of three stops take more room where the text is larger: how far right of the middle their dot is
                    grown: [1, 1.5].map(
                        text => arrange([name("stop", 500, 300, {width: 1200, stops: 3})], size, {text}).stop.x - 500
                    ),
                    // the nearer one has the room, and the other keeps its number; from afar only what is open is told, and nothing behind the camera
                    near: forms([name("far", 505, 330, {far: 40, waits: 3, width: 500, height: 200}), name("near", 500, 300, {far: 10, width: 500, height: 200})]), // prettier-ignore
                    told: forms([name("shut", 200, 300, {door: "shuttered", far: 60}), name("bird", 500, 300, {kind: "thing", door: "none", far: 20}), name("behind", 300, 100, {before: false})]), // prettier-ignore
                    // what a mod names has no door, and is told as near as a thing
                    ofMod: forms([name("logs", 200, 300, {kind: "mod", door: undefined, far: 10}), name("ash", 700, 300, {kind: "mod", door: undefined, far: 20})]), // prettier-ignore
                    // a closed house has no room that an open one further off wants
                    open: forms([name("shut", 500, 300, {door: "shuttered", far: 5, width: 500, height: 200}), name("open", 505, 330, {far: 60, width: 500, height: 200})]), // prettier-ignore
                    // a house whose roof is over the window has its name at the edge, one that is over it as a whole has none
                    edge: forms([name("near", 200, -90, {foot: 300}), name("above", 500, -90, {foot: -10})]),
                    // where the person turned away from it, not even the house they are at
                    turned: forms([name("back", 500, 300, {before: false, here: true, far: 1})]),
                    // a stop of a chosen path is told from afar, also where it is not open, and goes before a house as near, but not before the nearest
                    stops: [
                        [
                            name("shut", 200, 300, {door: "shuttered", far: 60, stops: 1}),
                            name("other", 700, 300, {door: "shuttered", far: 60})
                        ],
                        [name("near", 100, 100, {far: 5}), name("house", 505, 330, {far: 20, width: 500, height: 200}), name("stop", 500, 300, {far: 25, width: 500, height: 200, stops: 2})], // prettier-ignore
                        [name("stop", 505, 330, {far: 12, width: 500, height: 200, stops: 2}), name("nearest", 500, 300, {far: 10, width: 500, height: 200})], // prettier-ignore
                        // the nearest does so where it is closed too, before an open one
                        [name("nearest", 500, 300, {door: "shuttered", far: 5, width: 500, height: 200}), name("open", 505, 330, {far: 20, width: 500, height: 200}), name("stop", 60, 500, {far: 60, stops: 1})], // prettier-ignore
                        // the numbers of a stop whose name has no room go before the name of a house that is no stop, and over or under
                        // another name, and so does the name of one that is closed. A stop whose numbers have no room has a dot as any house
                        [name("near", 100, 100, {far: 5}), name("stop", 500, 300, {far: 10, width: 1200, stops: 2}), name("wide", 500, 590, {far: 30, width: 900, height: 340})], // prettier-ignore
                        ...[320, 300].map(y => [name("near", 500, y, {far: 5}), name("stop", 500, 300, {far: 10, width: 1200, stops: 2})]), // prettier-ignore
                        [name("near", 100, 100, {far: 5}), name("stop", 500, 300, {door: "shuttered", far: 10, width: 500, height: 200, stops: 1}), name("open", 505, 330, {far: 20, width: 500, height: 200})], // prettier-ignore
                        [
                            ...[["left", 425, 300], ["right", 575, 300], ["up", 500, 252], ["down", 500, 345]].map(([id, x, y], at) => name(id, x, y, {far: 5 + at})), // prettier-ignore
                            name("stop", 500, 292, {far: 60, stops: 1})
                        ]
                    ].map(forms)
                }
            })
            const led = page.evaluate(() => {
                const {wayTo, saidMetres, placesOf, placeLine, marksOf, spotOf, nearestFirst} = places,
                    {frameAt, pickedAt} = minimap
                const all = placesOf(town, view),
                    line = state => placeLine(town, view, state, all).map(({texts, to}) => texts.join("/") + (to ? "" : "."))
                const frames = [0, 40].flatMap(reach => [false, true].map(turns => frameAt(town, {at: [5, 12], yaw: 1.1, size: 200, reach, turns}))) // prettier-ignore
                const back = frames
                    .map(({toPixel, toTown}) => toTown(toPixel([20, -7])))
                    .map(([x, z]) => Math.hypot(x - 20, z + 7) < 1e-9)
                const turned = frameAt(town, {at: [0, 0], yaw: Math.PI / 2, size: 200, reach: 40, turns: true}),
                    whole = frames[0],
                    grid = layout.walkGrid(town),
                    barn = town.houseOf("barn")
                // what the small map paints of the paths: the pixels of a color, and their middle
                const context = new OffscreenCanvas(200, 200).getContext("2d", {willReadFrequently: true}),
                    picture = {image: new OffscreenCanvas(1, 1), min: [0, 0], scale: 1}
                const painted = (frame, laid, stops = {}, where = town) => {
                    minimap.paint(context, picture, {town: where, places: [], marks: {}, person: [0, 99], heading: 0, trail: {laid, stops}, frame, size: 200, ratio: 1, colors: {}}) // prettier-ignore
                    const {data} = context.getImageData(0, 0, 200, 200)
                    const of = mark => {
                        const color = paths.colorOf(mark),
                            [r, g, b] = [1, 3, 5].map(from => parseInt(color.slice(from, from + 2), 16)),
                            found = []
                        for (let at = 0; at < 40000; at++)
                        if (data[at * 4] === r && data[at * 4 + 1] === g && data[at * 4 + 2] === b) found.push([(at % 200) + 0.5, Math.floor(at / 200) + 0.5]) // prettier-ignore
                        return {count: found.length, middle: [0, 1].map(axis => found.reduce((sum, one) => sum + one[axis], 0) / found.length)} // prettier-ignore
                    }
                    return {of, alphaAt: (x, y) => data[(y * 200 + x) * 4 + 3]}
                }
                // two paths of one street, that leads east and has no house: how many pixels each is to the right of its middle, and whether it is wide
                // enough to see
                const street = ["bale", "order"].map(mark => ({mark, legs: [{parts: [{line: [[-10, 12], [20, 12]], long: 30}]}]})) // prettier-ignore
                const drawn = frames.map(frame => {
                    const {of} = painted(frame, street, {}, {...town, houses: []})
                    return [
                        ...["bale", "order"].map(mark => (frame.toTown(of(mark).middle)[1] - 12) * frame.scale),
                        of("order").count > 20
                    ]
                })
                const [atHome, atDoor] = [frameAt(town, {at: barn.at, size: 200, reach: 40}), whole].map((frame, index) => {
                    const {count, middle} = painted(frame, [], {barn: [{mark: "order", number: 3}]}).of("order"),
                        [x, y] = frame.toPixel(index ? barn.step : barn.at)
                    return [count > 60, Math.hypot(middle[0] - x, middle[1] - y) < 1]
                })
                // a line that leaves by the round corner ends with the picture
                const away = [[100, 100], [-50, -50]].map(pixel => frames[2].toTown(pixel)).map(([x, z]) => [x - 0.67, z + 0.67]), // prettier-ignore
                    {alphaAt} = painted(frames[2], [{mark: "wheel", legs: [{parts: [{line: away, long: 42}]}]}])
                return {
                    drawn,
                    plates: [atHome, atDoor],
                    corner: [alphaAt(20, 20) > 0, alphaAt(1, 1)],
                    // a yaw of 0 looks north, a quarter turn west
                    ways: [wayTo([0, 0], 0, [0, -10]), wayTo([0, 0], 0, [10, -10]), wayTo([0, 0], Math.PI / 2, [-10, 0]), wayTo([0, 0], 0, [-10, 1]), wayTo([0, 0], 0, [0, 9])].map(({way}) => way), // prettier-ignore
                    metres: [1, 7, 38, 58].map(saidMetres),
                    works: all
                        .filter(({district}) => district === "works")
                        .map(({id, names, door, goal}) => [id, names, door, goal]),
                    gone: all.some(({id}) => id === "survey"),
                    lines: [line({house: "bargain", street: "quay-street", district: "market"}), line({street: "market-street", district: "square"}), line({street: "square", district: "square"})], // prettier-ignore
                    walked: view.districts.filter(({id}) => !grid.isFree(...grid.cellOf(spotOf(town, id)))),
                    marks: Object.entries(marksOf([{house: "barn", parcels: [{state: "ok", value: 3}]}, {house: "seal", parcels: [{state: "ok", value: 3}]}], view)).map(([id, {count}]) => id + count), // prettier-ignore
                    nearest: nearestFirst(all, [0, 42]).slice(0, 2).map(({id}) => id), // prettier-ignore
                    back,
                    ahead: turned.toPixel([-10, 0]).map(Math.round),
                    // the numbers of a stop on its roof, clear of what waits at its door, however the map lies
                    roofs: frames.map(({toPixel}) => {
                        const [x, y] = minimap.roofSpot(barn, toPixel, [15, 15], 7.5),
                            [doorX, doorY] = toPixel(barn.doorAt)
                        return Math.abs(x - doorX) > 22.5 || Math.abs(y - doorY) > 22.5
                    }),
                    picks: [
                        pickedAt(whole, all, whole.toPixel([39, -11])).place.id,
                        !!pickedAt(whole, all, whole.toPixel([-20, 50])).place
                    ]
                }
            })
            return {...named, ...led}
        },
        then({
            faults,
            grown,
            near,
            told,
            open,
            edge,
            ofMod,
            turned,
            stops,
            ways,
            metres,
            works,
            gone,
            lines,
            walked,
            marks,
            nearest,
            back,
            ahead,
            roofs,
            picks,
            drawn,
            plates,
            corner
        }) {
            assert.deepEqual(faults, [])
            assert.deepEqual(grown, [36, 54])
            near == "dot full"
            told == "out out out"
            ofMod == "full out"
            open == "out full"
            edge == "full out"
            turned == "out"
            assert.deepEqual(stops, [
                "full out",
                "full dot full",
                "stops full",
                "full dot full",
                "full stops dot",
                "full stops",
                "full stops",
                "full full dot",
                "full full full full dot"
            ])

            assert.deepEqual(ways, ["ahead", "ahead to the right", "ahead", "to the left", "behind##Town"])
            assert.deepEqual(metres, [0, 5, 40, 60])
            assert.deepEqual(works, [["works", ["The works"], "shuttered", [5.5, -24.5]]])
            !gone
            assert.deepEqual(lines, [
                ["Millrace", "Marketside", "Bargain hall/Sales."],
                ["Millrace", "The Square", "Market Street."],
                ["Millrace", "The Square."]
            ])
            assert.deepEqual(walked, [])
            assert.deepEqual(marks, ["barn3"])
            assert.deepEqual(nearest, ["map-table", "swallow"])
            back.every(Boolean)
            assert.deepEqual(ahead, [100, 50])
            roofs.every(Boolean)
            // as in the street where that is far enough apart, however the map lies, and kept apart where it is not
            assert.deepEqual(
                drawn.map(([one, other, isSeen]) => [one.toFixed(), other.toFixed(), isSeen].join(" ")),
                ["1 4 true", "1 4 true", "2 8 true", "2 8 true"]
            )
            // the number on its roof, and its shape alone before the door
            assert.deepEqual(plates, [[true, true], [false, true]]) // prettier-ignore
            assert.deepEqual(corner, [true, 0])
            assert.deepEqual(picks, ["barn", false])
        }
    }
)

feature("the page names what is near as links, says where the person is, and does with a key what it does with the pointer", {
    when() {
        page.allowProblems(/nowhere|The village is closed/)
        const seen = page.evaluate(async () => {
            const {ModHost} = await import("/files/component/mr-three/screen/threestatic/js/mods.mjs")
            const calls = [],
                gone = [],
                kept = [],
                failed = []
            // another app's title of a field has the word of the key, which stays that of the key
            moqui.l10n.setCatalog({Enter: "Ingresar"})
            // what is said a moment after the last step is said at once here
            const soon = window.setTimeout
            window.setTimeout = (run, ms, ...rest) => soon(run, ms === 400 ? 0 : ms, ...rest)
            // a camera at a distance behind the person, as three.js would have it
            const look = ({at, yaw}, {distance = 40, pitch = 0.6} = {}) => {
                const [s, c, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)],
                    eye = [at[0] + s * cp * distance, 2 + sp * distance, at[1] + c * cp * distance],
                    [x, y, z] = [
                        [c, 0, -s],
                        [-s * sp, cp, -c * sp],
                        [s * cp, sp, c * cp]
                    ],
                    dot = (a, b) => -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), // prettier-ignore
                    f = 1 / Math.tan((25 * Math.PI) / 180)
                return {
                    position: {x: eye[0], y: eye[1], z: eye[2]},
                    matrixWorldInverse: {elements: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x, eye), dot(y, eye), dot(z, eye), 1]}, // prettier-ignore
                    projectionMatrix: {elements: [f / (innerWidth / innerHeight), 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, -1, 0]}
                }
            }
            const listeners = new Set(),
                state = {at: [0, 12], heading: Math.PI, yaw: 0, space: "exterior", house: null, street: "market-street", district: "square", near: [], action: null, moving: false, still: false, reduced: false, level: "high", looking: null} // prettier-ignore
            const call = name => (...args) => void calls.push([name, ...args.map(arg => (typeof arg === "function" ? "fn" : arg))]) // prettier-ignore
            const boxOf = ({box: {min, max}}) => ({min: [min[0], 0, min[1]], max: [max[0], 7.3, max[1]]})
            const village = {
                view,
                town,
                baskets: {},
                // a door of a meeting is knocked at too
                meetings: {placed: [{house: "scales"}]},
                data: {stale: false, get isOld() { return this.stale }, asOf: "", read: call("read")}, // prettier-ignore
                world: {rig: {faded: []}},
                state,
                stage: {
                    houses: town.houses.map(house => ({id: house.id, nameAt: [house.at[0], 8, house.at[1]], box: boxOf(house), blocks: [boxOf(house)]})), // prettier-ignore
                    targets: []
                },
                on: fn => (listeners.add(fn), () => listeners.delete(fn)),
                ...Object.fromEntries(["visit", "turn", "zoom", "face", "act", "openMap", "leave", "setStill", "steer", "people", "knock"].map(name => [name, call(name)])), // prettier-ignore
                goTo: (to, more) => {
                    call("goTo")(to, ...(more ? [more] : []))
                    if (typeof to === "string") set({house: to, at: town.houseOf(to).step, district: town.houseOf(to).district})
                },
                cover() {},
                look: id => set({looking: id}, "look"),
                standing: {street: null},
                mods: new ModHost({world: "millrace"}),
                toldAt: thing => words.toldAt(village.standing.street, thing),
                says: thing => !words.SAYS.includes(thing.kind) || !!village.toldAt(thing),
                tracker: {hud: null, isPinned: () => false},
                acts: {notice: null, busy: ""},
                way: {tracked: null, told: null, line: null},
                tour: {told: null, walks: [], left: null},
                ...{paths: paths.pathsOf(town), chosen: [], laid: null, stops: {}, isChained: false},
                togglePath(id) {
                    const chosen = paths.toggled(village.chosen, id, village.paths),
                        shown = paths.shownOf(village.paths, chosen)
                    Object.assign(village, {chosen, laid: paths.laid(shown, town), stops: paths.stopsAt(shown), isChained: paths.isChained(village.paths, chosen)}) // prettier-ignore
                    set({}, "paths")
                }
            }
            const set = (values, what = "place") => {
                Object.assign(state, values)
                village.world.camera = look(state)
                for (const listener of listeners) listener(village, what)
            }
            village.world.camera = look(state)
            const three = (moqui.three = {
                village,
                listeners: new Set(),
                sync: call("sync"),
                failed: "",
                // the page's own modules do not come the first time
                base: () => (failed.length ? at + "screen/threestatic/" : "/nowhere/"),
                fail(err, said) {
                    failed.push(said)
                    three.enter(null)
                },
                enter(one) {
                    three.village = one
                    three.failed = one ? "" : "It did not open"
                    three.listeners.forEach(listener => listener())
                }
            })
            const sheet = moqui.loadStylesheet
            moqui.loadStylesheet = href => sheet(href.replace("/threestatic/", at + "screen/threestatic/"))
            const text = await read("screen/village/Town.qvue"),
                part = tag => text.slice(text.indexOf(`<${tag}>`) + tag.length + 2, text.lastIndexOf(`</${tag}>`)),
                module = {}
            new Function("module", part("script"))(module)
            const app = Vue.createApp({
                data: () => ({linkBasePath: "/qapps", currentLinkUrl: "/qapps/village", shown: true, keysHelpShow: false}),
                methods: {
                    setUrl: url => gone.push(url),
                    setPreference: (...pair) => kept.push(pair.join("=")),
                    openPalette: call("palette")
                },
                template: "<town-page v-if='shown' ref='page'/>"
            })
            app.use(Quasar)
            app.component("town-page", Object.assign(module.exports, {template: part("template")}))
            const root = app.mount("#app")
            const until = async (holds, tries = 200) => {
                for (; tries && !holds(); tries--) await new Promise(done => soon(done))
                return holds()
            }
            const one = selector => document.querySelector(selector),
                all = selector => [...document.querySelectorAll(selector)],
                plain = selector => (one(selector) ? one(selector).innerText.replace(/\s+/g, " ").trim() : ""),
                labelOf = id => one(`[data-place="${id}"] .m-three-label`),
                told = () => one("[role=status]").innerText,
                full = () => all(".m-three-name[data-form=full]").map(({dataset}) => dataset.place)
            const press = (key, element = document.body) => {
                const event = new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true})
                element.dispatchEvent(event)
                return moqui.keymap.handle(event)
            }
            const said = () => calls.splice(0).map(call => call.join(" "))
            Object.assign(window, {
                root,
                village,
                three,
                set,
                calls,
                said,
                kept,
                one,
                all,
                plain,
                full,
                until,
                press,
                labelOf,
                told
            })
            window.look = look
            await until(() => one(".m-three-wait [role=alert]"))
            const seen = {failed: [...failed, plain(".m-three-wait [role=alert]")]}
            three.enter(village)
            await until(() => one(".m-three-name[data-form=full]"))
            await until(() => root.$refs.page.picture)
            Object.assign(seen, {
                style: getComputedStyle(one(".m-three-chart")).height,
                focus: document.activeElement === document.body,
                heading: one("h1").innerText,
                names: one(".m-three-names").getAttribute("aria-label"),
                first: all("[data-near] .m-three-label").slice(0, 3).map(label => label.getAttribute("aria-label")), // prettier-ignore
                reached: all("[data-near]").length,
                line: plain(".m-three-line"),
                shown: full().length
            })
            // how much is seen through it and how large the small map is, as chosen; a large one is less where the window has no room for it
            seen.sizes = []
            const {choices} = village.view
            for (const chosen of [{clear: 0, mapSize: "large"}, {clear: 60, mapSize: "small"}, {}]) {
                village.view.choices = {...choices, ...chosen}
                set({}, "view")
                await Vue.nextTick()
                const [, clear = "1"] = /\/ ([\d.]+)\)$/.exec(getComputedStyle(one(".m-three-line")).backgroundColor) || []
                seen.sizes.push([one("canvas").clientWidth, +clear])
            }
            Object.assign(root.$refs.page, {mapSize: "large", width: 1000})
            seen.sizes.push(root.$refs.page.mapSide)
            Object.assign(root.$refs.page, {mapSize: "medium", width: 1280})
            await until(() => told())
            seen.said = [told()]
            // one house before all others hides their names, unless it is seen through
            village.stage.houses.push({id: "tall", blocks: [{min: [-90, 0, 30], max: [90, 60, 31]}]})
            set({})
            seen.hidden = full().length
            village.world.rig.faded = ["tall"]
            set({})
            seen.through = full().length
            village.stage.houses.pop()
            // what waits at a door, and the door that is reached
            village.baskets = {barn: {house: "barn", state: "ok", parcels: [{key: "a", label: "Receipts", state: "ok", value: 3, path: "Warehouse/Receipts", parameters: {late: "Y"}}]}} // prettier-ignore
            set({}, "baskets")
            set({house: "barn", at: town.houseOf("barn").step, street: "mill-lane", district: "water", action: {kind: "open", house: "barn", label: "Open Warehouse"}}) // prettier-ignore
            await until(() => /barn/.test(told()))
            seen.said.push(told())
            seen.act = plain(".m-three-act")
            seen.basket = one(".m-three-act .m-town-basket").getAttribute("href")
            // the house one stands at has its name, but not where the view is turned from it and it is seen through
            seen.here = [[], ["barn"]].map(faded => {
                village.world.rig.faded = faded
                set({})
                return full().includes("barn")
            })
            village.world.rig.faded = []
            Object.assign(village.data, {stale: true, asOf: "2026-12-26T10:00:00Z"})
            set({}, "baskets")
            await Vue.nextTick()
            seen.stale = plain(".m-three-stale")
            village.data.stale = false
            set({}, "baskets")
            return seen
        })
        if (params.shots) page.screenshot("wide")
        const keys = page.evaluate(async () => {
            const seen = {},
                tick = () => Vue.nextTick()
            calls.length = 0
            // the keys do what the buttons do; Enter on a link or a button is its own, and the prompt then does not promise it
            for (const key of ["Enter", "q", "e", "+", "-", "m", "k"]) press(key)
            press("Enter", labelOf("bargain"))
            one("[aria-label='Turn left']").click()
            one(".m-three-act button").click()
            seen.calls = said()
            const wide = one(".m-three-act").offsetWidth
            one("[aria-label='Turn left']").focus()
            await tick()
            // it does not move under a pointer that presses it
            seen.prompt = [plain(".m-three-act"), one(".m-three-act").offsetWidth === wide]
            // who walks by the keys lets go of it
            village.steered = {}
            set({})
            village.steered = null
            await tick()
            seen.prompt.push(plain(".m-three-act"), document.activeElement === document.body)
            seen.listed = moqui.keymap.describe().filter(({scope}) => scope === "Village").length
            // a plain click opens in the shell, one with a key is the browser's, and a closed house is gone to and says so
            const click = (element, more) =>
                element.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true, detail: 1, ...more}))
            document.addEventListener("click", event => event.preventDefault())
            click(labelOf("bargain"))
            click(labelOf("bargain"), {ctrlKey: true})
            click(labelOf("seal"))
            await tick()
            seen.closed = told()
            seen.visits = said()
            // the small map: a click goes there and leaves the keys to the town; an arrow picks the next house that way, Enter goes there, and
            // once there does what the prompt says
            const chart = one(".m-three-chart"),
                {left, top} = chart.getBoundingClientRect(),
                town = root.$refs.page
            chart.focus()
            const [x, y] = town.frameOf().toPixel(village.town.houseOf("proofyard").at)
            click(chart, {clientX: left + x, clientY: top + y})
            seen.pressed = document.activeElement === document.body
            chart.focus()
            town.picked = "clockhouse"
            await tick()
            press("ArrowRight", chart)
            await tick()
            seen.picked = one("#" + chart.getAttribute("aria-activedescendant")).innerText.split(",")[0]
            press("Enter", chart)
            press("Enter", chart)
            seen.travel = said()
            // the card of a thing, and back
            // whom of the street they can ask is with the town
            village.view = {...village.view, asks: {swallow: {agentId: "three-swallow"}}}
            village.look("swallow")
            await until(() => one(".m-three-told"))
            await tick()
            seen.ask = one(".m-three-told .m-three-ask-one button").innerText.trim().split("\n").pop()
            seen.card = [one(".m-three-told h2").innerText.split("\n").pop(), all(".m-three-told a").map(link => link.getAttribute("href")), document.activeElement === one(".m-three-told")] // prettier-ignore
            moqui.back.pop({popups: false})
            await tick()
            await tick()
            seen.back = [!one(".m-three-told"), document.activeElement === chart]
            // a name that is come to turns the view, and the order holds while one is among them
            const order = () =>
                all(".m-three-name")
                    .map(({dataset}) => dataset.place)
                    .join()
            const was = order()
            labelOf("bargain").focus()
            set({house: null, at: [-30, 0]})
            await tick()
            seen.held = [said().join(), order() === was]
            labelOf("bargain").blur()
            set({at: [-20, 10], yaw: 0.5})
            await tick()
            seen.held.push(order() === was)
            // a board that has something to say is a name the Tab key comes to from anywhere, and what is stood at is said with the place
            village.standing.street = {jobs: {lists: [], slips: [{title: "A lamp", path: "Sales/Case"}], more: 0}}
            set({}, "street")
            await tick()
            seen.board = [labelOf("job-board").closest("[data-near]") !== null, one("[data-place=notices]")]
            const {action} = village.state
            set({action: {kind: "look", thing: "job-board", label: "Job board"}})
            await until(() => /Job board/.test(told()))
            seen.board.push(told())
            village.standing.street = null
            set({action}, "street")
            await tick()
            seen.board.push(one("[data-place=job-board]"))
            town.setTurns(true)
            seen.turned = town.frameOf().turn
            const shown = () => [".m-three-line", ".m-three-small", ".m-three-act", ".m-three-name[data-form=full]", "[aria-label=More]"].map(selector => (one(selector) ? 1 : 0)).join("") // prettier-ignore
            seen.huds = []
            for (const how of ["minimal", "off", "full"]) {
                town.setHud(how)
                await tick()
                seen.huds.push(shown())
            }
            // the paths: the key opens their switches, one that is on is at the names, in their words and on the small map, with its number there,
            // and is said, as the stop is where one comes to it
            const inked = color => {
                const {data} = one(".m-three-chart canvas").getContext("2d").getImageData(0, 0, 212, 212),
                    [r, g, b] = [1, 3, 5].map(from => parseInt(color.slice(from, from + 2), 16))
                let count = 0
                for (let i = 0; i < data.length; i += 4) if (data[i] === r && data[i + 1] === g && data[i + 2] === b) count++
                return count > 60
            }
            const barn = () => [
                all("[data-place=barn] .m-three-card .m-town-stop").map(({textContent, className}) => textContent + className.split("-").pop()).join(" "), // prettier-ignore
                labelOf("barn").getAttribute("aria-label").split(", ").slice(2, -3).join(", "),
                inked("#0F5C52")
            ]
            seen.paths = [barn()]
            press("p")
            await until(() => one(".q-menu .m-town-switch"))
            const switches = () => all(".q-menu .m-town-switch").map(({innerText}) => innerText.split("\n").slice(-2).join(": "))
            const link = new URL(one(".q-menu a").href)
            seen.paths.push(switches(), link.pathname + link.hash)
            for (const id of ["procurement", "full"]) {
                one(`.q-menu [data-path=${id}]`).click()
                await tick()
                await tick()
                seen.paths.push(barn(), told())
            }
            seen.paths.push(one(".m-three-paths").getAttribute("aria-label"))
            // a house that is no stop any more while the switches are open
            const offered = village.paths
            village.paths = paths.pathsOf(village.town, {wheelmill: "garden"})
            set({}, "paths")
            await tick()
            seen.paths.push(switches())
            village.paths = offered
            set({}, "paths")
            press("p")
            // the numbers over a name at the edge of the window are whole
            set({house: "barn", at: village.town.houseOf("barn").step, yaw: 0})
            village.world.camera = look(village.state, {distance: 9, pitch: 0.1})
            root.$refs.page.place()
            const card = one("[data-place=barn][data-form=full] .m-three-card")
            seen.edge = card && [card.getBoundingClientRect().top < 40, card.querySelector(".m-three-stops").getBoundingClientRect().top >= one(".m-three-names").getBoundingClientRect().top] // prettier-ignore
            await until(() => /barn/.test(told()))
            seen.paths.push(told())
            // without the small map they are in More, and where no path is offered nothing says of any
            town.setHud("off")
            await tick()
            press("p")
            await until(() => one(".m-three-more .m-town-switch"))
            seen.more = all(".m-three-more .q-item__label--header").map(({innerText}) => innerText)
            press("p")
            town.setHud("full")
            await tick()
            // open as the last path goes, as in a room: they are not open where there are paths again
            press("p")
            Object.assign(village, {paths: [], chosen: [], laid: null, stops: {}})
            set({}, "paths")
            await tick()
            await tick()
            seen.none = [!!one(".m-three-paths, .m-town-stop"), press("p"), inked("#0F5C52"), town.pathsShown]
            // where there are voices: the switches open beside the small map, from its upper edge and as high as they need, and that they hear who
            // is near is on what the switches are behind
            const talk = {isOffered: true, isRead: true, isAsking: false, cards: [], whereText: "In the streets", waitText: "", offText: "", lineText: "", state: {state: "off", why: "asked", listen: false, mic: false}} // prettier-ignore
            Object.assign(village, {voices: talk, others: {people: {}, tellUnsaid() {}}})
            set({}, "voices")
            await tick()
            one(".m-three-talk").click()
            await until(() => one(".q-menu .m-three-knob") && one(".q-menu").getBoundingClientRect().left > 0)
            const [panel, small] = [".m-three-talks", ".m-three-small"].map(part => one(part).getBoundingClientRect()),
                {scrollHeight, clientHeight} = one(".m-three-talks")
            seen.talk = [panel.right <= small.left, Math.abs(panel.top - small.top) <= 2, scrollHeight - clientHeight]
            press("Escape", one(".m-three-switch"))
            town.talkShown = false
            town.setHud("off")
            await tick()
            seen.hears = [one("[aria-label=More]") !== null, !!one(".m-three-hears")]
            Object.assign(talk.state, {listen: true, state: "on"})
            set({}, "voices")
            await tick()
            seen.hears.push(one(".m-three-bar [aria-haspopup=menu]").getAttribute("aria-label"), !!one(".m-three-bar .m-three-hears")) // prettier-ignore
            town.setHud("full")
            await tick()
            seen.hears.push(!!one(".m-three-hears"))
            // the last choice is kept however old the answer is that a page was filled from
            const {keepView, keptPaths} = await import(at + "screen/threestatic/js/town-data.mjs")
            seen.theirs = ["BOB", ""].map(user => {
                moqui.threePaths = {user, ids: ["full"]}
                return keptPaths(root, ["improvement"])
            })
            for (const view of ["map", "town", "map", "town", "town"]) keepView(root, view, "map")
            seen.kept = kept
            return seen
        })
        page.setViewport(375, 700)
        const phone = page.evaluate(async () => {
            await until(() => one(".m-three-compass"))
            const tools = () => one("#TownTools").getClientRects().length > 0
            const before = tools(),
                compass = one(".m-three-compass"),
                hears = [compass.getAttribute("aria-label").split(". ").at(-1), !!compass.querySelector(".m-three-hears")]
            compass.click()
            await until(tools)
            hears.push(!!compass.querySelector(".m-three-hears"))
            const small = all(".m-three-tools :is(button, a)").filter(element => element.getBoundingClientRect().height < 44)
            // the switches of the paths go with what is behind the compass
            const {page} = root.$refs
            page.pathsShown = true
            page.opened = false
            await Vue.nextTick()
            const switches = page.pathsShown
            page.opened = true
            await Vue.nextTick()
            // a finger on the stick, at its upper edge and off it
            root.$refs.page.isTouch = true
            await Vue.nextTick()
            const stick = one(".m-three-stick"),
                {left, top, width} = stick.getBoundingClientRect()
            stick.setPointerCapture = () => {}
            for (const type of ["pointerdown", "pointerup"])
                stick.dispatchEvent(new PointerEvent(type, {pointerId: 5, clientX: left + width / 2, clientY: top}))
            // the long words of another language: the place line and the prompt beside the stick hold all of them
            const steered = calls.splice(0).map(([, way, more]) => JSON.stringify([way, more])),
                barn = page.places.find(({id}) => id === "barn"),
                {names} = barn
            page.opened = false
            barn.names = ["Wareneingangsspeicher", "Lagerverwaltung"]
            set({house: "barn", action: {kind: "open", house: "barn", label: "Lagerverwaltung \u00f6ffnen", second: {kind: "in", label: "Hineingehen"}}}) // prettier-ignore
            await Vue.nextTick()
            const cut = [".m-three-line", ".m-three-act"].flatMap(one => {
                const box = document.querySelector(one).getBoundingClientRect()
                return all(one + " :is(button, a:not(.m-town-basket), span:not(.m-kbd), small)").filter(element => {
                    const {left, right} = element.getBoundingClientRect()
                    return left < box.left || right > box.right || element.scrollWidth > element.offsetWidth || box.right > innerWidth // prettier-ignore
                })
            })
            barn.names = names
            set({action: {kind: "open", house: "barn", label: "Open Warehouse"}})
            return {hearsToo: hears, cut: cut.map(({textContent}) => textContent), before, switches, steered, small: small.map(element => element.outerHTML.slice(0, 80)), wide: document.documentElement.scrollWidth - innerWidth} // prettier-ignore
        })
        if (params.shots) {
            page.screenshot("phone-tools")
            page.evaluate(async () => {
                one(".m-three-compass").click()
                await new Promise(done => setTimeout(done, 100))
            })
            page.screenshot("phone")
        }
        return {...seen, ...keys, ...phone, left: page.evaluate(async () => {
            // what of the town is for staff alone, as it is shown and as the list of the keys has it, for them and then for a visitor
            const ofStaff = async () => {
                    root.$refs.page.opened = true
                    village.look("swallow")
                    await until(() => one(".m-three-told"))
                    const shown = [".m-three-side", ".m-three-tours", ".m-three-told ul button"].filter(one => document.querySelector(one)), // prettier-ignore
                        keys = moqui.keymap.describe().filter(({scope, keys}) => scope === "Village" && /^[nbtz]$/i.test(keys || "")) // prettier-ignore
                    village.look(null)
                    root.$refs.page.opened = false
                    return [...shown, keys.length].join(" ")
                },
                staff = [await ofStaff()]
            root.shown = false
            await Vue.nextTick()
            const left = [village.onFrame, moqui.keymap.describe().filter(({scope}) => scope === "Village").length]
            // back from an app, the focus is at its house
            set({house: "barn", at: town.houseOf("barn").step})
            village.left = "barn"
            root.shown = true
            await until(() => document.activeElement === labelOf("barn"))
            left.push(document.activeElement === labelOf("barn"))
            root.shown = false
            await Vue.nextTick()
            village.isVisit = true
            root.shown = true
            await until(() => one("[data-place=barn]"))
            staff.push(await ofStaff())
            village.isVisit = false
            set({}, "view")
            left.push(staff)
            // they went into a meeting: the town is gone while its page is still there
            const {page} = root.$refs
            moqui.three.enter(null)
            page.places = [...page.places]
            await Vue.nextTick()
            return [...left, page.places.length > 0, page.line.length]
        })} // prettier-ignore
    },
    then(seen) {
        assert.deepEqual(seen.failed, ["The town did not open, so here is the map.", "The town did not open."])
        assert.equal(seen.focus, true, "nothing takes the focus on arrival")
        seen.style == "212px"
        assert.deepEqual(seen.cut, [])
        seen.heading == "Millrace"
        seen.names == "Places near you"
        assert.deepEqual(seen.first, [
            "Market hall, Commerce, 5 metres, behind to the right",
            "Clock house, Commons, 10 metres, to the left",
            "Guild kitchen, People, 20 metres, behind to the left"
        ])
        seen.reached == 10
        seen.line == "Millrace The Square Market Street"
        seen.shown > 3
        seen.hidden == 0
        seen.through == seen.shown
        assert.deepEqual(seen.said, ["Market Street, The Square.", "Receiving barn, Warehouse. 3 waiting."])
        seen.act == "Enter Open Warehouse 3"
        seen.basket == "/qapps/Warehouse/Receipts?late=Y"
        assert.deepEqual(seen.here, [true, false])
        !!seen.stale.match(/What waits is as of \d/)
        assert.deepEqual(seen.calls, [
            "act",
            "turn -1",
            "turn 1",
            "zoom 0.7142857142857143",
            "zoom 1.4",
            "openMap",
            "knock",
            "turn -1",
            "act"
        ])
        assert.deepEqual(seen.prompt, ["Open Warehouse 3", true, "Enter Open Warehouse 3", true])
        seen.listed == 15
        seen.closed == "Seal house, Admin: not open to you"
        assert.deepEqual(seen.visits, ["visit bargain", "goTo seal"])
        seen.pressed
        seen.picked == "Market hall"
        assert.deepEqual(seen.travel, ["goTo proofyard", "goTo markethall", "act"])
        assert.deepEqual(seen.card, ["Brass Swallow", ["/qapps/village/Map", "/qapps/village/Directory"], true])
        seen.ask == "Ask Brass Swallow"
        assert.deepEqual(seen.back, [true, true])
        assert.deepEqual(seen.held, ["face bargain", true, false])
        assert.deepEqual(seen.more, ["Paths", "Guided walks", "Shown over the town"])
        assert.deepEqual(seen.board, [true, null, "Mill Lane, Marketside. Job board.", null])
        seen.turned == 0.5
        // the line, the small map, the prompt, the names and More
        assert.deepEqual(seen.huds, ["01111", "00011", "11111"])
        const every = "3square 7round 9round 14tag",
            chained = ["3 of the full walk, Procurement", "7 of the full walk, Improvement", "9 of the full walk, Improvement", "14 of the full walk, Distribution"] // prettier-ignore
        assert.deepEqual(seen.paths, [
            ["", "", false],
            [
                "Procurement: 4 stops, 54 m",
                "Improvement: 6 stops, 157 m",
                "Distribution: 6 stops, 122 m",
                "Full walk: 16 stops, 429 m"
            ],
            "/qapps/village/Directory#TownPathsTitle",
            ["3square", "stop 3 of Procurement", true],
            "Procurement is shown: 4 stops, 54 m",
            [every, chained.map(text => "stop " + text).join(", "), true],
            "Full walk is shown: 16 stops, 429 m",
            "Paths, Procurement, Improvement, Distribution, Full walk",
            [
                "Procurement: 4 stops, 54 m",
                "Improvement: 4 stops, 101 m",
                "Distribution: 6 stops, 122 m",
                "Full walk: 14 stops, 373 m"
            ],
            `Receiving barn, Warehouse, ${chained.map(text => "stop " + text).join(", ")}. 3 waiting.`
        ])
        assert.deepEqual(seen.edge, [true, true])
        assert.deepEqual(seen.sizes, [[320, 1], [160, 0.4], [212, 0.7], 234])
        assert.deepEqual(seen.talk, [true, true, 0])
        assert.deepEqual(seen.hears, [true, false, "More. You hear who is near", true, false])
        assert.deepEqual(seen.hearsToo, ["You hear who is near", true, false])
        // whose a choice is that is kept in the page
        assert.deepEqual(seen.theirs, [["improvement"], ["full"]])
        assert.deepEqual(seen.none, [false, false, false, false])
        assert.deepEqual(seen.kept, [
            "THREE_VIEW=town",
            "THREE_MAP_ROTATE=Y",
            "THREE_HUD=minimal",
            "THREE_HUD=off",
            "THREE_HUD=full",
            "THREE_HUD=off",
            "THREE_HUD=full",
            "THREE_HUD=off",
            "THREE_HUD=full",
            "THREE_VIEW=map",
            "THREE_VIEW=town",
            "THREE_VIEW=map",
            "THREE_VIEW=town"
        ])
        seen.before == false
        seen.switches == false
        assert.deepEqual(seen.steered, ['[[0,-1],{"run":true}]', "[null,{}]"])
        assert.deepEqual(seen.small, [])
        seen.wide <= 0
        assert.deepEqual(seen.left, [null, 0, true, [".m-three-side .m-three-tours .m-three-told ul button 4", "0"], true, 0])
    }
})

feature(
    "what mods show stands in its places, is come to by the keyboard and is named; a part that throws is gone by the name of its mod; and a look that can be read is on the page and the roofs",
    {
        when() {
            page.setViewport(1280, 900)
            const wide = page.evaluate(async () => {
                const seen = {},
                    {mods} = village,
                    failed = [],
                    chosen = [],
                    tick = async (times = 3) => {
                        for (; times; times--) await Vue.nextTick()
                    }
                set({looking: null, house: null, at: [0, 12], yaw: 0})
                three.enter(village)
                await until(() => one(".m-three-small") && !root.$refs.page.isSmall)
                const town = root.$refs.page
                town.setHud("full")
                village.voices = null
                village.others = null
                const say = text => ({template: `<div><h3>${text}</h3><p>Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkbauunterbeamtengesellschaft</p><button type="button">Do ${text}</button></div>`}) // prettier-ignore
                const broken = {render() { throw new Error("no wood") }} // prettier-ignore
                mods.failed = (id, err) => failed.push(`${id}: ${err.message}`)
                mods.choose = id => chosen.push(id)
                const show = more => {
                    mods.hud = {...mods.hud, ...more}
                    set({}, "mods")
                }
                mods.closePanel = () => show({panel: null})
                const slots = {
                map: [{mod: "yard", id: "m", component: say("the map")}, {mod: "barn", id: "m", component: broken}],
                tracker: [{mod: "yard", id: "t", component: say("the day")}],
                satchel: [{mod: "yard", id: "s", component: null}],
                talk: []
            } // prettier-ignore
                show({slots, labels: [{id: "yard.pile", mod: "yard", title: "Wood pile", at: [2, 6]}, {id: "yard.far", mod: "yard", title: "Far pile", at: [-30, -48]}]}) // prettier-ignore
                await tick()
                seen.parts = all(".m-three-mods .m-three-mod h3").map(({innerText}) => innerText)
                seen.failed = failed.splice(0)
                // the broken one is mended, and is there again
                slots.map[1] = {...slots.map[1], component: say("the barn")}
                show({slots: {...slots}})
                await tick()
                seen.mended = [all("[data-mod=barn] h3").length, failed.splice(0).length]
                seen.over = all(".m-three-mods").filter(({scrollWidth, clientWidth}) => scrollWidth > clientWidth).length
                // its name is among those of the places and in the order of the Tab key
                const label = labelOf("mod-yard.pile")
                seen.name = [label.getAttribute("aria-label"), !!label.closest("[data-near]")]
                // however far it is: its dot on the small map says nothing to who does not see it
                seen.far = !!labelOf("mod-yard.far").closest("[data-near]")
                label.focus()
                label.click()
                seen.chosen = chosen
                // the panel is in the place of a card: who opened it by the keyboard goes on in it, Esc closes it, and they are where they were
                village.look("swallow")
                await until(() => one(".m-three-told"))
                const link = one(".m-three-told a"),
                    panel = {mod: "yard", id: "p", title: "The yard", component: say("the panel")}
                link.focus()
                const isKept = HTMLElement.prototype.matches
                link.matches = function (what) { return what === ":focus-visible" || isKept.call(this, what) } // prettier-ignore
                show({panel})
                await tick()
                seen.panel = [plain(".m-three-told h2"), all(".m-three-told").length, document.activeElement === one(".m-three-mod-panel")] // prettier-ignore
                moqui.back.pop({popups: false})
                await tick()
                seen.closed = [all(".m-three-mod-panel").length, plain(".m-three-told h2").split(" ").slice(-2).join(" "), one(".m-three-told").contains(document.activeElement)] // prettier-ignore
                // another card takes its place, and one that throws leaves none
                show({panel})
                await tick()
                village.look("ceiba")
                await tick()
                seen.other = all(".m-three-mod-panel").length
                show({panel: {...panel, id: "q", component: broken}})
                await tick()
                seen.thrown = [failed.splice(0), all(".m-three-mod-panel").length]
                village.look(null)
                // the colors and the roofs of a look
                const paper = () => getComputedStyle(one(".m-three-hud")).getPropertyValue("--m-town-paper"),
                    picture = () =>
                        town.picture && town.picture.image.getContext("2d").getImageData(0, 0, 900, 900).data.join().length,
                    was = [paper(), town.picture],
                    theme = {id: "office", data: {roles: {roofOchre: "#59636B"}, buildings: {barn: {roof: "flat"}}, chrome: {"--m-town-paper": "#EEF3F7", "--m-town-person": "#A83A22", dark: {"--m-town-ink": "#203040"}}}}, // prettier-ignore
                    warn = console.warn,
                    warned = []
                console.warn = text => warned.push(text)
                village.view = {...village.view, theme}
                set({}, "view")
                await until(() => town.picture !== was[1])
                console.warn = warn
                seen.look = [was[0], paper(), warned]
                document.body.classList.add("body--dark")
                seen.dark = paper()
                // what is printed has the colors of paper
                seen.media = document.adoptedStyleSheets.flatMap(({cssRules}) => [...cssRules]).filter(({cssText}) => /--m-town/.test(cssText)).map(({media}) => media?.mediaText) // prettier-ignore
                document.body.classList.remove("body--dark")
                const {drawTown, inksOf, rolesOf} = await import(at + "screen/threestatic/js/pure/plan.mjs"),
                    drawn = look => drawTown(town.village.town, inksOf(rolesOf({...view, theme: look})), {theme: look})
                const roofed = roofRole => drawn({...theme, data: {...theme.data, buildings: {"*": {roof: "gable", roofRole}}}})
                seen.drawn = [
                    roofed("gold") === roofed("roofOchre") && roofed("roofSlate") !== roofed("gold"),
                    drawn(null) === drawTown(village.town, inksOf(view.roles)),
                    drawn(theme) !== drawn(null)
                ]
                show({panel})
                await tick()
                return seen
            })
            if (params.shots) page.screenshot("mods-wide")
            page.setViewport(375, 700)
            const phone = page.evaluate(async () => {
                await until(() => one(".m-three-open-side"))
                const seen = {small: all(".m-three-mod-panel button").filter(element => element.offsetHeight < 44).length, wide: Math.max(0, document.documentElement.scrollWidth - innerWidth)} // prettier-ignore
                village.mods.closePanel()
                await Vue.nextTick()
                one(".m-three-open-side").click()
                await until(() => one(".m-three-parts .m-three-mod"))
                seen.drawer = all(".m-three-parts .m-three-mod h3").map(({innerText}) => innerText)
                return seen
            })
            if (params.shots) {
                page.screenshot("mods-phone-drawer")
                page.evaluate(() => {
                    document.body.classList.add("body--dark")
                    root.$refs.page.$refs.side.close()
                    one(".m-three-compass").click()
                })
                page.screenshot("mods-phone-map")
            }
            page.evaluate(() => void (root.shown = false))
            return {...wide, phone}
        },
        then(seen) {
            assert.deepEqual(seen.parts, ["the map", "the day"])
            assert.deepEqual(seen.failed.sort(), ["barn: no wood", "yard: s has no component"])
            assert.deepEqual(seen.mended, [1, 0])
            seen.over == 0
            assert.deepEqual(seen.name, ["Wood pile, 5 metres, ahead", true])
            seen.far == true
            assert.deepEqual(seen.chosen, ["yard.pile"])
            assert.deepEqual(seen.panel, ["The yard", 1, true])
            assert.deepEqual(seen.closed, [0, "Brass Swallow", true])
            seen.other == 0
            assert.deepEqual(seen.thrown, [["yard: no wood"], 0])
            assert.deepEqual(seen.look, ["#fdf8ea", "#EEF3F7", ["Village: the look office: chrome: ink on paper has a contrast of 1.08 (dark), and 4.5 is the least"]]) // prettier-ignore
            seen.dark == "#1f2b29"
            assert.deepEqual(seen.media, ["screen"])
            assert.deepEqual(seen.drawn, [true, true, true])
            assert.deepEqual(seen.phone, {small: 0, wide: 0, drawer: ["the day"]})
        }
    }
)
