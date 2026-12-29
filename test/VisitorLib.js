// The visitors of the specs: customers with accounts of their own, the public site that opens the counters, and what is asked as one of them.
// A spec makes them with authorization off, as in its setupSpec, and they stay in the database of the run as those of other specs do.
const SITE = "ZIZI_SHOP",
    ORGANIZATION = "ORG_ZIZI_RETAIL",
    GROUP = "THREE_WORLD_VISITORS",
    MEMBER = "moqui.security.UserGroupMember"
/** The apps of the site that the demo's shop has not and the counters of the seven houses lead to. */
const MOUNTS = {smithy: "/code", sales: "/quotes", supplier: "/supplier"}

const store = (entity, fields) => void ec.entity.makeValue(entity).setAll(fields).createOrUpdate()
/** A membership from now on; its row, which a spec ends or deletes. */
const join = (userId, userGroupId) =>
    ec.entity.makeValue(MEMBER).setAll({userGroupId, userId, fromDate: ec.user.nowTimestamp}).setSequencedIdPrimary().create()

/**
 * An account of a customer who may visit the village: with a party of their own, a verified address and the group for visitors. how changes one thing:
 * name, [first, last], recorded on the party ("Community member" where it is left out, as the public site makes one);
 * party: false for an account without one; verified: false for an address nobody confirmed, or another address, which is the one that was;
 * groups, in place of that for visitors; relationship, the type of one from their party to an organization of ours ("PrtRepresentative").
 * The answer is {userId, partyId, username}; the ids are of the username, so each is made once.
 */
function visitor(username, {name = ["Community", "member"], party = true, verified = true, groups = [GROUP], relationship} = {}) {
    const userId = "THREE_" + username.replace(/\W+/g, "_").toUpperCase(),
        partyId = party ? userId : null,
        emailAddress = `${username}@visitor.example`,
        [firstName, lastName] = name
    if (party) {
        store("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
        store("mantle.party.Person", {partyId, firstName, lastName})
        store("mantle.party.PartyRole", {partyId, roleTypeId: "Customer"})
    }
    if (relationship)
        store("mantle.party.PartyRelationship", {
            ...{partyRelationshipId: userId, relationshipTypeEnumId: relationship, fromPartyId: partyId},
            ...{toPartyId: ORGANIZATION, toRoleTypeId: "OrgInternal", fromDate: ec.user.nowTimestamp}
        })
    store("moqui.security.UserAccount", {userId, username, partyId, emailAddress, userFullName: name.filter(Boolean).join(" ")})
    if (verified)
        store("moqui.security.public.VerifiedAddress", {
            ...{userId, emailAddress: typeof verified === "string" ? verified : emailAddress},
            verifiedDate: ec.user.nowTimestamp
        })
    for (const group of groups) join(userId, group)
    return {userId, partyId, username}
}

let before = null
/** Publishes the demo's shop with an app for each counter there is, and has the installation name it (three@pass-site) until unpublish or the end of the
 *  spec. */
function publish() {
    before ||= ec.entity.find("mantle.public.PublicSite").condition("siteId", SITE).one().statusId
    for (const [app, pathPrefix] of Object.entries(MOUNTS))
        store("mantle.public.PublicSiteApp", {
            ...{siteId: SITE, appMountId: app, appCode: app, pathPrefix, disabled: "N"},
            ...(app === "smithy" ? {} : {targetId: ORGANIZATION})
        })
    store("mantle.public.PublicSite", {siteId: SITE, statusId: "PsiPublished"})
    setConf("three@pass-site", SITE)
}
/** As it was before: the site not published, and none named. */
function unpublish() {
    setConf("three@pass-site", null)
    if (!before) return
    store("mantle.public.PublicSite", {siteId: SITE, statusId: before})
    for (const appMountId of Object.keys(MOUNTS))
        ec.entity.find("mantle.public.PublicSiteApp").condition({siteId: SITE, appMountId}).deleteAll()
    before = null
}

// ----- What a visitor asks Grok -----

const SPACE = "THRHELP"
/** For whom the articles of a part of the help are, by its path. */
const AUDIENCES = {public: "RecPublic", customers: "RecExternal", staff: "RecInternal"}
/** Articles of the site's help, as {path: text}, each below one of the parts of AUDIENCES; one whose name begins with Draft is not published. */
function articles(pages) {
    const run = (name, parameters) => ec.service.sync().throwOnError(true).name(name).parameters(parameters).call(),
        WIKI = "org.moqui.resource.WikiServices."
    if (!ec.entity.find("moqui.resource.wiki.WikiSpace").condition("wikiSpaceId", SPACE).one()) {
        run(WIKI + "create#WikiSpace", {wikiSpaceId: SPACE, description: "Help of the specs"})
        // the demo's site takes its help from one space, by a setting of its own
        for (const {supportAppSettingId} of ec.entity.find("mantle.request.support.SupportAppSetting").condition("organizationPartyId", ORGANIZATION).list())
            store("mantle.request.support.SupportAppWikiSpace", {supportAppSettingId, wikiSpaceId: SPACE})
        for (const [pagePathPrefix, audienceEnumId] of Object.entries(AUDIENCES))
            store("mantle.request.support.ServiceKnowledgeSource", {
                ...{serviceKnowledgeSourceId: `${SPACE}_${pagePathPrefix}`, organizationPartyId: ORGANIZATION, wikiSpaceId: SPACE},
                ...{pagePathPrefix, audienceEnumId, localeLanguage: "en", allowSuggestions: "Y", fromDate: "2026-01-01 00:00:00"}
            })
    }
    for (const [path, pageText] of Object.entries(pages)) {
        if (ec.entity.find("moqui.resource.wiki.WikiPage").condition({wikiSpaceId: SPACE, pagePath: path}).one()) continue
        const names = path.split("/"),
            pageName = names.pop(),
            {wikiPageId, versionName} = run(WIKI + "update#WikiPage", {wikiSpaceId: SPACE, parentPath: names.join("/"), pageName, pageText})
        if (!pageName.startsWith("Draft")) run(WIKI + "set#PublishedVersion", {wikiPageId, publishedVersionName: versionName})
    }
}

/** What run answers as that person, with their own rights as a request of theirs has them; then the user is john.doe again, with authorization off. */
function asVisitor(username, run) {
    if (!ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
        ec.user.internalLoginUser("john.doe")
    }
}

/** What of the village's screens is open to a visitor, and what is closed: whoever adds a page or a transition says here which it is (Visitors.spec). */
const OPEN = {
        "": ["actions"],
        Map: ["town"],
        Town: ["room", "zones", "state", "seen", "look", "askHelp"],
        Directory: [],
        Room: ["askHelp"],
        Settings: ["saveTown", "savePeople", "saveShowName", "saveFigure", "saveLook"],
        Counter: ["place"]
    },
    CLOSED = {
        "": ["act"],
        Map: ["baskets", "street"],
        Town: ["street", "hud", "pin", "reading", "mods", "modState", "walks", "meetings", "knock"],
        // the last of these two, and `actions` above, are among what every screen has without saying so
        Directory: ["act", "undoAct", "unpin", "knock", "actions"],
        Room: ["act", "undoAct"],
        Settings: ["saveNames", "saveStart", "formSaveFind"],
        SettingsSigns: ["", "storeSign", "endSign"],
        SettingsNormals: ["", "storeNormal", "scopeOptions", "deleteNormal"],
        SettingsRooms: ["", "storeRoom", "deleteRoom", "findPages"],
        SettingsMods: ["", "storeMod", "giveUpLot", "storeSettings", "storeLookSetting"],
        Viewers: [""]
    }
const pathsOf = table => Object.entries(table).flatMap(([page, names]) => names.map(name => [page, name].filter(Boolean).join("/")))

;({SITE, GROUP, OPEN, CLOSED, pathsOf, visitor, join, publish, unpublish, articles, asVisitor})
