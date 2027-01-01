// Who comes into a meeting in 3D (script/Meetings.js): each kind of person at each address of the venue's screen, at the place where its people are and
// at the doors in the town; who is in the two general rooms as grants change (MeetingMembers.js); what an administrator says of where chat rooms
// meet, and that it lets nobody in; and a knock. That a call starts and is joined is the framework's own test, and the page's side Venue's
// (test/client). A meeting is put in the tables here as it is once it goes on.
// Run: ./moq test mr-three --spec Meetings
const {call, accountOf, join, signIn, atHome} = ec.resource.script("component://mr-three/test/BasketsLib.js"),
    {roomOfLink, linkTo, endOf} = ec.resource.script("component://mr-three/script/Meetings.js"),
    {outsideOf, staffOf} = ec.resource.script("component://mr-three/script/Rights.js")
const HOST = "finance.ar",
    // of the chat room, and without the village's grant
    MEMBER = "finance.approve",
    // the village's grant, and not of the chat room
    NEIGHBOR = "warehouse.pick",
    LEFT = "warehouse.receive",
    OUTSIDE = "sheldon.acme"
const CHAT = "org.moqui.chat.ChatServices.",
    THREE = "ironstone.three.",
    ROOM = THREE + "WorldRoom",
    GROUP_MEMBER = "moqui.security.UserGroupMember",
    /** A membership that makes staff somebody from outside. As one of a household it is not refused by Mantle's rule of whose account may be, and is followed. */
    MADE_OUTSIDE = {userGroupId: "BOSS_PROJECT_CLIENT", byHousehold: "Y"},
    CHAT_MEMBER = "moqui.chat.ChatRoomMember",
    EVENT = "mantle.work.effort.WorkEffort"
const [BOUND, UNBOUND, CALL] = ["THREE_SPEC_ROOM", "THREE_SPEC_OTHER", "THREE_SPEC_CALL"]
/** A group whose members are guarded accounts, as those of children are. */
const GUARDED = "THREE_SPEC_GUARDED"
const idOf = username => accountOf(username).userId
const rowsOf = (entity, condition) => Array.from(ec.entity.find(entity).condition(condition).list())
/** What run answers as the person, with their own rights. */
function as(username, run) {
    if (username) signIn(username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
const ask = (path, parameters = {}, method = null) => {
    const answer = screenTest("apps").renderMode("tui").render(path, parameters, method)
    ec.message.clearErrors()
    return answer
}
const isRefused = ({errorMessages}) => /is not authorized for|There is no such meeting for you/.test(errorMessages.join())
/** What was sent to open pages while run ran, each {userIds, message}. */
function sent(run) {
    const capture = ec.factory.getTool("NotificationCapture")
    capture.enable()
    try {
        run()
        return Array.from(capture.getMessages("ThreeKnock"), ({userIds, message}) => ({userIds: Array.from(userIds), message: typeof message === "string" ? JSON.parse(message) : message})) // prettier-ignore
    } finally {
        capture.disable()
        capture.clear()
    }
}
/** With the clock so many milliseconds on. */
const later = (millis, run) => atTime(Number(ec.user.nowTimestamp) + millis, run)
function atTime(millis, run) {
    ec.user.setEffectiveTime(millis)
    try {
        return run()
    } finally {
        ec.user.setEffectiveTime(null)
    }
}
const make = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).create()

/** Each transition of the venue's screen, with its method, read from the screen itself: a new one is asked too. */
const transitions = () => {
    const text = ec.resource.getLocationText("component://mr-three/screen/venue.xml", false),
        calls = ec.resource.getLocationText("component://basic-comms/template/CallTransitions.xml", false)
    const own = Array.from(text.matchAll(/<transition name="(\w+)" method="(\w+)"/g), ([, name, method]) => [name, method]),
        taken = Array.from(text.matchAll(/<transition-include name="(\w+)"/g), ([, name]) => [name, "post"])
    // one that is read by get is asked so
    const isGet = name => new RegExp(`<transition name="${name}" method="get"`).test(calls)
    return [...own, ...taken.map(([name, method]) => [name, isGet(name) ? "get" : method])]
}
/** The names of those that are not refused with what is named. */
const unrefused = (named, some = transitions()) => some.filter(([name, method]) => !isRefused(ask("venue/" + name, named, method))).map(([name]) => name) // prettier-ignore

/** The same of two of them, for each of names: however it is named, the one check before all of them answers. */
const named = names => {
    const two = transitions().filter(([name]) => ["agenda", "callState"].includes(name))
    return names.map(one => (two.length === 2 ? unrefused(one, two) : ["not there"]))
}

/** How a person finds a meeting: its page's data, its place, the door in the town, and of their calls. */
function finds(chatRoomId = BOUND) {
    const {jsonObject: place, errorMessages} = ask("venue/place", {chatRoomId})
    let at = null
    try {
        at = call(THREE + "PresenceServices.admit#Person", {place: "three/meet." + chatRoomId})
    } catch (error) {
        ec.message.clearErrors()
    }
    const town = ask("village/Town/meetings"),
        door = isRefused(town) ? "no town" : Array.from(town.jsonObject.doors).find(({house}) => house === "scales")
    return [
        errorMessages.length
            ? "refused"
            : [place.title, place.text, Array.from(place.people, ({name}) => name).join()].join("; "),
        // who is in the call has everybody in it by their user, and is told so whose figure is whose
        at?.admitted ? (at.memberIds !== true ? "admitted, to nobody they know" : at.zones.some(({sound}) => sound) ? "admitted, to a sound beside the call" : "admitted") : "out", // prettier-ignore
        door === "no town" ? door : door.chatRoomId ? `${door.title}, ${door.text}` : Object.keys(door).join(),
        Array.from(
            ask("venue/roomCalls", {chatRoomIdList: chatRoomId + ",NONE"}).jsonObject?.roomCallList || [],
            ({inCount}) => inCount
        ).join()
    ]
}

// in the two general rooms, as the job that keeps them finds who may enter
const GENERAL = ["THREE_TRAVELLERS", "THREE_SPEAKERS"]
let had = []
spec({
    setupSpec() {
        signIn("john.doe")
        ec.artifactExecution.disableAuthz()
        had = rowsOf(GROUP_MEMBER, {userGroupId: "THREE_WORLD_USERS"}).map(({userId}) => userId)
        // another spec of the run may have let them into the village
        ec.entity
            .find(GROUP_MEMBER)
            .condition({userGroupId: "THREE_WORLD_USERS", userId: idOf(MEMBER)})
            .deleteAll()
        join({[HOST]: [], [NEIGHBOR]: [], [LEFT]: []})
        const people = [HOST, MEMBER, LEFT, OUTSIDE],
            actors = call(CHAT + "get#LocalActors", {userIdList: people.map(idOf)}).actorMap
        for (const chatRoomId of [BOUND, UNBOUND]) {
            make("moqui.chat.ChatRoom", {chatRoomId, roomTypeEnumId: "CrtPrivate", visibilityEnumId: "CrvMembers", roomName: "Buyers", lastEventSeq: 0}) // prettier-ignore
            for (const username of people)
                make(CHAT_MEMBER, {
                    ...{chatRoomId, userId: idOf(username), chatActorId: actors[idOf(username)], roleEnumId: "CmrMember"},
                    ...{joinedDate: ec.user.nowTimestamp, leftDate: username === LEFT ? ec.user.nowTimestamp : null}
                })
        }
        call(THREE + "MeetingServices.keep#GeneralMembers", {})
        make(ROOM, {worldRoomId: "THREE_SPEC", chatRoomId: BOUND, placeId: "scales"})
        const now = {callSessionId: CALL, startedDate: ec.user.nowTimestamp}
        make("moqui.call.CallSession", {...now, chatRoomId: BOUND, kindEnumId: "CskGroup", statusId: "CssActive", startedByUserId: idOf(HOST)}) // prettier-ignore
        make("moqui.call.CallParticipant", {callParticipantId: CALL, callSessionId: CALL, userId: idOf(HOST), roleEnumId: "CprHost", admissionStatusId: "CasAdmitted"}) // prettier-ignore
        make("moqui.call.CallLeg", {callLegId: CALL, callSessionId: CALL, callParticipantId: CALL, legTypeEnumId: "CltWeb", statusId: "ClsAnswered"}) // prettier-ignore
    },
    // the specs of a run share a database
    cleanupSpec() {
        signIn("john.doe")
        ec.artifactExecution.disableAuthz()
        for (const [entity, condition] of [
            ["moqui.security.UserGroupPermission", {userGroupId: GUARDED}],
            [GROUP_MEMBER, {userGroupId: GUARDED}],
            [GROUP_MEMBER, {userGroupId: "HOME_HOUSEHOLD", userId: idOf(HOST)}],
            ["moqui.security.UserGroup", {userGroupId: GUARDED}],
            ["moqui.call.CallUserLog", {callSessionId: CALL}],
            ["moqui.call.CallLeg", {callSessionId: CALL}],
            ["moqui.call.CallParticipant", {callSessionId: CALL}],
            ["moqui.call.CallSession", {callSessionId: CALL}],
            [ROOM, {chatRoomId: BOUND}],
            ...["THREE_SPEC_EVENT", "THREE_SPEC_EVENT2"].flatMap(workEffortId => [
                [EVENT + "Party", {workEffortId}],
                [EVENT, {workEffortId}]
            ]),
            ...[BOUND, UNBOUND].flatMap(chatRoomId => [
                [CHAT_MEMBER, {chatRoomId}],
                ["moqui.chat.ChatRoom", {chatRoomId}]
            ])
        ])
            ec.entity.find(entity).condition(condition).deleteAll()
        ec.entity.find(CHAT_MEMBER).condition("chatRoomId", "in", GENERAL).deleteAll()
        if (had.includes(idOf(MEMBER))) join({[MEMBER]: []})
        for (const username of [HOST, MEMBER, NEIGHBOR, LEFT])
            if (!had.includes(idOf(username)))
                ec.entity
                    .find(GROUP_MEMBER)
                    .condition({userGroupId: "THREE_WORLD_USERS", userId: idOf(username)})
                    .deleteAll()
    }
})

feature(
    "who may join the call of the chat room is in its meeting, with or without the village's grant; anybody else learns from no address that there is one, and at the door in the town that there is a door; the house of that door is named to who may enter the village",
    {
        when() {
            const of = (username, run = finds) => as(username, run)
            const groups = {...MADE_OUTSIDE, userId: idOf(MEMBER), fromDate: ec.user.nowTimestamp}
            const people = {
                host: of(HOST),
                member: of(MEMBER),
                neighbor: of(NEIGHBOR),
                left: of(LEFT),
                outside: of(OUTSIDE),
                agent: of(HOST, () => withWithheld({permissions: ["NONE"]}, finds))
            }
            // somebody of ours who is made one from outside, while they are a member
            const row = ec.entity.makeValue(GROUP_MEMBER).setAll(groups).setSequencedIdPrimary().create()
            people.madeOutside = of(MEMBER)
            row.delete()
            // or in no group at all, as the account of a customer
            const memberships = Array.from(
                ec.entity
                    .find(GROUP_MEMBER)
                    .condition({userId: idOf(MEMBER)})
                    .list()
            )
            memberships.forEach(each => each.delete())
            people.inNoGroup = [of(MEMBER), Array.from(outsideOf([HOST, MEMBER].map(idOf))), Array.from(staffOf([HOST, MEMBER].map(idOf)))] // prettier-ignore
            memberships.forEach(each => ec.entity.makeValue(GROUP_MEMBER).setAll(each.getMap()).create())
            // the host of the call took them out of it
            const removed = make("moqui.call.CallParticipant", {callParticipantId: "THREE_SPEC_OUT", callSessionId: CALL, userId: idOf(MEMBER), roleEnumId: "CprMember", admissionStatusId: "CasRevoked"}) // prettier-ignore
            people.removed = of(MEMBER)
            removed.delete()
            const placeOf = ({house, houseTitle, where}) => [house, houseTitle, where],
                places = [HOST, MEMBER].map(who => of(who, () => [{chatRoomId: BOUND}, {}].map(asked => ask("venue/place", asked).jsonObject)).map(({meetings, ...place}) => placeOf(meetings ? Array.from(meetings).find(({chatRoomId}) => chatRoomId === BOUND) : place))) // prettier-ignore
            const unbound = of(HOST, () => finds(UNBOUND)),
                nobody = of(HOST, () => finds("NONE"))
            return {people, places, unbound, nobody}
        },
        then({people, places, unbound, nobody}) {
            const [IN_TOWN, ELSEWHERE] = [
                ["scales", "Factors’ scales", "Factors’ scales · Weigh room"],
                [null, null, "Weigh room"]
            ]
            assert.deepEqual(places, [[IN_TOWN, IN_TOWN], [ELSEWHERE, ELSEWHERE]]) // prettier-ignore
            const TITLE = "Buyers",
                TEXT = "In session · 1 person",
                IN = [`${TITLE}; ${TEXT}; ${accountOf(HOST).userFullName}`, "admitted"],
                OUT = ["refused", "out"]
            assert.deepEqual(people, {
                host: [...IN, `${TITLE}, ${TEXT}`, "1"],
                // who has not joined is in no meeting, though they may
                member: [IN[0], "out", "no town", "1"],
                neighbor: [...OUT, "house", ""],
                left: [...OUT, "house", ""],
                outside: [...OUT, "no town", ""],
                agent: [...OUT, "house", ""],
                madeOutside: [...OUT, "no town", ""],
                inNoGroup: [[...OUT, "no town", ""], [idOf(MEMBER)], [idOf(HOST)]],
                removed: [...OUT, "no town", ""]
            })
            assert.deepEqual([unbound, nobody].map(found => found.filter((_, at) => at !== 2)), [["refused", "out", ""], ["refused", "out", ""]]) // prettier-ignore
        }
    }
)

feature(
    "each request of the venue's screen is about a meeting of the user's, named by its room or its call and by both only where they are one",
    {
        when() {
            const all = transitions().map(([name]) => name),
                // a name behind a transition is no part of any of them: refused to the host too, who is in the call
                behind = as(HOST, () => [{callSessionId: CALL}, {chatRoomId: BOUND}].map(one => unrefused(one, transitions().map(([name, method]) => [name + "/x", method])))), // prettier-ignore
                hidden = as(NEIGHBOR, () => named([{callSessionId: CALL}, {chatRoomId: BOUND, callSessionId: CALL}, {chatRoomId: "NONE"}, {callSessionId: "NONE"}])), // prettier-ignore
                free = as(NEIGHBOR, () => [{}, {chatRoomId: BOUND}].map(one => unrefused(one))), // prettier-ignore
                crossed = as(HOST, () => named([{chatRoomId: UNBOUND, callSessionId: CALL}, {chatRoomId: UNBOUND}, {chatRoomId: "THREE_TRAVELLERS", callSessionId: CALL}])), // prettier-ignore
                outside = as(OUTSIDE, () => named([{}, {chatRoomId: BOUND}])),
                state = as(MEMBER, () => ask("venue/callState", {callSessionId: CALL}).jsonObject.call.callSessionId),
                // what the call's services do in their turn is theirs to do from here too; no call begins without a server for its media
                began = as(HOST, () => ask("venue/startCall", {chatRoomId: "THREE_SPEAKERS"}, "post").errorMessages.join()),
                joined = as(MEMBER, () => ["joinCall", "leaveCall"].map(name => ask("venue/" + name, {callSessionId: CALL}, "post"))).map(({jsonObject, errorMessages}) => [!!jsonObject?.callLegId, errorMessages.join()]), // prettier-ignore
                // the page is told which leg of theirs is the tab's that asks, and the id of no tab
                [TAB, NEXT] = ["a3f20b11c9d8", "9b7e00c1d2e3"],
                ownOf = tab => {
                    const {jsonObject, output} = ask("venue/place", {chatRoomId: BOUND, tab}, "post")
                    return [...Array.from(jsonObject.legs, ({tab, isHere, isLive}) => [tab, isHere, isLive].join()).sort(), String(output).includes(TAB)] // prettier-ignore
                },
                tabs = as(MEMBER, () => {
                    const out = []
                    for (const tab of [TAB, NEXT]) {
                        ask("venue/joinCall", {callSessionId: CALL, tab}, "post")
                        out.push(ownOf(TAB), ownOf(NEXT))
                    }
                    for (const {callLegId} of Array.from(ask("venue/place", {chatRoomId: BOUND}).jsonObject.legs)) ask("venue/leaveCall", {callSessionId: CALL, callLegId}, "post") // prettier-ignore
                    return [...out, ownOf(TAB)]
                }),
                // each thing a call's window has a control for is a request of this screen, or is named as one it has not
                script = path => ec.resource.getLocationText("component://" + path, false),
                [, list] = /export const WITHOUT = \[([^\]]*)\]/.exec(script("mr-three/screen/threestatic/js/meeting.mjs")),
                without = Array.from(list.matchAll(/"(\w+)"/g), ([, name]) => name),
                needed = new Set(Array.from(script("webroot/screen/webroot/js/WebrootCall.js").matchAll(/(?:\b(?:call|this)\.|[^.\w])has\(\\?['"](\w+)/g), ([, name]) => name)), // prettier-ignore
                unsaid = Array.from(needed).filter(name => all.includes(name) === without.includes(name)),
                // the page itself says the same whatever was asked for
                // one made for a browser has read nothing of the meeting, for which its user would be told of each change (Entity Watch)
                read = mode => ec.resource.script("component://mr-three/script/Meetings.js").check({getScreenUrlInfo: () => ({}), getRenderMode: () => mode}, {chatRoomId: BOUND}), // prettier-ignore
                modes = as(HOST, () => ["qvt", "qvue", "vue", "tui", "html"].filter(mode => read(mode)?.row)),
                pages = as(NEIGHBOR, () => [BOUND, UNBOUND, "NONE"].map(id => ask("venue/" + id).output.replaceAll(id, "ID")))
            return {all, modes, behind, free, hidden, crossed, outside, state, began, joined, tabs, needs: [needed.size > 10, unsaid], isSame: new Set(pages).size === 1, isSaid: pages[0].includes("There is no meeting in 3D here for you.")} // prettier-ignore
        },
        then({all, modes, behind, free, hidden, crossed, outside, state, began, joined, tabs, needs, isSame, isSaid}) {
            all.length > 20
            assert.deepEqual(modes, ["tui", "html"])
            assert.deepEqual(tabs, [
                [",true,false", false],
                [",false,false", false],
                ["9b7e,false,false", "a3f2,true,false", false],
                ["9b7e,true,false", "a3f2,false,false", false],
                [false]
            ])
            assert.deepEqual(needs, [true, []])
            assert.deepEqual(free, [["place", "place", "roomCalls", "capabilities"], []])
            assert.deepEqual(behind, [[], []])
            assert.deepEqual(hidden, [[], [], [], []])
            assert.deepEqual(crossed, [[], [], []])
            assert.deepEqual(outside, [[], []])
            state == CALL
            began == ""
            assert.deepEqual(joined, [
                [true, ""],
                [false, ""]
            ])
            !!isSame
            !!isSaid
        }
    }
)

feature(
    "a page goes from meeting to meeting: what it was opened for is told to no page, and a meeting that is named is not taken for the one shown before",
    {
        when() {
            // as the page of another meeting sends it
            const from = (path, parameters) => screenTest().header("X-Moqui-Page-Parameters", `chatRoomId=${UNBOUND}`).render(path, parameters), // prettier-ignore
                {state, listed, told} = as(MEMBER, () => ({
                    state: from("apps/venue/callState", {callSessionId: CALL}).jsonObject?.call?.callSessionId,
                    listed: Array.from(from("apps/venue/place").jsonObject?.meetings || [], ({chatRoomId}) => chatRoomId),
                    told: from("menuData/apps/venue").header("X-Moqui-Page-Parameters")
                }))
            return {state, listed, told}
        },
        then({state, listed, told}) {
            state == CALL
            listed.includes(BOUND)
            told == null
        }
    }
)

feature(
    "who is in the call does their part in it from the venue's page until they are out of it, though the room is unbound, they are made one from outside or their grant ended; to come in asks for the right each time",
    {
        when() {
            const NODE = "THREE_SPEC_NODE",
                COMING_IN = ["place", "agenda", "seen", "answerKnock", "startCall", "roomCalls", "joinCall", "moveCall"],
                // these would end what the rest is asked about
                LAST = ["leaveCall", "endCall"],
                some = transitions().filter(([name]) => !LAST.includes(name) && name !== "capabilities"),
                of = (username, callSessionId = CALL) => as(username, () => unrefused({callSessionId}, some)),
                mine = some.map(([name]) => name).filter(name => !COMING_IN.includes(name)),
                leave = (username, callSessionId = CALL) => as(username, () => ask("venue/leaveCall", {callSessionId}, "post").errorMessages.join()), // prettier-ignore
                system = run => {
                    signIn("john.doe")
                    ec.artifactExecution.disableAuthz()
                    return run()
                }
            as(MEMBER, () => ask("venue/joinCall", {callSessionId: CALL}, "post"))
            const row = system(() => ec.entity.find(ROOM).condition({chatRoomId: BOUND}).one())
            row.delete()
            const unbound = {isIn: of(HOST), left: leave(MEMBER), out: of(MEMBER)}
            system(() => make(ROOM, {worldRoomId: "THREE_SPEC", chatRoomId: BOUND, placeId: "scales"}))
            // made one from outside meanwhile
            as(MEMBER, () => ask("venue/joinCall", {callSessionId: CALL}, "post"))
            const group = system(() => ec.entity.makeValue(GROUP_MEMBER).setAll({...MADE_OUTSIDE, userId: idOf(MEMBER), fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create()) // prettier-ignore
            const outside = {isIn: of(MEMBER), left: leave(MEMBER), out: of(MEMBER)}
            system(() => group.delete())
            // the grant for a general room ends by its date, before the job has them out of the room; and walking in calls nobody
            system(() =>
                call("org.moqui.call.CallServices.register#MediaNode", {instanceId: NODE, mediaAddress: "127.0.0.1:10000"})
            )
            const {callSessionId} = as(NEIGHBOR, () => ask("venue/startCall", {chatRoomId: "THREE_TRAVELLERS"}, "post").jsonObject),
                began = [rowsOf("moqui.call.CallSession", {callSessionId})[0].quiet, rowsOf("moqui.call.CallLeg", {callSessionId}).map(({statusId}) => statusId).join()], // prettier-ignore
                grants = () => ec.entity.find(GROUP_MEMBER).condition({userGroupId: "THREE_WORLD_USERS", userId: idOf(NEIGHBOR)}) // prettier-ignore
            system(() => grants().updateAll({thruDate: new Date(Number(ec.user.nowTimestamp) + 60000)}))
            const ended = later(120000, () => ({isIn: of(NEIGHBOR, callSessionId), left: leave(NEIGHBOR, callSessionId)}))
            system(() => {
                grants().updateAll({thruDate: null})
                ec.entity.find("moqui.call.CallMediaNode").condition({instanceId: NODE}).deleteAll()
            })
            return {mine, unbound, outside, ended, began}
        },
        then({mine, unbound, outside, ended, began}) {
            const IN = {isIn: mine, left: ""}
            for (const name of [
                "withdrawRecording",
                "withdrawTranscript",
                "allowAssistWatch",
                "stopRecording",
                "stopCallTranscript",
                "removeParticipant",
                "callState"
            ])
                assert.ok(mine.includes(name), name)
            assert.deepEqual(unbound, {...IN, out: []})
            assert.deepEqual(outside, {...IN, out: []})
            assert.deepEqual(ended, IN)
            assert.deepEqual(began, ["Y", "ClsAnswered"])
        }
    }
)

feature(
    "the notes and the board of a meeting are told to who may read those pages, and a choice of who is seen is taken of who has a meeting there",
    {
        when() {
            const pages = as(HOST, () => {
                ec.artifactExecution.disableAuthz()
                const {wikiSpaceId} = call("org.moqui.resource.WikiServices.ensure#UserNotesSpace", {userId: idOf(HOST)}),
                    {wikiPageId} = call("org.moqui.resource.WikiServices.create#WikiBoard", {
                        wikiSpaceId,
                        pageName: "Only the host reads this"
                    })
                return {notesPage: wikiPageId, boardPage: wikiPageId}
            })
            const store = given => {
                signIn("john.doe")
                ec.artifactExecution.disableAuthz()
                ec.entity.find(ROOM).condition({chatRoomId: BOUND}).updateAll(given)
            }
            store(pages)
            const told = username => as(username, () => (({notes, board}) => [notes, board].map(page => page?.title || null))(ask("venue/place", {chatRoomId: BOUND}).jsonObject)), // prettier-ignore
                both = [HOST, MEMBER].map(told)
            store({notesPage: null, boardPage: null})
            const choose = chatRoomId =>
                as(MEMBER, () => {
                    try {
                        return call(THREE + "PresenceServices.store#Presence", {shown: "none", chatRoomId}).shown
                    } catch (error) {
                        return "refused"
                    }
                })
            return {both, chosen: [BOUND, UNBOUND, "NONE", null].map(choose)}
        },
        then({both: [host, member], chosen}) {
            host.filter(title => /^Only the host reads this/.test(title)).length == 2
            assert.deepEqual(member, [null, null])
            assert.deepEqual(chosen, ["none", "refused", "refused", "refused"])
        }
    }
)

feature(
    "in the two general rooms is who may enter the village, as soon as a grant is given and no longer than it lasts, and nobody comes in otherwise; a guarded account is in neither, hears no knock, and comes into the meetings of its own chat rooms",
    {
        when() {
            const TABLE = "THREE_TRAVELLERS",
                userId = idOf(MEMBER),
                isIn = () => (rowsOf(CHAT_MEMBER, {chatRoomId: TABLE, userId}).some(({leftDate}) => !leftDate) ? "in" : "out")
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const add = username => {
                try {
                    call(CHAT + "add#Member", {chatRoomId: TABLE, userIdList: [idOf(username)]})
                    return "added"
                } catch (error) {
                    ec.message.clearErrors()
                    return /may enter the village|may not be in a record room/.test(error.message) ? "refused" : error.message
                }
            }
            const before = [isIn(), add(MEMBER), add(OUTSIDE), isIn()]
            const grant = ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId: "THREE_WORLD_USERS", userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create() // prettier-ignore
            const given = isIn()
            // they are at its door in the town, and hear of its call as its members do
            const door = as(MEMBER, () => finds(TABLE)[0])
            const outside = ec.entity.makeValue(GROUP_MEMBER).setAll({...MADE_OUTSIDE, userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create() // prettier-ignore
            const madeOutside = isIn()
            outside.delete()
            const back = isIn()
            // a child who works here too
            make("moqui.security.UserGroup", {userGroupId: GUARDED})
            make("moqui.security.UserGroupPermission", {userGroupPermissionId: GUARDED, userGroupId: GUARDED, userPermissionId: "GUARDED_ACCOUNT", fromDate: ec.user.nowTimestamp}) // prettier-ignore
            const hears = () => staffOf([userId]).size === 1,
                heard = hears(),
                child = ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId: GUARDED, userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create(), // prettier-ignore
                guarded = [isIn(), heard, hears(), ...as(MEMBER, () => [finds(TABLE)[0], finds(BOUND)[0].split(";")[0]])]
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            child.delete()
            guarded.push(isIn())
            // a date that passes changes no row: the job finds it, and until then the door is shut already
            grant.set("thruDate", new Date(Number(ec.user.nowTimestamp) + 60000))
            grant.update()
            const planned = isIn()
            // where somebody is, shared with the room, is not told to who is out of it
            const {shareId} = as(HOST, () => (ec.artifactExecution.disableAuthz(), call(CHAT.replace("ChatServices", "ChatLocationServices") + "send#LiveLocation", {chatRoomId: TABLE, thruDate: new Date(Number(ec.user.nowTimestamp) + 3600000)}))) // prettier-ignore
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const reached = () => rowsOf("moqui.maps.LocationShareAudience", {locationShareId: shareId, userId}).map(({revokedDate}) => (revokedDate ? "out" : "in")).join(), // prettier-ignore
                shared = [reached()]
            const past = later(120000, () => [as(MEMBER, () => finds(TABLE)[0]), isIn(), call(THREE + "MeetingServices.keep#GeneralMembers", {}).removed > 0, isIn()]) // prettier-ignore
            shared.push(reached())
            // who left by themselves is not brought back
            grant.set("thruDate", null)
            grant.update()
            const again = isIn()
            as(MEMBER, () => (ec.artifactExecution.disableAuthz(), call(CHAT + "remove#Member", {chatRoomId: TABLE})))
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const stays = [isIn(), call(THREE + "MeetingServices.keep#GeneralMembers", {}).added, isIn()]
            grant.delete()
            return {before, given, door, madeOutside, back, guarded, planned, shared, past, again, stays}
        },
        then({before, given, door, madeOutside, back, guarded, planned, shared, past, again, stays}) {
            assert.deepEqual(guarded, ["out", true, false, "refused", "Buyers", "in"])
            assert.deepEqual(before, ["out", "refused", "refused", "out"])
            assert.deepEqual([given, door, madeOutside, back, planned], ["in", "Travellers’ table; Free; ", "out", "in", "in"]) // prettier-ignore
            assert.deepEqual(past, ["refused", "in", true, "out"])
            assert.deepEqual(shared, ["in", "out"])
            assert.deepEqual([again, stays], ["in", ["out", 0, "out"]])
        }
    }
)

feature(
    "the two general rooms follow the grant of who cannot sign in now as well, and what fails for one person keeps nobody else; an administrator of the village moderates there",
    {
        when() {
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const userId = idOf(MEMBER),
                rows = () => rowsOf(CHAT_MEMBER, {chatRoomId: "THREE_TRAVELLERS", userId}),
                role = () =>
                    rows()
                        .map(({leftDate, roleEnumId}) => (leftDate ? "out" : roleEnumId))
                        .join(),
                account = fields => ec.entity.find("moqui.security.UserAccount").condition({userId}).updateAll(fields),
                member = (userGroupId, fields = {}) => ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId, userId, fromDate: ec.user.nowTimestamp, ...fields}).setSequencedIdPrimary().create(), // prettier-ignore
                keep = userIds => call(THREE + "MeetingServices.keep#GeneralMembers", {userIds})
            // the spec before this had them leave by themselves
            ec.entity.find(CHAT_MEMBER).condition("chatRoomId", "in", GENERAL).condition({userId}).deleteAll()
            const was = accountOf(MEMBER)
            try {
                const said = {}
                account({requirePasswordChange: "Y"})
                const grant = member("THREE_WORLD_USERS")
                said.newcomer = role()
                // locked for some minutes, by whoever guessed at their password
                account({disabled: "Y", disabledDateTime: ec.user.nowTimestamp})
                keep([userId])
                said.locked = role()
                for (const [name, closed, open] of [
                    ["disabled", {disabled: "Y", disabledDateTime: null}, {disabled: "N"}],
                    ["ended", {terminateDate: new Date(Number(ec.user.nowTimestamp) - 1000)}, {terminateDate: null}]
                ]) {
                    account(closed)
                    // one who cannot be asked about comes first
                    keep([{no: "id"}, userId])
                    said[name] = role()
                    account(open)
                    // with no user, as the job runs
                    ec.user.logoutUser()
                    keep([userId])
                    said[name] += " " + role()
                    signIn("john.doe")
                    ec.artifactExecution.disableAuthz()
                }
                const admin = member("ADMIN")
                said.admin = role()
                admin.delete()
                said.noAdmin = role()
                // an invite that they have not answered goes with the grant
                const {chatRoomInviteId} = make("moqui.chat.ChatRoomInvite", {chatRoomInviteId: "THREE_SPEC_INVITE", chatRoomId: "THREE_TRAVELLERS", userId, statusId: "CriPending", invitedDate: ec.user.nowTimestamp}) // prettier-ignore
                grant.delete()
                said.taken = role()
                said.invite = rowsOf("moqui.chat.ChatRoomInvite", {chatRoomInviteId}).map(({statusId}) => statusId).join() // prettier-ignore
                // a grant that everybody has from tomorrow on
                make("moqui.security.UserGroupPermission", {userGroupPermissionId: "THREE_SPEC_ALL", userGroupId: "ALL_USERS", userPermissionId: "THREE_WORLD_ENTER", fromDate: new Date(Number(ec.user.nowTimestamp) + 86400000)}) // prettier-ignore
                later(90000000, () => keep([userId]))
                said.everybody = role()
                return said
            } finally {
                ec.entity.find("moqui.security.UserGroupPermission").condition({userGroupPermissionId: "THREE_SPEC_ALL"}).deleteAll() // prettier-ignore
                account({requirePasswordChange: was.requirePasswordChange, disabled: was.disabled, disabledDateTime: null, terminateDate: was.terminateDate}) // prettier-ignore
            }
        },
        then(said) {
            assert.deepEqual(said, {
                newcomer: "CmrMember",
                locked: "CmrMember",
                disabled: "out CmrMember",
                ended: "out CmrMember",
                admin: "CmrModerator",
                noAdmin: "CmrMember",
                taken: "out",
                invite: "CriExpired",
                everybody: "CmrMember"
            })
        }
    }
)

feature(
    "the setup data loaded a second time leaves the general rooms in use: a message goes, one person comes in and another out; and what an administrator turned off stays off",
    {
        when() {
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const [TABLE] = GENERAL,
                userId = idOf(MEMBER),
                JOB = ["moqui.service.job.ServiceJob", {jobName: "keep_VillageGeneralMembers"}],
                AGENT = ["moqui.agent.AgentDefinition", {agentId: "three-swallow"}],
                set = ([entity, key], fields) => ec.entity.find(entity).condition(key).updateAll(fields),
                last = () => Number(rowsOf("moqui.chat.ChatRoom", {chatRoomId: TABLE})[0].lastEventSeq),
                isIn = () => rowsOf(CHAT_MEMBER, {chatRoomId: TABLE, userId}).some(({leftDate}) => !leftDate),
                write = () => call(CHAT + "send#Message", {chatRoomId: TABLE, body: "<p>Spec</p>"}),
                failures = []
            ec.entity.find(CHAT_MEMBER).condition("chatRoomId", "in", GENERAL).condition({userId}).deleteAll()
            const admin = accountOf("john.doe").userId
            call(THREE + "MeetingServices.keep#GeneralMembers", {userIds: [admin]})
            write()
            const before = last()
            set(JOB, {paused: "Y"})
            set(AGENT, {disabled: "Y"})
            ec.entity
                .makeDataLoader()
                .locationList(
                    ["ThreeAgentData", "ThreeSetupData", "ThreeSetupInitialData"].map(
                        name => `component://mr-three/data/${name}.xml`
                    )
                )
                .load([], failures)
            const isSame = last() === before
            write()
            const grant = ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId: "THREE_WORLD_USERS", userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create(), // prettier-ignore
                people = [isIn()]
            grant.delete()
            people.push(isIn())
            const off = [rowsOf(...JOB)[0].paused, rowsOf(...AGENT)[0].disabled]
            set(JOB, {paused: null})
            set(AGENT, {disabled: null})
            return {failures: failures.map(({reason}) => reason), before, isSame, written: last() - before, people, off}
        },
        then({failures, before, isSame, written, people, off}) {
            assert.deepEqual(failures, [])
            before > 0
            isSame
            // the message, and each of the two as they came and went
            written == 3
            assert.deepEqual(people, [true, false])
            assert.deepEqual(off, ["Y", "Y"])
        }
    }
)

feature(
    "an administrator has chat rooms of several people they are in meet at one door each, and nobody becomes a member by it",
    {
        when() {
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const STORE = THREE + "MeetingServices.store#MeetingRoom",
                store = given => {
                    try {
                        return call(STORE, given).worldRoomId ? "stored" : "not stored"
                    } catch (error) {
                        ec.message.clearErrors()
                        return error.message
                    }
                },
                members = () => rowsOf(CHAT_MEMBER, {chatRoomId: "THREE_SPEC_MINE"}).length
            const userId = ec.user.userId,
                chatActorId = call(CHAT + "get#LocalActors", {userIdList: [userId]}).actorMap[userId]
            for (const [chatRoomId, roomTypeEnumId] of [
                ["THREE_SPEC_MINE", "CrtPrivate"],
                ["THREE_SPEC_TWO", "CrtDirect"]
            ]) {
                make("moqui.chat.ChatRoom", {chatRoomId, roomTypeEnumId, roomName: "Mine", lastEventSeq: 0})
                make(CHAT_MEMBER, {chatRoomId, userId, chatActorId, roleEnumId: "CmrOwner", joinedDate: ec.user.nowTimestamp})
            }
            const whoComes = () => Array.from(call(THREE + "MeetingServices.get#MeetingRooms", {}).rooms).find(({chatRoomId}) => chatRoomId === "THREE_SPEC_MINE").who, // prettier-ignore
                outside = make(CHAT_MEMBER, {chatRoomId: "THREE_SPEC_MINE", userId: idOf(OUTSIDE), chatActorId: call(CHAT + "get#LocalActors", {userIdList: [idOf(OUTSIDE)]}).actorMap[idOf(OUTSIDE)], roleEnumId: "CmrMember", joinedDate: ec.user.nowTimestamp}), // prettier-ignore
                withOutside = whoComes()
            outside.delete()
            const {meetings, rooms} = call(THREE + "MeetingServices.get#MeetingRooms", {}),
                other = Array.from(meetings).find(({chatRoomId}) => chatRoomId === BOUND),
                mine = Array.from(rooms).filter(({chatRoomId}) => /SPEC/.test(chatRoomId))
            const answers = [
                store({chatRoomId: BOUND, placeId: "barn"}),
                store({chatRoomId: "THREE_SPEC_TWO", placeId: "barn"}),
                store({chatRoomId: "THREE_SPEC_MINE"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "scales"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "nowhere"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "barn", notesPage: "NONE"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "barn", worldId: "summit"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "guild"})
            ]
            // the venue is told apart where it is chosen, and named where one comes to it
            const [{label, about}] = Array.from(call(THREE + "MeetingServices.get#MeetingRooms", {}).venues).filter(({worldId}) => worldId === "summit"), // prettier-ignore
                venue = [label, about, ask("venue/place", {chatRoomId: "THREE_SPEC_MINE"}).jsonObject?.where]
            const kept = [members(), as(NEIGHBOR, () => finds("THREE_SPEC_MINE")[0])]
            for (const chatRoomId of ["THREE_SPEC_MINE", "THREE_SPEC_TWO"])
                for (const entity of [ROOM, CHAT_MEMBER, "moqui.chat.ChatRoom"])
                    ec.entity.find(entity).condition({chatRoomId}).deleteAll()
            // by who is none, with the service itself called as its page would
            const barred = as(NEIGHBOR, () => ["get#MeetingRooms", "store#MeetingRoom", "delete#MeetingRoom"].map(name => {
            ec.artifactExecution.disableAuthz()
            try {
                call(THREE + "MeetingServices." + name, {chatRoomId: BOUND, placeId: "barn", worldRoomId: "THREE_SPEC"})
                return "done"
            } catch (error) {
                ec.message.clearErrors()
                return /THREE_WORLD_ADMIN/.test(error.message)
            }
        })) // prettier-ignore
            return {
                told: [other.roomTitle, other.who],
                mine: mine.map(({chatRoomId, who}) => [chatRoomId, who]),
                withOutside,
                answers,
                venue,
                kept,
                barred
            }
        },
        then({told, mine, withOutside, answers, venue, kept, barred}) {
            assert.deepEqual(venue, ["Summit table, 8 seats", "A round stone table on the top of a mountain, above a floor of cloud", "Receiving barn · Sling room · Summit table"]) // prettier-ignore
            assert.deepEqual(told, ["A chat room you are not in", "The people in that chat room"])
            assert.deepEqual(mine, [["THREE_SPEC_MINE", "The one person in this chat room. Any of them may add others in Chat."]])
            withOutside ==
                "The one person of ours in this chat room. One from outside joins by the ordinary call. Any of them may add others in Chat."
            assert.deepEqual(answers, [
                "Choose a chat room of several people that you are in",
                "Choose a chat room of several people that you are in",
                "Choose a door in the town, a venue, or both",
                "That house has a meeting room already",
                "Choose a house of the town",
                "Choose a page that you may read",
                "stored",
                "That chat room meets somewhere already"
            ])
            assert.deepEqual(
                [kept, barred],
                [
                    [1, "refused"],
                    [true, true, true]
                ]
            )
        }
    }
)

feature(
    "a knock, by who may enter the village alone, is heard by who is in the meeting but by nobody from outside or of a household alone, tells who knocks nothing of it, adds nobody, and is answered once by one of them",
    {
        when() {
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            // a customer and a child of a household in the call, which they join in the ordinary way, and an agent's voice
            atHome("THREE_SPEC_HOME")
            for (const [id, username, legTypeEnumId] of [
                ["THREE_SPEC_GUEST", OUTSIDE, "CltWeb"],
                ["THREE_SPEC_HOME", "THREE_SPEC_HOME", "CltWeb"],
                ["THREE_SPEC_VOICE", LEFT, "CltAgent"]
            ]) {
                // prettier-ignore
                make("moqui.call.CallParticipant", {callParticipantId: id, callSessionId: CALL, userId: idOf(username), roleEnumId: "CprMember", admissionStatusId: "CasAdmitted"}) // prettier-ignore
                make("moqui.call.CallLeg", {callLegId: id, callSessionId: CALL, callParticipantId: id, legTypeEnumId, statusId: "ClsAnswered"}) // prettier-ignore
            }
            const knock = house => as(NEIGHBOR, () => ask("village/Town/knock", {house}, "post").jsonObject.text)
            const heard = []
            const told = sent(() => {
                heard.push(knock("scales"), knock("scales"), knock("barn"))
            })
            // whom somebody inside has blocked they do not hear, and at the door nothing tells of it
            const blocks = name => as(HOST, () => (ec.artifactExecution.disableAuthz(), call("org.moqui.chat.ChatBlockServices." + name, {blockedUserId: idOf(NEIGHBOR)}))), // prettier-ignore
                unheard = sent(() => {
                    blocks("block#ChatUser")
                    later(20000, () => heard.push(knock("scales")))
                    blocks("unblock#ChatUser")
                })
            // who is only in a household stands at no door of the village, whatever group they are in
            const inVillage = ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId: "THREE_WORLD_USERS", userId: "THREE_SPEC_HOME", fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create(), // prettier-ignore
                fromHome = sent(() => as("THREE_SPEC_HOME", () => call(THREE + "MeetingServices.knock#MeetingDoor", {house: "scales"}))) // prettier-ignore
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            inVillage.delete()
            const [{knockId}] = told.map(({message}) => message),
                answer = (username, chatRoomId = BOUND) =>
                    as(username, () => {
                        const {jsonObject, errorMessages} = ask(
                            "venue/answerKnock",
                            {chatRoomId, knockId, answer: "moment"},
                            "post"
                        )
                        return [jsonObject?.errors, ...errorMessages].join("")
                    })
            // at another door, of a meeting they are in as well
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            const OTHER = {callSessionId: "THREE_SPEC_CALL2"}
            make(ROOM, {worldRoomId: "THREE_SPEC2", chatRoomId: UNBOUND, placeId: "barn"})
            make("moqui.call.CallSession", {...OTHER, chatRoomId: UNBOUND, kindEnumId: "CskGroup", statusId: "CssActive", startedByUserId: idOf(HOST), startedDate: ec.user.nowTimestamp}) // prettier-ignore
            make("moqui.call.CallParticipant", {...OTHER, callParticipantId: OTHER.callSessionId, userId: idOf(HOST), roleEnumId: "CprHost", admissionStatusId: "CasAdmitted"}) // prettier-ignore
            make("moqui.call.CallLeg", {...OTHER, callLegId: OTHER.callSessionId, callParticipantId: OTHER.callSessionId, legTypeEnumId: "CltWeb", statusId: "ClsAnswered"}) // prettier-ignore
            const answers = [],
                words = sent(() =>
                    answers.push(
                        answer(HOST, UNBOUND),
                        later(301000, () => answer(HOST)),
                        answer(MEMBER),
                        answer(HOST),
                        answer(HOST)
                    )
                )
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            for (const entity of ["CallLeg", "CallParticipant", "CallSession"]) ec.entity.find("moqui.call." + entity).condition(OTHER).deleteAll() // prettier-ignore
            ec.entity.find(ROOM).condition({worldRoomId: "THREE_SPEC2"}).deleteAll()
            for (const entity of ["CallLeg", "CallParticipant"]) ec.entity.find("moqui.call." + entity).condition({callParticipantId: "THREE_SPEC_HOME"}).deleteAll() // prettier-ignore
            return {heard, unheard, fromHome, told: told.map(({userIds, message: {kind, name}}) => [userIds.join(), kind, name]), answers, words: words.map(({userIds, message: {kind, name, answer: word}}) => [userIds.join(), kind, name, word]), members: rowsOf(CHAT_MEMBER, {chatRoomId: BOUND}).length} // prettier-ignore
        },
        then({heard, unheard, fromHome, told, answers, words, members}) {
            const SAID = "You knock. Whoever is inside hears your name."
            assert.deepEqual(heard, [SAID, "You just knocked", SAID, SAID])
            assert.deepEqual([unheard, fromHome], [[], []])
            assert.deepEqual(told, [[idOf(HOST), "knock", accountOf(NEIGHBOR).userFullName]])
            assert.deepEqual(
                answers.map(text => /That knock is over/.test(text)),
                [true, true, true, false, true]
            )
            assert.deepEqual(words, [[idOf(NEIGHBOR), "answer", accountOf(HOST).userFullName, "moment"]])
            members == 4
        }
    }
)

feature(
    "a link names a meeting by its call, its room or its own address, and nothing else does; an event of the user's calendar is what the meeting is about while it is on and its own link leads there, whichever suite of apps they came from",
    {
        when() {
            const found = [
                `https://town.example/qapps/venue/${BOUND}`,
                `/qapps/venue?chatRoomId=${BOUND}`,
                `/qapps/Comms/Calls/Call?video=true&callSessionId=${CALL}`,
                `/qapps/Comms/Chat?chatRoomId=${BOUND}#last`,
                `https://meet.example/${BOUND}`,
                "/call/a-token-that-nobody-has",
                "",
                null
            ].map(roomOfLink)
            const led = [HOST, NEIGHBOR].map(username => as(username, () => linkTo(`/qapps/venue/${BOUND}`)))
            // a summer's day, so that no clock is changed within the week before it
            const now = Date.UTC(2031, 5, 11, 15, 10),
                at = minutes => new Date(now + minutes * 60000),
                {partyId} = accountOf(HOST)
            // one that leads here, and one of the same time that leads elsewhere
            for (const [workEffortId, room, thru] of [
                ["THREE_SPEC_EVENT", BOUND, 20],
                ["THREE_SPEC_EVENT2", UNBOUND, 40]
            ]) {
                const infoUrl = `https://town.example/qapps/venue/${room}`
                make(EVENT, {workEffortId, infoUrl, workEffortTypeEnumId: "WetEvent", statusId: "WeInPlanning", workEffortName: "Buyers' week", estimatedStartDate: at(-10), estimatedCompletionDate: at(thru)}) // prettier-ignore
                make(EVENT + "Party", {
                    workEffortId,
                    partyId,
                    roleTypeId: "Assignee",
                    statusId: "WeptAssigned",
                    fromDate: at(-60)
                })
            }
            const [about, after] = [at(0), at(30)].map(time =>
                atTime(Number(time), () => as(HOST, () => ask("venue/agenda", {chatRoomId: BOUND}).jsonObject.event))
            )
            // from a page of the household's apps, which the page of a meeting goes on with
            const HOUSEHOLD = {userGroupId: "HOME_HOUSEHOLD"}
            signIn("john.doe")
            ec.artifactExecution.disableAuthz()
            if (rowsOf("moqui.security.UserGroup", HOUSEHOLD).length) ec.entity.makeValue(GROUP_MEMBER).setAll({...HOUSEHOLD, userId: idOf(HOST), fromDate: new Date(1000)}).setSequencedIdPrimary().create() // prettier-ignore
            const fromHome = atTime(now, () => as(HOST, () => screenTest("apps").renderMode("tui").header("X-Moqui-Suite", "home").render("venue/agenda", {chatRoomId: BOUND}).jsonObject.event)) // prettier-ignore
            return {
                found,
                led,
                fromHome: fromHome?.title,
                about,
                after,
                left: about && Math.round((about.thru - now) / 60000),
                page: about?.url.endsWith("=THREE_SPEC_EVENT"),
                series: Math.round((endOf(now + (20 - 7 * 1440) * 60000, now) - now) / 60000)
            }
        },
        then({found, led, fromHome, about, after, left, page, series}) {
            fromHome == "Buyers' week"
            assert.deepEqual(found, [BOUND, BOUND, BOUND, BOUND, "", "", "", ""])
            // the room is a parameter, whose value the trace of requests leaves out, and no part of the path
            assert.deepEqual(led, [`/qapps/venue?chatRoomId=${BOUND}`, null])
            about.title == "Buyers' week"
            left == 20
            // one of a series, whose row has the end of its first day
            series == 20
            !!page
            !after
        }
    }
)
