// m-three-view with its box and product presets (docs/Viewers.md), and the figure of Settings, in a page of its own, with Vue and Quasar and no server: what is
// reckoned (js/pure), what is drawn, and the text that stands when nothing can be. What the pixels of a picture are, on paper too, and what a
// pointer and the keys do with it is acceptance/client/BoxPictures.spec's. A step into the page and a picture both take their time here, so a
// feature does all it can on one.
// hemp: mr-three:scenario/JudgeSizes
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 1000, height: 900}})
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
        page.addScript("/files/component/mr-three/test/client/ViewerPage.js")
        // nobody looks at a pixel here
        page.evaluate(() => void unpainted())
        page.addScript(AT + "js/three-view.js")
        page.addScript(AT + "js/three-boot.js")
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
const PERSON = {reference: {height: 1.7, label: "A person"}}
// the things a product is stood beside, as service/ironstone/three/ProductView.js gives them
const HEIGHTS = {person: 1.7, chair: 0.9, book: 0.22, cup: 0.095, coin: 0.024}
const productOf = (reference, size, more) =>
    JSON.stringify({
        preset: "product",
        title: "Product size, to scale",
        kind: "product",
        items: [
            {id: "P", label: "Lamp", shape: "box", size, sides: ["40 cm", "30 cm", "20 cm"], sizeText: "40 × 30 × 20", ...more}
        ],
        references: Object.entries(HEIGHTS).map(([id, height]) => ({id, height, label: "A " + id})),
        reference
    })

// before the features that load the engine and the people kit, which are kept
feature(
    "no engine is loaded without a viewer, and no town but on its own page; a failed load is tried again, the view that is shown last is drawn, and without the people kit all are drawn alone",
    {
        when() {
            const bare = inPage(() => ({
                asked: performance.getEntriesByType("resource").map(({name}) => name),
                started: !!moqui.three.loading,
                town: ["/qapps/village/Town", "/apps/village/Town?a=b", "/qapps/village", "/qapps/village/Viewers"].map(
                    moqui.three.isTown
                )
            }))
            const none = "/none/~v=a1/js/"
            inPage(
                async ({view, base}) => {
                    const {three} = moqui.config,
                        kept = three.base
                    three.base = base
                    for (let time = 0; time < 2; time++) await mount(view)
                    three.base = kept
                },
                {view: viewOf(MIXED), base: "/none/~v=a1/"}
            )
            const refused = page.takeProblems()
            const rest = inPage(
                async ({first, then, person, product}) => {
                    const ask = window.fetch
                    let asked = false
                    window.fetch = async (what, options) => {
                        const address = what.url || what
                        if (/people\.glb/.test(address)) throw new TypeError("not there")
                        if (/palette\.json/.test(address)) {
                            asked = true
                            await wait(10)
                        }
                        return ask(what, options)
                    }
                    const mounting = mount(first)
                    await until(() => asked)
                    root.views = [then]
                    const [{picture}] = await mounting
                    const drawn = [...picture.preset.boxes.keys()]
                    warned.length = 0
                    const all = await mount(person, person, product)
                    await until(() => all.every(({picture}) => picture.frames) && warned.length > 1)
                    window.fetch = ask
                    return {
                        drawn,
                        phases: all.map(({view}) => view.phase),
                        alone: all.map(({picture: {preset}}) => !preset.figure),
                        told: warned.map(text => text.replace(/^m-three-view: |(alone|them): .*$/g, ""))
                    }
                },
                {
                    first: viewOf(MIXED),
                    then: viewOf([box("other", [1, 1, 1])]),
                    person: viewOf(MIXED, PERSON),
                    product: productOf("person", [2, 1, 1])
                }
            )
            return {...bare, refused, none, ...rest}
        },
        then({asked, started, town, refused, none, drawn, phases, alone, told}) {
            asked.some(name => name.endsWith("/three-view.js")) == true
            assert.deepEqual(
                asked.filter(name => /\.mjs|three-view\.css|threestatic\/libs/.test(name)),
                []
            )
            started == false
            assert.deepEqual(town, [true, true, false, false])
            // nothing else failed until then
            assert.deepEqual(
                refused.filter(problem => !problem.includes("/none/")),
                []
            )
            refused.join(" ").includes(none + "panels/box.mjs")
            refused.join(" ").includes(none.replace("a1", "a1.1") + "panels/box.mjs")
            assert.deepEqual(drawn, ["other"])
            assert.deepEqual(phases, ["drawn", "drawn", "drawn"])
            assert.deepEqual(alone, [true, true, true])
            // the two viewers of boxes say it once
            assert.deepEqual(told.sort(), ["boxes are drawn without a person beside ", "the product is drawn "])
        }
    }
)

feature("each thing has its size and its own place, the camera sees all, and what is written covers nothing", {
    when() {
        return inPage(
            async ({at, placed, sizes, sixty, heights}) => {
                const view = await import(at + "box-view.mjs")
                const {fit, projector} = await import(at + "orbit.mjs")
                const {carton} = await import(at + "carton.mjs")
                const {standBeside} = await import(at + "beside.mjs")
                const {THINGS, block, drum} = await import(at + "known-things.mjs")
                const cameraOf = ({points, look, insets}, frame, yaw = look.yaw) => fit(points, {...look, yaw}, frame, insets)
                const rectOf = points => {
                    const [xs, ys] = [points.map(({x}) => x), points.map(({y}) => y)]
                    const [x, y] = [Math.min(...xs), Math.min(...ys)]
                    return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y}
                }
                const meets = (a, b) => ![0, 2].some(axis => a.max[axis] <= b.min[axis] || b.max[axis] <= a.min[axis])
                // the room left at each side of a frame beyond what was asked for: left, right, top, bottom
                const roomOf = (subject, frame) => {
                    const {x, y, width, height} = rectOf(subject.points.map(projector(cameraOf(subject, frame), frame)))
                    const {left, right, top, bottom} = subject.insets
                    return [x - left, frame.width - right - x - width, y - top, frame.height - bottom - y - height]
                }

                const pictures = placed.map(({items, frame}) => {
                    const person = {height: 1.7}
                    const stood = view.place(items, person, frame, view.insetsOf(frame, {person}))
                    const all = [...stood.blocks, stood.person]
                    return {
                        room: roomOf(view.subjectOf(stood, "", frame), frame),
                        points: view.pointsOf(stood).length / 8 - items.length,
                        wrong: stood.blocks.filter(({item, min, max}) =>
                            [0, 2, 1].some((axis, side) => Math.abs(max[axis] - min[axis] - item.size[side]) > 1e-9)
                        ).length,
                        meeting: all.filter((a, i) => all.some((b, j) => j > i && meets(a, b))).length
                    }
                })
                const beside = placed.map(({items: [{size}], frame}) => {
                    const stood = standBeside(size, {size: [0.4, 0.9, 0.5]}, frame)
                    const middle = ({min, max}) => [(min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2]
                    const depths = projector(
                        cameraOf({points: [stood.product, stood.thing].flatMap(view.cornersOf), ...stood}, frame),
                        frame
                    )
                    return {
                        room: roomOf({points: [stood.product, stood.thing].flatMap(view.cornersOf), ...stood}, frame),
                        meeting: meets(stood.product, stood.thing),
                        // as far from who looks as each other
                        apart: Math.abs(depths(middle(stood.product)).depth / depths(middle(stood.thing)).depth - 1)
                    }
                })

                // a carton to a millionth, and each side of a triangle with a neighbor that runs it the other way
                const cartons = sizes.map(size => {
                    const {arrays, scale} = carton(size)
                    const {min, max} = arrays.bounds
                    const pointOf = index => [0, 1, 2].map(axis => Math.round(arrays.positions[index * 3 + axis] * 1e5) + 0)
                    const sides = new Map()
                    for (let at = 0; at < arrays.indices.length; at++) {
                        const [a, b] = [at, at % 3 === 2 ? at - 2 : at + 1].map(one => pointOf(arrays.indices[one]))
                        if (a[1] === 0 && b[1] === 0) continue
                        const [from, to] = [a.join(), b.join()]
                        const key = from < to ? from + "|" + to : to + "|" + from
                        sides.set(key, (sides.get(key) || 0) + (from < to ? 1 : -1))
                    }
                    const off = [0, 2, 1].map((axis, side) => Math.abs(((max[axis] - min[axis]) * scale) / size[side] - 1))
                    return Math.max(...off) < 1e-6 && min[1] === 0 && ![...sides.values()].some(Boolean)
                })
                const isSo = ({arrays: {bounds}, scale}, axis, metres) =>
                    Math.abs(((bounds.max[axis] - bounds.min[axis]) * scale) / metres - 1) < 1e-6 &&
                    Math.abs(bounds.min[1]) < 1e-6
                const things = Object.keys(THINGS).filter(id => isSo(THINGS[id](), 1, heights[id]))
                const plain = [block, drum].every(make =>
                    [0, 2, 1].every((axis, side) => isSo(make([0.3, 0.3, 0.002]), axis, [0.3, 0.3, 0.002][side]))
                )

                const texts = ["12 × 9 × 6 in", "30 cm × 9 in × 6 in", "", "12 × 9"].map(sizeText =>
                    view.sideTexts({size: [0.3048, 0.2286, 0.1524], sizeText}).join("; ")
                )

                // names among sixty boxes, and the lines of one from every side, as a box and as a round thing
                const frame = {width: 1000, height: 340}
                const stood = view.place(sixty, null, frame, view.insetsOf(frame))
                const to = projector(cameraOf(view.subjectOf(stood, "", frame), frame), frame)
                const boxes = stood.blocks.map(block => rectOf(view.cornersOf(block).map(to)))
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
                const subject = view.subjectOf(stood, sixty[0].id, frame),
                    one = stood.blocks.find(({id}) => id === sixty[0].id)
                let inward = 0
                for (const round of [false, true])
                    for (let step = 0; step < 16; step++) {
                        const camera = cameraOf(subject, frame, (step * Math.PI) / 8 + 0.1)
                        const box = rectOf(view.cornersOf(one).map(projector(camera, frame)))
                        const lines = view.dimensionLines({...one, round}, ["", "", ""], camera, frame)
                        if (lines.length !== (round ? 2 : 3)) inward++
                        for (const {from, to, out} of lines) {
                            const away = [
                                (from.x + to.x) / 2 - box.x - box.width / 2,
                                (from.y + to.y) / 2 - box.y - box.height / 2
                            ]
                            if (away[0] * out[0] + away[1] * out[1] <= 0) inward++
                        }
                    }
                const covered = rects.filter((a, i) => boxes.some(b => over(a, b)) || rects.some((b, j) => j > i && over(a, b)))
                return {pictures, beside, cartons, things, plain, texts, names: names.length, covered: covered.length, inward}
            },
            {
                placed: [
                    {items: [MIXED[0]], frame: {width: 340, height: 340}},
                    {items: MIXED, frame: {width: 340, height: 340}},
                    {items: SIXTY, frame: {width: 340, height: 340}},
                    {items: SIXTY, frame: {width: 1400, height: 340}}
                ],
                sizes: MIXED.map(({size}) => size),
                sixty: SIXTY,
                heights: HEIGHTS
            }
        )
    },
    then({pictures, beside, cartons, things, plain, texts, names, covered, inward}) {
        for (const {room, points, wrong, meeting} of pictures) {
            assert.deepEqual([points, wrong, meeting], [1, 0, 0])
            assert.ok(Math.min(...room) > -0.01, "something is outside: " + room)
            // and no farther away than it must be: two opposite sides are touched
            assert.ok(Math.min(room[0] + room[1], room[2] + room[3]) < 0.01, "farther away than needed: " + room)
        }
        for (const {room, meeting, apart} of beside) {
            assert.equal(meeting, false)
            assert.ok(Math.min(...room) > -0.01, "something is outside: " + room)
            assert.ok(apart < 1e-6, "one stands nearer: " + apart)
        }
        assert.deepEqual(cartons, [true, true, true])
        assert.deepEqual(things, ["chair", "book", "cup", "coin"])
        plain == true
        assert.deepEqual(texts, [
            "12 in; 9 in; 6 in",
            "30 cm; 9 in; 6 in",
            "30.5 cm; 22.9 cm; 15.2 cm",
            "30.5 cm; 22.9 cm; 15.2 cm"
        ])
        names > 20
        covered == 0
        inward == 0
    }
})

// hemp: mr-three:scenario/JudgeProductSize
feature(
    "a product stands beside the thing its view names, true to size, until another is chosen by hand, which stays chosen for it",
    {
        when() {
            return inPage(
                async ({view, carton, other}) => {
                    const [{el, view: component, picture}] = await mount(view)
                    const {preset} = picture
                    const metresOf = mesh => {
                        const {boundingBox} = mesh.geometry.boundingBox
                            ? mesh.geometry
                            : (mesh.geometry.computeBoundingBox(), mesh.geometry)
                        return ["x", "z", "y"].map(axis => (boundingBox.max[axis] - boundingBox.min[axis]) * mesh.scale.x)
                    }
                    const seen = async id => {
                        await until(() => preset.thing?.id === id && !picture.request)
                        const pressed = [...el.querySelectorAll("[aria-pressed=true]")].map(button => button.title).join()
                        return {
                            pressed,
                            tall: metresOf(preset.figure)[2],
                            product: metresOf(preset.product),
                            yaw: picture.way.yaw
                        }
                    }
                    const chair = await seen("chair")
                    picture.turn(1)
                    const {yaw} = picture.way
                    el.querySelector("[title='A cup']").click()
                    const cup = await seen("cup")
                    component.api.set({beside: ""})
                    await until(() => !preset.figure)
                    const [state, text] = [component.state, el.innerText]
                    // the page came again under it, and the size is what it is shipped in
                    const later = (await mount(carton, other)).map(({el, view}) => ({
                        beside: view.state.beside,
                        text: el.innerText
                    }))
                    return {chair, cup, yaw, state, text: text.replace(/\s+/g, " "), later}
                },
                {
                    view: productOf("chair", [0.4, 0.3, 0.2]),
                    carton: productOf("chair", [0.4, 0.3, 0.2]).replace('"kind":"product"', '"kind":"shipping"'),
                    other: productOf("chair", [0.4, 0.3, 0.2], {id: "Q"})
                }
            )
        },
        then({chair, cup, yaw, state, text, later}) {
            const near = (a, b) => Math.abs(a / b - 1) < 0.02
            chair.pressed == "A chair"
            near(chair.tall, 0.9)
            cup.pressed == "A cup"
            near(cup.tall, 0.095)
            for (const {product} of [chair, cup])
                assert.ok(
                    product.every((side, at) => near(side, [0.4, 0.3, 0.2][at])),
                    "" + product
                )
            cup.yaw == yaw
            assert.deepEqual([state.beside, state.phase], ["", "drawn"])
            text.includes("Lamp 40 × 30 × 20 Drawn from the recorded size. The shape is not known.")
            assert.deepEqual(
                later.map(({beside, text}) => [beside, /The shape is not known/.test(text)]),
                [
                    ["cup", false],
                    ["chair", true]
                ]
            )
        }
    }
)

feature(
    "what is not as agreed is left out, a view can come from an address, a fault of a preset leaves the text, and the figure of Settings is shown once it is chosen",
    {
        when() {
            const all = inPage(
                async ({views, answer}) => {
                    const asked = []
                    let answers = true
                    moqui.request = async url => {
                        asked.push(url)
                        if (!answers) throw {status: 503}
                        return {json: {...JSON.parse(answer), title: "Boxes " + asked.length}}
                    }
                    const all = await mount(...views)
                    const textsOf = () => all.map(({el}) => el.innerText.replace(/\s+/g, " "))
                    const [texts, phases] = [textsOf(), all.map(({view}) => view.phase)]
                    const {view: given, el: asking} = all.at(-1)
                    answers = false
                    root.views = [...views.slice(0, -1), "/apps/boxes?used=Y"]
                    await until(() => asking.querySelector(".m-three-view-plain button"))
                    const kept = textsOf().at(-1)
                    answers = true
                    asking.querySelector(".m-three-view-plain button").click()
                    await until(() => !asking.querySelector(".m-three-view-plain"))
                    const again = textsOf().at(-1)
                    all[3].view.panel = {
                        read: () => ({}),
                        panel: () => null.none,
                        pictured: () => null.none,
                        controls: () => null.none
                    }
                    await Vue.nextTick()
                    return {
                        asked,
                        texts,
                        phases,
                        kept,
                        again,
                        faulty: all[3].view.phase,
                        links: given.link("https://else.where/", "x")
                    }
                },
                {
                    answer: viewOf([box("asked", null, {note: "No length recorded"})]),
                    views: [
                        "{not JSON",
                        viewOf(
                            [
                                null,
                                7,
                                box("x", [1, "2", 3]),
                                box("far", [1e300, 1, 1]),
                                box("y", null, {sizeText: "? × 2 × 3 in", note: "No length recorded"})
                            ],
                            {reference: "tall", more: 4}
                        ),
                        viewOf([box("<b>z</b>", [0.2, 0.2, 0.2])], {preset: "constructor"}),
                        productOf("chair", null, {note: "Depth is not above zero"}),
                        "/apps/boxes"
                    ]
                }
            )
            return {...all, figured: inPage(figures)}
        },
        then({asked, texts, phases, kept, again, faulty, links, figured: {states, drawn, tags, left, own}}) {
            assert.deepEqual(states, ["chance,false,true", "chance,false,true", "own,true,false", "chance,false,true"])
            // five of six with a body, two of them with a shadow, and the crowd in two; then one body with its shadow
            assert.deepEqual(drawn, [5, 9, 1, 4])
            assert.deepEqual(tags, [["visitor 1 0", "visitor 30 4"], 4, true, true])
            assert.deepEqual(left, [1, true, false, 1, 0])
            // six boxes on six bones; the one with a bone that there is not is told, and drawn as Millrace has it
            assert.deepEqual(own, {own: {corners: 144, on: 6, far: 301}, isAsMillrace: true, isAnother: true, told: ["the figure coat.blue.tone1.dark.none.none"], unknown: [], left: []}) // prettier-ignore
            texts[0].includes("There is nothing to show here.")
            texts[1].includes("Box x No size that can be drawn")
            texts[1].includes("Box far No size that can be drawn")
            texts[1].includes("? × 2 × 3 in No length recorded")
            texts[1].includes("4 more not shown")
            texts[2].includes("Box <b>z</b>")
            texts[3].includes("Depth is not above zero")
            texts[4].includes("Boxes 1 Box asked No length recorded")
            assert.deepEqual(phases, ["text", "text", "failed", "text", "text"])
            assert.deepEqual(asked, ["/apps/boxes", "/apps/boxes?used=Y", "/apps/boxes?used=Y"])
            kept.includes("Boxes 1 This could not be loaded. Try again Box asked")
            again.includes("Boxes 3 Box asked")
            faulty == "text"
            links == "x"
        }
    }
)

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
                // nothing can be drawn for paper now, and what is there is not taken away for it
                dispatchEvent(new Event("beforeprint"))
                const {canvas} = picture,
                    stays = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean)
                dispatchEvent(new Event("afterprint"))
                const drawn = unpainted()
                lose.restoreContext()
                await until(() => picture.frames > frames)
                const back = [component.phase, drawn.calls > 0]
                lose.loseContext()
                await until(() => component.phase === "failed")
                const gone = component.$el.innerText.replace(/\s+/g, " ")

                // the context that was given up is lost again, which is nothing to the renderer after it. A real one would first have to come back
                const [{picture: next}] = await mount(view)
                picture.renderer.canvas.dispatchEvent(new Event("webglcontextlost"))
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
                drawn.end()
                return {
                    stays,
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
    then({stays, back, gone, kept, none, told}) {
        stays == true
        assert.deepEqual(back, ["drawn", true])
        kept == true
        gone.includes("The picture cannot be drawn here. The sizes are below.")
        gone.includes("Box carton")
        assert.deepEqual(none, ["0,true", "0,true"])
        told == 1
    }
})

/** The figure in the form of Settings, and those of others as they come into view and go. */
async function figures({at}) {
    leave()
    const fields = {lookHow: "chance", lookBody: "tunic", lookCoat: "blue", lookSkin: "tone1", lookHair: "dark", lookHat: "none", lookCloak: "none"}, // prettier-ignore
        form = Vue.reactive({fields, hasFieldsChanged: false}),
        app = Vue.createApp({render: () => Vue.h(Vue.resolveComponent("m-three-figure"), {form})})
    app.use(Quasar)
    for (const name in parts) app.component(name, parts[name])
    const {$el} = app.mount("#app"),
        host = $el.parentNode,
        states = []
    const state = async change => {
        change()
        await Vue.nextTick()
        await Vue.nextTick()
        states.push([form.fields.lookHow, !!host.querySelector(".m-three-view"), /another way/.test(host.innerText)].join())
    }
    await state(() => {})
    // the form took what was saved, which is nothing they chose; then they choose, and choose chance again
    await state(() => (form.fields.lookHat = "cap"))
    await state(() => (Object.assign(form, {hasFieldsChanged: true}).fields.lookHat = "beret"))
    await state(() => (form.fields.lookHow = "chance"))
    app.unmount()

    const js = at.replace("pure/", ""),
                [{THREE}, {figureMaker}, {LIMITS, PeopleStage}, {People}] = await Promise.all(["kit", "figures", "people-stage", "pure/people"].map(name => import(js + name + ".mjs"))) // prettier-ignore
    const camera = new THREE.PerspectiveCamera(36, 1.6, 0.5, 700),
        world = {scene: new THREE.Scene(), material: new THREE.MeshLambertMaterial(), camera, spent: null},
        make = await figureMaker(world),
        stage = PeopleStage.make(world, make),
        people = new People(),
        ids = ["a", "b", "c", "d", "e", "f"],
        presence = {at: id => ({x: ids.indexOf(id), z: 0, turn: 0, gait: 0})},
        place = "three/street",
        bodies = () => [...stage.stands.values()].filter(({figure}) => figure)
    camera.position.set(2, 8, 12)
    camera.lookAt(2, 0, 0)
    camera.updateMatrixWorld()
    let now = 1000
    const update = limits => stage.update(presence, (now += 1000), "high", {people, limits})
    people.hear({type: "joined", place, me: "ME", shown: true, people: ids.map(id => ({id, figure: {body: "coat"}}))}, 0)
    people.hear({type: "snap", place, at: ids.map(id => [id])}, 0)
    update(LIMITS.street)
    const drawn = [bodies().length, world.extra.calls]
    // the place itself takes all but four calls of what a room may
    world.spent = {calls: 116, triangles: 40000}
    update(LIMITS.room)
    drawn.push(bodies().length, world.extra.calls)
    // a visitor from outside among them, and the person themselves one: each has the tag over the head, which costs no call, and nobody else has
    people.hear({type: "joined", place, me: "ME", shown: true, outside: true, people: ids.map(id => ({id, outside: id === "b", figure: {body: "coat"}}))}, 0) // prettier-ignore
    people.hear({type: "snap", place, at: ids.map(id => [id])}, 0)
    stage.update(presence, (now += 1000), "high", {people, limits: LIMITS.room, person: {at: [30, 4], heading: 0, isStanding: true}}) // prettier-ignore
    const {positions} = stage.crowd.throng.drawn.get("shape visitor") || {positions: []},
        highs = Array.from(positions).filter((_, at) => at % 3 === 1),
        tags = [stage.tags(people, {at: [30, 4]}).map(({what, x, z}) => [what, x, z].join(" ")), world.extra.calls, Math.min(...highs) > 1.6, Math.max(...highs) < 2.5] // prettier-ignore
    const bones = []
    for (const {figure} of bodies()) figure.group.traverse(({skeleton}) => skeleton && bones.push(skeleton.computeBoneTexture()))
    const had = bones.every(({boneTexture}) => boneTexture)
    people.hear({type: "people", place, in: [], out: ids}, 0)
    update(LIMITS.room)
    const left = [bones.length, had, bones.some(({boneTexture}) => boneTexture), stage.group.children.length, world.extra.calls]
    stage.dispose()
    make.dispose()
    return {states, drawn, tags, left, own: await ownBodies(js, world, figureMaker)}

    /** A look's own body, near by on the bones of the kit and far off in the crowd; and one with a bone that nobody has, which is told, and Millrace's is drawn. */
    async function ownBodies(js, world, figureMaker) {
        const [{BODY}, {BONES}, {Throng}] = await Promise.all([js + "../../../test/client/BoxPack", js + "pure/figures", js + "pure/crowd"].map(name => import(name + ".mjs"))), // prettier-ignore
            told = [],
            themeOf = coat => ({
                find: (slot, id) => (slot === "body" && id === "coat" ? coat : undefined),
                report: what => told.push(what)
            }),
            seen = []
        let bones = null
        for (const theme of [null, themeOf(BODY), themeOf({bones: {...BODY.bones, tail: () => {}}})]) {
            const make = await figureMaker(world, theme),
                look = make.lookOf({body: "coat"}, "somebody"),
                {group} = make(look),
                [body] = group.children.flatMap(child => [child, ...child.children]).filter(({isSkinnedMesh}) => isSkinnedMesh),
                {skinIndex, position} = body.geometry.attributes
            bones = body.skeleton.bones.map(({name}) => name.replace(/\W/g, "")).sort()
            const throng = new Throng(theme)
            throng.begin()
            throng.person({x: 0, z: 0, heading: 0, gait: 0, phase: 0, look})
            seen.push({corners: position.count, on: new Set(Array.from(skinIndex.array).filter((_, at) => at % 4 === 0)).size, far: throng.vertices}) // prettier-ignore
            make.dispose()
        }
        const [millrace, own, faulty] = seen
        return {own, isAsMillrace: JSON.stringify(faulty) === JSON.stringify(millrace), isAnother: own.corners !== millrace.corners && own.far !== millrace.far, told, unknown: BONES.filter(name => !bones.includes(name)), left: bones.filter(name => !BONES.includes(name))} // prettier-ignore
    }
}
