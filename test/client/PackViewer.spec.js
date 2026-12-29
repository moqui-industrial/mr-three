// The packing preset of m-three-view (docs/Viewers.md) in a page of its own, with Vue and Quasar and no server: where the pieces
// stand, what of them is seen, and the steps in words with the picture at each. What the plan is made of is PackView's.
// hemp: mr-three:scenario/PlanPacking
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 1000, height: 900}})
        // the engine asks for its library and its kits at the addresses of a server
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head>` +
                `<body style="margin: 0; overflow-y: scroll; background: #fff; color: #000"><div id="app"></div></body></html>`
        )
        for (const src of [
            "/libs/vue/vue.runtime.global.prod.js",
            "/libs/quasar/quasar.umd.prod.js",
            "/js/MoquiLib.js",
            "/js/MoquiL10n.js"
        ])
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
                window.until = async test => {
                    for (let at = 0; at < 1600 && !test(); at++) await new Promise(done => setTimeout(done))
                    return !!test()
                }
                // mounts a viewer in place of the one there
                let app = null
                window.mount = async view => {
                    if (app) app.unmount()
                    app = Vue.createApp({
                        render: () => Vue.h(Vue.resolveComponent("m-three-view"), {ref: "viewer", view, height: "300px"})
                    })
                    app.use(Quasar)
                    for (const name in parts) app.component(name, parts[name])
                    window.viewer = app.mount("#app").$refs.viewer
                    await until(() => viewer.panel && viewer.phase !== "loading")
                }
                window.words = () =>
                    ["number", "name", "line"].flatMap(name =>
                        [...document.querySelectorAll(".m-pack-" + name)].map(part => part.textContent.trim())
                    )
                window.press = async name => {
                    const {frames} = viewer.picture
                    const button = [...document.querySelectorAll(".m-pack-ways button")].find(one =>
                        one.textContent.includes(name)
                    )
                    button.focus()
                    button.click()
                    await until(() => viewer.picture.frames > frames && !viewer.picture.request)
                }
                // the button the keyboard is on, and whether it leads anywhere
                window.focused = () => {
                    const button = document.activeElement.closest("button")
                    return (
                        button &&
                        [button.querySelector(".block").textContent, button.getAttribute("aria-disabled")].join(" ").trim()
                    )
                }
                // the lit edges of the scene
                window.lit = () => {
                    const {
                        edges: {count, instanceColor}
                    } = viewer.picture.preset
                    return Array.from({length: count}, (_, at) => instanceColor.array.slice(at * 3, at * 3 + 3)).filter(
                        ([red, , blue]) => red > 0.9 && blue < 0.1
                    ).length
                }
                // nobody looks at a pixel: nothing is painted, which in software takes long the first time with each shader
                for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"])
                    WebGL2RenderingContext.prototype[name] = () => {}
            },
            {at: AT}
        )
        page.addScript(AT + "js/three-view.js")
        page.addScript(AT + "js/three-boot.js")
    }
})

const AT = "/files/component/mr-three/screen/threestatic/"
let page = null
const piece = (label, at, size, more) => ({label, sizeText: "some size", at, size, where: "On the bottom", turn: "", ...more})
// a printer and a mat behind it, a lamp on both, and a book before them
const ITEMS = [
    piece("Printer", [0, 0, 0], [0.2, 0.2, 0.1], {turn: "flat, long side left to right"}),
    piece("Mat", [0.2, 0, 0], [0.2, 0.2, 0.1]),
    piece("Book", [0, 0.2, 0], [0.3, 0.1, 0.05]),
    piece("Mat", [0.1, 0, 0.1], [0.2, 0.2, 0.1], {where: "On top of 1, 2"})
]
const viewOf = more =>
    JSON.stringify({
        preset: "packing",
        title: "Steps",
        key: "S1",
        count: 5,
        box: {label: "Carton", size: [0.4, 0.3, 0.25]},
        items: ITEMS,
        ...more
    })

feature(
    "the pieces stand in the box as they are placed, and a hidden one has no number; the steps go one by one with words, picture and keyboard, stay for the same plan, and need no picture",
    {
        when() {
            const stood = page.evaluate(
                async ({at, view}) => {
                    const {fit, projector} = await import(at + "orbit.mjs")
                    const {cornersOf} = await import(at + "box-view.mjs")
                    const {LOOK, edgesOf, facesOf, openBox, shownAt, standPieces} = await import(at + "packing.mjs")
                    const {box, blocks} = standPieces({
                        box: view.box,
                        items: view.items.map((item, id) => ({...item, id, step: id + 1}))
                    })
                    const {positions, indices} = openBox(box)
                    const middle = [0, 1, 2].map(axis => box.max[axis] / 2)
                    // the walls whose front is toward the middle of the box
                    let inward = 0
                    for (let at = 0; at < indices.length; at += 3) {
                        const [a, b, c] = [0, 1, 2].map(one => [0, 1, 2].map(axis => positions[indices[at + one] * 3 + axis]))
                        const [u, v] = [b, c].map(point => point.map((value, axis) => value - a[axis]))
                        const normal = [0, 1, 2].map(
                            axis => u[(axis + 1) % 3] * v[(axis + 2) % 3] - u[(axis + 2) % 3] * v[(axis + 1) % 3]
                        )
                        if (normal.reduce((sum, value, axis) => sum + value * (middle[axis] - a[axis]), 0) > 0) inward++
                    }
                    const rooms = [340, 1200].map(width => {
                        const frame = {width, height: 360}
                        const to = projector(fit(cornersOf(box), LOOK, frame, {left: 14, right: 14, top: 30, bottom: 26}), frame)
                        return cornersOf(box)
                            .map(to)
                            .every(({x, y}) => x > 13 && x < width - 13 && y > 29 && y < 335)
                    })
                    const camera = fit(cornersOf(box), LOOK, {width: 600, height: 360}, {left: 0, right: 0, top: 0, bottom: 0})
                    const buried = [...blocks, {step: 5, min: [0, 0.1, 0], max: [0.4, 0.25, 0.3]}]
                    // a low bar with blocks on the middle of its top, before it and at its right end, seen on both sides of the first
                    const bar = {min: [0, 0, 0], max: [0.4, 0.03, 0.1]}
                    const around = [
                        {min: [0.1, 0.03, 0], max: [0.3, 0.05, 0.1]},
                        {min: [0, 0, 0.1], max: [0.4, 0.03, 0.2]},
                        {min: [0.4, 0, 0], max: [0.5, 0.03, 0.1]}
                    ]
                    return {
                        inward: [inward, indices.length / 3],
                        rooms,
                        blocks: blocks.map(({min, max, color}) => [min, max, color === blocks[1].color]),
                        seen: [1, 2, 3, 4].map(
                            step => shownAt(blocks, step).length === step && !!facesOf(shownAt(blocks, step), camera)[step - 1]
                        ),
                        hidden: facesOf(buried, camera).map(face => !face),
                        beside: facesOf([bar, ...around], camera)[0],
                        edges: edgesOf(blocks[0], 0.002).length
                    }
                },
                {at: AT + "js/pure/", view: JSON.parse(viewOf())}
            )
            const stepped = page.evaluate(
                async ({base, view, other, bad, single}) => {
                    const said = []
                    const tell = () => said.push(viewer.said)
                    await mount(view)
                    const whole = {words: words(), lit: lit()}
                    await press("Start")
                    const first = {words: words(), lit: lit(), focused: focused()}
                    tell()
                    // from here on: its style, which came with it, had its effect on the picture's size
                    const {at} = viewer.picture
                    await press("Next")
                    tell()
                    // the number's circle grows with a longer word of another language
                    const circle = document.querySelector(".m-pack-number"),
                        [round, word] = [circle.offsetWidth === circle.offsetHeight, circle.lastChild.textContent]
                    circle.lastChild.textContent = "Arbeitsschritte"
                    const holds = [round, circle.offsetWidth > circle.lastChild.offsetWidth]
                    circle.lastChild.textContent = word
                    const {frames} = viewer.picture
                    // a picture that woke itself is drawn in the next frame, before these are done
                    for (let at = 0; at < 2; at++) await new Promise(requestAnimationFrame)
                    const still = viewer.picture.frames === frames && viewer.picture.at === at
                    // the page comes again after each scan, with the plan it had or with another
                    const {begin, read, wordsOf} = await import(base + "js/panels/packing.mjs")
                    const stepOf = view => begin(read(JSON.parse(view)), {}).step
                    const [kept, others] = [stepOf(view), stepOf(other)]
                    const nothing = read(JSON.parse(bad))
                    const {of, name} = wordsOf(read(JSON.parse(single)), 2)
                    // at either end the button that was pressed keeps the keyboard, though it leads nowhere
                    await press("Back")
                    const ends = [focused()]
                    viewer.set({step: 4})
                    await Vue.nextTick()
                    await press("Next")
                    ends.push(focused(), words()[0])
                    viewer.set({step: 2})
                    await Vue.nextTick()
                    viewer.failed(new Error("no picture for this check"))
                    await Vue.nextTick()
                    const failed = {words: words(), text: document.querySelector(".m-three-view-plain").innerText}
                    return {whole, first, said, still, kept, others, nothing, ends, one: [of, name], failed, holds}
                },
                {
                    base: AT,
                    view: viewOf(),
                    other: viewOf({key: "S2"}),
                    bad: viewOf({items: [...ITEMS.slice(0, 2), piece("Lost", [0, null, 0], [1, 1, 1])]}),
                    single: viewOf({count: 1, items: ITEMS.slice(0, 1)})
                }
            )
            return {...stood, ...stepped}
        },
        then({
            inward,
            rooms,
            blocks,
            seen,
            hidden,
            beside,
            edges,
            whole,
            first,
            said,
            still,
            kept,
            others,
            nothing,
            ends,
            one,
            failed,
            holds
        }) {
            assert.deepEqual(inward, [10, 10])
            assert.deepEqual(rooms, [true, true])
            const near = (a, b) => a.every((value, axis) => Math.abs(value - b[axis]) < 1e-9)
            // the lamp's place: along the length, up, and from the back
            near(blocks[3][0], [0.1, 0.1, 0]) == true
            near(blocks[3][1], [0.3, 0.2, 0.2]) == true
            near(blocks[2][0], [0, 0, 0.2]) == true
            // two of one product have one color
            assert.deepEqual(
                blocks.map(([, , same]) => same),
                [false, true, false, true]
            )
            assert.deepEqual(seen, [true, true, true, true])
            // under and behind the last one all are hidden but for the book's front
            hidden[4] == false
            hidden[3] == true
            // the bar has its number on its top, beside what covers the middle
            beside[1] == 0.03
            beside[0] < 0.1 || beside[0] > 0.3
            edges == 12

            assert.deepEqual(holds, [true, true])
            assert.deepEqual(whole.words, ["4steps", "4 of 5 pieces in the box", "Go through the steps from the first one."])
            assert.deepEqual(first.words, ["1of 4", "Printer some size", "On the bottom", "Flat, long side left to right"])
            whole.lit == 0
            first.lit == 12
            first.focused == "Next"
            assert.deepEqual(ends, ["Back true", "Next true", "4steps"])
            assert.deepEqual(one, ["step", "The piece is in the box"])
            assert.deepEqual(said, [
                "Step 1. Printer. some size. On the bottom. Flat, long side left to right",
                "Step 2. Mat. some size. On the bottom"
            ])
            // drawn once for a step, from where one looked before
            still == true
            kept == 2
            others == 5
            // a step left out would make those after it wrong
            nothing == null
            assert.deepEqual(failed, {
                words: ["2of 4", "Mat some size", "On the bottom"],
                text: "The picture cannot be drawn here."
            })
        }
    }
)
