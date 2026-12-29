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
// The racks viewer's view (docs/Viewers.md) and the table over it, made of what Warehouse reads of a facility's locations
// (get#LocationMap of mr-boss): the locations by aisle, how full each aisle is, and what is said of it in a sentence. It reads
// no record but the names of location types and units.

// hemp: mr-three:process/MakeRackView
// an aisle is full from this share of its capacity on
const FULL = 0.9
// the full aisles that are named before the rest are counted
const NAMED = 3
// the locations of a view that a page carries itself
const CARRIED = 300
// the locations with something to see to that are listed where there is no picture, before the rest are counted
const LISTED = 30
const PERSON_HEIGHT = 1.7

const {blank, enumText} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = text => ec.l10n.localize(text)
// the text in the user's language, then its ${} from values
const say = (text, values) => ec.resource.expand(text, "", values)
const numberText = value => ec.l10n.format(value, "#,##0")
// a share that is not yet full is never rounded up to one that is
const shareText = share => ec.l10n.format(share < FULL ? Math.min(share, FULL - 0.01) : share, "0%")
const numberOf = value => (value == null ? null : toDecimal(value).toNumber())
const sum = (list, valueOf) => list.reduce((total, one) => total + (valueOf(one) || 0), 0)

// What is counted of an aisle, in words for where a table has no room for a column each: [count, text, text of one]
const COUNTS = [
    ["locationCount", "${count} locations", "1 location"],
    ["stockedCount", "${count} with stock"],
    ["heldCount", "${count} with stock on hold"],
    ["pickCount", "${count} open picks", "1 open pick"],
    ["countingCount", "${count} in an open count"]
]
// The parts of an address in the order people number them: 2 before 10, numbers before names, and none last.
function inOrder(a, b) {
    const [first, second] = [String(a ?? ""), String(b ?? "")]
    if (!first !== !second) return first ? -1 : 1
    const [isNumber, isOther] = [/^\d+$/.test(first), /^\d+$/.test(second)]
    if (isNumber && isOther) return Number(first) - Number(second) || first.length - second.length
    if (isNumber !== isOther) return isNumber ? -1 : 1
    return first < second ? -1 : first > second ? 1 : 0
}
// A location with an aisle, a section and a level stands in a rack. Any other is a place on the floor.
const racked = row => !blank(row.aisleId) && !blank(row.sectionId) && !blank(row.levelId)

// The share of their capacity that locations have in use, of those whose stock can be measured. Capacities in one unit are added
// up. Those in several cannot be, so each unit's share counts by its number of locations.
function shareOf(rows) {
    const units = new Map()
    for (const {capacity, used, capacityUomId} of rows) {
        if (!(capacity > 0) || used == null) continue
        const unit = units.get(capacityUomId || "") || {count: 0, capacity: 0, used: 0}
        unit.count++
        unit.capacity += capacity
        unit.used += used
        units.set(capacityUomId || "", unit)
    }
    const all = [...units.values()]
    const count = sum(all, unit => unit.count)
    return {count, share: count ? sum(all, unit => (unit.count * unit.used) / unit.capacity) / count : null}
}

// A row of the table: an aisle, or the places on the floor of one type.
function groupRow(key, placeText, rows, {canPick, canCount}) {
    const open = rows.filter(({closed}) => !closed)
    const {count, share} = shareOf(open)
    // the rest of its locations have no capacity, or stock that cannot be measured
    const measuredText =
        share == null || count === open.length
            ? ""
            : say("${count} of ${all} locations", {count: numberText(count), all: numberText(open.length)})
    const counts = {
        locationCount: open.length,
        stockedCount: open.filter(({products}) => products > 0).length,
        heldCount: open.filter(({held}) => held > 0).length,
        pickCount: canPick ? sum(open, ({picks}) => picks) : null,
        countingCount: canCount ? open.filter(({counts}) => counts > 0).length : null
    }
    return {
        rackGroupId: key,
        placeText,
        ...counts,
        share,
        shareText: share == null ? "" : shareText(share),
        measuredText,
        factsText: COUNTS.filter(([key], at) => !at || counts[key])
            .map(([key, text, one = text]) => say(counts[key] === 1 ? one : text, {count: numberText(counts[key])}))
            .concat(
                share == null
                    ? []
                    : say("${share} of the capacity in use", {share: shareText(share)}) +
                          (measuredText ? " (" + measuredText + ")" : "")
            )
            .join(" · ")
    }
}

// What the table comes to, the answer to "which aisle is full" first. It says how much it is an answer of: the locations a share is
// of when those are not all, and the aisles without one.
function sentences(aisles, all, {more, unplacedProducts}) {
    const said = []
    const seen = aisles.filter(({locationCount}) => locationCount)
    const known = seen.filter(({share}) => share != null).sort((a, b) => b.share - a.share)
    const full = known.filter(({share}) => share >= FULL)
    const named = ({placeText, share, measuredText}) => {
        const inUse = shareText(share)
        return placeText + " (" + (measuredText ? say("${inUse} in ${measuredText}", {inUse, measuredText}) : inUse) + ")"
    }
    const open = all.filter(({closed}) => !closed)
    const stocked = open.filter(({products}) => products > 0).length
    const held = open.filter(({held}) => held > 0).length
    if (full.length) {
        const rest = full.length - NAMED
        const names = full.slice(0, NAMED).map(named).join(L(", ##Town"))
        said.push(
            rest > 0 ? say("Full: ${names} and ${rest} more.", {names, rest: numberText(rest)}) : say("Full: ${names}.", {names})
        )
    } else if (known.length && known[0].share > 0)
        said.push(
            known.length === seen.length && known.every(({measuredText}) => !measuredText)
                ? say("No aisle is full. The fullest is ${name}.", {name: named(known[0])})
                : say("The fullest aisle that can be measured is ${name}.", {name: named(known[0])})
        )
    else if (seen.length && !known.length)
        said.push(
            open.some(row => racked(row) && row.capacity > 0)
                ? L("How full an aisle is cannot be told: the stock has no measure in the unit of the capacity.")
                : L("How full an aisle is cannot be told: its locations have no capacity recorded.")
        )
    if (known.length && known.length < seen.length)
        said.push(
            say("Aisles that cannot be measured: ${count} of ${all}.", {
                count: numberText(seen.length - known.length),
                all: numberText(seen.length)
            })
        )
    said.push(
        say("Locations with stock: ${stocked} of ${count}.", {stocked: numberText(stocked), count: numberText(open.length)})
    )
    if (held) said.push(say("Locations with stock on hold: ${count}.", {count: numberText(held)}))
    if (unplacedProducts > 0)
        said.push(say("Products with stock that has no location: ${count}.", {count: numberText(unplacedProducts)}))
    if (more > 0) said.push(say("Locations left out here: ${count}.", {count: numberText(more)}))
    return said.join(" ")
}

// ----- What is known of one location -----
// The words are those of the browser's line of facts (factsOf in js/panels/racks.mjs), for the outputs that have no picture to ask.

const quantity = value => ec.l10n.format(value, "#,##0.###")
function addressText({sectionId, levelId, positionId}, aisleText) {
    const [section, level, position] = [sectionId, levelId, positionId]
    return (
        aisleText +
        " · " +
        (blank(position)
            ? say("Section ${section}, level ${level}", {section, level})
            : say("Section ${section}, level ${level}, position ${position}", {section, level, position}))
    )
}
function stockText({products, onHand, held}) {
    if (!products) return L("No stock recorded")
    const stock =
        products === 1
            ? say("1 product, ${count} on hand", {count: quantity(onHand)})
            : say("${count} products", {count: quantity(products)})
    if (!(held > 0)) return stock
    if (held >= onHand) return stock + L(", ##Town") + L("all of it on hold")
    return (
        stock +
        L(", ##Town") +
        (products === 1 ? say("${count} of it on hold", {count: quantity(held)}) : L("some of it on hold"))
    )
}
function roomText({capacity, used}, unit) {
    if (!(capacity > 0)) return L("No capacity recorded")
    const values = {capacity: quantity(capacity), unit}
    return used == null
        ? say("Room for ${capacity} ${unit}, the stock has no measure in it", values)
        : say("${share} in use, ${used} of ${capacity} ${unit}", {
              ...values,
              share: shareText(used / capacity),
              used: quantity(used)
          })
}
// who may not know of picks or of counts is not told that there are none
const workText = ({picks, counts}, {canPick, canCount}) =>
    [
        canPick && picks > 0 ? say("Open picks: ${count}", {count: quantity(picks)}) : "",
        canCount && counts > 0 ? say("Open counts: ${count}", {count: quantity(counts)}) : ""
    ]
        .filter(Boolean)
        .join(L(", ##Town")) || (canPick && canCount ? L("No open work") : "")

/**
 * The view, the table's rows and its sentence, of what get#LocationMap answers. links are addresses of this server with ~id~ in
 * place of a location's id: stock, what lies there; edit, the list of the locations that have it in their text; and form, the same
 * with the form of the first one open. One that is missing is not offered.
 */
function rackView({map, title, links}) {
    const {canPick, canCount} = map
    const all = Array.from(map.locations || []).map(row => ({
        ...row,
        held: numberOf(row.held) || 0,
        onHand: numberOf(row.onHand) || 0,
        capacity: numberOf(row.capacity),
        used: numberOf(row.used)
    }))
    const types = new Map()
    const typeOf = typeId => {
        if (!types.has(typeId)) types.set(typeId, {at: types.size, text: enumText(typeId) || L("Without a type")})
        return types.get(typeId)
    }
    const units = new Map()
    const unitOf = uomId => {
        if (blank(uomId)) return -1
        if (!units.has(uomId)) {
            // reference data, read whatever the user may read of the entity
            const uom = ec.entity.find("moqui.basic.Uom").condition("uomId", uomId).useCache(true).disableAuthz().one()
            units.set(uomId, {at: units.size, text: uom?.abbreviation || uomId})
        }
        return units.get(uomId).at
    }

    const groups = new Map()
    const groupOf = (key, row) => {
        if (!groups.has(key)) groups.set(key, {key, row, rows: []})
        return groups.get(key)
    }
    for (const row of all) {
        const key = racked(row) ? JSON.stringify([row.areaId || "", row.aisleId]) : "floor " + (row.locationTypeEnumId || "")
        groupOf(key, row).rows.push(row)
    }
    const aisles = [...groups.values()]
        .filter(({row}) => racked(row))
        .sort((a, b) => inOrder(a.row.areaId, b.row.areaId) || inOrder(a.row.aisleId, b.row.aisleId))
        .map(({key, row, rows}) => {
            const {areaId, aisleId} = row
            const text = blank(areaId)
                ? say("Aisle ${aisleId}", {aisleId})
                : say("Area ${areaId} · Aisle ${aisleId}", {areaId, aisleId})
            return {row, rows, facts: groupRow(key, text, rows, map)}
        })
    const floor = [...groups.values()]
        .filter(({row}) => !racked(row))
        .map(({key, row, rows}) => {
            const {text} = typeOf(row.locationTypeEnumId)
            return {rows, facts: groupRow(key, say("On the floor · ${typeText}", {typeText: text}), rows, map)}
        })
        .sort((a, b) => inOrder(a.facts.placeText, b.facts.placeText))
    // each location a list in this order, which js/panels/racks.mjs reads: a facility may have thousands
    const rowOf = (row, aisle) => [
        row.locationSeqId,
        row.description || "",
        typeOf(row.locationTypeEnumId).at,
        aisle,
        row.sectionId || "",
        row.levelId || "",
        row.positionId || "",
        row.closed ? 1 : 0,
        row.products || 0,
        // of several products the quantities add up to nothing
        row.products === 1 ? row.onHand : 0,
        row.held,
        row.picks || 0,
        row.counts || 0,
        row.capacity,
        row.used,
        unitOf(row.capacityUomId),
        // whether all that lies there is on hold
        row.held > 0 && row.held >= row.onHand ? 1 : 0
    ]
    const locations = aisles
        .flatMap(({rows}, at) => rows.map(row => rowOf(row, at)))
        .concat(floor.flatMap(({rows}) => rows.map(row => rowOf(row, -1))))
    // what has something on hold or open work, in the same order
    const isMarked = ({closed, held, picks, counts}) =>
        !closed && (held > 0 || (canPick && picks > 0) || (canCount && counts > 0))
    const marked = [...aisles, ...floor].flatMap(({rows, facts}) =>
        rows.filter(isMarked).map(row => ({row, aisleText: racked(row) ? facts.placeText : ""}))
    )
    const markedRow = ({row, aisleText}) => {
        const unit = unitOf(row.capacityUomId)
        return {
            locationSeqId: row.locationSeqId,
            whereText: aisleText ? addressText(row, aisleText) : L("On the floor"),
            typeText: [typeOf(row.locationTypeEnumId).text, row.description].filter(Boolean).join(": "),
            stockText: stockText(row),
            roomText: roomText(row, [...units.values()][unit]?.text || ""),
            workText: workText(row, map)
        }
    }
    return {
        view: {
            preset: "racks",
            title: L(title || "Where each location is"),
            aisles: aisles.map(({row, facts}) => [row.areaId || "", row.aisleId, facts.placeText, facts.factsText, facts.share]),
            types: [...types.values()].map(({text}) => text),
            units: [...units.values()].map(({text}) => text),
            full: FULL,
            shows: {picks: !!canPick, counts: !!canCount},
            person: {
                height: PERSON_HEIGHT,
                label: say("A person, ${personHeight} m tall", {personHeight: ec.l10n.format(PERSON_HEIGHT, "#,##0.##")})
            },
            locations,
            links: links || {},
            more: map.more || 0
        },
        groups: aisles.concat(floor).map(({facts}) => facts),
        summary: all.length
            ? sentences(
                  aisles.map(({facts}) => facts),
                  all,
                  map
              )
            : "",
        marked: marked.slice(0, LISTED).map(markedRow),
        markedTitle: L(canPick || canCount ? "Locations on hold or with open work" : "Locations with stock on hold"),
        markedMore: marked.length > LISTED ? say("and ${count} more", {count: numberText(marked.length - LISTED)}) : ""
    }
}

/** What the page gives its m-three-view: the view, or for a large one the address that answers it, {name, value} of an attribute. */
const carried = (view, url) =>
    url && view.locations.length > CARRIED ? {name: "url", value: url} : {name: "view", value: JSON.stringify(view)}

// The racks of one facility: Warehouse's own read, with its scope and its checks, and the view of it.
function facilityRacks({facilityId, includeClosed, webBase}) {
    const map = ec.service
        .sync()
        .name("ironstone.warehouse.FacilityServices.get#LocationMap")
        .parameters({facilityId, includeClosed: !!includeClosed})
        .call()
    const at = webBase && "?facilityId=" + encodeURIComponent(facilityId)
    const links = {}
    if (at) links.stock = webBase + "/Inventory/Assets" + at + "&locationSeqId=~id~"
    if (at && map?.canEdit) {
        links.edit =
            webBase + "/Locations/FacilityDetail/Locations" + at + "&text=~id~" + (includeClosed ? "&includeClosed=Y" : "")
        // the dialog of the first row (Locations.xml of mr-boss)
        links.form = links.edit + "&_openDialog=EditLocation_~id~_0"
    }
    return rackView({map, links})
}

;({rackView, facilityRacks, carried})
