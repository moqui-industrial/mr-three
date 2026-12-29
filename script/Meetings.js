/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// Who may come into a meeting in 3D, in one place: the venue's screen, the place where its people are (Presence.js), the doors in the town and the
// directory all ask here. The right is that of the chat room's call and no other: who may join it may come in, with or without the village's
// grant, and nobody else is told that there is a meeting, not even that they may not come. A meeting is that call, so nothing of it is kept here.

// hemp: mr-three:outline/MeetingRooms
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {mayEnter, isOutside, isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    town = ec.resource.script("component://mr-three/script/Town.js"),
    words = ec.resource.script("component://mr-three/script/Words.js")
const ROOM = "ironstone.three.WorldRoom",
    CHAT_ROOM = "moqui.chat.ChatRoom",
    SESSION = "moqui.call.CallSession"
/** The two rooms that are everybody's who may enter the village, and nobody's else (MeetingMembers.js). */
const GENERAL = ["THREE_TRAVELLERS", "THREE_SPEAKERS"]
/** The most rooms whose calls are asked for at once. */
const MOST = 100

const L = text => words.say(text, town.WORLD)
const say = (text, values) => words.fill(text, values, town.WORLD)
/** The calls, the chat and the wiki are no part of the grants of the village or of a venue: each decides itself what is the user's. */
const ask = (service, parameters) => ec.service.sync().name(service).parameters(parameters).disableAuthz().call() || {}
const textOf = value => (typeof value === "string" ? value.trim() : "")

/** Whether the user comes into any meeting in 3D: nobody from outside, no agent and no key made for one use; they join by the ordinary call. */
const isAsked = () => !!ec.user.userId && isThemselves() && !isOutside()

/** The calls of those rooms that the user may join, by chatRoomId: {callSessionId or null, inCount, startedDate, isE2ee}. */
function callsOf(chatRoomIds) {
    const ids = Array.from(new Set(chatRoomIds)),
        calls = new Map()
    for (let at = 0; at < ids.length; at += MOST)
        for (const call of Array.from(
            ask("org.moqui.call.CallServices.get#RoomCalls", {chatRoomIdList: ids.slice(at, at + MOST)}).roomCallList || []
        ))
            calls.set(call.chatRoomId, call)
    return calls
}

/** Where the user may come in, of those rows: each with its call. A right to one of the two general rooms ends with the grant of the village, at
 *  once, though the membership follows a moment later. */
function open(rows) {
    if (!rows.length || !isAsked()) return []
    const calls = callsOf(rows.map(({chatRoomId}) => chatRoomId)),
        isOfTown = rows.some(({chatRoomId}) => GENERAL.includes(chatRoomId)) && mayEnter()
    return rows
        .filter(({chatRoomId}) => calls.has(chatRoomId) && (isOfTown || !GENERAL.includes(chatRoomId)))
        .map(row => ({row, call: calls.get(row.chatRoomId)}))
}

/** The meeting that a request names by its chat room, by its call or by both, `{row, call}`; null for one that is not there for the user, and
 *  where the two are not of one meeting. */
function meetingOf({chatRoomId, callSessionId}) {
    let id = textOf(chatRoomId)
    if (callSessionId) {
        const session = textOf(callSessionId) ? find(SESSION).condition("callSessionId", textOf(callSessionId)).one() : null
        if (!session?.chatRoomId || (id && session.chatRoomId !== id)) return null
        id = session.chatRoomId
    }
    const row = id ? find(ROOM).condition("chatRoomId", id).one() : null
    return (row && open([row])[0]) || null
}

/** The kinds of leg that are an agent's voice, and its browser. */
const AGENTS = ["CltAgent", "CltBrowser"]
/** The people of the call that goes on in a room, by the server's own knowledge: for who may not ask themselves. */
function inside(chatRoomId) {
    const session = find("moqui.call.CallSession")
        .condition("chatRoomId", chatRoomId)
        .condition("statusId", "not-equals", "CssEnded")
        .orderBy("-startedDate")
        .limit(1)
        .list()[0]
    if (!session) return []
    const legs = find("moqui.call.CallLeg").condition({callSessionId: session.callSessionId, statusId: "ClsAnswered"}).list(),
        ids = Array.from(legs).filter(({legTypeEnumId}) => !AGENTS.includes(legTypeEnumId)).map(({callParticipantId}) => callParticipantId) // prettier-ignore
    if (!ids.length) return []
    return Array.from(find("moqui.call.CallParticipant").condition("callParticipantId", "in", ids).list(), ({userId}) => userId).filter(Boolean) // prettier-ignore
}

/** What may be asked without a meeting: the page itself, which then lists the user's, whose calls these are, and what this server's calls can do. */
const UNNAMED = ["", "place", "roomCalls", "capabilities"]
/** What is about a meeting as one that the user may come into, and is asked for that right each time. All else is what the call has for who is in it. */
const COMING_IN = ["", "place", "agenda", "seen", "answerKnock", "startCall", "roomCalls", "capabilities", "joinCall", "moveCall"]
/** Whether the user is in that call now, whatever became of the right by which they came in, or of the room: the door is shut by then, the grant has
 *  ended, or the call went on in another one. They leave it, take back that they are recorded, and do their part in it until they are out of it. */
function isInCall({chatRoomId, callSessionId}) {
    const id = textOf(callSessionId),
        session = id && isThemselves() ? find(SESSION).condition("callSessionId", id).one() : null
    if (!session || (chatRoomId && session.chatRoomId !== textOf(chatRoomId))) return false
    const part = find("moqui.call.CallParticipant").condition({callSessionId: id, userId: ec.user.userId, admissionStatusId: "CasAdmitted"}).one() // prettier-ignore
    return !!part && find("moqui.call.CallLeg").condition({callParticipantId: part.callParticipantId, statusId: "ClsAnswered"}).count() > 0 // prettier-ignore
}
/** The meeting a request of the venue's screen is about, or null for one that names none; it refuses one that is not the user's, in the same words
 *  whether there is one or not. sri is the calling screen's. */
function check(sri, {chatRoomId, callSessionId}) {
    const {fullPathNameList, preTransitionPathNameList, extraPathNameList} = sri.getScreenUrlInfo(),
        extra = Array.from(extraPathNameList || []).map(String),
        asked = Array.from(fullPathNameList || []).slice(Array.from(preTransitionPathNameList || []).length),
        // the names of a page's own address are all extra ones, those of a transition all but its own
        transition = asked.length > extra.length ? String(asked[0]).replace(/\.\w+$/, "") : "",
        named = {chatRoomId: chatRoomId || (transition ? null : extra[0]), callSessionId}
    // a transition takes its meeting from its parameters and nothing from its address
    if (transition && extra.length) refuse("There is no such meeting for you")
    if (!COMING_IN.includes(transition) && isInCall(named)) return {isIn: true}
    // one address is one meeting
    const isOne = extra.length < 2 && (!extra[0] || !chatRoomId || chatRoomId === extra[0])
    if (!isAsked()) refuse(`User ${ec.user.userId || "[No User]"} is not authorized for a meeting in 3D`)
    if (isOne && !named.chatRoomId && !named.callSessionId && UNNAMED.includes(transition)) return null
    // in a browser the page has nothing of the meeting in it and asks `place`: what it read here it would be watched for (docs/logic/Entity-Watch.md),
    // and its user told that it changed whenever somebody comes or goes
    if (!transition && isBrowser(sri)) return null
    const meeting = isOne ? meetingOf(named) : null
    // the page says so itself, in the same words whatever was asked for
    if (!meeting && !transition) return {isMissing: true}
    if (!meeting) refuse("There is no such meeting for you")
    return meeting
}
/** Whether the page is made for a browser, which shows the meeting itself, and not as text. */
const isBrowser = sri => ["vue", "qvue", "qvt"].includes(sri.getRenderMode())
/** Marked as the framework's own refusal of a screen (403 in a request). */
function refuse(text) {
    const refusal = new Error(ec.l10n.localize(text))
    refusal.moquiErrorKind = "Unauthorized"
    throw refusal
}

// ----- What is said of a meeting -----

const houseOf = placeId => (placeId ? Array.from(town.layout().houses).find(({id}) => id === placeId) : null)
/** How a meeting stands, in words. */
const stateText = ({callSessionId, inCount}) =>
    !callSessionId
        ? L("Free")
        : inCount === 1
          ? L("In session · 1 person")
          : say("In session · ${count} people", {count: inCount})

/** What the user is told of a meeting that is theirs, wherever it is listed. isOfTown: they may enter the village; to anybody else it is a room by its
 *  own name, and no house is named that they know nothing of. isThere(house) as Town.js has it: a mod's house whose app is hidden from them, or whose mod
 *  is off, is no place of the meeting at all. */
function told({row, call}, titles, isOfTown, isThere) {
    const found = houseOf(row.placeId),
        house = found && isThere(found.id) ? found : null,
        venue = row.worldId ? town.venues().find(({worldId}) => worldId === row.worldId)?.title : "",
        {callSessionId = null, inCount = 0, startedDate = null, isE2ee = false} = call
    return {
        chatRoomId: row.chatRoomId,
        title: titles.get(row.chatRoomId) || L("Meeting room"),
        // where it is: the room's own name in the house, or the venue
        place: house ? L(house.meeting) : venue || "",
        // the same in one line, with the venue a door of a house leads to
        where: (house ? [isOfTown && L(house.title), L(house.meeting), venue] : [venue]).filter(Boolean).join(" · "),
        house: (isOfTown && house?.id) || null,
        houseTitle: isOfTown && house ? L(house.title) : null,
        isVenue: !!row.worldId,
        ...{callSessionId, inCount, startedDate, isE2ee},
        text: stateText(call)
    }
}
/** What a chat room is called: its members named it, and the two that come with the village are a text of ours until somebody names them otherwise. */
const nameOf = ({chatRoomId, roomName}) => (GENERAL.includes(chatRoomId) && roomName ? L(roomName) : roomName)
const titlesOf = meetings => {
    const ids = meetings.map(({row}) => row.chatRoomId)
    return new Map(
        Array.from(find(CHAT_ROOM).condition("chatRoomId", "in", ids).selectField("chatRoomId,roomName").list(), row => [
            row.chatRoomId,
            nameOf(row)
        ])
    )
}
function toldAll(meetings, {isThere} = town.told()) {
    if (!meetings.length) return []
    const titles = titlesOf(meetings),
        isOfTown = mayEnter()
    return meetings.map(meeting => told(meeting, titles, isOfTown, isThere)).sort((a, b) => a.title.localeCompare(b.title))
}

/** The meetings in 3D that are the user's. */
const mine = () => toldAll(open(Array.from(find(ROOM).list())))

/** The meeting doors of the town: at each house that is there for the user and has one, what is theirs of it, and for anybody else that there is a
 *  door and nothing more. isThere(house) is what the caller knows of the door itself; of the house it is asked here. */
function doors(isThere) {
    const said = town.told(),
        rows = Array.from(find(ROOM).condition("placeId", "not-equals", null).list()).filter(
            ({placeId}) => said.house(placeId) && isThere(placeId)
        ),
        theirs = new Map(toldAll(open(rows), said).map(meeting => [meeting.house, meeting]))
    return rows.map(({placeId}) => theirs.get(placeId) || {house: placeId}).sort((a, b) => a.house.localeCompare(b.house))
}

/** Of those rooms the ones whose call the user may join and that meet in 3D, as get#RoomCalls answers. */
function roomCalls(chatRoomIds) {
    const ids = [].concat(chatRoomIds || []).flatMap(text => String(text).split(",")).map(textOf).filter(Boolean).slice(0, MOST) // prettier-ignore
    if (!ids.length) return []
    return open(Array.from(find(ROOM).condition("chatRoomId", "in", ids).list())).map(({call}) => call)
}

// ----- The meeting's page -----

/** The meeting that an address leads to, or "": the page of a call, a call link's, or a venue's own. Nothing is told by it that its reader may not
 *  know: what it answers is asked of meetingOf before anybody hears of it. */
function roomOfLink(url) {
    const [, path = "", query = ""] = /^(?:https?:\/\/[^/?#]+)?(\/[^?#]*)(?:\?([^#]*))?/i.exec(String(url || "")) || [],
        named = name => {
            const [, value] = new RegExp(`(?:^|&)${name}=([\\w.:-]+)`).exec(query) || []
            return value || ""
        },
        [, venue] = /^\/q?apps\/venue\/([\w.-]+)\/?$/.exec(path) || [],
        [, token] = /^\/call\/([\w-]{16,200})\/?$/.exec(path) || []
    if (venue) return venue
    if (/\/Calls\/Call\/?$/.test(path)) {
        const session = named("callSessionId") && find(SESSION).condition("callSessionId", named("callSessionId")).one()
        return session?.chatRoomId || ""
    }
    if (/^\/q?apps\/venue\/?$/.test(path) || /\/Chat\/?$/.test(path)) return named("chatRoomId")
    const link = token && find("moqui.call.CallLink").condition("tokenHash", ec.user.singleUseCodeHash(token)).one()
    return link?.chatRoomId || ""
}

/** The address in 3D of the meeting an event's link leads to, or null where it is not the user's or has no place there. */
function linkTo(url) {
    const meeting = meetingOf({chatRoomId: roomOfLink(url)})
    return meeting && addressOf(meeting.row.chatRoomId)
}
/** The address of a meeting's page. The room is a parameter and not in the path: the trace of requests keeps a path whole, and of a parameter its name. */
const addressOf = chatRoomId => `/qapps/venue?chatRoomId=${encodeURIComponent(chatRoomId)}`

/** The event of the user's calendar that this meeting is for now, {title, url, thru}, or null: one that has begun or begins within a quarter of an
 *  hour, whose own link leads to this meeting. It is asked of the apps that have their calendars, as those apps: of every suite, since a meeting is of none
 *  and the page has the suite its user came from. */
function eventOf(chatRoomId) {
    const now = Number(ec.user.nowTimestamp)
    const {results} = ask("org.moqui.ui.ShellServices.call#Providers", {
        hook: "meetings-source",
        everySuite: true,
        parameters: {fromDate: ec.user.nowTimestamp, thruDate: new Date(now + SOON)}
    })
    const event = Array.from(results || [])
        .flatMap(({meetingList}) => Array.from(meetingList || []))
        .find(({joinUrl}) => joinUrl && roomOfLink(joinUrl) === chatRoomId)
    if (!event) return null
    // its end is no part of that answer; the event itself was given to them by it
    const row = event.workEffortId
            ? find("mantle.work.effort.WorkEffort").condition("workEffortId", event.workEffortId).one()
            : null,
        thru = row?.estimatedCompletionDate && endOf(Number(row.estimatedCompletionDate), now)
    return {title: event.title, url: /^\/(?![/\\])/.test(event.link || "") ? event.link : null, thru: thru || null}
}
/** When what goes on now ends. One of a series has the end of its first day in its row: the same time by the clock, the next time it comes. */
function endOf(end, now) {
    if (end > now) return end
    const at = millis =>
        Number(ec.l10n.parseTimestamp(`${ec.l10n.format(new Date(millis), "yyyy-MM-dd")} ${ec.l10n.format(new Date(end), "HH:mm:ss")}`, "yyyy-MM-dd HH:mm:ss")) // prettier-ignore
    return at(now) > now ? at(now) : at(now + 86400000)
}
const SOON = 15 * 60000

/** A wiki page that the user may read, {title, url, address}, or null. */
function pageOf(wikiPageId, urlOf) {
    if (!wikiPageId || !ask("org.moqui.resource.WikiServices.get#WikiPageAccess", {wikiPageId}).canView) return null
    const page = find("moqui.resource.wiki.WikiPage").condition("wikiPageId", wikiPageId).one()
    return page ? {title: String(page.pagePath || "").split("/").pop() || L("Page"), wikiPageId, url: urlOf(encodeURIComponent(wikiPageId))} : null // prettier-ignore
}

/** A page of the user's Comms app about a room, the app of the room's suite first (a household's room opens in HOME); null for who may open none. */
function commsPage(path, chatRoomId) {
    const comms = ec.resource.script("component://framework/service/org/moqui/ui/CommsLinks.js")
    return comms.appRoots().length ? comms.linkForAll(path, chatRoomId, [ec.user.userId]) : null
}
/** The board of a meeting, for who has an app to open it in. */
function boardOf({boardPage, chatRoomId}) {
    const board = pageOf(boardPage, id => commsPage(`/Boards/Board?wikiPageId=${id}`, chatRoomId))
    return board?.url ? board : null
}
/** The notes of a meeting, for who has an app to read them in: those of a household open in it in HOME, any other in Commons. */
function notesOf({notesPage}, apps) {
    if (!notesPage) return null
    const {householdOf, page: routeOf} = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js"),
        {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js"),
        home = householdOf("moqui.resource.wiki.WikiPage", notesPage)
    const notes = home
        ? inHousehold(home, () => pageOf(notesPage, () => routeOf("page.wiki", {wikiPageId: notesPage})?.url))
        : apps.has("Commons") && pageOf(notesPage, id => `/qapps/Commons/Knowledge?wikiPageId=${id}`)
    return notes?.url ? notes : null
}
/** The page of the chat room itself. */
const chatUrl = ({chatRoomId}) => commsPage(`/Chat?chatRoomId=${encodeURIComponent(chatRoomId)}`, chatRoomId)
/** By what the user is in the call, {callLegId, tab, isLive, isHere} each: isLive while a page or a device is connected by it, tab where they have two,
 *  and isHere for that of the browser tab that asks, which is one from before its page was loaded again. tab: the id that page says (moqui.tab). */
function ownLegs(participants, tab) {
    const legs = participants
        .filter(({userId}) => userId === ec.user.userId)
        .flatMap(({legs}) => Array.from(legs || []))
        .filter(({status, type}) => status === "answered" && !["screen", "browser"].includes(type))
    if (!legs.length) return []
    const isTab = /^[0-9a-f]{8,32}$/.test(textOf(tab)),
        rows = isTab ? Array.from(find("moqui.call.CallLeg").condition("callLegId", "in", legs.map(({callLegId}) => callLegId)).list()) : [], // prettier-ignore
        here = rows.find(({tabId}) => tabId === textOf(tab))?.callLegId
    return legs.map(({callLegId, tab: label = null, live}) => ({
        callLegId,
        tab: label,
        isLive: !!live,
        isHere: callLegId === here
    }))
}
/** All that the venue's page needs of a meeting that is the user's. apps is the set of the apps that are open to them, for where a link may lead; tab
 *  the browser tab that asks, or nothing. */
function view(meeting, apps, tab) {
    const {row, call} = meeting,
        [said] = toldAll([meeting]),
        inIt = call.callSessionId ? ask("org.moqui.call.CallServices.get#Call", {callSessionId: call.callSessionId}).call : null,
        participants = Array.from(inIt?.participants || []),
        file = town.meetingRoom(row)
    return {
        ...said,
        // who is inside, by the call's own names, a person once
        people: participants
            .filter(({inCall}) => inCall)
            .map(({displayName, userId}) => ({name: displayName, isMe: userId === ec.user.userId})),
        legs: ownLegs(participants, tab),
        room: file && {
            title: said.place || said.title,
            layout: titled(file.json),
            house: `meet.${row.chatRoomId}`,
            roles: town.roles()
        },
        isOfTown: mayEnter(),
        ...ec.resource.script("component://mr-three/script/Seen.js").chosen(),
        chatUrl: chatUrl(row),
        notes: notesOf(row, apps),
        board: boardOf(row)
    }
}
/** The event this meeting is for now, which takes longer to find than the rest. The app that has the user's calendar answers for it. */
const agenda = ({row}) => ({event: eventOf(row.chatRoomId)})
/** What the venue's page is told: the meeting, or without one the user's meetings. */
function page(sri, meeting, tab = null) {
    const {apps} = ec.resource.script("component://mr-three/script/Doors.js")
    return meeting?.row ? view(meeting, apps(sri).open, tab) : {isMissing: !!meeting?.isMissing, meetings: mine()}
}
/** A layout in the user's language: what in it has a title. */
const titled = json =>
    Object.fromEntries(
        Object.entries(json).map(([name, value]) => [
            name,
            Array.isArray(value) ? value.map(item => (item?.title ? {...item, title: L(item.title)} : item)) : value
        ])
    )

;({
    ROOM,
    GENERAL,
    nameOf,
    isBrowser,
    meetingOf,
    inside,
    check,
    mine,
    doors,
    roomCalls,
    page,
    agenda,
    chatUrlOf: ({row}) => chatUrl(row),
    endOf,
    roomOfLink,
    linkTo,
    addressOf,
    stateText
})
