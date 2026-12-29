// The racks preset of m-three-view (docs/Viewers.md) in a page of its own, with Vue and Quasar and no server: what is reckoned of
// a facility's addresses (js/pure/racks.mjs), the 2D picture whose bins are buttons, and the 3D one of many.
// hemp: mr-three:scenario/FindFullAisle
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 420, height: 700}})
        // the engine asks for its library and its kits at the addresses of a server
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; background: #fff; color: #000"><div id="app"></div></body></html>`
        )
        for (const src of [
            "/libs/vue/vue.runtime.global.prod.js",
            "/libs/quasar/quasar.umd.prod.js",
            "/js/MoquiLib.js",
            "/js/MoquiL10n.js"
        ])
            page.addScript(src)
        page.evaluate(
            async ({at}) => {
                const here = address => address.replace(location.origin, "").replace(/^\/threestatic\//, at)
                const ask = window.fetch
                window.fetch = (what, options) => ask(here(typeof what === "string" ? what : what.url), options)
                const style = moqui.loadStylesheet
                moqui.loadStylesheet = href => style(here(href))
                moqui.config = {three: {base: at, world: false}}
                const parts = {}
                moqui.qvt = {registerLate: (name, part) => (parts[name] = part)}
                window.warned = []
                console.warn = (...words) => warned.push(words.join(" "))
                // the calls are counted by three.js and nobody looks at a pixel: nothing is painted, which in software takes long
                for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"])
                    WebGL2RenderingContext.prototype[name] = () => {}
                window.until = async test => {
                    for (let at = 0; at < 800 && !test(); at++) await new Promise(done => setTimeout(done, 5))
                    return !!test()
                }
                let app = null
                // a viewer in place of the one there, with the choice of the last visit
                window.mount = async (view, choice) => {
                    if (app) app.unmount()
                    localStorage.setItem("mThreeRacks", JSON.stringify(choice))
                    app = Vue.createApp({
                        render: () => Vue.h(Vue.resolveComponent("m-three-view"), {ref: "viewer", view, height: "240px"})
                    })
                    app.use(Quasar)
                    for (const name in parts) app.component(name, parts[name])
                    const {viewer} = app.mount("#app").$refs
                    await until(
                        () =>
                            viewer.phase === "failed" ||
                            (viewer.panel && viewer.phase === (choice.mode === "3d" ? "drawn" : "text"))
                    )
                    window.viewer = viewer
                    return viewer
                }
                // the links of a location that were followed, with the key that opens a tab of its own
                window.followed = []
                document.addEventListener("click", ({target, ctrlKey}) => {
                    if (target.matches("m-link")) followed.push(target.getAttribute("href") + (ctrlKey ? " in a tab" : ""))
                })
                window.racks = await import(at + "js/pure/racks.mjs")
                window.panel = await import(at + "js/panels/racks.mjs")
            },
            {at: AT}
        )
        page.addScript(AT + "js/three-view.js")
    }
})

const AT = "/files/component/mr-three/screen/threestatic/"
let page = null
const inPage = (body, args) => page.evaluate(body, args || {})

const HOSTILE = `<img src=x onerror="warned.push('ran')">`
// a location as RackView.js writes it, by its address "aisle/section/level/position", the aisle by its place in the list
const bin = (
    id,
    address,
    [products = 0, onHand = 0, held = 0, picks = 0, counts = 0, capacity = null, used = null] = [],
    description = "",
    closed = 0
) => {
    const [aisle, section = "", level = "", position = ""] = address.split("/")
    return [
        id,
        description,
        0,
        address ? +aisle : -1,
        section,
        level,
        position,
        closed,
        products,
        onHand,
        held,
        picks,
        counts,
        capacity,
        used,
        0,
        held > 0 && held >= onHand ? 1 : 0
    ]
}
const viewOf = (locations, more) => ({
    preset: "racks",
    title: "Racks",
    aisles: [
        ["1", "1", "Area 1 · Aisle 1", "of the first", 0.2],
        ["1", "2", "Area 1 · Aisle 2", "of the second", 0.95]
    ],
    types: ["Pick"],
    units: ["ea"],
    full: 0.9,
    shows: {picks: true, counts: true},
    person: {height: 1.7, label: "A person"},
    locations,
    links: {stock: "/stock?at=~id~", edit: "/list?text=~id~", form: "/form?text=~id~"},
    more: 0,
    ...more
})
const SMALL = viewOf([
    bin("1-1-1", "0/1/1", [1, 5, 0, 0, 0, 400, 5]),
    bin("1-10-1", "0/10/1", [2, 0, 5, 3]),
    bin("1-2-1", "0/2/1"),
    bin("2-1-1a", "1/1/1/a", [1, 95, 0, 0, 0, 100, 95]),
    bin("2-1-1b", "1/1/1/b", [1, 90, 90, 1, 1, 100, 89.6]),
    bin("2-1-2", "1/1/2", [], HOSTILE),
    bin("DOCK 1", "", [1, 4, 4]),
    bin("DOCK 10", "", [], "", 1)
])
// 12 aisles of 2 sections with 5 levels of 2
const BIG = viewOf(
    Array.from({length: 240}, (_, at) => {
        const [aisle, section, level] = [Math.floor(at / 20), Math.floor((at % 20) / 10), Math.floor((at % 10) / 2)]
        return bin(
            "B" + at,
            [aisle, section + 1, level + 1, (at % 2) + 1].join("/"),
            at % 3 ? [1, at % 40, 0, 0, 0, 40, at % 40] : []
        )
    }),
    {
        person: null,
        aisles: Array.from({length: 12}, (_, at) => [at < 6 ? "1" : "2", String(at + 1), "Aisle " + (at + 1), "", at / 12])
    }
)

feature(
    "an address puts a location in its rack, with a mark that needs no color, and a search means the nearest id; the 2D picture opens the fullest aisle, chooses a bin and opens it, and loads nothing of 3D",
    {
        when() {
            const reckoned = inPage(
                ({view}) => {
                    const read = panel.read(view)
                    const {aisles, floor, places} = read.racks
                    const [first, second] = aisles
                    const at = id => places.get(id).bin
                    const states = show => read.bins.map(bin => racks.stateOf(bin, show, read.full))
                    const shape = state =>
                        racks.markOf({x: 0, y: 0, width: 1, height: 1}, state, {low: 0.2, mid: 0.6, full: 0.95}[state])
                    const front = racks.elevationOf(read.racks, second)
                    // the bins that the arrow keys lead to from the first, of a rack with so many positions on each level
                    const reached = levels => {
                        const locations = levels.flatMap((wide, level) =>
                            Array.from({length: wide}, (_, at) => [
                                level + " " + at,
                                "",
                                0,
                                0,
                                at < 3 ? "1" : "2",
                                String(level),
                                String(at)
                            ])
                        )
                        const uneven = racks.elevationOf(...(all => [all, all.aisles[0]])(panel.read({...view, locations}).racks))
                        const met = new Set([locations[0][0]])
                        for (const id of met)
                        for (const way of [[1, 0], [-1, 0], [0, 1], [0, -1]]) met.add(racks.stepFrom(uneven, id, way) || id) // prettier-ignore
                        return met.size === locations.length
                    }
                    const upTo = [1, 2, 3, 4]
                    const pads = Array.from({length: 300}, (_, at) => ["F" + at])
                    const {min, max} = racks.standRacks(panel.read({...view, locations: pads}).racks)
                    const ids = text => racks.findBins(read.racks, text).map(({id}) => id)
                    return {
                        sections: first.sections,
                        levels: second.levels,
                        floor: floor.map(({id}) => id),
                        beside: [places.get("2-1-1b"), places.get("2-1-2")].map(({place, of}) => [place, of]),
                        stock: states("stock"),
                        holds: states("holds"),
                        work: states("work"),
                        // the marks of a color's states, told apart by their paths alone
                        shapes: racks.SHOWS.map(show => {
                            const all = racks.STATES[show].map(state =>
                                shape(state)
                                    .map(({d}) => d)
                                    .join()
                            )
                            return new Set(all).size === all.length
                        }),
                        share: racks.shareOf(at("1-10-1")),
                        section: racks.stateOfAll([at("1-1-1"), at("2-1-1a")], "stock", 0.9),
                        lost: upTo
                            .flatMap(one => upTo.flatMap(two => upTo.map(three => [one, two, three])))
                            .filter(levels => !reached(levels)),
                        pads: (max[0] - min[0]) / (max[2] - min[2]),
                        held: panel.said(read, "1-10-1"),
                        steps: [[1, 0], [0, 1], [-1, 0]].map(way => racks.stepFrom(front, "2-1-1a", way)), // prettier-ignore
                        found: [ids("211"), ids("dock"), ids("ONERROR"), ids("Aisle 1").length, ids("nowhere")],
                        first: racks.firstAisle(read.racks)
                    }
                },
                {view: SMALL}
            )
            const pictured = inPage(
                async ({view}) => {
                    const viewer = await mount(
                        {...view, locations: [...view.locations, null, ["2-1-2"], {}]},
                        {mode: "2d", show: "stock"}
                    )
                    const {$el: el} = viewer
                    const buttons = () => [...el.querySelectorAll(".m-rack-bin")]
                    const opened = buttons().map(({dataset}) => dataset.bin)
                    const focusable = buttons().filter(({tabIndex}) => tabIndex === 0).length
                    const press = async (id, name) => {
                        const button = buttons().find(({dataset}) => dataset.bin === id)
                        button.focus()
                        button.dispatchEvent(new KeyboardEvent("keydown", {key: name, bubbles: true, cancelable: true}))
                        await Vue.nextTick()
                        return document.activeElement.dataset.bin
                    }
                    const moved = await press("2-1-1a", "ArrowRight")
                    document.activeElement.click()
                    await Vue.nextTick()
                    const facts = () => ({
                        facts: [...el.querySelectorAll(".m-rack-facts > *")].map(part => part.textContent),
                        links: [...el.querySelectorAll(".m-rack-facts m-link")].map(link => link.getAttribute("href")),
                        said: el.querySelector(".m-three-view-said").textContent
                    })
                    const chosen = facts()
                    const docks = []
                    for (const dock of el.querySelectorAll(".m-rack-place")) {
                        dock.click()
                        await Vue.nextTick()
                        docks.push(facts())
                    }
                    // a click chooses, and a second one at once opens what the first was on, whatever lies there by then; so does Enter once it is
                    // chosen, on its button and in the field, but not a key that is held down
                    const [a, b, empty] = buttons()
                    const click = (on, detail, clientX) =>
                        on.dispatchEvent(new MouseEvent("click", {bubbles: true, detail, clientX, clientY: 9}))
                    const enter = (on, more) => {
                        const event = new KeyboardEvent("keydown", {
                            key: "Enter",
                            keyCode: 13,
                            bubbles: true,
                            cancelable: true,
                            ...more
                        })
                        on.dispatchEvent(event)
                        return event.defaultPrevented
                    }
                    const ways = []
                    const after = async (...given) => {
                        await Vue.nextTick()
                        await Vue.nextTick()
                        ways.push([viewer.selected, followed.splice(0).join(), ...given].join(" "))
                    }
                    click(a, 1, 10)
                    await after()
                    click(b, 2, 12)
                    await after()
                    click(b, 1, 100)
                    click(el.querySelector(".m-rack-aisle"), 2, 102)
                    await after()
                    click(a, 1, 200)
                    await after()
                    click(a, 1, 300)
                    await after(enter(empty))
                    click(empty, 1, 10)
                    await after(enter(empty), enter(empty, {repeat: true}))
                    await after(enter(el.querySelector(".m-rack-find input"), {ctrlKey: true}))
                    el.querySelector(".m-rack-aisle").click()
                    await Vue.nextTick()
                    const other = {bins: buttons().length, none: !!el.querySelector(".m-rack-none")}
                    const loaded = performance.getEntriesByType("resource").map(({name}) => name)
                    return {
                        opened,
                        focusable,
                        moved,
                        chosen,
                        docks,
                        ways,
                        other,
                        images: el.querySelectorAll("img").length,
                        engine: loaded.filter(name => /viewer\.mjs|threestatic\/libs/.test(name)).length,
                        // one who may know of neither is not offered the color
                        shows: panel.read({...view, shows: {}}).shows,
                        warned
                    }
                },
                {view: SMALL}
            )
            return {...reckoned, ...pictured}
        },
        then({
            sections,
            levels,
            floor,
            beside,
            stock,
            holds,
            work,
            shapes,
            share,
            section,
            lost,
            pads,
            held,
            steps,
            found,
            first,
            opened,
            focusable,
            moved,
            chosen,
            docks,
            ways,
            other,
            images,
            engine,
            shows,
            warned
        }) {
            assert.deepEqual([sections, levels, floor], [["1", "2", "10"], ["1", "2"], ["DOCK 1", "DOCK 10"]]) // prettier-ignore
            assert.deepEqual(beside, [[1, 2], [0, 1]]) // prettier-ignore
            assert.deepEqual(stock, ["low", "some", "none", "full", "mid", "none", "some", "closed"])
            assert.deepEqual(holds, ["stock", "held", "none", "stock", "held", "none", "held", "closed"])
            assert.deepEqual(work, ["none", "picks", "none", "none", "both", "none", "none", "closed"])
            assert.deepEqual(shapes, [true, true, true])
            share == null
            // 5 of 400 and 95 of 100, as the table by aisle adds them up
            assert.deepEqual(section, {state: "low", part: 0.2})
            assert.deepEqual(lost, [])
            // many places and no aisle: a field, not a strip
            pads > 1 && pads < 3
            held.includes("2 products, all of it on hold")
            assert.deepEqual(steps, ["2-1-1b", "2-1-2", ""])
            assert.deepEqual(found, [["2-1-1a", "2-1-1b"], ["DOCK 1", "DOCK 10"], ["2-1-2"], 3, []])
            first == 1

            assert.deepEqual(opened, ["2-1-1a", "2-1-1b", "2-1-2"])
            focusable == 1
            moved == "2-1-1b"
            assert.deepEqual(chosen.facts, [
                "2-1-1b",
                "Area 1 · Aisle 2 · Section 1, level 1, position b",
                "Pick",
                "1 product, 90 on hand, all of it on hold",
                "89% in use, 89.6 of 100 ea",
                "Open picks: 1, Open counts: 1",
                "Stock here",
                "Edit"
            ])
            chosen.said.startsWith("2-1-1b. Area 1 · Aisle 2")
            assert.deepEqual(chosen.links, ["/stock?at=2-1-1b", "/form?text=2-1-1b"])
            // the page's list finds this id in the next one too, whose form may be the first there; a closed place has none
            assert.deepEqual(docks[0].links, ["/stock?at=DOCK%201", "/list?text=DOCK%201"])
            assert.deepEqual(docks[1].facts, ["DOCK 10", "On the floor", "Pick", "Closed", "Stock here"])
            assert.deepEqual(ways, [
                "2-1-1a ",
                "2-1-1a /stock?at=2-1-1a",
                "2-1-1b /stock?at=2-1-1b",
                "2-1-1a ",
                "  false",
                "2-1-2 /stock?at=2-1-2 true true",
                "2-1-2 /stock?at=2-1-2 in a tab true"
            ])
            assert.deepEqual(other, {bins: 3, none: true})
            images == 0
            engine == 0
            assert.deepEqual(shows, ["stock", "holds"])
            assert.deepEqual(warned, [])
        }
    }
)

feature("many locations are at most six draw calls, a color moves no camera, and what stands before a chosen bin is laid flat", {
    when() {
        return inPage(
            async ({view}) => {
                const viewer = await mount(view, {mode: "3d", show: "stock"})
                const {picture} = viewer
                const {renderer} = picture.renderer
                await until(() => picture.frame)
                const calls = {}
                const before = JSON.stringify(picture.goal)
                for (const show of ["stock", "holds", "work"]) {
                    viewer.set({show})
                    picture.draw()
                    calls[show] = renderer.info.render.calls
                }
                const still = JSON.stringify(picture.goal) === before
                // of the third aisle from the back
                viewer.select("B40")
                const {preset} = picture
                const {min, max} = preset.chosen
                const middle = [0, 1, 2].map(axis => (min[axis] + max[axis]) / 2)
                const from = [middle[0], middle[1], middle[2] + 30]
                const hit = preset.hit({from, way: [0, 0, -1]})
                const flat = racks.builtOf(preset.stood, preset.chosen)
                // two clicks where a bin is, of which the second comes once the camera has gone nearer
                viewer.select("")
                picture.at = picture.goal
                const canvas = viewer.$refs.canvas
                const {left, top, width, height} = canvas.getBoundingClientRect()
                const [clientX, clientY] = [left + width / 2, top + height / 2]
                const meant = picture.thingAt({x: width / 2, y: height / 2})
                const click = () => {
                    for (const type of ["pointerdown", "pointerup"])
                        canvas.dispatchEvent(
                            new PointerEvent(type, {pointerId: 1, pointerType: "mouse", button: 0, clientX, clientY})
                        )
                }
                click()
                const once = viewer.selected === meant && !!meant && !followed.length
                picture.at = picture.goal
                click()
                await Vue.nextTick()
                await Vue.nextTick()
                return {
                    phase: viewer.phase,
                    calls,
                    still,
                    hit,
                    // of the nine aisles before it an outline each, and nothing that stands
                    outlines: flat.filter(({paint}) => paint === "pad").length,
                    standing: Math.max(...flat.filter(block => block.min[2] >= max[2]).map(block => block.max[1])),
                    once,
                    twice: followed.splice(0).join() === "/stock?at=" + meant && viewer.selected === meant,
                    warned
                }
            },
            {view: BIG}
        )
    },
    then({phase, calls, still, hit, outlines, standing, once, twice, warned}) {
        phase == "drawn"
        // the person would be one more
        Object.values(calls).every(count => count > 1 && count <= 5)
        still == true
        hit == "B40"
        outlines == 9
        standing < 0.1
        assert.deepEqual([once, twice], [true, true])
        assert.deepEqual(warned, [])
    }
})
