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
// A knock at a meeting door, for who may enter the village and not that meeting. Those of ours who are inside hear who it is, and answer in words.
// People from outside may be in the call, people who are only in a household on this server, and a child, one who works here too: they hear nothing, as
// the village and who stands in it are not for them. The one at the door learns that somebody is inside when one of them answers, and not before; nor that somebody
// has blocked them, who does not hear them. It is told to their open pages alone and kept in no table: for five minutes the servers know who knocked
// where, so that an answer goes to nobody else, and from whichever of them it comes.

// hemp: mr-three:outline/MeetingRooms#eknoc
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {ROOM, meetingOf, inside} = ec.resource.script("component://mr-three/script/Meetings.js"),
    {mayEnter, isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    {staffOf} = ec.resource.script("component://mr-three/script/Rights.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const TOPIC = "ThreeKnock"
/** Milliseconds between two knocks of a person at one door, and in which one is answered. */
const PAUSE = 10000,
    LASTS = 300000
/** What can be answered. */
const WORDS = {moment: "One moment", soon: "I will add you to the chat room", busy: "We are busy just now"}

const L = text => ec.l10n.localize(text)
/** What is known by a key, as text, which every server of a cluster has. */
const knocks = () => ec.cache.getCache("mr-three.knocks"),
    known = key => JSON.parse(knocks().get(key) || "null"),
    keep = (key, value) => knocks().put(key, JSON.stringify(value))
const blockersOf = (senderUserId, userIdList) =>
    new Set(Array.from(ec.resource.script("component://framework/service/org/moqui/chat/ChatBlocks.js").execute("blockersOf", {senderUserId, userIdList}).userIdList || [])) // prettier-ignore
const send = (userIds, message) =>
    ec.makeNotificationMessage().topic(TOPIC).userIds(userIds).message(message).persistOnSend(false).showAlert(false).send()
const nameOf = ({userFullName, username}) => userFullName || username

function knock({house}) {
    const now = Number(ec.user.nowTimestamp),
        {userId, userAccount} = ec.user,
        key = `${userId} ${house}`,
        last = known(key),
        said = L("You knock. Whoever is inside hears your name.")
    // the same words at a door that is not there, and for who may not stand at one
    if (!isThemselves() || !mayEnter() || !town.layout().houses.some(({id}) => id === house && town.told().isThere(id)))
        return said
    if (last && now - last.at < PAUSE) return L("You just knocked")
    const row = find(ROOM).condition("placeId", house).one(),
        knockId = StringUtilities.getRandomString(20)
    keep(key, {at: now, knockId})
    if (!row) return said
    keep(knockId, {at: now, userId, house, chatRoomId: row.chatRoomId})
    const others = inside(row.chatRoomId).filter(id => id !== userId),
        [staff, blockers] = [staffOf(others), blockersOf(userId, others)],
        userIds = others.filter(id => staff.has(id) && !blockers.has(id))
    if (userIds.length) send(userIds, {kind: "knock", chatRoomId: row.chatRoomId, knockId, name: nameOf(userAccount)})
    return said
}

function answer({chatRoomId, knockId, answer: word}) {
    const knocked = known(String(knockId)),
        isOpen = knocked?.userId && knocked.chatRoomId === chatRoomId && Number(ec.user.nowTimestamp) - knocked.at < LASTS
    // one who is in the meeting, and once
    if (!isOpen || !WORDS[word] || !meetingOf({chatRoomId}) || !inside(chatRoomId).includes(ec.user.userId))
        return void ec.message.addError(L("That knock is over"))
    knocks().remove(String(knockId))
    send([knocked.userId], {kind: "answer", house: knocked.house, name: nameOf(ec.user.userAccount), answer: word})
}

;({knock, answer, WORDS})
