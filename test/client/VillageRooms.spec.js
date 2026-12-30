// A room behind a door: the way in by the address and out again, the street kept meanwhile, the doors and the bay inside, the card of a
// station by pointer and by keys, when what waits is asked for, and what the tray, Assist and its canvas leave of the page. The village
// (js/village.mjs, inside.mjs) with its page (screen/village/Town.qvue) and the Counting house of mod/millrace, over a server that is made up
// here: what it really answers is Rooms' (test/), how a room is built Rooms' and RoomPictures', and whole walks RoomWalks' (the acceptance
// suite). With --param shots=true it saves pictures.
const AT = "/files/component/mr-three/"
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 1280, height: 800}})
        // both stages and the figure are stand-ins, unless pictures are taken: building the real ones is what costs time here
        const js = AT + "screen/threestatic/js/",
            standIn = (file, name) => ({[js + file]: `data:text/javascript,export const ${name} = window.standIns.${name}`}),
            stands = params.shots ? {} : {...standIn("town-stage.mjs", "TownStage"), ...standIn("room-stage.mjs", "RoomStage"), ...standIn("figures.mjs", "figureMaker")}, // prettier-ignore
            imports = {"/threestatic/": AT + "screen/threestatic/", ...stands}
        page.setContent(`<!doctype html><html><head><script type="importmap">${JSON.stringify({imports})}</script>
            <link rel="stylesheet" href="/libs/quasar/quasar.prod.css"><link rel="stylesheet" href="/libs/material-symbols/outlined.css"><link rel="stylesheet" href="/css/WebrootVue.qvt.css">
            <link rel="stylesheet" href="${AT}screen/threestatic/css/three-world.css">
            <!-- the name of an icon is no text -->
            <style>.q-icon { display:none !important; }</style></head>
            <body style="margin:0"><div id="apps-root"><div class="q-layout"><div id="top" style="height:50px"></div><div id="m-canvas"><main class="q-page q-pa-sm m-layout-page"><div id="app"></div></main></div></div></div>
            <div id="m-tray" style="position:fixed; top:0; right:0; width:400px"></div></body></html>`)
        for (const src of [
            "/libs/vue/vue.global.prod.js",
            "/libs/quasar/quasar.umd.prod.js",
            "/js/MoquiLib.js",
            "/js/MoquiL10n.js",
            "/js/WebrootVue.qvt.js"
        ])
            page.addScript(src)
        page.allowProblems(/GPU stall|GL Driver|The village is closed/)
        page.evaluate(async at => {
            const files = at + "screen/threestatic/",
                ask = window.fetch,
                read = async path => (await ask(at + path)).text()
            // the engine asks for its files at the address of a server
            window.fetch = (what, options) => ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, files), options) // prettier-ignore
            const sheet = moqui.loadStylesheet
            moqui.loadStylesheet = href => sheet(href.replace("/threestatic/", files))
            const [plan, room, {roles}, {cut}, text] = await Promise.all([
                read("mod/millrace/world/exterior.json").then(JSON.parse),
                read("mod/millrace/world/counting.json").then(JSON.parse),
                read("screen/threestatic/kits/palette.json").then(JSON.parse),
                // the server's own cut of a layout, which needs nothing of the server
                read("script/RoomCut.js").then(eval),
                read("screen/village/Town.qvue")
            ])
            // a stage as the village and the world use one: nothing to see, and it knows whether it was drawn and given back
            const {THREE} = await import(files + "js/kit.mjs")
            class Stand {
                static make(world, given) {
                    return new this(world, given)
                }
                constructor(world, {town, room}) {
                    const box = () => new THREE.Box3()
                    Object.assign(this, {
                        group: new THREE.Group(),
                        stages: {full: Promise.resolve()},
                        updates: 0,
                        closed: false,
                        targets: []
                    })
                    this.houses = town
                        ? town.houses.map(({id, at}) => ({id, nameAt: [at[0], 6, at[1]], box: box(), blocks: []}))
                        : []
                    this.stations = room
                        ? room.stations.map(({id, at, high}) => ({id, nameAt: [at[0], high + 0.5, at[1]], box: box()}))
                        : []
                }
                update() {
                    this.updates++
                    return false
                }
                dispose() {
                    this.closed = true
                }
            }
            Stand.prototype.setPaths = function (laid) { this.laid = laid } // prettier-ignore
            for (const name of ["setView", "setBaskets", "setReadings", "setStreet", "setMeetings", "setDark", "setLevel", "fade", "nudge"]) Stand.prototype[name] = () => {} // prettier-ignore
            window.standIns = {TownStage: Stand, RoomStage: Stand, figureMaker: () => new Promise(() => {})}
            const isHere = ({id}) => ["counting", "bargain", "barn"].includes(id)
            // what the server says of the town, and of the room for who has the app and for who has not
            window.town = (door = "open", choices = {}) => ({
                ...{
                    title: plan.title,
                    version: 1,
                    world: "millrace",
                    roles,
                    names: "both",
                    choices: {hud: "full", ...choices},
                    districts: plan.districts
                },
                layout: {...plan, houses: plan.houses.filter(isHere), views: [], lots: []},
                houses: plan.houses.filter(isHere).map(({id, number, title, app, district}) => ({
                    ...{id, number, title, district, appTitle: app, door: id === "counting" ? door : "open"},
                    ...((id !== "counting" || door === "open") && {path: app}),
                    ...(id === "counting" && {room: door === "open" ? "whole" : "front"})
                }))
            })
            const titled = name => name.replace(/([a-z])([A-Z])/g, "$1 $2")
            window.inside = (isOpen = true, bay = "open") => {
                const closed = isOpen ? (bay === "open" ? [] : ["close"]) : ["back"],
                    layout = cut(room, {closed})
                return {
                    ...{house: "counting", title: room.title, appTitle: "Accounting", layout},
                    zones: {front: true, back: isOpen ? "open" : "closed"},
                    bays: isOpen ? {close: bay} : {},
                    stations: layout.stations.map(({id, zone, title}) => ({
                        ...{id, zone, title},
                        books: room.stations
                            .find(one => one.id === id)
                            .screens.map(name => ({name, title: titled(name), path: "Accounting/" + name})),
                        slips: id === "payables" ? [{label: "New bill", path: "Accounting/Payables/Bills?new=true"}] : [],
                        readings: layout.decorations.filter(({station}) => station === id).map(({reading}) => reading),
                        ...(id === "cashier" && {card: {text: "Where customers ask for their invoices.", links: []}})
                    })),
                    index: isOpen ? [{name: "Home", title: "Home", path: "Accounting/Home"}] : [],
                    counters: [{id: "invoices", station: "cashier", label: "My invoices", url: "/pub/Billing"}],
                    characters: [
                        {
                            id: "counterfoil",
                            station: "cashier",
                            title: "Counterfoil",
                            text: "The little book on its green ribbon.",
                            ask: {
                                agentId: "three-counterfoil",
                                other: {title: "Invoices", path: "Accounting/Receivables/Invoices"}
                            },
                            links: [{label: "My invoices", url: "/pub/Billing"}]
                        }
                    ]
                }
            }
            const asOf = "2026-12-26T10:15:00Z",
                said = (key, kind, value, text, more = {}) => ({key, kind, label: key, text, state: value ? "ok" : "zero", value, unit: "count", asOf, path: "Accounting/Lists/" + key, parameters: {organizationPartyId: "ORG"}, ...more}) // prettier-ignore
            window.readings = (held, organizationPartyId = "ORG") => ({
                room: "counting",
                scope: {organizationPartyId, organizationName: "Ziret & Co."},
                refreshSeconds: 60,
                readings: [
                    said("billsReview", "stack", 6, "6 bills wait for approval.", {
                        rows: [{title: "Bill 1001", path: "Accounting/Payables/Bill", parameters: {invoiceId: "1001"}}]
                    }),
                    said("billsHeld", "stack", held, held ? `${held} bills are on hold.` : "No bill is on hold."),
                    {...said("apDue", "amount", null, "What is due could not be read."), state: "failed"},
                    said("unmatched", "stack", 31, "31 bank lines are not matched.", {state: "stale"}),
                    said("bankBalance", "amount", 88310, "88,310.00 USD in the bank.", {open: "Open Banking"})
                ]
            })
            window.checks = () => ({
                room: "counting",
                scope: {organizationPartyId: "ORG", organizationName: "Ziret & Co."},
                readings: [
                    said("closeChecks", "progress", 6, "6 of 10 checks passed.", {
                        rows: [
                            {title: "Taxes", text: "Taxes", state: "clear", path: null},
                            {title: "Bank lines", text: "Bank lines: blocks the close", state: "blocked", path: null}
                        ]
                    })
                ]
            })
            // what it answers now, by the last part of the address: a status, the answer itself, or a promise of either
            Object.assign(window, {files, asked: [], sent: [], answers: {}, went: [], kept: []})
            moqui.request = async (url, {method, params} = {}) => {
                if (method) sent.push([url, params])
                const [name, query] = url.replace("/qapps/village/", "").split("?"),
                    {house = "", part = "", anew} = {...params, ...Object.fromEntries(new URLSearchParams(query))},
                    key = [name.split("/").pop(), house, part].filter(Boolean).join(" "),
                    given = answers[key]
                asked.push(anew ? key + " anew" : key)
                const answer = await given
                if (typeof answer === "number" || answer === undefined)
                    throw Object.assign(new Error("No " + key), {status: answer || 404})
                // refused by an app, in its words
                if (answer.errors) throw Object.assign(new Error("Refused"), {status: 400, json: answer})
                return {json: structuredClone(answer)}
            }
            const part = tag => text.slice(text.indexOf(`<${tag}>`) + tag.length + 2, text.lastIndexOf(`</${tag}>`)),
                module = {}
            new Function("module", part("script"))(module)
            // Assist as the shell has it: a drawer over the page, as the tray is
            const assist = (moqui.assist = {state: Vue.reactive({open: false}), beside: () => (assist.state.open ? "drawer" : null), drawerWidth: () => 420}) // prettier-ignore
            // the page's socket: what was said on it, and `tell`, for what the server says
            const heard = []
            window.wire = {frames: [], isOpen: () => true, onState: () => () => {}, tell: message => heard.forEach(hear => hear(message)),
                send: frame => wire.frames.push(frame), registerListener: (topic, hear) => (topic === "ALL" && heard.push(hear), () => {})} // prettier-ignore
            const app = Vue.createApp({
                data: () => ({notificationClient: Vue.markRaw(wire), linkBasePath: "/qapps", currentLinkUrl: "/qapps/AppList", userId: "ANN", shellCounts: {a: 1}, loading: 0, keysHelpShow: false, listeners: [], trayOpen: false, trayDockedTabs: [{}], trayWidthShown: 400}), // prettier-ignore
                computed: {isTown() { return this.currentLinkUrl.split("?")[0] === "/qapps/village/Town" }}, // prettier-ignore
                methods: {
                    setUrl(url) {
                        went.push(url.replace("/qapps/", ""))
                        this.currentLinkUrl = url
                        for (const listener of this.listeners) listener(url)
                    },
                    addUrlListener(listener) { this.listeners.push(listener) }, // prettier-ignore
                    setPreference: (...pair) => void kept.push(pair.join("=")),
                    // what a notice of the shell said
                    addNotify: text => void (window.notices ||= []).push(text)
                },
                template: "<town-page v-if='isTown' ref='page'/><div v-else><h2>A list</h2><input></div>"
            })
            app.use(Quasar)
            app.component("town-page", Object.assign(module.exports, {template: part("template")}))
            const root = (moqui.webrootVue = app.mount("#app")),
                config = document.createElement("script")
            Object.assign(config, {
                type: "application/json",
                id: "moqui-config",
                textContent: JSON.stringify({three: {base: files, world: true}})
            })
            document.body.append(config)
            const until = async holds => {
                for (const last = Date.now() + 5000; !holds() && Date.now() < last; ) await new Promise(done => setTimeout(done))
                if (!holds())
                    throw new Error(
                        `It never held: ${holds}; asked ${asked}; went ${went}; focus ${document.activeElement.outerHTML.slice(0, 160)}`
                    )
                return holds()
            }
            const one = selector => document.querySelector(selector),
                all = selector => [...document.querySelectorAll(selector)],
                plain = selector => (one(selector) ? one(selector).innerText.replace(/\s+/g, " ").trim() : "")
            Object.assign(window, {
                ...{root, until, one, all, plain},
                calm: () => until(() => { const {village} = moqui.three; return village && !village.entering && !village.walker.moving && !village.state.moving }), // prettier-ignore
                // the village there is, in which no walk and no fade is waited for
                here: () => {
                    const {three} = moqui,
                        {village} = three,
                        {world, walker, state} = village
                    Object.assign(window, {three, village, world, walker, state})
                    village.setStill(true)
                    world.canvas.animate = null
                },
                told: () => one(".m-three-hud > [role=status]").innerText,
                labelOf: id => one(`[data-place="${id}"] .m-three-label`),
                // what is measured once `change` is made, and the village rests: it is no doing of the person's, and has no end of frames
                besides: async change => {
                    const {stirred} = world
                    change()
                    await Vue.nextTick()
                    await Vue.nextTick()
                    await until(() => !world.request)
                    return [...village.beside, ...(world.stirred === stirred ? [] : ["stirred"])].join()
                },
                press: (key, element = document.activeElement || document.body, held = {}) => {
                    const event = new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true, ...held})
                    element.dispatchEvent(event)
                    return moqui.keymap.handle(event)
                }
            })
        }, AT)
        page.addScript(AT + "screen/threestatic/js/three-boot.js")
        // a chosen level: how fast this machine draws is not measured
        if (!params.shots) page.evaluate(() => moqui.three.setLevel("low"))
    }
})

// from the door of the Counting house into its room
const goIn = () =>
    page.evaluate(async () => {
        root.setUrl("/qapps/village/Town?room=counting")
        await until(() => village.inside && one("[data-place=cashier]"))
        await calm()
    })

feature("a door leads into its room by the address and out again, and the street is kept as it was meanwhile", {
    when() {
        const door = page.evaluate(async () => {
            Object.assign(answers, {town: town("open", {paths: ["distribution"]}), baskets: {baskets: []}, street: {handoffs: []}, "room counting": inside(), "state counting": readings(2), "state counting close": checks()}) // prettier-ignore
            root.setUrl("/qapps/village/Town")
            await until(() => one(".m-three-name"))
            here()
            // the paths they had on when they were here last
            await until(() => village.stage.laid)
            village.goTo("counting", {instant: true})
            await calm()
            await until(() => /Go in/.test(plain(".m-three-act")))
            const offered = [plain(".m-three-act"), one("[data-place=counting] .m-three-in").getAttribute("aria-label")]
            // who chose that a door leads inside has that first, and the app second
            village.choices.door = "room"
            village.where(true)
            await Vue.nextTick()
            offered.push(plain(".m-three-act"))
            village.choices.door = "app"
            village.where(true)
            // their own day and the walks did not come, which is told from having none
            const {page} = root.$refs
            await page.readWalks()
            const unread = [plain(".m-three-side"), page.walks, page.walksFailed]
            // the street is in the middle of what the tray, or Assist where it is wider, leaves of the page, and of all of it where that is nothing
            const {state: assist} = moqui.assist,
                tray = one("#m-tray"),
                free = [await besides(() => (root.trayOpen = true))]
            free.push(
                world.inset.right,
                await besides(() => (assist.open = true)),
                await besides(() => (tray.style.width = root.trayWidthShown = "1200px")),
                await besides(() => (root.trayOpen = assist.open = false))
            )
            tray.style.width = "400px"
            root.trayWidthShown = 400
            return {offered, unread, free}
        })
        if (params.shots) page.screenshot("door")
        const there = page.evaluate(async () => {
            const {stage} = village
            const before = went.length
            one(".m-three-second").focus()
            one(".m-three-second").click()
            // pressed once more while the door opens: the same address again would load the page again
            await until(() => village.entering)
            village.goIn("counting")
            const pressed = went.length - before
            await until(() => village.inside && one("[data-place=payables]"))
            await calm()
            // who came in by a key is at the room's heading
            const focus = [document.activeElement.tagName, document.activeElement.innerText],
                {updates} = stage,
                room = village.space.stage,
                drawn = room.updates
            world.turn(1)
            await until(() => room.updates > drawn)
            world.turn(-1)
            // what an Assist canvas hides of the page is not measured: the room stays as it is seen beside the tray, not as in no window at all
            const frame = one(".m-layout-page"),
                sizes = () => [...village.beside, root.$refs.page.isSmall, world.goal.distance]
            await besides(() => (root.trayOpen = true))
            const beside = [sizes()]
            await besides(() => ((frame.style.display = "none"), window.dispatchEvent(new Event("resize"))))
            await besides(() => (root.trayOpen = false))
            beside.push(sizes())
            frame.style.display = ""
            await until(() => !village.beside[1])
            await until(() => !world.request)
            beside.push(sizes())
            // through a door by its name and back: the focus is on the name of the same door on the other side
            const door = []
            for (const id of ["door-staff", "door-staff-back"]) {
                labelOf(id).focus()
                labelOf(id).click()
                await until(() => document.activeElement !== document.body && !labelOf(id))
                door.push(document.activeElement.getAttribute("aria-label"))
            }
            return {
                door,
                beside: [...beside.map(one => one.slice(0, 3).join()), beside[1][3] - beside[0][3], beside[0][3] > beside[2][3]],
                title: document.title,
                address: went.at(-1),
                pressed,
                space: [state.space, state.zone, state.action.label],
                street: [stage.updates - updates, !!stage.closed, !!stage.group.parent, village.data.asleep],
                line: plain(".m-three-line"),
                focus,
                said: told(),
                names: all(".m-three-name")
                    .map(({dataset}) => dataset.place)
                    .sort()
                    .join(" "),
                ways: plain(".m-three-ways"),
                paths: [!!one(".m-three-paths"), press("p", document.body)]
            }
        })
        if (params.shots) page.screenshot("inside")
        const back = page.evaluate(async () => {
            const {space} = village
            root.setUrl("/qapps/village/Town")
            await until(() => !village.inside)
            await until(() => document.activeElement === labelOf("counting"))
            const {step, out} = village.town.houseOf("counting")
            const seen = {
                at: [Math.hypot(walker.at[0] - step[0], walker.at[1] - step[1]) < 0.3, walker.heading === out],
                street: [world.space === village.street, !!village.stage.closed, village.data.asleep, !!space.stage.closed]
            }
            // the paths of the business: one whose houses are not there is not offered; one that is turned on is in the streets and kept, and what
            // the map changed meanwhile is there as it is closed, while it is still on its way to the server
            const laid = () => (village.stage.laid || []).map(({id, legs}) => id + legs.length).join(" ")
            seen.paths = [village.paths.map(({id}) => id).join(" "), laid()]
            kept.length = 0
            village.togglePath("full")
            await until(() => /full walk/.test(labelOf("counting").getAttribute("aria-label")))
            seen.paths.push(laid(), kept.join())
            const come = async (choices, meanwhile = () => {}) => {
                root.setUrl("/qapps/village/Map")
                meanwhile()
                answers.town = town("open", choices)
                asked.length = 0
                root.setUrl("/qapps/village/Town")
                const atOnce = laid()
                await until(() => asked.includes("baskets"))
                return [atOnce, laid()]
            }
            seen.paths.push(await come({paths: ["full"]}, () => (moqui.threePaths = {user: "ANN", ids: ["distribution"], since: Infinity}))) // prettier-ignore
            village.togglePath("distribution")
            seen.paths.push(village.stage.laid)
            // and what they changed in another window, once this one's last change has come to the server
            const isKept = () => until(() => moqui.threePaths.since < performance.now())
            await isKept()
            seen.paths.push(await come({paths: ["procurement"]}))
            village.togglePath("procurement")
            await isKept()
            seen.paths.push(await come({paths: ["procurement"]}), await come({}))
            // no such room for them: before the door of that house, at an address that says so
            root.setUrl("/qapps/village/Town?room=barn")
            await until(() => went.at(-1) === "village/Town")
            await until(() => /barn/.test(state.house))
            seen.none = [three.room, state.space, state.house]
            // one that did not come is no room that is not there: it is said, and tried once more
            const {error} = console,
                room = answers["room counting"],
                heard = [],
                off = village.on((_, what) => heard.push(what))
            console.error = () => {}
            answers["room counting"] = 500
            root.setUrl("/qapps/village/Town?room=counting")
            await until(() => /Try again/.test(plain(".m-town-notice")))
            console.error = error
            answers["room counting"] = room
            seen.failed = [plain(".m-town-notice"), heard.includes("shut"), state.space]
            off()
            ;[...one(".m-town-notice").querySelectorAll("button")].find(({innerText}) => innerText === "Try again").click()
            await until(() => village.inside)
            seen.failed.push(!!one(".m-town-notice"), went.at(-1))
            // the small map is made anew by another size alone, also where a pixel of the window is a part of one of the screen
            const ratio = Object.getOwnPropertyDescriptor(window, "devicePixelRatio"),
                small = one(".m-three-chart canvas")
            Object.defineProperty(window, "devicePixelRatio", {value: 1.1, configurable: true})
            const {page} = root.$refs
            page.paint()
            let made = 0
            const size = new MutationObserver(all => (made += all.length))
            size.observe(small, {attributes: true, attributeFilter: ["width"]})
            for (let turn = 0; turn < 3; turn++) page.paint()
            made += size.takeRecords().length
            size.disconnect()
            Object.defineProperty(window, "devicePixelRatio", ratio)
            seen.failed.push(small.width > 0, made)
            root.setUrl("/qapps/village/Town")
            await until(() => !village.inside)
            return seen
        })
        goIn()
        // the page is loaded again in the room, where they stood
        const again = page.evaluate(async () => {
            village.goTo("ledger", {instant: true})
            await calm()
            await until(() => state.station)
            const {at} = walker
            village.close()
            three.village = null
            three.sync("/qapps/village/Town?room=counting")
            await until(() => three.village && three.village.inside)
            here()
            await until(() => one("[data-place=payables]"))
            return [Math.hypot(walker.at[0] - at[0], walker.at[1] - at[1]) < 0.3, state.station, world.kept.has(village.street)]
        })
        return {door, there, back, again}
    },
    then({door, there, back, again}) {
        assert.deepEqual(door.offered, ["Enter Open Accounting Go in", "Go in: Counting house", "Enter Go in Open Accounting"])
        assert.deepEqual(door.unread, ["What is due could not be read. Try again", null, true])
        assert.deepEqual(door.free, ["0,400", 400, "0,420", "0,0", "0,0"])
        assert.deepEqual(there, {
            door: ["Door: Front office, here", "Door: Staff room, here"],
            beside: ["0,400,false", "0,400,false", "0,0,false", 0, true],
            title: "Counting house · Accounting",
            address: "village/Town?room=counting",
            pressed: 1,
            space: ["counting", "front", "Go to Staff room"],
            // not drawn, not given back, not in the picture, and nothing is asked for it
            street: [0, false, false, true],
            line: "Millrace Counting house · Accounting Front office",
            focus: ["H1", "Counting house · Accounting"],
            said: "Counting house, Accounting. Front office.",
            // what stands in the bay is named there
            names: "banking cashier counterfoil door-staff door-street home index ledger payables receivables settings stores",
            ways: "Street Map This room as text",
            paths: [false, false]
        })
        assert.deepEqual(back.at, [true, true])
        assert.deepEqual(back.street, [true, false, false, true])
        assert.deepEqual(back.paths, [
            "procurement distribution full",
            "distribution2",
            "full1 procurement1 distribution2",
            "THREE_PATHS=procurement,distribution,full",
            ["distribution2", "distribution2"],
            null,
            ["", "procurement1"],
            ["", "procurement1"],
            ["procurement1", ""]
        ])
        assert.deepEqual(back.none, ["", "exterior", "barn"])
        assert.deepEqual(back.failed, ["The room could not be opened. Try again", false, "exterior", false, "village/Town?room=counting", true, 0]) // prettier-ignore
        assert.deepEqual(again, [true, "ledger", true])
    }
})

// what the names, the card and the voice say of an answer, worked out of it without the page
const words = () =>
    page.evaluate(async at => {
        const js = at + "screen/threestatic/js/pure/",
            [{placesIn, cardOf, saidIn, nameOfThing, onThisSide}, {readRoom}, {arrangeInside}] = await Promise.all(
                ["station", "room", "places"].map(name => import(js + name + ".mjs"))
            ),
            view = inside(),
            room = readRoom(view.layout),
            of = (change = {}) => Object.fromEntries(readings(2).readings.map(one => [one.key, {...one, ...change[one.key]}])),
            markOf = (id, change, pick = () => true) => {
                const given = Object.fromEntries(Object.entries(of(change)).filter(([key]) => pick(key))),
                    {mark} = placesIn({room, view, readings: given}).find(place => place.id === id)
                return mark && [mark.count, mark.stale, mark.failed]
            },
            unchosen = Object.fromEntries(["billsReview", "billsHeld"].map(key => [key, {key, state: "missing", note: "Choose an organization", path: "Accounting/Home"}])), // prettier-ignore
            named = zone => onThisSide(placesIn({room, view}), zone).filter(({id}) => /close/.test(id)).map(({id}) => id) // prettier-ignore
        // stations close together in a small window, with the person before one of them
        const item = (id, x, more) => ({
                id,
                kind: "station",
                x,
                y: 120,
                body: {x, y: 140},
                width: 90,
                height: 44,
                far: x,
                ...more
            }),
            person = {x: 180, y: 90, width: 20, height: 60},
            spots = arrangeInside(
                [item("one", 60), item("two", 90, {waits: 4}), item("three", 190), item("last", 300)],
                {width: 375, height: 400},
                {person, finger: true}
            )
        return {
            marks: [
                markOf("payables"),
                markOf("payables", {billsReview: {value: 0, state: "zero"}}),
                markOf("payables", {}, key => key === "apDue"),
                // a count beside a page that is no list of just that
                markOf("payables", {billsReview: {open: "Open Bills"}}),
                markOf("banking"),
                markOf("banking", {}, key => key === "bankBalance")
            ],
            unchosen: cardOf("payables", {room, view, readings: unchosen}, path => "/" + path).unchosen,
            said: saidIn({room, view, readings: unchosen}, {station: "payables"}, []),
            // what has to be set up is said beside what is read; a row that the sentence says already is not there, and one page two readings lead
            // to is named once, after the last
            whole: (({unchosen: {text, href}, readings: list}) => [
                text,
                href,
                list.map(({open, rows}) => [open && open.title, rows.map(({title}) => title)])
            ])(
                // prettier-ignore
                cardOf("payables", {room, view, readings: {
                    ...of({billsReview: {open: "Open Bills", path: "Bills", parameters: {}, rows: [{title: "It", isSaid: true}, {title: "Other"}]}, billsHeld: {open: "Open Bills", path: "Bills", parameters: {}, rows: []}}),
                    apDue: {key: "apDue", state: "missing", note: "No currency is set", path: "", isToSet: true}
                }}, String) // prettier-ignore
            ),
            known: cardOf("payables", {room, view, readings: {...unchosen, ...of()}}, String).unchosen,
            things: [
                nameOfThing({kind: "decoration", id: "billsHeld"}, {room, view, readings: of()}),
                nameOfThing({kind: "book", id: "Approvals", station: "payables"}, {room, view})
            ],
            // what has a page of the village for the public site's leads there where the browser can have it in a frame, and else out
            framed: [false, true].map(isFramed => {
                const url = "https://pay.example.com/bills",
                    page = {path: "village/Counter", parameters: {house: "counting"}},
                    front = {...view, counters: [{id: "a", station: "cashier", label: "A", url, page}, {id: "b", station: "cashier", label: "B", url}]}, // prettier-ignore
                    ownRoom = {...front, stations: front.stations.map(one => (one.id === "cashier" ? {...one, readings: ["due"]} : one))}, // prettier-ignore
                    card = cardOf("cashier", {room, view: ownRoom, isFramed, readings: {due: {key: "due", text: "2", state: "ok", url, page}}}, String) // prettier-ignore
                return [...card.readings, ...card.links].map(({href, isOut}) => `${href} ${isOut}`)
            }),
            close: [named("back"), named("close")],
            spots: Object.fromEntries(Object.entries(spots).map(([id, {form, x, stem}]) => [id, form === "full" ? x + stem[0] : form])) // prettier-ignore
        }
    }, AT)

feature(
    "the card of a station says what waits there and leads to it, by keys as by pointer, and what is opened from it leads back to it",
    {
        when() {
            const card = page.evaluate(async () => {
                // the prompt offers it, Enter opens it, and the focus is in it. What the live region says is said a little after they stand
                village.goTo("payables")
                await calm()
                await until(() => /Payables/.test(plain(".m-three-act")))
                const prompt = plain(".m-three-act")
                root.$refs.page.announce()
                await Vue.nextTick()
                press("Enter", document.body)
                await until(() => document.activeElement === one(".m-three-station"))
                const seen = {
                    prompt,
                    title: plain(".m-three-station header"),
                    readings: all(".m-three-reading").map(one => [one.innerText.trim(), (one.getAttribute("href") || "").replace("/qapps/Accounting/", "")]), // prettier-ignore
                    rows: all(".m-three-rows a").map(link => link.getAttribute("href")),
                    books: all(".m-three-books a").map(({innerText}) => innerText.trim()),
                    said: told()
                }
                return seen
            })
            if (params.shots) page.screenshot("card")
            // on a tablet the line of what was done lies over nothing that is read or pressed
            const covered = page.evaluate(async () => {
                const {style} = one("#apps-root")
                style.width = "768px"
                window.dispatchEvent(new Event("resize"))
                village.acts.tell({text: "Case 100004 is yours: Order of filters short by one box", undo: {act: "x"}})
                await until(() => root.$refs.page.saidHeight)
                await Vue.nextTick()
                const wide = one(".m-three-hud").clientWidth
                const {left, right, top, bottom} = one(".m-town-notice").getBoundingClientRect(),
                    under = [".m-three-line", ".m-three-station", ".m-three-small", ".m-three-act"].filter(selector => {
                        const box = one(selector)?.getBoundingClientRect()
                        return box && box.left < right && left < box.right && box.top < bottom && top < box.bottom
                    })
                village.acts.close()
                style.width = ""
                window.dispatchEvent(new Event("resize"))
                return [wide, under]
            })
            const kept = page.evaluate(async () => {
                const seen = {}
                // Esc closes it, and the focus is at the station
                moqui.back.pop({popups: false})
                await until(() => !one(".m-three-station"))
                await Vue.nextTick()
                seen.esc = document.activeElement === labelOf("payables")
                // its list opens over the room, which rests; closing it leads back to the card, at the link
                labelOf("payables").click()
                await until(() => one(".m-three-station"))
                asked.length = 0
                const before = root.$refs.page
                all(".m-three-reading")[1].click()
                await until(() => !one(".m-three-hud"))
                seen.over = [went.at(-1), world.held, village.inside.data.asleep, state.station, asked.length]
                // the way back is beside the page, and beside an Assist canvas in its place
                await until(() => one(".m-three-return"))
                const frame = one(".m-layout-page"),
                    canvas = document.createElement("div"),
                    away = () => one(".m-three-return").getBoundingClientRect().left - (frame.offsetWidth ? frame : canvas).getBoundingClientRect().left // prettier-ignore
                seen.way = [away()]
                canvas.className = "m-assist-canvas"
                frame.after(canvas)
                frame.style.display = "none"
                one("#m-canvas").style.paddingLeft = "56px"
                await until(() => away() === seen.way[0])
                seen.way.push(away(), canvas.getBoundingClientRect().left)
                canvas.remove()
                frame.style.display = one("#m-canvas").style.paddingLeft = ""
                // the shell names a page while the town's is still there: the name stays over the room, and in the room it is the room's
                const named = (page, title) => {
                    document.title = title
                    page.entitle()
                    return document.title
                }
                seen.titles = [named(before, "Bills")]
                answers["state counting"] = readings(0)
                three.closeScreen()
                await until(() => /No bill/.test(plain(".m-three-station")))
                await until(() => document.activeElement.matches(".m-three-reading"))
                seen.titles.push(named(root.$refs.page, "Town (counting)"))
                seen.back = [went.at(-1), document.activeElement.innerText.trim(), world.held, asked.sort().join()]
                // asked again after the seconds the server gives, and soon after a count of the shell's has changed
                const {data} = village.inside
                await until(() => data.due !== Infinity)
                seen.due = Math.round((data.due - Date.now()) / 10000)
                root.shellCounts = {a: 2}
                await Vue.nextTick()
                seen.pushed = !!data.countsTimer
                // on foot, the card is left behind
                village.steer([1, 0])
                village.steer(null)
                await Vue.nextTick()
                seen.walked = !one(".m-three-station")
                await calm()
                // a mark is picked itself with a mouse, and by a finger it is the station's
                world.onSelect({kind: "decoration", id: "billsReview", station: "payables"}, {isFine: false})
                seen.finger = state.looking
                village.look(null)
                world.onSelect({kind: "decoration", id: "billsReview", station: "payables"}, {isFine: true})
                seen.mouse = [state.looking, went.at(-1)]
                three.closeScreen()
                await until(() => document.activeElement === labelOf("payables"))
                seen.returned = one(".m-three-station") === null
                // a page that is not the list of just what is said is named beside it
                village.look("banking")
                await until(() => one(".m-three-open"))
                seen.open = [plain(".m-three-station .is-ok .m-three-reading"), plain(".m-three-open")]
                village.look(null)
                return seen
            })
            // one of the cast is asked in Assist, which is told where; where it does not open the card says so, with the page to read instead
            const ask = page.evaluate(async () => {
                const opened = [],
                    {assist} = moqui,
                    seen = {}
                assist.openAt = (agentId, {state}) => opened.push([agentId, state])
                village.look("counterfoil")
                await until(() => one(".m-three-ask-one"))
                const button = one(".m-three-told .m-three-ask-one button")
                seen.first = [button.innerText.trim(), all(".m-three-told a").length]
                button.click()
                await Vue.nextTick()
                seen.opened = [opened, plain(".m-three-ask-one [role=status]")]
                assist.openAt = () => false
                button.click()
                await Vue.nextTick()
                seen.away = [plain(".m-three-ask-one [role=status]"), one(".m-three-ask-one a").getAttribute("href")]
                delete assist.openAt
                village.look(null)
                return seen
            })
            // a visitor asks on the card itself, where the server offers it: the notice first, the host they were shown with the question, the answer as text
            const help = page.evaluate(async () => {
                const who = village.inside.view.characters.find(({id}) => id === "counterfoil"),
                    {ask} = who,
                    seen = {},
                    said = () => plain(".m-three-help-said"),
                    post = async (question, answer) => {
                        const field = one(".m-three-ask-help textarea")
                        field.value = question
                        field.dispatchEvent(new Event("input"))
                        await Vue.nextTick()
                        answers.askHelp = answer
                        field.focus()
                        field.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true}))
                        await Vue.nextTick()
                        const waits = said()
                        await until(() => said() !== waits)
                        return [said(), field.value, document.activeElement === field]
                    }
                sent.length = 0
                Object.assign(who, {ask: null, help: {days: 14, host: ""}})
                village.look("counterfoil")
                await until(() => one(".m-three-ask-help"))
                seen.offered = [plain("#ThreeHelpNotice"), plain(".m-three-ask-help label"), plain("#ThreeHelpCount"), !!one(".m-three-ask-one")]
                seen.told = [
                    await post("Is it broken?", {state: "notice", text: "It has changed.", host: "models.example", links: []}),
                    plain("#ThreeHelpNotice").split("read them. ").pop(),
                    await post("Is it broken?", {state: "answered", text: "", answer: "Send <b>a photo</b>.", articles: [{title: "Damaged <i>goods</i>", url: "https://shop.example/a"}], links: [{title: "Help and my cases", url: "https://shop.example/help"}]}), // prettier-ignore
                    all(".m-three-help-said a").map(({href, target, rel}) => [href, target, rel].join(" ")),
                    all(".m-three-help-said :is(b, i:not(.q-icon))").length
                ]
                // an answer that names no article has no title over a link that is none
                seen.noArticle = (await post("Who can help?", {state: "answered", text: "", answer: "Support.", articles: [], links: [{title: "Help and my cases", url: "https://shop.example/help"}]}))[0] // prettier-ignore
                seen.often = await post("And now?", 429)
                seen.sent = sent.map(([url, {question, shownHost}]) => [url, question, shownHost])
                village.look(null)
                await Vue.nextTick()
                delete who.help
                village.look("counterfoil")
                await until(() => one(".m-three-told"))
                seen.none = [one(".m-three-ask-help"), /machine/.test(plain(".m-three-told"))]
                Object.assign(who, {ask})
                village.look(null)
                return seen
            })
            const bay = page.evaluate(async () => {
                const {data} = village.inside,
                    told = () => plain(".m-three-inside").replace(/ (Also here|Books) .*/, ""),
                    seen = {}
                // the bay is read as one goes in, and then no more; the card says that it is asked for, and that it failed
                asked.length = 0
                answers["state counting close"] = new Promise(done => (window.answer = done))
                village.choose({kind: "portal", id: "close"})
                await until(() => state.zone === "close")
                village.look("close")
                await until(() => one(".m-three-station"))
                seen.asked = told()
                answer(500)
                await until(() => one(".m-three-stale"))
                seen.failed = [
                    told(),
                    plain(".m-three-stale > span:not(.q-icon)"),
                    data.readings.some(({key}) => key === "closeChecks")
                ]
                answers["state counting close"] = checks()
                one(".m-three-inside button").click()
                await until(() => one(".m-three-inside .m-three-reading"))
                await data.read()
                seen.read = [told(), asked.sort().join(), !!labelOf("close"), !!one(".m-three-stale")]
                // back from a page it is read once more, and where that fails the old answer has its time
                root.setUrl("/qapps/Accounting/PeriodClose")
                asked.length = 0
                answers["state counting close"] = 500
                three.closeScreen()
                await until(() => data.parts.close.failed && one(".m-three-stale"))
                village.look("close")
                await until(() => one(".m-three-rows"))
                seen.old = [told().replace(/\d+:\d+.[AP]M|\d+:\d+/, "TIME"), asked.sort().join()]
                // of another organization nothing is said that was read of the last one
                answers["state counting"] = readings(0, "OTHER")
                await data.read()
                await until(() => /could not/.test(told()))
                seen.other = [told(), !!village.inside.readings.closeChecks]
                // a reading that is gone: the right is, and the room is asked for again, now without the bay
                Object.assign(answers, {"room counting": inside(true, "closed"), "state counting": {...readings(0), readings: readings(0).readings.slice(1)}}) // prettier-ignore
                await data.read()
                await until(() => village.inside.data !== data && state.zone === "back" && labelOf("door-close"))
                seen.closed = [
                    labelOf("door-close").getAttribute("aria-label").split(",")[1].trim(),
                    Object.keys(village.inside.data.parts).length
                ]
                // what could not be read stays, as old and with its time
                answers["state counting"] = 500
                await village.inside.data.read()
                village.look("payables")
                await until(() => one(".m-three-reading small"))
                seen.kept = [all(".m-three-reading").map(({innerText}) => innerText.replace(/\s+/g, " ").replace(/\d+:\d+.*/, "TIME")), !!plain(".m-three-stale")] // prettier-ignore
                village.look(null)
                return seen
            })
            return {card, covered, kept, ask, help, bay, ...words()}
        },
        then({card, covered, kept, ask, help, bay, marks, unchosen, said, whole, known, things, framed, close, spots}) {
            // a name has the first count that waits, never a sum or an amount
            assert.deepEqual(marks, [[6, false, false], [2, false, false], [0, false, true], [2, false, false], [31, true, false], null]) // prettier-ignore
            assert.deepEqual(unchosen, {text: "Choose an organization", href: "/Accounting/Home"})
            said == "Payables desk. Choose an organization."
            known == null
            assert.deepEqual(whole, [
                "No currency is set",
                "",
                [
                    [null, ["Other"]],
                    ["Open Bills", []]
                ]
            ])
            assert.deepEqual(covered, [768, []])
            assert.deepEqual(things, ["2 bills are on hold.", "Approvals"])
            assert.deepEqual(framed, [
                Array(3).fill("https://pay.example.com/bills true"),
                ["village/Counter false", "village/Counter false", "https://pay.example.com/bills true"]
            ])
            assert.deepEqual(close, [["door-close"], ["close", "door-close-back"]])
            // a name is over its own station, and over no other's dot nor the person
            assert.deepEqual(spots, {one: 60, two: "dot", three: "dot", last: 300})
            assert.deepEqual(card, {
                prompt: "Enter Look at Payables desk",
                title: "Payables desk Ziret & Co.",
                readings: [
                    ["6 bills wait for approval.", "Lists/billsReview?organizationPartyId=ORG"],
                    ["2 bills are on hold.", "Lists/billsHeld?organizationPartyId=ORG"],
                    ["What is due could not be read.", ""]
                ],
                rows: ["/qapps/Accounting/Payables/Bill?invoiceId=1001"],
                books: ["Payables", "Approvals", "New bill"],
                said: "Payables desk. 6 bills wait for approval. 2 bills are on hold. What is due could not be read."
            })
            assert.deepEqual(kept, {
                esc: true,
                over: ["Accounting/Lists/billsHeld?organizationPartyId=ORG", true, true, "payables", 0],
                way: [-42, -42, 104],
                titles: ["Bills", "Counting house · Accounting"],
                back: [
                    "village/Town?room=counting",
                    "No bill is on hold.",
                    false,
                    "hud anew,room counting,state counting anew,town"
                ],
                due: 6,
                pushed: true,
                walked: true,
                finger: "payables",
                mouse: [null, "Accounting/Lists/billsReview?organizationPartyId=ORG"],
                returned: true,
                open: ["88,310.00 USD in the bank.", "Open Banking"]
            })
            const [notice, label, count, hasAssist] = help.offered,
                NOTICE = "A machine answers, from the published help articles. It can be wrong. Questions and answers are kept for 14 days, and staff can read them." // prettier-ignore
            assert.deepEqual([notice, label, count, hasAssist], [NOTICE, "Your question", "0 of 300 characters", false])
            assert.deepEqual(help.told, [
                ["It has changed.", "Is it broken?", true],
                "Your question may be sent to models.example for the answer.",
                [
                    "Send <b>a photo</b>. From these articles: Damaged <i>goods</i> This is no promise or decision. Only Support can give one. Help and my cases", // prettier-ignore
                    "",
                    true
                ],
                ["https://shop.example/a _blank noopener", "https://shop.example/help _blank noopener"],
                0
            ])
            help.noArticle == "Support. This is no promise or decision. Only Support can give one. Help and my cases"
            assert.deepEqual(help.often, ["You have asked a lot of questions just now. Try again later.", "And now?", true])
            const TO = "/apps/village/Town/askHelp"
            assert.deepEqual(help.sent, [[TO, "Is it broken?", ""], [TO, "Is it broken?", "models.example"], [TO, "Who can help?", "models.example"], [TO, "And now?", "models.example"]]) // prettier-ignore
            assert.deepEqual(help.none, [null, false])
            assert.deepEqual(ask, {
                first: ["Ask Counterfoil", 1],
                // of the facility nothing is known here, and nothing is told
                opened: [[["three-counterfoil", {house: "counting", station: "cashier", organizationPartyId: "ORG"}]], ""],
                away: ["Assist is not available here now.", "/qapps/Accounting/Receivables/Invoices"]
            })
            const FAILED = "What waits could not be read."
            assert.deepEqual(bay, {
                asked: "Reading what waits…",
                failed: [FAILED + " Try again", FAILED, false],
                // a check that is clear is not named
                read: ["6 of 10 checks passed. Bank lines: blocks the close", "state counting,state counting,state counting close,state counting close", true, false], // prettier-ignore
                old: ["6 of 10 checks passed. As of TIME Bank lines: blocks the close", "hud anew,room counting,state counting anew,state counting close anew,town"], // prettier-ignore
                other: [FAILED + " Try again", false],
                closed: ["not open to you", 0],
                kept: [["No bill is on hold. As of TIME", "What is due could not be read."], true]
            })
        }
    }
)

// a person's own day, records and walk in the town of three houses
const own = () => ({
    hud: {
        scope: {
            organization: {text: "Ziret & Co.", isChosen: true, path: null},
            facility: {text: "North barn", isChosen: true, path: "Warehouse/Home"}
        },
        tracker: {
            lines: [
                {key: "a", title: "Count aisle 3", note: "Overdue since Fri", late: true, icon: "", path: "Warehouse/Counts", parameters: {countId: "1"}, house: "barn"}, // prettier-ignore
                {key: "b", title: "Bill 1001", note: "", late: false, icon: "", path: "Accounting/Payables/Bill", parameters: {}, house: "counting"} // prettier-ignore
            ],
            counts: {overdue: 1, today: 2, others: 3, more: 4},
            asOf: "2026-12-26T10:15:00Z"
        },
        satchel: [{entity: "Case", id: "7", title: "A case", kind: "Request", icon: "", path: "Sales/Case", parameters: {id: "7"}, house: "bargain"}], // prettier-ignore
        refreshSeconds: 300
    },
    street: {
        handoffs: [],
        jobs: {lists: [], slips: [{id: "8", title: "Broken lamp", path: "Sales/Case", parameters: {id: "8"}, record: {entity: "Case", id: "8"}, act: {act: "sales.act.take", parameters: {id: "8"}}}], more: 0}, // prettier-ignore
        day: {holiday: null, events: []},
        terrace: {organization: null, month: null, checks: null},
        signs: []
    },
    walks: {
        walks: [
            {
                id: "round",
                title: "Round",
                about: "Three doors",
                path: null,
                count: 2,
                stops: [
                    {at: "barn", index: 0, number: 1, title: "Receiving barn", appTitle: "Warehouse", door: "open", path: "Warehouse", room: null, station: null, say: "Goods come in here.", try: {title: "Counts", path: "Warehouse/Counts", parameters: {}}}, // prettier-ignore
                    {at: "counting", index: 1, number: 2, title: "Counting house", appTitle: "Accounting", door: "open", path: "Accounting", room: "whole", station: "payables", say: "Bills are paid here.", try: null}, // prettier-ignore
                    {at: "bargain", index: 2, number: null, title: "Bargain hall", appTitle: "Sales", door: "shuttered", path: null, room: null, station: null, say: "Offers are made here.", try: null} // prettier-ignore
                ]
            }
        ]
    }
})

feature(
    "a person's day leads them to a door, a slip is taken and given back, and a guided walk goes from stop to stop and is left and taken up again",
    {
        when() {
            // as text, since what is given to a page is cut below a depth
            const seen = page.evaluate(async own => {
                const {street, ...others} = JSON.parse(own),
                    seen = {},
                    hrefs = selector => all(selector).map(link => link.getAttribute("href").replace("/qapps/", ""))
                root.setUrl("/qapps/village/Map")
                Object.assign(answers, {...others, street, "room counting": inside(), "state counting": readings(2)})
                root.setUrl("/qapps/village/Town")
                await until(() => !village.inside && plain(".m-three-satchel"))
                here()
                village.standing.hurry()
                await until(() => (village.standing.street || {}).jobs)
                seen.side = [plain(".m-three-side"), hrefs(".m-three-side a")]
                // one that did not come leaves what was read before, with its time
                answers.hud = 500
                await village.tracker.read()
                await Vue.nextTick()
                seen.side.push(plain(".m-three-unread").replace(/\d+:\d+.[AP]M/, "TIME"))
                // nor is a satchel that could not be read an empty one
                answers.hud = {...others.hud, satchel: null, isSatchelUnread: true}
                await village.tracker.read()
                await Vue.nextTick()
                seen.side.push(plain(".m-three-satchel"))
                answers.hud = others.hud
                await village.tracker.read()
                // the way: said, drawn on the ground up to the door, and gone as they stand there
                village.goTo("counting", {instant: true})
                await calm()
                // who chooses where they work stands where they stood after it, at the line they came from
                const scopeLine = () => one("[data-scope=facility]"),
                    stood = walker.goal.join()
                scopeLine().click()
                await until(() => !one(".m-three-hud"))
                seen.scoped = [went.at(-1), walker.goal.join() === stood]
                three.closeScreen()
                await until(() => scopeLine() && document.activeElement === scopeLine())
                seen.scoped.push(scopeLine().title, state.house)
                one(".m-three-lead").click()
                await until(() => one(".m-three-way"))
                const {way} = village,
                    {step} = village.town.houseOf("barn"),
                    [end] = way.line.slice(-1),
                    drawn = () => !!world.scene.getObjectByName("guide"),
                    shown = () => world.scene.getObjectByName("guide").geometry.drawRange.start
                seen.way = [plain(".m-three-way"), Math.hypot(end[0] - step[0], end[1] - step[1]) < 0.5, drawn(), shown() === 0]
                // the dots they have passed are gone, and beside the way there is another
                const {dots} = way.guide,
                    [half] = dots.slice(Math.floor(dots.length / 2))
                walker.stand(half, 0)
                way.moved()
                seen.way.push(shown() > 0)
                walker.stand(step, 0)
                way.moved()
                await Vue.nextTick()
                seen.there = [plain(".m-three-way"), drawn()]
                // a line opens its item and is tracked, and a record of the satchel is a key away
                all(".m-three-item")[1].click()
                seen.opened = [went.at(-1), way.tracked.key]
                three.closeScreen()
                await until(() => one(".m-three-side"))
                press("1", document.body)
                seen.opened.push(went.at(-1))
                three.closeScreen()
                await until(() => one(".m-three-side"))
                way.track(null)

                // the slip: taken by its button, told, read anew, and given back by a key
                answers["act bargain"] = {
                    done: true,
                    text: "It is yours",
                    undo: {act: "sales.act.back", parameters: {id: "8"}},
                    stale: ["bargain"]
                }
                village.look("job-board")
                await until(() => one(".m-three-told .m-town-do"))
                sent.length = asked.length = 0
                one(".m-three-told .m-town-do").focus()
                one(".m-three-told .m-town-do").click()
                await until(() => one(".m-town-notice"))
                // at once, before what is told is on the page
                seen.anew = ["baskets", "street", "hud anew"].every(name => asked.includes(name))
                seen.taken = [plain(".m-town-notice"), ...sent.splice(0)]
                // by the keyboard: it is said, and they go on at the way back
                await until(() => document.activeElement.innerText === "Undo")
                seen.on = [told()]
                answers["act bargain"] = {errors: "Someone else has it"}
                press("z", document.body)
                await until(() => /Someone/.test(plain(".m-town-notice")))
                seen.refused = [plain(".m-town-notice"), one(".m-town-notice").getAttribute("role"), sent.splice(0)[0][1].act]
                // the way back is gone, and they are in the card
                await until(() => document.activeElement === one(".m-three-told"))
                // one that asks first, pressed twice and answered by no: asked once, and nothing is sent
                const {dialog} = root.$q,
                    answer = {onOk: () => answer, onCancel: say => (setTimeout(say), answer)},
                    clockIn = () => village.acts.run({act: "x", parameters: {}, title: "Clock in", confirm: "Now?"}, "barn")
                seen.questions = []
                root.$q.dialog = ({title, message}) => (seen.questions.push([title, message]), answer)
                seen.asked = [...(await Promise.all([clockIn(), clockIn()])), sent.length, village.acts.busy]
                root.$q.dialog = dialog
                village.look(null)

                // the walk that the address asks for, from its first stop
                kept.length = 0
                root.setUrl("/qapps/village/Town?walk=round")
                await until(() => one(".m-three-walk"))
                await until(() => /stop 1 of 2/.test(told()))
                // on a tablet the stick is over the stop, and the day over the stick
                const {style} = one("#apps-root"),
                    fit = async width => {
                        style.width = width
                        root.$refs.page.isTouch = !!width
                        window.dispatchEvent(new Event("resize"))
                        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
                    },
                    boxes = () =>
                        [".m-three-stick", ".m-three-walk", ".m-three-side"].map(name => one(name).getBoundingClientRect())
                await fit("768px")
                const [stick, stop, day] = boxes()
                seen.tablet = [stick.height, stick.bottom <= stop.top, day.bottom <= stick.top]
                await fit("")
                seen.walk = [location.search, plain(".m-three-walk"), told(), (village.stage.laid || []).map(({id, legs}) => id + legs.length).join()] // prettier-ignore
                /** What is said once they stand there, while the stop's sentence is still heard or, isLate, when it has been. */
                const saidNow = async isLate => {
                    if (isLate) root.$refs.page.heldUntil = 0
                    root.$refs.page.announce()
                    await Vue.nextTick()
                    return told()
                }
                await calm()
                // who gets there late is not told the place of the stop once more
                seen.held = [await saidNow(true)]
                press("n", document.body)
                await until(() => /stop 2 of 2/.test(told()))
                await calm()
                // there at once, and what is told of it is not talked over
                seen.walk.push(await saidNow())
                all(".m-three-walk .m-town-do")
                    .find(({innerText}) => /Go in/.test(innerText))
                    .click()
                await until(() => village.inside)
                await calm()
                await until(() => state.station === "payables")
                seen.walk.push([state.space, state.station, one(".m-three-walk h2").innerText.split(" · ").pop()])
                // nor in the room, where the station then says what waits at it
                seen.held.push(await saidNow(), await saidNow(true))
                const {page} = root.$refs,
                    before = page.state
                page.state = {...before, station: null}
                seen.held.push(await saidNow(true))
                // a station with nothing to read is named with its stop where they are there already, and else as they come to it
                const {title} = page.room.view.stations.find(({id}) => id === "cashier")
                Object.assign(page, {
                    state: {...before, station: "cashier"},
                    tour: {...page.tour, station: title, stationId: "cashier"}
                })
                page.sayStop()
                seen.held.push(await saidNow(true))
                Object.assign(page, {told: "", stationSaid: ""})
                seen.held.push(await saidNow(true))
                page.state = before
                // out of the room and on, to a house that is not theirs
                press("n", document.body)
                await until(() => !village.inside)
                await calm()
                await until(() => state.house === "bargain")
                seen.shut = [plain(".m-three-walk"), told()]
                press("b", document.body)
                await until(() => /stop 2 of 2/.test(plain(".m-three-walk")))
                one(".m-three-walk header button").click()
                await until(() => !one(".m-three-walk"))
                seen.left = [kept.join(), village.tour.left, !!village.stage.laid]
                // back to the first stop by its button, which keeps the focus and does no more; and on to the end
                const back = () => all(".m-three-walk .m-town-do").find(({innerText}) => innerText === "Back")
                village.tour.start("round", 1)
                await until(() => back())
                back().focus()
                for (const time of [1, 2]) {
                    back().click()
                    await until(() => /stop 1 of 2/.test(plain(".m-three-walk")))
                }
                seen.end = [document.activeElement === back(), back().getAttribute("aria-disabled")]
                for (const time of [1, 2, 3]) {
                    press("n", document.body)
                    await Vue.nextTick()
                }
                await until(() => !one(".m-three-walk"))
                seen.end.push(told(), village.tour.left)
                // what is said of a door that is shut to them, before it and at a station that is there for them or is not
                const {Tour} = await import(files + "js/walks.mjs"),
                    {get} = Object.getOwnPropertyDescriptor(Tour.prototype, "told"),
                    shutAt = (stop, stations) =>
                        get.call({walk: {stops: [stop]}, stop, waits: [], village: {inside: stations && {house: "counting", view: {stations}}}}).shut // prettier-ignore
                const cashier = {at: "counting", door: "shuttered", room: "front", station: "cashier"}
                seen.shuts = [
                    shutAt({...cashier, room: null}),
                    shutAt(cashier),
                    shutAt(cashier, [{id: "cashier", title: "Cashier"}]),
                    shutAt({...cashier, door: "open"}, []),
                    shutAt({...cashier, door: "open"})
                ]

                // the sounds: each is heard, none is before they are asked for
                const {Sounds, play} = await import(files + "js/sounds.mjs"),
                    {CUES} = await import(files + "js/pure/cues.mjs"),
                    made = []
                const {AudioContext: Real} = window
                window.AudioContext = class {
                    constructor() {
                        made.push(this)
                        throw new Error("heard")
                    }
                }
                new Sounds(() => false).play("door")
                seen.silent = made.length
                window.AudioContext = Real
                seen.cues = []
                for (const [name, cue] of Object.entries(CUES)) {
                    const context = new OfflineAudioContext(1, 26400, 22050)
                    play(context, cue)
                    const data = (await context.startRendering()).getChannelData(0),
                        peak = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0)
                    if (peak < 0.02 || peak > 1 || Math.abs(data.at(-1)) > 0.001) seen.cues.push(`${name} ${peak}`)
                }
                return seen
            }, JSON.stringify(own()))
            // on a phone held across the card of a thing has the place of the folded day, and none is over the other
            page.setViewport(812, 375)
            const across = page.evaluate(async () => {
                const day = () => one(".m-three-side").getClientRects().length
                await until(() => root.$refs.page.isSmall)
                const seen = [day()],
                    brief = () => [
                        plain(".m-three-brief .m-three-first"),
                        plain(".m-three-side").split("Count aisle 3").length - 1
                    ]
                seen.push(brief())
                one(".m-three-open-side").click()
                await Vue.nextTick()
                seen.push(brief())
                one(".m-three-open-side").click()
                village.look("job-board")
                await until(() => one(".m-three-told"))
                seen.push(day())
                village.look(null)
                return seen
            })
            // back in the room, for what comes after this. Upright, its line has the house and the part of it
            page.setViewport(375, 700)
            const upright = page.evaluate(async () => {
                Object.assign(answers, {hud: undefined, walks: undefined, street: {handoffs: []}})
                root.setUrl("/qapps/village/Town?room=counting")
                await until(() => village.inside && one("[data-place=payables]"))
                await calm()
                // the line of what somebody does is under what is of the person's own, and leaves the prompt alone, at a counter with two rows of it
                const line = plain(".m-three-line")
                village.goTo("cashier", {instant: true})
                await until(() => one(".m-three-act"))
                const note = document.createElement("div"),
                    boxOf = what => what.getBoundingClientRect()
                note.className = "m-three-note"
                note.innerText = "Ann Baker waves to you"
                one(".m-three-hud").append(note)
                const isClear =
                    boxOf(note).top > boxOf(one(".m-three-side")).bottom && boxOf(note).bottom < boxOf(one(".m-three-act")).top
                note.remove()
                return [line, isClear]
            })
            page.setViewport(1280, 800)
            page.evaluate(() => until(() => !root.$refs.page.isSmall))
            return {...seen, across, upright}
        },
        then(seen) {
            const {
                side,
                way,
                there,
                opened,
                anew,
                taken,
                on,
                refused,
                questions,
                asked,
                walk,
                held,
                shut,
                left,
                end,
                shuts,
                silent,
                cues,
                scoped,
                tablet,
                across,
                upright
            } = seen
            assert.deepEqual(side, [
                "Ziret & Co. North barn Your day Tasks: 1 overdue, 2 due today · Others: 3 More Count aisle 3 Overdue since Fri Bill 1001 Satchel 1 A case Request",
                ["Warehouse/Home", "Warehouse/Counts?countId=1", "Accounting/Payables/Bill", "Sales/Case?id=7"],
                "What is due is as of TIME. Try again",
                "Satchel What is in it could not be read."
            ])
            assert.deepEqual(way, ["Count aisle 3 Receiving barn · 25 metres, to the right Go there", true, true, true, true])
            assert.deepEqual(there, ["Count aisle 3 Receiving barn · here", false])
            assert.deepEqual(opened, ["Accounting/Payables/Bill", "b", "Sales/Case?id=7"])
            // the parameters are one text, as a form sends no map
            assert.deepEqual(taken, [
                "It is yours Undo",
                ["/apps/village/act", {act: "sales.act.take", house: "bargain", parameters: '{"id":"8"}'}]
            ])
            anew == true
            assert.deepEqual(scoped, ["Warehouse/Home", true, "Choose another", "counting"])
            assert.deepEqual(tablet, [116, true, true])
            // the open column has the first of the day once
            assert.deepEqual(across, [1, ["Count aisle 3 1 of 6", 1], ["Your work and your satchel", 1], 0])
            assert.deepEqual(upright, ["Counting house Front office", true])
            assert.deepEqual(refused, ["Someone else has it", "alert", "sales.act.back"])
            assert.deepEqual(on, ["It is yours"])
            assert.deepEqual(questions, [["Clock in", "Now?"]])
            assert.deepEqual(asked, [false, false, 0, ""])
            const [, , first, , second] = walk
            assert.deepEqual(held, [first, second, "Payables desk. 6 bills wait for approval. 2 bills are on hold. What is due could not be read.", held[2],
                "Round, stop 2 of 2. Counting house, Accounting, Cashier's slope. Bills are paid here.", "Cashier's slope."]) // prettier-ignore
            assert.deepEqual(end, [true, "true", "You finished the walk", null])
            assert.deepEqual(shuts, [
                "Not open to you",
                "Its front is open to you",
                "",
                "The place for this is not open to you",
                ""
            ])
            assert.deepEqual(walk.filter((_, at) => at !== 1), [
            "",
            "Round, stop 1 of 2. Receiving barn, Warehouse. Goods come in here.",
            "walk-round2",
                    "Round, stop 2 of 2. Counting house, Accounting. Bills are paid here.",
            ["counting", "payables", "Payables desk"]
        ]) // prettier-ignore
            assert.match(
                walk[1],
                /^Round, stop 1 of 2 Receiving barn · Warehouse Goods come in here\. .*Back Try it: Counts Next$/
            )
            // out of the room by the door of its house, which is not told in between
            assert.deepEqual(shut, [
                "Round, between its stops Bargain hall · Sales Offers are made here. Not open to you Back Done",
                "Round, between its stops. Bargain hall, Sales. Not open to you. Offers are made here."
            ])
            // it is kept as it is left, and its way is gone from the streets
            assert.deepEqual(left, [
                "THREE_TOUR=round 1,THREE_TOUR=round 2,THREE_TOUR=round 3,THREE_TOUR=round 2",
                {id: "round", index: 1},
                false
            ])
            assert.deepEqual([silent, cues], [0, []])
        }
    }
)

feature(
    "nothing is said of where a person walks until they choose to be seen; then of the street, and of a room as they come into it; and where the server has voices nothing is turned on by a key before what is said of it was there to be read, and the microphone goes off as a page opens",
    {
        when() {
            return page.evaluate(async () => {
                const said = () => wire.frames.splice(0).filter(({room}) => room !== "at").map(({room, place = ""}) => (room + " " + place).trim()), // prettier-ignore
                    before = said(),
                    spoken = () => plain(".m-three-hud > [role=status]")
                village.wasAsked = false
                if (village.inside) root.setUrl("/qapps/village/Town")
                await until(() => !village.inside)
                if (village.tour.walk) village.tour.leave()
                village.acts.close()
                await until(() => one(".m-three-ask"))
                // before the places and the controls of the town, and said, as nothing leads there
                const first = [one(".m-three-hud a, .m-three-hud button").closest(".m-three-ask") !== null, spoken()]
                const question = [plain(".m-three-ask h2"), all(".m-three-ask button").map(button => button.innerText.trim() || button.getAttribute("aria-label")), document.activeElement.closest(".m-three-ask")] // prettier-ignore
                const choose = label =>
                    all(".m-three-ask button")
                        .find(button => button.innerText.trim() === label)
                        .click()
                // refused, it is told, and the question stays
                answers.seen = {errors: ["Not now"]}
                choose("In the streets only")
                await until(() => /Not now/.test(plain(".m-town-notice")))
                const refused = said()
                village.acts.close()
                await until(() => one(".m-three-ask"))
                answers.seen = {shown: "all"}
                answers.town = town("open", {shown: "all", still: true})
                choose("In the streets and in the houses")
                await until(() => !one(".m-three-ask"))
                const street = [said(), sent.at(-1)]
                root.setUrl("/qapps/village/Town?room=counting")
                await until(() => village.inside)
                await calm()
                const room = said()
                wire.tell({room: "joined", place: "three/counting", no: village.presence.number, me: 1, full: ["front", "back"], veiled: [], shown: true, people: [{id: 7, name: "Ann Lee", status: "call"}]}) // prettier-ignore
                wire.tell({room: "snap", place: "three/counting", at: [[7, 200, 200, 0, 0]], veiled: [], more: 0})
                await Vue.nextTick()
                const {isHere, text, choice} = root.$refs.page.folk,
                    others = [isHere, text, choice]
                // the page offers to talk once the server says that there are voices, here made-up ones
                const {voices} = village,
                    pressed = [],
                    listeners = new Set(),
                    state = {state: "off", why: "asked", listen: false, mic: false, micWhy: "", isSilent: false, slots: []}
                voices.voice = {state, volumes() {}, rest() {}, close() {},
                    hush: () => wire.frames.push({room: "hush"}),
                    on: listener => (listeners.add(listener), () => listeners.delete(listener)),
                    speak: async mic => (pressed.push(mic), Object.assign(state, {mic}), {ok: true, why: ""})} // prettier-ignore
                const talk = [!!one(".m-three-talk")]
                wire.tell({room: "joined", place: "three/counting", no: village.presence.number, me: 1, voice: true, full: ["front", "back"], veiled: [], shown: true, people: [{id: 7, name: "Ann Lee", status: "call"}]}) // prettier-ignore
                await until(() => one(".m-three-talk"))
                const {height} = root.$refs.page
                press("v", document.body)
                await until(() => one(".m-three-talking"))
                talk.push([...pressed], voices.isRead)
                press("v", document.body)
                await until(() => one("body > .m-three-mic") && one(".m-three-hud").offsetHeight < height)
                talk.push([...pressed], plain(".m-three-mic > span"))
                await until(() => root.$refs.page.said.includes("Anybody"))
                // what the shell has at the bottom ends over the line, and in a dialog, which keeps the focus, a key turns the microphone off
                const shell = document.createElement("div")
                shell.innerHTML = `<div class="q-page-sticky fixed-right m-tray-sticky"></div><aside class="q-drawer fixed"></aside>
                    <div class="q-dialog fullscreen" aria-modal="true"><div class="q-dialog__inner fixed-full"><input></div></div>`
                document.body.append(shell)
                const under = () => [...shell.querySelectorAll(".m-tray-sticky, .q-drawer, .q-dialog__inner")].filter(part => part.getBoundingClientRect().bottom > one(".m-three-mic").getBoundingClientRect().top).length // prettier-ignore
                await until(() => !under())
                press("v", shell.querySelector("input"))
                const typed = [...pressed]
                press("M", shell.querySelector("input"), {ctrlKey: true, shiftKey: true})
                talk.push([typed, [...pressed]])
                state.mic = true
                shell.remove()
                // a page of the room's own app leaves them in it, and with another app they are at the house of that
                const apps = []
                for (const url of ["Accounting", "village/Settings", "Sales", "village/Town?room=counting"]) {
                    root.setUrl("/qapps/" + url)
                    await until(() => village.state.screenOpen === !url.includes("Town"))
                    const [join] = wire.frames.filter(({room}) => room === "join")
                    if (join) apps.push(join.at.map((part, index) => Math.abs(part - village.town.houseOf("bargain").step[index]) < 0.1).join()) // prettier-ignore
                    apps.push(...said())
                    if (url === "Accounting") talk.push([...pressed], !!one(".m-three-mic"), window.notices)
                }
                await until(() => root.$refs.page && root.$refs.page.village)
                // who walked with somebody has told them so before they are out of the door
                const {presence, others: folk} = village,
                    enter = presence.enter
                presence.enter = function (place) {
                    if (place === "street") out.push(folk.followed)
                    if (out.length) delete this.enter
                    return enter.call(this, place)
                }
                const out = []
                folk.followed = "7"
                root.setUrl("/qapps/village/Town")
                await until(() => !village.inside)
                out.push(...said())
                // in the streets alone: while an app is open, nobody is told at whose house they are
                answers.town = town("open", {shown: "town", still: true})
                answers.seen = {shown: "town"}
                await root.$refs.page.setShown("town")
                said()
                // nor by where they come out again; who walked with somebody walks alone, which is said when they can hear it
                const {walker} = village,
                    stood = walker.goal.join(),
                    stays = []
                folk.followed = "7"
                root.setUrl("/qapps/Sales")
                await until(() => village.inApp)
                stays.push(village.inApp, walker.goal.join() === stood, folk.followed)
                await calm()
                village.presence.tick()
                const app = wire.frames.splice(0).map(({room}) => room)
                root.setUrl("/qapps/village/Town")
                await until(() => !village.inApp && root.$refs.page && root.$refs.page.village && !folk.unsaid)
                stays.push(root.$refs.page.said.trim())
                const closed = said()
                // a call is taken where they stand, and is no app
                root.setUrl("/qapps/Comms/Calls/Call?callId=1")
                await until(() => village.state.screenOpen)
                stays.push(village.inApp, said().length)
                root.setUrl("/qapps/village/Town")
                await until(() => !village.state.screenOpen && root.$refs.page)
                // seen nowhere: at once, whatever the server answers
                answers.town = town("open", {still: true})
                answers.seen = 500
                await until(() => root.$refs.page.village)
                const kept = root.$refs.page.setShown("none")
                const none = said()
                await kept
                village.acts.close()
                root.setUrl("/qapps/village/Town?room=counting")
                await until(() => village.inside && one("[data-place=payables]"))
                await calm()
                return {
                    before,
                    first,
                    question,
                    refused,
                    street,
                    room,
                    others,
                    talk,
                    apps,
                    out,
                    app,
                    stays,
                    closed,
                    none,
                    after: said()
                }
            })
        },
        then(seen) {
            assert.deepEqual(seen, {
                before: [],
                first: [true, "May others in the town see you? You can answer at the start of the town, or later under People."],
                question: [
                    "May others in the town see you?",
                    ["In the streets and in the houses", "In the streets only", "Nowhere", "Ask me later"],
                    null
                ],
                refused: [],
                street: [["join three/street"], ["/apps/village/Town/seen", {shown: "all"}]],
                room: ["leave", "join three/counting"],
                others: [true, "1 other person is here", "all"],
                talk: [false, [], true, [true], "Your microphone is on. Anybody in the Front office of the Counting house can hear you.", [[true], [true, false]], [true, false, false], false, ["Your microphone went off as you opened a page."]], // prettier-ignore
                apps: ["true,true", "hush", "leave", "join three/street", "false,false", "hush", "leave", "join three/counting"],
                out: ["", "hush", "leave", "join three/street"],
                app: ["leave"],
                stays: ["bargain", true, "", "You walk alone again", null, 0],
                closed: ["join three/street"],
                none: ["leave"],
                after: ["hush"]
            })
        }
    }
)

feature("someone without the app has the front alone, and the door to the staff room stays shut", {
    when() {
        return page.evaluate(async () => {
            // the right is gone while a page lies over the room, and another look was chosen there: the room is another when they are back
            root.setUrl("/qapps/Accounting/Payables")
            Object.assign(answers, {
                town: {...town("shuttered"), theme: {id: "office", data: {roles: {limewash: "#FFFFFF"}}, modules: {}}},
                "room counting": inside(false),
                "state counting": {room: "counting", readings: []}
            })
            three.closeScreen()
            await until(() => !one("[data-place=payables]") && village.looks.worn)
            await calm()
            const seen = {
                look: [village.looks.worn.id, village.inside.house],
                zone: state.zone,
                names: all(".m-three-name")
                    .map(({dataset}) => dataset.place)
                    .sort()
                    .join(" "),
                door: one("[data-place=door-staff] .m-three-label").getAttribute("aria-label").split(",").slice(0, 2).join(),
                html: /Payables|Receivables|Ledger|Period|Bill/.test(one(".m-three-hud").outerHTML)
            }
            // the ground behind the glass, a shape there, and the door itself
            seen.stays = [
                [8, 4],
                [2, 2],
                [7.6, 10]
            ].map(at => {
                world.onGround(at)
                return village.inside.zoneAt(village.inside.room, walker.goal).id
            })
            village.choose({kind: "portal", id: "staff"})
            await calm()
            seen.door2 = [state.zone, state.action.kind, plain(".m-three-act")]
            // the others there, as a presence tells of them: who is behind the glass is in no list, on no map and cannot be chosen
            const said = [],
                calls = [],
                [x, z] = walker.at,
                places = Object.fromEntries([["a", x - 2, z], ["b", x + 4, z], ["v", x, z - 3]].map(([id, x, z]) => [id, {x, z, turn: 0, gait: 0}])), // prettier-ignore
                ears = new Set(),
                presence = {
                    at: id => places[id] || null,
                    say: (what, {to, at}) => void said.push([what, to || at].join(" ")),
                    on(ear) { ears.add(ear); return () => ears.delete(ear) } // prettier-ignore
                },
                hear = frame => ears.forEach(ear => ear({place: "three/counting", ...frame}))
            moqui.call = {startCall: ({calleeUserIdList}) => void calls.push(...calleeUserIdList)}
            const alone = [plain(".m-three-folks"), one(".m-three-folks").getAttribute("aria-label"), plain(".m-three-act")]
            village.others.meet(presence)
            hear({type: "joined", me: "ME", shown: true, people: [
                {id: "a", name: "Ann Baker", figure: {}, status: "busy", userId: "ANN"}, {id: "b", name: null, figure: {}, status: "available"}
            ]}) // prettier-ignore
            hear({type: "snap", at: [["a"], ["b"]], veiled: [["v"]], more: 0})
            await until(() => all(".m-three-who").length === 2 && one(".m-three-count"))
            const does = () =>
                all(".m-three-person [data-do]")
                    .map(({dataset}) => dataset.do)
                    .join(" ")
            seen.people = {
                alone,
                button: one(".m-three-folks").getAttribute("aria-label"),
                spots: village.others.spots.length,
                over: all(".m-three-who").map(one => one.innerText.trim())
            }
            press("o", document.body)
            await until(() => all(".m-three-folk li").length)
            seen.people.menu = all(".m-three-folk li").map(one => one.innerText.replace(/\s+/g, " ").trim())
            // whoever is nearer by now does not move up under the pointer
            const over = root.$refs.page,
                near = places.b
            places.b = {...near, x: x + 1}
            over.readFolk()
            await Vue.nextTick()
            seen.people.stays = [over.folk.all.map(({id}) => id).join(), ...all(".m-three-folk li b").map(one => one.innerText)]
            places.b = near
            one(".m-three-folk li button").click()
            await until(() => one(".m-three-person"))
            seen.people.busy = [plain(".m-three-person h2"), does(), document.activeElement === one(".m-three-person")]
            one("[data-do=call]").click()
            one("[data-do=wave]").click()
            village.others.choose("b")
            await until(() => plain(".m-three-person h2") === "Someone")
            seen.people.other = does()
            village.others.take("call", "b")
            village.others.choose("v")
            await until(() => !one(".m-three-person"))
            // the door is shut, so there is a knock; and the next place that is chosen is pointed at
            press("k", document.body)
            // so soon after it the server would not tell anybody
            press("k", document.body)
            await Vue.nextTick()
            seen.people.knocks = told()
            village.others.startPointing()
            world.onGround([6, 12])
            // what others do waits until what was said last is heard, and what is for all to see is not said over what is said of the place
            const heard = () => [plain(".m-three-note"), told()].join(" | "),
                act = (what, from, to) => (hear({type: "say", what, from, to, at: null}), Vue.nextTick())
            await act("bell", null, null)
            seen.people.heard = [heard()]
            over.readUntil = 0
            over.tellNext()
            over.say("Staff only.")
            await act("wave", "a", null)
            seen.people.heard.push(heard())
            seen.people.done = [said, calls]
            // on a phone the focus goes back from a card to what is there to be seen
            over.isSmall = true
            await act("wave", "a", "ME")
            await until(() => one(".m-three-compass"))
            seen.people.small = [plain(".m-three-note")]
            press("o", document.body)
            await until(() => over.folkShown && all(".m-three-folk li button").length)
            all(".m-three-folk li button").at(-1).click()
            await until(() => one(".m-three-person"))
            // the connection is lost for a moment, theirs or the person's own: the card stays, and they are who they were
            const card = () => [plain(".m-three-person h2"), plain(".m-three-person p"), does()].join(" | "),
                bo = {id: "b", name: null, figure: {}, status: "available"}
            hear({type: "people", in: [], out: ["b"]})
            await Vue.nextTick()
            seen.people.missed = [card()]
            hear({type: "people", in: [bo], out: []})
            hear({type: "left", why: "lost"})
            await Vue.nextTick()
            seen.people.missed.push(card())
            hear({type: "joined", me: "ME", shown: true, people: [{...bo, username: "bo.lin"}]})
            hear({type: "snap", at: [["b"]], veiled: [], more: 0})
            await Vue.nextTick()
            seen.people.missed.push(card(), village.others.missed.size)
            // whoever begins to walk with them has the focus where it was
            one("[data-do=follow]").focus()
            one("[data-do=follow]").click()
            await Vue.nextTick()
            seen.people.missed.push(document.activeElement.dataset.do)
            village.others.leave()
            // they are gone while their card is open
            village.others.patience = 0
            hear({type: "people", in: [], out: ["b"]})
            await until(() => !one(".m-three-person") && document.activeElement !== document.body)
            seen.people.small.push(plain(".m-three-note"), document.activeElement.className)
            over.isSmall = false
            // the person's own other tab is none of the other people, and is called what it is as it goes
            hear({type: "people", in: [{id: "b", name: null, figure: {}, tab: "a3f2", own: true}], out: []})
            hear({type: "snap", at: [["b"]], veiled: [], more: 0})
            village.others.choose("b")
            await until(() => one(".m-three-person"))
            seen.people.own = [plain(".m-three-count"), plain(".m-three-person h2")]
            hear({type: "people", in: [], out: ["b"]})
            await until(() => !one(".m-three-person"))
            seen.people.own.push(plain(".m-three-note"))
            village.others.meet(village.presence)
            await until(() => !one(".m-three-count"))
            // the counter is a page of its own
            village.choose({kind: "station", id: "cashier"})
            await until(() => one(".m-three-station a"))
            const link = one(".m-three-station a")
            seen.counter = [link.getAttribute("href"), link.target, link.rel]
            // for a visitor there is the bell and no knock, and what they are told of the glass is there with the card and without
            const seconds = async spot => {
                walker.stand(spot.stand, spot.heading)
                village.inside.where(true)
                await Vue.nextTick()
                return state.action?.second?.kind || ""
            }
            const doings = async () => [await seconds(village.inside.room.portalOf("staff")), await seconds(village.inside.room.stationOf("cashier"))].join() // prettier-ignore
            village.others.people.place = "three/counting"
            seen.visit = [await doings()]
            const {view} = village
            village.view = {...view, visit: true}
            village.inside.view = {...village.inside.view, notice: "Whoever works here can see you from behind the glass."}
            village.tell("view")
            await Vue.nextTick()
            seen.visit.push(await doings(), plain(".m-three-station .m-three-soft"), !!one(".m-three-behind"))
            village.look(null)
            await until(() => one(".m-three-behind"))
            seen.visit.push(plain(".m-three-behind"))
            village.view = view
            village.tell("view")
            village.others.people.place = ""
            document.activeElement.blur()
            press("g", document.body)
            await until(() => !village.inside)
            await until(() => /^Enter Go in/.test(plain(".m-three-act")))
            seen.street = [plain(".m-three-act"), plain("[data-place=counting] .m-three-shut")]
            // the one they walked with is gone at a door: it is offered while they are near it, for a while, and not in another place
            const {others} = village,
                [dx, dz] = village.town.houseOf("counting").step,
                offered = change => {
                    Object.assign(others, {followed: "a", last: {x: dx, z: dz, name: "Ann Baker"}})
                    others.lost()
                    const {title} = others.offer
                    change()
                    return others.offer ? title : ""
                }
            seen.offered = [
                offered(() => others.endOffer()),
                offered(() => others.endOffer(performance.now() + 16000)),
                offered(() => (walker.stand([dx, dz + 14]), others.endOffer())),
                offered(() => others.changedSpace())
            ]
            // in a still world a step beside somebody is a cut, and one order: the walk with them goes on
            const {order} = walker
            walker.go([dx, dz + 6], {instant: true})
            await calm()
            seen.still = walker.order - order
            village.goTo("counting", {instant: true})
            await calm()
            // whoever they walk with may stand at any door: what is behind it is offered where it is open to them too
            seen.offers = ["counting", "bargain"].map(id => {
                const [x, z] = village.town.houseOf(id).step,
                    offer = village.others.houseOffer({x, z})
                return offer && offer.title
            })
            // the village is not theirs any more: the room says so as the street does
            press("g", document.body)
            await until(() => village.inside)
            answers["state counting"] = 403
            await village.inside.data.read()
            await until(() => root.$refs.page.refused)
            seen.refused = [three.village, three.room, world.scene]
            // in the town again, the way out in More leads to the map
            delete answers["state counting"]
            root.setUrl("/qapps/AppList")
            await Vue.nextTick()
            root.setUrl("/qapps/village/Town")
            await until(() => three.village && one("[aria-label=More]"))
            one("[aria-label=More]").click()
            const leave = () => all(".q-menu .q-item").find(({innerText}) => innerText.trim() === "Leave the village")
            await until(leave)
            leave().click()
            await until(() => !three.village)
            seen.left = [root.currentLinkUrl, document.body.classList.contains("m-three-on")]
            return seen
        })
    },
    then(seen) {
        assert.deepEqual(seen, {
            look: ["office", "counting"],
            zone: "front",
            names: "cashier counterfoil door-staff door-street",
            door: "Door: Staff only, not open to you",
            html: false,
            stays: ["front", "front", "front"],
            door2: ["front", "closed", "Not open to you"],
            people: {
                alone: ["People", "People. Nobody sees you here, so you see nobody.", "Not open to you"],
                button: "People. 2 other people are here. Somebody is behind the glass",
                spots: 2,
                over: ["Ann Baker", "Someone"],
                menu: ["Ann Baker Busy, 2 metres, to the left", "Someone 4 metres, to the right"],
                busy: ["Ann Baker", "wave follow call", true],
                stays: ["b,a", "Ann Baker", "Someone"],
                other: "wave follow",
                heard: [
                    "The bell rings at the counter | You point at Cashier's slope",
                    "The bell rings at the counter | Staff only."
                ],
                knocks: "You just knocked",
                missed: [
                    "Someone | Not to be seen just now | ",
                    "Someone | Not to be seen just now | ",
                    "Someone bo.lin | 4 metres, to the right | wave follow",
                    0,
                    "unfollow"
                ],
                own: ["0", "Your tab a3f2", "Your tab a3f2 is not here any more"],
                small: ["Ann Baker waves to you", "Someone is not here any more", "m-three-compass"],
                done: [["wave a", "knock 7.6,11", "point 6,12", "follow b", "unfollow b"], ["ANN"]] // prettier-ignore
            },
            counter: ["/pub/Billing", "_blank", "noopener"],
            visit: [
                "knock,ring",
                ",ring",
                "Whoever works here can see you from behind the glass.",
                false,
                "Whoever works here can see you from behind the glass."
            ],
            street: ["Enter Go in", "Its front is open to you"],
            offered: ["Go in: Counting house", "", "", ""],
            still: 1,
            offers: [null, "Open Sales too?"],
            refused: [null, "", null],
            left: ["/qapps/village/Map", false]
        })
    }
})
