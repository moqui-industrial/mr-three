// Who may enter the village, in one place: the shell's page, the menu, the village's root screen and its services all ask here.
// Staff only: someone from outside, or an account that belongs to no organization of ours, stays out even in a group that has the
// grant. It opens nothing by itself: the artifact grant is still needed (data/ThreeSetupData.xml).
// hemp: mr-three:outline/VillageSettings

/** Whether the user is from outside, whatever else they may do here. */
const isOutside = (rights = ec.user) => rights.hasPermission("EXTERNAL_USER") || rights.hasPermission("PROJECT_CLIENT")

/** Whether it is the person at their own page: no agent that works for them, and no key of theirs that was made for one use. */
function isThemselves() {
    const {agentAtWork, loginKeyKind} = ec.user
    return !agentAtWork && !["token", "scoped"].includes(loginKeyKind)
}

// Asked for every user on every page, so the permission, which nearly nobody has, comes first. rights: who says what the user may, where it is not to
// be what the cache has (MeetingMembers.js)
function mayEnter(rights = ec.user) {
    const user = ec.user
    if (!user.userId || !rights.hasPermission("THREE_WORLD_ENTER")) return false
    if (isOutside(rights)) return false
    // an administrator of a server that has no organization yet
    if (rights.isInGroup("ADMIN")) return true
    const partyId = user.userAccount?.partyId
    if (!partyId) return false
    // Mantle's own answer to which organizations a person works in; it only reads, and must not count on the caller's grant
    const work = ec.service
        .sync()
        .name("mantle.party.PartyServices.get#PartyInternalOrgIds")
        .parameters({partyId})
        .disableAuthz()
        .call()
    return Array.from(work?.userOrgIds || []).length > 0
}

/** Refuses who may not enter, worded and marked as the framework's own refusal of a screen (403 in a request). */
function check(location) {
    if (mayEnter()) return
    const refusal = new Error(
        `User ${ec.user.userId || "[No User]"} is not authorized for AT_XML_SCREEN [${location}] action view`
    )
    refusal.moquiErrorKind = "Unauthorized"
    throw refusal
}

;({mayEnter, check, isOutside, isThemselves})
