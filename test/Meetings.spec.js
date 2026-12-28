// Who comes into a meeting in 3D (script/Meetings.js): each kind of person at each address of the venue's screen, at the place where its people are and
// at the doors in the town; who is in the two general rooms as grants change (MeetingMembers.js); what an administrator says of where chat rooms
// meet, and that it lets nobody in; and a knock. That a call starts and is joined is the framework's own test, and the page's side Venue's
// (test/client). A meeting is put in the tables here as it is once it goes on.
// Run: ./moq test mr-three --spec Meetings
const {call, accountOf, join, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js"),
    {roomOfLink, linkTo, endOf} = ec.resource.script("component://mr-three/script/Meetings.js")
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
    CHAT_MEMBER = "moqui.chat.ChatRoomMember",
    EVENT = "mantle.work.effort.WorkEffort"
const [BOUND, UNBOUND, CALL] = ["THREE_SPEC_ROOM", "THREE_SPEC_OTHER", "THREE_SPEC_CALL"]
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
        at?.admitted ? "admitted" : "out",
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
        login("john.doe")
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
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        for (const [entity, condition] of [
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
    "who may join the call of the chat room is in its meeting, with or without the village's grant; anybody else learns from no address that there is one, and at the door in the town that there is a door",
    {
        when() {
            const of = (username, run = finds) => as(username, run)
            const groups = {userGroupId: "BOSS_PROJECT_CLIENT", userId: idOf(MEMBER), fromDate: ec.user.nowTimestamp}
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
            // the host of the call took them out of it
            const removed = make("moqui.call.CallParticipant", {callParticipantId: "THREE_SPEC_OUT", callSessionId: CALL, userId: idOf(MEMBER), roleEnumId: "CprMember", admissionStatusId: "CasRevoked"}) // prettier-ignore
            people.removed = of(MEMBER)
            removed.delete()
            const unbound = of(HOST, () => finds(UNBOUND)),
                nobody = of(HOST, () => finds("NONE"))
            return {people, unbound, nobody}
        },
        then({people, unbound, nobody}) {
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
                hidden = as(NEIGHBOR, () => named([{callSessionId: CALL}, {chatRoomId: BOUND, callSessionId: CALL}, {chatRoomId: "NONE"}, {callSessionId: "NONE"}])), // prettier-ignore
                free = as(NEIGHBOR, () => [{}, {chatRoomId: BOUND}].map(one => unrefused(one))), // prettier-ignore
                crossed = as(HOST, () => named([{chatRoomId: UNBOUND, callSessionId: CALL}, {chatRoomId: UNBOUND}, {chatRoomId: "THREE_TRAVELLERS", callSessionId: CALL}])), // prettier-ignore
                outside = as(OUTSIDE, () => named([{}, {chatRoomId: BOUND}])),
                state = as(MEMBER, () => ask("venue/callState", {callSessionId: CALL}).jsonObject.call.callSessionId),
                // what the call's services do in their turn is theirs to do from here too; no call begins without a server for its media
                began = as(HOST, () => ask("venue/startCall", {chatRoomId: "THREE_SPEAKERS"}, "post").errorMessages.join()),
                joined = as(MEMBER, () => ["joinCall", "leaveCall"].map(name => ask("venue/" + name, {callSessionId: CALL}, "post"))).map(({jsonObject, errorMessages}) => [!!jsonObject?.callLegId, errorMessages.join()]), // prettier-ignore
                // the page itself says the same whatever was asked for
                pages = as(NEIGHBOR, () => [BOUND, UNBOUND, "NONE"].map(id => ask("venue/" + id).output.replaceAll(id, "ID")))
            return {all, free, hidden, crossed, outside, state, began, joined, isSame: new Set(pages).size === 1, isSaid: pages[0].includes("There is no meeting in 3D here for you.")} // prettier-ignore
        },
        then({all, free, hidden, crossed, outside, state, began, joined, isSame, isSaid}) {
            all.length > 20
            assert.deepEqual(free, [["place", "roomCalls", "capabilities"], []])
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
    "in the two general rooms is who may enter the village, as soon as a grant is given and no longer than it lasts, and nobody comes in otherwise",
    {
        when() {
            const TABLE = "THREE_TRAVELLERS",
                userId = idOf(MEMBER),
                isIn = () => (rowsOf(CHAT_MEMBER, {chatRoomId: TABLE, userId}).some(({leftDate}) => !leftDate) ? "in" : "out")
            login("john.doe")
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
            const outside = ec.entity.makeValue(GROUP_MEMBER).setAll({userGroupId: "BOSS_PROJECT_CLIENT", userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create() // prettier-ignore
            const madeOutside = isIn()
            outside.delete()
            const back = isIn()
            // a date that passes changes no row: the job finds it, and until then the door is shut already
            grant.set("thruDate", new Date(Number(ec.user.nowTimestamp) + 60000))
            grant.update()
            const planned = isIn()
            const past = later(120000, () => [as(MEMBER, () => finds(TABLE)[0]), isIn(), call(THREE + "MeetingServices.keep#GeneralMembers", {}).removed > 0, isIn()]) // prettier-ignore
            // who left by themselves is not brought back
            grant.set("thruDate", null)
            grant.update()
            const again = isIn()
            as(MEMBER, () => (ec.artifactExecution.disableAuthz(), call(CHAT + "remove#Member", {chatRoomId: TABLE})))
            login("john.doe")
            ec.artifactExecution.disableAuthz()
            const stays = [isIn(), call(THREE + "MeetingServices.keep#GeneralMembers", {}).added, isIn()]
            grant.delete()
            return {before, given, door, madeOutside, back, planned, past, again, stays}
        },
        then({before, given, door, madeOutside, back, planned, past, again, stays}) {
            assert.deepEqual(before, ["out", "refused", "refused", "out"])
            assert.deepEqual([given, door, madeOutside, back, planned], ["in", "Travellers’ table; Free; ", "out", "in", "in"]) // prettier-ignore
            assert.deepEqual(past, ["refused", "in", true, "out"])
            assert.deepEqual([again, stays], ["in", ["out", 0, "out"]])
        }
    }
)

feature(
    "an administrator has chat rooms of several people they are in meet at one door each, and nobody becomes a member by it",
    {
        when() {
            login("john.doe")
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
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "barn"}),
                store({chatRoomId: "THREE_SPEC_MINE", placeId: "guild"})
            ]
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
                answers,
                kept,
                barred
            }
        },
        then({told, mine, answers, kept, barred}) {
            assert.deepEqual(told, ["A chat room you are not in", "The people in that chat room"])
            assert.deepEqual(mine, [["THREE_SPEC_MINE", "The one person in this chat room. Any of them may add others in Chat."]])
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
    "a knock is heard by who is in the meeting, tells who knocks nothing of it, adds nobody, and is answered once by one of them",
    {
        when() {
            const knock = house => as(NEIGHBOR, () => ask("village/Town/knock", {house}, "post").jsonObject.text)
            const heard = []
            const told = sent(() => {
                heard.push(knock("scales"), knock("scales"), knock("barn"))
            })
            const [{knockId}] = told.map(({message}) => message),
                answer = username =>
                    as(username, () => {
                        const {jsonObject, errorMessages} = ask(
                            "venue/answerKnock",
                            {chatRoomId: BOUND, knockId, answer: "moment"},
                            "post"
                        )
                        return [jsonObject?.errors, ...errorMessages].join("")
                    })
            const answers = [],
                words = sent(() => answers.push(answer(MEMBER), answer(HOST), answer(HOST)))
            return {heard, told: told.map(({userIds, message: {kind, name}}) => [userIds.join(), kind, name]), answers, words: words.map(({userIds, message: {kind, name, answer: word}}) => [userIds.join(), kind, name, word]), members: rowsOf(CHAT_MEMBER, {chatRoomId: BOUND}).length} // prettier-ignore
        },
        then({heard, told, answers, words, members}) {
            const SAID = "You knock. Whoever is inside hears your name."
            assert.deepEqual(heard, [SAID, "You just knocked", SAID])
            assert.deepEqual(told, [[idOf(HOST), "knock", accountOf(NEIGHBOR).userFullName]])
            assert.deepEqual(
                answers.map(text => /That knock is over/.test(text)),
                [true, false, true]
            )
            assert.deepEqual(words, [[idOf(NEIGHBOR), "answer", accountOf(HOST).userFullName, "moment"]])
            members == 4
        }
    }
)

feature(
    "a link names a meeting by its call, its room or its own address, and nothing else does; an event of the user's calendar is what the meeting is about while it is on and its own link leads there",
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
            return {
                found,
                led,
                about,
                after,
                left: about && Math.round((about.thru - now) / 60000),
                page: about?.url.endsWith("=THREE_SPEC_EVENT"),
                series: Math.round((endOf(now + (20 - 7 * 1440) * 60000, now) - now) / 60000)
            }
        },
        then({found, led, about, after, left, page, series}) {
            assert.deepEqual(found, [BOUND, BOUND, BOUND, BOUND, "", "", "", ""])
            assert.deepEqual(led, [`/qapps/venue/${BOUND}`, null])
            about.title == "Buyers' week"
            left == 20
            // one of a series, whose row has the end of its first day
            series == 20
            !!page
            !after
        }
    }
)
