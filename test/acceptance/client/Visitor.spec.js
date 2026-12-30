// Visitors from outside in the village: two customers and one of staff, each in a browser of their own over the server's own socket. A customer starts
// in the village and has nothing else here; the others read "Visitor", or the name they have recorded once they show it; at the counting house a
// visitor reads how many of their invoices are open, rings, and is told nothing of who hears it behind the glass, whatever is sent to their page;
// and the number leads to the site, which lists as many. The page of a counter in the village itself is walked where the server has
// three@pass-window (moqui_conf__three__pass_window=true in the environment of the run). Who is a visitor and what is open to them is test/Visitors.spec's
// and VisitorAccess'; what the page makes of the answers is that of the specs in test/client.
// Run: ./moq test-client mr-three --acceptance --serve --nobuild --release -- --spec Visitor
const PAYER = {username: "joedist.payer"},
    GUEST = {username: "new.guest", name: "Greta Guest"},
    STAFF = {username: "new.walker", name: "Wanda Walker", userId: "THREE_NEW_WALKER"},
    HOUSE = "counting",
    NOTICE = "Whoever works here can see you from behind the glass."
/** The site's own address, which the server of the test answers at its own port. */
const atPort = url => url.replace(/^https:\/\/([^/]+)/, "http://$1:" + server.port)

spec({
    timeout: 90,
    setupSpec() {
        for (const person of [PAYER, GUEST, STAFF]) {
            const page = (person.page = browser.newPage({
                user: person.username,
                viewport: {width: 1280, height: 860},
                timeout: 30
            }))
            // the shell asks for a photo of each, and none of them has one
            page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
            // each is asked who may see them, whatever they said in a spec before this one
            const own = session({user: person.username})
            own.get("/apps/AppList", {follow: true})
            own.post("/apps/setPreference", {form: {preferenceKey: "THREE_SHOWN", preferenceValue: ""}})
        }
        // all that is sent to the page of the first visitor, by the server's answers and by its socket
        PAYER.page.addInitScript(`(() => {
            const heard = (window.heard = {frames: [], answers: [], refused: []}),
                ask = window.fetch,
                Socket = window.WebSocket
            window.fetch = async (what, options) => {
                const answer = await ask(what, options),
                    url = String(what.url || what)
                // the shell's own requests too: what a visitor may not have is not asked for
                if (answer.status === 403) heard.refused.push(url)
                else if (/\\/village(\\/|$)/.test(url.split("?")[0])) answer.clone().text().then(text => heard.answers.push(text), () => {})
                return answer
            }
            window.WebSocket = class extends Socket {
                constructor(...given) {
                    super(...given)
                    this.addEventListener("message", ({data}) => typeof data === "string" && heard.frames.push(data))
                }
            }
        })()`)
    }
})

function enter({page}) {
    page.goto("/qapps/village/Town")
    page.waitFor(() => window.moqui && moqui.three && moqui.three.village && document.querySelector(".m-three-hud.is-ready"))
    page.evaluate(() => moqui.three.village.setStill(true))
}
function answerAsk({page}) {
    page.locator(".m-three-ask .m-town-do").first().click()
    page.waitFor(() => moqui.three.village.presence.state === "in")
}
/** What somebody reads of the others there, by the names in the window's menu. */
const readsOf = ({page}, count) =>
    page.waitFor(
        count => {
            const {people, others} = {...moqui.three.village.presence, others: moqui.three.village.others},
                names = others.people.all.map(({id}) => others.nameOf(id)).sort()
            return names.length === count && names
        },
        {arg: count}
    )
function goIn({page}, house) {
    page.evaluate(house => void moqui.three.goIn(house), house)
    page.waitFor(house => moqui.three.village.inside?.house === house && !moqui.three.village.entering, {arg: house})
}
const shot = ({page}, name) => params.shots && page.screenshot(name)

feature("a customer who has the village starts in it, and it is all they have here beside their account at the site", {
    when() {
        const {page} = PAYER
        page.goto("/qapps")
        page.waitFor(() => window.moqui && moqui.three && location.pathname.startsWith("/qapps/village"))
        shot(PAYER, "starts")
        const starts = page.evaluate(() => location.pathname)
        // the map: nothing that it asks for is refused
        page.goto("/qapps/village/Map")
        page.waitFor(() => document.querySelector(".m-town-house"))
        sleep(1500)
        const refused = page.evaluate(() => window.heard.refused)
        shot(PAYER, "map")
        page.locator("#m-account").click()
        const account = page.waitFor(() => document.querySelector("#m-account-site")?.closest("a, [href]")?.href || "")
        page.press("Escape")
        page.goto("/qapps/AppList")
        const apps = page.waitFor(() => {
            const paths = [...document.querySelectorAll("main a[href*='/qapps/']")].map(one => new URL(one.href).pathname)
            return paths.length && [...new Set(paths)]
        })
        shot(PAYER, "apps")
        return {starts, refused, account, apps}
    },
    then({starts, refused, account, apps}) {
        starts.startsWith("/qapps/village")
        assert.deepEqual(refused, [])
        account.startsWith("https://")
        assert.deepEqual(apps, ["/qapps/village"])
    }
})

feature("in the street a visitor is read as one, by name once they show it, and reads no name of staff they share no chat with", {
    when() {
        for (const person of [PAYER, GUEST, STAFF]) {
            enter(person)
            shot(person, "asked-" + person.username)
            answerAsk(person)
        }
        const before = [PAYER, GUEST, STAFF].map(person => readsOf(person, 2))
        // nothing that the visitor's page asks for is refused, as one such answer could close the village
        const refused = PAYER.page.evaluate(() => window.heard.refused)
        GUEST.page.press("o")
        GUEST.page.waitFor(() => document.querySelector(".m-three-folk .m-three-show-name"))
        shot(GUEST, "people")
        GUEST.page.locator(".m-three-folk .m-three-show-name").first().click()
        const named = [PAYER, STAFF].map(({page}) =>
            page.waitFor(() => {
                const {others} = moqui.three.village,
                    names = others.people.all.map(({id}) => others.nameOf(id)).sort()
                return names.some(name => name.startsWith("Greta")) && names
            })
        )
        shot(STAFF, "street")
        const parts = PAYER.page.evaluate(() => [".m-three-side", ".m-three-tours", ".m-three-talk", ".m-three-paths"].filter(one => document.querySelector(one))) // prettier-ignore
        return {before, refused, named, parts}
    },
    then({before, refused, named, parts}) {
        assert.deepEqual(before, [
            ["Someone", "Visitor"],
            ["Someone", "Visitor"],
            ["Visitor", "Visitor"]
        ])
        assert.deepEqual([refused, parts], [[], []])
        assert.deepEqual(named, [
            ["Greta Guest (visitor)", "Someone"],
            ["Greta Guest (visitor)", "Visitor"]
        ])
    }
})

feature(
    "at the counting house a visitor reads what waits for them and rings, staff behind the glass see and hear it, and nothing sent to the visitor tells of them",
    {
        when() {
            const {page} = PAYER,
                // what the socket says to them, without its numbers: the same words whoever is behind the glass
                kinds = (meanwhile = () => {}) => {
                    page.evaluate(() => (window.mark = window.heard.frames.length))
                    for (let second = 0; second < 4; second++) {
                        meanwhile(second)
                        sleep(1000)
                    }
                    return page.evaluate(() => [...new Set(window.heard.frames.slice(window.mark).filter(text => text.includes("three/counting")).map(text => text.replace(/-?\d+(\.\d+)?/g, "#")))].sort()) // prettier-ignore
                }
            page.evaluate(() => Object.assign(window.heard, {frames: [], answers: []}))
            goIn(PAYER, HOUSE)
            page.waitFor(() => moqui.three.village.presence.state === "in")
            const notice = page.locator(".m-three-behind").text()
            shot(PAYER, "front")
            const alone = kinds()

            goIn(STAFF, HOUSE)
            // the middle of the back, where there is ground
            const [x, z, wide, deep] = JSON.parse(files.read(`mod/millrace/world/${HOUSE}.json`)).zones.find(
                ({id}) => id === "back"
            ).area
            const standAt = off =>
                STAFF.page.evaluate(at => void moqui.three.village.walker.stand(at, 0), [x + wide / 2 + off, z + deep / 2 + 1])
            standAt(0)
            const seen = STAFF.page.waitFor(() => {
                const {others, presence, state} = moqui.three.village,
                    names = others.people.all.map(({id}) => others.nameOf(id))
                return presence.state === "in" && state.zone === "back" && names.length && names
            })
            STAFF.page.evaluate(() => {
                window.bells = 0
                moqui.three.village.presence.on(({type, what}) => void (type === "say" && what === "bell" && window.bells++))
            })
            // they came in by the front, where a visitor may see them as somebody without a name, and went out of sight: from then on they walk about there
            page.waitFor(() => !moqui.three.village.presence.people.length)
            sleep(1500)
            const beside = kinds(second => standAt(second % 2 ? 0.5 : -0.5))

            page.evaluate(() => moqui.three.village.goTo("cashier"))
            page.waitFor(() => moqui.three.village.state.action?.second?.kind === "ring")
            page.press("k")
            STAFF.page.waitFor(() => window.bells > 0)
            shot(STAFF, "behind")
            page.press("Enter")
            const reading = page.waitFor(() => {
                const one = document.querySelector(".m-three-station .m-three-reading[href]")
                return (
                    one && {
                        text: one.innerText
                            .trim()
                            .split("\n")
                            .find(text => /open/.test(text)),
                        href: one.href,
                        target: one.target
                    }
                )
            })
            shot(PAYER, "card")
            const told = page.evaluate(() => ({frames: window.heard.frames, answers: window.heard.answers, marks: moqui.three.village.presence.marks.length, people: moqui.three.village.presence.people.length})) // prettier-ignore
            PAYER.reading = reading
            return {notice, alone, seen, beside, reading, told}
        },
        then({notice, alone, seen, beside, reading, told: {frames, answers, marks, people}}) {
            notice == NOTICE
            assert.deepEqual(seen, ["Visitor"])
            !!reading.text.match(/^\d+ invoices? of yours (is|are) open/)
            // the frames of a place
            const of = frames.filter(text => text.includes("three/"))
            of.length > 0
            assert.deepEqual(of.filter(text => /"back"|"close"/.test(text)), []) // prettier-ignore
            assert.deepEqual([marks, people], [0, 0])
            assert.deepEqual(beside, alone)
            const all = [...frames, ...answers].join("\n")
            // of the menu the village's own pages alone
            assert.deepEqual([...new Set(all.match(/apps\/(?!village\b)[^"]*/g) || [])], [])
            assert.deepEqual([STAFF.name, "Wanda", STAFF.username, STAFF.userId, "Accounting", '"app":', "yard"].filter(text => all.includes(text)), []) // prettier-ignore
        }
    }
)

feature("the number at the counter opens the site, which lists as many once they have signed in there", {
    when() {
        const {text, href, target} = PAYER.reading,
            // where the counter opens in the village its answer has the site's own address as well
            url = href.includes("/village/Counter") ? PAYER.page.evaluate(async () => (await moqui.request("/qapps/village/Town/state?house=counting")).json.readings[0].url) : href, // prettier-ignore
            page = browser.newPage({viewport: {width: 1100, height: 760}, timeout: 20})
        page.goto(atPort(url))
        page.getByRole("link", {name: "Sign in", exact: true}).last().click()
        page.waitFor(() => /\/Login$/.test(location.pathname))
        page.getByLabel("Email or username", {exact: true}).fill(PAYER.username)
        page.getByLabel("Password", {exact: true}).fill("moqui")
        page.getByRole("button", {name: "Sign in", exact: true}).click()
        page.waitFor(() => !/\/Login$/.test(location.pathname))
        page.goto(atPort(url))
        if (params.shots) page.screenshot("site")
        const listed = page.evaluate(() => new Set(document.body.innerText.match(/Invoice \d+/g)).size)
        return {counted: Number(text.match(/\d+/)[0]), listed, isOut: href === url, target}
    },
    then({counted, listed, isOut, target}) {
        counted > 0
        listed == counted
        // in a tab of its own, unless the counter opens in the village
        !isOut || target === "_blank"
    }
})

feature(
    "where the installation lets the village show the site's page, the number opens it there, in a frame the site allows, with a way to the tab",
    {
        when() {
            const {page} = PAYER,
                {href} = PAYER.reading
            if (!href.includes("/village/Counter"))
                skip("three@pass-window is off: run with moqui_conf__three__pass_window=true in the environment")
            // the site's own address has nobody to answer it here, until the frame is led to the port of the test's server
            page.allowProblems(/ERR_CONNECTION_REFUSED/)
            page.goto(href.replace(/^https?:\/\/[^/]+/, ""))
            const frame = page.waitFor(() => {
            const one = document.querySelector("#CounterFrame")
            return one && {src: one.src, sandbox: one.getAttribute("sandbox"), out: document.querySelector("#CounterOut").href, target: document.querySelector("#CounterOut").target}
        }) // prettier-ignore
            // the site is at the port of the test's server, and so is what its answer allows
            page.evaluate(
                src =>
                    new Promise(done => Object.assign(document.querySelector("#CounterFrame"), {onload: () => done(true), src})),
                atPort(frame.src)
            )
            shot(PAYER, "counter")
            return {frame, policy: session().get(atPort(frame.src)).header("content-security-policy")}
        },
        then({frame, policy}) {
            frame.src == frame.out
            frame.target == "_blank"
            !frame.sandbox.includes("allow-top-navigation")
            !!policy.match(/frame-ancestors [^;]*http:\/\/127\.0\.0\.1:/)
        }
    }
)
