// The product viewer (docs/Viewers.md): which of a product's recorded sides make its size, and what is said of those that are missing or
// cannot be used. That Product 360's Dimensions & units shows it, with a way to add a side for who may, is the acceptance walk's
// (test/acceptance/client/ProductSizeViewer.spec.js).
const NAME = "Tube <5 mm & 'x'"

// rows are [type, value, unit, more]
const viewOf = (...rows) =>
    call("ironstone.three.ViewerServices.get#ProductView", {
        productId: "P",
        label: NAME,
        rows: rows.map(([uomDimensionTypeId, value, uomId, more], at) => ({
            productUomDimensionId: "D" + at,
            uomDimensionTypeId,
            value,
            uomId,
            ...more
        }))
    }).view
const three = (kind, value, uomId = "LEN_cm") => ["Width", "Depth", "Height"].map(side => [kind + side, value, uomId])

// hemp: mr-three:scenario/JudgeProductSize
spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("the size is #what", {
    where: [
        {what: "what it is shipped in, when all three are recorded", rows: [...three("", 1), ...three("Shipping", 2)], shown: ["shipping", "box", 0.02, 0.02, 0.02]}, // prettier-ignore
        {what: "its own, and no side of a carton that lacks one", rows: [...three("", 1), ...three("Shipping", 2).slice(1)], shown: ["product", "box", 0.01, 0.01, 0.01]}, // prettier-ignore
        {what: "its own, when its carton is in a unit that leads to no metres", rows: [...three("", 1), ...three("Shipping", 2, "LEN_hand")], shown: ["product", "box", 0.01, 0.01, 0.01]}, // prettier-ignore
        {what: "a drum of its diameter and height", rows: [["Diameter", 4, "LEN_in"], ["Height", 1, "LEN_ft"], ["Width", 9, "LEN_cm"]], shown: ["product", "cylinder", 0.1016, 0.1016, 0.3048]}, // prettier-ignore
        {what: "of the rows for every market, and of two of a type the first by its id", rows: [["Width", 9, "LEN_cm", {marketSegmentId: "M"}], ["Width", 8, "LEN_cm", {productUomDimensionId: "Z"}], ...three("", 1)], shown: ["product", "box", 0.01, 0.01, 0.01]} // prettier-ignore
    ],
    expect({rows, shown}) {
        const {kind, items} = viewOf(...rows)
        assert.deepEqual([kind, items[0].shape, ...items[0].size], shown)
    }
})

feature("a size says each side in its own unit, and a thing everyone knows that is about as large", {
    when() {
        const besideOf = metres => viewOf(...three("", metres, "LEN_m")).reference
        return {
            rail: viewOf(["Width", 7.5, "LEN_ft"], ["Depth", "4.0", "LEN_in"], ["Height", 35, "LEN_mm"]),
            drum: viewOf(["Diameter", 10, "LEN_cm"], ["Height", 20, "LEN_cm"]).items[0],
            beside: [40, 1.3, 1.2, 0.45, 0.4, 0.15, 0.13, 0.05, 0.04, 0.0001].map(besideOf)
        }
    },
    then({rail, drum, beside}) {
        const [item] = rail.items
        // a name is text, whatever is in it
        assert.equal(item.label, NAME)
        assert.deepEqual([...item.size], [2.286, 0.1016, 0.035])
        assert.deepEqual([...item.sides], ["7.5 ft", "4 in", "35 mm"])
        assert.equal(item.sizeText, "7.5 ft wide × 4 in deep × 35 mm high")
        assert.deepEqual([item.metricText, item.volumeText], ["2.29 × 0.102 × 0.035 m", "8.13 L"])
        assert.deepEqual([drum.sizeText, drum.metricText, drum.volumeText], ["10 cm across × 20 cm high", "", "1.57 L"])
        assert.equal(beside.join(" "), "person person chair chair book book cup cup coin coin")
        assert.equal(rail.references.find(({id}) => id === rail.reference).label, "A person, 1.7 m tall")
    }
})

feature("a product that is no thing asks for no size, and shows one that is recorded", {
    when() {
        const typed = (productTypeEnumId, rows) =>
            call("ironstone.three.ViewerServices.get#ProductView", {productId: "P", productTypeEnumId, rows}).view
        const height = {productUomDimensionId: "D", uomDimensionTypeId: "Height", value: 1, uomId: "LEN_m"}
        return {
            service: typed("PtService", []),
            download: typed("PtDigital", [{...height, uomDimensionTypeId: "Weight"}]),
            sized: typed("PtService", [height]),
            thing: typed("PtAsset", [])
        }
    },
    then({service, download, sized, thing}) {
        assert.deepEqual([!service, !download, !sized, !thing], [true, true, false, false])
    }
})

feature("with #what, no size is drawn and the sides are named", {
    where: [
        {what: "nothing recorded", rows: [], sides: "Width: ?, Depth: ?, Height: ?", note: ""},
        {what: "a height alone", rows: [["Height", 2, "LEN_m"]], sides: "Width: ?, Depth: ?, Height: 2 m", note: "", uomId: "LEN_m"}, // prettier-ignore
        {what: "a diameter alone", rows: [["Diameter", 2, "LEN_m"]], sides: "Diameter: 2 m, Height: ?", note: ""},
        {what: "two sides of the carton and one of its own", rows: [...three("Shipping", 2).slice(1), ["Width", 1, "LEN_cm"]], sides: "Shipping width: ?, Shipping depth: 2 cm, Shipping height: 2 cm", note: ""}, // prettier-ignore
        {what: "a side of zero", rows: [["Width", 0, "LEN_cm"], ...three("", 1).slice(1)], sides: "Width: 0 cm, Depth: 1 cm, Height: 1 cm", note: "Width is not above zero"}, // prettier-ignore
        {what: "a side without a unit", rows: [["Width", 3, null], ...three("", 1).slice(1)], sides: "Width: 3, Depth: 1 cm, Height: 1 cm", note: "No unit recorded"} // prettier-ignore
    ],
    expect({rows, sides, note, uomId}) {
        const view = viewOf(...rows)
        // what a side that is added is likely in
        if (uomId) assert.equal(view.uomId, uomId)
        assert.equal(view.items[0].size, null)
        assert.equal(view.reference, "")
        assert.equal(Array.from(view.sides, side => side.name + ": " + (side.missing ? "?" : side.text)).join(", "), sides)
        assert.equal(view.items[0].note, note)
        // paper has the same, a row each, and why it is not drawn
        const {html} = ec.resource.script("component://mr-three/service/ironstone/three/ProductView.js")
        const rowsOf = Array.from(
            html(view).matchAll(/<th[^>]*>([^<]*)<\/th><td[^>]*>([^<]*)<\/td>/g),
            ([, name, text]) => name + ": " + text
        )
        assert.equal(rowsOf.join(", "), sides.replaceAll("?", "Not recorded") + (note && ", Not drawn: " + note))
    }
})
