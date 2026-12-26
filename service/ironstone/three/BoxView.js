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
// The box viewer's view (docs/Viewers.md): boxView makes it of rows with a length, a width, a height and a unit, and html and
// tui write its facts for a page without the picture. Sizes are worked out as decimals and are numbers only in the view.

// hemp: mr-three:process/MakeBoxView
const METRE = "LEN_m"
// The units a length may pass through on its way to metres, tried in this order. The foot is before the kilometre, since a mile's
// row to feet is exact and its row to kilometres is rounded.
const THROUGH = ["LEN_cm", "LEN_mm", "LEN_ft", "LEN_in", "LEN_km"]
const METRIC = new Set(["LEN_A", "LEN_u", "LEN_mm", "LEN_cm", "LEN_dm", "LEN_m", "LEN_dam", "LEN_km"])
const SIDES = [
    {key: "length", none: "No length recorded", low: "Length is not above zero", bad: "Length is not a usable number"},
    {key: "width", none: "No width recorded", low: "Width is not above zero", bad: "Width is not a usable number"},
    {key: "height", none: "No height recorded", low: "Height is not above zero", bad: "Height is not a usable number"}
]
const PERSON_HEIGHT = 1.7

const L = text => ec.l10n.localize(text)
// the text in the user's language, then its ${} from values
const say = (text, values) => ec.resource.expand(text, "", values)
const blank = value => value == null || value === ""

// ===== numbers =====
// what fn answers, or null where a decimal cannot hold the result (28 digits)
function held(fn) {
    try {
        return fn()
    } catch (err) {
        return null
    }
}
const numberText = (value, places) => ec.l10n.format(value, "#,##0." + "#".repeat(Math.min(Math.max(places, 1), 28)))
// three digits that count, and at least `least` places after the point
function shortText(value, least) {
    const places = Math.min(28, Math.max(least, 3 - Math.ceil(Math.log10(value.toNumber()))))
    return numberText(value.setScale(places, "HALF_UP"), places)
}

// ===== units =====
// The units of one call, each looked up once: its text, and the conversion rows that lead to metres, null when none do.
function unitReader() {
    const units = new Map()
    const fromThrough = new Map()
    const rowOf = (uomId, toUomId) => {
        const found = ec.service
            .sync()
            .name("org.moqui.impl.BasicServices.get#UomConversionFactor")
            .parameters({uomId, toUomId})
            .call()
        if (found?.factor == null || found.factor.isZero()) return null
        return {factor: found.factor, offset: found.offset ?? 0, reverse: !!found.reverse}
    }
    const forward = row => (row && !row.reverse ? row : null)
    // A row from the unit is as exact as it is written; one read backwards may be rounded (a metre is 39.37 inches there), so it
    // serves only where nothing else leads to metres.
    const rowsToMetre = uomId => {
        if (uomId === METRE) return []
        const direct = rowOf(uomId, METRE)
        if (forward(direct)) return [direct]
        for (const through of THROUGH) {
            const first = through === uomId ? null : forward(rowOf(uomId, through))
            if (!first) continue
            if (!fromThrough.has(through)) fromThrough.set(through, forward(rowOf(through, METRE)))
            if (fromThrough.get(through)) return [first, fromThrough.get(through)]
        }
        return direct ? [direct] : null
    }
    return uomId => {
        if (blank(uomId)) return null
        if (!units.has(uomId)) {
            // reference data, read whatever the user may read of the entity
            const uom = ec.entity.find("moqui.basic.Uom").condition("uomId", uomId).useCache(true).disableAuthz().one()
            units.set(uomId, {
                text: uom?.abbreviation || uom?.description || uomId,
                name: uom?.description || uomId,
                metric: METRIC.has(uomId),
                rows: rowsToMetre(uomId)
            })
        }
        return units.get(uomId)
    }
}
const inMetres = (value, rows) =>
    rows.reduce(
        (length, row) =>
            row.reverse
                ? length.subtract(row.offset).divide(row.factor, 16, "HALF_UP")
                : length.multiply(row.factor).add(row.offset),
        value
    )

// ===== a box =====
// a side as recorded: its decimal, null when there is none or it is no number, and what is wrong with it
function sideOf(box, side) {
    const recorded = box[side.key]
    if (blank(recorded)) return {text: "?", value: null, problem: side.none, none: true}
    const value = held(() => toDecimal(recorded))
    if (!value) return {text: String(recorded).slice(0, 40), value: null, problem: side.bad}
    return {text: numberText(value, value.scale()), value, problem: value.compare(0) > 0 ? "" : side.low}
}
// metres for a room, millimetres for a small thing, else centimetres
function metricText(metres) {
    const largest = metres.reduce((most, side) => (side.compare(most) > 0 ? side : most))
    const [scale, unit, least] =
        largest.compare(2) >= 0 ? [1, "m", 2] : largest.compare("0.02") < 0 ? [1000, "mm", 1] : [100, "cm", 1]
    return metres.map(side => shortText(side.multiply(scale), least)).join(" × ") + " " + unit
}
function volumeText(metres) {
    const volume = metres.reduce((product, side) => product.multiply(side))
    if (volume.isZero()) return ""
    const litres = volume.multiply(1000)
    return litres.setScale(1, "HALF_UP").compare(1000) < 0 ? shortText(litres, 1) + " L" : shortText(volume, 1) + " m³"
}
function itemOf(box, index, unitOf) {
    const unit = unitOf(box.uomId)
    const sides = SIDES.map(side => sideOf(box, side))
    const problems = sides.filter(side => side.problem).map(side => L(side.problem))
    if (!unit) problems.push(L("No unit recorded"))
    else if (!unit.rows) problems.push(say("No conversion from ${unitName} to metres", {unitName: unit.name}))
    let metres = null
    if (!problems.length) {
        metres = sides.map(side => held(() => inMetres(side.value, unit.rows)))
        // a length that is past what a decimal holds once it is in metres
        metres.forEach((length, at) => {
            if (!length || length.compare(0) <= 0) problems.push(L(SIDES[at].bad))
        })
    }
    const drawn = !problems.length
    return {
        id: String(box.id ?? index + 1),
        label: String(box.label || box.id || ""),
        size: drawn ? metres.map(length => length.toNumber()) : null,
        sizeText: sides.every(side => side.none) ? "" : sides.map(side => side.text).join(" × ") + (unit ? " " + unit.text : ""),
        metricText: drawn && !unit.metric ? held(() => metricText(metres)) || "" : "",
        volumeText: drawn ? held(() => volumeText(metres)) || "" : "",
        note: problems.join(". ")
    }
}

function boxView({boxes, title, limit}) {
    const rows = Array.from(boxes || [])
    const shown = rows.slice(0, Math.max(0, limit ?? 60))
    const unitOf = unitReader()
    return {
        preset: "box",
        title: L(title || "Boxes to scale"),
        items: shown.map((box, index) => itemOf(box || {}, index, unitOf)),
        reference: {
            height: PERSON_HEIGHT,
            label: say("A person, ${personHeight} m tall", {personHeight: numberText(PERSON_HEIGHT, 1)})
        },
        more: rows.length - shown.length
    }
}

// ===== the view without the picture =====
const moreText = view => (view.more > 0 ? say("${moreCount} more not shown", {moreCount: numberText(view.more, 1)}) : "")

// the styles are in the cells, since a print has no style sheet of the shell's
function html(view) {
    const text = value => WebUtilities.encodeHtml(value)
    const cell = (tag, value, more = "") =>
        `<${tag}${more} style="text-align:left;padding:2px 11px 2px 5px">${text(value)}</${tag}>`
    const row = item =>
        cell("td", item.label) +
        cell("td", item.sizeText) +
        (item.note ? cell("td", item.note, ' colspan="2"') : cell("td", item.metricText) + cell("td", item.volumeText))
    const heads = ["Box", "Size as recorded", "Metric size", "Volume"].map(head => cell("th", L(head), ' scope="col"'))
    return (
        `<table class="table">${cell("caption", view.title)}<thead><tr>${heads.join("")}</tr></thead>` +
        `<tbody>${view.items.map(item => `<tr>${row(item)}</tr>`).join("")}</tbody></table>` +
        (view.more > 0 ? `<p>${text(moreText(view))}</p>` : "")
    )
}

// one line a box: its name, then what is known of it
function tui(view) {
    const line = item => [item.label, item.sizeText, item.metricText, item.volumeText, item.note].filter(Boolean).join(" · ")
    return {
        t: "container",
        id: "BoxViewerText",
        c: [
            {t: "text", id: "BoxViewerTitle", style: "h6", text: view.title},
            ...view.items.map((item, index) => ({t: "text", id: "BoxViewerItem" + index, text: line(item)})),
            ...(view.more > 0 ? [{t: "text", id: "BoxViewerMore", text: moreText(view)}] : [])
        ]
    }
}

;({boxView, html, tui})
