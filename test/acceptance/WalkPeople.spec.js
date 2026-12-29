// What the walks (client/suite.js) stand on: the demo data, with the people they sign in as. The suite names this spec for its server,
// as it has to name one, and a regression spec it named would be left out of every plain run of the component. The demo's shop is
// published, with the public smithy and its seller's quotes, support and supplier pages beside its Billing, for the counters of the
// rooms: three@pass-site names it (suite.js).
// Two that the demo has not are there for NewHire: someone new with the rights of the ordinary people of five apps, and none in Marketing, and
// one who sees the cases of Customer Service as its agents do and may only look at them. Two more are there for TwoPeople, who meet in the town: one
// of them has Accounting and the other has not. And two for ModsVisit: both have the app of the example mod, and one of them buys in Marble.
// Two visitors from outside are there for Visitor: the demo's customer with invoices at the counters, who has the group for visitors here, and another with a
// name that is recorded.
const SITE = "ZIZI_SHOP",
    fromDate = "2026-01-01 00:00:00",
    VIEWERS = "THREE_CASE_VIEWERS",
    YARD = "THREE_YARD_USERS"
const NEW = {
    "new.hire": {
        name: ["Nora", "Newhall"],
        groups: [
            ["COMMERCE", "OPERATOR"],
            ["SALES", "REP"],
            ["WAREHOUSE", "PICK"],
            ["ACCOUNTING", "AR"],
            ["CUSTOMER_SERVICE", "AGENT"]
        ].flatMap(([app, role]) => [`BOSS_${app}`, `BOSS_${app}_${role}`])
    },
    "new.viewer": {name: ["Victor", "Viewell"], groups: [VIEWERS, "BOSS_CUSTOMER_SERVICE_AGENT"]},
    "new.walker": {name: ["Wanda", "Walker"], groups: ["BOSS_ACCOUNTING", "BOSS_ACCOUNTING_AR"]},
    "new.porter": {name: ["Peter", "Porter"], groups: ["BOSS_WAREHOUSE", "BOSS_WAREHOUSE_PICK"]},
    "new.sawyer": {name: ["Sam", "Sawyer"], groups: [YARD, "MarbleErpBuy"]},
    "new.joiner": {name: ["Jo", "Joiner"], groups: [YARD]}
}
spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        const store = (name, row) => void ec.entity.makeValue(name).setAll(row).createOrUpdate()
        // the demo's own word to sign in with, as each of its people has it
        const {currentPassword, passwordHashType} = ec.entity
            .find("moqui.security.UserAccount")
            .condition("username", "warehouse.pick")
            .one()
        const {artifactGroupId} = ec.entity
            .find("moqui.security.ArtifactAuthz")
            .condition("artifactAuthzId", "BOSS_CUSTOMER_SERVICE_ROOT")
            .one()
        store("moqui.security.UserGroup", {userGroupId: VIEWERS, description: "May look at Customer Service"})
        store("moqui.security.ArtifactAuthz", {artifactAuthzId: VIEWERS, userGroupId: VIEWERS, artifactGroupId, authzTypeEnumId: "AUTHZT_ALLOW", authzActionEnumId: "AUTHZA_VIEW"}) // prettier-ignore
        store("moqui.security.UserGroup", {userGroupId: YARD, description: "The example mod's app"})
        store("moqui.security.ArtifactAuthz", {artifactAuthzId: YARD, userGroupId: YARD, artifactGroupId: "EXAMPLE_YARD", authzTypeEnumId: "AUTHZT_ALLOW", authzActionEnumId: "AUTHZA_ALL"}) // prettier-ignore
        for (const [username, {name, groups}] of Object.entries(NEW)) {
            const partyId = "THREE_" + username.replace(".", "_").toUpperCase(),
                [firstName, lastName] = name
            store("mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"})
            store("mantle.party.Person", {partyId, firstName, lastName})
            store("mantle.party.PartyRelationship", {partyRelationshipId: partyId, relationshipTypeEnumId: "PrtAgent", fromPartyId: partyId, toPartyId: "ORG_ZIZI_RETAIL", toRoleTypeId: "OrgInternal", fromDate}) // prettier-ignore
            // the cases one sees are those of the team one is in
            store("mantle.party.PartyRole", {partyId, roleTypeId: "Agent"})
            store("mantle.party.PartyRelationship", {partyRelationshipId: partyId + "_TEAM", relationshipTypeEnumId: "PrtServiceTeam", fromPartyId: partyId, fromRoleTypeId: "Agent", toPartyId: "BOSS_CS_TEAM_SUPPORT", toRoleTypeId: "OrgTeam", fromDate}) // prettier-ignore
            store("moqui.security.UserAccount", {userId: partyId, username, userFullName: name.join(" "), partyId, currentPassword, passwordHashType, locale: "en_US", currencyUomId: "USD"}) // prettier-ignore
            for (const userGroupId of ["BOSS_USERS", "THREE_WORLD_USERS", ...groups])
                store("moqui.security.UserGroupMember", {userGroupId, userId: partyId, fromDate})
        }
        const {GROUP, visitor, join} = ec.resource.script("component://mr-three/test/VisitorLib.js"),
            guest = visitor("new.guest", {name: ["Greta", "Guest"]}),
            payer = ec.entity.find("moqui.security.UserAccount").condition("username", "joedist.payer").one()
        store("moqui.security.UserAccount", {userId: guest.userId, currentPassword, passwordHashType, locale: "en_US", currencyUomId: "USD"}) // prettier-ignore
        if (!ec.entity.find("moqui.security.UserGroupMember").condition({userId: payer.userId, userGroupId: GROUP}).one()) join(payer.userId, GROUP) // prettier-ignore
        for (const [name, row] of [
            ["PublicSiteApp", {siteId: SITE, appMountId: "smithy", appCode: "smithy", pathPrefix: "/code", disabled: "N"}],
            ["PublicSiteApp", {siteId: SITE, appMountId: "sales", appCode: "sales", pathPrefix: "/quotes", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSiteApp", {siteId: SITE, appMountId: "support", appCode: "support", pathPrefix: "/support", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSiteApp", {siteId: SITE, appMountId: "supplier", appCode: "supplier", pathPrefix: "/supplier", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSite", {siteId: SITE, statusId: "PsiPublished"}]
        ])
            store("mantle.public." + name, row)
    }
})

feature("#name of the demo data can sign in", {
    where: [
        {name: "john.doe"},
        {name: "warehouse.admin"},
        {name: "joe.developer"},
        {name: "new.hire"},
        {name: "new.viewer"},
        {name: "new.walker"},
        {name: "new.porter"},
        {name: "new.sawyer"},
        {name: "new.joiner"},
        {name: "new.guest"},
        {name: "joedist.payer"}
    ],
    expect({name}) {
        login(name)
        ec.user.username == name
    }
})
