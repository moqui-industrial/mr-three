// The product size viewer in the live client (plan/impl-initial.md, P4): who may only read a product's dimensions is told which side is
// missing; a catalog editor adds the two that are, each in the tab's own dialog opened from where it is missing, and the product is
// drawn to scale beside a thing of about its size, then beside another they choose; the terminal says the same; and on a phone in dark
// mode a round product fits the screen. Which sides count and what is written is ProductView's, and what is drawn BoxViewer's. With
// --param shots=true it saves a picture of each step.
// hemp: mr-three:scenario/JudgeProductSize
const PAGE = "/qapps/Products/Products/Product360/Dimensions?productId="
let page = null
spec({
    timeout: 60,
    setupSpec() {
        page = open("catalog.edit", 1280, 1000)
    }
})

function open(user, width, height) {
    const page = browser.newPage({user, viewport: {width, height}, timeout: 30})
    page.allowProblems(/userPhoto\?userId=/)
    return page
}
function shot(on, name) {
    if (params.shots) on.screenshot(name, {fullPage: true})
}
const sidesOf = on =>
    on.waitFor(() => {
        const sides = document.querySelector("#ProductViewerSidesContainer")
        return sides ? sides.innerText.replace(/\s+/g, " ") : null
    })
// the picture once it stands still: what was written over it at its last drawing, and how many pixels are filled
function drawn(on) {
    on.waitFor(() => document.querySelector(".m-three-view canvas") && !document.querySelector(".m-three-view-wait"))
    return on.evaluate(async () => {
        const canvas = document.querySelector(".m-three-view canvas"),
            {fillText} = CanvasRenderingContext2D.prototype,
            written = new Set()
        canvas.scrollIntoView({block: "center"})
        CanvasRenderingContext2D.prototype.fillText = function (text, ...at) {
            written.add(text)
            return fillText.call(this, text, ...at)
        }
        // a change of the theme draws it again
        document.body.classList.toggle("three-test")
        await new Promise(done => setTimeout(done, 400))
        CanvasRenderingContext2D.prototype.fillText = fillText
        const {data} = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
        const solid = data.filter((part, at) => at % 4 === 3 && part > 250).length
        const text = document.querySelector(".m-three-view").innerText.replace(/\s+/g, " ")
        return {written: [...written].join(" | "), solid, text}
    })
}

feature("who may only read is told which sides are missing, and nothing 3D is loaded for that", {
    when() {
        const reader = open("catalog.reader", 1280, 1000)
        reader.goto(PAGE + "BOSS_PRD_OWN")
        const sides = sidesOf(reader)
        const loaded = reader.evaluate(
            () => performance.getEntriesByType("resource").filter(({name}) => /\.mjs/.test(name)).length
        )
        shot(reader, "reader")
        return {sides, loaded}
    },
    then({sides, loaded}) {
        assert.match(sides, /Width Not recorded Depth Not recorded Height 0.2 m/)
        assert.doesNotMatch(sides, /Add/)
        loaded == 0
    }
})

feature("an editor adds each missing side from where it is named, and the product stands beside a book, then beside a chair", {
    when() {
        page.goto(PAGE + "BOSS_PRD_OWN")
        const add = (side, value) => {
            sidesOf(page)
            page.getByRole("link", {name: new RegExp("Add " + side + "$")}).click()
            const dialog = page.getByRole("dialog")
            dialog.getByLabel("Value", {exact: true}).fill(value)
            shot(page, "add-" + side)
            dialog.getByRole("button", {name: "Save", exact: true}).click()
            page.waitFor(() => !document.querySelector(".q-dialog"))
        }
        add("width", "0.3")
        add("depth", "0.25")
        const book = drawn(page)
        shot(page, "book")
        page.getByRole("button", {name: "A chair, 90 cm tall", exact: true}).click()
        const chair = drawn(page)
        shot(page, "chair")
        return {book, chair}
    },
    then({book, chair}) {
        assert.match(book.text, /Product size, to scale .*0.3 m wide × 0.25 m deep × 0.2 m high 15 L/)
        ;["0.3 m", "0.25 m", "0.2 m", "A book, 22 cm tall"].every(text => book.written.includes(text))
        // a picture, and not a few pixels of one
        book.solid > 5000
        chair.written.includes("A chair, 90 cm tall")
        !chair.written.includes("A book")
    }
})

feature("the terminal says the same", {
    when() {
        login("catalog.edit")
        const answer = http.get(PAGE.replace("/qapps/", "/apps/") + "BOSS_PRD_OWN", {params: {renderMode: "tui"}})
        return {status: answer.status, text: answer.text}
    },
    then({status, text}) {
        status == 200
        text.includes("Size: 0.3 m wide × 0.25 m deep × 0.2 m high")
        text.includes("To compare: A book, 22 cm tall")
    }
})

feature("on a phone in dark mode a round product and the thing beside it fit the screen", {
    when() {
        const phone = open("john.doe", 375, 812)
        phone.goto(PAGE + "ZIZI_MC03")
        phone.evaluate(() => moqui.webrootVue.setPreference("QUASAR_DARK", "true"))
        phone.waitFor(() => document.body.classList.contains("body--dark"))
        const seen = drawn(phone)
        shot(phone, "phone-dark")
        const box = phone.locator(".m-three-view canvas").boundingBox()
        return {seen, box, wide: phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)}
    },
    then({seen, box, wide}) {
        wide <= 0
        box.x >= 0
        box.x + box.width <= 375
        assert.match(seen.text, /9 cm across × 23 cm high/)
        ;["9 cm", "23 cm"].every(text => seen.written.includes(text))
        seen.solid > 3000
    }
})
