// What lies over the town for the person in it (TrackerServices get#HudState and store#Pin, and the walks of script/Walks.js), as the town's page asks
// for it: the first of their day and no more, only the ways that are open to them, the records in their satchel as they may see them today, and
// the stops of a walk that are not theirs. What they can do at a station is Acts.spec's, and the same as text Village.spec's.
// Run: ./moq test mr-three --spec Hud
const {call, inside, accountOf, join, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const DEVELOPER = "joe.developer",
    READER = "catalog.reader",
    PINS = "THREE_SATCHEL",
    WORK = "mantle.work.effort.WorkEffort",
    ITEM = "IRON-3",
    ITEMS = ["ACME-3", "ACME-4", ITEM, "IRON-4", "SUPP-1"],
    CASE = ["mantle.request.Request", "BOSS_CS_CASE_FILTERS"]
/** Who of them is in the village's group already. */
const members = () =>
    Array.from(
        ec.entity
            .find("moqui.security.UserGroupMember")
            .condition("userGroupId", "THREE_WORLD_USERS")
            .condition(
                "userId",
                "in",
                [DEVELOPER, READER].map(username => accountOf(username).userId)
            ) // prettier-ignore
            .list()
    )
let before = []
const ask = (path, parameters = {}, method = null) =>
    screenTest("apps/village").renderMode("tui").render(path, parameters, method)
/** The answers of a person, with their own rights. */
function as(username, run) {
    signIn(username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
const pin = (entity, id, isPinned = "Y") => {
    const {jsonObject, errorMessages} = ask("Town/pin", {entity, id, isPinned}, "post")
    return errorMessages.join() || jsonObject.satchel.map(one => one.id)
}
const keep = records => ec.user.setPreference(PINS, JSON.stringify(records))

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        before = members()
        join({[DEVELOPER]: [], [READER]: []})
    },
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        // the specs of a run share a database, and another asks as one of these without the grant
        for (const member of members()) if (!before.some(({userId}) => userId === member.userId)) member.delete()
        ec.entity
            .find("moqui.security.UserPreference")
            .condition({userId: accountOf(DEVELOPER).userId, preferenceKey: PINS})
            .deleteAll()
    }
})

feature(
    "a satchel holds five records, by their ids alone, and refuses what the person may not see; the first of their day is told, what is late first",
    {
        when() {
            const seen = as(DEVELOPER, () => {
                keep(ITEMS.slice(0, 4).map(id => [WORK, id]))
                const filled = pin(WORK, ITEMS[4]),
                    sixth = pin(WORK, "BLUTH-1"),
                    hidden = pin(...CASE),
                    out = pin(WORK, ITEMS[1], "N"),
                    kept = JSON.parse(ec.user.getPreference(PINS))
                // one of an app that is not theirs, and one that is no more, were put in when they could see them
                keep([CASE, [WORK, "GONE"], [WORK, ITEM]])
                const hud = ask("Town/hud", {counts: "0.0"}).jsonObject
                // the shell keeps whatever it is sent under any name: no more of it is read than there can be
                keep(Array(50).fill(ITEMS.map(id => [WORK, id])).flat()) // prettier-ignore
                const many = ask("Town/hud", {counts: "0.0"}).jsonObject.satchel.map(({id}) => id)
                return {filled, sixth, hidden, out, kept, hud, many}
            })
            signIn(DEVELOPER)
            const {counts} = inside("component://mr-boss/screen/Commons.xml", () =>
                call("ironstone.commons.CommonsServices.get#TodayView", {itemLimit: 1})
            )
            signIn("john.doe")
            const chosen = ec.user.getPreference("ACTIVE_ORGANIZATION")
            ec.user.setPreference("ACTIVE_ORGANIZATION", "ORG_ZIZI_RETAIL")
            const {scope: one} = inside("component://mr-boss/screen/Accounting.xml", () =>
                call("ironstone.three.TrackerSources.get#AccountingScope", {})
            )
            ec.user.setPreference("ACTIVE_ORGANIZATION", chosen)
            return {...seen, counts, one}
        },
        then({filled, sixth, hidden, out, kept, hud, many, counts, one}) {
            assert.deepEqual(many, ITEMS)
            assert.deepEqual(filled, ITEMS)
            sixth == "The satchel holds five records: take one out first"
            hidden == "No page of an app shows you this, so it cannot go into the satchel"
            const left = ITEMS.filter((_, at) => at !== 1)
            assert.deepEqual(out, left)
            assert.deepEqual(kept, left.map(id => [WORK, id])) // prettier-ignore
            const {tracker, scope, satchel} = hud
            assert.deepEqual(satchel.map(({id, title, house}) => [id, title, house]), [[ITEM, "Expand and collapse rows", "proofyard"]]) // prettier-ignore

            assert.equal(tracker.lines.length, 3)
            assert.deepEqual([...tracker.lines].sort((a, b) => b.late - a.late), tracker.lines) // prettier-ignore
            // the tasks by themselves, and with the events and what waits in the apps all that there is
            const {overdue, today, others, more} = tracker.counts,
                events = counts.eventsToday - counts.laterToday
            assert.deepEqual([overdue, today], [counts.overdue, counts.dueToday - events])
            assert.deepEqual([overdue + today + others, others - events - counts.laterToday > 0], [more + 3, true])
            const [first] = tracker.lines
            assert.deepEqual([first.house, first.path, first.late], ["proofyard", "Projects/WorkItems/WorkItemDetail", true])
            // where they work, with a way to choose for who has more than one, and who has chosen one can choose another
            assert.deepEqual(scope, {organization: {text: "Biziwork Services", isChosen: true, path: null}, facility: null})
            one.path == "Accounting/Home"
        }
    }
)

feature("a record that is shut to the person since, or has another title, is so in their satchel and on the job board at once", {
    when() {
        const [entity, id] = CASE,
            agent = accountOf("customerservice.agent"),
            teams = () => ec.entity.find("mantle.party.PartyRelationship").condition({fromPartyId: agent.partyId, relationshipTypeEnumId: "PrtServiceTeam"}), // prettier-ignore
            the = () => ec.entity.find(entity).condition({requestId: id}),
            before = Array.from(teams().list(), ({partyRelationshipId, thruDate}) => ({partyRelationshipId, thruDate})),
            {requestName} = the().one()
        signIn("customerservice.agent")
        // the sources alone, asked for the same each time: the record in the satchel, and whether its slip hangs on the board
        const titles = () => [
            ...inside("component://mr-boss/screen/Commons.xml", () =>
                Array.from(
                    call("ironstone.three.TrackerSources.get#CommonsRecords", {records: [{entity, id}]}).records,
                    one => one.title
                )
            ),
            ...inside("component://mr-boss/screen/CustomerService.xml", () =>
                Array.from(call("ironstone.three.StreetSources.get#CustomerServiceCases", {}).slips || [])
            )
                .filter(slip => slip.id === id)
                .map(({title}) => title)
        ]
        try {
            const seen = [titles()]
            the().updateAll({requestName: "Another title"})
            seen.push(titles())
            teams().updateAll({thruDate: "2020-01-01 00:00:00"})
            return {seen: [...seen, titles()]}
        } finally {
            the().updateAll({requestName})
            for (const {partyRelationshipId, thruDate} of before)
                ec.entity.find("mantle.party.PartyRelationship").condition({partyRelationshipId}).updateAll({thruDate})
        }
    },
    then({seen}) {
        assert.deepEqual(seen, [Array(2).fill("When do the replacement filters ship?"), Array(2).fill("Another title"), []])
    }
})

feature(
    "a house or a station that is not open to the person stays a stop of a walk and is told as that, with the sentence of its path",
    {
        when() {
            const plan = ec.resource.script("component://mr-three/script/Town.js").layout(),
                item = name => ({name, title: name}),
                // one who has Commerce and no more of it than its Home
                menus = {
                    getMenuItems: path => (path === "/apps" ? ["Commerce"] : path === "/apps/Commerce" ? ["Home"] : []).map(item)
                }
            return {
                walks: as(READER, () => ask("Town/walks").jsonObject.walks),
                bare: ec.resource.script("component://mr-three/script/Walks.js").view(menus),
                plan
            }
        },
        then({walks, bare, plan}) {
            assert.equal(walks.length, 7)
            for (const {id, stops, path} of walks) {
                assert.ok(stops.every(({say, title}) => say && title), id) // prettier-ignore
                const along = plan.paths.find(one => one.id === path)
                if (along) assert.deepEqual(stops.map(({say}) => say), along.stops.map(({what}) => what)) // prettier-ignore
            }
            // the numbers are those in the paving: a house behind the shut gates of the works has none, and is told all the same
            const {count, stops} = walks.find(({id}) => id === "improvement"),
                numbers = isBehind => stops.filter(({at}) => (at === "drawing") === isBehind).map(({number}) => number)
            assert.deepEqual([count, numbers(false), numbers(true).filter(Boolean)], [5, [1, 2, 3, 4, 5], []])
            const barn = walks.find(({id}) => id === "distribution").stops[3]
            assert.deepEqual([barn.at, barn.door, barn.path, barn.try], ["barn", "shuttered", null, null])
            // a station is there where it is theirs; else it is said what there is: the front of the house, or that the place is shut
            const placeOf = (all, id, house) => {
                const {station, front, isStationShut} = all.find(walk => walk.id === id).stops.findLast(({at}) => at === house)
                return [station, front, isStationShut]
            }
            assert.deepEqual(
                [
                    ["procurement", "pattern"],
                    ["procurement", "barn"],
                    ["distribution", "printyard"],
                    ["first-visit", "counting"]
                ].map(one => placeOf(walks, ...one)),
                [
                    ["samples", undefined, undefined],
                    [null, undefined, undefined],
                    [null, "Front office", undefined],
                    ["cashier", undefined, undefined]
                ]
            )
            assert.deepEqual(placeOf(bare, "distribution", "markethall"), [null, undefined, true])
        }
    }
)
