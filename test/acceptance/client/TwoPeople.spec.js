// Two people in the town at the same time, each in a browser of their own over the server's own socket: they are asked first, then see each other
// walk; the back of a house stays behind its glass, whatever a script asks for there; a right that is taken away ends the back within a minute;
// who chose to be seen nowhere is sent to nobody; and once they are gone nothing of it is in the database, the server's log in it included. What the server admits is
// Presence's (test/), what the page makes of it VillagePeople's (test/client).
const WALKER = {username: "new.walker", name: "Wanda Walker", userId: "THREE_NEW_WALKER"},
    PORTER = {username: "new.porter", name: "Peter Porter", userId: "THREE_NEW_PORTER"}
let admin, walker, porter, before
spec({
    timeout: 60,
    setupSpec() {
        admin = session({user: "john.doe"})
        admin.get("/apps/system/dashboard", {follow: true})
        for (const person of [WALKER, PORTER]) {
            const page = browser.newPage({user: person.username, viewport: {width: 1280, height: 860}, timeout: 30})
            page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
            enter(page)
            person.page = page
        }
        walker = WALKER.page
        porter = PORTER.page
        before = traces()
    }
})

function enter(page, room = "") {
    page.goto("/qapps/village/Town" + (room && "?room=" + room))
    page.waitFor(() => window.moqui && moqui.three && moqui.three.village && document.querySelector(".m-three-hud.is-ready"))
    page.evaluate(() => moqui.three.village.setStill(true))
}
function rowsOf(sqlText) {
    const {errors, results = []} = admin.post("/apps/tools/Sql/run", {form: {sqlText, limit: 5000}}).json(),
        [{records, error} = {}] = results
    if (errors || error) throw new Error(errors || error)
    return records
}
/** What is counted in a table: `place`, rows with a place as the rooms name it; `where`, rows of one of the two with a place as a value of its
 *  own or as the room of the town's address; `person`, rows of one of the two. The names are in halves, as the statements are kept too. */
const isPerson = "each::text ~ ('THREE_' || 'NEW_(WALKER|PORTER)|new[.]' || '(walker|porter)')",
    counts = [
        "each::text ~ ('three' || '/(street|counting)')",
        `${isPerson} AND each::text ~ ('(^|room=|[^[:alnum:]=/.-])(str' || 'eet|coun' || 'ting)($|[^[:alnum:]=/.-])')`,
        isPerson
    ].map(part => `count(*) FILTER (WHERE ${part})`)
/** These of each table that has any, the server's log and spans (search.otel_logs, search.otel_spans) among them. */
function traces() {
    const tables = rowsOf(`SELECT quote_ident(table_schema) || '.' || quote_ident(table_name) FROM information_schema.tables
            WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')`).flat(),
        all = {}
    for (let at = 0; at < tables.length; at += 100)
        for (const [
            name,
            ...found
        ] of rowsOf(tables.slice(at, at + 100).map(name => `SELECT '${name}', ${counts} FROM ${name} each`).join(" UNION ALL "))) // prettier-ignore
            if (found.some(Number)) all[name] = found.map(Number)
    return all
}
/** The tables with rows of the two that are of their signing in, their pages and what they chose, of the right that was taken away and of this search. */
const OF_USE = [
    "public.database_audit",
    "public.entity_audit_log",
    "public.http_session",
    "public.notification_message",
    "public.notification_message_user",
    "public.secret_access_log",
    "public.user_login_history",
    "public.user_preference",
    "public.visit",
    "search.otel_logs",
    "search.otel_spans"
]
/** Whom the page has, and how many behind the glass. */
const seen = page =>
    page.evaluate(() => {
        const {state, people, marks, shown} = moqui.three.village.presence
        return {state, shown, names: people.map(({name}) => name), marks: marks.length}
    })
const stands = (page, at) => page.evaluate(at => void moqui.three.village.walker.stand(at, 0), at)

feature("each is asked first and sees nobody until then; then they see each other walk", {
    when() {
        const before = [seen(walker), seen(porter)]
        walker.locator(".m-three-ask .m-town-do").first().click()
        walker.waitFor(() => moqui.three.village.presence.state === "in")
        // one who is there alone, and the other who has not said yet
        const alone = seen(walker).names
        porter.locator(".m-three-ask .m-town-do").first().click()
        // what they are called may come a moment after them
        for (const page of [walker, porter]) page.waitFor(() => moqui.three.village.presence.people[0]?.name)
        const met = [seen(walker).names, seen(porter).names]
        stands(porter, [0, 30])
        const spot = () => {
            const {presence} = moqui.three.village,
                at = presence.at(presence.people[0].id)
            return at && Math.abs(at.z - 30) < 0.1 ? [Math.round(at.x), Math.round(at.z)] : null
        }
        const stood = walker.waitFor(spot)
        // on foot from there: it is seen on the way, between two reports of it
        porter.evaluate(() => {
            const {village} = moqui.three
            village.setStill(false)
            village.goTo([0, 10])
        })
        const way = walker.waitFor(() => {
            const {presence} = moqui.three.village,
                {z, gait} = presence.at(presence.people[0].id)
            return z < 27 && z > 12 && gait ? [z, gait] : null
        })
        porter.evaluate(() => moqui.three.village.setStill(true))
        if (params.shots) walker.screenshot("met")
        return {before, alone, met, stood, way}
    },
    then({before, alone, met, stood, way}) {
        const nobody = {state: "off", shown: false, names: [], marks: 0}
        assert.deepEqual(before, [nobody, nobody])
        assert.deepEqual(alone, [])
        assert.deepEqual(met, [[PORTER.name], [WALKER.name]])
        assert.deepEqual(stood, [0, 30])
        way[1] > 0
    }
})

feature(
    "behind the glass there is somebody and no more, whatever is asked for; the right to the back ends within a minute of being taken away",
    {
        when() {
            enter(walker, "counting")
            enter(porter, "counting")
            const [room] = [JSON.parse(files.read("mod/millrace/world/counting.json"))],
                middle = ({area: [x, z, wide, deep]}) => [x + wide / 2, z + deep / 2],
                zone = id => room.zones.find(one => one.id === id)
            // where there is ground, in the back and beside no bay
            const behind = [middle(zone("back"))[0], middle(zone("back"))[1] + 1]
            stands(walker, behind)
            for (const page of [walker, porter]) page.waitFor(() => moqui.three.village.presence.state === "in")
            // she comes in by the front, where she has a name: the rest begins once the server has her in the back
            porter.waitFor(() => {
                const {marks, people} = moqui.three.village.presence
                return marks.length === 1 && !people.length
            })
            // everything the socket says to someone in the front who has a script of their own, and all that it asks for
            const script = ws.connect("/notws", {session: session({user: PORTER.username})}),
                told = [],
                hear = seconds => {
                    for (const until = Date.now() + seconds * 1000; Date.now() < until; ) {
                        const text = script.receive({timeout: 1})
                        if (text) told.push(text)
                    }
                },
                say = frame => script.send(JSON.stringify(frame))
            say({room: "join", place: "three/counting", at: middle(zone("front")), turn: 0, no: 1})
            hear(3)
            say({room: "at", at: behind, turn: 0, gait: 0})
            say({room: "at", at: middle(zone("close")), turn: 0, gait: 0})
            say({room: "say", what: "wave", at: behind})
            say({room: "say", what: "wave", to: 1})
            hear(2)
            stands(walker, [behind[0] + 1, behind[1]])
            hear(3)
            say({room: "join", place: "three/guild", at: [2, 2], turn: 0, no: 2})
            hear(2)
            script.close()
            // the server's frames have their members in any order
            const frames = told.filter(text => JSON.parse(text).room),
                glass = porter.waitFor(() => {
                    const {marks, people} = moqui.three.village.presence
                    return marks.length ? [people.map(({name}) => name), marks.length] : null
                })
            // Accounting is taken away while she stands in its back
            walker.evaluate(() => {
                window.told = []
                moqui.three.village.presence.on(({type, why, full}) => window.told.push({type, why, full}))
            })
            const rights = rowsOf(`SELECT user_group_member_id FROM user_group_member WHERE user_id = '${WALKER.userId}' AND user_group_id LIKE 'BOSS_ACCOUNTING%'`),
            end = thruDate => rights.forEach(([userGroupMemberId]) => admin.post("/apps/system/Security/UserAccount/UserAccountDetail/updateUserGroupMember", {form: {userGroupMemberId, userId: WALKER.userId, thruDate}})) // prettier-ignore
            end("2026-01-02 00:00:00")
            const since = Date.now()
            // she sees the back in full no more, and stands in none of it
            walker.waitFor(() => window.told.some(({type, why, full}) => (type === "joined" && !full.includes("back")) || (type === "left" && why)), {timeout: 70}) // prettier-ignore
            const seconds = (Date.now() - since) / 1000
            end("")
            return {frames, glass, rights: rights.length, seconds}
        },
        then({frames, glass, rights, seconds}) {
            const all = frames.join("\n"),
                of = kind => frames.map(text => JSON.parse(text)).filter(({room}) => room === kind)
            assert.deepEqual(of("joined").map(({full, veiled}) => [full, veiled]), [[["front"], ["back"]]]) // prettier-ignore
            // she is there, and moves, and is nobody
            of("snap").some(({veiled}) => (veiled || []).length === 1)
            !all.includes(WALKER.name)
            !all.includes("Wanda")
            !all.includes(WALKER.userId)
            assert.deepEqual(
                of("people").flatMap(frame => frame.in),
                []
            )
            assert.deepEqual(of("left").filter(({place}) => place === "three/guild").map(({why}) => why), ["refused"]) // prettier-ignore
            assert.deepEqual(glass, [[], 1])
            rights == 2
            seconds < 62
        }
    }
)

feature(
    "each tab of one person has a figure of its own, told apart by the letters of the tab for them and for others, and the same as it loads again",
    {
        when() {
            const second = browser.newPage({user: WALKER.username, viewport: {width: 1280, height: 860}, timeout: 30})
            second.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
            enter(walker)
            enter(porter)
            // she chose for all her pages before
            enter(second)
            stands(walker, [-2, 10])
            stands(second, [2, 10])
            const both = page => page.waitFor(() => {
            const {people, tab} = moqui.three.village.presence
            return people.length === 2 && people.some(one => one.tab) ? {tab, people: people.map(({name, tab, own}) => ({name, tab, own}))} : null
        }) // prettier-ignore
            const [first, other, his] = [both(walker), both(second), both(porter)]
            // where they stand is where each tab has them, to a tenth of a metre
            const spotOf = page => page.evaluate(() => moqui.three.village.walker.at.map(part => Math.round(part * 10) / 10)),
                spots = {[first.tab]: spotOf(walker), [other.tab]: spotOf(second)},
                apart = porter.evaluate(spots => void (window.spots = spots), spots) || porter.waitFor(() => {
                    const {presence} = moqui.three.village,
                        is = Object.fromEntries(presence.people.map(({id, tab}) => [tab, presence.at(id)])),
                        near = ([tab, [x, z]]) => is[tab] && Math.hypot(is[tab].x - x, is[tab].z - z) < 0.15
                    return Object.entries(window.spots).every(near)
                }) // prettier-ignore
            const shown = page => {
                page.keyboard.press("o")
                page.waitFor(() => document.querySelectorAll(".m-three-folk li button").length === 2)
                if (params.shots) page.screenshot(page === porter ? "tabs-his" : "tabs-hers")
                const told = page.evaluate(() => ({
                    text: document.querySelector(".m-three-folk p").textContent,
                    names: [...document.querySelectorAll(".m-three-folk li b")].map(one => one.textContent).sort()
                }))
                page.keyboard.press("Escape")
                return told
            }
            const words = [shown(walker), shown(porter)]
            enter(second)
            const again = both(second).tab
            second.close()
            porter.waitFor(() => moqui.three.village.presence.people.length === 1)
            const last = porter.evaluate(() => moqui.three.village.presence.people.map(({name, tab}) => [name, tab || ""]))
            return {first, other, his, spots, apart, words, again, last}
        },
        then({first, other, his, spots, apart, words, again, last}) {
            const [a, b] = [first.tab, other.tab],
                areLabels = /^[0-9a-f]{4} [0-9a-f]{4}$/.test(`${a} ${b}`)
            areLabels == true
            a != b
            first.people.some(one => one.own && one.tab === b)
            other.people.some(one => one.own && one.tab === a)
            assert.deepEqual(first.people.filter(one => !one.own).map(({name}) => name), [PORTER.name]) // prettier-ignore
            assert.deepEqual(his.people.map(({name, tab, own}) => [name, tab, !!own]).sort(), [a, b].sort().map(tab => [WALKER.name, tab, false])) // prettier-ignore
            apart
            Math.hypot(spots[a][0] - spots[b][0], spots[a][1] - spots[b][1]) > 1
            assert.deepEqual(words, [
            {text: `1 other person is here. You are here in another tab too, and this one is ${a}`, names: [PORTER.name, `Your tab ${b}`].sort()},
            {text: "2 other people are here", names: [a, b].map(tab => `${WALKER.name} · ${tab}`).sort()}
        ]) // prettier-ignore
            again == b
            assert.deepEqual(last, [[WALKER.name, ""]])
        }
    }
)

feature("one who chooses to be seen nowhere is gone at once and sees nobody; and once both are gone nothing of it is kept", {
    when() {
        enter(walker)
        enter(porter)
        for (const page of [walker, porter]) page.waitFor(() => moqui.three.village.presence.people.length === 1)
        porter.evaluate(() => moqui.three.village.setShown("none"))
        walker.waitFor(() => !moqui.three.village.presence.people.length)
        const none = [seen(walker), seen(porter)]
        for (const page of [walker, porter]) page.close()
        // the log comes to its table a moment later
        sleep(3000)
        const after = traces(),
            of = index => Object.keys(after).filter(name => after[name][index]),
            grown = of(2).filter(name => after[name][2] > (before[name]?.[2] || 0) && !OF_USE.includes(name)),
            // that the search would have found them
            [control] = rowsOf(`SELECT ${counts} FROM (VALUES ('three/street', 1), ('${WALKER.userId} counting', 2), ('${WALKER.userId} Town?room=' || 'counting', 3)) each`).map(row => row.map(Number)) // prettier-ignore
        return {none, place: of(0), where: of(1), grown, hasLog: !!after["search.otel_logs"], control}
    },
    then({none, place, where, grown, hasLog, control}) {
        assert.deepEqual(none, [
            {state: "in", shown: true, names: [], marks: 0},
            {state: "off", shown: false, names: [], marks: 0}
        ])
        assert.deepEqual([control, hasLog], [[1, 2, 2], true])
        assert.deepEqual([place, where, grown], [[], [], []])
    }
})
