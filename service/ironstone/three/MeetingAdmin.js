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
// What an administrator of the village (THREE_WORLD_ADMIN) says of where chat rooms meet: behind the meeting door of which house, or in which venue.
// They give nobody anything by it: who may join the call of that chat room comes in, and that is said on the page. So only a room of several
// that the administrator is in themselves can be chosen, never a conversation of two or one with a phone number, and never a household's: the town is
// a business's.

// hemp: mr-three:outline/MeetingRooms
const {find, checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {check} = ec.resource.script("component://mr-three/service/ironstone/three/StreetAdmin.js"),
    {ROOM, GENERAL, addressOf, nameOf} = ec.resource.script("component://mr-three/script/Meetings.js"),
    {outsideOf} = ec.resource.script("component://mr-three/script/Rights.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const MEMBER = "moqui.chat.ChatRoomMember",
    WHAT = "the meeting rooms of the town"
/** The kinds of chat room that are of several people, as the chat has them. */
const GROUPS = ["CrtPrivate", "CrtPublic", "CrtRecord"]

const L = text => ec.l10n.localize(text)
const say = (text, values) => ec.resource.expand(L(text), "", values)
const refuse = text => {
    ec.message.addError(L(text))
    return null
}
/** The administrator's own rooms of several people, by id. */
function rooms() {
    const ids = Array.from(find(MEMBER).condition({userId: ec.user.userId, leftDate: null}).list(), ({chatRoomId}) => chatRoomId)
    if (!ids.length) return new Map()
    const list = find("moqui.chat.ChatRoom")
        .condition("chatRoomId", "in", ids)
        .condition("roomTypeEnumId", "in", GROUPS)
        .condition("archivedDate", null)
        .orderBy("roomName")
        .list()
    return new Map(Array.from(list, room => [room.chatRoomId, room]))
}
/** Whether a room may be chosen: not one of a household, its people's own among themselves too. The two that are everybody's always may. */
const isOffered = ({chatRoomId}) =>
    GENERAL.includes(chatRoomId) ||
    ec.resource.script("component://framework/service/org/moqui/ui/CommsLinks.js").roomPlace(chatRoomId).suite !== "home"

/** Who comes in through the door of a room, in words. People from outside do not, though they are in the chat room and in its call. */
function whoEnters({chatRoomId, roomTypeEnumId, visibilityEnumId}) {
    if (GENERAL.includes(chatRoomId)) return L("Everybody who may enter the village, and nobody from outside")
    const rows = find(MEMBER).condition({chatRoomId, leftDate: null}).condition("userId", "not-equals", null).list(),
        ids = Array.from(rows)
            .filter(({roleEnumId}) => roleEnumId !== "CmrAgent")
            .map(({userId}) => userId),
        outside = outsideOf(ids).size,
        count = ids.length - outside,
        members = [
            count === 1
                ? outside
                    ? L("The one person of ours in this chat room.")
                    : L("The one person in this chat room.")
                : say(outside ? "The ${count} people of ours in this chat room." : "The ${count} people in this chat room.", {
                      count
                  }),
            outside === 1
                ? L("One from outside joins by the ordinary call.")
                : outside && say("${count} from outside join by the ordinary call.", {count: outside})
        ]
            .filter(Boolean)
            .join(" ")
    if (visibilityEnumId === "CrvUsers" || (!visibilityEnumId && roomTypeEnumId === "CrtPublic"))
        return `${members} ${L("Anyone in the organization may join it in Chat.")}`
    if (visibilityEnumId === "CrvRecord" || (!visibilityEnumId && roomTypeEnumId === "CrtRecord"))
        return `${members} ${L("Whoever may see its record may join it in Chat.")}`
    return `${members} ${L("Any of them may add others in Chat.")}`
}

const places = () =>
    Array.from(town.layout().houses, ({id, title, meeting}) => ({placeId: id, title: `${L(title)}: ${L(meeting)}`}))

function list() {
    check(WHAT)
    const own = rooms(),
        titles = new Map(places().map(({placeId, title}) => [placeId, title])),
        venues = town.venues()
    const optionOf = room => ({chatRoomId: room.chatRoomId, title: nameOf(room) || room.chatRoomId, who: whoEnters(room)})
    return {
        meetings: Array.from(find(ROOM).list(), row => {
            const {worldRoomId, chatRoomId, placeId, worldId, notesPage, boardPage} = row,
                room = own.get(chatRoomId)
            return {
                ...{worldRoomId, chatRoomId, placeId, worldId, notesPage, boardPage},
                // of a room they are not in an administrator is told neither the name nor who is in it
                roomTitle: room ? nameOf(room) || chatRoomId : L("A chat room you are not in"),
                who: room ? whoEnters(room) : L("The people in that chat room"),
                placeTitle: placeId ? titles.get(placeId) || placeId : L("No door in the town"),
                worldTitle: worldId
                    ? venues.find(venue => venue.worldId === worldId)?.title || worldId
                    : L("The small room behind the door"),
                address: addressOf(chatRoomId)
            }
        }).sort((a, b) => a.placeTitle.localeCompare(b.placeTitle)),
        rooms: Array.from(own.values()).filter(isOffered).map(optionOf),
        places: places(),
        // what tells them apart before anybody meets there
        venues: venues.map(venue => ({...venue, label: say("${title}, ${seats} seats", venue)}))
    }
}

/** A page for the meeting that the administrator may read themselves; its readers are asked again each time. */
const isReadable = wikiPageId =>
    !!ec.service.sync().name("org.moqui.resource.WikiServices.get#WikiPageAccess").parameters({wikiPageId}).disableAuthz().call()
        ?.canView

const WIKI_PAGE = "moqui.resource.wiki.WikiPage",
    MOST_PAGES = 20
const labelOf = ({pagePath, wikiSpaceId}) => `${pagePath || wikiSpaceId} · ${wikiSpaceId}`
/** The wiki pages whose path has a text in it and that the user may read. */
function pages({term}) {
    check(WHAT)
    const text = String(term || "").trim()
    if (text.length < 2) return []
    const found = find(WIKI_PAGE)
        .condition(
            ec.entity.conditionFactory.makeCondition("pagePath", "like", `%${text.replace(/[%_\\]/g, "\\$&")}%`).ignoreCase()
        )
        .orderBy("pagePath")
        .limit(MOST_PAGES * 5)
        .list()
    return Array.from(found)
        .filter(({wikiPageId}) => isReadable(wikiPageId))
        .slice(0, MOST_PAGES)
        .map(page => ({value: page.wikiPageId, label: labelOf(page)}))
}
/** The pages a meeting room has already, for its form; one that this administrator may not read is called by its id. */
function pageOptions(meeting) {
    return [meeting?.notesPage, meeting?.boardPage].filter(Boolean).map(wikiPageId => {
        const page = isReadable(wikiPageId) ? find(WIKI_PAGE).condition({wikiPageId}).one() : null
        return {value: wikiPageId, label: page ? labelOf(page) : wikiPageId}
    })
}

function store({worldRoomId, chatRoomId, placeId, worldId, notesPage, boardPage}) {
    check(WHAT)
    const was = worldRoomId ? find(ROOM).condition({worldRoomId}).one() : null
    if (worldRoomId && !was) return refuse("That meeting room is not there any more")
    // one that another administrator chose keeps its chat room
    if (!(was && was.chatRoomId === chatRoomId)) {
        const room = rooms().get(chatRoomId)
        if (!room || !isOffered(room)) return refuse("Choose a chat room of several people that you are in")
    }
    if (!placeId && !worldId) return refuse("Choose a door in the town, a venue, or both")
    if (placeId && !places().some(place => place.placeId === placeId)) return refuse("Choose a house of the town")
    if (worldId && worldId !== was?.worldId && !town.venues().some(venue => venue.worldId === worldId))
        return refuse("Choose a venue")
    const isOther = row => row.worldRoomId !== worldRoomId
    if (Array.from(find(ROOM).condition({chatRoomId}).list()).some(isOther))
        return refuse("That chat room meets somewhere already")
    if (placeId && Array.from(find(ROOM).condition({placeId}).list()).some(isOther))
        return refuse("That house has a meeting room already")
    for (const [page, before] of [
        [notesPage, was?.notesPage],
        [boardPage, was?.boardPage]
    ])
        if (page && page !== before && !isReadable(page)) return refuse("Choose a page that you may read")
    const values = {
        chatRoomId,
        placeId: placeId || null,
        worldId: worldId || null,
        notesPage: notesPage || null,
        boardPage: boardPage || null
    }
    if (!was) return call(`create#${ROOM}`, values).worldRoomId
    call(`update#${ROOM}`, {worldRoomId, ...values})
    return worldRoomId
}

/** The chat room meets there no more; it stays as it is in Chat, with its members and its call. */
function end({worldRoomId}) {
    check(WHAT)
    if (worldRoomId && find(ROOM).condition({worldRoomId}).one()) call(`delete#${ROOM}`, {worldRoomId})
}

;({list, store, end, pages, pageOptions})
