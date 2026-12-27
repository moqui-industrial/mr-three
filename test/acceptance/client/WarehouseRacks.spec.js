// The racks viewer in the live client: a Warehouse administrator opens the Locations tab of the demo warehouse and reads which
// aisle is full before any picture, finds a location by typing, reads what is there and follows its two links, and goes to its stock
// by Enter and by a double click; colors the bins by holds, turns to the 3D picture, which comes with three.js only then, and finds
// that choice again on the next visit; and someone who may only read Warehouse has it on a phone in dark mode, with no picks, no
// counts and no form to edit. What is reckoned and drawn is RackViewer's, and what the service makes of the records is RackView's.
// With --param shots=true it saves a picture of each step.
// hemp: mr-three:scenario/FindFullAisle
const LOCATIONS = "/qapps/Warehouse/Locations/FacilityDetail/Locations?facilityId=ZIRET_WH"
// the one the demo data has on hold after a leak, in the aisle that is nearly full
const LEAKED = "0103020201"
let page = null
let phone = null
spec({
    timeout: 60,
    setupSpec() {
        page = browser.newPage({user: "warehouse.admin", viewport: {width: 1280, height: 1100}, timeout: 30})
        phone = browser.newPage({user: "warehouse.read", viewport: {width: 375, height: 812}, timeout: 30})
        for (const one of [page, phone]) one.allowProblems(/userPhoto\?userId=/)
    }
})

function shot(on, name) {
    if (params.shots) on.screenshot(name)
}
const viewer = on => on.locator(".m-three-view")
function stands(on) {
    viewer(on).waitFor()
    on.locator(".m-rack-find").waitFor()
    viewer(on).evaluate(node => node.scrollIntoView({block: "start"}))
}
const facts = on => on.locator(".m-rack-facts").text()
// what a page asked for of the engine that draws
const engine = on =>
    on.evaluate(() =>
        performance
            .getEntriesByType("resource")
            .map(({name}) => new URL(name).pathname)
            .filter(path => /^\/threestatic\/.*(\/viewer\.mjs|\/libs\/.*|\/kits\/.*)$/.test(path))
    )
// the 3D picture stands still, and so many of its pixels are of something
const drawn = on =>
    on.waitFor(async () => {
        const canvas = document.querySelector("canvas.m-three-view-canvas")
        if (!canvas || document.querySelector(".m-three-view-wait")) return null
        const read = () => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data
        const first = read()
        await new Promise(done => setTimeout(done, 400))
        const data = read()
        let solid = 0
        for (let at = 3; at < data.length; at += 4) {
            if (data[at] !== first[at] || data[at - 3] !== first[at - 3]) return null
            if (data[at] > 250) solid++
        }
        return solid > 2000 ? solid : null
    })
function find(on, text) {
    const field = on.getByLabel("Find a location")
    field.click()
    field.fill(text)
    on.getByRole("option").first().waitFor()
    on.waitFor(() => document.querySelector(".q-manual-focusable--focused"))
    field.press("Enter")
    on.waitFor(() => document.querySelector(".m-rack-facts strong"))
}

feature("the text says which aisle is full, and the 2D picture needs no three.js", {
    when() {
        const {status} = page.goto(LOCATIONS)
        stands(page)
        page.evaluate(() => scrollTo(0, 0))
        shot(page, "locations")
        viewer(page).evaluate(node => node.scrollIntoView({block: "start"}))
        shot(page, "racks")
        return {status, said: page.locator("#RackSummary").text(), engine: engine(page), text: page.text()}
    },
    then({status, said, engine, text}) {
        status == 200
        // the list for the outputs with no picture is not here
        !text.includes("Locations on hold or with open work")
        said.startsWith("Full: Area 01 · Aisle 03 (")
        assert.deepEqual(engine, [])
        page.locator(".m-rack-front").text().startsWith("Area 01 · Aisle 03 from the front")
    }
})

feature("a location is found by typing, its facts are written, and its links lead to its stock and its form", {
    when() {
        find(page, "03 02 02 01")
        shot(page, "found")
        const found = {
            facts: facts(page),
            said: page.locator(".m-three-view-said").text(),
            pressed: page.locator(`[data-bin="${LEAKED}"]`).attribute("aria-pressed")
        }
        page.locator(".m-rack-facts").getByRole("link", {name: "Edit"}).click()
        page.getByRole("dialog").waitFor()
        const form = page.getByRole("dialog").text()
        shot(page, "edit")
        page.goto(LOCATIONS)
        stands(page)
        find(page, LEAKED)
        page.locator(".m-rack-facts").getByRole("link", {name: "Stock here"}).click()
        page.waitFor(() => location.pathname.endsWith("/Inventory/Assets"))
        page.getByText("Rack demo carton").first().waitFor()
        shot(page, "stock")
        return {...found, form, address: page.url()}
    },
    then({facts, said, pressed, form, address}) {
        facts.startsWith(LEAKED)
        ;["Section 02, level 02, position 01", "24 on hand, all of it on hold", "100% in use, 24 of 24 ea"].every(
            text => facts.includes(text) && said.includes(text)
        )
        pressed == "true"
        form.includes(LEAKED)
        address.includes("locationSeqId=" + LEAKED)
    }
})

feature("Enter on the location that was found, and a double click on one in the picture, open its stock", {
    when() {
        const opened = () => {
            page.waitFor(() => location.pathname.endsWith("/Inventory/Assets") && /[?&]locationSeqId=/.test(location.search))
            return new RegExp("[?&]locationSeqId=([^&]*)").exec(page.url())[1]
        }
        page.goto(LOCATIONS)
        stands(page)
        find(page, LEAKED)
        page.keyboard.press("Enter")
        const byKey = opened()
        page.goto(LOCATIONS)
        stands(page)
        // both clicks at once, as a finger or a mouse gives them
        const meant = page.evaluate(() => {
            const [, bin] = document.querySelectorAll(".m-rack-bin"),
                {left, top} = bin.getBoundingClientRect()
            for (const detail of [1, 2])
                bin.dispatchEvent(
                    new MouseEvent("click", {bubbles: true, cancelable: true, detail, clientX: left + 5, clientY: top + 5})
                )
            return bin.dataset.bin
        })
        return {byKey, byClicks: opened(), meant}
    },
    then({byKey, byClicks, meant}) {
        byKey == LEAKED
        byClicks == meant
    }
})

feature("the 3D picture comes with its switch, keeps what was chosen, and is what the next visit starts with", {
    when() {
        page.goto(LOCATIONS)
        stands(page)
        find(page, LEAKED)
        page.getByRole("button", {name: "Holds", exact: true}).click()
        shot(page, "holds")
        const flat = engine(page).length
        page.getByRole("button", {name: "3D", exact: true}).click()
        const near = drawn(page)
        shot(page, "holds-3d-near")
        const kept = facts(page)
        page.getByRole("button", {name: "Whole view"}).click()
        const whole = drawn(page)
        shot(page, "holds-3d")
        page.getByRole("button", {name: "Open work", exact: true}).click()
        drawn(page)
        shot(page, "work-3d")
        page.getByRole("button", {name: "Stock", exact: true}).click()
        page.goto(LOCATIONS)
        stands(page)
        const again = drawn(page)
        shot(page, "stock-3d")
        return {flat, engine: engine(page), near, whole, again, kept}
    },
    then({flat, engine, near, whole, again, kept}) {
        flat == 0
        engine.some(path => path.endsWith("/viewer.mjs"))
        near > 2000 && whole > 2000 && again > 2000
        kept.startsWith(LEAKED)
    }
})

feature("a reader on a phone in dark mode has all of it in the width of the screen, without picks, counts or a form", {
    when() {
        phone.goto(LOCATIONS)
        phone.evaluate(() => moqui.webrootVue.setPreference("QUASAR_DARK", "true"))
        phone.waitFor(() => document.body.classList.contains("body--dark"))
        stands(phone)
        shot(phone, "phone-dark")
        find(phone, LEAKED)
        shot(phone, "phone-dark-found")
        const text = viewer(phone).text()
        const wide = phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        phone.getByRole("button", {name: "3D", exact: true}).click()
        drawn(phone)
        viewer(phone).evaluate(node => node.scrollIntoView({block: "start"}))
        shot(phone, "phone-dark-3d")
        phone.evaluate(() => scrollTo(0, 0))
        shot(phone, "phone-dark-top")
        return {text, wide, facts: facts(phone), box: phone.locator("canvas.m-three-view-canvas").boundingBox()}
    },
    then({text, wide, facts, box}) {
        wide <= 0
        box.x >= 0 && box.x + box.width <= 375
        !text.includes("Open work")
        facts.includes("24 on hand, all of it on hold")
        ;["Edit", "picks", "counts", "open work"].every(word => !facts.includes(word))
    }
})
