// The access gate (plan/impl-initial.md §5.3): what the village may read of an app is what that app gives the same user, and
// the world's own grant opens nothing else. The service refuses nobody by itself here: the framework's gate does. What waits at the
// doors is Baskets.spec's.
const VILLAGE = "component://mr-three/screen/village.xml",
    WAREHOUSE = "component://mr-boss/screen/Warehouse.xml"
const READ = "ironstone.three.StreetServices.get#StreetState"

// run as a user inside a screen, as a request to it would
function inside(user, location, run) {
    const artifacts = ec.artifactExecution
    const disabled = artifacts.authzDisabled()
    if (!ec.user.internalLoginUser(user)) throw new Error("Unable to sign in as " + user)
    try {
        artifacts.enableAuthz()
        artifacts.push(location, "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            const out = run()
            const errors = ec.message.hasError() ? ec.message.errorsString : ""
            ec.message.clearErrors()
            return {out, errors}
        } finally {
            artifacts.pop()
        }
    } catch (err) {
        ec.message.clearErrors()
        return {out: null, errors: String(err.message || err)}
    } finally {
        if (disabled) artifacts.disableAuthz()
        ec.user.internalLoginUser("john.doe")
    }
}
// as the Warehouse root does before any of its screens
const inWarehouse = (user, run) =>
    inside(user, WAREHOUSE, () => {
        ec.service.sync().name("mantle.party.PartyServices.setup#UserOrganizationInfo").call()
        return run()
    })
const street = () => ec.service.sync().name(READ).call()
const baskets = () => ec.service.sync().name("ironstone.three.SpaceServices.get#Baskets").call()?.baskets || []
// put a demo user in the group that may enter the village
function enter(userId) {
    const artifacts = ec.artifactExecution,
        disabled = artifacts.disableAuthz()
    try {
        ec.entity
            .makeValue("moqui.security.UserGroupMember")
            .setAll({userGroupId: "THREE_WORLD_USERS", userId, fromDate: ec.user.nowTimestamp})
            .create()
    } finally {
        if (!disabled) artifacts.enableAuthz()
    }
}

spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("a Warehouse user without the world grant gets no reading and no basket", {
    when() {
        return {answers: [street, baskets].map(read => inside("warehouse.receive", VILLAGE, read))}
    },
    then({answers}) {
        for (const {out, errors} of answers) {
            assert.equal(out, null)
            assert.match(errors, /not authorized/)
        }
    }
})

feature("a user with only the world grant gets nothing of an app in the street, and cannot call its service", {
    when() {
        enter("BOSS_PRD_READER")
        const village = inside("catalog.reader", VILLAGE, street)
        const service = inside("catalog.reader", VILLAGE, () =>
            ec.service.sync().name("ironstone.three.StreetSources.get#WarehouseReceipts").call()
        )
        return {village, service}
    },
    then({village, service}) {
        const {handoffs, jobs, terrace, signs} = village.out
        assert.equal(village.errors, "")
        assert.deepEqual([handoffs.length, jobs, signs.length, terrace.month, terrace.checks], [0, null, 0, null, null])
        assert.match(service.errors, /not authorized/, "the world grant opened an app's source")
    }
})

feature(
    "the cart at the landing has the receipts of the facility its user chose, and each number is the rows of the list it opens",
    {
        when() {
            enter("BOSS_WH_RECEIVE")
            // a facility of theirs, chosen as in the app: the find is filtered to their scope there
            const chosen = inWarehouse("warehouse.receive", () =>
                ec.service
                    .sync()
                    .name("ironstone.warehouse.AccessServices.select#Facility")
                    .parameters({facilityId: "ZIRET_WH"})
                    .call()
            )
            const village = inside("warehouse.receive", VILLAGE, street)
            const cart = village.out?.handoffs.find(({cart}) => cart === "cart-landing")
            const lists = [{}, {overdue: "Y"}].map(late =>
                inWarehouse("warehouse.receive", () =>
                    ec.service
                        .sync()
                        .name("ironstone.warehouse.ReceiptServices.get#Receipts")
                        .parameters({...cart?.parameters, ...late, pageSize: 200})
                        .call()
                )
            )
            return {chosen, village, cart, rows: lists.map(({out}) => out?.receiptRows?.length)}
        },
        then({chosen, village, cart, rows}) {
            assert.equal(chosen.errors, "")
            assert.equal(village.errors, "")
            assert.equal(cart.parameters.facilityId, "ZIRET_WH")
            assert.deepEqual([cart.value, cart.late || 0], rows)
            assert.ok(cart.value > 0, "a receipt is expected at the demo facility")
            assert.equal(cart.state, "ok")
        }
    }
)
