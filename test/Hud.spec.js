// What lies over the town for the person in it (TrackerServices get#HudState and store#Pin, and the walks of script/Walks.js), as the town's page asks
// for it: the first of their day and no more, only the ways that are open to them, the records in their satchel as they may see them today, and
// what each can do at a station by now.
// Run: ./moq test mr-three --spec Hud
const {call, inside, store, accountOf, join} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const DEVELOPER = "joe.developer",
    WORKER = "people.manager",
    READER = "catalog.reader",
    RECEIVER = "warehouse.receive",
    PINS = "THREE_SATCHEL",
    ITEM = "IRON-3",
    CASE = "BOSS_CS_CASE_FILTERS"
/** Who of them is in the village's group already. */
const membersOf = usernames =>
    Array.from(
        ec.entity
            .find("moqui.security.UserGroupMember")
            .condition("userGroupId", "THREE_WORLD_USERS")
            .condition(
                "userId",
                "in",
                usernames.map(username => accountOf(username).userId)
            ) // prettier-ignore
            .list()
    )
let before = [],
    clocks = []
const ask = (path, parameters = {}, method = null) =>
    screenTest("apps/village").renderMode("tui").render(path, parameters, method)
/** The answers of a person, with their own rights. */
function as(username, run) {
    login(username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
const hudOf = username => as(username, () => ask("Town/hud", {counts: "0.0"}).jsonObject)
const pin = (entity, id, isPinned = "Y") => {
    const {jsonObject, errorMessages} = ask("Town/pin", {entity, id, isPinned}, "post")
    return errorMessages.join() || jsonObject.satchel.map(one => one.id)
}
const offersOf = house =>
    ask("Town/state", {house}).jsonObject.acts.map(({act, parameters, station, confirm}) => ({act, parameters, station, confirm}))

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        const all = [DEVELOPER, WORKER, READER, RECEIVER]
        before = membersOf(all)
        join(Object.fromEntries(all.map(username => [username, []])))
    },
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        // the specs of a run share a database, and another asks as one of these without the grant
        for (const member of membersOf([DEVELOPER, WORKER, READER, RECEIVER]))
            if (!before.some(({userId}) => userId === member.userId)) member.delete()
        for (const employment of clocks) store("mantle.humanres.employment.Employment", employment)
        ec.entity
            .find("moqui.security.UserPreference")
            .condition({userId: accountOf(DEVELOPER).userId, preferenceKey: PINS})
            .deleteAll()
    }
})

feature(
    "the first of a person's day is told, what is late first, with its house; and where they work, with a way to change only what they can",
    {
        when() {
            const theirs = Object.fromEntries([RECEIVER, DEVELOPER].map(username => [username, hudOf(username)]))
            login(DEVELOPER)
            const all = inside("component://mr-boss/screen/Commons.xml", () =>
                call("ironstone.commons.CommonsServices.get#TodayView", {itemLimit: 1})
            )
            login("john.doe")
            const chosen = ec.user.getPreference("ACTIVE_ORGANIZATION")
            ec.user.setPreference("ACTIVE_ORGANIZATION", "ORG_ZIZI_RETAIL")
            const {scope: one} = inside("component://mr-boss/screen/Accounting.xml", () =>
                call("ironstone.three.TrackerSources.get#AccountingScope", {})
            )
            ec.user.setPreference("ACTIVE_ORGANIZATION", chosen)
            return {theirs, one, counts: all.counts}
        },
        then({theirs, one, counts}) {
            // who has chosen one of theirs can choose another
            one.path == "Accounting/Home"
            const {tracker, scope} = theirs[DEVELOPER]
            assert.equal(tracker.lines.length, 3)
            assert.deepEqual([...tracker.lines].sort((a, b) => b.late - a.late), tracker.lines) // prettier-ignore
            assert.deepEqual([tracker.counts.overdue, tracker.counts.today], [counts.overdue, counts.dueToday])
            const [first] = tracker.lines
            assert.deepEqual([first.house, first.path, first.late], ["proofyard", "Projects/WorkItems/WorkItemDetail", true])
            assert.deepEqual(scope, {organization: {text: "Biziwork Services", path: null}, facility: null})
            // of several organizations and none chosen, that is what is said, and the way there is for who has it
            const {organization, facility} = theirs[RECEIVER].scope
            assert.deepEqual([organization, facility.path], [{text: "All your organizations (2)", path: null}, "Warehouse/Home"])
        }
    }
)

feature(
    "a satchel holds five records, by their ids alone, each as the person may see it now, and refuses what they may not see",
    {
        when() {
            const items = Array.from(
                ec.entity
                    .find("mantle.work.effort.WorkEffort")
                    .condition("workEffortId", "in", [ITEM, "IRON-4", "ACME-3", "ACME-4", "SUPP-1"])
                    .list(),
                row => row.workEffortId
            ).sort()
            const WORK = "mantle.work.effort.WorkEffort"
            return as(DEVELOPER, () => {
                const filled = items.map(id => pin(WORK, id)).pop(),
                    sixth = pin(WORK, "BLUTH-1"),
                    hidden = pin("mantle.request.Request", CASE),
                    out = pin(WORK, items[1], "N"),
                    kept = ec.user.getPreference(PINS)
                // one of an app that is not theirs, and one that is no more, were put in when they could see them
                ec.user.setPreference(
                    PINS,
                    JSON.stringify([
                        ["mantle.request.Request", CASE],
                        [WORK, "GONE"],
                        [WORK, ITEM]
                    ])
                )
                const {satchel} = ask("Town/hud", {anew: "Y"}).jsonObject
                return {items, filled, sixth, hidden, out, kept: JSON.parse(kept), satchel}
            })
        },
        then({items, filled, sixth, hidden, out, kept, satchel}) {
            assert.equal(items.length, 5)
            assert.deepEqual(filled, items)
            sixth == "The satchel holds five records: take one out first"
            hidden == "No page of an app shows you this, so it cannot go into the satchel"
            const left = items.filter((_, at) => at !== 1)
            assert.deepEqual(out, left)
            assert.deepEqual(kept, left.map(id => ["mantle.work.effort.WorkEffort", id])) // prettier-ignore
            assert.deepEqual(satchel.map(({id, title, house}) => [id, title, house]), [[ITEM, "Expand and collapse rows", "proofyard"]]) // prettier-ignore
        }
    }
)

feature(
    "a station offers what can be done by now to who has its app; on the pages of text it is done, taken back once, and refused in the app's words",
    {
        when() {
            const page = (path, parameters = {}, method = null) =>
                screenTest("apps/village").renderMode("html").render(path, parameters, method)
            const others = as(READER, () => offersOf("proofyard"))
            const theirs = as(DEVELOPER, () => {
                const before = offersOf("proofyard"),
                    [{act, parameters}] = before
                // as a page sends it: the parameters as they were offered, in one text
                page("Room/act", {act, house: "proofyard", parameters: JSON.stringify(parameters)}, "post")
                const room = page("Room", {house: "proofyard"}).output,
                    directory = page("Directory", {townWalk: "distribution"}).output
                page("Room/undoAct", {house: "proofyard"}, "post")
                const after = offersOf("proofyard")
                const refusals = [
                    page("Room/undoAct", {house: "proofyard"}, "post"),
                    page("Directory/act", {act: "customerservice.act.takeCase", house: "mending", parameters: JSON.stringify({requestId: CASE})}, "post") // prettier-ignore
                ].map(({errorMessages}) => errorMessages.join())
                return {before, room, directory, after, refusals}
            })
            return {...theirs, others}
        },
        then({before, room, directory, after, refusals, others}) {
            const has = (text, ...words) => words.filter(word => text.includes(word))
            assert.ok(before.length > 0 && before.length <= 3)
            assert.ok(before.every(({act, station}) => act === "projects.act.startTimer" && station === "time"))
            before[0].parameters.workEffortId == ITEM
            assert.deepEqual(has(room, "Start the timer", "Stop the timer", "Undo"), ["Stop the timer", "Undo"])
            const said = ["Undo", "Your day", "Expand and collapse rows", "Biziwork Services", "Pick, pack and ship", "Not open to you"] // prettier-ignore
            assert.deepEqual(has(directory, ...said), said)
            assert.deepEqual(after, before)
            assert.deepEqual(refusals, ["There is nothing to take back any more", "That is not open to you"])
            assert.deepEqual(others, [])
        }
    }
)

feature("a person's clock offers what it does next, and asks first; one who does not clock has none", {
    when() {
        const offers = () =>
            inside("component://mr-boss/screen/People.xml", () =>
                Array.from(call("ironstone.three.TrackerSources.get#PeopleClock", {}).offers)
            )
        const {partyId} = accountOf(WORKER)
        const jobs = Array.from(
            ec.entity
                .find("mantle.party.PartyRelationship")
                .condition({fromPartyId: partyId, relationshipTypeEnumId: "PrtEmployee"})
                .list(),
            row => row.partyRelationshipId
        )
        const EMPLOYMENT = "mantle.humanres.employment.Employment"
        clocks = jobs.map(partyRelationshipId => ({
            partyRelationshipId,
            clockingEnabled: ec.entity.find(EMPLOYMENT).condition({partyRelationshipId}).one()?.clockingEnabled || "N"
        }))
        // the demo's owner has People, and no clock
        login("john.doe")
        const none = offers()
        for (const partyRelationshipId of jobs) store(EMPLOYMENT, {partyRelationshipId, clockingEnabled: "Y"})
        login(WORKER)
        const some = offers()
        login("john.doe")
        return {none, some}
    },
    then({none, some}) {
        assert.deepEqual(none, [])
        assert.ok(some.length > 0)
        for (const {act, confirm} of some) {
            act == "people.act.punch"
            confirm.endsWith("The time is recorded.")
        }
    }
})

feature(
    "every page that a walk has to try is there, and a house that is not open to the person stays a stop and is told as that",
    {
        when() {
            const walksOf = username => as(username, () => ask("Town/walks").jsonObject.walks)
            const {written} = ec.resource.script("component://mr-three/script/Walks.js"),
                plan = ec.resource.script("component://mr-three/script/Town.js").layout()
            return {written: written(), all: walksOf("john.doe"), few: walksOf(READER), plan}
        },
        then({written, all, few, plan}) {
            assert.equal(written.length, 7)
            for (const [at, walk] of written.entries()) {
                const {id, stops, path} = walk
                assert.deepEqual([all[at].id, few[at].id], [id, id])
                const lost = stops.filter((stop, index) => !!stop.try !== !!all[at].stops[index].try).map(stop => `${id}: ${stop.try.screen}`) // prettier-ignore
                assert.deepEqual(lost, [])
                assert.ok(
                    all[at].stops.every(({say, title}) => say && title),
                    id
                )
                if (path)
                    assert.deepEqual(
                        all[at].stops.map(({say}) => say),
                        plan.paths.find(one => one.id === path).stops.map(({what}) => what)
                    )
                assert.equal(few[at].stops.length, stops.length)
            }
            const barn = few.find(({id}) => id === "distribution").stops[3]
            assert.deepEqual([barn.at, barn.door, barn.path, barn.try], ["barn", "shuttered", null, null])
        }
    }
)
