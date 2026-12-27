// The box viewer (docs/Viewers.md): what its service makes of recorded sizes, what Warehouse's Box types shows of the rows it
// has read, the same in the browser and the terminal, and who may open the example screen.
const {asUser, page} = ec.resource.script("component://mr-boss/test/Warehouse/WarehouseSpecLib.js")
const BOX = "mantle.shipment.ShipmentBoxType"
const PACE = "THREE_T_PACE"
const GERMAN = {original: "No conversion from ${unitName} to metres", locale: "de_DE"}
const HOLDER = {userGroupId: "THREE_WORLD_USERS", userId: "BOSS_PRD_READER"}
const HOSTILE = `Crate "A" <b>&'x'</b> {{ constructor }}`

const viewOf = (boxes, more = {}) => call("ironstone.three.ViewerServices.get#BoxView", {boxes, ...more}).view
const box = (length, width, height, uomId) => ({id: "B", label: "B", length, width, height, uomId})
const itemOf = (...sizes) => viewOf([box(...sizes)]).items[0]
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

// hemp: mr-three:scenario/JudgeSizes
spec({
    setupSpec() {
        login("john.doe")
        stored(() => {
            boxType("THREE_T_NAME", {description: HOSTILE, boxLength: "12", boxWidth: "9", boxHeight: "6"})
            boxType("THREE_T_FLAT", {description: "Test flat mailer", boxLength: "14", boxWidth: "10"})
            // a unit known only by the row from metres
            const pace = {uomId: PACE, description: "Test pace", uomTypeEnumId: "UT_LENGTH_MEASURE"}
            ec.entity.makeValue("moqui.basic.Uom").setAll(pace).create()
            const row = {uomConversionId: PACE, uomId: "LEN_m", toUomId: PACE, conversionFactor: "1.25"}
            ec.entity.makeValue("moqui.basic.UomConversion").setAll(row).create()
            const german = {...GERMAN, localized: "Keine Umrechnung von ${unitName} in Meter"}
            ec.entity.makeValue("moqui.basic.LocalizedMessage").setAll(german).create()
        })
    },
    cleanupSpec() {
        login("john.doe")
        stored(() => {
            ec.entity.find(BOX).condition("shipmentBoxTypeId", "in", ["THREE_T_NAME", "THREE_T_FLAT"]).deleteAll()
            ec.entity.find("moqui.security.UserGroupMember").condition(HOLDER).deleteAll()
            ec.entity.find("moqui.basic.LocalizedMessage").condition(GERMAN).deleteAll()
            ec.entity.find("moqui.basic.UomConversion").condition("uomConversionId", PACE).deleteAll()
            ec.entity.find("moqui.basic.Uom").condition("uomId", PACE).deleteAll()
        })
    }
})

feature("a length in #uomId is exact in metres", {
    where: [
        {uomId: "LEN_in", length: 12, metres: 0.3048},
        {uomId: "LEN_ft", length: 1, metres: 0.3048},
        {uomId: "LEN_yd", length: 1, metres: 0.9144},
        {uomId: "LEN_mi", length: 1, metres: 1609.344},
        {uomId: "LEN_mm", length: 304.8, metres: 0.3048},
        {uomId: "LEN_cm", length: "30.48", metres: 0.3048},
        {uomId: "LEN_m", length: toDecimal("0.3048"), metres: 0.3048},
        {uomId: PACE, length: 1, metres: 0.8}
    ],
    expect({uomId, length, metres}) {
        assert.deepEqual(itemOf(length, length, length, uomId).size, [metres, metres, metres])
    }
})

feature("a box says its size as recorded, in metric units and its volume, and the limit counts what it leaves out", {
    when() {
        const carton = {...box("12.000", 9, 6, "LEN_in"), id: "BOX_M", label: "Medium carton"}
        return {
            view: viewOf([carton, carton, carton], {title: "Box types to scale", limit: 1}),
            metric: itemOf(33, 19, 12.5, "LEN_cm"),
            container: itemOf(20, 8, 8.5, "LEN_ft"),
            chip: itemOf(0.5, 0.5, 0.25, "LEN_in"),
            empty: viewOf([])
        }
    },
    then({view, metric, container, chip, empty}) {
        assert.deepEqual(JSON.parse(JSON.stringify(view)), {
            preset: "box",
            title: "Box types to scale",
            items: [
                {
                    id: "BOX_M",
                    label: "Medium carton",
                    size: [0.3048, 0.2286, 0.1524],
                    sizeText: "12 × 9 × 6 in",
                    metricText: "30.5 × 22.9 × 15.2 cm",
                    volumeText: "10.6 L",
                    note: ""
                }
            ],
            reference: {height: 1.7, label: "A person, 1.7 m tall"},
            more: 2
        })
        assert.deepEqual([metric.sizeText, metric.metricText, metric.volumeText], ["33 × 19 × 12.5 cm", "", "7.84 L"])
        assert.deepEqual([container.metricText, container.volumeText], ["6.1 × 2.44 × 2.59 m", "38.5 m³"])
        assert.deepEqual([chip.metricText, chip.volumeText], ["12.7 × 12.7 × 6.35 mm", "0.00102 L"])
        assert.deepEqual([empty.items.length, empty.more], [0, 0])
    }
})

feature("the sizes and the notes are in the user's language", {
    when() {
        const before = ec.user.locale
        ec.user.setLocale(GERMAN.locale)
        try {
            return {view: viewOf([box("1234.5", 9.25, 6, "LEN_in"), box(4, 3, 2, "LEN_hand")])}
        } finally {
            ec.user.setLocale(before)
        }
    },
    then({view}) {
        const [crate, hands] = view.items
        assert.deepEqual(
            [crate.sizeText, crate.metricText, crate.volumeText],
            ["1.234,5 × 9,25 × 6 in", "31,36 × 0,235 × 0,152 m", "1,12 m³"]
        )
        assert.deepEqual(crate.size, [31.3563, 0.23495, 0.1524])
        assert.match(view.reference.label, /1,7 m/)
        assert.equal(hands.note, "Keine Umrechnung von Hand (horse's height) in Meter")
    }
})

feature("a box that cannot be drawn says every reason, and the others go on", {
    when() {
        const big = "9999999999999999999999999999"
        const {items} = viewOf([
            box(12, 9, null, "LEN_in"),
            box(null, 0, toDecimal("-1"), "LEN_in"),
            box(4, 3, 2, "LEN_hand"),
            box(12, 9, 6, null),
            box(null, null, null, null),
            box(toDecimal(big), 1, 1, "LEN_m"),
            box(toDecimal(big), 1, 1, "LEN_km"),
            box("wide", 1, 1, "LEN_m"),
            box(1, 1, 1, "LEN_m")
        ])
        return {items}
    },
    then({items}) {
        assert.deepEqual(
            items.map(item => item.note),
            [
                "No height recorded",
                "No length recorded. Width is not above zero. Height is not above zero",
                "No conversion from Hand (horse's height) to metres",
                "No unit recorded",
                "No length recorded. No width recorded. No height recorded. No unit recorded",
                "",
                "Length is not a usable number",
                "Length is not a usable number",
                ""
            ]
        )
        assert.deepEqual(
            items.map(item => item.size != null),
            [false, false, false, false, false, true, false, false, true]
        )
        assert.deepEqual(
            items.slice(0, 5).map(item => item.sizeText),
            ["12 × 9 × ? in", "? × 0 × -1 in", "4 × 3 × 2 hand", "12 × 9 × 6", ""]
        )
        assert.equal(items[5].size[0], 1e28)
        assert.ok(items.filter(item => item.note).every(item => !item.metricText && !item.volumeText))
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
