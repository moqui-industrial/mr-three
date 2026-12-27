// What the walks (client/suite.js) stand on: the demo data, with the people they sign in as. The suite names this spec for its server,
// as it has to name one, and a regression spec it named would be left out of every plain run of the component. The demo's shop is
// published, with the public smithy and its seller's quotes, support and supplier pages beside its Billing, for the counters of the
// rooms: three@pass-site names it (suite.js).
const SITE = "ZIZI_SHOP"
spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        for (const [name, row] of [
            ["PublicSiteApp", {siteId: SITE, appMountId: "smithy", appCode: "smithy", pathPrefix: "/code", disabled: "N"}],
            ["PublicSiteApp", {siteId: SITE, appMountId: "sales", appCode: "sales", pathPrefix: "/quotes", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSiteApp", {siteId: SITE, appMountId: "support", appCode: "support", pathPrefix: "/support", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSiteApp", {siteId: SITE, appMountId: "supplier", appCode: "supplier", pathPrefix: "/supplier", targetId: "ORG_ZIZI_RETAIL", disabled: "N"}], // prettier-ignore
            ["PublicSite", {siteId: SITE, statusId: "PsiPublished"}]
        ])
            ec.entity
                .makeValue("mantle.public." + name)
                .setAll(row)
                .createOrUpdate()
    }
})

feature("#name of the demo data can sign in", {
    where: [{name: "john.doe"}, {name: "warehouse.admin"}, {name: "joe.developer"}],
    expect({name}) {
        login(name)
        ec.user.username == name
    }
})
