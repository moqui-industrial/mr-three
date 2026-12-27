// The village in the live client (plan/impl-initial.md P2 "Usable when"): someone without the grant finds nothing of it; an
// administrator gives it, and the same person opens an app from the map in one click, opens a basket and finds in its list the rows
// it counted, and reads at a house that is not theirs that it is not open to them and nothing more; the terminal says the
// same; and on a phone every house that is theirs has its name. What is worked out of the layout is VillageMap's, who may enter
// Village's, and that each basket counts its list BasketLists'. With --param shots=true it saves a picture of each step.
const USER = "joe.developer",
    USER_ID = "ORG_ZIZI_JD",
    // what that person may open of the town: they work for Projects
    THEIRS = ["Clock house, Commons", "Post loft, Comms", "Proof yard, Projects"]
let person = null
spec({
    timeout: 60,
    setupSpec() {
        person = session({user: USER})
    }
})

const onMap = page => {
    page.goto("/qapps/village/Map")
    // the names stand, and the first answer of what waits has come
    page.waitFor(() => document.querySelector(".m-town-names.is-placed") && document.querySelector(".m-town-basket"))
}
const open = viewport => {
    const page = browser.newPage({user: USER, viewport, timeout: 30})
    page.allowProblems(/userPhoto\?userId=/)
    return page
}
function shot(page, name) {
    if (params.shots) page.screenshot(name)
}
// the number after "of" or "/" in what a list says of its pages: 1-7 / 7
const rowsSaid = page =>
    page.waitFor(() => (document.querySelector("main").innerText.match(/\b1\s*-\s*\d+\s*(?:\/|of)\s*(\d+)/) || [])[1])
const textsOf = node => Object.values(node || {}).flatMap(part => (part && typeof part === "object" ? textsOf(part) : [part]))

feature("someone without the grant finds no village", {
    when() {
        const apps = person.get("/menuData/apps/AppList").json()
        return {
            named: JSON.stringify(apps).includes("village"),
            apps: JSON.stringify(apps).includes("Projects"),
            answers: ["Map", "Map/town", "Map/baskets", "Directory", "Settings"].map(
                name => person.get("/apps/village/" + name).status
            )
        }
    },
    then({named, apps, answers}) {
        apps
        !named
        assert.deepEqual(answers, [403, 403, 403, 403, 403])
    }
})

feature("let in by an administrator, they open an app from the map in one click, and a basket opens the rows it counted", {
    when() {
        const admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        admin.post("/apps/system/Security/UserAccount/UserAccountDetail/createUserGroupMember", {
            form: {userGroupId: "THREE_WORLD_USERS", userId: USER_ID, fromDate: "2025-01-01 00:00:00"}
        })
        const page = open({width: 1280, height: 860})
        onMap(page)
        shot(page, "map")
        const theirs = page.evaluate(() =>
            [...document.querySelectorAll(".m-town-names a.m-town-name[href][aria-label]")].map(link =>
                link.getAttribute("aria-label")
            )
        )
        page.locator("[data-name=postloft] .m-town-name").click()
        page.waitFor(() => location.pathname.startsWith("/qapps/Comms"))
        const opened = page.url()
        // one list waits at the Proof yard: its number is the link
        onMap(page)
        const items = page.locator("[data-name=proofyard] .m-town-basket"),
            counted = [items.text().trim()]
        items.click()
        page.waitFor(() => location.pathname.startsWith("/qapps/Projects"))
        const found = [rowsSaid(page)]
        shot(page, "work-items")
        // more than one at the Clock house: they are in a menu
        onMap(page)
        page.locator("[data-name=clockhouse] .m-town-basket").click()
        const overdue = page.locator(".m-town-parcels a").first()
        counted.push(overdue.locator(".m-town-count").text().trim())
        shot(page, "basket")
        overdue.click()
        page.waitFor(() => location.pathname.startsWith("/qapps/Commons"))
        found.push(rowsSaid(page))
        return {theirs, opened, counted, found}
    },
    then({theirs, opened, counted, found}) {
        assert.deepEqual(
            theirs.map(name => name.replace(/, \d+ waiting$/, "")),
            THEIRS
        )
        opened.includes("/qapps/Comms")
        Number(counted[0]) > 0
        Number(counted[1]) > 0
        assert.deepEqual(found, counted)
    }
})

feature("a house that is not theirs says that, and leads to its front at most, on the map and in the terminal", {
    when() {
        const page = open({width: 1280, height: 860})
        onMap(page)
        const house = page.locator("[data-name=counting]")
        house.locator(".m-town-name").focus()
        const map = house.evaluate(element => element.querySelector(".m-town-lines").innerText),
            said = house.locator(".m-town-name").attribute("aria-label"),
            links = page.evaluate(() =>
                ["counting", "winding"].map(id =>
                    [...document.querySelectorAll(`[data-name=${id}] a[href]`)].map(link => link.getAttribute("href"))
                )
            )
        shot(page, "not-open")
        const town = person.get("/apps/village/Map/town").text
        // the terminal shows the directory in the map's place
        const tui = path => person.get(path, {params: {renderMode: "tui"}}).json()
        const directory = tui("/apps/village/Map").c[0].c[0].url
        const {rows} = tui(directory).c.find(({name}) => name === "TownHouses")
        const row = name => textsOf(rows.find(({cells}) => textsOf(cells).some(text => String(text).startsWith(name))))
        return {said, map, links, town, directory, shut: row("Counting house"), theirs: row("Proof yard")}
    },
    then({said, map, links, town, directory, shut, theirs}) {
        said == "Counting house, Accounting, its front is open to you"
        map.replace(/\s+/g, " ").trim() == "Counting house Accounting Its front is open to you"
        // the front of the Counting house is anybody's; a house of the staff alone leads nowhere
        assert.deepEqual(links, [["/qapps/village/Town?room=counting"], []])
        // no group, no right and nobody's name
        !/BOSS_|THREE_WORLD|userGroup|artifactGroup|John Doe/.test(town)
        directory == "/apps/village/Directory"
        shut.includes("Its front is open to you")
        !shut.some(text => String(text).startsWith("/apps/Accounting"))
        theirs.some(text => String(text).startsWith("/apps/Projects"))
        theirs.some(text => /^Work items assigned to you: \d+$/.test(text))
    }
})

feature("on a phone each house that is theirs has its name, and one click opens it", {
    when() {
        const page = open({width: 375, height: 812})
        onMap(page)
        shot(page, "phone")
        const seen = page.evaluate(() => ({
            named: [...document.querySelectorAll(".m-town-house.is-full a.m-town-name[href][aria-label]")].length,
            wide: document.documentElement.scrollWidth - innerWidth
        }))
        page.locator("[data-name=proofyard] .m-town-name").click()
        page.waitFor(() => location.pathname.startsWith("/qapps/Projects"))
        return seen
    },
    then({named, wide}) {
        named == THEIRS.length
        wide <= 0
    }
})
