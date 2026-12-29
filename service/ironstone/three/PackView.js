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
// The packing plan's view (docs/Viewers.md): packView takes what a packing screen has read of a shipment, its packages, what is
// left to pack, the boxes and the sizes, and answers one arrangement with its steps in words, or in a sentence why there is
// none. Packer.js finds the places. It says no more than was found: "no" only where that is certain.
const {L, say, held, numberText, shortText, unitReader, measure} = ec.resource.script(
    "component://mr-three/service/ironstone/three/Sizes.js"
)
const {pack, never, volumeOf} = ec.resource.script("component://mr-three/service/ironstone/three/Packer.js")

// hemp: mr-three:process/MakePackView
/** The most pieces that are arranged. */
const MOST = 60
/** What the searches of one view may cost together (Packer.js), and what one gets that cannot find a place for all. */
const WORK = {all: 5e6, part: 3e5}
// whole ten millionths of a metre, in which a thousandth of an inch is exact. Where one is not, a piece is taken a trifle larger
// than recorded and a box a trifle smaller, never the other way
const GRAIN = 1e7
// sides in it, or null for some that no box or thing has
function grainsOf(metres, rounding) {
    const sides = metres && held(() => metres.map(side => side.multiply(GRAIN).setScale(0, rounding).toNumber()))
    return sides && sides.every(side => side > 0 && side < 1e9) ? sides : null
}
const sum = values => values.reduce((total, value) => total + value, 0)
const plainText = value => numberText(value, 3)
const percentOf = part => numberText(Math.max(1, part > 1 ? Math.ceil(part * 100) : Math.round(part * 100)), 0)

// ===== weights =====
// the units a weight may pass through on its way to another
const THROUGH = ["WT_oz", "WT_lb", "WT_g", "WT_kg"]
// Weights in one unit: {in(value, uomId), a decimal or null where no conversion leads there, textOf(weight)}.
function weigher(toUomId) {
    const unit = toUomId
        ? ec.entity.find("moqui.basic.Uom").condition("uomId", toUomId).useCache(true).disableAuthz().one()
        : null
    const steps = new Map()
    const row = (uomId, to) => {
        const found = ec.service
            .sync()
            .name("org.moqui.impl.BasicServices.get#UomConversionFactor")
            .parameters({uomId, toUomId: to})
            .call()
        return found?.factor == null || found.factor.isZero() ? null : found
    }
    const waysFrom = uomId => {
        const direct = row(uomId, toUomId)
        if (direct) return [direct]
        for (const through of THROUGH) {
            const first = through === uomId || through === toUomId ? null : row(uomId, through)
            const second = first && row(through, toUomId)
            if (second) return [first, second]
        }
        return null
    }
    const inUnit = (value, uomId) => {
        if (value == null || !uomId || !toUomId) return null
        if (!steps.has(uomId)) steps.set(uomId, waysFrom(uomId))
        const rows = steps.get(uomId)
        const step = (weight, {factor, offset, reverse}) =>
            reverse ? weight.subtract(offset ?? 0).divide(factor, 12, "HALF_UP") : weight.multiply(factor).add(offset ?? 0)
        return rows && held(() => rows.reduce(step, toDecimal(value)))
    }
    const textOf = weight => (weight.compare(0) > 0 ? shortText(weight, 1) : "0") + " " + (unit?.abbreviation || toUomId)
    return {in: inUnit, textOf}
}

// ===== what goes in, and in what =====
const sidesOf = (row, keys, uomIdOf) => keys.map(key => ({key, value: row[key], uomId: uomIdOf(key)}))
function goodsOf(product, unitOf) {
    const {metres, sizeText, problems} = measure(
        sidesOf(product, ["width", "depth", "height"], key => product[key + "UomId"]),
        unitOf
    )
    const size = grainsOf(metres, "CEILING")
    return {
        id: product.productId,
        label: product.productName || product.productId,
        size,
        sizeText,
        problem:
            product.byPiece === false
                ? L("Its quantity is a weight, a length or a volume, not a number of pieces")
                : !sizeText
                  ? L("No size recorded")
                  : metres && !size
                    ? L("Its size is not one to pack")
                    : problems.join(L(". ##Town")),
        packaged: product.sizeKind === "shipping",
        weight: product.weight,
        weightUomId: product.weightUomId
    }
}
function boxOf(box, unitOf, weigherOf) {
    const {metres, sizeText} = measure(
        sidesOf(box, ["length", "width", "height"], () => box.dimensionUomId),
        unitOf
    )
    const size = grainsOf(metres, "FLOOR")
    return {
        id: box.shipmentBoxTypeId,
        label: box.description || box.shipmentBoxTypeId,
        offered: box.offered !== false,
        // its longer side lies from left to right, before whoever packs it
        size: size && [Math.max(size[0], size[1]), Math.min(size[0], size[1]), size[2]],
        sizeText,
        weight: box.boxWeight,
        most: box.maxWeight,
        weightUomId: box.weightUomId,
        scale: weigherOf(box.weightUomId || undefined)
    }
}
// the quantity of each product in rows of it, added up
function quantitiesOf(...lists) {
    const quantities = new Map()
    for (const {productId, quantity} of lists.flat())
        quantities.set(productId, (quantities.get(productId) || 0) + Number(quantity))
    return quantities
}

// What pieces weigh in a box: {weights, text, over}. over says what is too much, null when nothing is known to be; pieces without a
// weight do not change that it is.
function weightOf(pieces, {label, weight: own, most, weightUomId, scale}) {
    const unknown = new Set()
    let total = scale.in(own, weightUomId)
    const withBox = total != null
    const weights = pieces.map(({goods}) => {
        const weight = scale.in(goods.weight, goods.weightUomId)
        if (weight == null) unknown.add(goods.label)
        else total = total == null ? weight : total.add(weight)
        return weight == null ? 0 : weight.toNumber()
    })
    const weightText = total == null ? "" : scale.textOf(total)
    const limit = scale.in(most, weightUomId)
    const mostText = limit == null ? "" : scale.textOf(limit)
    // times: how many times what it takes, to compare boxes whose limits have different units
    const over =
        total != null && limit != null && total.compare(limit) > 0
            ? {boxName: label, weightText, mostText, times: total.toNumber() / limit.toNumber()}
            : null
    let text
    if (unknown.size)
        text = say("Weight not checked, as none is recorded for ${productNames}", {
            productNames: [...unknown].join(L(", ##Town"))
        })
    else if (total == null) text = ""
    else if (!mostText) text = say("Weight: ${weightText}, and the box has no limit recorded", {weightText})
    else if (withBox) text = say("Weight: ${weightText} of ${mostText}, with the box", {weightText, mostText})
    else text = say("Weight: ${weightText} of ${mostText}, without the box", {weightText, mostText})
    return {weights, text, over}
}

// ===== the box =====
const spaceOf = (box, pieces) => sum(pieces.map(({goods}) => volumeOf(goods.size))) / volumeOf(box.size)
const sizeOrder = (a, b) => volumeOf(a.size) - volumeOf(b.size) || a.label.localeCompare(b.label)

// Whether pieces may go in a box: {box, answer, why, no, weights}, answer none, which a search may better, cannot or tooHeavy. no is
// what `never` says, also of a box they are too heavy for.
function judged(box, pieces) {
    const {over, weights} = weightOf(pieces, box)
    const no = never(
        box.size,
        pieces.map(({goods}) => goods.size)
    )
    return {box, answer: over ? "tooHeavy" : no ? "cannot" : "none", why: over || no, no, weights, placed: [], left: []}
}
// The same with what a search finds. For none and cannot, placed is what does go in.
function searched(judgment, pieces, work) {
    const {box, answer, weights} = judgment
    if (answer === "tooHeavy") return judgment
    const sizes = pieces.map(({goods}, at) => ({size: goods.size, weight: weights[at]}))
    const result = pack(box.size, sizes, answer === "cannot" ? WORK.part : work)
    return {...judgment, ...result, answer: result.found ? "found" : answer}
}
const inBox = (box, pieces) => ({...searched(judged(box, pieces), pieces, WORK.all / 2), one: true})
// The smallest of the boxes that is found to hold all. Where none is, with one: false, the box that holds most of it; or, where it is
// certain for each, the box that says best why.
function inBoxes(boxes, pieces) {
    const all = boxes
        .slice()
        .sort(sizeOrder)
        .map(box => judged(box, pieces))
    const open = all.filter(({answer}) => answer === "none")
    let work = WORK.all
    let best = null
    for (const [at, one] of open.entries()) {
        // once the time is used up there is one try more, in the largest
        if (work <= 0 && at < open.length - 1) continue
        const tried = searched(one, pieces, work / (open.length - at))
        if (tried.answer === "found") return {...tried, one: true}
        work -= tried.work
        const held = sum(tried.placed.map(({size}) => volumeOf(size)))
        if (!best || held > best.held) best = {...tried, held}
    }
    if (best) return {...best, one: false}
    // the box that only the weight keeps them out of, and of several the one that lacks least; else the largest
    const heavy = all.filter(({answer}) => answer === "tooHeavy")
    const cannot = all.filter(({answer}) => answer === "cannot").pop()
    const alone = heavy.filter(({no}) => !no)
    if (alone.length || !cannot) {
        const nearest = (alone.length ? alone : heavy).reduce((best, one) => (one.why.times <= best.why.times ? one : best))
        return {...nearest, one: false, all: heavy.length === all.length}
    }
    const {piece} = cannot.why
    const size = piece >= 0 && pieces[piece].goods.size
    return {...searched(cannot, pieces, WORK.part), one: false, all: !!size && all.every(({box}) => never(box.size, [size]))}
}

// ===== the steps in words =====
// where a piece is: whole phrases, so that each can be translated; first from back to front, then from left to right
const PLACES = {
    back: {left: "back left", middle: "back", right: "back right", "": "at the back"},
    middle: {left: "left", middle: "in the middle", right: "right", "": "halfway to the front"},
    front: {left: "front left", middle: "front", right: "front right", "": "at the front"},
    "": {left: "left", middle: "in the middle", right: "right", "": ""}
}
const TURNED = {
    flat: ["flat", "flat, long side left to right", "flat, long side front to back"],
    edge: ["on its edge", "on its edge, long side left to right", "on its edge, long side front to back"],
    end: ["on end", "on end, wide side left to right", "on end, wide side front to back"]
}
// which part of the box a piece is in along one side: "" when it takes nearly all of it
function partOf(from, long, room, names) {
    if (long >= room * 0.9) return ""
    if (from === 0) return names[0]
    if (from + long === room) return names[2]
    const middle = (from + long / 2) / room
    return names[middle < 1 / 3 ? 0 : middle <= 2 / 3 ? 1 : 2]
}
function turnOf([across, deep, high]) {
    const [long, middle, short] = [across, deep, high].sort((a, b) => b - a)
    if (long === short) return ""
    const way = high === short ? "flat" : high === long && long > middle ? "end" : "edge"
    return L(TURNED[way][across === deep ? 0 : across > deep ? 1 : 2])
}
/** The steps of what is placed, in its order: {where, turn}, with the numbers of the steps it stands on and is beside. */
function wordsOf(placed, [length, width]) {
    const over = (a, b, axis) => a.at[axis] < b.at[axis] + b.size[axis] && b.at[axis] < a.at[axis] + a.size[axis]
    const ends = (one, axis) => one.at[axis] + one.size[axis]
    return placed.map((piece, step) => {
        const {at, size} = piece
        const before = placed.slice(0, step).map((other, index) => ({...other, step: index + 1}))
        const under = before.filter(other => ends(other, 2) === at[2] && over(other, piece, 0) && over(other, piece, 1))
        const deep = partOf(at[1], size[1], width, ["back", "middle", "front"])
        const place = PLACES[deep][partOf(at[0], size[0], length, ["left", "middle", "right"])]
        // the piece it is pushed against along a side, where that is not the wall
        const beside = (axis, room) =>
            at[axis] === 0 || ends(piece, axis) === room
                ? null
                : before.find(
                      other => ends(other, axis) === at[axis] && [0, 1, 2].every(one => one === axis || over(other, piece, one))
                  )
        const left = beside(0, length)
        // one is enough, but for a piece that is halfway to the front as well
        const back = left && deep !== "middle" ? null : beside(1, width)
        const where = [
            at[2] ? say("On top of ${steps}", {steps: under.map(other => other.step).join(L(", ##Town"))}) : L("On the bottom"),
            place && L(place),
            left && say("right of ${step}", {step: left.step}),
            back && say("in front of ${step}", {step: back.step})
        ]
        return {where: where.filter(Boolean).join(L(", ##Town")), turn: turnOf(size)}
    })
}

// ===== the answer in a sentence =====
// one: of one box, else of all there are; all: what is said of it is so for each of them
function sentencesOf({box, answer, why, placed, one, all}, pieces, goodsText) {
    const boxName = box.label
    const count = pieces.length
    const percent = percentOf(spaceOf(box, pieces))
    const productName = why?.piece >= 0 ? pieces[why.piece].goods.label : ""
    if (answer === "found") return [say("Arrangement found: ${boxName} holds ${goodsText}.", {boxName, goodsText})]
    if (answer === "tooHeavy" && !one && all)
        return [say("Too heavy for one box: ${weightText}, and ${boxName} takes ${mostText}.", why)]
    if (answer === "tooHeavy")
        return [
            say("Too heavy for ${boxName}: ${weightText}, and it takes ${mostText}.", why),
            one ? "" : L("No other box here can hold it.")
        ].filter(Boolean)
    const first =
        answer === "none"
            ? one
                ? say("No arrangement found: ${boxName} may still hold ${goodsText}.", {boxName, goodsText})
                : say("No arrangement found: one box may still hold ${goodsText}.", {goodsText})
            : productName
              ? one
                  ? say("${boxName} cannot hold ${goodsText}: ${productName} is too large for it.", {
                        boxName,
                        goodsText,
                        productName
                    })
                  : all
                    ? say("No box here can hold ${goodsText}: ${productName} is too large for each.", {goodsText, productName})
                    : say("No box here can hold ${goodsText}: ${productName} is too large for ${boxName}.", {
                          goodsText,
                          productName,
                          boxName
                      })
              : one
                ? say("${boxName} cannot hold ${goodsText}: it would be ${percent} % full.", {boxName, goodsText, percent})
                : say("No box here can hold ${goodsText}: ${boxName} would be ${percent} % full.", {boxName, goodsText, percent})
    if (!placed.length) return [first]
    return [
        first,
        say("This way ${placedCount} of ${count} pieces go in ${boxName}.", {placedCount: placed.length, count, boxName})
    ]
}

// ===== the view =====
const CHOICE = {package: "package.", box: "box."}

/**
 * {shipmentId, packages, activePackageSeqId, openLines, canPack} as a packing screen has them, {boxes, products} with their sizes, and
 * packIn, what is chosen to pack in. Null when nothing is left to pack and no package has anything in it.
 */
function packView({shipmentId, packages, activePackageSeqId, openLines, canPack, boxes, products, packIn}) {
    const unitOf = unitReader()
    // one of each unit, and that of a product's weight for a box that has none
    const scales = new Map()
    const weighed = Array.from(products || []).find(({weightUomId}) => weightUomId)
    const weigherOf = (uomId = weighed?.weightUomId) => {
        if (!scales.has(uomId)) scales.set(uomId, weigher(uomId))
        return scales.get(uomId)
    }
    const allBoxes = Array.from(boxes || []).map(box => boxOf(box, unitOf, weigherOf))
    const usable = canPack ? allBoxes.filter(box => box.offered && box.size) : []
    const allPackages = Array.from(packages || [])
    const chosen = String(packIn || "")
    const chosenBox = usable.find(box => chosen === CHOICE.box + box.id)
    const left = canPack ? Array.from(openLines || []).map(({productId, left: quantity}) => ({productId, quantity})) : []
    const insideOf = one => Array.from(one?.contentRows || [])
    const packed = allPackages.filter(one => insideOf(one).length)
    if (!left.length && !packed.length) return null
    const active = allPackages.find(one => one.shipmentPackageSeqId === activePackageSeqId)
    const open =
        allPackages.find(one => chosen === CHOICE.package + one.shipmentPackageSeqId) ||
        // with nothing left for it, an empty one says nothing of how the shipment is packed
        (left.length || insideOf(active).length ? active : packed[packed.length - 1])
    const inside = insideOf(open)
    // what is left goes in the package that is being packed, or in an empty one, and not in one that was packed before
    const lines = open === active || !inside.length ? left : []

    // by id, as the rows they come from change their order while the shipment is packed
    const byId = Array.from(products || []).sort((a, b) => (a.productId < b.productId ? -1 : 1))
    const goods = new Map(byId.map(product => [product.productId, goodsOf(product, unitOf)]))
    const view = {
        preset: "packing",
        title: L("One step at a time"),
        key: shipmentId,
        count: 0,
        answer: "",
        text: "",
        facts: "",
        notes: [],
        missing: [],
        leftText: "",
        box: null,
        items: [],
        choice: chosenBox ? CHOICE.box + chosenBox.id : open ? CHOICE.package + open.shipmentPackageSeqId : "",
        choices: [
            ...allPackages.map(one => ({
                value: CHOICE.package + one.shipmentPackageSeqId,
                label: say("Package ${number}, ${boxName}", {number: one.packageNumber, boxName: one.boxText})
            })),
            ...usable
                .slice()
                .sort(sizeOrder)
                .map(box => ({value: CHOICE.box + box.id, label: box.label + L(", ##Town") + box.sizeText}))
        ]
    }
    const nothing = (answer, text) => Object.assign(view, {answer, text})
    const number = open?.packageNumber
    if (!inside.length && !lines.length) return nothing("empty", say("Package ${number} is empty.", {number}))

    // ----- what cannot be arranged at all -----
    const quantities = quantitiesOf(inside, lines)
    for (const [productId, quantity] of quantities) {
        const one = goods.get(productId)
        const note = !one
            ? L("No size recorded")
            : one.problem ||
              (Number.isInteger(quantity) ? "" : say("${quantity} is no whole number of pieces", {quantity: plainText(quantity)}))
        if (note) view.missing.push({productId, label: one?.label || productId, note})
    }
    if (view.missing.length) return nothing("noSizes", L("Nothing is arranged: these products cannot be placed."))
    const count = sum([...quantities.values()])
    if (count > MOST)
        return nothing(
            "tooMany",
            say("Nothing is arranged: ${count} pieces are too many, ${most} are the most.", {
                count: numberText(count, 0),
                most: MOST
            })
        )
    // in the order of the products, so that the same pieces are arranged alike however many of them are packed by now
    const piecesOf = rows => {
        const some = quantitiesOf(rows)
        return [...goods.values()].flatMap(one => Array.from({length: some.get(one.id) || 0}, () => ({goods: one})))
    }

    // ----- the box -----
    const packageBox = open && !chosenBox ? allBoxes.find(box => box.id === open.shipmentBoxTypeId) : null
    if (packageBox && !packageBox.size)
        return nothing("noSizes", say("Nothing is arranged: ${boxName} has no full size recorded.", {boxName: packageBox.label}))
    if (!packageBox && !usable.length)
        return nothing(
            "noSizes",
            canPack
                ? L("Nothing is arranged: no box type here has a full size recorded.")
                : say("Nothing is arranged: package ${number} has no box type recorded.", {number})
        )
    const goodsText = !inside.length
        ? L("everything left to pack")
        : !lines.length
          ? say("what is in package ${number}", {number})
          : say("everything left to pack with what is in package ${number}", {number})
    let pieces = piecesOf([...inside, ...lines])
    let tried
    const box = chosenBox || packageBox
    if (box) {
        tried = inBox(box, pieces)
        view.text = sentencesOf(tried, pieces, goodsText).join(" ")
        // where not all goes in, what does has to be what is in the package and more, or that is arranged alone
        const goesIn = quantitiesOf(tried.placed.map(({piece}) => ({productId: pieces[piece].goods.id, quantity: 1})))
        const kept = [...quantitiesOf(inside)].every(([productId, quantity]) => goesIn.get(productId) >= quantity)
        if (!kept && !chosenBox && lines.length) {
            pieces = piecesOf(inside)
            const {answer} = tried
            tried = inBox(box, pieces)
            view.text = sentencesOf(tried, pieces, say("what is in package ${number}", {number})).join(" ")
            view.notes.push(
                {
                    none: L("No arrangement was found with everything left to pack as well; it may still fit."),
                    cannot: L("What is left to pack does not go in as well."),
                    tooHeavy: L("With what is left to pack it would be too heavy.")
                }[answer]
            )
        }
    } else {
        tried = inBoxes(usable, pieces)
        view.text = sentencesOf(tried, pieces, goodsText).join(" ")
    }
    view.answer = tried.answer
    view.count = pieces.length
    if (!packageBox) view.choice = CHOICE.box + tried.box.id

    // ----- the arrangement -----
    const inMetres = size => size.map(side => side / GRAIN)
    view.box = {id: tried.box.id, label: tried.box.label, size: inMetres(tried.box.size), sizeText: tried.box.sizeText}
    const placed = tried.placed
    const words = wordsOf(placed, tried.box.size)
    view.items = placed.map(({piece, at, size}, index) => {
        const {label, sizeText} = pieces[piece].goods
        return {id: String(index + 1), step: index + 1, label, sizeText, size: inMetres(size), at: inMetres(at), ...words[index]}
    })
    const leftOver = quantitiesOf(placed.length ? tried.left.map(at => ({productId: pieces[at].goods.id, quantity: 1})) : [])
    view.leftText = leftOver.size
        ? say("Left over: ${products}", {
              products: [...leftOver]
                  .map(([productId, quantity]) => quantity + " × " + goods.get(productId).label)
                  .join(L(", ##Town"))
          })
        : ""
    const shown = placed.length ? placed.map(({piece}) => pieces[piece]) : pieces
    view.facts = [
        say("Pieces: ${count}", {count: shown.length}),
        say("Space: ${percent} %", {percent: percentOf(spaceOf(tried.box, shown))}),
        weightOf(shown, tried.box).text
    ]
        .filter(Boolean)
        .join(" · ")
    if (placed.length) {
        const bare = [...new Set(shown.filter(({goods: {packaged}}) => !packaged).map(({goods: {label}}) => label))]
        if (bare.length)
            view.notes.push(
                say("Without a shipping size, so its own is used: ${productNames}", {productNames: bare.join(L(", ##Town"))})
            )
        view.notes.push(
            L("The box's size is taken as its inside, and a piece is turned as it fits: check one that must stay upright.")
        )
    }
    return view
}

;({packView})
