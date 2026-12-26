// The access gate (plan/impl-initial.md §5.3): what the village may read of an app is what that app gives the same user, and
// the world's own grant opens nothing else. The service refuses nobody by itself here: the framework's gate does.
const VILLAGE = "component://mr-three/screen/village.xml",
    WAREHOUSE = "component://mr-boss/screen/Warehouse.xml"
const READ = "ironstone.three.SpaceServices.get#Readings"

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
const readings = () => ec.service.sync().name(READ).call()?.sources || []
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

feature("a Warehouse user without the world grant gets no reading", {
    when() {
        return inside("warehouse.receive", VILLAGE, readings)
    },
    then({out, errors}) {
        assert.equal(out, null)
        assert.match(errors, /not authorized/)
    }
})

feature("a user with only the world grant gets no Warehouse reading, and cannot call its service", {
    when() {
        enter("BOSS_PRD_READER")
        const village = inside("catalog.reader", VILLAGE, readings)
        const service = inside("catalog.reader", VILLAGE, () =>
            ec.service.sync().name("ironstone.three.WarehouseSources.get#Queues").call()
        )
        return {village, service}
    },
    then({village, service}) {
        assert.deepEqual(village, {out: [], errors: ""})
        assert.match(service.errors, /not authorized/, "the world grant opened an app's source")
    }
})

feature("a Warehouse user in the village reads the counts Warehouse › Home shows them", {
    when() {
        enter("BOSS_WH_RECEIVE")
        // a facility of theirs, chosen as in the app: the find is filtered to their scope there
        const chosen = inWarehouse("warehouse.receive", () => {
            const facility = ec.entity
                .find("mantle.facility.Facility")
                .condition("facilityTypeEnumId", "FcTpWarehouse")
                .orderBy("facilityId")
                .list()[0]
            ec.service
                .sync()
                .name("ironstone.warehouse.AccessServices.select#Facility")
                .parameters({facilityId: facility.facilityId})
                .call()
        })
        const village = inside("warehouse.receive", VILLAGE, readings)
        const app = inWarehouse("warehouse.receive", () =>
            ec.service.sync().name("ironstone.warehouse.HomeServices.get#Home").parameters({appRoot: "Warehouse"}).call()
        )
        return {chosen, village, app}
    },
    then({chosen, village, app}) {
        assert.equal(chosen.errors, "")
        assert.equal(village.errors, "")
        assert.equal(app.errors, "")
        assert.deepEqual(
            village.out.map(source => [source.sourceId, source.state]),
            [["warehouse.queues", "ok"]]
        )
        const row = Array.from(app.out.queueRows).find(queue => queue.operation === "receiving")
        const [waiting, late] = village.out[0].readings
        assert.ok(app.out.facilityId, "the demo user has a facility")
        assert.equal(waiting.scope.facilityId, app.out.facilityId)
        assert.deepEqual([waiting.value, late.value], [row.waitingCount, row.lateCount])
        assert.ok(["ok", "empty"].includes(waiting.state))
    }
})
