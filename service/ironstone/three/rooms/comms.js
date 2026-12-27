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
// The post loft: what its stations read of the person's own mail, chat and calls, and what each of them says. How such a file is made is in
// RoomSources.js.

const {probe, entity, L, firstOf, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js"),
    doors = ec.resource.script("component://mr-three/service/ironstone/three/DoorSources.js")

/** What waits at the door of the house, which is counted the same in it. */
const atTheDoor = name => doors.foundBy(name)[0]
function voicemail() {
    return atTheDoor("comms.door.voicemail") || {value: null, note: L("You have no voicemail box")}
}
/** The mail that the person's accounts could not send, as Comms' own Home counts it; they are asked for without the Internal account being
 *  made, as Home does. */
function notSent() {
    const accountIds = Array.from(probe("org.moqui.mail.EmailClientServices.get#EmailAccountAccess").accountList || [])
        .filter(({isInternal}) => !isInternal)
        .map(({emailAccountId}) => emailAccountId)
    const count = accountIds.length
        ? entity("moqui.basic.email.EmailMessage", {statusId: "ES_READY"})
              .condition("emailAccountId", "in", accountIds)
              .condition("sendError", "is-not-null", null)
              .count()
        : 0
    return {value: count ? 1 : 0, parameters: {view: "outbox"}}
}
/** The rooms with something the person has not read, by the level each notifies at. One that has a name is a way to it; a direct message
 *  has none, and is not named. */
function unreadRooms() {
    const {unreadRoomCount, roomCounts, roomNameMap} = probe("org.moqui.chat.ChatServices.get#UnreadCounts"),
        names = Object.entries(roomNameMap || {}).filter(([chatRoomId]) => Number(roomCounts?.[chatRoomId]?.counted) > 0)
    return {
        value: unreadRoomCount,
        rows: firstOf(
            names.map(([chatRoomId, title]) => ({title, parameters: {chatRoomId}})),
            {of: Number(unreadRoomCount) || 0}
        )
    }
}
const missedCalls = () => ({
    value: probe("org.moqui.call.CallServices.count#MissedCalls").missedCount,
    parameters: {outcome: "missed"}
})

const sources = {
    "comms.room.inbox": {
        screen: "Comms/Inbox/Mail",
        ...inApp([
            {key: "inboxUnread", kind: "tray", find: () => atTheDoor("comms.door.inbox")},
            {key: "notSent", kind: "flag", unit: "change", open: "Open the Outbox", find: notSent}
        ])
    },
    "comms.room.chat": {
        screen: "Comms/Chat",
        ...inApp([{key: "unreadRooms", kind: "tray", open: "Open Chat", find: unreadRooms}])
    },
    "comms.room.calls": {
        screen: "Comms/Calls/History",
        ...inApp([
            {key: "missedCalls", kind: "bell", open: "Open the missed calls", find: missedCalls},
            {key: "voicemail", kind: "stack", find: voicemail}
        ])
    }
}

const words = {
    inboxUnread: ["Unread letters", "Nothing unread in your Inbox", "1 unread in your Inbox", "${count} unread in your Inbox"],
    notSent: ["Not sent", "No mail of yours failed to be sent", "Mail in your Outbox could not be sent"],
    unreadRooms: [
        "Unread chats",
        "Nothing unread in your chats",
        "1 chat has something you have not read",
        "${count} chats have something you have not read"
    ],
    missedCalls: ["Missed calls", "No missed call that you have not seen", "You have missed calls that you have not seen"],
    voicemail: [
        "Voicemail",
        "No voicemail that you have not heard",
        "1 voicemail that you have not heard",
        "${count} voicemails that you have not heard"
    ]
}

const sections = {chatMessage: "Chat"}

;({sources, words, sections})
