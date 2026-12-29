// The others in the town's page of the live client, with made-up people (?measure=1&people=20, js/people-demo.mjs) in place of a second browser:
// who is here is told and listed, one of them is chosen by the keyboard and walked with until the person walks themselves, and what is pointed at
// has its arrow. Two real people are TwoPeople's, what is said and offered of whom VillageFigures' and VillageRooms'.
// With --param shots=true it saves a picture of each step, --param size=390x780 another window, --param light=dark in the evening.
spec({timeout: 90})
const [width, height] = (params.size || "1280x800").split("x").map(Number)

feature("the others are listed and met by the keyboard, one of them is walked with, and a place is pointed at", {
    when() {
        const page = browser.newPage({user: "john.doe", viewport: {width, height}, timeout: 30})
        page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
        page.goto("/qapps/village/Town?measure=1&people=20")
        page.waitFor(() => window.moqui?.three?.village?.isFull && moqui.three.village.others.stage?.stands.size)
        page.evaluate(isDark => {
            const {village} = moqui.three
            village.setLevel("high")
            if (isDark) moqui.webrootVue.$q.dark.set(true)
            const style = document.createElement("style")
            style.textContent = ".m-three-numbers {display: none !important}"
            document.head.append(style)
            // somebody who stands, and somebody who walks, near by
            village.walker.stand([0, 12], Math.PI)
        }, params.light === "dark")
        const rest = time => page.evaluate(ms => new Promise(done => setTimeout(done, ms)), time)
        const shot = name => params.shots && page.screenshot("people-" + name)
        const ask = question => page.evaluate(question)
        rest(600)
        shot("names")
        const counted = ask(() => document.querySelector(".m-three-folks").getAttribute("aria-label")),
            drawn = ask(() => {
                const {stage} = moqui.three.village.others,
                    all = [...stage.stands.values()]
                return [all.length, all.filter(({figure}) => figure).length]
            })
        page.keyboard.press("o")
        page.waitFor(() => document.querySelector(".m-three-folk li button"))
        rest(400)
        shot("menu")
        page.locator(".m-three-folk li button").first().focus()
        page.keyboard.press("Enter")
        page.waitFor(() => document.activeElement.matches(".m-three-person"))
        rest(300)
        shot("card")
        const card = ask(() => [...document.querySelectorAll(".m-three-person [data-do]")].map(({dataset}) => dataset.do))
        page.locator("[data-do=follow]").focus()
        page.keyboard.press("Enter")
        page.keyboard.press("Escape")
        rest(9000)
        const away = () =>
            ask(() => {
                const {others, walker} = moqui.three.village,
                    place = others.placeOf(others.followed)
                // where they are on their way to: a browser that draws in software is slow to get there
                return place && Math.hypot(place.x - walker.goal[0], place.z - walker.goal[1])
            })
        const beside = away()
        shot("follow")
        page.evaluate(() => {
            const {village} = moqui.three
            village.steer([0, -1])
            setTimeout(() => village.steer(null), 700)
        })
        page.waitFor(() => !moqui.three.village.others.followed)
        page.waitFor(() => !moqui.three.village.walker.moving)
        // pointing: chosen in the menu, then with Enter at what is ahead
        page.keyboard.press("o")
        page.waitFor(() => document.querySelector(".m-three-gestures button:last-child"))
        page.locator(".m-three-gestures button").last().click()
        page.waitFor(() => moqui.three.village.others.isPointing)
        rest(300)
        shot("pointing")
        page.evaluate(() => document.activeElement.blur())
        page.keyboard.press("Enter")
        // the sign stands from the next picture on, however long the machine takes for one, and is gone after 8 seconds
        page.waitFor(() => moqui.three.village.others.stage.signs.length > 0)
        shot("pointed")
        const pointed = ask(() => {
            const {others, walker} = moqui.three.village
            return [others.isPointing, others.stage.signs.length > 0, walker.figure.doing]
        })
        // in a world that stands still they are set down where they are, and nobody walks
        const still = page.evaluate(async () => {
            const {village} = moqui.three
            village.setStill(true)
            await new Promise(done => setTimeout(done, 2500))
            const {frames} = village.world
            await new Promise(done => setTimeout(done, 2000))
            const drawn = village.world.frames - frames
            village.setStill(false)
            return drawn
        })
        page.evaluate(() => moqui.three.village.people(0))
        page.waitFor(
            () => !document.querySelector(".m-three-folks .m-three-count") && !moqui.three.village.others.stage.stands.size
        )
        return {counted, drawn, card, beside, pointed, still}
    },
    then({counted, drawn, card, beside, pointed, still}) {
        counted == "People. 20 other people are here"
        assert.equal(drawn[0], 20)
        drawn[1] > 0 && drawn[1] <= 5
        assert.deepEqual(card.slice(0, 2), ["wave", "follow"])
        assert.ok(beside !== null && beside < 4, `${beside} m from the one they walk with`)
        assert.deepEqual(pointed, [false, true, "point"])
        assert.ok(still > 0 && still < 12, `${still} pictures in two seconds of a still world`)
    }
})
