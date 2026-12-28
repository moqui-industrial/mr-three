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
// A knock at a meeting door, for who may enter the village and not that meeting. Those inside hear who it is, and answer in words; the one outside
// learns that somebody is inside when one of them answers, and not before. It is told to their open pages alone and kept in no table: for five
// minutes the server knows who knocked where, so that an answer goes to nobody else.

// hemp: mr-three:outline/MeetingRooms#eknoc
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {ROOM, meetingOf, isAsked} = ec.resource.script("component://mr-three/script/Meetings.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const TOPIC = "ThreeKnock"
/** Milliseconds between two knocks of a person at one door, and in which one is answered. */
const PAUSE = 10000,
    LASTS = 300000
/** What can be answered. */
const WORDS = {moment: "One moment", soon: "I will add you to the chat room", busy: "We are busy just now"}

const L = text => ec.l10n.localize(text)
const knocks = () => ec.cache.getCache("mr-three.knocks")
const send = (userIds, message) =>
    ec.makeNotificationMessage().topic(TOPIC).userIds(userIds).message(message).persistOnSend(false).showAlert(false).send()
const nameOf = ({userFullName, username}) => userFullName || username

/** The people of the call that goes on in a room, by the server's own knowledge: who knocks may not ask. */
function inside(chatRoomId) {
    const session = find("moqui.call.CallSession")
        .condition("chatRoomId", chatRoomId)
        .condition("statusId", "not-equals", "CssEnded")
        .orderBy("-startedDate")
        .limit(1)
        .list()[0]
    if (!session) return []
    const legs = find("moqui.call.CallLeg").condition({callSessionId: session.callSessionId, statusId: "ClsAnswered"}).list(),
        ids = Array.from(legs, ({callParticipantId}) => callParticipantId)
    if (!ids.length) return []
    return Array.from(find("moqui.call.CallParticipant").condition("callParticipantId", "in", ids).list(), ({userId}) => userId).filter(Boolean) // prettier-ignore
}

function knock({house}) {
    const now = Number(ec.user.nowTimestamp),
        {userId, userAccount} = ec.user,
        key = `${userId} ${house}`,
        last = knocks().get(key),
        said = L("You knock. Whoever is inside hears your name.")
    // the same words at a door that is not there
    if (!isAsked() || !town.layout().houses.some(({id}) => id === house)) return said
    if (last && now - last.at < PAUSE) return L("You just knocked")
    const row = find(ROOM).condition("placeId", house).one(),
        knockId = StringUtilities.getRandomString(20)
    knocks().put(key, {at: now, knockId})
    if (!row) return said
    knocks().put(knockId, {at: now, userId, house, chatRoomId: row.chatRoomId})
    const userIds = inside(row.chatRoomId).filter(id => id !== userId)
    if (userIds.length) send(userIds, {kind: "knock", chatRoomId: row.chatRoomId, knockId, name: nameOf(userAccount)})
    return said
}

function answer({chatRoomId, knockId, answer: word}) {
    const known = knocks().get(String(knockId)),
        isOpen = known && known.chatRoomId === chatRoomId && Number(ec.user.nowTimestamp) - known.at < LASTS
    // one who is in the meeting, and once
    if (!isOpen || !WORDS[word] || !meetingOf({chatRoomId}) || !inside(chatRoomId).includes(ec.user.userId))
        return void ec.message.addError(L("That knock is over"))
    knocks().remove(String(knockId))
    send([known.userId], {kind: "answer", house: known.house, name: nameOf(ec.user.userAccount), answer: word})
}

;({knock, answer, WORDS})
