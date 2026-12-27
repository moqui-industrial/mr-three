// What is done from the village (SpaceServices do#Act, Acts.js, ActServices.xml): each act does what the button of its app's own page
// does, for who may press it, and no more than that. It is refused in words to who may only view the app; what someone else has taken
// meanwhile stays theirs; what can be taken back is; and a count of the app is read anew after it.
// Run: ./moq test mr-three --spec Acts
const {call, inside, readBaskets, store, accountOf, join} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml"
/** Who does what, and the house it is done in. */
const AGENT = "customerservice.agent",
    MANAGER = "customerservice.manager",
    TECHNICIAN = "maint.tech",
    WORKER = "people.manager",
    DEVELOPER = "joe.developer"
const HOUSES = {
    customerservice: "mending",
    maintenance: "repair",
    people: "guild",
    projects: "proofyard"
}
const FREE_CASE = "BOSS_CS_CASE_FILTERS",
    FREE_ORDER = "BOSS_MNT_WO_VAN",
    ITEM = "IRON-3"

/** What an act answers the person, with what it says to them besides, or the error it was refused with. */
function act(username, name, parameters, house = HOUSES[name.split(".")[0]]) {
    login(username)
    try {
        return inside(VILLAGE, () => {
            const answer = call("ironstone.three.SpaceServices.do#Act", {act: name, house, parameters})
            return {...answer, said: Array.from(ec.message.messageInfos || []).length}
        })
    } catch (error) {
        return {error: String(error.message), kind: ec.message.errorClass(error)}
    } finally {
        login("john.doe")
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
        write("AUTHZA_ALL")
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join(Object.fromEntries([AGENT, MANAGER, TECHNICIAN, WORKER, DEVELOPER].map(username => [username, []])))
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
            [DEVELOPER, "projects.act.stopTimer", {}]
        ]
        const before = {punches: punches(WORKER), timers: timersOf(DEVELOPER).length}
        const answers = onlyViewing([AGENT, TECHNICIAN, WORKER, DEVELOPER], () => tries.map(each => act(...each)))
        return {
            tried: tries.map(([, name]) => name),
            answers,
            before,
            after: {punches: punches(WORKER), timers: timersOf(DEVELOPER).length},
            taken: assigneeOf(FREE_CASE)
        }
    },
    then({tried, answers, before, after, taken}) {
        // every act there is
        tried == Object.keys(ec.resource.script("component://mr-three/script/Acts.js").acts)
        answers.map(({error}) => error) ==
            ["Mending porch", "Mending porch", "Repair shed", "Guild kitchen", "Proof yard", "Proof yard"].map(
                title => `You may look at ${title} and change nothing there`
            )
        answers.every(({kind}) => kind == "unauthorized")
        after == before
        taken == []
    }
})

feature("a case nobody has is taken by who works on cases, told of when someone else was first, and given back only as it was", {
    when() {
        const take = username => act(username, "customerservice.act.takeCase", {requestId: FREE_CASE}),
            back = (username, {parameters}) => act(username, "customerservice.act.giveBackCase", parameters)
        const reader = act(AGENT, "customerservice.act.takeCase", {requestId: "BOSS_CS_CASE_OTHER"})
        const taken = take(AGENT),
            held = assigneeOf(FREE_CASE),
            again = take(AGENT),
            // who may overwrite it on its page does not from here
            late = take(MANAGER),
            forged = back(MANAGER, taken.undo),
            given = back(AGENT, taken.undo),
            free = assigneeOf(FREE_CASE),
            twice = back(AGENT, taken.undo)
        // someone else was first between the reading of the case and the taking of it
        const raced = (() => {
            login(MANAGER)
            try {
                const {assign} = ec.resource.script("component://mr-three/service/ironstone/three/Acts.js")
                inside("component://mr-boss/screen/CustomerService.xml", () => {
                    call("mantle.party.PartyServices.setup#UserOrganizationInfo")
                    assign({requestId: FREE_CASE, caseRevision: taken.undo.parameters.caseRevision}, partyOf(MANAGER))
                })
            } catch (error) {
                return error.message
            } finally {
                login("john.doe")
            }
        })()
        return {reader, taken, held, again, late, forged, given, free, twice, raced, end: assigneeOf(FREE_CASE)}
    },
    then({reader, taken, held, again, late, forged, given, free, twice, raced, end}) {
        // another organization's case is one that is not there
        reader.error == "Case BOSS_CS_CASE_OTHER is not available"
        taken.done && taken.text.startsWith("Case BOSS_CS_CASE_FILTERS is yours: ")
        taken.stale == ["mending"]
        taken.said == 0
        held == [partyOf(AGENT)]
        again.error == "Case BOSS_CS_CASE_FILTERS is yours already"
        late.error == "Someone else has taken case BOSS_CS_CASE_FILTERS"
        forged.error.includes("has changed meanwhile")
        given.text == "Case BOSS_CS_CASE_FILTERS waits for someone again"
        given.undo == null
        free == []
        twice.error.includes("has changed meanwhile")
        raced.startsWith("CASE_CHANGED: ")
        end == []
    }
})

feature("a technician takes a work order nobody has, and what is kept of the house is asked for again for them alone", {
    when() {
        const parcel = username => {
            login(username)
            try {
                return readBaskets()
                    .find(({house}) => house === "repair")
                    .parcels.find(({key}) => key === "maintenance.orders.mine").value
            } finally {
                login("john.doe")
            }
        }
        const before = parcel(TECHNICIAN),
            taken = act(TECHNICIAN, "maintenance.act.takeOrder", {workEffortId: FREE_ORDER}),
            after = parcel(TECHNICIAN)
        const again = act(TECHNICIAN, "maintenance.act.takeOrder", {workEffortId: FREE_ORDER})
        return {before, taken, after, again}
    },
    then({before, taken, after, again}) {
        taken.done && taken.undo == null
        taken.text == "Work order BOSS_MNT_WO_VAN is yours"
        taken.stale == ["repair"]
        after == before + 1
        again.error == "Work order BOSS_MNT_WO_VAN is yours already"
    }
})

feature("a person clocks in and out as their own clock offers it, and never for another", {
    when() {
        const clock = (directionEnumId, more = {}) => act(WORKER, "people.act.punch", {directionEnumId, ...more})
        const out = clock("AtdOut"),
            other = clock("AtdIn", {partyRelationshipId: "BOSS_PPL_TOMAS_EMP"}),
            unsaid = clock(null),
            came = clock("AtdIn", {operationKey: "SPEC1", partyId: "BOSS_PPL_TOMAS"}),
            repeated = clock("AtdIn", {operationKey: "SPEC1"}),
            twice = clock("AtdIn"),
            went = clock("AtdOut")
        const none = act(AGENT, "people.act.punch", {directionEnumId: "AtdIn"})
        return {out, other, unsaid, came, repeated, twice, went, none, count: punches(WORKER)}
    },
    then({out, other, unsaid, came, repeated, twice, went, none, count}) {
        out.error == "Your clock says: Clocked out"
        other.error == "You have no clock here"
        unsaid.error == "Clock in or out"
        came.text.startsWith("Clocked in at ")
        repeated.text == came.text
        twice.error.includes("Your clock says: Clocked in since")
        went.text.startsWith("Clocked out at ")
        count == 2
        // an app that is not open to them is one that is not there
        none.error == "That is not open to you"
    }
})

feature("the timer is the person's own: one item, taken back while it is new, and nobody else's is stopped", {
    when() {
        const start = workEffortId => act(DEVELOPER, "projects.act.startTimer", {workEffortId}),
            stop = parameters => act(DEVELOPER, "projects.act.stopTimer", parameters)
        const idle = stop({}),
            started = start(ITEM),
            running = timersOf(DEVELOPER),
            same = start(ITEM)
        const {timeEntryId} = store("mantle.work.time.TimeEntry", {partyId: partyOf(AGENT), fromDate: ec.user.nowTimestamp})
        const others = stop({timeEntryId}),
            back = stop(started.undo.parameters)
        return {idle, started, running, same, others, back, left: timersOf(DEVELOPER).length, theirs: timersOf(AGENT).length}
    },
    then({idle, started, running, same, others, back, left, theirs}) {
        idle.error == "No timer of yours is running"
        started.stale == ["proofyard"]
        running.map(row => row.workEffortId) == [ITEM]
        started.undo.act == "projects.act.stopTimer"
        started.undo.parameters.timeEntryId == running[0].timeEntryId
        same.undo == null
        others.error == "No timer of yours is running"
        back.text == "Timer discarded: under a minute"
        left == 0
        theirs == 1
    }
})

feature("an act is done in the house of its app, by its name, for who may enter the village", {
    when() {
        const {acts} = ec.resource.script("component://mr-three/script/Acts.js")
        const take = {requestId: FREE_CASE}
        return {
            elsewhere: act(AGENT, "customerservice.act.takeCase", take, "repair"),
            unknown: act(AGENT, "customerservice.door.cases", take),
            stranger: act("customerservice.read", "customerservice.act.takeCase", take),
            named: Object.keys(acts).sort(),
            declared: inside("component://mr-boss/screen/Maintenance.xml", () =>
                Array.from(
                    call("org.moqui.ui.ShellServices.get#Providers", {hook: "world-act"}).providerList,
                    ({sourceId, app}) => [sourceId, acts[sourceId]?.app === app]
                ).sort()
            )
        }
    },
    then({elsewhere, unknown, stranger, named, declared}) {
        elsewhere.error == "That cannot be done here"
        unknown.error == "That cannot be done here"
        stranger.error.includes("is not authorized for AT_XML_SCREEN [component://mr-three/screen/village.xml]")
        declared == named.map(name => [name, true])
    }
})
