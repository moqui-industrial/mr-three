/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The product viewer's view (docs/Viewers.md): productView makes it of the dimension rows a screen has read, and html and tui write
// its facts for a page without the picture. Which rows count is decided here and said in the view; nothing is written.
const {L, say, blank, held, numberText, unitReader, measure, volumeOf, volumeText} = ec.resource.script(
    "component://mr-three/service/ironstone/three/Sizes.js"
)

// hemp: mr-three:process/MakeProductView
// The sizes a product may have, in the order they are drawn in: all sides of one, never a mix. A side is [uomDimensionTypeId, the key
// of its measure, its name, what is said of its text, what adds it].
const SETS = [
    {
        kind: "shipping",
        shape: "box",
        title: "Shipping size, to scale",
        sides: [
            ["ShippingWidth", "width", "Shipping width", "${side} wide", "Add shipping width"],
            ["ShippingDepth", "depth", "Shipping depth", "${side} deep", "Add shipping depth"],
            ["ShippingHeight", "height", "Shipping height", "${side} high", "Add shipping height"]
        ]
    },
    {
        kind: "product",
        shape: "box",
        title: "Product size, to scale",
        sides: [
            ["Width", "width", "Width", "${side} wide", "Add width"],
            ["Depth", "depth", "Depth", "${side} deep", "Add depth"],
            ["Height", "height", "Height", "${side} high", "Add height"]
        ]
    },
    {
        kind: "product",
        shape: "cylinder",
        title: "Product size, to scale",
        sides: [
            ["Diameter", "diameter", "Diameter", "${side} across", "Add diameter"],
            ["Height", "height", "Height", "${side} high", "Add height"]
        ]
    }
]
// product types that are no thing with a size: nothing is said of one until a side is recorded
const NO_THING = ["PtService", "PtDigital", "PtAssetUse", "PtFacilityUse"]
// The things to stand beside it, the largest first: [id, metres, its size as text]. js/pure/known-things.mjs builds them this large.
const KNOWN = [
    ["person", 1.7, "A person, ${size} m tall", 1.7],
    ["chair", 0.9, "A chair, ${size} cm tall", 90],
    ["book", 0.22, "A book, ${size} cm tall", 22],
    ["cup", 0.095, "A coffee cup, ${size} cm tall", 9.5],
    ["coin", 0.024, "A coin, ${size} mm across", 24]
]

/** The thing whose size is nearest a length by proportion: twice as large is as far away as half as large. */
const nearest = length =>
    KNOWN.reduce((best, one) => (Math.abs(Math.log(one[1] / length)) < Math.abs(Math.log(best[1] / length)) ? one : best))[0]

// The row of each type: of no market segment, with a value, and the first by its id, as shipping weights and putaway take it.
function rowsByType(rows) {
    const byType = new Map()
    const own = Array.from(rows || []).filter(row => row && blank(row.marketSegmentId) && !blank(row.value))
    const idOf = row => String(row.productUomDimensionId ?? "")
    own.sort((a, b) => (idOf(a) < idOf(b) ? -1 : idOf(a) > idOf(b) ? 1 : 0))
    for (const row of own) if (!byType.has(row.uomDimensionTypeId)) byType.set(row.uomDimensionTypeId, row)
    return byType
}

function productView({productId, label, productTypeEnumId, rows}) {
    const byType = rowsByType(rows)
    if (NO_THING.includes(productTypeEnumId) && !SETS.some(({sides}) => sides.some(([type]) => byType.has(type)))) return null
    const unitOf = unitReader()
    const sets = SETS.map(set => {
        const sides = set.sides.map(([type, key, name, phrase, add]) => {
            const row = byType.get(type)
            return {type, key, name: L(name), phrase, add: L(add), value: row?.value, uomId: row?.uomId, missing: !row}
        })
        const had = sides.filter(side => !side.missing)
        return {...set, sides, had, whole: had.length === sides.length, known: measure(had, unitOf)}
    })
    // what can be drawn, else what is whole and cannot be, else what lacks the least, and with nothing recorded the product's own three
    const [shipping, product, round] = sets
    const partly = round.had.length > product.had.length ? round : product
    const set =
        sets.find(one => one.whole && one.known.metres) ||
        sets.find(one => one.whole) ||
        (shipping.had.length > partly.had.length ? shipping : partly)
    const {metres, texts, metricText, problems} = set.known
    const drawn = set.whole && !!metres
    const size = drawn ? metres.map(length => length.toNumber()) : null
    const sides = set.sides.map(({type, name, missing, phrase, add}) => {
        const text = missing ? "" : texts[set.had.findIndex(one => one.type === type)]
        return {type, name, text, missing, add, said: missing ? "" : say(phrase, {side: text})}
    })
    return {
        preset: "product",
        title: L(drawn ? set.title : "Size to scale"),
        kind: set.kind,
        items: [
            {
                id: String(productId ?? "product"),
                label: String(label || productId || ""),
                shape: set.shape,
                // across, back and up
                size: size && (set.shape === "cylinder" ? [size[0], size[0], size[1]] : size),
                sides: sides.map(side => side.text),
                sizeText: sides
                    .map(side => side.said)
                    .filter(Boolean)
                    .join(" × "),
                metricText: drawn ? metricText : "",
                volumeText: drawn ? held(() => volumeText(volumeOf(metres))) || "" : "",
                note: set.whole ? problems.join(L(". ##Town")) : ""
            }
        ],
        // the sides one by one, for a page that says which is missing
        sides: sides.map(({type, name, text, missing, add}) => ({type, name, text, missing, add})),
        // the unit a missing side is likely in
        uomId: set.had[0]?.uomId || "",
        references: KNOWN.map(([id, height, text, size]) => ({id, height, label: say(text, {size: numberText(size, 1)})})),
        reference: size ? nearest(Math.max(...size)) : ""
    }
}

// ===== the view without the picture =====
/** The facts of a view, [name, text]: its size, or the sides one by one where it has none, and why. */
function factsOf(view) {
    const [item] = view.items
    if (!item.size)
        return [
            ...view.sides.map(({name, text, missing}) => [name, missing ? L("Not recorded") : text]),
            ...(item.note ? [[L("Not drawn"), item.note]] : [])
        ]
    const beside = view.references.find(({id}) => id === view.reference)
    return [
        [L("Size"), item.sizeText],
        [L("Metric size"), item.metricText],
        [L("Volume##Town"), item.volumeText],
        [L("To compare"), beside ? beside.label : ""]
    ].filter(([, text]) => text)
}

// the styles are in the cells, since a print has no style sheet of the shell's; form-list is the print's own look of a table
function html(view) {
    const cell = "text-align:left;padding:2px 11px 2px 5px"
    const style = ` style="${cell}"`
    const row = ([name, text]) =>
        `<tr><th scope="row"${style}>${WebUtilities.encodeHtml(name)}</th><td${style}>${WebUtilities.encodeHtml(text)}</td></tr>`
    return (
        `<table class="table form-list" style="width:auto;table-layout:auto;margin:6px 0">` +
        `<caption style="${cell};font-weight:bold">${WebUtilities.encodeHtml(view.items[0].size ? view.title : L("Size"))}</caption>` +
        `<tbody>${factsOf(view).map(row).join("")}</tbody></table>`
    )
}

function tui(view) {
    return {
        t: "container",
        id: "ProductViewerText",
        c: [
            {t: "text", id: "ProductViewerTitle", style: "h6", text: view.title},
            ...factsOf(view).map(([name, text], at) => ({t: "text", id: "ProductViewerFact" + at, text: name + ": " + text}))
        ]
    }
}

// Which side is which, as a small line drawing for the browser: a box, or a drum for a round thing. The line of a side that is not
// recorded is broken. It is decoration: what it shows stands beside it as text.
function outline(view) {
    const round = view.items[0].shape === "cylinder"
    const [across, back, up] = round ? [view.sides[0], null, view.sides[1]] : view.sides
    const shape = round
        ? '<ellipse cx="82" cy="24" rx="34" ry="10"/><path d="M48 24V72A34 10 0 0 0 116 72V24"/>'
        : '<path d="M44 36H96V82H44ZM44 36L70 16H122L96 36M122 16V62L96 82"/>'
    const line = (side, path) =>
        `<path d="${path}" stroke-width="2" ${side.missing ? 'stroke-dasharray="2 4" opacity="0.6"' : 'stroke="var(--q-primary)"'}/>`
    return (
        '<svg width="108" height="92" viewBox="28 8 108 92" aria-hidden="true" fill="none" stroke="currentColor"' +
        ` stroke-linecap="round" stroke-linejoin="round"><g opacity="0.45">${shape}</g>` +
        line(across, round ? "M48 92H116" : "M44 92H96") +
        line(up, round ? "M36 24V72" : "M34 36V82") +
        (back ? line(back, "M104 88L130 68") : "") +
        "</svg>"
    )
}

;({productView, html, tui, outline})
