// Who may enter the village, in one place: the shell's page, the menu, the village's root screen and its services all ask here.
// Grown staff only: someone from outside, a guarded account (a child's), or one that belongs to no organization of ours, stays out even in a group
// that has the grant. It opens nothing by itself: the artifact grant is still needed (data/ThreeSetupData.xml).
// And who may visit it from outside (mayVisit): a customer with an account of their own, in the group for visitors, for whom a part of it is there.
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

// ----- Visitors -----

/** The permission of the group for visitors (data/ThreeSetupData.xml). */
const VISIT = "THREE_WORLD_VISIT"
/** Who holds one of these is no visitor, whatever else they hold: who may enter the village has the grants of its staff behind them. */
const NO_VISITOR = ["PROJECT_CLIENT", "GUARDED_ACCOUNT", ENTER]
/** What of the village's own screen is open to a visitor: a page, or a page and its transition. All else is refused, whatever an administrator grants. `actions` is
 *  what the shell asks of the village's root before it can draw any page of it. */
const VISITS = [
    ...["", "actions", "Map", "Map/town", "Town", "Town/room", "Town/zones", "Town/state", "Town/seen", "Town/look", "Town/askHelp"],
    ...["Directory", "Room", "Room/askHelp", "Settings", "Settings/saveTown", "Settings/savePeople", "Settings/saveShowName"],
    ...["Settings/saveFigure", "Settings/saveLook", "Counter", "Counter/place"]
]

/** Whether a user group is for customers: it holds Mantle's mark for that now. */
const isForCustomers = userGroupId =>
    ec.entity
        .find("moqui.security.UserGroupPermission")
        .condition({userGroupId, userPermissionId: "SITE_CUSTOMER"})
        .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
        .count() > 0

/** Whether the account is somebody's own who is a customer and nobody else: with a verified address, of no household and of none of our organizations, in any
 *  way in which Mantle has people of ours (selfOf). Of an account without a party nothing says where its user works, so it is in no group but those for
 *  customers besides, as accountSite of PublicApps.js has it. What it reads must not count on the caller's grant. */
function isOwnCustomer() {
    const {userId, userAccount} = ec.user,
        partyId = userAccount?.partyId,
        households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js"),
        artifacts = ec.artifactExecution,
        already = artifacts.authzLocked() || artifacts.disableAuthz()
    try {
        const groups = Array.from(ec.user.getUserGroupIdSet())
        if (partyId && households.membershipsOf(partyId).length) return false
        // who has left a household may still be in its group
        if (groups.some(id => households.isHouseholdGroup(id))) return false
        if (partyId) return ec.resource.script("component://mr-mantle/service/mantle/party/ExternalAccess.js").selfOf(partyId)
        return (
            ec.resource.script("component://mr-mantle/service/mantle/public/ConfirmedAddress.js").verified(userId) &&
            groups.every(id => id === "ALL_USERS" || isForCustomers(id))
        )
    } finally {
        if (!already) artifacts.enableAuthz()
    }
}

/** Whether the user visits the village from outside. It is asked anew each time, so whoever is no longer a visitor is out with their next request; and never true
 *  together with mayEnter. A read that fails is thrown, which refuses. */
const mayVisit = () =>
    !!ec.user.userId &&
    ec.user.hasPermission(VISIT) &&
    ec.user.hasPermission("EXTERNAL_USER") &&
    !NO_VISITOR.some(id => ec.user.hasPermission(id)) &&
    !worksHere() &&
    isOwnCustomer()

/** Whether the village is there for the user at all, as one of the staff or as a visitor: only for what is open to both. Of a visitor of whom something could not be
 *  read it is not. */
function mayCome() {
    if (mayEnter()) return true
    try {
        return mayVisit()
    } catch (error) {
        ec.logger.warn(`Village: whether ${ec.user.userId} may visit it could not be read: ${error.message}`)
        return false
    }
}

/** What of the village's screen a request is for, as VISITS has it: a page, or a page and its transition. Null for a request with a name more than that, and for
 *  one that is not below the village. sri is the calling screen's. */
function askedFor(sri) {
    const {fullPathNameList, preTransitionPathNameList, extraPathNameList} = sri?.getScreenUrlInfo() || {},
        list = names => Array.from(names || [], String),
        pages = list(preTransitionPathNameList),
        asked = list(fullPathNameList).slice(pages.length),
        at = pages.indexOf("village")
    if (at < 0 || asked.length > 1 || list(extraPathNameList).length) return null
    // a transition may be asked for with the name of what it answers
    return [...pages.slice(at + 1), ...asked.map(name => name.replace(/\.\w+$/, ""))].join("/")
}

/** Refuses who may not enter, and a visitor all but what is open to them (VISITS), worded and marked as the framework's own refusal of a screen (403 in a
 *  request). */
function check(location, sri) {
    if (mayEnter()) return
    if (VISITS.includes(askedFor(sri)) && mayVisit()) return
    const refusal = new Error(
        `User ${ec.user.userId || "[No User]"} is not authorized for AT_XML_SCREEN [${location}] action view`
    )
    refusal.moquiErrorKind = "Unauthorized"
    throw refusal
}

;({mayVisit, mayCome, VISIT, VISITS, mayEnter, check, isOutside, worksHere, isThemselves, ENTER, OUTSIDE, KEPT_OUT})
