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
// Who is in the two rooms that are everybody's who may enter the village: the Travellers' table and the Speakers' room. They are ordinary rooms of the
// chat, whose members are kept as the grant is: who gets it is in, who loses it is out of the room and of its call. Both are bound to a record,
// so the chat itself lets nobody from outside read or join them, a member neither. Who leaves one by themselves stays out until a member adds
// them again. Their moderators are the administrators of the village. All this is read from the tables, as nobody has to be able to sign in for it.

// hemp: mr-three:outline/MeetingRooms
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {GENERAL} = ec.resource.script("component://mr-three/script/Meetings.js"),
    {mayEnter, ENTER, KEPT_OUT} = ec.resource.script("component://mr-three/script/Entry.js"),
    {groupsWith, personOf, holders} = ec.resource.script("component://mr-three/script/Rights.js"),
    {endInvites} = ec.resource.script("component://framework/service/org/moqui/chat/RoomMembers.js")
const CHAT = "org.moqui.chat.ChatServices.",
    MEMBER = "moqui.chat.ChatRoomMember",
    ACCOUNT = "moqui.security.UserAccount"
/** Who has this permission moderates the two rooms. */
const MODERATE = "THREE_WORLD_ADMIN"
/** The group whose members enter without an organization of ours (Entry.js). */
const ADMIN = "ADMIN"

const ask = (service, parameters) => ec.service.sync().name(service).parameters(parameters).disableAuthz().call() || {}

/** Whether an account is closed for good: turned off, or past its end. One that is locked for some minutes after wrong passwords, or that has to
 *  change its password first, is somebody's as before. */
const isClosed = ({disabled, disabledDateTime, terminateDate}) =>
    (disabled === "Y" && !disabledDateTime) || (!!terminateDate && Number(terminateDate) < Number(ec.user.nowTimestamp))

/** What somebody is in the two rooms by what they may now, or null for who may not enter the village. */
function roleOf(userId) {
    const account = find(ACCOUNT).condition({userId}).one()
    if (!account || isClosed(account)) return null
    const person = personOf(account)
    if (!mayEnter(person)) return null
    return person.hasPermission(MODERATE) ? "CmrModerator" : "CmrMember"
}

/** Has the members of the two rooms be who may enter the village: all of them, or whether those of userIds are. What fails for one of them is logged,
 *  and the rest are kept. */
function keep({userIds} = {}) {
    const rooms = Array.from(
            find("moqui.chat.ChatRoom").condition("chatRoomId", "in", GENERAL).condition("archivedDate", null).list()
        ),
        done = {added: 0, removed: 0}
    if (!rooms.length) return done
    const rows = Array.from(find(MEMBER).condition("chatRoomId", "in", GENERAL).condition("userId", "not-equals", null).list()),
        asked = userIds
            ? Array.from(userIds)
            : [...holders([ENTER]), ...rows.filter(({leftDate}) => !leftDate).map(({userId}) => userId)]
    ec.message.pushErrors()
    for (const userId of new Set(asked))
        try {
            const role = roleOf(userId)
            for (const {chatRoomId} of rooms) {
                const row = rows.find(one => one.userId === userId && one.chatRoomId === chatRoomId),
                    [name, change] = changeOf(role, row)
                if (!change) continue
                ec.transaction.runRequireNew(null, `Error keeping ${userId} in ${chatRoomId}`, () => {
                    change(chatRoomId, userId, role)
                    if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
                })
                if (name) done[name]++
            }
        } catch (error) {
            ec.logger.error(
                `Whether user ${userId} is in the rooms of everybody in the village was not kept: ${error?.message || error}`
            )
            ec.message.clearErrors()
        }
    ec.message.popErrors()
    return done
}
/** What is to be done for somebody of that role who has that row or none, with what it counts as. */
function changeOf(role, row) {
    const isIn = !!row && !row.leftDate
    if (role && (!row || (row.leftDate && isEnded(row)))) return ["added", join]
    if (!role && isIn) return ["removed", leave]
    // an owner or an agent, whom only the chat can have made one, stays that
    if (role && isIn && row.roleEnumId !== role && ["CmrMember", "CmrModerator"].includes(row.roleEnumId)) return ["", setRole]
    return []
}

/** Whether somebody is out because their grant ended: this says so on their row, where the chat has who took them out. */
const isEnded = ({userId, removedByUserId}) => removedByUserId === userId

/** A person comes in as the chat has one join by a link (ChatInvites.js admit): add#Member would need a member who adds them. */
function join(chatRoomId, userId, roleEnumId) {
    // the room is held, so two that come at once are numbered one after the other
    const {lastEventSeq} = find("moqui.chat.ChatRoom").condition("chatRoomId", chatRoomId).forUpdate(true).one(),
        now = ec.user.nowTimestamp,
        fields = {leftDate: null, joinedDate: now, roleEnumId, removedByUserId: null, addedByUserId: null},
        row = find(MEMBER).condition({chatRoomId, userId}).forUpdate(true).one()
    if (row && !row.leftDate) return
    if (row) {
        row.setAll({...fields, lastReadEventSeq: Math.max(Number(row.lastReadEventSeq || 0), Number(lastEventSeq || 0))})
        row.update()
    } else {
        const chatActorId = ask(CHAT + "get#LocalActors", {userIdList: [userId]}).actorMap[userId]
        ec.entity
            .makeValue(MEMBER)
            // a room of everybody's calls for nobody unless they are named
            .setAll({
                chatRoomId,
                chatActorId,
                userId,
                ...fields,
                lastReadEventSeq: Number(lastEventSeq || 0),
                notificationLevelEnumId: "CnlMentions",
                isPinned: "N",
                isMuted: "N"
            }) // prettier-ignore
            .create()
    }
    const {eventSeq, memberUserIdList} = ask(CHAT + "append#Event", {
        chatRoomId,
        eventTypeEnumId: "CetMembership",
        senderUserId: userId,
        content: {action: "join", userId, roleEnumId, byUserId: null},
        noUserChanges: true
    })
    if (ec.message.hasError()) return
    find(MEMBER).condition({chatRoomId, userId}).updateAll({lastReadEventSeq: eventSeq})
    ask(CHAT + "record#UserChange", {
        changeList: [
            {userIdList: memberUserIdList, changeKind: "room", chatRoomId, eventSeq, change: {reason: "members"}},
            {
                userIdList: [userId],
                changeKind: "membership",
                chatRoomId,
                eventSeq,
                change: {member: true, roleEnumId, action: "joined", byUserId: null},
                pushMessage: {kind: "room", action: "joined", chatRoomId}
            }
        ]
    })
}

/** A member is a moderator from now on or none any more, as the chat has it (set#MemberRole). */
function setRole(chatRoomId, userId, roleEnumId) {
    if (!find(MEMBER).condition({chatRoomId, userId, leftDate: null}).updateAll({roleEnumId})) return
    const {changeSeqMap} = ask(CHAT + "append#Event", {
        chatRoomId,
        eventTypeEnumId: "CetMembership",
        senderUserId: userId,
        content: {action: "role", userId, roleEnumId, byUserId: null, automatic: true}
    })
    if (ec.message.hasError()) return
    push(userId, {action: "role", chatRoomId, changeSeq: changeSeqMap?.[userId] ?? null})
}
const push = (userId, message) =>
    ask(CHAT + "push#Signal", {topic: "chatUser:" + userId, userIdList: [userId], message: {kind: "room", ...message}})

/** A person goes as the chat has a member taken out (remove#Member, which only a moderator or they themselves may call): out of the room, of its call that
 *  goes on, of its boards and of the live locations others share in it, with the invites to it that they have not answered, and their pages hear of it. */
function leave(chatRoomId, userId) {
    // first, as accept#RoomInvite holds the invite before the member's row
    endInvites({chatRoomId, userId})
    const isOut = find(MEMBER)
        .condition({chatRoomId, userId, leftDate: null})
        .updateAll({leftDate: ec.user.nowTimestamp, removedByUserId: userId})
    if (!isOut) return
    const after = (name, more = {}) =>
        ec.service
            .special()
            .name(name)
            .parameters({chatRoomId, userId, ...more})
    after("org.moqui.chat.ChatLocationServices.revoke#LiveAudience").runOnCommit()
    after("org.moqui.call.CallServices.leave#RoomCalls", {removed: true}).registerOnCommit()
    if (ec.factory.hasFeature("collab")) ask("org.moqui.resource.CollabServices.recheck#MeetingBoards", {chatRoomId})
    const {changeSeqMap} = ask(CHAT + "append#Event", {
        chatRoomId,
        eventTypeEnumId: "CetMembership",
        senderUserId: userId,
        content: {action: "leave", userId, byUserId: null}
    })
    if (ec.message.hasError()) return
    push(userId, {action: "left", chatRoomId, changeSeq: changeSeqMap?.[userId] ?? null})
    ask(CHAT + "publish#ChatCounts", {userIdList: [userId]})
}

/** Refuses a member of one of the two rooms who may not enter the village, however they come in: added by a member, by a link, by a bridge
 *  (MeetingRooms.eecas.xml). */
function checkEntry({chatRoomId, userId, leftDate, originalValue}) {
    if (!GENERAL.includes(chatRoomId) || leftDate) return
    if (originalValue && !originalValue.leftDate && originalValue.userId === userId) return
    if (userId && roleOf(userId)) return
    throw new Error(ec.l10n.localize("This room is for those who may enter the village"))
}

/** Whether a change of a group's members or permissions may be one of who enters the village or moderates there. */
function concerns({userGroupId, userPermissionId}) {
    const asked = [ENTER, MODERATE, ...KEPT_OUT]
    if (userPermissionId) return asked.includes(userPermissionId)
    return userGroupId === ADMIN || groupsWith(asked).includes(userGroupId)
}
/** As soon as such a change is kept the rooms follow it, in a transaction of their own: they never stop it. */
function follow({userId, ...change}) {
    if (!concerns(change)) return
    ec.service
        .special()
        .name("ironstone.three.MeetingServices.keep#GeneralMembers")
        .parameters({userIds: userId ? [userId] : null})
        .runOnCommit()
}

;({keep, checkEntry, follow})
