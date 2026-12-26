// The box type viewer in the live client (plan/impl-initial.md P1 "Usable when"): a Warehouse administrator comes to Warehouse ›
// Locations › Box types from a page that loaded nothing 3D, sees the box types to scale beside a person, adds a type whose
// height is not recorded and reads that it is not, and chooses one for its three sizes; the terminal says the same of each
// type; and on a phone in dark mode the picture fits and its lines are light. What is reckoned and drawn is BoxViewer's, and
// what the service makes of a record is BoxView's. With --param shots=true it saves a picture of each step.
const BOX_TYPES = "/qapps/Warehouse/Locations/BoxTypes"
// a record's text stays text, also where it looks like a template's expression
const FLAT = 'Flat "mailer" {{ 1 + 1 }}'
let page = null
let phone = null
spec({
    timeout: 60,
    setupSpec() {
        page = browser.newPage({user: "warehouse.admin", viewport: {width: 1280, height: 1000}, timeout: 30})
        phone = browser.newPage({user: "warehouse.pack", viewport: {width: 390, height: 844}, timeout: 30})
        for (const one of [page, phone]) one.allowProblems(/userPhoto\?userId=/)
    }
})

// waits for the picture to stand still with its boxes in it, and all of them (no one chosen) with the person, who comes a little
// later. Counts the pixels: the cardboard's, the person's blue dress's, and those of its lines and names, which are lighter than
// everything else in dark mode and darker in light mode
function drawn(on, chosen = false) {
    on.locator(".m-three-view").waitFor()
    on.locator(".m-three-view").evaluate(viewer => viewer.scrollIntoView({block: "center"}))
    return on.waitFor(
        async chosen => {
            const canvas = document.querySelector("canvas.m-three-view-canvas")
            if (!canvas || document.querySelector(".m-three-view-wait")) return null
            const read = () => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data
            const first = read()
            await new Promise(done => setTimeout(done, 400))
            const data = read()
            const seen = {cardboard: 0, dress: 0, light: 0, dark: 0}
            for (let at = 0; at < data.length; at += 4) {
                if (data[at] !== first[at] || data[at + 3] !== first[at + 3]) return null
                const [red, green, blue, alpha] = data.slice(at, at + 4)
                if (alpha < 250) continue
                if (red - blue > 60) seen.cardboard++
                if (blue - red > 25) seen.dress++
                if (Math.min(red, green, blue) > 250) seen.light++
                if (Math.max(red, green, blue) < 5) seen.dark++
            }
            return seen.cardboard && (chosen || seen.dress) ? seen : null
        },
        {arg: chosen}
    )
}
const items = on =>
    on.evaluate(() =>
        [...document.querySelectorAll(".m-three-view-items > li")].map(item =>
            [...item.querySelectorAll("span")].map(part => part.innerText)
        )
    )
// what a page asked for of the engine: a module, three.js, a kit or the viewer's style
const loaded = on =>
    on.evaluate(() =>
        performance
            .getEntriesByType("resource")
            .map(({name}) => new URL(name).pathname)
            .filter(path => /^\/threestatic\/.*(\.mjs|\/libs\/.*|\/kits\/.*|three-view\.css)$/.test(path))
    )
function shot(on, name) {
    if (params.shots) on.screenshot(name)
}

feature("another Warehouse page loads nothing 3D, and Box types draws its types beside a person", {
    when() {
        const {status} = page.goto("/qapps/Warehouse/Locations/Facilities")
        const before = loaded(page)
        page.getByRole("tab", {name: "Box types", exact: true}).click()
        const seen = drawn(page)
        shot(page, "box-types")
        return {status, before, after: loaded(page), seen, shown: items(page)}
    },
    then({status, before, after, seen, shown}) {
        status == 200
        assert.deepEqual(before, [])
        after.some(path => path.endsWith("/viewer.mjs"))
        // a picture, and not a few pixels of one
        seen.cardboard > 2000
        seen.dress > 1000
        assert.deepEqual(
            shown.find(([name]) => name === "Small carton"),
            ["Small carton", "12 × 9 × 6 in", "30.5 × 22.9 × 15.2 cm · 10.6 L"]
        )
    }
})

feature("a box type added without a height is in the text, which says so, and is no box to choose", {
    when() {
        page.getByRole("button", {name: "New box type", exact: true}).click()
        const dialog = page.getByRole("dialog")
        for (const [label, value] of [
            ["Description", FLAT],
            ["Length", "14"],
            ["Width", "10"]
        ])
            dialog.getByLabel(label, {exact: true}).fill(value)
        dialog.getByRole("button", {name: "Save box type", exact: true}).click()
        page.waitFor(name => (document.querySelector(".m-three-view")?.innerText || "").includes(name), {arg: FLAT})
        drawn(page)
        shot(page, "no-height")
        return {shown: items(page)}
    },
    then({shown}) {
        assert.deepEqual(
            shown.find(([name]) => name === FLAT),
            [FLAT, "14 × 10 × ? in", "No height recorded"]
        )
        page.locator(".m-three-view").getByRole("button", {name: FLAT}).count() == 0
    }
})

feature("choosing a box type writes its three sizes in the picture, and choosing it again shows all", {
    when() {
        page.evaluate(() => {
            window.written = []
            const {fillText} = CanvasRenderingContext2D.prototype
            CanvasRenderingContext2D.prototype.fillText = function (text, ...at) {
                written.push(text)
                return fillText.call(this, text, ...at)
            }
        })
        const carton = page.locator(".m-three-view").getByRole("button", {name: /^Small carton/})
        const choose = chosen => {
            page.evaluate(() => (written.length = 0))
            carton.click()
            const seen = drawn(page, chosen)
            return {seen, pressed: carton.attribute("aria-pressed"), written: page.evaluate(() => [...new Set(written)])}
        }
        const one = choose(true)
        shot(page, "small-carton")
        return {one, all: choose(false)}
    },
    then({one, all}) {
        one.pressed == "true"
        ;["Small carton", "12 × 9 × 6 in", "12 in", "9 in", "6 in"].every(text => one.written.includes(text))
        all.pressed == "false"
        // nearer, the box is larger in the picture than among the others
        one.seen.cardboard > all.seen.cardboard
        all.written.includes("A person, 1.7 m tall")
        !all.written.includes("12 in")
    }
})

feature("the terminal says the same of each box type", {
    when() {
        login("warehouse.admin")
        const textsOf = node =>
            Object.values(node || {}).flatMap(part => (part && typeof part === "object" ? textsOf(part) : [part]))
        const answer = http.get(BOX_TYPES.replace("/qapps/", "/apps/"), {params: {renderMode: "tui"}})
        return {status: answer.status, texts: textsOf(answer.json()), shown: items(page)}
    },
    then({status, texts, shown}) {
        status == 200
        shown.length > 5
        assert.deepEqual(
            shown.map(facts => facts.join(" · ")).filter(line => !texts.includes(line)),
            []
        )
    }
})

feature("on a phone in dark mode the picture fits the screen, and its lines and names are light", {
    when() {
        phone.goto(BOX_TYPES)
        phone.evaluate(() => moqui.webrootVue.setPreference("QUASAR_DARK", "true"))
        phone.waitFor(() => document.body.classList.contains("body--dark"))
        const seen = drawn(phone)
        shot(phone, "phone-dark")
        const box = phone.locator("canvas.m-three-view-canvas").boundingBox()
        phone
            .locator(".m-three-view")
            .getByRole("button", {name: /^Medium carton/})
            .click()
        const one = drawn(phone, true)
        shot(phone, "phone-dark-one")
        return {seen, one, box, wide: phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)}
    },
    then({seen, one, box, wide}) {
        wide <= 0
        box.x >= 0
        box.x + box.width <= 390
        seen.light > 200
        one.light > 200
        seen.dark == 0
    }
})
