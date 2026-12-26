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
// Recorded lengths as the viewers need them (docs/Viewers.md): in metres, as they were recorded, in metric units and as a volume.
// Each side may have a unit of its own. Sizes are worked out as decimals, and are numbers only in a view.

// hemp: mr-three:process/MakeBoxView
// hemp: mr-three:process/MakeProductView
const METRE = "LEN_m"
// The units a length may pass through on its way to metres, tried in this order. The foot is before the kilometre, since a mile's
// row to feet is exact and its row to kilometres is rounded.
const THROUGH = ["LEN_cm", "LEN_mm", "LEN_ft", "LEN_in", "LEN_km"]
const METRIC = new Set(["LEN_A", "LEN_u", "LEN_mm", "LEN_cm", "LEN_dm", "LEN_m", "LEN_dam", "LEN_km"])
// What can be wrong with a side, by its key
const SIDES = {
    length: {none: "No length recorded", low: "Length is not above zero", bad: "Length is not a usable number"},
    width: {none: "No width recorded", low: "Width is not above zero", bad: "Width is not a usable number"},
    depth: {none: "No depth recorded", low: "Depth is not above zero", bad: "Depth is not a usable number"},
    height: {none: "No height recorded", low: "Height is not above zero", bad: "Height is not a usable number"},
    diameter: {none: "No diameter recorded", low: "Diameter is not above zero", bad: "Diameter is not a usable number"}
}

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
/** The units of one call, each looked up once: a function of a uomId that answers its text, its name, whether it is metric, and the
 *  conversion rows that lead to metres, null when none do. */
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
/** A length of a unit's rows in metres, a decimal. */
const inMetres = (value, rows) =>
    rows.reduce(
        (length, row) =>
            row.reverse
                ? length.subtract(row.offset).divide(row.factor, 16, "HALF_UP")
                : length.multiply(row.factor).add(row.offset),
        value
    )

// ===== sides =====
// a side as recorded: its decimal, null when there is none or it is no number, and what is wrong with it
function sideOf({key, value: recorded}) {
    const texts = SIDES[key]
    if (blank(recorded)) return {text: "?", value: null, problem: texts.none, none: true}
    const value = held(() => toDecimal(recorded))
    if (!value) return {text: String(recorded).slice(0, 40), value: null, problem: texts.bad}
    return {text: numberText(value, value.scale()), value, problem: value.compare(0) > 0 ? "" : texts.low}
}
// metres for a room, millimetres for a small thing, else centimetres
function metricText(metres) {
    const largest = metres.reduce((most, side) => (side.compare(most) > 0 ? side : most))
    const [scale, unit, least] =
        largest.compare(2) >= 0 ? [1, "m", 2] : largest.compare("0.02") < 0 ? [1000, "mm", 1] : [100, "cm", 1]
    return metres.map(side => shortText(side.multiply(scale), least)).join(" × ") + " " + unit
}
/** A volume in cubic metres, a decimal, as litres or cubic metres; "" for one too small to say. */
function volumeText(volume) {
    if (volume.isZero()) return ""
    const litres = volume.multiply(1000)
    return litres.setScale(1, "HALF_UP").compare(1000) < 0 ? shortText(litres, 1) + " L" : shortText(volume, 1) + " m³"
}
/** The volume of sides in metres: a box's three, or a round thing's diameter and height. Null where a decimal does not hold it. */
const volumeOf = metres =>
    held(() => {
        const [across, second, height] = metres
        return height
            ? across.multiply(second).multiply(height)
            : across.multiply(across).multiply(second).multiply("0.785398163397448")
    })

/**
 * What is known of sides [{key, value, uomId}], key one of SIDES, with a unitReader: {metres, texts, sizeText, metricText, problems}.
 * metres are the sides as decimals, null when one cannot be used, and problems then say why, each a sentence without its full stop.
 * texts are the sides as recorded, each with its unit; sizeText is all in one, with the unit once where they have the same; metricText
 * is empty for metric units.
 */
function measure(sides, unitOf) {
    const read = sides.map(side => ({...sideOf(side), key: side.key, unit: unitOf(side.uomId)}))
    const problems = read.filter(side => side.problem).map(side => L(side.problem))
    if (read.some(side => !side.unit)) problems.push(L("No unit recorded"))
    const apart = new Set(read.map(side => side.unit).filter(unit => unit && !unit.rows))
    for (const {name} of apart) problems.push(say("No conversion from ${unitName} to metres", {unitName: name}))
    let metres = null
    if (!problems.length) {
        metres = read.map(side => held(() => inMetres(side.value, side.unit.rows)))
        // a length that is past what a decimal holds once it is in metres
        metres.forEach((length, at) => {
            if (!length || length.compare(0) <= 0) problems.push(L(SIDES[read[at].key].bad))
        })
        if (problems.length) metres = null
    }
    const texts = read.map(side => side.text + (side.unit && !side.none ? " " + side.unit.text : ""))
    const oneUnit = new Set(read.filter(side => !side.none).map(side => side.unit)).size < 2
    const [unit] = read.map(side => side.unit).filter(Boolean)
    return {
        metres,
        texts,
        sizeText: read.every(side => side.none)
            ? ""
            : oneUnit
              ? read.map(side => side.text).join(" × ") + (unit ? " " + unit.text : "")
              : texts.join(" × "),
        metricText: metres && read.some(side => !side.unit.metric) ? held(() => metricText(metres)) || "" : "",
        problems
    }
}

;({L, say, blank, held, numberText, shortText, unitReader, inMetres, measure, metricText, volumeOf, volumeText})
