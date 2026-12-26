// The packing plan in the live client (docs/Viewers.md): a packer opens the demo's picked shipment of four products in Pack, reads
// how it goes into the smallest carton that holds it, goes through the steps, sees what a smaller carton holds, and packs the first
// piece, after which the plan is the same and stays at its step. A product without a size is named, with the way to where it is
// recorded; and on a phone in dark mode the step and its buttons fit. What the plan says is PackView's, and what is drawn of it
// PackViewer's. With --param shots=true it saves a picture of each step.
// hemp: mr-three:scenario/PlanPacking
const PACK = "/qapps/Warehouse/Shipping/Pack?shipmentId="
let page = null
let phone = null
spec({
    timeout: 60,
    setupSpec() {
        page = browser.newPage({user: "warehouse.pack", viewport: {width: 1280, height: 720}, timeout: 30})
        phone = browser.newPage({user: "warehouse.pack", viewport: {width: 375, height: 812}, timeout: 30})
        for (const one of [page, phone]) one.allowProblems(/userPhoto\?userId=/)
    }
})

function says(on, text) {
    on.waitFor(text => !!document.querySelector("#PackPlanAnswer")?.innerText.includes(text), {arg: text})
}
// the step that is shown, once its picture is there
function step(on) {
    on.waitFor(() => !!document.querySelector(".m-three-view canvas") && !document.querySelector(".m-three-view-wait"))
    return on.evaluate(() => {
        const words = name => document.querySelector(".m-pack-" + name)?.innerText.replace(/\s+/g, " ")
        return [words("number"), words("name"), ...[...document.querySelectorAll(".m-pack-line")].map(line => line.innerText)]
    })
}
const press = (on, name) => on.getByRole("button", {name, exact: true}).click()
function choose(on, scope, label, option) {
    scope.getByLabel(label, {exact: true}).click()
    on.getByRole("option", {name: option}).first().click()
}
function shot(on, name) {
    if (!params.shots) return
    on.locator("#PackPlanBox").evaluate(plan => plan.scrollIntoView())
    on.screenshot(name)
}

feature("a packer reads the plan step by step, and what a smaller carton holds", {
    expect() {
        page.goto(PACK + "BOSS_WH_SHIP_BOXES").status == 200
        says(page, "Arrangement found: Medium carton holds everything left to pack.")
        step(page)[1] == "All 8 pieces in the box"
        press(page, "Start")
        assert.deepEqual(step(page), [
            "1 of 8",
            "Label printer 9 × 8 × 6 in",
            "On the bottom, back left",
            "Flat, long side left to right"
        ])
        press(page, "Next")
        step(page)[0] == "2 of 8"
        shot(page, "1-step")

        choose(page, page, "Pack in", /Small carton/)
        says(page, "Small carton cannot hold everything left to pack: it would be 177 % full.")
        step(page)[1] == "3 of 8 pieces in the box"
        page.text().includes("Left over: ")
        // whoever chose is where the choice was, with the keyboard on it, and not at the top of the page
        page.waitFor(() => document.activeElement.id === "PackPlanIn_packIn")
        assert.deepEqual(
            page.evaluate(() => {
                const inSight = ({top, bottom}) => top >= 0 && bottom <= innerHeight
                return ["#PackPlanAnswer", "#PackPlanIn_packIn"].map(one =>
                    inSight(document.querySelector(one).getBoundingClientRect())
                )
            }),
            [true, true]
        )
        shot(page, "2-small")
        choose(page, page, "Pack in", /Medium carton/)
        says(page, "Arrangement found: Medium carton")
        // the step of this plan was kept
        step(page)[0] == "2 of 8"
    }
})

feature("the plan is the same after a piece is packed", {
    expect() {
        press(page, "Add package")
        let dialog = page.getByRole("dialog")
        choose(page, dialog, "Box type", "Medium carton")
        dialog.getByRole("button", {name: "Add package", exact: true}).click()
        page.waitFor(() => !document.querySelector(".q-dialog"))
        // the printer is the second line of the shipment
        page.getByRole("button", {name: "Pack", exact: true}).nth(2).click()
        dialog = page.getByRole("dialog")
        dialog.getByLabel("Quantity", {exact: true}).fill("1")
        choose(page, dialog, "Package", "Package 1 · Medium carton")
        dialog.getByRole("button", {name: "Pack", exact: true}).click()
        says(page, "Medium carton holds everything left to pack with what is in package 1.")
        step(page)[0] == "2 of 8"
        shot(page, "3-packed")
    }
})

feature("a product without a size is named with the way to where it is recorded", {
    expect() {
        page.goto(PACK + "BOSS_WH_SHIP_PACK").status == 200
        says(page, "Nothing is arranged: these products cannot be placed.")
        page.text().includes("No size recorded")
        !page.evaluate(() => !!document.querySelector(".m-three-view"))
        shot(page, "4-no-size")
        page.locator("#PackPlanBox").getByText("Pack demo hinge").click()
        page.waitFor(() => location.pathname.endsWith("/Dimensions"))
    }
})

feature("on a phone in dark mode the step fits, with its buttons under a thumb", {
    expect() {
        phone.goto(PACK + "BOSS_WH_SHIP_BOXES").status == 200
        phone.evaluate(() => {
            Quasar.Dark.set(true)
        }) == null
        says(phone, "Arrangement found")
        step(phone)
        press(phone, "Start")
        step(phone)[0] == "1 of 8"
        const wide = phone.evaluate(() => {
            const buttons = [...document.querySelectorAll(".m-pack-ways .q-btn")].map(button => button.getBoundingClientRect())
            return {page: document.documentElement.scrollWidth, height: Math.min(...buttons.map(({height}) => height))}
        })
        wide.page <= 375
        wide.height >= 44
        shot(phone, "5-phone")
    }
})
