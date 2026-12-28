// What is done from the village (SpaceServices do#Act, Acts.js, ActServices.xml): each act does what the button of its app's own page
// does, for who may press it, and no more than that. It is refused in words to who may only view the app; what someone else has taken
// meanwhile stays theirs; what can be taken back is; and a count of the app is read anew after it.
// Run: ./moq test mr-three --spec Acts
const {call, inside, store, accountOf, join, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml"
const doors = ec.resource.script("component://mr-three/service/ironstone/three/DoorSources.js")
/** Who does what, and the house it is done in. */
const AGENT = "customerservice.agent",
    MANAGER = "customerservice.manager",
    TECHNICIAN = "maint.tech",
    WORKER = "people.manager",
    DEVELOPER = "joe.developer",
    PLANNER = "maint.planner"
const HOUSES = {
    customerservice: "mending",
    maintenance: "repair",
    people: "guild",
    projects: "proofyard"
}
const FREE_CASE = "BOSS_CS_CASE_FILTERS",
    FREE_ORDER = "BOSS_MNT_WO_VAN",
    ITEM = "IRON-3"

/** What an act answers the person, who stays signed in, with what it says to them besides, or the error it was refused with. */
function act(username, name, parameters, house = HOUSES[name.split(".")[0]]) {
    if (ec.user.username !== username) signIn(username)
    try {
        return inside(VILLAGE, () => {
            const answer = call("ironstone.three.SpaceServices.do#Act", {act: name, house, parameters})
            return {...answer, said: Array.from(ec.message.messageInfos || []).length}
        })
    } catch (error) {
        return {error: String(error.message), kind: ec.message.errorClass(error)}
    }
}
const assigneeOf = requestId =>
    Array.from(
        ec.entity
            .find("mantle.request.RequestParty")
            .condition({requestId, roleTypeId: "Assignee"})
            .conditionDate("fromDate", "thruDate", null)
            .list()
    ).map(row => row.partyId)
const partyOf = username => accountOf(username).partyId
const timersOf = username =>
    Array.from(
        ec.entity
            .find("mantle.work.time.TimeEntry")
            .condition({partyId: partyOf(username), thruDate: null})
            .list()
    ).filter(row => row.fromDate)
const punches = username =>
    ec.entity
        .find("mantle.humanres.attendance.AttendancePunch")
        .condition({partyId: partyOf(username)})
        .count()
/** What the clock of the worker offers just now: the act, which way, and what is asked first. */
function clockOffers() {
    signIn(WORKER)
    return inside("component://mr-boss/screen/People.xml", () =>
        Array.from(call("ironstone.three.TrackerSources.get#PeopleClock", {}).offers)
    ).map(({act: name, parameters, confirm}) => [name, parameters.directionEnumId, confirm])
}
/** What the person who is signed in can do at the stations of the proof yard just now, of what an app offers. */
const offersThere = (app = "Projects") =>
    ec.resource
        .script("component://mr-three/service/ironstone/three/Tracker.js")
        .offers("proofyard", app, {})
        .map(({act: name, station, parameters}) => [name, station, parameters.workEffortId || null])
/** An act, or the way back from the last one, as the pages of text send it: the error they are told, or "". */
function byPage(username, transition, parameters = {}) {
    if (ec.user.username !== username) signIn(username)
    ec.artifactExecution.enableAuthz()
    try {
        return screenTest("apps/village").renderMode("tui").render("Directory/" + transition, parameters, "post").errorMessages.join() // prettier-ignore
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
/** Run while every grant these people have of an app lets them view and nothing more. */
function onlyViewing(usernames, run) {
    const GRANT = "moqui.security.ArtifactAuthz",
        userIds = usernames.map(username => accountOf(username).userId),
        members = ec.entity.find("moqui.security.UserGroupMember").condition("userId", "in", userIds).list(),
        grants = Array.from(
            ec.entity
                .find(GRANT)
                .condition(
                    "userGroupId",
                    "in",
                    Array.from(members, row => row.userGroupId)
                )
                .condition("artifactGroupId", "not-equals", "THREE_WORLD")
                .condition("authzActionEnumId", "AUTHZA_ALL")
                .list()
        ).map(row => row.artifactAuthzId)
    const write = authzActionEnumId =>
        ec.entity.find(GRANT).condition("artifactAuthzId", "in", grants).updateAll({authzActionEnumId})
    write("AUTHZA_VIEW")
    try {
        return run()
    } finally {
        signIn("john.doe")
        write("AUTHZA_ALL")
        // what was offered to who may only look is kept a while
        ec.cache.getCache("mr-three.doors").clear()
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join(Object.fromEntries([AGENT, MANAGER, TECHNICIAN, WORKER, DEVELOPER, PLANNER].map(username => [username, []])))
        // another component's spec in the same database may have given them to someone: they are nobody's again
        ec.artifactExecution.disableEntityEca()
        try {
            for (const [entity, key] of [
                ["mantle.request.RequestParty", {requestId: FREE_CASE}],
                ["mantle.work.effort.WorkEffortParty", {workEffortId: FREE_ORDER}]
            ])
                ec.entity
                    .find(entity)
                    .condition({...key, roleTypeId: "Assignee"})
                    .deleteAll()
        } finally {
            ec.artifactExecution.enableEntityEca()
        }
        for (const {partyRelationshipId} of Array.from(
            ec.entity
                .find("mantle.party.PartyRelationship")
                .condition({fromPartyId: partyOf(WORKER), relationshipTypeEnumId: "PrtEmployee"})
                .list()
        ))
            store("mantle.humanres.employment.Employment", {partyRelationshipId, clockingEnabled: "Y"})
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("who may only view an app is refused each of its acts, in words, and nothing is changed", {
    when() {
        const tries = [
            [AGENT, "customerservice.act.takeCase", {requestId: FREE_CASE}],
            [AGENT, "customerservice.act.giveBackCase", {requestId: FREE_CASE, caseRevision: "1"}],
            [TECHNICIAN, "maintenance.act.takeOrder", {workEffortId: FREE_ORDER}],
            [WORKER, "people.act.punch", {directionEnumId: "AtdIn"}],
            [DEVELOPER, "projects.act.startTimer", {workEffortId: ITEM}],
            [DEVELOPER, "projects.act.stopTimer", {}],
            [DEVELOPER, "projects.act.discardTimer", {timeEntryId: "1"}]
        ]
        const before = {punches: punches(WORKER), timers: timersOf(DEVELOPER).length}
        const [answers, offered] = onlyViewing([AGENT, TECHNICIAN, WORKER, DEVELOPER], () => [
            tries.map(each => act(...each)),
            // nor is it offered
            clockOffers()
        ])
        return {
            tried: tries.map(([, name]) => name),
            answers,
            offered,
            before,
            after: {punches: punches(WORKER), timers: timersOf(DEVELOPER).length},
            taken: assigneeOf(FREE_CASE)
        }
    },
    then({tried, answers, offered, before, after, taken}) {
        // every act there is
        tried == Object.keys(ec.resource.script("component://mr-three/script/Acts.js").acts)
        answers.map(({error}) => error) ==
            ["Mending porch", "Mending porch", "Repair shed", "Guild kitchen", "Proof yard", "Proof yard", "Proof yard"].map(
                title => `You may look at ${title} and change nothing there`
            )
        answers.every(({kind}) => kind == "unauthorized")
        offered == []
        after == before
        taken == []
    }
})

feature("a case nobody has is taken by who works on cases, told of when someone else was first, and given back only as it was", {
    when() {
        const take = username => act(username, "customerservice.act.takeCase", {requestId: FREE_CASE}),
            back = (username, {parameters}) => act(username, "customerservice.act.giveBackCase", parameters)
        const keptBy = () => doors.keyOf("customerservice.door.cases")
        const taken = take(AGENT),
            held = assigneeOf(FREE_CASE)
        signIn(MANAGER)
        const before = keptBy(),
            // who may overwrite it on its page does not from here
            late = take(MANAGER),
            // and is shown nothing that was read before
            isAnew = keptBy() !== before,
            forged = back(MANAGER, taken.undo)
        // someone else was first between the reading of the case and the taking of it
        const raced = (() => {
            try {
                const {assign} = ec.resource.script("component://mr-three/service/ironstone/three/Acts.js")
                inside("component://mr-boss/screen/CustomerService.xml", () => {
                    call("mantle.party.PartyServices.setup#UserOrganizationInfo")
                    assign({requestId: FREE_CASE, caseRevision: "1"}, partyOf(MANAGER))
                })
            } catch (error) {
                return error.message
            }
        })()
        const given = back(AGENT, taken.undo)
        return {taken, held, late, isAnew, forged, raced, given, end: assigneeOf(FREE_CASE)}
    },
    then({taken, held, late, isAnew, forged, raced, given, end}) {
        taken.done && taken.text.startsWith("Case BOSS_CS_CASE_FILTERS is yours: ")
        taken.stale == ["mending"]
        taken.said == 0
        held == [partyOf(AGENT)]
        late.error == "Someone else has taken case BOSS_CS_CASE_FILTERS"
        isAnew
        forged.error.includes("has changed meanwhile")
        raced.startsWith("CASE_CHANGED: ")
        given.text == "Case BOSS_CS_CASE_FILTERS waits for someone again"
        given.undo == null
        end == []
    }
})

feature("a technician takes a work order nobody has, and what was kept of the house is asked for again", {
    when() {
        // what is counted at the door, by its source alone
        const mine = () =>
            inside("component://mr-boss/screen/Maintenance.xml", () =>
                Array.from(call("ironstone.three.DoorSources.get#MaintenanceOrders", {}).readings)
            ).find(({key}) => key === "maintenance.orders.mine").value
        // who plans the work and does not do it may not, and is told so without the name of a permission
        const planner = act(PLANNER, "maintenance.act.takeOrder", {workEffortId: FREE_ORDER})
        signIn(TECHNICIAN)
        const before = mine(),
            taken = act(TECHNICIAN, "maintenance.act.takeOrder", {workEffortId: FREE_ORDER})
        return {planner, before, taken, after: mine()}
    },
    then({planner, before, taken, after}) {
        planner.error == "Your access to Repair shed does not let you do this" && planner.kind == "unauthorized"
        taken.done && taken.undo == null
        taken.text == "Work order BOSS_MNT_WO_VAN is yours"
        taken.stale == ["repair"]
        after == before + 1
    }
})

feature("a person clocks in and out as their own clock offers it, and never for another", {
    when() {
        const clock = (directionEnumId, more = {}) => act(WORKER, "people.act.punch", {directionEnumId, ...more})
        // what their app offers them just now, which no station of the proof yard names
        const offered = clockOffers(),
            elsewhere = offersThere("People")
        const out = clock("AtdOut"),
            other = clock("AtdIn", {partyRelationshipId: "BOSS_PPL_TOMAS_EMP"}),
            unsaid = clock(null),
            came = clock("AtdIn", {operationKey: "SPEC1", partyId: "BOSS_PPL_TOMAS"}),
            repeated = clock("AtdIn", {operationKey: "SPEC1"}),
            went = clock("AtdOut")
        return {offered, elsewhere, out, other, unsaid, came, repeated, went, count: punches(WORKER)}
    },
    then({offered, elsewhere, out, other, unsaid, came, repeated, went, count}) {
        offered == [["people.act.punch", "AtdIn", "Clock in now? The time is recorded."]]
        elsewhere == []
        out.error == "Your clock says: Clocked out"
        other.error == "You have no clock here"
        unsaid.error == "Clock in or out"
        came.text.startsWith("Clocked in at ")
        repeated.text == came.text
        went.text.startsWith("Clocked out at ")
        count == 2
    }
})

feature(
    "the timer is the person's own: one item, taken back while it is new and not once it has time, and nobody else's is stopped",
    {
        when() {
            const start = () => act(DEVELOPER, "projects.act.startTimer", {workEffortId: ITEM}),
                undone = ({undo}) => act(DEVELOPER, undo.act, undo.parameters),
                stop = parameters => act(DEVELOPER, "projects.act.stopTimer", parameters)
            // what the station has by now, and the act by a page of text, which keeps the way back itself
            signIn(DEVELOPER)
            // on a Sunday evening the demo has this week as submitted, since it is Monday in UTC, and no timer starts in one that is
            ec.entity
                .find("mantle.work.time.Timesheet")
                .condition({partyId: partyOf(DEVELOPER)})
                .updateAll({statusId: "TmshInProcess"})
            const offered = [offersThere()],
                started = byPage(DEVELOPER, "act", {act: "projects.act.startTimer", house: "proofyard", parameters: JSON.stringify({workEffortId: ITEM})}), // prettier-ignore
                running = timersOf(DEVELOPER),
                same = start()
            offered.push(offersThere())
            const {timeEntryId} = store("mantle.work.time.TimeEntry", {partyId: partyOf(AGENT), fromDate: ec.user.nowTimestamp})
            const others = stop({timeEntryId}),
                back = byPage(DEVELOPER, "undoAct"),
                again = byPage(DEVELOPER, "undoAct"),
                left = timersOf(DEVELOPER).length
            // an hour later the page still shows its Undo
            const second = start()
            ec.entity
                .find("mantle.work.time.TimeEntry")
                .condition(second.undo.parameters)
                .updateAll({fromDate: new Date(Number(String(ec.user.nowTimestamp)) - 3600000)})
            const late = undone(second),
                goesOn = timersOf(DEVELOPER).length,
                stopped = stop({}),
                idle = stop({})
            return {
                offered,
                started,
                running,
                same,
                others,
                back,
                again,
                left,
                late,
                goesOn,
                stopped,
                idle,
                theirs: timersOf(AGENT).length
            }
        },
        then({offered, started, running, same, others, back, again, left, late, goesOn, stopped, idle, theirs}) {
            const [first, during] = offered
            // among those that another spec left them
            first.some(offer => offer.join() === ["projects.act.startTimer", "time", ITEM].join())
            first.length <= 3
            during == [["projects.act.stopTimer", "time", null]]
            started == ""
            running.map(row => row.workEffortId) == [ITEM]
            same.undo == null
            others.error == "No timer of yours is running"
            back == ""
            again == "There is nothing to take back any more"
            left == 0
            late.error == "Your timer has run for a minute or more: stop it, and its time is recorded"
            goesOn == 1
            stopped.text.startsWith("Timer stopped: 1")
            idle.error == "No timer of yours is running"
            theirs == 1
        }
    }
)

feature("an act is done in the house of its app, by its name and with what it needs, for who may enter the village", {
    when() {
        const {acts} = ec.resource.script("component://mr-three/script/Acts.js")
        const take = {requestId: FREE_CASE}
        const tried = {
            elsewhere: act(AGENT, "customerservice.act.takeCase", take, "repair"),
            unknown: act(AGENT, "customerservice.door.cases", take),
            unsaid: act(AGENT, "customerservice.act.takeCase", {requestId: [FREE_CASE]}),
            closed: act(AGENT, "people.act.punch", {directionEnumId: "AtdIn"}),
            stranger: act("customerservice.read", "customerservice.act.takeCase", take)
        }
        signIn("john.doe")
        return {
            ...tried,
            named: Object.keys(acts).sort(),
            declared: inside("component://mr-boss/screen/Maintenance.xml", () =>
                Array.from(
                    call("org.moqui.ui.ShellServices.get#Providers", {hook: "world-act"}).providerList,
                    ({sourceId, app}) => [sourceId, acts[sourceId]?.app === app]
                ).sort()
            )
        }
    },
    then({elsewhere, unknown, unsaid, closed, stranger, named, declared}) {
        elsewhere.error == "That cannot be done here"
        unknown.error == "That cannot be done here"
        unsaid.error == "Nothing was chosen to do this with"
        // an app that is not open to them is one that is not there
        closed.error == "That is not open to you"
        stranger.error.includes("is not authorized for AT_XML_SCREEN [component://mr-three/screen/village.xml]")
        declared == named.map(name => [name, true])
    }
})
