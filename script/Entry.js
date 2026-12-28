// Who may enter the village, in one place: the shell's page, the menu, the village's root screen and its services all ask here.
// Grown staff only: someone from outside, a guarded account (a child's), or one that belongs to no organization of ours, stays out even in a group
// that has the grant. It opens nothing by itself: the artifact grant is still needed (data/ThreeSetupData.xml).
// hemp: mr-three:outline/VillageSettings

/** The permission that opens it, and those that shut it, whatever else somebody may do here: of who is from outside, and of an account that others look
 *  after (docs/ai/Guarded-Accounts.md of mr-moqui). A child who works here too is talked to by strangers in the street and is in a room with everybody
 *  only when somebody who looks after them has said so, which nothing can say yet. */
const ENTER = "THREE_WORLD_ENTER",
    OUTSIDE = ["EXTERNAL_USER", "PROJECT_CLIENT"],
    KEPT_OUT = [...OUTSIDE, "GUARDED_ACCOUNT"]
/** Whether the user is from outside: the framework's rule, by which an account in no group is too (a customer's of a public site), and a project's client. */
const isOutside = () => ec.user.isOutsideAccount() || OUTSIDE.some(id => ec.user.hasPermission(id)),
    isKeptOut = user => KEPT_OUT.some(id => user.hasPermission(id))

/** Whether it is the person at their own page: no agent that works for them, and no key of theirs that was made for one use. */
function isThemselves() {
    const {agentAtWork, loginKeyKind} = ec.user
    return !agentAtWork && !["token", "scoped"].includes(loginKeyKind)
}

/** Whether somebody works for an organization of ours, or administers a server that may have none yet. A household is no place of work, also in a
 *  request of it: who is at home here and nothing else is not of the village. user: as in mayEnter. */
function worksHere(user = ec.user) {
    if (user.isInGroup("ADMIN")) return true
    const partyId = user.userAccount?.partyId
    if (!partyId) return false
    // Mantle's own answer to which organizations a person works in; it only reads, and must not count on the caller's grant
    const work = ec.service
            .sync()
            .name("mantle.party.PartyServices.get#PartyInternalOrgIds")
            .parameters({partyId})
            .disableAuthz()
            .call(),
        {isHousehold} = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
    return Array.from(work?.userOrgIds || []).some(id => !isHousehold(id))
}

// Asked for every user on every page, so the permission, which nearly nobody has, comes first. user: another account than the one signed in, as
// personOf of script/Rights.js has it
const mayEnter = (user = ec.user) => !!user.userId && user.hasPermission(ENTER) && !isKeptOut(user) && worksHere(user)

/** Refuses who may not enter, worded and marked as the framework's own refusal of a screen (403 in a request). */
function check(location) {
    if (mayEnter()) return
    const refusal = new Error(
        `User ${ec.user.userId || "[No User]"} is not authorized for AT_XML_SCREEN [${location}] action view`
    )
    refusal.moquiErrorKind = "Unauthorized"
    throw refusal
}

;({mayEnter, check, isOutside, worksHere, isThemselves, ENTER, OUTSIDE, KEPT_OUT})
