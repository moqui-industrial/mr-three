// m-three-view with its box and product presets (docs/Viewers.md) in a page of its own, with Vue and Quasar and no server: what is
// reckoned (js/pure), what is drawn, and the text that stands when nothing can be. A step into the page and a picture both take their
// time here, so a feature does all it can on one.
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
                // a user who may enter the village, on another page of it (js/three-boot.js)
                const config = Object.assign(document.createElement("script"), {type: "application/json", id: "moqui-config"})
                config.textContent = JSON.stringify({three: {base: "/none/", world: true}})
                document.body.append(config)
                moqui.webrootVue = {addUrlListener() {}, currentLinkUrl: "/qapps/village/Viewers"}
                const parts = {}
                moqui.qvt = {registerLate: (name, part) => (parts[name] = part)}
                window.warned = []
                console.warn = (...words) => warned.push(words.join(" "))
                window.wait = time => new Promise(done => setTimeout(done, time))
                // a frame of the page's, in which a picture that woke itself is drawn before this is done
                const frame = window.requestAnimationFrame
                window.nextFrame = () => new Promise(done => frame(done))
                // the camera takes a quarter of a second for a way: on the clock of its frames that is a tenth of it here
                window.requestAnimationFrame = call => frame(now => call(now * 10))
                // until its end() what is drawn is counted, not painted: in software the first time with each shader is what takes long
                window.unpainted = () => {
                    const {prototype} = WebGL2RenderingContext,
                        names = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"],
                        kept = names.map(name => prototype[name]),
                        counted = {calls: 0, end: () => names.forEach((name, at) => (prototype[name] = kept[at]))}
                    for (const name of names) prototype[name] = () => void counted.calls++
                    return counted
                }
                window.until = async test => {
                    for (let at = 0; at < 1600 && !test(); at++) await wait(5)
                    return !!test()
                }
                // mounts viewers in place of those there: each as {el, view (the component), picture}
                let app = null
                window.leave = () => (app && app.unmount(), (app = null))
                // a viewer is given its view, or with an address the url of one
                window.mount = async (...views) => {
                    leave()
                    app = Vue.createApp({
                        data: () => ({views}),
                        render() {
                            const viewer = Vue.resolveComponent("m-three-view")
                            const given = view => (view.startsWith("/") ? {url: view} : {view})
                            return this.views.map((view, at) =>
                                Vue.h(viewer, {key: at, ref: "view" + at, height: "300px", ...given(view)})
                            )
                        }
                    })
                    app.use(Quasar)
                    for (const name in parts) app.component(name, parts[name])
                    window.root = app.mount("#app")
                    const all = views.map((_, at) => root.$refs["view" + at])
                    const settled = view =>
                        view.phase === "failed" ||
                        (!view.asking && view.panel && view.phase === (view.pictured ? "drawn" : "text"))
                    await until(() => all.every(settled))
                    window.shown = all.map(view => ({el: view.$el, view, root, picture: view.picture}))
                    return shown
                }
            },
            {at: AT}
        )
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

feature(
    "the picture has a box's true proportion, on paper too, moves to a chosen box, draws nothing at rest, and turns under a finger that goes sideways",
    {
        when() {
            return inPage(
                async ({view, other}) => {
                    // what the browser says of paper, as it would without a beforeprint
                    const sheet = Object.assign(new EventTarget(), {matches: false}),
                        media = window.matchMedia
                    window.matchMedia = query => (query === "print" ? sheet : media.call(window, query))
                    const [{el, view: component, picture}, two] = await mount(view, other)
                    window.matchMedia = media
                    await until(() => two.picture.frames && picture.frames && picture.preset.figure && !picture.request)
                    const shared = picture.renderer === two.picture.renderer
                    // the person's lowest and highest point in the scene
                    const {figure} = picture.preset
                    const heights = figure.geometry.attributes.position.array
                        .filter((_, at) => at % 3 === 1)
                        .reduce(([low, high], y) => [Math.min(low, y), Math.max(high, y)], [Infinity, -Infinity])
                        .map(y => figure.position.y + y * figure.scale.y)
                    const before = picture.frames
                    await nextFrame()
                    await nextFrame()
                    const rest = picture.frames - before
                    const buttons = [...el.querySelectorAll("button.m-three-view-item")]
                    buttons[1].click()
                    const isThere = await until(
                        () => component.selected === "b" && picture.at === picture.goal && !picture.request
                    )
                    const chosen = [isThere, ...buttons.map(button => button.getAttribute("aria-pressed"))].join()
                    // look at its front from straight ahead, where it is a plain rectangle, and measure the cardboard
                    picture.turnBy(-picture.way.yaw, -9, true)
                    await until(() => !picture.request)
                    const {canvas} = picture
                    const cardboard = () => {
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
                        return [right - left, bottom - top]
                    }
                    const [wide, high] = cardboard()
                    // both pictures for paper and for the screen again, in a dark theme, by either thing a browser says of it
                    document.body.style.cssText = "--m-text:#eee; background:#111"
                    await until(() => picture.ink?.color === "rgb(238, 238, 238)" && !picture.request)
                    const looks = () => [
                        [canvas.width, two.picture.canvas.width, picture.ink.color, picture.ink.behind].join(" "),
                        cardboard()
                    ]
                    const printed = [looks()]
                    for (const say of [
                        is => dispatchEvent(new Event(is ? "beforeprint" : "afterprint")),
                        is => ((sheet.matches = is), sheet.dispatchEvent(new Event("change")))
                    ])
                        for (const is of [true, false]) {
                            say(is)
                            printed.push(looks())
                        }
                    document.body.style.cssText = ""
                    // and the style for paper, which does not pull it to the width of the sheet
                    const forPaper = [...document.styleSheets]
                        .filter(({href}) => /three-view\.css/.test(href))
                        .flatMap(({cssRules}) => [...cssRules])
                        .filter(({media}) => media?.mediaText === "print")
                    forPaper.forEach(({media}) => (media.mediaText = "all"))
                    const fits = [getComputedStyle(canvas).objectFit, canvas.clientWidth]
                    forPaper.forEach(({media}) => (media.mediaText = "print"))
                    const wheel = more => {
                        const event = new WheelEvent("wheel", {deltaY: 40, cancelable: true, bubbles: true, ...more})
                        canvas.dispatchEvent(event)
                        return event.defaultPrevented
                    }
                    const wheels = [wheel({}), wheel({ctrlKey: true})]
                    const {left: x, top: y} = canvas.getBoundingClientRect()
                    // how far the picture was turned and tilted by what a pointer did: [name, x, y, buttons]
                    const pointed = (pointerType, ...steps) => {
                        const {yaw, pitch} = picture.way
                        for (const [name, atX, atY, buttons = 1] of steps)
                            canvas.dispatchEvent(
                                new PointerEvent(name, {pointerId: 1, pointerType, buttons, clientX: x + atX, clientY: y + atY})
                            )
                        return [picture.way.yaw !== yaw, picture.way.pitch !== pitch]
                    }
                    const [down, up] = [
                        ["pointerdown", 200, 100],
                        ["pointerup", 0, 0, 0]
                    ]
                    const turned = {
                        upright: pointed(
                            "touch",
                            down,
                            ["pointermove", 202, 120],
                            ["pointermove", 204, 140],
                            ["pointercancel", 0, 0]
                        ),
                        sideways: pointed("touch", down, ["pointermove", 220, 102], ["pointermove", 240, 110], up),
                        // no drag outlives its button
                        let_go: pointed("mouse", down, ["pointermove", 240, 140, 0], ["pointermove", 260, 160, 0])
                    }
                    // a click on the chosen box, which fills the middle, takes the choice back
                    picture.select("b", true)
                    pointed("mouse", ["pointerdown", canvas.clientWidth / 2, canvas.clientHeight / 2], ["pointerup", 0, 0, 0])
                    const clicked = component.selected
                    component.select("b")
                    const key = name => {
                        const event = new KeyboardEvent("keydown", {key: name, cancelable: true, bubbles: true})
                        canvas.dispatchEvent(event)
                        return event.defaultPrevented
                    }
                    const escapes = [key("Escape"), component.selected, key("Escape")]
                    const {renderer} = picture
                    leave()
                    const late = picture.frames
                    picture.wake()
                    await nextFrame()
                    return {
                        ...{
                            rest,
                            heights,
                            chosen,
                            clicked,
                            wide,
                            high,
                            printed,
                            fits,
                            wheels,
                            escapes,
                            turned,
                            shared
                        },
                        left: renderer.pictures.size,
                        geometries: renderer.renderer.info.memory.geometries,
                        late: picture.frames - late,
                        size: renderer.canvas.width
                    }
                },
                {
                    view: viewOf([box("a", [0.4, 0.3, 0.2]), box("b", [0.6, 0.3, 0.2], {sizeText: "60 × 30 × 20 cm"})], PERSON),
                    other: viewOf([MIXED[2]])
                }
            )
        },
        then({
            rest,
            heights,
            chosen,
            clicked,
            wide,
            high,
            printed,
            fits,
            wheels,
            escapes,
            turned,
            shared,
            left,
            geometries,
            late,
            size
        }) {
            rest == 0
            Math.abs(heights[0]) < 1e-6
            Math.abs(heights[1] - 1.7) < 1e-6
            chosen == "true,false,true"
            clicked == ""
            wide > 300
            // the front is 60 by 20, to the pixel at each edge
            Math.abs(wide / high - 3) < 0.03
            // on paper it is black on white and has the width that the style gives it there, and then all is as it was
            const [screen, paper, back, ...again] = printed
            screen[0].endsWith(" rgb(238, 238, 238) rgb(17, 17, 17)")
            paper[0] == "1240 1240 rgb(0, 0, 0) rgb(255, 255, 255)"
            Math.abs(paper[1][0] / paper[1][1] - 3) < 0.03
            assert.deepEqual(back, screen)
            assert.deepEqual(again, [paper, back])
            assert.deepEqual(fits, ["contain", 620])
            // a plain wheel is the page's, and so is Esc once nothing is chosen
            assert.deepEqual(wheels, [false, true])
            assert.deepEqual(escapes, [true, "", false])
            assert.deepEqual(turned, {upright: [false, false], sideways: [true, true], let_go: [false, false]})
            // one renderer draws them, and an unmounted viewer leaves nothing in it but the person, who is kept for the page
            shared == true
            assert.deepEqual([left, geometries, late, size], [0, 1, 0, 1])
        }
    }
)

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

feature("what is not as agreed is left out, a view can come from an address, and a fault of a preset leaves the text", {
    when() {
        return inPage(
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
    },
    then({asked, texts, phases, kept, again, faulty, links}) {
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
