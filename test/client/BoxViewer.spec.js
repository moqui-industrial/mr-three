// m-three-view and its box preset (docs/Viewers.md) in a page of its own, with Vue and Quasar and no server: what is reckoned
// (js/pure), what is drawn, and the text that stands when nothing can be.
// hemp: mr-three:scenario/JudgeSizes
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({viewport: {width: 1000, height: 900}})
        // the engine asks for its library and its kits at the addresses of a server
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; background: #fff; color: #000"><div id="app"></div></body></html>`
        )
        for (const src of ["/libs/vue/vue.runtime.global.prod.js", "/libs/quasar/quasar.umd.prod.js", "/js/MoquiLib.js"])
            page.addScript(src)
        page.evaluate(
            ({at}) => {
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
                window.wait = time => new Promise(done => setTimeout(done, time))
                window.until = async test => {
                    for (let at = 0; at < 400 && !test(); at++) await wait(20)
                    return !!test()
                }
                // mounts viewers in place of those there: each as {el, view (the component), picture}
                let app = null
                window.leave = () => (app && app.unmount(), (app = null))
                window.mount = async (...views) => {
                    leave()
                    app = Vue.createApp({
                        data: () => ({views}),
                        render() {
                            const viewer = Vue.resolveComponent("m-three-view")
                            return this.views.map((view, at) => Vue.h(viewer, {key: at, ref: "view" + at, view, height: "300px"}))
                        }
                    })
                    app.use(Quasar)
                    for (const name in parts) app.component(name, parts[name])
                    window.root = app.mount("#app")
                    const all = views.map((_, at) => root.$refs["view" + at])
                    await until(() => all.every(view => view.state !== "loading"))
                    window.shown = all.map(view => ({el: view.$el, view, root, picture: view.picture}))
                    return shown
                }
            },
            {at: AT}
        )
        page.addScript(AT + "js/three-view.js")
    }
})

const AT = "/files/component/mr-three/screen/threestatic/"
let page = null
const inPage = (body, args) => page.evaluate(body, Object.assign({at: AT + "js/pure/"}, args))

const box = (id, size, more) => Object.assign({id, label: "Box " + id, size, sizeText: "", note: ""}, more)
const viewOf = (items, more) =>
    JSON.stringify(Object.assign({preset: "box", title: "Boxes", items, reference: null, more: 0}, more))
const MIXED = [box("tiny", [0.01, 0.01, 0.01]), box("long", [12.2, 2.44, 2.6]), box("carton", [0.3048, 0.2286, 0.1524])]
const SIXTY = Array.from({length: 60}, (_, at) => box("n" + at, [0.2 + (at % 7) / 10, 0.2 + (at % 5) / 10, 0.1 + (at % 11) / 10]))

feature("a page without a viewer loads none of the engine", {
    expect() {
        const asked = inPage(() => performance.getEntriesByType("resource").map(({name}) => name))
        asked.some(name => name.endsWith("/three-view.js")) == true
        asked.filter(name => /viewer\.mjs|three-view\.css|threestatic\/libs/.test(name)).length == 0
    }
})

feature("#what in #width x #height pixels: each box has its size and its own place, and the camera sees all", {
    where: [
        {what: "one box of 10 mm", items: [MIXED[0]], width: 340, height: 340},
        {what: "a container, a carton and a box of 10 mm", items: MIXED, width: 340, height: 340},
        {what: "sixty boxes", items: SIXTY, width: 340, height: 340},
        {what: "sixty boxes", items: SIXTY, width: 1400, height: 340}
    ],
    when({items, width, height}) {
        return inPage(
            async ({at, items, frame}) => {
                const {place, pointsOf, insetsOf, subjectOf} = await import(at + "box-view.mjs")
                const {fit, projector} = await import(at + "orbit.mjs")
                const person = {height: 1.7}
                const stood = place(items, person, frame, insetsOf(frame, {person}))
                const {points, look, insets} = subjectOf(stood, "", frame)
                const seen = points.map(projector(fit(points, look, frame, insets), frame))
                const [xs, ys] = [seen.map(({x}) => x), seen.map(({y}) => y)]
                // the room left at each side beyond what was asked for
                const room = [
                    Math.min(...xs) - insets.left,
                    frame.width - insets.right - Math.max(...xs),
                    Math.min(...ys) - insets.top,
                    frame.height - insets.bottom - Math.max(...ys)
                ]
                const all = [...stood.blocks, stood.person]
                const apart = (a, b) => [0, 2].some(axis => a.max[axis] <= b.min[axis] || b.max[axis] <= a.min[axis])
                return {
                    room,
                    wrong: stood.blocks.filter(({item, min, max}) =>
                        [0, 2, 1].some((axis, side) => Math.abs(max[axis] - min[axis] - item.size[side]) > 1e-9)
                    ).length,
                    meeting: all.filter((a, i) => all.some((b, j) => j > i && !apart(a, b))).length,
                    points: pointsOf(stood).length
                }
            },
            {items, frame: {width, height}}
        )
    },
    then({room, wrong, meeting, points, items}) {
        points == (items.length + 1) * 8
        wrong == 0
        meeting == 0
        Math.min(...room) > -0.01
        // and no farther away than it must be: two opposite sides are touched
        Math.min(room[0] + room[1], room[2] + room[3]) < 0.01
    }
})

feature("a carton is as large as its box to a millionth, and closed but for its bottom", {
    expect() {
        const cartons = inPage(
            async ({at, sizes}) => {
                const {carton} = await import(at + "carton.mjs")
                return sizes.map(size => {
                    const {arrays, scale} = carton(size)
                    const {min, max} = arrays.bounds
                    const pointOf = index => [0, 1, 2].map(axis => Math.round(arrays.positions[index * 3 + axis] * 1e5) + 0)
                    // each side of a triangle has a neighbor that runs it the other way
                    const sides = new Map()
                    for (let at = 0; at < arrays.indices.length; at++) {
                        const next = at % 3 === 2 ? at - 2 : at + 1
                        const [a, b] = [pointOf(arrays.indices[at]), pointOf(arrays.indices[next])]
                        if (a[1] === 0 && b[1] === 0) continue
                        const [from, to] = [a.join(), b.join()]
                        const key = from < to ? from + "|" + to : to + "|" + from
                        sides.set(key, (sides.get(key) || 0) + (from < to ? 1 : -1))
                    }
                    const off = [0, 2, 1].map((axis, side) => Math.abs(((max[axis] - min[axis]) * scale) / size[side] - 1))
                    return {off: Math.max(...off), low: min[1], open: [...sides.values()].filter(Boolean).length}
                })
            },
            {sizes: MIXED.map(({size}) => size)}
        )
        cartons.every(({off, low, open}) => off < 1e-6 && low === 0 && open === 0)
    }
})

feature("each side of a box is named as it was recorded, or in metric where that does not say three", {
    expect() {
        const texts = inPage(async ({at}) => {
            const {sideTexts} = await import(at + "box-view.mjs")
            const size = [0.3048, 0.2286, 0.1524]
            return ["12 × 9 × 6 in", "30 cm × 9 in × 6 in", "", "12 × 9"].map(sizeText => sideTexts({size, sizeText}).join("; "))
        })
        assert.deepEqual(texts, [
            "12 in; 9 in; 6 in",
            "30 cm; 9 in; 6 in",
            "30.5 cm; 22.9 cm; 15.2 cm",
            "30.5 cm; 22.9 cm; 15.2 cm"
        ])
    }
})

feature("names cover neither each other nor a box, and a dimension line stays off its box from every side", {
    expect() {
        const {met, set, inward} = inPage(
            async ({at, items, frame}) => {
                const view = await import(at + "box-view.mjs")
                const {fit, projector} = await import(at + "orbit.mjs")
                const cameraOf = ({points, look, insets}, yaw = look.yaw) => fit(points, {...look, yaw}, frame, insets)
                const rectOf = points => {
                    const [xs, ys] = [points.map(({x}) => x), points.map(({y}) => y)]
                    const [x, y] = [Math.min(...xs), Math.min(...ys)]
                    return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y}
                }
                const stood = view.place(items, null, frame, view.insetsOf(frame))
                const boxes = stood.blocks.map(block =>
                    rectOf(view.cornersOf(block).map(projector(cameraOf(view.subjectOf(stood, "", frame)), frame)))
                )
                const [width, height] = [44, 15]
                const names = view.setNames(
                    boxes.map((box, id) => ({id, width, height, box})),
                    boxes,
                    frame
                )
                // two pixels may touch
                const over = (a, b) =>
                    a.x < b.x + b.width && b.x < a.x + a.width && a.y + 2 < b.y + b.height && b.y + 2 < a.y + a.height
                const rects = names.map(({x, y}) => ({x, y, width, height}))
                const subject = view.subjectOf(stood, items[0].id, frame),
                    block = stood.blocks.find(({id}) => id === items[0].id)
                let inward = 0
                for (let step = 0; step < 16; step++) {
                    const camera = cameraOf(subject, (step * Math.PI) / 8 + 0.1)
                    const box = rectOf(view.cornersOf(block).map(projector(camera, frame)))
                    const middle = [box.x + box.width / 2, box.y + box.height / 2]
                    for (const {from, to, out} of view.dimensionLines(block, ["", "", ""], camera, frame)) {
                        const away = [(from.x + to.x) / 2 - middle[0], (from.y + to.y) / 2 - middle[1]]
                        if (away[0] * out[0] + away[1] * out[1] <= 0) inward++
                    }
                }
                return {
                    set: names.length,
                    met: rects.filter((a, i) => boxes.some(b => over(a, b)) || rects.some((b, j) => j > i && over(a, b))).length,
                    inward
                }
            },
            {items: SIXTY, frame: {width: 1000, height: 340}}
        )
        set > 20
        met == 0
        inward == 0
    }
})

feature("a failed load is tried again at another address, and a view that changed while one loads is the one drawn", {
    when() {
        const none = "/none/~v=a1/js/viewer.mjs"
        inPage(
            async ({view, base}) => {
                const {three} = moqui.config,
                    kept = three.base
                three.base = base
                for (let time = 0; time < 2; time++) await mount(view)
                three.base = kept
            },
            {view: viewOf(MIXED), base: none.replace("js/viewer.mjs", "")}
        )
        const refused = page.takeProblems().join(" ")
        const drawn = inPage(
            async ({first, then}) => {
                const ask = window.fetch
                let asked = false
                window.fetch = async (what, options) => {
                    if (/palette\.json/.test(what.url || what)) {
                        asked = true
                        await wait(80)
                    }
                    return ask(what, options)
                }
                const mounting = mount(first)
                await until(() => asked)
                root.views = [then]
                const [{picture}] = await mounting
                window.fetch = ask
                return [...picture.preset.boxes.keys()]
            },
            {first: viewOf(MIXED), then: viewOf([box("other", [1, 1, 1])])}
        )
        return {refused, none, drawn}
    },
    then({refused, none, drawn}) {
        refused.includes(none)
        refused.includes(none.replace("a1", "a1.1"))
        assert.deepEqual(drawn, ["other"])
    }
})

// before the features that load the people kit, which is kept
feature("without the people kit the boxes are drawn alone, and that is said once", {
    when() {
        return inPage(
            async ({view}) => {
                const ask = window.fetch
                window.fetch = (what, options) =>
                    /people\.glb/.test(what.url || what) ? Promise.reject(new TypeError("not there")) : ask(what, options)
                warned.length = 0
                const both = await mount(view, view)
                await until(() => both.every(({picture}) => picture.frames && !picture.preset.reference))
                window.fetch = ask
                return {
                    states: both.map(({view}) => view.state),
                    told: warned.filter(text => /without a person/.test(text)).length
                }
            },
            {view: viewOf(MIXED, {reference: {height: 1.7, label: "A person"}})}
        )
    },
    then({states, told}) {
        assert.deepEqual(states, ["drawn", "drawn"])
        told == 1
    }
})

feature("the picture has a box's true proportion, moves to a chosen box, and draws nothing at rest", {
    when() {
        return inPage(
            async ({view}) => {
                const [{el, view: component, picture}] = await mount(view)
                await until(() => picture.frames > 0 && picture.preset.figure)
                // the person's lowest and highest point in the scene
                const {figure} = picture.preset
                const heights = figure.geometry.attributes.position.array
                    .filter((_, at) => at % 3 === 1)
                    .reduce(([low, high], y) => [Math.min(low, y), Math.max(high, y)], [Infinity, -Infinity])
                    .map(y => figure.position.y + y * figure.scale.y)
                await wait(60)
                const before = picture.frames
                await wait(250)
                const rest = picture.frames - before
                const buttons = [...el.querySelectorAll("button.m-three-view-item")]
                buttons[1].click()
                await until(() => component.selected === "b" && picture.at === picture.goal && !picture.request)
                const chosen = buttons.map(button => button.getAttribute("aria-pressed")).join()
                // look at its front from straight ahead, where it is a plain rectangle, and measure the cardboard
                picture.turnBy(-picture.way.yaw, -9, true)
                await until(() => !picture.request)
                const {canvas} = picture
                const {data} = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
                let [left, right, top, bottom] = [Infinity, 0, Infinity, 0]
                for (let y = 0; y < canvas.height; y++)
                    for (let x = 0; x < canvas.width; x++) {
                        const at = (y * canvas.width + x) * 4
                        if (data[at + 3] < 250 || data[at] - data[at + 2] < 60) continue
                        left = Math.min(left, x)
                        right = Math.max(right, x + 1)
                        top = Math.min(top, y)
                        bottom = Math.max(bottom, y + 1)
                    }
                const wheel = more => {
                    const event = new WheelEvent("wheel", {deltaY: 40, cancelable: true, bubbles: true, ...more})
                    canvas.dispatchEvent(event)
                    return event.defaultPrevented
                }
                const wheels = [wheel({}), wheel({ctrlKey: true})]
                // a click on the chosen box, which fills the middle, takes the choice back
                const {left: x, top: y} = canvas.getBoundingClientRect()
                for (const name of ["pointerdown", "pointerup"])
                    canvas.dispatchEvent(
                        new PointerEvent(name, {
                            pointerId: 1,
                            clientX: x + canvas.clientWidth / 2,
                            clientY: y + canvas.clientHeight / 2
                        })
                    )
                const clicked = component.selected
                component.select("b")
                const key = name => {
                    const event = new KeyboardEvent("keydown", {key: name, cancelable: true, bubbles: true})
                    canvas.dispatchEvent(event)
                    return event.defaultPrevented
                }
                const escapes = [key("Escape"), component.selected, key("Escape")]
                return {rest, heights, chosen, clicked, wide: right - left, high: bottom - top, wheels, escapes}
            },
            {
                view: viewOf([box("a", [0.4, 0.3, 0.2]), box("b", [0.6, 0.3, 0.2], {sizeText: "60 × 30 × 20 cm"})], {
                    reference: {height: 1.7, label: "A person"}
                })
            }
        )
    },
    then({rest, heights, chosen, clicked, wide, high, wheels, escapes}) {
        rest == 0
        Math.abs(heights[0]) < 1e-6
        Math.abs(heights[1] - 1.7) < 1e-6
        chosen == "false,true"
        clicked == ""
        wide > 300
        // the front is 60 by 20, to the pixel at each edge
        Math.abs(wide / high - 3) < 0.03
        // a plain wheel is the page's, and so is Esc once nothing is chosen
        assert.deepEqual(wheels, [false, true])
        assert.deepEqual(escapes, [true, "", false])
    }
})

feature("a finger turns the picture sideways and leaves up and down to the page, and no drag outlives its button", {
    when() {
        return inPage(
            async ({view}) => {
                const [{picture}] = await mount(view)
                await until(() => picture.frames)
                const {canvas} = picture,
                    {left, top} = canvas.getBoundingClientRect()
                // how far the picture was turned and tilted by what a pointer did: [name, x, y, buttons]
                const turned = (pointerType, ...steps) => {
                    const {yaw, pitch} = picture.way
                    for (const [name, x, y, buttons = 1] of steps)
                        canvas.dispatchEvent(
                            new PointerEvent(name, {pointerId: 1, pointerType, buttons, clientX: left + x, clientY: top + y})
                        )
                    return [picture.way.yaw !== yaw, picture.way.pitch !== pitch]
                }
                const [down, up] = [
                    ["pointerdown", 200, 100],
                    ["pointerup", 0, 0, 0]
                ]
                return {
                    upright: turned("touch", down, ["pointermove", 202, 120], ["pointermove", 204, 140], ["pointercancel", 0, 0]),
                    sideways: turned("touch", down, ["pointermove", 220, 102], ["pointermove", 240, 110], up),
                    let_go: turned("mouse", down, ["pointermove", 240, 140, 0], ["pointermove", 260, 160, 0])
                }
            },
            {view: viewOf([box("a", [0.4, 0.3, 0.2])])}
        )
    },
    then({upright, sideways, let_go}) {
        assert.deepEqual(upright, [false, false])
        assert.deepEqual(sideways, [true, true])
        assert.deepEqual(let_go, [false, false])
    }
})

feature("what is not as agreed is left out, and the rest is shown", {
    when() {
        return inPage(
            async ({views}) => {
                const all = await mount(...views)
                return {texts: all.map(({el}) => el.innerText.replace(/\s+/g, " ")), states: all.map(({view}) => view.state)}
            },
            {
                views: [
                    "{not JSON",
                    "null",
                    viewOf(
                        [
                            null,
                            7,
                            box("x", [1, "2", 3]),
                            box("far", [1e300, 1, 1]),
                            box("y", null, {sizeText: "? × 2 × 3 in", note: "No length recorded"})
                        ],
                        {
                            reference: "tall",
                            more: 4
                        }
                    ),
                    viewOf([box("<b>z</b>", [0.2, 0.2, 0.2])], {preset: "constructor"})
                ]
            }
        )
    },
    then({texts, states}) {
        texts[0].includes("There is nothing to show here.")
        texts[1].includes("There is nothing to show here.")
        texts[2].includes("Box x No size that can be drawn")
        texts[2].includes("Box far No size that can be drawn")
        texts[2].includes("? × 2 × 3 in No length recorded")
        texts[2].includes("4 more not shown")
        texts[3].includes("Box <b>z</b>")
        assert.deepEqual(states, ["text", "text", "text", "failed"])
    }
})

feature("viewers share one renderer, and an unmounted one leaves nothing in it", {
    when() {
        return inPage(
            async ({view}) => {
                const [one, two] = await mount(view, view)
                await until(() => one.picture.frames && two.picture.frames)
                const {renderer} = one.picture
                const shared = renderer === two.picture.renderer
                leave()
                const late = one.picture.frames
                one.picture.wake()
                await wait(60)
                return {
                    shared,
                    left: renderer.pictures.size,
                    geometries: renderer.renderer.info.memory.geometries,
                    late: one.picture.frames - late,
                    size: renderer.canvas.width
                }
            },
            {view: viewOf(MIXED)}
        )
    },
    then({shared, left, geometries, late, size}) {
        shared == true
        left == 0
        // the person's, kept for the page
        geometries == 1
        late == 0
        size == 1
    }
})

feature("a lost context comes back once; the second time, and without WebGL, the text stands and is told once", {
    when() {
        return inPage(
            async ({view}) => {
                const [{view: component, picture}] = await mount(view)
                await until(() => picture.frames)
                const context = picture.renderer.renderer.getContext(),
                    lose = context.getExtension("WEBGL_lose_context")
                const {frames} = picture
                lose.loseContext()
                await until(() => picture.renderer.lost)
                lose.restoreContext()
                await until(() => picture.frames > frames)
                const back = component.state
                lose.loseContext()
                await until(() => component.state === "failed")
                const gone = component.$el.innerText.replace(/\s+/g, " ")

                // the context that was given up comes back and goes again, which is nothing to the renderer after it
                const [{picture: next}] = await mount(view)
                lose.restoreContext()
                await until(() => !picture.renderer.lost)
                lose.loseContext()
                await until(() => picture.renderer.lost)
                const [{picture: last}] = await mount(view)
                const kept = last.renderer === next.renderer && last.renderer !== picture.renderer
                last.renderer.fail(new Error("the next viewer makes its own"))

                const {getContext} = HTMLCanvasElement.prototype
                HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
                    return /webgl/.test(kind) ? null : getContext.call(this, kind, ...more)
                }
                warned.length = 0
                const none = await mount(view, view)
                HTMLCanvasElement.prototype.getContext = getContext
                return {
                    back,
                    gone,
                    kept,
                    none: none.map(({el}) => [el.querySelectorAll("canvas").length, el.innerText.includes("Box carton")].join()),
                    told: warned.filter(text => /WebGL/.test(text)).length
                }
            },
            {view: viewOf(MIXED)}
        )
    },
    then({back, gone, kept, none, told}) {
        back == "drawn"
        kept == true
        gone.includes("The picture cannot be drawn here. The sizes are below.")
        gone.includes("Box carton")
        assert.deepEqual(none, ["0,true", "0,true"])
        told == 1
    }
})

feature("only the town's own page starts the town, not another screen under it", {
    when() {
        inPage(() => {
            const node = document.createElement("script")
            node.type = "application/json"
            node.id = "moqui-config"
            node.textContent = JSON.stringify({three: {base: "/none/", world: true}})
            document.body.append(node)
            moqui.webrootVue = {addUrlListener() {}, currentLinkUrl: "/qapps/village/Viewers"}
        })
        page.addScript(AT + "js/three-boot.js")
        return inPage(() => ({
            started: !!moqui.three.loading,
            town: [
                "/qapps/village",
                "/qapps/village/",
                "/apps/village/Spike?a=b",
                "/qapps/village/Viewers",
                "/qapps/villages"
            ].map(moqui.three.isTown)
        }))
    },
    then({started, town}) {
        started == false
        assert.deepEqual(town, [true, true, true, false, false])
    }
})
