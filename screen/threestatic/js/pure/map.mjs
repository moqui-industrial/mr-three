/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// What the town's map (screen/village/Map.qvue) works out: which part of the town is in view, where the names go and which are left
// out, what a search finds, and the house the next arrow key leads to. No page and no Vue here.

/** Pixels of the pan and zoom layer to a metre: at its scale of 1 the town is this large, which is near enough to read a door. */
export const UNIT = 16
/** The ground drawn around the town, in metres past its extent: enough that no window shows an edge. */
export const AROUND = {side: 170, north: 110, south: 130}
/** The nearest a person comes: 40 m across a phone. */
export const NEAREST = 2.4

const clamp = (value, least, most) => Math.min(most, Math.max(least, value))

/** The ground to draw for a map of the town. */
export function frameOf({min, max}) {
    return {
        min: [min[0] - AROUND.side, min[1] - AROUND.north],
        max: [max[0] + AROUND.side, max[1] + AROUND.south]
    }
}

/** The part of the town that has houses, which is what a map shows first. */
export function builtOf({houses, lots}, margin = 4) {
    const boxes = [...houses, ...lots].map(({box}) => box),
        far = (side, axis, pick) => pick(...boxes.map(box => box[side][axis]))
    return {
        // the foot of the ridge closes the picture
        min: [far("min", 0, Math.min) - margin, far("min", 1, Math.min) - margin * 2.5],
        max: [far("max", 0, Math.max) + margin, far("max", 1, Math.max) + margin]
    }
}

/** The view, as m-pan-zoom has it ({x, y, k}), that shows a part of the town whole in a window of `size`, clear of what lies over the
 *  window's edges (`insets`). */
export function viewOf({min, max}, {width, height}, {top = 0, right = 0, bottom = 0, left = 0} = {}) {
    const [w, h] = [Math.max(40, width - left - right), Math.max(40, height - top - bottom)],
        k = Math.min(w / (max[0] - min[0]), h / (max[1] - min[1]), NEAREST * UNIT) / UNIT
    return {
        x: left + w / 2 - ((min[0] + max[0]) / 2) * UNIT * k,
        y: top + h / 2 - ((min[1] + max[1]) / 2) * UNIT * k,
        k
    }
}

/** The view moved as little as it must be for the window to show ground alone, never what lies past the frame. */
export function heldView({x, y, k}, {width, height}, {min, max}) {
    const scale = UNIT * k
    const held = (value, size, low, high) =>
        (high - low) * scale < size ? (size - (low + high) * scale) / 2 : clamp(value, size - high * scale, -low * scale)
    return {x: held(x, width, min[0], max[0]), y: held(y, height, min[1], max[1]), k}
}

/** The view moved as little as it must be for a rectangle (in pixels from the town's origin) to be in the window, `margin` pixels or more
 *  from its edges and from what lies over it (`covers`, in the window's own pixels). The scale stays. */
export function viewWith(view, {x, y, width, height}, size, covers = [], margin = 12) {
    const within = (at, long, most) => (long + margin * 2 > most ? (most - long) / 2 : clamp(at, margin, most - margin - long))
    const at = {x: within(x + view.x, width, size.width), y: within(y + view.y, height, size.height), width, height}
    for (const cover of covers) {
        if (!meet(at, cover, margin)) continue
        // out on the side that is nearest, of those where the window has room
        const [way] = [
            [cover.x - margin - width, at.y],
            [cover.x + cover.width + margin, at.y],
            [at.x, cover.y - margin - height],
            [at.x, cover.y + cover.height + margin]
        ]
            .filter(([left, top]) => left >= 0 && top >= 0 && left + width <= size.width && top + height <= size.height)
            .sort((a, b) => Math.hypot(a[0] - at.x, a[1] - at.y) - Math.hypot(b[0] - at.x, b[1] - at.y))
        if (way) [at.x, at.y] = way
    }
    return {x: at.x - x, y: at.y - y, k: view.k}
}

/** The house a point in metres is on, its lowest margin the finger's: null for none. */
export function houseAt(houses, [x, z], margin = 0.4) {
    let found = null
    for (const house of houses) {
        const {min, max} = house.box
        const far = Math.max(min[0] - x, x - max[0], min[1] - z, z - max[1])
        if (far <= margin && (!found || far < found.far)) found = {house, far}
    }
    return found && found.house
}

// ---- names ----

/** How much larger the map is from one working out of the places to the next. */
const STEP = 1.12
const GAP = 3
/** Clear pixels between two names. */
const APART = 4
/** What a place may cost at the most: a name may cover a roof or two, and no more. */
const MOST = 40
/** What it costs a name to stand nearer another house than its own, and to cover the door of a closed one. A closed house's own name
 *  does neither. */
const ASTRAY = 25
const AT_CLOSED = 3
const meet = (a, b, apart = 0) =>
    a.x < b.x + b.width + apart && b.x < a.x + a.width + apart && a.y < b.y + b.height + apart && b.y < a.y + a.height + apart
const shared = (a, b) =>
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
const farFrom = (x, y, box) =>
    Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height))
const pixels = ({min, max}, scale) => ({
    x: min[0] * scale,
    y: min[1] * scale,
    width: (max[0] - min[0]) * scale,
    height: (max[1] - min[1]) * scale
})

/** The places a name can take beside its house: how it lies along each axis (-1 before the house, 0 from its near edge, 0.5 in its middle, 1
 *  to its far edge, 2 past it) and what that costs. Over the house's own roof comes last. */
const BESIDE = [
    [0.5, 2, 0],
    [0.5, -1, 0.5],
    [2, 0.5, 1],
    [-1, 0.5, 1],
    [0, 2, 1.3],
    [1, 2, 1.3],
    [0, -1, 1.3],
    [1, -1, 1.3],
    [2, 0, 1.6],
    [2, 1, 1.6],
    [-1, 0, 1.6],
    [-1, 1, 1.6],
    [0.5, 0.5, 2.2]
]
/** The place in BESIDE that covers the door on a side. */
const AT_DOOR = {south: 0, north: 1, east: 2, west: 3}
/** The places of a name that stands for no house: on its point, or a little off it (in its own widths and heights). */
const NEAR = [
    [0, 0],
    [0, 1],
    [0, -1],
    [0, 2],
    [0, -2],
    [0.35, 0],
    [-0.35, 0],
    [0.35, 1],
    [-0.35, 1]
]

/**
 * The room a name takes at a scale in one of its places, in pixels from the town's origin and inside `bounds` where it fits: `name`, and
 * `mark`, the corner kept for the number of what waits there, whether or not there is one. A name `before` its house ends at it and has
 * its number on the left, so its words stay where they are when a number comes or goes.
 */
export function roomOf({box, text, width, height, mark}, place, scale, bounds) {
    const house = pixels(box, scale),
        before = !text && BESIDE[place][0] < 0,
        {past, over} = mark || {past: 0, over: 0}
    let [x, y] = [0, 0]
    if (text) {
        const [aside, down] = NEAR[place]
        x = house.x + house.width / 2 + (aside - 0.5) * width
        y = house.y + house.height / 2 - height / 2 + down * (height + GAP)
    } else {
        const along = (how, from, long, own) =>
            how < 0 ? from - GAP - own : how > 1 ? from + long + GAP : from + (long - own) * how
        const [across, down] = BESIDE[place]
        x = along(across, house.x, house.width, width)
        y = along(down, house.y, house.height, height)
    }
    const [left, right] = before ? [past, 0] : [0, past]
    if (bounds) {
        const edge = pixels(bounds, scale)
        x = clamp(x, edge.x + left, Math.max(edge.x + left, edge.x + edge.width - width - right))
        y = clamp(y, edge.y + over, Math.max(edge.y + over, edge.y + edge.height - height))
    }
    return {
        before,
        name: {x, y, width, height},
        mark: mark
            ? {x: before ? x - past : x + width + past - mark.width, y: y - over, width: mark.width, height: mark.height}
            : null
    }
}

/**
 * Which place each name takes at a scale. `names` are {id, box (metres), side (its door's), width, height (pixels), mark (what is kept
 * for a number: {width, height, past, over}, the last two how far it stands out at the end and above), open (it opens something),
 * weight (what it costs to leave it out), first (the place it likes best), small ({width, height}: what is left of it where it has no
 * room), text (it stands for no house)}; `houses` are {id, box, doorAt, open} of every house that stands, named or not.
 *
 * No name covers another, the door of an open house, or the middle of an open house whose name is left out, so an open house always
 * keeps a mark. The names of closed houses come after all others: they take the room that is left, cover no door at all, and stand
 * by their own house or not at all.
 *
 * Returns {id: {place, form}}: `full`, `small` (in the middle of its house) or `out`, with the place the name takes when it is asked
 * for. As houses only move apart, what is right at a scale is right at a larger one too, so a map works it out in steps and the
 * names hold still in between.
 */
export function placeNames(names, houses, scale, bounds) {
    const roofs = houses.map(({id, box}) => ({id, ...pixels(box, scale)})),
        reach = Math.max(5, 1.1 * scale),
        doors = houses
            .filter(({doorAt}) => doorAt)
            .map(({id, doorAt: [x, z], open}) => ({
                id,
                open,
                box: {x: x * scale - reach, y: z * scale - reach, width: reach * 2, height: reach * 2}
            })),
        middles = names
            .filter(({small}) => small)
            .map(({id, open, box, small: {width, height}}) => {
                const roof = pixels(box, scale)
                return {
                    id,
                    open,
                    box: {x: roof.x + (roof.width - width) / 2, y: roof.y + (roof.height - height) / 2, width, height}
                }
            })
    const costOf = ({id, open, text, side, first, ...item}, place, {name, mark}) => {
        let cost = 0
        if (text) cost = Math.abs(NEAR[place][0]) + Math.abs(NEAR[place][1])
        else if (place !== first) cost = BESIDE[place][2] + (AT_DOOR[side] === place ? 1.5 : 0)
        const free = roomOf({...item, text}, place, scale).name
        cost += Math.hypot(name.x - free.x, name.y - free.y) / 40
        for (const door of doors)
            if (door.id !== id && (meet(name, door.box) || (mark && meet(mark, door.box))))
                cost += open && !door.open ? AT_CLOSED : Infinity
        for (const roof of roofs)
            if (roof.id !== id) cost += (text ? 40 : 7) * (shared(name, roof) / (roof.width * roof.height || 1))
        const isAstray = !text && [scale, scale * STEP].some(at => isNearOther({...item, id}, place, at))
        return cost + (isAstray ? (open ? ASTRAY : Infinity) : 0)
    }
    /** Whether the middle of a name is nearer another house than its own. What the edge of the map holds back moves within a step. */
    const isNearOther = (item, place, at) => {
        const {x, y, width, height} = roomOf(item, place, at, bounds).name,
            far = houses.map(({id, box}) => ({id, by: farFrom(x + width / 2, y + height / 2, pixels(box, at))})),
            own = far.find(({id}) => id === item.id)
        return !!own && far.some(({by}) => by < own.by)
    }
    const order = [...names].sort((a, b) => b.weight - a.weight),
        weights = new Map(order.map(({id, weight}) => [id, weight])),
        closed = new Set(order.filter(({open, small}) => small && !open).map(({id}) => id)),
        // its places, the best first, and those it may take
        places = new Map(
            order.map(name => [
                name.id,
                (name.text ? NEAR : BESIDE)
                    .map((_, place) => {
                        const room = roomOf(name, place, scale, bounds)
                        return {place, parts: [room.name, room.mark].filter(Boolean), cost: costOf(name, place, room)}
                    })
                    .sort((a, b) => a.cost - b.cost)
            ])
        ),
        fit = new Map(order.map(({id, weight}) => [id, places.get(id).filter(({cost}) => cost < Math.min(weight, MOST))]))
    const covers = (parts, others, apart) => parts.some(part => others.some(other => meet(part, other, apart)))
    const met = (placed, id, parts) =>
        [...placed].filter(([other, its]) => other !== id && covers(parts, its.parts, APART)).map(([other]) => other)
    const costs = placed => order.reduce((sum, {id, weight}) => sum + (placed.has(id) ? placed.get(id).cost : weight), 0)
    /** The names with one of them put in a place, and those that stood there where they still find one. Null where that may not be. */
    const placedWith = (placed, id, choice) => {
        const next = new Map(placed),
            moved = met(placed, id, choice.parts)
        if (closed.has(id) && moved.some(other => !closed.has(other))) return null
        for (const other of moved) next.delete(other)
        next.set(id, choice)
        for (const other of moved.sort((a, b) => weights.get(b) - weights.get(a))) {
            const its = fit.get(other).find(({parts}) => !met(next, other, parts).length)
            if (its) next.set(other, its)
        }
        const isLost = middles.some(
            middle => middle.open && !next.has(middle.id) && [...next.values()].some(({parts}) => covers(parts, [middle.box]))
        )
        return isLost ? null : next
    }
    // a name goes where all of them together then cost less, over and over until none has a better place; the closed houses' last
    let placed = new Map(),
        least = costs(placed)
    for (const isClosed of [false, true])
        for (let round = 0, before = Infinity; round < 6 && least < before; round++) {
            before = least
            for (const {id, weight} of order)
                if (closed.has(id) === isClosed)
                    for (const choice of fit.get(id)) {
                        if (choice.cost >= (placed.has(id) ? placed.get(id).cost : weight)) break
                        const next = placedWith(placed, id, choice),
                            cost = next ? costs(next) : Infinity
                        if (cost < least - 0.01) [placed, least] = [next, cost]
                    }
        }
    const marks = new Map(middles.map(({id, open, box}) => [id, open || !met(placed, id, [box]).length]))
    return Object.fromEntries(
        order.map(({id}) => {
            const its = placed.get(id)
            return [
                id,
                its ? {place: its.place, form: "full"} : {place: places.get(id)[0].place, form: marks.get(id) ? "small" : "out"}
            ]
        })
    )
}

/** The scale the places are worked out for: the steps go up and down from the one that shows the whole town. */
export const stepOf = (scale, whole) => whole * STEP ** Math.floor(Math.log(scale / whole) / Math.log(STEP) + 1e-6)

/** What it costs to leave a house's name out: one that is open stays longest, a landmark longest of all. What waits there does not count,
 *  or the names would move each time a number comes or goes; a house with no room for its name shows the number. */
export const weightOf = ({door, landmark}) => (door === "open" ? (landmark ? 1000 : 100) : landmark ? 10 : 9)

// ---- search ----

/** A text as it is compared: no case, no accents, and one kind of apostrophe. */
export const folded = text =>
    String(text || "")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[’‘`´]/g, "'")
        .toLowerCase()
        .trim()

/** The entries that have every word of the text in one of their names, the best first. An entry is {names, place, closed}: `place` is
 *  the district, which counts less than a name, and what is closed comes after what is open. */
export function found(entries, text) {
    const words = folded(text).split(/\s+/).filter(Boolean)
    if (!words.length) return []
    const worth = (name, word) => {
        const at = name.indexOf(word)
        if (at < 0) return 0
        if (at === 0) return name.length === word.length ? 5 : 4
        // at the start of another word of the name
        return new RegExp(`[^\\p{L}\\p{N}]${word.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")}`, "u").test(name) ? 3 : 1.5
    }
    const scored = entries.map((entry, order) => {
        const names = entry.names.map(folded).filter(Boolean),
            place = folded(entry.place)
        let score = 0
        for (const word of words) {
            const best = Math.max(0, ...names.map(name => worth(name, word)), place && worth(place, word) ? 1 : 0)
            if (!best) return null
            score += best
        }
        // a whole name typed as it is written comes before one that only has its words
        if (names.some(name => name.startsWith(words.join(" ")))) score += 1
        return {entry, score: score - (entry.closed ? 0.5 : 0), order}
    })
    return scored
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || a.order - b.order)
        .map(({entry}) => entry)
}

// ---- keys ----

const WAYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}

/** The place an arrow key leads to from one of `places` ({id, at}): the nearest that way, what is straight on before what is aside.
 *  Null where there is none, and for any other key. */
export function nextPlace(places, from, key) {
    const way = WAYS[key],
        here = places.find(({id}) => id === from)
    if (!way || !here) return null
    let best = null
    for (const place of places) {
        const [x, z] = [place.at[0] - here.at[0], place.at[1] - here.at[1]],
            along = x * way[0] + z * way[1],
            aside = Math.abs(x * way[1]) + Math.abs(z * way[0])
        if (place === here || along < 0.5 || aside > along * 2.5) continue
        const far = along + aside * 1.6
        if (!best || far < best.far) best = {place, far}
    }
    return best && best.place
}

// ---- baskets ----

/** What a basket shows on the map: {count, failed, unchosen, stale, parcels}, or null when nothing waits and nothing failed. Its parcels
 *  are those with something in them, those that could not be read and, once for all that wait for one, the choice they need (a facility):
 *  `unchosen` is what to choose, where there is no number to show. */
export function markOf(basket) {
    if (!basket) return null
    const all = basket.parcels || [],
        parcels = all.filter(({state, value}) => ((state === "ok" || state === "stale") && value > 0) || state === "failed"),
        missing = all.find(({state}) => state === "missing"),
        choice = missing && {...missing, label: missing.note || missing.label, note: ""}
    const count = parcels.reduce((sum, {state, value}) => sum + (state === "failed" ? 0 : value), 0),
        failed = !count && (parcels.length > 0 || basket.state === "failed")
    if (!count && !failed && !choice) return null
    return {
        count,
        failed,
        unchosen: choice && !count && !failed ? choice.label : "",
        stale: basket.state === "stale" || parcels.some(({state}) => state === "stale"),
        parcels: choice ? [...parcels, choice] : parcels
    }
}

/** The houses at which another number waits than before: {house, count}. */
export function changedCounts(before, after) {
    const counts = baskets => new Map((baskets || []).map(basket => [basket.house, markOf(basket)?.count || 0]))
    const [was, is] = [counts(before), counts(after)]
    return [...new Set([...was.keys(), ...is.keys()])]
        .map(house => ({house, count: is.get(house) || 0, was: was.get(house) || 0}))
        .filter(({count, was}) => count !== was)
        .map(({house, count}) => ({house, count}))
}
