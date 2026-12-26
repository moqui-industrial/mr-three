// The town's map: what js/pure/map.mjs works out (where the names go, what a search finds, where an arrow key leads, what a basket
// shows), and the page itself (screen/village/Map.qvue) mounted once with a sample answer made from the real layout. No server.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({viewport: {width: 900, height: 640}})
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
            const [map, layout] = await Promise.all([import(js + "map.mjs"), import(js + "layout.mjs")])
            const read = async path => (await fetch(at + path)).text()
            const town = JSON.parse(await read("mod/millrace/world/exterior.json"))
            Object.assign(window, {map, layout, read, at, town, plan: layout.readLayout(town)})
        }, "/files/component/mr-three/")
    }
})
let page

feature(
    "names cover neither each other nor an open door, keep by their own houses, and every open house keeps a mark, at any scale",
    {
        when() {
            return page.evaluate(() => {
                const {placeNames, roomOf, stepOf, viewOf, builtOf, weightOf, UNIT} = map
                const built = builtOf(plan),
                    faults = [],
                    named = {}
                const meets = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
                const around = ([x, z], scale, by) => ({x: x * scale - by, y: z * scale - by, width: by * 2, height: by * 2})
                const far = ({x, y, width, height}, {min, max}, scale) => {
                    const [a, b] = [x + width / 2, y + height / 2]
                    const [aside, down] = [[a, min[0], max[0]], [b, min[1], max[1]]].map(([at, low, high]) => Math.max(low * scale - at, 0, at - high * scale)) // prettier-ignore
                    return Math.hypot(aside, down)
                }
                for (const [size, width, height, text, few] of [
                    ["small phone", 360, 640, 1, true],
                    ["phone", 375, 761, 1, true],
                    ["phone, all open", 375, 761, 1],
                    ["laptop", 1024, 717, 1, true],
                    ["laptop, all open", 1280, 669, 1],
                    ["desk", 1440, 850, 1],
                    ["large text", 1280, 800, 2, true],
                    ["large text, all open", 1280, 800, 2]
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
                            width: (Math.max(title.length, app.length) * 7.2 + 16) * text,
                            height: 38 * text,
                            small: open ? {width: 16 * text, height: 16 * text} : {width: 8, height: 8},
                            ...(open && {mark: {width: 27 * text, height: 24 * text, past: 27 * text - 7, over: 13 * text}})
                        }))
                    const whole = viewOf(built, {width, height}, width < 700 ? {top: 110} : {}).k * UNIT
                    for (const scale of [whole * 0.8, whole, whole * 1.3, whole * 2.21]) {
                        const step = stepOf(scale, whole),
                            places = placeNames(names, houses, step, built),
                            say = text => faults.push(`${size}, scale ${scale.toFixed(1)}: ${text}`)
                        if (!(step <= scale * 1.0001 && scale < step * 1.1201)) say(`its step is ${step}`)
                        if (scale === whole) named[size] = names.filter(({id, open}) => open && places[id].form === "full").length
                        // the names of closed houses take only the room that is left
                        const alone = placeNames(names.filter(({open}) => open), houses, step, built) // prettier-ignore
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
                                const own = far(room.name, houses.find(house => house.id === id).box, seen)
                                const near = open
                                    ? null
                                    : houses.find(house => house.id !== id && far(room.name, house.box, seen) < own - 0.01)
                                if (near) say(`${id} stands by ${near.id}`)
                            }
                        }
                        for (const {id, open} of names) if (open && places[id].form === "out") say(`nothing is left of ${id}`)
                    }
                }
                return {faults, named}
            })
        },
        then({faults, named}) {
            assert.deepEqual(faults, [])
            // who can open three has the three names on any window, and who can open all has them on a desk
            assert.deepEqual(
                ["small phone", "phone", "laptop", "large text"].map(size => named[size]),
                [3, 3, 3, 3]
            )
            named.desk == 21
            named["phone, all open"] >= 5
        }
    }
)

feature("a search knows either name, the district, no case and no accents; keys, baskets and the view follow their rules", {
    when() {
        return page.evaluate(() => {
            const {found, nextPlace, markOf, changedCounts, viewOf, heldView, viewWith, houseAt, frameOf, UNIT} = map
            const entries = [
                {id: "counting", names: ["Counting house", "Contabilidad"], place: "The Square"},
                {id: "clock", names: ["Clock house", "Común"], place: "The Square"},
                {id: "scales", names: ["Factors’ scales", "Purchasing"], place: "Waterside"},
                {id: "seal", names: ["Seal house", "Admin"], place: "Proof Lane", closed: true},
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
            const at = ([x, z], {x: left, y: top, k}) => [x * UNIT * k + left, z * UNIT * k + top]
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
                roof: [houseAt(plan.houses, [39, -11])?.id, houseAt(plan.houses, [0, -3])]
            }
        })
    },
    then({find, keys, nothing, failed, stale, unchosen, changed, fits, edge, seen, roof}) {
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
    }
})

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
                const {roles} = JSON.parse(await read("screen/threestatic/kits/palette.json"))
                const townWith = (open, names) => ({
                    title: "Millrace",
                    layout: town,
                    roles,
                    names,
                    choices: {view: "town"},
                    districts: town.districts,
                    houses: town.houses.map(({id, title, app, district}) =>
                        id === "modelshed"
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
                    otherApps: [{title: "Marble ERP", path: "marble"}]
                })
                const basketsWith = late => ({
                    baskets: [
                        basket("counting", "ok", [parcel("late", late, "Accounting/Tasks")], {refreshSeconds: 20}),
                        basket("clockhouse", "ok", [parcel("late", 5, "Commons/Tasks"), parcel("today", 2, "Commons/Tasks")], {asOf: "2026-12-26T09:41:00Z"}), // prettier-ignore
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
                const soon = window.setTimeout
                window.setTimeout = (run, ms, ...rest) => (ms >= 1000 ? later.push({run, ms}) : soon(run, ms, ...rest))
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
                    asked.push(name)
                    if (name === "baskets") await waits
                    const answer = answers[name]
                    if (answer.status) throw Object.assign(new Error("refused"), answer)
                    return {json: answer}
                }
                // the town did not open, and the map stands in for it
                moqui.three = {said: "So here is the map."}
                const app = Vue.createApp({
                    data: () => ({linkBasePath: "/qapps", shellCounts: {}, shown: true}),
                    methods: {setUrl: url => gone.push(url), setPreference: (...pair) => kept.push(pair.join("="))},
                    template: "<town-map v-if='shown' ref='map'/>"
                })
                app.use(Quasar)
                for (const [name, component] of Object.entries(moqui.qvt.components)) app.component(name, component)
                moqui.qvt.registerLate = (name, component) => app.component(name, component)
                app.component("town-map", Object.assign(module.exports, {template: part("template")}))
                const root = app.mount("#app")
                const until = async holds => {
                    for (let tries = 0; tries < 200 && !holds(); tries++) await new Promise(done => soon(done, 5))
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
                    more: [mark("clockhouse").tagName, mark("clockhouse").getAttribute("aria-label")],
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
                    later.findLast(item => Math.abs(item.ms - ms) < 100)?.run()
                    await until(() => asked.length > count && !page.stale)
                    return asked.slice(count)
                }
                answers.baskets = basketsWith(4)
                seen.timed = await again(20000)
                await until(() => mark("counting").innerText === "4")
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
                    later.findLast(item => item.ms === 1000).run()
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
                // one name for each, as the person chose, and the works by their own names where one of them is open
                answers.town = townWith([...open, "winding"], "trade")
                answers.baskets = basketsWith(4)
                await remount()
                await until(() => name("winding"))
                seen.one_name = [
                    name("counting").innerText.trim(),
                    name("counting").getAttribute("aria-label"),
                    one("[data-name=works]")
                ]
                // someone who may no longer enter keeps nothing of it
                answers.town = {status: 403}
                await remount()
                await until(() => one(".m-town-message[role=alert]"))
                seen.refused = [!!one(".m-town-message[role=alert]"), all(".m-town-basket").length, moqui.threeTown]
                window.setTimeout = soon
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
            seen.names.includes("Post loft, Comms, not open to you")
            assert.deepEqual(seen.links, ["/qapps/Accounting", null])
            seen.works == "The works: not open to you"
            assert.deepEqual(seen.behind, [null, null])
            assert.deepEqual(seen.one, ["A", "/qapps/Accounting/Tasks?mine=Y", "Counting house, 3 waiting: Tasks late"])
            assert.deepEqual(seen.more, ["BUTTON", "Clock house, 7 waiting"])
            seen.none == null
            assert.deepEqual(seen.choice, ["/qapps/Warehouse/Home", "Market hall, Choose a store", "?"])
            seen.failed == "Seal house, Reading unavailable"
            seen.tabs == 1
            assert.deepEqual(seen.heading, ["Millrace"])
            seen.order
            assert.deepEqual(seen.left, [false, true, true, false, false])
            assert.deepEqual(seen.gone, ["/qapps/Accounting", "/qapps/Warehouse", "/qapps/Warehouse"])
            seen.up == "Post loft, Comms, not open to you"
            seen.pointed
            seen.said.includes("Receiving barn, Warehouse")
            assert.deepEqual(seen.timed, ["baskets"])
            seen.changed == "Counting house, Accounting: 4 waiting"
            assert.deepEqual(seen.pushed, ["baskets"])
            assert.deepEqual(seen.unseen, [0, 1, 0, 1])
            seen.ended == 401
            assert.deepEqual(seen.stale, [true, "as of 6:41"])
            seen.kept
            seen.focus == "Receiving barn, Warehouse"
            assert.deepEqual(seen.unanswered, [true, "as of 6:41"])
            seen.last == "THREE_VIEW=map"
            assert.deepEqual(seen.one_name, ["Counting house", "Counting house, 4 waiting", null])
            assert.deepEqual(seen.refused, [true, 0, null])
        }
    }
)
