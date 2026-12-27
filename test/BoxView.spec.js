// The box viewer (docs/Viewers.md): what its service makes of recorded sizes. The pages that show it are acceptance/ViewerPages.spec's, that a
// record's text stays text in one RackView.spec's, and who may not open the example screen Village.spec's.
const PACE = "THREE_T_PACE"
const GERMAN = {original: "No conversion from ${unitName} to metres", locale: "de_DE"}

const viewOf = (boxes, more = {}) => call("ironstone.three.ViewerServices.get#BoxView", {boxes, ...more}).view
const box = (length, width, height, uomId) => ({id: "B", label: "B", length, width, height, uomId})
const itemOf = (...sizes) => viewOf([box(...sizes)]).items[0]
function stored(run) {
    const artifacts = ec.artifactExecution,
        disabled = artifacts.disableAuthz()
    try {
        return run()
    } finally {
        if (!disabled) artifacts.enableAuthz()
    }
}
// hemp: mr-three:scenario/JudgeSizes
spec({
    setupSpec() {
        login("john.doe")
        stored(() => {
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
