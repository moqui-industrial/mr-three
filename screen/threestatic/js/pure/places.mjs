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
// What the town's page says of its places: which there are, where the person is, how far and which way each is, and where the names go in
// the window so that none lies over another. Metres of the layout: x east, z south. No page and no engine here.
import {beforeArch} from "./layout.mjs"
import {markOf} from "./map.mjs"

/** The things in the street with a name of their own, by their kind in the layout: what a card says of them. A board has what it says itself, is there
 *  while it has something to say, and is always among those that the Tab key comes to. */
export const THINGS = {
    "map-table": {title: "Map table", icon: "sym_o_map"},
    swallow: {
        title: "Brass Swallow",
        icon: "sym_o_signpost",
        text: "The little brass bird by the gate, who knows the way to every door."
    },
    ceiba: {
        title: "Hai Ikthiss",
        icon: "sym_o_nature",
        text: "The old ceiba that shades the reading desk. A good place to talk something over."
    },
    "job-board": {title: "Job board", icon: "sym_o_assignment", isBoard: true},
    "notice-board": {title: "Notice board", icon: "sym_o_campaign", isBoard: true},
    // it has the names of its meeting (meeting-doors.mjs), and no card
    "meeting-door": {title: "Meeting room", icon: "sym_o_meeting_room"}
}

/** A text without a language: the words of a key such as "Gate##Town", which has them so as they have another sense elsewhere. */
export const asWritten = text => text.replace(/##\w+$/, "")

/** The names of a house as the person wants them: both, its trade's or its app's. */
export const namesOf = ({title, appTitle}, how) =>
    how === "app" && appTitle ? [appTitle] : how === "trade" ? [title] : [title, appTitle].filter(Boolean)

/** Every place with a name: the houses that are there for this person, the closed works as one, and the things. Each is {id, kind
 *  ("house", "works" or "thing"), names, door, path, district, landmark, at, goal (where one stands to be there)}; a thing that is a
 *  board has `isBoard`. t translates; says(object) is whether a thing has something to say. */
export function placesOf(town, view, t = text => text, says = ({kind}) => !THINGS[kind].isBoard) {
    const wall = town.walls.find(({houses}) => houses.length),
        behind = wall ? view.houses.filter(({id, door}) => wall.houses.includes(id) && door !== "garden") : [],
        isShut = behind.length > 0 && behind.every(({door}) => door === "shuttered"),
        arch = isShut && wall.arches[0]
    const houses = view.houses
        .filter(({id, door}) => door !== "garden" && !(isShut && wall.houses.includes(id)))
        .map(house => {
            const {at, step, landmark} = town.houseOf(house.id)
            return {...house, kind: "house", names: namesOf(house, view.names), landmark: landmark || "", at, goal: step}
        })
    const works = arch
        ? [{id: "works", kind: "works", names: [t("The works")], door: "shuttered", district: "works", at: arch.at, goal: beforeArch(town, wall, arch)}] // prettier-ignore
        : []
    const things = town.objects
        .filter(object => THINGS[object.kind] && says(object))
        .map(({id, kind, at, goal = at, names = [t(THINGS[kind].title)]}) => ({id, kind: "thing", thing: kind, isBoard: !!THINGS[kind].isBoard, names, door: "none", at, goal})) // prettier-ignore
    return [...houses, ...works, ...things]
}

/** What is said of a door whose app is shut to the person, which may have a front that is there for all, else "". In the names, on the map, in a
 *  walk and to a screen reader it is the same, and in the directory (script/Town.js). */
export const doorWords = ({door, room}, t = text => text) =>
    door !== "shuttered" ? "" : room ? t("Its front is open to you") : t("Not open to you")

/** What waits at each house, by its id, for those that are open. */
export const marksOf = (baskets, view) => {
    const open = new Set(view.houses.filter(({door}) => door === "open").map(({id}) => id))
    return Object.fromEntries([...baskets].filter(({house}) => open.has(house)).map(basket => [basket.house, markOf(basket)]))
}

// ---- which way ----

/** The eight ways as they are said, from straight ahead round to the right. */
export const WAYS = [
    "ahead",
    "ahead to the right",
    "to the right",
    "behind to the right",
    "behind##Town",
    "behind to the left",
    "to the left",
    "ahead to the left"
]

/** How far a place is and which way, as the view looks: a yaw of 0 looks north, and what is ahead is up in the window. */
export function wayTo(from, yaw, to) {
    const [x, z] = [to[0] - from[0], to[1] - from[1]],
        metres = Math.hypot(x, z),
        right = x * Math.cos(yaw) - z * Math.sin(yaw),
        ahead = -x * Math.sin(yaw) - z * Math.cos(yaw)
    return {metres, way: WAYS[(Math.round(Math.atan2(right, ahead) / (Math.PI / 4)) + 8) % 8]}
}

/** A distance as one says it: to 5 metres near by, to 10 further off. */
export const saidMetres = metres =>
    metres < 3 ? 0 : metres < 40 ? Math.max(5, Math.round(metres / 5) * 5) : Math.round(metres / 10) * 10

/** The places nearest first, by the way from where the person stands to where one stands at them. */
export const nearestFirst = (places, at) =>
    places
        .map(place => ({place, far: Math.hypot(place.goal[0] - at[0], place.goal[1] - at[1])}))
        .sort((a, b) => a.far - b.far)
        .map(({place, far}) => ({...place, far}))

// ---- where the person is ----

/** Where one goes who goes to a district: its own anchor, else the spot on a street nearest to where its name stands. */
export function spotOf(town, district) {
    const anchor = town.anchors.find(({id}) => id === district)
    if (anchor) return anchor.at
    const {label} = town.districts.find(({id}) => id === district)
    let best = null
    for (const {line} of town.streets)
        for (let i = 1; i < line.length; i++) {
            const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
                [dx, dz] = [bx - ax, bz - az],
                part = Math.max(0, Math.min(1, ((label[0] - ax) * dx + (label[1] - az) * dz) / (dx * dx + dz * dz || 1))),
                at = [ax + dx * part, az + dz * part],
                far = Math.hypot(at[0] - label[0], at[1] - label[1])
            if (!best || far < best.far) best = {far, at}
        }
    return best.at
}

/** The place line: the town, the district, and the house or the street, each {id, texts, to} with `to` where it leads: a spot, a
 *  house's id, or null for where the person is. */
export function placeLine(town, view, {house, street, district}, places) {
    const titleOf = (list, id) => (list.find(item => item.id === id) || {}).title,
        gate = town.anchors.find(({id}) => id === "gate"),
        line = [{id: "town", texts: [view.title], to: gate ? gate.at : null}],
        place = places.find(({id}) => id === house),
        // on the square one is in its district, whichever door is nearest
        around = (place && place.district) || (view.districts.some(({id}) => id === street) ? street : district)
    if (around) line.push({id: "district", texts: [titleOf(view.districts, around)], to: spotOf(town, around)})
    if (place) line.push({id: "house", texts: place.names, to: null})
    else {
        const title = titleOf(town.streets, street) || titleOf(town.squares, street)
        // a square and its district have one name
        if (title && title !== titleOf(view.districts, around)) line.push({id: "street", texts: [title], to: null})
    }
    line[line.length - 1].to = null
    return line
}

// ---- the names in the window ----

/** Clear pixels between two names, and between a name and the edge. */
const APART = 5
const EDGE = 8
const isInside = ({x, y, width, height}, size) =>
    x >= EDGE && y >= EDGE && x + width <= size.width - EDGE && y + height <= size.height - EDGE
const meets = (a, b, apart = 0) =>
    a.x < b.x + b.width + apart && b.x < a.x + a.width + apart && a.y < b.y + b.height + apart && b.y < a.y + a.height + apart

/** Where a point of the town is in a window, by the camera's two matrices (column by column, as three.js has them): x and y in pixels, and
 *  how deep it lies before the camera, in metres; behind it that is less than 0. */
export function project([x, y, z], view, projection, {width, height}) {
    const by = (m, [a, b, c, d]) => [0, 1, 2, 3].map(row => m[row] * a + m[row + 4] * b + m[row + 8] * c + m[row + 12] * d),
        [a, b, , w] = by(projection, by(view, [x, y, z, 1]))
    return {x: ((a / w + 1) / 2) * width, y: ((1 - b / w) / 2) * height, deep: w}
}

/** How far off a place may be for its name to show in full, in metres: one that is closed is told only near by, a thing and what a mod names
 *  nearer still. */
const REACH = {open: 90, shuttered: 26, none: 26, thing: 14}

/** The pixels one number of a stop takes in its row (.m-three-stops), and the number of what waits in place of a dot, where a rem is 16. */
const STOP = 24
const WAITS = 24

/** The spots a name tries, in its own widths and heights from above its house: there, higher, or a little aside. */
const TRIES = [
    [0, 0],
    [0, -1.15],
    [-0.4, 0],
    [0.4, 0],
    [-0.4, -1.15],
    [0.4, -1.15]
]
/** And lower, on the house itself, where there is no room over its roof. */
const LOWER = [
    [0, 1.15],
    [-0.4, 1.15],
    [0.4, 1.15],
    [0, 2.3]
]
const SPOTS = [...TRIES, ...LOWER]

/**
 * Which names show and where. `items` are {id, x, y (the pixel above the house where its name stands), foot (the pixel of its door's height, down
 * to which a name may come), before (it is in the view: not behind the camera, nor hidden), far (metres from the person), door, kind, landmark, width,
 * height, waits (a number to show where the name has no room), stops (how many numbers of the chosen paths stand with it), here (the person is at
 * it), asked (it has the focus or the pointer), over ({right, top}: how far its numbers stand out)}. `covers` are what lies over the town. `was` is
 * the last answer: a name that shows keeps its place as long as it can, so names do not flicker while one walks. `text` is how large the
 * person's text is, 1 where a rem is 16 pixels: the numbers grow with it.
 *
 * Returns {id: {form, x, y, at}}: "full" with the middle of its lower edge, "dot" with its middle, "stops" with the middle of the dot that its
 * numbers stand before, or "out". No two meet, none lies under a cover, and `most` names show in full. The one that is asked for always
 * shows. What is open comes before what is closed, which has the room that is left. A stop of a chosen path is told from as far as a landmark,
 * whatever its door, and keeps its numbers where its name has no room; but the name of the nearest house goes before those of all stops.
 */
export function arrange(items, size, {covers = [], most = 8, was = {}, text = 1} = {}) {
    const placed = [],
        out = Object.fromEntries(items.map(({id}) => [id, {form: "out", x: 0, y: 0}]))
    const isFree = room => isInside(room, size) && ![...covers, ...placed].some(one => meets(room, one, APART))
    const roomOf = ({x, y, width, height, over = {right: 0, top: 0}}, [aside, up]) => ({
        x: x - width / 2 + aside * width,
        y: y - height + up * height - over.top,
        width: width + over.right,
        height: height + over.top
    })
    const reachOf = ({kind, door, stops}) =>
        stops ? REACH.open : REACH[kind === "thing" || kind === "mod" ? "thing" : door] || 0
    const nearest =
        items.some(({stops}) => stops) &&
        items
            .filter(item => item.before && item.kind === "house" && item.door !== "none" && item.far <= reachOf(item))
            .reduce((best, item) => (best && best.far <= item.far ? best : item), null)
    // the house the person stands at comes first, then what is near; what is known from afar and what waits count as nearer
    const worth = item => {
        const {id, far, landmark, waits, stops, here, asked} = item
        if (asked || here || item === nearest) return asked ? -3 : here ? -2 : -1
        return far * (landmark || stops ? 0.7 : 1) * (waits ? 0.8 : 1) * (was[id] && was[id].form === "full" ? 0.75 : 1)
    }
    // a house with nothing behind its door is told by the place line; its name need not be in the way
    const isWanted = ({asked, here, before, door}) => asked || (here && before && door !== "none")
    // a house so near that its roof is out of the window keeps its name at the edge, over its own walls
    const heldTop = ({x, y, foot = -Infinity}, height) => {
        const top = EDGE + height
        return y < top && top <= foot && x > 0 && x < size.width ? top : y
    }
    const order = [...items].sort((a, b) => worth(a) - worth(b))
    let shown = 0
    const name = item => {
        const wanted = isWanted(item)
        if (!wanted && (item.far > reachOf(item) || shown >= most)) return
        const {right, top} = item.over || {right: 0, top: 0},
            half = item.width / 2,
            aside = x => Math.min(size.width - EDGE - half - right, Math.max(EDGE + half, x)),
            held = {...item, y: heldTop(item, item.height + top)}
        if (held.y !== item.y) held.x = aside(item.x)
        if (wanted) {
            const [x, y] = item.before ? [item.x, item.y] : [size.width / 2, size.height / 2]
            held.x = aside(x)
            held.y = Math.min(size.height - EDGE, Math.max(EDGE + item.height + top, y))
        }
        const last = SPOTS[(was[item.id] || {}).at],
            tries = [last, ...SPOTS].filter(Boolean),
            isOnHouse = one => !LOWER.includes(one) || held.y + one[1] * item.height <= item.foot
        let spot = tries.find(one => isOnHouse(one) && isFree(roomOf(held, one))),
            room = spot && roomOf(held, spot)
        if (!room && wanted) room = clearOf(roomOf(held, [0, 0]), covers, placed, size)
        if (!room && item.asked) room = roomOf(held, [0, 0])
        if (!room) return
        placed.push(room)
        shown++
        out[item.id] = {form: "full", x: room.x + half, y: room.y + room.height, at: spot ? SPOTS.indexOf(spot) : 0}
    }
    // what is left of an open house whose name has no room: its number, or a dot. Before it are the numbers of a stop, over their spot or
    // under it where another name is; where the house is not open they have no dot, and its middle is the end of their row
    const dot = (item, stops = 0) => {
        if (out[item.id].form !== "out") return
        const side = item.door !== "open" ? 0 : item.waits ? WAITS * text : 12,
            row = stops * STOP * text,
            [width, height] = [row + side, row ? STOP * text : side],
            top = heldTop(item, height) - height,
            rooms = (row ? [0, -1, 1] : [0]).map(up => ({x: item.x - width / 2, y: top + up * (height + APART), width, height})),
            room = rooms.find(isFree)
        if (!room) return
        placed.push(room)
        out[item.id] = {form: row ? "stops" : "dot", x: room.x + row + side / 2, y: room.y + height / 2}
    }
    const isShut = item => item.door === "shuttered" && !item.stops && item !== nearest,
        others = order.filter(item => item.before && !isWanted(item))
    order.filter(isWanted).forEach(name)
    for (const item of others.filter(one => !isShut(one))) {
        name(item)
        // the numbers of a stop go before the name of a house that is no stop
        if (item.stops) dot(item, item.stops)
    }
    // a stop whose numbers have no room either is marked as any other house
    for (const item of order.filter(({before, door}) => before && door === "open")) dot(item)
    others.filter(isShut).forEach(name)
    return out
}

/** The spots of a name in a room, in its own widths aside and heights up: over its station, on one that is high, or higher on a longer stem. */
const STEMMED = [0, -1.2, 1].flatMap(up => [0, -0.2, 0.2, -0.4, 0.4].map(aside => [aside, up]))
/** So many pixels about the middle of what stands in a room are left to the pointer that means it. */
const BODY = 14

/**
 * The same in a room, all of which is before the camera, and where things stand so close that a name moved to where there is room would be
 * over another. So every station has its dot or its number first, those where something waits before the others, and a name stands over its own
 * station or not at all: clear of the dots of the others, of their middles (`body`, a pixel) where a `finger` has to find them, and of the `person`, a rectangle. Only the one that is asked for shows
 * wherever there is room, and one that is `kept`, too. A door and a character have no dot.
 *
 * Returns {id: {form, x, y, at, stem}}: `stem` is how far from the middle of the name its stem stands and how much longer it is, in pixels, null
 * where it stands on nothing.
 */
export function arrangeInside(items, size, {covers = [], person = null, finger = false, most = 8, was = {}, text = 1} = {}) {
    const out = Object.fromEntries(items.map(({id}) => [id, {form: "out", x: 0, y: 0}])),
        dots = new Map(),
        names = [],
        inTheWay = person ? [...covers, person] : covers,
        around = ({x, y}, side) => ({x: x - side / 2, y: y - side / 2, width: side, height: side}),
        isFree = (room, others, apart = APART) => isInside(room, size) && !others.some(one => meets(room, one, apart))
    // doors lead on, so they come before what is as far; a character has the room that is left
    const worth = ({id, kind, far, waits, here, asked}) =>
        asked ? -2 : here ? -1 : (kind === "character" ? 100 : 0) + far * (kind === "door" ? 0.6 : 1) * (waits ? 0.8 : 1) * (was[id] && was[id].form === "full" ? 0.75 : 1) // prettier-ignore
    const order = [...items].sort((a, b) => worth(a) - worth(b)),
        stations = order.filter(({kind}) => kind === "station"),
        bodies = items.filter(({body}) => finger && body).map(({id, body}) => ({id, ...around(body, BODY)})),
        bodiesBut = id => bodies.filter(one => one.id !== id)
    for (const {id, x, y, waits} of [...stations.filter(({waits}) => waits), ...stations.filter(({waits}) => !waits)]) {
        const side = waits ? WAITS * text : 12,
            // a little aside where another is, and over it or before the person where there is no other room
            spots = [0, -0.6, 0.6, -1.1, 1.1, -1.6, 1.6].flatMap(part =>
                [-0.5, 0.5].map(up => ({x: x + part * side, y: y + up * side}))
            ),
            find = others => spots.find(spot => isFree(around(spot, side), [...others, ...dots.values()], 1)),
            spot = find([...inTheWay, ...bodiesBut(id)]) || find(covers)
        if (!spot) continue
        dots.set(id, around(spot, side))
        out[id] = {form: "dot", ...spot}
    }
    for (const item of order) {
        const {id, x, y, width, height, body, asked, kept} = item
        if (names.length >= most && !asked && !kept) continue
        const roomAt = ([aside, up]) => ({x: x + (aside - 0.5) * width, y: y - (1 + up) * height, width, height}),
            others = [...inTheWay, ...names, ...[...dots].filter(([one]) => one !== id).map(([, room]) => room), ...bodiesBut(id)], // prettier-ignore
            // on its upper half, and a longer stem goes before nobody
            isItsOwn = up => (up < 0 ? body && y - up * height <= body.y : !up || !person || !meets({x, y: y - up * height, width: 0, height: up * height}, person)), // prettier-ignore
            last = STEMMED[(was[id] || {}).at],
            spot = [last, ...STEMMED].find(one => one && isItsOwn(one[1]) && isFree(roomAt(one), others))
        let room = spot ? roomAt(spot) : null
        if (!room && (asked || kept)) room = clearOf(roomAt([0, 0]), inTheWay, names, size)
        if (!room && asked) room = within(roomAt([0, 0]), size)
        if (!room) continue
        names.push(room)
        dots.delete(id)
        out[id] = {
            form: "full",
            x: room.x + width / 2,
            y: room.y + height,
            at: spot && STEMMED.indexOf(spot),
            stem: spot && spot[1] >= 0 ? [-spot[0] * width, spot[1] * height] : null
        }
    }
    return out
}
/** A rectangle moved into the window. */
const within = ({x, y, width, height}, size) => ({
    x: Math.min(size.width - EDGE - width, Math.max(EDGE, x)),
    y: Math.min(size.height - EDGE - height, Math.max(EDGE, y)),
    width,
    height
})

/** The nearest room beside what is in the way, or null. */
function clearOf(room, covers, placed, size) {
    const all = [...covers, ...placed],
        isFree = one => isInside(one, size) && !all.some(other => meets(one, other, APART))
    return (
        all
            .flatMap(({x, y, width, height}) => [
                {...room, y: y + height + APART + 1},
                {...room, y: y - APART - 1 - room.height},
                {...room, x: x + width + APART + 1},
                {...room, x: x - APART - 1 - room.width}
            ])
            .filter(isFree)
            .sort((a, b) => Math.hypot(a.x - room.x, a.y - room.y) - Math.hypot(b.x - room.x, b.y - room.y))[0] || null
    )
}
