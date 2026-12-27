// Two people in the town at the same time, each in a browser of their own over the server's own socket: they are asked first, then see each other
// walk; the back of a house stays behind its glass, whatever a script asks for there; a right that is taken away ends the back within a minute;
// who chose to be seen nowhere is sent to nobody; and once they are gone nothing of it is in the database. What the server admits is
// Presence's (test/), what the page makes of it VillagePeople's (test/client).
const WALKER = {username: "new.walker", name: "Wanda Walker", userId: "THREE_NEW_WALKER"},
    PORTER = {username: "new.porter", name: "Peter Porter", userId: "THREE_NEW_PORTER"}
let admin, walker, porter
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
        for (const page of [walker, porter]) page.waitFor(() => moqui.three.village.presence.people.length)
        const met = [seen(walker).names, seen(porter).names]
        stands(porter, [0, 30])
        const spot = () => {
            const {presence} = moqui.three.village,
                at = presence.at(presence.people[0].id)
            return at && Math.abs(at.z - 30) < 0.1 ? [at.x, at.z] : null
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
            const frames = told.filter(text => text.startsWith('{"room":')),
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
            end = thruDate => rights.forEach(([userGroupMemberId]) => admin.post("/apps/system/Security/UserAccount/UserAccountDetail/updateUserGroupMember", {form: {userGroupMemberId, thruDate}})) // prettier-ignore
            end("2026-01-02 00:00:00")
            const since = Date.now()
            // she sees the back in full no more, and stands in none of it
            walker.waitFor(() => window.told.some(({type, why, full}) => (type === "joined" && !full.includes("back")) || (type === "left" && why)), undefined, {timeout: 70}) // prettier-ignore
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

feature("one who chooses to be seen nowhere is gone at once and sees nobody; and once both are gone nothing of it is kept", {
    when() {
        enter(walker)
        enter(porter)
        for (const page of [walker, porter]) page.waitFor(() => moqui.three.village.presence.people.length === 1)
        porter.evaluate(() => moqui.three.village.setShown("none"))
        walker.waitFor(() => !moqui.three.village.presence.people.length)
        const none = [seen(walker), seen(porter)]
        for (const page of [walker, porter]) page.close()
        // each table's rows as text, for the name of a place where one of them was; the names are in halves, as the statements are kept too
        const tables = rowsOf(`SELECT quote_ident(table_schema) || '.' || quote_ident(table_name) FROM information_schema.tables
                WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')`).flat(),
            found = part => {
                const all = []
                for (let at = 0; at < tables.length; at += 100)
                    all.push(...rowsOf(tables.slice(at, at + 100).map(name => `SELECT '${name}' FROM ${name} each WHERE ${part} HAVING count(*) > 0`).join(" UNION ALL ")).flat()) // prettier-ignore
                return all
            },
            kept = found("each::text LIKE '%three' || '/street%' OR each::text LIKE '%three' || '/counting%'")
        return {none, kept, there: found(`each::text LIKE '%${WALKER.userId}%'`).length}
    },
    then({none, kept, there}) {
        assert.deepEqual(none, [
            {state: "in", shown: true, names: [], marks: 0},
            {state: "off", shown: false, names: [], marks: 0}
        ])
        // the search finds what there is: her account and more
        there > 3
        assert.deepEqual(kept, [])
    }
})
