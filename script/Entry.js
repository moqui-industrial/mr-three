// Who may enter the village, in one place: the shell's page, the menu, the village's root screen and its services all ask here.
// Staff only: someone from outside, or an account that belongs to no organization of ours, stays out even in a group that has the
// grant. It opens nothing by itself: the artifact grant is still needed (data/ThreeSetupData.xml).
// hemp: mr-three:outline/VillageSettings

// Asked for every user on every page, so the permission, which nearly nobody has, comes first
function mayEnter() {
    const user = ec.user
    if (!user.userId || !user.hasPermission("THREE_WORLD_ENTER")) return false
    if (user.hasPermission("EXTERNAL_USER") || user.hasPermission("PROJECT_CLIENT")) return false
    // an administrator of a server that has no organization yet
    if (user.isInGroup("ADMIN")) return true
    const partyId = user.userAccount?.partyId
    if (!partyId) return false
    // Mantle's own answer to which organizations a person works in; it only reads, and must not count on the caller's grant
    const work = ec.service
        .sync()
        .name("mantle.party.PartyServices.get#PartyInternalOrgIds")
        .parameters({partyId})
        .disableAuthz()
        .call()
    // a household is no place of work: who is in one alone does not come in here
    return ec.resource.script("component://mr-mantle/service/mantle/party/Households.js").inMode(work?.userOrgIds).length > 0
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

;({mayEnter, check})
