// What stands in the street, as a person has it: an administrator puts up a sign and says what is usual of a pile on their pages, and finds the
// number at its place in the town, on the notice board and beside the map; walks to a handcart, reads its card, opens the list from it and
// is back at the door of the app that was open. Each number against its list is StreetLists'. With --param shots=true it saves a picture of each stop.
spec({timeout: 180})
const FACILITY = "ZIRET_WH"
/** A dashboard of the administrator's own with one number, so that the sign has a business number whatever else is there. */
const BOARD = {
    ...{id: "THREE_WALK", type: "dashboard", title: "Walk board"},
    body: {
        panels: {
            orders: {
                title: "Orders",
                visualization: "stat",
                queries: [
                    {
                        datasetId: "mantle-sales-orders",
                        aggregations: [{id: "orders", type: "cardinality", role: "metric", params: {field: "orderId"}}]
                    }
                ]
            }
        },
        layout: {type: "autoGrid", items: [{panelId: "orders"}]}
    }
}

function choose(page, label, option) {
    page.getByLabel(label, {exact: true}).first().click()
    page.getByRole("option", {name: option}).first().click()
    page.keyboard.press("Tab")
}
const said = page => page.evaluate(() => document.querySelector(".m-three-told")?.innerText.replace(/\s+/g, " ").trim() || "")

feature(
    "a sign and a usual amount that are saved on their pages stand in the town, and a cart leads to its list and back to the door of its house",
    {
        when() {
            const page = browser.newPage({user: "john.doe", viewport: {width: 1280, height: 800}, timeout: 30})
            page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
            const shot = name => params.shots && page.screenshot(name),
                open = path => page.goto("/qapps/village/" + path)
            const admin = session({user: "john.doe"})
            admin.post("/apps/Warehouse/Home/selectFacility", {form: {facilityId: FACILITY}})
            const saved = admin.post("/apps/tools/Service/ServiceRun/runJson", {
                json: {serviceName: "org.moqui.report.ReportServices.save#Definition", definition: BOARD}
            })

            open("SettingsSigns")
            choose(page, "Place", "Market Street")
            choose(page, "Shows", /Walk board: Orders/)
            page.getByLabel("Title", {exact: true}).first().click()
            page.keyboard.type("Spec sign")
            page.getByRole("button", {name: "Save", exact: true}).click()
            page.getByText("Spec sign").first().waitFor()
            shot("street-signs")
            open("SettingsNormals")
            // where it can be said for depends on the pile: a pile of a warehouse has the facilities
            choose(page, "Pile", /Handcart: To put away/)
            choose(page, "Where", /Biziwork Retail Warehouse/)
            for (const [label, value] of [
                ["Usual from", "1"],
                ["Usual to", "1"]
            ]) {
                // prettier-ignore
                page.getByLabel(label, {exact: true}).first().click()
                page.keyboard.type(value)
            }
            page.getByRole("button", {name: "Save", exact: true}).click()
            page.getByRole("link", {name: /To put away/})
                .first()
                .waitFor()
            shot("street-usual")

            open("Town")
            page.waitFor(() => moqui.three?.village?.isFull && moqui.three.village.standing.isRead)
            const goes = id => {
                page.evaluate(id => (moqui.three.village.look(null), moqui.three.village.goTo(id, {instant: true})), id)
                page.waitFor(id => moqui.three.village.state.action?.thing === id, {arg: id})
                page.keyboard.press("Enter")
                page.waitFor(() => !!document.querySelector(".m-three-told"))
                shot("street-" + id)
                return said(page)
            }
            const seen = {
                saved: saved.status,
                sign: goes("sign-market"),
                board: goes("notices"),
                cart: goes("cart-putaway"),
                normal: page.evaluate(
                    () => moqui.three.village.standing.street.handoffs.find(({cart}) => cart === "cart-putaway").normal
                )
            }
            page.locator(".m-three-told a").first().click()
            page.waitForURL(/Warehouse\/Receiving\/Putaway/)
            page.waitFor(() => moqui.three.village.state.screenOpen)
            shot("street-list")
            page.evaluate(() => history.back())
            page.waitFor(() => !moqui.three.village.state.screenOpen)
            seen.back = page.evaluate(() => moqui.three.village.town.houseOf("barn").step.every((metre, axis) => Math.abs(metre - moqui.three.village.walker.goal[axis]) < 0.5)) // prettier-ignore

            open("Map")
            page.getByRole("button", {name: "Street"}).click()
            page.waitFor(() => !!document.querySelector("#TownStreet"))
            seen.map = page.evaluate(() => document.querySelector("#TownStreet").innerText.replace(/\s+/g, " "))
            shot("street-map")
            return seen
        },
        then({saved, sign, board, cart, normal, back, map}) {
            saved == 200
            assert.match(sign, /Spec sign [\d.,]+/)
            assert.match(board, /Spec sign: [\d.,]+.*As of \d/)
            assert.match(cart, /To put away \d+ items? .*Open the list/)
            assert.deepEqual(normal, {low: 1, high: 1})
            back
            assert.match(map, /Handcarts .*put away.* Signs Spec sign: /)
        }
    }
)
