// Mods as an administrator and two people meet them: the example of mr-moqui (mod/example-yard) and Marble's coach house are turned on, visited by both at
// the same time and turned off again. What a mod may say, what is refused and that a hidden one leaves no trace is Mods' (test/); what its script may do and
// the check of a look are the client suite's. By hand: ./moq accept mr-three --spec ModsVisit, and with `-- --param shots=true` its pictures.
const YARD = "example-yard",
    COACH = "coach-house",
    HOUSES = ["exampleyard", "coachhouse"],
    SAWYER = {username: "new.sawyer", name: "Sam Sawyer"},
    JOINER = {username: "new.joiner", name: "Jo Joiner"}
const NONE = {houses: [], mods: [], hasLook: false, hasWalk: false, specialists: [], waits: {}}
let admin
spec({
    timeout: 60,
    setupSpec() {
        admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        for (const person of [SAWYER, JOINER]) {
            person.session = session({user: person.username})
            person.session.post("/apps/village/Town/look", {form: {theme: ""}})
            person.session.post("/apps/village/Town/seen", {form: {shown: "all"}})
            person.page = browser.newPage({user: person.username, viewport: {width: 1280, height: 860}, timeout: 30})
            person.page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
        }
    },
    cleanupSpec() {
        // the other walks have the town as it was
        for (const mod of [YARD, COACH]) turn(mod, false)
    }
})
const turn = (modId, isOn) => admin.post("/apps/village/SettingsMods/storeMod", {form: {modId, isOn: isOn ? "Y" : "N"}})
/** What somebody is told of what the mods bring. */
function told({session: who}) {
    const json = path => who.get(`/apps/village/${path}`).json(),
        town = json("Map/town"),
        {characters = []} = town.houses.some(({id}) => id === "exampleyard") ? json("Town/room?house=exampleyard") : {}
    return {
        houses: town.houses.filter(({id}) => HOUSES.includes(id)).map(({id, door}) => `${id} ${door}`).sort(), // prettier-ignore
        mods: town.mods.map(({id}) => id).sort(),
        hasLook: who.get("/apps/village/Settings").text.includes("Blueprint"),
        hasWalk: json("Town/walks").walks.some(({id}) => id === YARD),
        specialists: characters.map(({id}) => id),
        waits: Object.fromEntries(
            json("Map/baskets")
                .baskets.filter(({house}) => HOUSES.includes(house))
                .map(({house, parcels}) => [house, parcels.map(({key}) => key)])
        )
    }
}

feature("turned on, a mod is there with all it brings, for each as they may", {
    when() {
        const before = [told(SAWYER), told(JOINER)]
        turn(YARD, true)
        turn(COACH, true)
        if (params.shots) {
            const page = browser.newPage({user: "john.doe", viewport: {width: 1280, height: 1100}, timeout: 30})
            page.goto("/qapps/village/SettingsMods")
            page.getByText("Coach house").first().waitFor()
            page.screenshot("settings-mods")
            page.close()
        }
        return {before, during: [told(SAWYER), told(JOINER)]}
    },
    then({before, during}) {
        assert.deepEqual(before, [NONE, NONE])
        const both = {mods: [COACH, YARD], hasLook: true, hasWalk: true, specialists: ["folding-rule"]}
        // one buys in Marble, and is told of no sale; the other has no Marble
        assert.deepEqual(during, [
            {...both, houses: ["coachhouse open", "exampleyard open"], waits: {coachhouse: ["purchasesToApprove", "purchasesLate"], exampleyard: ["open"]}}, // prettier-ignore
            {...both, houses: ["coachhouse shuttered", "exampleyard open"], waits: {exampleyard: ["open"]}}
        ])
    }
})

feature("two people walk in one town, one of them takes another look while there, and only what they see themselves is another", {
    when() {
        for (const {page} of [SAWYER, JOINER]) arrive(page)
        const [sawyer, joiner] = [SAWYER.page, JOINER.page],
            looks = () => [sawyer, joiner].map(page => page.evaluate(() => moqui.three.village.view.theme?.id || null)),
            // where the other sees who changes their look
            place = () =>
                joiner.evaluate(() => {
                    const {presence} = moqui.three.village,
                        {x, z} = presence.at(presence.people[0].id)
                    return [Math.round(x), Math.round(z)]
                })
        for (const page of [sawyer, joiner]) page.waitFor(() => moqui.three.village.presence.people[0]?.name)
        const before = {looks: looks(), place: place()}
        if (params.shots) sawyer.screenshot("town-millrace")
        // the settings lie over the town, which stays
        sawyer.evaluate(() => {
            window.stays = moqui.three.village
            moqui.webrootVue.setUrl("/qapps/village/Settings")
        })
        sawyer.getByText("Blueprint").first().click()
        sawyer.evaluate(() => {
            const form = [...document.querySelectorAll("form")].find(({innerText}) => innerText.includes("Blueprint"))
            form.querySelector("button[type=submit]").click()
        })
        sawyer.waitFor(() => /Saved/.test(document.body.innerText))
        sawyer.evaluate(() => moqui.webrootVue.setUrl("/qapps/village/Town"))
        sawyer.waitFor(() => {
            const {view, redrawing, isFull} = moqui.three.village
            return view.theme?.id === "blueprint" && !redrawing && isFull
        })
        // and it is drawn: the pictures from here on are of the other look
        const {frames} = sawyer.evaluate(() => ({frames: moqui.three.village.world.frames}))
        sawyer.waitFor(from => moqui.three.village.world.frames > from + 1, {arg: frames})
        const seen = {before, looks: looks(), isSame: sawyer.evaluate(() => window.stays === moqui.three.village)}
        joiner.waitFor(() => moqui.three.village.presence.people[0]?.name)
        seen.place = place()
        seen.names = sawyer.evaluate(() =>
            moqui.three.village.view.houses.filter(({id}) => ["exampleyard", "repair"].includes(id)).map(({title}) => title)
        )
        if (params.shots) {
            sawyer.screenshot("town-blueprint")
            joiner.screenshot("town-other")
        }
        return seen
    },
    then({before, looks, isSame, place, names}) {
        assert.deepEqual(before.looks, [null, null])
        assert.deepEqual(looks, ["blueprint", null])
        isSame == true
        assert.deepEqual(place, before.place)
        assert.deepEqual(names, ["Tool store", "Drawing board"])
    }
})

feature("in its house a mod's script shows its part of the page, and what one calls there the other hears", {
    when() {
        const [sawyer, joiner] = [SAWYER.page, JOINER.page]
        for (const page of [sawyer, joiner]) arrive(page, "?room=exampleyard")
        for (const page of [sawyer, joiner]) page.waitFor(() => moqui.three.village.presence.people[0]?.name)
        const count = joiner.waitFor(() => /Open examples: (\d+)/.exec(document.body.innerText)?.[1])
        joiner.getByRole("button", {name: "Mind your fingers"}).click()
        const heard = sawyer.waitFor(() => /Jo Joiner: .*/.exec(document.body.innerText)?.[0])
        if (params.shots) {
            sawyer.screenshot("yard-blueprint")
            joiner.screenshot("yard-other")
        }
        const mods = joiner.evaluate(() =>
            [...moqui.three.village.mods.all.values()].map(({id, fails, isOut}) => [id, fails, isOut])
        )
        return {count, heard, mods}
    },
    then({count, heard, mods}) {
        Number(count) > 0
        heard == "Jo Joiner: Mind your fingers"
        assert.deepEqual(mods.sort(), [[COACH, 0, false], [YARD, 0, false]]) // prettier-ignore
    }
})

feature("turned off, nothing of it is left, and who wore its look has the town as it is built in", {
    when() {
        for (const mod of [YARD, COACH]) turn(mod, false)
        const {page} = SAWYER
        arrive(page)
        return {
            told: [told(SAWYER), told(JOINER)],
            left: page.evaluate(() => [moqui.three.village.view.theme, moqui.three.village.mods.all.size])
        }
    },
    then({told, left}) {
        assert.deepEqual(told, [NONE, NONE])
        assert.deepEqual(left, [null, 0])
    }
})

/** Opens the town, or a room of it, and waits until one is there and can be seen. */
function arrive(page, room = "") {
    page.goto(`/qapps/village/Town${room}`)
    page.waitFor(() => window.moqui && moqui.three && moqui.three.village && document.querySelector(".m-three-hud.is-ready"))
    page.evaluate(() => moqui.three.village.setStill(true))
    page.waitFor(() => moqui.three.village.presence.state === "in")
}
