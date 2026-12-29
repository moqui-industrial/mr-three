// A picture of m-three-view as it is painted (docs/Viewers.md), in a page of its own with no server: a box in its true proportion to the pixel, the
// same on paper as on the screen, what a pointer, a finger, the wheel and the keys do with it, and that nothing is left of a viewer that
// is gone. What is reckoned and when a picture is not there is client/BoxViewer.spec's.
//   target/debug/moqui test-client mr-three --acceptance --offline --spec BoxPictures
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
        for (const src of [
            "/libs/vue/vue.runtime.global.prod.js",
            "/libs/quasar/quasar.umd.prod.js",
            "/js/MoquiLib.js",
            "/js/MoquiL10n.js"
        ])
            page.addScript(src)
        page.addScript("/files/component/mr-three/test/client/ViewerPage.js")
        page.addScript(AT + "js/three-view.js")
        page.addScript(AT + "js/three-boot.js")
    }
})

const AT = "/files/component/mr-three/screen/threestatic/"
let page = null
const inPage = (body, args) => page.evaluate(body, args)

const box = (id, size, more) => Object.assign({id, label: "Box " + id, size, sizeText: "", note: ""}, more)
const viewOf = (items, more) =>
    JSON.stringify(Object.assign({preset: "box", title: "Boxes", items, reference: null, more: 0}, more))
const MIXED = [box("tiny", [0.01, 0.01, 0.01]), box("long", [12.2, 2.44, 2.6]), box("carton", [0.3048, 0.2286, 0.1524])]
const PERSON = {reference: {height: 1.7, label: "A person"}}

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
