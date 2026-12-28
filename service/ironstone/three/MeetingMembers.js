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
// them again.

// hemp: mr-three:outline/MeetingRooms
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {GENERAL} = ec.resource.script("component://mr-three/script/Meetings.js")
const CHAT = "org.moqui.chat.ChatServices.",
    MEMBER = "moqui.chat.ChatRoomMember",
    ACCOUNT = "moqui.security.UserAccount",
    GROUP_MEMBER = "moqui.security.UserGroupMember",
    GROUP_PERMISSION = "moqui.security.UserGroupPermission"
/** What opens the village and what shuts it (script/Entry.js). */
const OPENS = "THREE_WORLD_ENTER",
    SHUTS = ["EXTERNAL_USER", "PROJECT_CLIENT"],
    EVERYBODY = "ALL_USERS"
/** The group whose members enter without an organization of ours (Entry.js). */
const ADMIN = "ADMIN"

const ask = (service, parameters) => ec.service.sync().name(service).parameters(parameters).disableAuthz().call() || {}
const accountOf = userId => find(ACCOUNT).condition("userId", userId).one()

/** The rows that hold now, read from the table: a change is followed at its commit, when the cache can still have those from before it. */
const current = (entity, ask) =>
    Array.from(ask(find(entity)).conditionDate("fromDate", "thruDate", ec.user.nowTimestamp).useCache(false).list())
/** What a person may, by those. */
function rightsOf(userId) {
    const groups = current(GROUP_MEMBER, find => find.condition("userId", userId)).map(({userGroupId}) => userGroupId)
    return {
        isInGroup: userGroupId => groups.includes(userGroupId),
        hasPermission: userPermissionId => groupsWith([userPermissionId]).some(id => groups.includes(id))
    }
}

/** The village's own answer for a person, asked as them. An account that is turned off enters nothing. */
function mayEnter({userId, username, disabled}) {
    if (!username || disabled === "Y") return false
    const rights = rightsOf(userId)
    return ec.artifactExecution.runAsLogin(username, () =>
        ec.resource.script("component://mr-three/script/Entry.js").mayEnter(rights)
    )
}

const isAllowed = userId => {
    const account = accountOf(userId)
    return !!account && mayEnter(account)
}

/** The groups that give one of the permissions. */
const groupsWith = permissionIds =>
    current(GROUP_PERMISSION, find => find.condition("userPermissionId", "in", permissionIds)).map(({userGroupId}) => userGroupId)
/** The accounts that may have the grant: those of the groups that give it. */
function granted() {
    const groups = groupsWith([OPENS]),
        accounts = find(ACCOUNT).condition(ec.entity.conditionFactory.makeCondition("disabled", "not-equals", "Y", true))
    if (!groups.length) return []
    if (groups.includes(EVERYBODY)) return Array.from(accounts.list(), ({userId}) => userId)
    return current(GROUP_MEMBER, find => find.condition("userGroupId", "in", groups)).map(({userId}) => userId)
}

/** Has the members of the two rooms be who may enter the village: all of them, or whether those of userIds are. */
function keep({userIds} = {}) {
    const rooms = Array.from(
        find("moqui.chat.ChatRoom").condition("chatRoomId", "in", GENERAL).condition("archivedDate", null).list()
    )
    if (!rooms.length) return {added: 0, removed: 0}
    const rows = Array.from(find(MEMBER).condition("chatRoomId", "in", GENERAL).condition("userId", "not-equals", null).list()),
        asked = userIds
            ? Array.from(userIds)
            : [...granted(), ...rows.filter(({leftDate}) => !leftDate).map(({userId}) => userId)]
    let [added, removed] = [0, 0]
    for (const userId of new Set(asked)) {
        const account = accountOf(userId)
        if (!account) continue
        const isIn = mayEnter(account)
        for (const room of rooms) {
            const {chatRoomId} = room,
                row = rows.find(one => one.userId === userId && one.chatRoomId === chatRoomId)
            if (isIn && (!row || (row.leftDate && isEnded(row)))) {
                join(room, userId)
                added++
            } else if (!isIn && row && !row.leftDate) {
                leave(chatRoomId, userId)
                removed++
            }
        }
    }
    return {added, removed}
}

/** Whether somebody is out because their grant ended: this says so on their row, where the chat has who took them out. */
const isEnded = ({userId, removedByUserId}) => removedByUserId === userId

/** A person comes in as the chat has one join by a link (ChatInvites.js admit): add#Member would need a member who adds them. */
function join({chatRoomId}, userId) {
    // the room is held, so two that come at once are numbered one after the other
    const {lastEventSeq} = find("moqui.chat.ChatRoom").condition("chatRoomId", chatRoomId).forUpdate(true).one(),
        now = ec.user.nowTimestamp,
        fields = {leftDate: null, joinedDate: now, roleEnumId: "CmrMember", removedByUserId: null, addedByUserId: null},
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
        content: {action: "join", userId, roleEnumId: "CmrMember", byUserId: null},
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
                change: {member: true, roleEnumId: "CmrMember", action: "joined", byUserId: null},
                pushMessage: {kind: "room", action: "joined", chatRoomId}
            }
        ]
    })
}

/** A person goes as the chat has a member taken out (remove#Member, which only a moderator or they themselves may call): out of the room, of its call that
 *  goes on and of its boards, and their pages hear of it. */
function leave(chatRoomId, userId) {
    find(MEMBER).condition({chatRoomId, userId}).updateAll({leftDate: ec.user.nowTimestamp, removedByUserId: userId})
    ec.service
        .special()
        .name("org.moqui.call.CallServices.leave#RoomCalls")
        .parameters({chatRoomId, userId, removed: true})
        .registerOnCommit()
    if (ec.factory.hasFeature("collab")) ask("org.moqui.resource.CollabServices.recheck#MeetingBoards", {chatRoomId})
    const {changeSeqMap} = ask(CHAT + "append#Event", {
        chatRoomId,
        eventTypeEnumId: "CetMembership",
        senderUserId: userId,
        content: {action: "leave", userId, byUserId: null}
    })
    if (ec.message.hasError()) return
    ask(CHAT + "push#Signal", {
        topic: "chatUser:" + userId,
        userIdList: [userId],
        message: {kind: "room", action: "left", chatRoomId, changeSeq: changeSeqMap?.[userId] ?? null}
    })
    ask(CHAT + "publish#ChatCounts", {userIdList: [userId]})
}

/** Refuses a member of one of the two rooms who may not enter the village, however they come in: added by a member, by a link, by a bridge
 *  (MeetingRooms.eecas.xml). */
function checkEntry({chatRoomId, userId, leftDate, originalValue}) {
    if (!GENERAL.includes(chatRoomId) || leftDate) return
    if (originalValue && !originalValue.leftDate && originalValue.userId === userId) return
    // asked by a service, whose own code alone may ask as somebody else
    if (userId && ask("ironstone.three.MeetingServices.check#GeneralMember", {userId}).isAllowed) return
    throw new Error(ec.l10n.localize("This room is for those who may enter the village"))
}

/** Whether a change of a group's members or permissions may be one of who enters the village. */
function concerns({userGroupId, userPermissionId}) {
    if (userPermissionId) return [OPENS, ...SHUTS].includes(userPermissionId)
    return userGroupId === ADMIN || groupsWith([OPENS, ...SHUTS]).includes(userGroupId)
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

;({keep, isAllowed, checkEntry, follow})
