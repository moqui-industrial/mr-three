// A receipt entered in Warehouse changes the sling of the Receiving barn within the interval of what is read there: a worker stands before
// it in a warehouse where nothing is expected, and touches nothing. A colleague opens a receipt for an order in Warehouse, and later
// receives all of it. Each time the sentence, the number on the stand's name, what is said and the sling itself follow in the page that is
// open. It takes about as long as two of these intervals, which are a minute each. RoomWalks goes through the rooms, and RoomLists compares
// each number with its list. With --param shots=true it saves a picture of each stop.
const WORKER = "warehouse.manager",
    WORKER_ID = "BOSS_WH_MANAGER",
    COLLEAGUE = "warehouse.receive"
// the demo data expects nothing at this warehouse, and has an order sent with no receipt yet
const FACILITY = {facilityId: "BOSS_WH_EAST", name: "Biziwork Retail East Warehouse"},
    ORDER = "BOSS_PUR_PO_ACK"
// the seconds after which the barn is read again (get#SpaceState), and what an answer and a slow machine may add
const INTERVAL = 60,
    MORE = 10
spec({
    timeout: 240,
    setupSpec() {
        const admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        admin.post("/apps/system/Security/UserAccount/UserAccountDetail/createUserGroupMember", {
            form: {userGroupId: "THREE_WORLD_USERS", userId: WORKER_ID, fromDate: "2025-01-01 00:00:00"}
        })
        session({user: WORKER}).post("/apps/Warehouse/Home/selectFacility", {form: {facilityId: FACILITY.facilityId}})
    }
})

function open(user, path) {
    const page = browser.newPage({user, viewport: {width: 1280, height: 800}, timeout: 20})
    page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
    page.goto(path)
    return page
}
function shot(page, name) {
    if (!params.shots) return
    // the sling has come to rest
    page.evaluate(() => new Promise(done => setTimeout(done, 1500)))
    page.screenshot(name)
}
/** What the barn says and shows of the receipts: the lines of the card that is open, the name of the stand, and the sling as so many
 *  triangles, which tell an empty one from one with a bale. */
const seen = page =>
    page.evaluate(() => {
        const {mesh} = moqui.three.village.inside.space.stage.decorated.get("sling")
        return {
            // the name of an icon beside it is no text
            lines: [...document.querySelectorAll(".m-three-station .m-three-reading > span")].map(line => line.innerText.trim()),
            name: document.querySelector("[data-place=receiving] .m-three-label").getAttribute("aria-label"),
            sling: mesh.geometry.index.count / 3,
            page: performance.timeOrigin
        }
    })
/** Waits until the stand says so many; the seconds since `from` that it took. */
function follows(page, count, from) {
    page.waitFor(count => moqui.three.village.inside.readings.receiving.value === count, {arg: count, timeout: INTERVAL + MORE})
    return (Date.now() - from) / 1000
}
/** A drop-down of the form: its options stay over what is below until the focus moves on. */
function choose(page, scope, label, typed, option) {
    scope.getByLabel(label, {exact: true}).click()
    if (typed) page.keyboard.type(typed)
    page.getByRole("option", {name: option}).first().click()
    page.keyboard.press("Tab")
    page.waitFor(() => ![...document.querySelectorAll(".q-menu")].some(menu => menu.getClientRects().length && getComputedStyle(menu).visibility !== "hidden")) // prettier-ignore
}

feature(
    "what a colleague enters and receives in Warehouse is in the sling, on its stand and in its sentence within its interval",
    {
        when() {
            const page = open(WORKER, "/qapps/village/Town?room=barn")
            page.waitFor(() => moqui.three?.village?.inside?.data.isRead && !moqui.three.village.entering && document.querySelector("[data-place=receiving] .m-three-label")) // prettier-ignore
            page.locator("[data-place=receiving] .m-three-label").click()
            page.waitFor(() => moqui.three.village.state.looking === "receiving" && !moqui.three.village.state.moving)
            const none = seen(page)
            shot(page, "sling-none")

            const other = open(COLLEAGUE, "/qapps/Warehouse/Receiving/Receipts")
            other.getByRole("button", {name: "New receipt", exact: true}).first().click()
            const dialog = other.getByRole("dialog")
            choose(other, dialog, "Purchase order", ORDER, "PO " + ORDER)
            choose(other, dialog, "Facility", FACILITY.name, FACILITY.name)
            shot(other, "sling-form")
            dialog.getByRole("button", {name: "Open receipt", exact: true}).click()
            other.waitForURL(/ReceiptDetail/)
            other.getByText("Purchase receipt").first().waitFor()
            const waits = [follows(page, 1, Date.now())],
                one = seen(page)
            shot(page, "sling-one")

            other.getByRole("button", {name: "Receive all as expected", exact: true}).click()
            const all = other.getByRole("dialog")
            all.getByRole("checkbox").first().click()
            all.getByRole("button", {name: "Receive all", exact: true}).click()
            other.locator(".q-dialog-plugin").getByRole("button", {name: "Confirm", exact: true}).click()
            other.getByText("Delivered").first().waitFor()
            waits.push(follows(page, 0, Date.now()))
            const again = seen(page)
            shot(page, "sling-again")
            return {none, one, again, waits}
        },
        then({none, one, again, waits}) {
            log.warn("The sling followed after " + waits.map(wait => wait.toFixed(1)).join(" and ") + " seconds")
            assert.deepEqual([none.lines, one.lines], [["No receipt is expected"], ["1 receipt is expected"]])
            assert.deepEqual([none.name, one.name], ["Receiving stand, here", "Receiving stand, 1 receipt is expected, here"])
            // an empty cradle with its seal, and a bale
            none.sling != one.sling
            assert.deepEqual(again, none)
            // it is the same page all the while
            one.page == none.page
            waits.every(wait => wait <= INTERVAL + MORE)
        }
    }
)
