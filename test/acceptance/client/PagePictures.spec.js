// Pictures of the pages of the village and of the viewers in the business screens they are on: what they are judged by when their colors,
// their texts or their layout change. It checks only that each is there; whether it looks right is for whoever opens them. By hand,
// from the repository's root:
//   target/debug/moqui test-client mr-three --acceptance --serve --spec PagePictures --out target/page-pictures
// --param pages=map,racks takes some of them, --param size=375x812 another size, --param light=dark the dark theme, --param gray=true all of it
// without color: what then looks alike differs by color alone, and needs a shape, a line or a lightness of its own. --param paper=true
// prints each as a PDF instead, the page's own print (renderMode=html-print), and --param paper=browser what the browser prints of it,
// after each step as well: what it shows on screen has to be on the paper, and nothing that can only be pressed; in a low window too
// (--param size=1280x720), as the map is no higher than that. --param locale=de is for longer texts and other numbers and dates, on the
// server that LongTexts.spec.js says how to start.
spec({
    timeout: 180,
    cleanupSpec() {
        // the walks that follow find who is in the pictures as they were: not asked yet who sees them, and with no path on
        for (const user of [MANAGER, WORKER]) {
            const own = session({user})
            for (const preferenceKey of ["THREE_SHOWN", "THREE_PATHS"])
                own.post("/apps/setPreference", {form: {preferenceKey, preferenceValue: ""}})
        }
    }
})
const [width, height] = (params.size || "1280x900").split("x").map(Number),
    light = params.light || "day",
    ownPrint = params.paper === "true",
    // everything in the town is open to the first; to the second only Warehouse is, and what is everybody's
    MANAGER = "john.doe",
    MANAGER_ID = "EX_JOHN_DOE",
    WORKER = "warehouse.admin",
    WORKER_ID = "BOSS_WH_ADMIN"

const press = (page, name) => page.getByRole("button", {name: page.evaluate(name => moqui.t(name), name), exact: true}).click(),
    /** Turns the paths of the business on, and no other than these. */
    walk = (page, ...paths) => page.evaluate(paths => moqui.webrootVue.setPreference("THREE_PATHS", paths), paths.join()),
    /** The first viewer of the page with its picture drawn, at the top of what is seen. */
    view = page => {
        page.waitFor(() => !!document.querySelector(".m-three-view-controls, .m-three-view canvas") && !document.querySelector(".m-three-view-wait")) // prettier-ignore
        page.evaluate(() => document.querySelector(".m-three-view").scrollIntoView({block: "start"}))
        return rest(page)
    },
    rest = page => page.evaluate(() => new Promise(done => setTimeout(done, 900))),
    /** The town with its names, and its days standing still. Who has not said yet who may see them is asked first, on a phone over all names: a picture of
     *  the question, and then as most will answer it. */
    inTown = (page, shot) => {
        page.waitFor(() => !!moqui.three?.village?.isFull)
        rest(page)
        if (page.evaluate(() => !!document.querySelector(".m-three-ask"))) {
            shot("question")
            page.locator(".m-three-ask .m-town-do").first().click()
        }
        page.waitFor(() => !!document.querySelector(".m-three-name[data-form=full]"))
        page.evaluate(() => moqui.three.village.setStill(true))
    },
    /** The small map and the buttons under it, which a phone has behind its compass. */
    tools = page => page.evaluate(() => document.querySelector(".m-three-compass[aria-expanded=false]")?.click())

/** Each page: its address, whose it is, when it stands, what is done on it for each picture more, [[name, what]], whole for all of it
 *  below what is seen, isTall for one whose viewers draw only what is seen, and noPaper for one whose own print is another's. */
const PAGES = {
    map: {
        path: "village/Map",
        noPaper: true,
        before: page => walk(page, "procurement", "improvement", "distribution", "full"),
        ready: page => page.waitFor(() => document.querySelector(".m-town-names.is-placed") && document.querySelector(".m-town-basket")), // prettier-ignore
        more: [
            ["street", page => page.locator("button.m-town-tool").nth(1).click()],
            ["paths", page => page.locator("button.m-town-tool").first().click()]
        ]
    },
    "map-shut": {
        path: "village/Map",
        noPaper: true,
        user: WORKER,
        ready: page => page.waitFor(() => document.querySelector(".m-town-names.is-placed") && document.querySelector(".m-town-basket")) // prettier-ignore
    },
    town: {
        path: "village/Town",
        noPaper: true,
        before: page => walk(page, "procurement", "improvement", "distribution", "full"),
        ready: (page, shot) => {
            inTown(page, shot)
            rest(page)
        },
        more: [
            ["prompt", page => page.evaluate(() => moqui.three.village.goTo("barn", {instant: true}))],
            ["card", page => page.evaluate(() => moqui.three.village.look("swallow"))],
            [
                "jobs",
                page => {
                    page.waitFor(() => moqui.three.village.standing.isRead)
                    page.evaluate(() => (moqui.three.village.goTo("job-board", {instant: true}), moqui.three.village.look("job-board"))) // prettier-ignore
                }
            ],
            ["tools", tools],
            ["paths", page => page.locator(".m-three-paths").click()],
            [
                "more",
                page => (page.keyboard.press("Escape"), tools(page), page.locator(".m-three-bar > button:last-child").click())
            ]
        ]
    },
    room: {
        path: "village/Town?room=proofyard",
        noPaper: true,
        ready: page => {
            page.waitFor(
                () => moqui.three?.village?.inside?.data.isRead && !!document.querySelector(".m-three-name[data-form=full]")
            )
            page.evaluate(() => moqui.three.village.setStill(true))
            rest(page)
        },
        more: [
            ["work", page => page.evaluate(() => moqui.three.village.look("work"))],
            ["time", page => page.evaluate(() => moqui.three.village.look("time"))],
            ["mark", page => page.evaluate(() => moqui.three.village.look("touchmark"))],
            ["tools", page => (page.evaluate(() => moqui.three.village.look(null)), tools(page))]
        ]
    },
    "town-shut": {
        path: "village/Town",
        noPaper: true,
        user: WORKER,
        ready: (page, shot) => {
            inTown(page, shot)
            rest(page)
        }
    },
    directory: {path: "village/Directory", whole: true},
    "directory-shut": {path: "village/Directory", user: WORKER, whole: true},
    barn: {path: "village/Room?house=barn", whole: true},
    counting: {path: "village/Room?house=counting", whole: true},
    proofyard: {path: "village/Room?house=proofyard", whole: true},
    settings: {path: "village/Settings", whole: true},
    signs: {path: "village/SettingsSigns", whole: true},
    usual: {path: "village/SettingsNormals", whole: true},
    meetings: {path: "village/SettingsRooms", whole: true},
    mods: {path: "village/SettingsMods", whole: true},
    samples: {path: "village/Viewers", ready: view, isTall: true},
    boxes: {path: "Warehouse/Locations/BoxTypes", user: WORKER, ready: view},
    racks: {
        path: "Warehouse/Locations/FacilityDetail/Locations?facilityId=ZIRET_WH",
        user: WORKER,
        ready: view,
        more: [
            ["holds", page => press(page, "Holds")],
            ["work", page => press(page, "Open work")],
            ["work-3d", page => (press(page, "3D"), view(page))],
            ["holds-3d", page => (press(page, "Holds"), view(page))],
            ["stock-3d", page => (press(page, "Stock"), view(page))],
            ["stock-again", page => press(page, "2D")]
        ]
    },
    packing: {
        path: "Warehouse/Shipping/Pack?shipmentId=BOSS_WH_SHIP_BOXES",
        user: WORKER,
        ready: view,
        more: [
            ["start", page => (press(page, "Start"), view(page))],
            ["third", page => (press(page, "Next"), press(page, "Next"), view(page))]
        ]
    },
    product: {path: "Products/Products/Product360/Dimensions?productId=ZIZI_MC03", ready: view},
    "product-sides": {path: "Products/Products/Product360/Dimensions?productId=BOSS_PRD_OWN"}
}
const names = params.pages ? params.pages.split(",") : Object.keys(PAGES).filter(name => !ownPrint || !PAGES[name].noPaper)

feature("the page #name stands", {
    where: names.map(name => ({name})),
    when({name}) {
        const {path, user = MANAGER, before, ready, more = [], whole, isTall} = PAGES[name],
            page = browser.newPage({
                user,
                viewport: {width, height: isTall ? 3500 + Math.round(8e5 / width) : height},
                timeout: 60
            }),
            unsaid = new Set(),
            shot = more => {
                rest(page)
                if (params.locale) unaccented(page).forEach(text => unsaid.add(text))
                page.screenshot([name, more, light].filter(Boolean).join("-"), {fullPage: !!whole})
            }
        page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
        if (user === WORKER) letIn()
        if (params.locale) speak(user === WORKER ? WORKER_ID : MANAGER_ID, params.locale)
        page.goto("/qapps/village/Settings")
        page.evaluate(dark => moqui.webrootVue.setPreference("QUASAR_DARK", dark), String(light === "dark"))
        if (before && !ownPrint) before(page)
        if (ownPrint) {
            const {status} = page.goto(`/apps/${path}${path.includes("?") ? "&" : "?"}renderMode=html-print`)
            return {status, printed: [page.pdf(name).magic]}
        }
        const {status} = page.goto("/qapps/" + path)
        if (params.gray) page.addStyle({content: "html {filter: grayscale(1)}"})
        if (ready) ready(page, shot)
        if (params.paper) {
            const print = more => (rest(page), page.pdf([name, more, "browser"].filter(Boolean).join("-")).magic)
            return {status, printed: [print(), ...more.map(([what, act]) => (act(page), print(what)))]}
        }
        shot()
        for (const [what, act] of more) {
            act(page)
            shot(what)
        }
        if (unsaid.size) log.warn(`${name}, in no language but its own: ${[...unsaid].join(" | ")}`)
        return {status, dark: page.evaluate(() => document.body.classList.contains("body--dark"))}
    },
    then({status, dark, printed}) {
        status == 200
        if (params.paper) return assert.deepEqual([...new Set(printed)], ["%PDF"])
        dark == (light === "dark")
    }
})

/** What a page says of itself without an accent, seen or read out: with the messages of LongTexts each text of ours has one, so this is what no
 *  translation reaches. What is recorded stands there too, as names, and what is the apps' own. */
const unaccented = page =>
    page.evaluate(() => {
        const main = document.querySelector("#content, .q-page, main") || document.body,
            texts = [],
            isSeen = one => one.checkVisibility?.({visibilityProperty: true}) ?? true
        for (const one of [main, ...main.querySelectorAll("*")]) {
            if (
                /^(SCRIPT|STYLE)$/.test(one.tagName) ||
                one.classList.contains("q-icon") ||
                one.closest(".q-icon") ||
                !isSeen(one)
            )
                continue
            for (const name of ["aria-label", "title", "placeholder", "alt"]) texts.push(one.getAttribute(name))
            for (const node of one.childNodes) if (node.nodeType === 3) texts.push(node.data)
        }
        return [...new Set(texts.map(text => (text || "").replace(/\s+/g, " ").trim()))].filter(text => /[A-Za-z]{2}/.test(text) && !/[\u00c0-\u00ff]/.test(text)) // prettier-ignore
    })

function asAdministrator(transition, form) {
    const admin = session({user: MANAGER})
    admin.get("/apps/system/dashboard", {follow: true})
    return admin.post("/apps/system/Security/UserAccount/UserAccountDetail/" + transition, {form})
}

/** The worker may enter the village, given by the administrator as in TownWalks; the same again changes nothing. */
function letIn() {
    asAdministrator("createUserGroupMember", {
        userGroupId: "THREE_WORLD_USERS",
        userId: WORKER_ID,
        fromDate: "2025-01-01 00:00:00"
    })
}

/** The locale of a user, whose texts, numbers and dates follow it. */
function speak(userId, locale) {
    asAdministrator("updateUserAccount", {userId, locale})
}
