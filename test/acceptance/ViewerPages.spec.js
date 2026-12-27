// The pages that show a viewer (docs/Viewers.md), as the server writes them: Warehouse's Box types, the same in the browser and the terminal, and
// its Pack, each with the view in an attribute in which a record's text is text; and the example screen. What the services make of the
// records is BoxView.spec's and PackView.spec's, and how the pages are used the client specs' (BoxTypeViewer, PackingPlan).
// Run: ./moq accept mr-three --spec ViewerPages
const {asUser, page} = ec.resource.script("component://mr-boss/test/Warehouse/WarehouseSpecLib.js")
const BOX = "mantle.shipment.ShipmentBoxType"
const HOLDER = {userGroupId: "THREE_WORLD_USERS", userId: "BOSS_PRD_READER"}
const HOSTILE = `Crate "A" <b>&'x'</b> {{ constructor }}`

// the text of an attribute, as a browser reads it
const decoded = text =>
    text
        .replaceAll("&quot;", '"')
        .replaceAll("&#39;", "'")
        .replaceAll("&#123;", "{")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&")
const textsOf = node =>
    (Array.isArray(node) ? node : Object.values(node || {})).flatMap(child =>
        child && typeof child === "object" ? textsOf(child) : typeof child === "string" ? [child] : []
    )

function stored(run) {
    const artifacts = ec.artifactExecution,
        disabled = artifacts.disableAuthz()
    try {
        return run()
    } finally {
        if (!disabled) artifacts.enableAuthz()
    }
}
const boxType = (shipmentBoxTypeId, fields) =>
    ec.entity
        .makeValue(BOX)
        .setAll({shipmentBoxTypeId, dimensionUomId: "LEN_in", ...fields})
        .create()

spec({
    setupSpec() {
        login("john.doe")
        stored(() => {
            boxType("THREE_T_NAME", {description: HOSTILE, boxLength: "12", boxWidth: "9", boxHeight: "6"})
            boxType("THREE_T_FLAT", {description: "Test flat mailer", boxLength: "14", boxWidth: "10"})
        })
    },
    cleanupSpec() {
        login("john.doe")
        stored(() => {
            ec.entity.find(BOX).condition("shipmentBoxTypeId", "in", ["THREE_T_NAME", "THREE_T_FLAT"]).deleteAll()
            ec.entity.find("moqui.security.UserGroupMember").condition(HOLDER).deleteAll()
        })
    }
})

feature("Warehouse's Box types shows one view of its rows in the browser and in the terminal, a record's text as text", {
    when() {
        return {
            qvt: asUser("warehouse.read", () => page("Locations/BoxTypes")),
            tui: asUser("warehouse.read", () => page("Locations/BoxTypes", {}, "tui"))
        }
    },
    then({qvt, tui}) {
        qvt.errors == []
        tui.errors == []
        const [, attribute] = qvt.output.match(/<m-three-view\s+view="([^"]*)" height="340px"><\/m-three-view>/)
        assert.doesNotMatch(attribute, /[<{]/, "a record's text could be markup or an expression")
        const view = JSON.parse(decoded(attribute))
        assert.equal(view.title, "Box types to scale")
        const named = view.items.find(item => item.id === "THREE_T_NAME")
        const flat = view.items.find(item => item.id === "THREE_T_FLAT")
        assert.equal(named.label, HOSTILE)
        assert.deepEqual(named.size, [0.3048, 0.2286, 0.1524])
        assert.deepEqual([flat.size, flat.note, flat.sizeText], [null, "No height recorded", "14 × 10 × ? in"])
        assert.ok(view.items.some(item => item.id === "BOSS_WH_BOX_M" && item.size))
        const shown = textsOf(JSON.parse(tui.output))
        for (const item of view.items) {
            const facts = [item.label, item.sizeText, item.metricText, item.volumeText, item.note].filter(Boolean)
            assert.ok(shown.includes(facts.join(" · ")), "the terminal lacks " + facts.join(" · "))
        }
    }
})

feature("the example screen opens to a holder of the village's grant, with its viewers, and not to another user", {
    when() {
        stored(() =>
            ec.entity
                .makeValue("moqui.security.UserGroupMember")
                .setAll({...HOLDER, fromDate: ec.user.nowTimestamp})
                .create()
        )
        const open = () => {
            const result = ec.screen
                .makeTest()
                .rootScreen("component://mr-three/screen/village.xml")
                .renderMode("html")
                .render("Viewers", {}, null)
            const errors = Array.from(result.errorMessages || [])
            ec.message.clearErrors()
            return {output: String(result.output || ""), errors}
        }
        return {holder: asUser("catalog.reader", open), other: asUser("warehouse.read", open)}
    },
    then({holder, other}) {
        holder.errors == []
        const cells = Array.from(holder.output.matchAll(/<td[^>]*>([^<]*)<\/td>/g), cell => decoded(cell[1])).join(" | ")
        assert.ok(cells.includes("Medium carton | 12 × 9 × 6 in | 30.5 × 22.9 × 15.2 cm | 10.6 L"), cells)
        assert.ok(cells.includes("Flat mailer | 14 × 10 × ? in | No height recorded"), cells)
        assert.ok(cells.includes("4 × 3 × 2 hand | No conversion from Hand (horse's height) to metres"), cells)
        assert.ok(cells.includes("22 in wide × 18 in deep × 16 in high | 55.9 × 45.7 × 40.6 cm"), cells)
        // where there is no picture of the racks to ask, a location with stock on hold is listed
        const [table] = holder.output.match(/RackMarkedList_table[\s\S]*?<\/table>/)
        const marked = Array.from(table.matchAll(/<span[^>]*>([^<]*)<\/span>/g), cell => decoded(cell[1])).join(" | ")
        marked == "A2-1-1 | Aisle 2 · Section 1, level 1 | Pick | 1 product, 60 on hand | 60% in use, 60 of 100 ea | Open picks: 3 | A2-1-2 | Aisle 2 · Section 1, level 2 | Pick | 1 product, 20 on hand, all of it on hold | 20% in use, 20 of 100 ea | No open work | A2-2-1 | Aisle 2 · Section 2, level 1 | Pick | 1 product, 45 on hand | 45% in use, 45 of 100 ea | Open counts: 1" // prettier-ignore
        for (const text of ["Full: Aisle 1 (95%).", "Arrangement found: Large box holds everything left to pack."])
            assert.ok(holder.output.includes(text), "it lacks: " + text)
        assert.match(other.errors.join("\n"), /not authorized/)
        assert.doesNotMatch(other.output, /Medium carton/)
    }
})

feature("Warehouse's Pack has the plan in words, with the picture's view as plain text", {
    when() {
        const asked = {shipmentId: "BOSS_WH_SHIP_BOXES", packIn: "box.BOSS_WH_BOX_M"}
        return asUser("warehouse.pack", () => page("Shipping/Pack", asked, "qvt"))
    },
    then({errors, output}) {
        assert.deepEqual(errors, [])
        for (const text of ["Arrangement found: Medium carton holds everything left to pack.", "On the bottom, back left"])
            assert.ok(output.includes(text), "it lacks: " + text)
        const [, attribute] = output.match(/<m-three-view\s+view="([^"]*)" height="360px"><\/m-three-view>/)
        assert.doesNotMatch(attribute, /[<{]/, "a record's text could be markup or an expression")
        const view = JSON.parse(attribute.replaceAll("&quot;", '"').replaceAll("&#123;", "{").replaceAll("&amp;", "&"))
        assert.deepEqual([view.preset, view.items.length, view.box.size], ["packing", 8, [0.4064, 0.3048, 0.254]])
    }
})
