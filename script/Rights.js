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
// What accounts may in the village, read from the tables and for anybody: for who is not the user of the request and may not even be able to sign in
// now, and for a change that is followed at its commit, when the cache can still have the rows from before it. The rules are those of script/Entry.js,
// which personOf answers as ec.user does.

// hemp: mr-three:outline/MeetingRooms
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {OUTSIDE, KEPT_OUT, worksHere} = ec.resource.script("component://mr-three/script/Entry.js")
const ACCOUNT = "moqui.security.UserAccount",
    GROUP_MEMBER = "moqui.security.UserGroupMember",
    GROUP_PERMISSION = "moqui.security.UserGroupPermission",
    /** The group everybody is in, which has no rows of members. */
    EVERYBODY = "ALL_USERS"

const current = (entity, ask) =>
    Array.from(ask(find(entity)).conditionDate("fromDate", "thruDate", ec.user.nowTimestamp).useCache(false).list())
/** The groups that give one of the permissions now. */
const groupsWith = permissionIds =>
    current(GROUP_PERMISSION, find => find.condition("userPermissionId", "in", permissionIds)).map(({userGroupId}) => userGroupId)

/** An account as Entry.js asks about one. */
function personOf(userAccount) {
    const {userId} = userAccount,
        groups = new Set([
            EVERYBODY,
            ...current(GROUP_MEMBER, find => find.condition({userId})).map(({userGroupId}) => userGroupId)
        ])
    return {
        userId,
        userAccount,
        isInGroup: userGroupId => groups.has(userGroupId),
        hasPermission: userPermissionId => groupsWith([userPermissionId]).some(id => groups.has(id))
    }
}

/** The ids of the accounts that have one of the permissions: of all of them, or of userIds. */
function holders(permissionIds, userIds = null) {
    const groups = groupsWith(permissionIds)
    if (!groups.length || (userIds && !userIds.length)) return new Set()
    if (groups.includes(EVERYBODY))
        return new Set(userIds || Array.from(find(ACCOUNT).selectField("userId").list(), ({userId}) => userId))
    const rows = current(GROUP_MEMBER, find =>
        (userIds ? find.condition("userId", "in", userIds) : find).condition("userGroupId", "in", groups)
    )
    return new Set(rows.map(({userId}) => userId))
}
/** Those of userIds that are from outside, whatever else they may do here: marked so, or in no group but the one everybody is in, as a customer's
 *  account of a public site (isOutside of Entry.js). */
function outsideOf(userIds) {
    const inGroups = userIds.length
        ? current(GROUP_MEMBER, find => find.condition("userId", "in", userIds))
              .filter(({userGroupId}) => userGroupId !== EVERYBODY)
              .map(({userId}) => userId)
        : []
    return new Set([...holders(OUTSIDE, userIds), ...userIds.filter(id => !inGroups.includes(id))])
}
/** Those of userIds who are of the village's own people, with its grant or without: they work here, are not from outside and no guarded account. */
function staffOf(userIds) {
    if (!userIds.length) return new Set()
    const keptOut = new Set([...holders(KEPT_OUT, userIds), ...outsideOf(userIds)])
    return new Set(
        Array.from(find(ACCOUNT).condition("userId", "in", userIds).list())
            .filter(account => !keptOut.has(account.userId) && worksHere(personOf(account)))
            .map(({userId}) => userId)
    )
}

;({groupsWith, personOf, holders, outsideOf, staffOf})
