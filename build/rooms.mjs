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
// Furnishes the rooms that nobody has furnished by hand: from what a house's room is to hold, build/rooms/<house>.json, it makes the layout
// mod/millrace/world/<house>.json, an ordinary one (screen/threestatic/js/pure/room.mjs has its format), on the shared floors of
// plan/design-world.md §3:
//     node build/rooms.mjs            write the layouts
//     node build/rooms.mjs --check    fail where a layout is not what its file gives
//     node build/rooms.mjs --mod <mod directory> [--check]    the same for the rooms of a mod in any component (docs/Mods.md): from build/<house>.json in
//                                     that directory to world/<house>.json there, for the houses of its mod.json
// test/client/Rooms.spec.js compares the two in the test browser, which is why Node is asked for only at the end. A layout is changed in
// its file here, never by hand; a room that needs a hand's own placing has a layout and no file here.
//
// What such a file says (the house's app, title and emblem are the plan's, exterior.json):
//   trade       the style of the room and its furniture (pure/trade-styles.mjs)
//   front       for a house with a front office, 16 × 15 m; a staff house without one is 16 × 12 m:
//                 {title?, station: {id, title, on?}, counters: [{id, app, path?}]}: the counter for who comes from the street
//   back        the title of the staff's room; "Staff room" without it
//   floor       what lies on its floor beside the carpet of its trade, as a layout has it (room-shell.mjs), in the room's own metres
//   stations    in the order the work goes, which is how they stand, clockwise from the left of the entrance. Each
//                 {id, title, build, screens, create?, acts?, on?, wide?, readings?}: build one of desk, counter, table, bench, lectern, wallboard,
//                 cabinet, shelf, rack and hearth (pure/fittings-trades.mjs); on up to three small things of pure/props.mjs; wide its width
//                 where that of its kind does not do, or a fitting that a mod brings, <mod>.<name>, which has shape (one of SHAPES of pure/room.mjs), wide
//                 and deep here, in metres, and no readings; screens and create as in a layout: true has room for two forms, so three are named
//     readings    [{reading, kind, look, id?, late?, size?}], from left to right on it: late where it can say that some are overdue, for the
//                 room of its tag; size, [wide, high, deep] in metres, of a look that a mod brings (<mod>.<look>), which is not known here
//   bay         a secured corner for one station more: {id, title, build, screens, ...}
//   home        {title?, build?, on?, screens?, readings?}: the desk in the middle, with the app's Home, or what else it opens with
//   motion      {station, build, at?}: what moves by itself (pure/motions.mjs, or <mod>.<name> of a mod), at the back of that station, or where `at` has it, as a
//               layout says: for a large one, which needs an end of the station to itself
//   character   {id, title, build, station}: in its place, one of pure/cast.mjs, or one that a mod brings (<mod>.<name>)
//   slot        true for a staff house with ground for a station of a mod (script/ModPatch.js), between its desk and the wall on the right
//   hangs, stands   what is on the walls and in the corners, where the trade's own do not do
// A venue with rows of seats has a file too, build/venues/<venue>.json, for mod/venues/<venue>/room.json: a layout as any other, and in it
//   rows        {zone, build, count, seats, from, pitch, aisle, arc?, deep, plaque}: `count` rows from the front, all of so many `seats` or each of
//               its own number, in half on each side of an `aisle` (metres). Straight ones lie before `from`, the middle of the first, benches of one
//               build a half; with an arc, [radius of the first, degrees], they are parts of rings about `from`, open to the north, a seat each. pitch: metres
//               from seat to seat, of straight rows, and from row to row; deep: of a seat; plaque: how large one is. The seats are taken from the
//               front, and in a row from the aisle
// The index cabinet and the settings cupboard stand at the right-hand wall of each room, with "settings": false for an app that has none.
import {NEAR, cameraOf, curveOf} from "../screen/threestatic/js/pure/camera.mjs"
import {CAST} from "../screen/threestatic/js/pure/cast.mjs"
import {wideOf} from "../screen/threestatic/js/pure/dressing.mjs"
import {buildFitting} from "../screen/threestatic/js/pure/fittings.mjs"
import {LOOKS} from "../screen/threestatic/js/pure/looks.mjs"
import {MOTIONS} from "../screen/threestatic/js/pure/motions.mjs"
import {isProp} from "../screen/threestatic/js/pure/props.mjs"
import {reachFrom} from "../screen/threestatic/js/pure/layout.mjs"
import {loadOutside} from "../screen/threestatic/js/pure/outside.mjs"
import {SHAPES, readRoom, roomGrid} from "../screen/threestatic/js/pure/room.mjs"
import {checkRoom} from "../screen/threestatic/js/pure/room-check.mjs"
import {buildFloor} from "../screen/threestatic/js/pure/room-shell.mjs"
import {TRADES} from "../screen/threestatic/js/pure/trade-styles.mjs"

export const GROUPS = "build/rooms/"
export const WORLD = "mod/millrace/world/"
export const SEATED = "build/venues/"
export const VENUES = "mod/venues/"
/** As many as a call holds. */
const MOST_PEOPLE = 50

/** The ground for a mod's station: wherever it stands there, one gets to all else (test/client/ModTown.spec.js). */
const SLOT = {id: "floor", zone: "back", area: [10.2, 2.8, 3, 2.2], takes: ["station", "character"], most: 1}

/** By build: the shape it has from afar, and its width and depth. */
const BUILDS = {
    desk: ["desk", 2.2, 1.2],
    counter: ["desk", 2.6, 1.2],
    table: ["table", 2.8, 1.4],
    bench: ["table", 2.6, 1.2],
    lectern: ["lectern", 2, 1.2],
    wallboard: ["board", 2.4, 1.15],
    cabinet: ["cabinet", 2, 1.15],
    shelf: ["shelf", 2.4, 1.15],
    rack: ["rack", 2.8, 1.35],
    hearth: ["hearth", 2.4, 1.25]
}
/** What stands in the corners, with its size, and the shape of each. */
const STANDS = {plant: [0.8, 0.8], barrels: [1.7, 0.9], sacks: [2.2, 1], crates: [1.15, 1.15], globe: [0.95, 0.95]}
/** By piece of the walls: how high it hangs, and what else it is told. */
const HANGS = {
    ...{
        window: [1.55, {size: [1.05, 0.9]}],
        picture: [1.55],
        shelf: [1.7],
        banner: [1.3],
        hooks: [1.85],
        coil: [1.75],
        tools: [1.45]
    },
    ...{drawings: [1.5], gauges: [1.55], pipes: [1.55], clock: [1.75], lamp: [2.05]},
    ...{shaft: [1.75], ladder: [1.75], pots: [1.6], keyboard: [1.45], frames: [1.45], rules: [1.5], houses: [1.7], stars: [1.45]}
}
const wideFor = piece => wideOf({piece, ...HANGS[piece][1]})
const WIDE = 16,
    /** How deep a staff house is, and the back of one with a front. */
    DEEP = {staff: 12, paired: 11},
    BAY = [4.6, 3.4],
    /** The widest that stands in a bay with room to pass, how many small things stand on a piece, and how many forms begin on it. */
    IN_BAY = 3,
    MOST = 3,
    GAP = 0.35
const round = value => +value.toFixed(3)

/** The stretches of the walls that stations stand along: how much there is of each, and where it begins, in walking order. */
function wallsOf(deep, hasBay) {
    return [
        // up the west wall, then along the north, then down the east to the index cabinet
        {side: "west", face: "east", from: deep - 0.7, to: 2.3, at: (along, depth) => [depth / 2 + 0.05, along]},
        {side: "north", face: "south", from: 2.6, to: hasBay ? WIDE - BAY[0] - 0.45 : 13.4, at: (along, depth) => [along, depth / 2 + 0.05]}, // prettier-ignore
        {side: "east", face: "west", from: hasBay ? BAY[1] + 0.45 : 2.3, to: deep - 5.25, at: (along, depth) => [WIDE - depth / 2 - 0.05, along]} // prettier-ignore
    ]
}
const longOf = ({from, to}) => Math.max(0, Math.abs(to - from))
const needOf = widths => widths.reduce((sum, wide) => sum + wide, 0) + GAP * Math.max(0, widths.length - 1)

/** How many of the stations stand along each wall, in their order: as evenly as their widths let them. */
function sharesOf(widths, walls, say) {
    let best = null
    for (let first = 0; first <= widths.length; first++)
        for (let second = first; second <= widths.length; second++) {
            const parts = [widths.slice(0, first), widths.slice(first, second), widths.slice(second)],
                full = parts.map((part, at) => (part.length ? needOf(part) / (longOf(walls[at]) || 0.01) : 0))
            if (full.some(share => share > 1)) continue
            // the emptiest and the fullest wall are as near to each other as can be
            const score = Math.max(...full) - Math.min(...full) / 2
            if (!best || score < best.score) best = {score, parts: [first, second - first, widths.length - second]}
        }
    if (!best) throw new Error(say("its stations do not fit along the walls: take narrower ones, or fewer"))
    return best.parts
}
/** Where things of these widths stand along a wall, spread over it. */
function spread(widths, {from, to}) {
    const way = Math.sign(to - from),
        gap = (longOf({from, to}) - widths.reduce((sum, wide) => sum + wide, 0)) / (widths.length + 1)
    let at = from
    return widths.map(wide => {
        at += way * (gap + wide / 2)
        const middle = at
        at += (way * wide) / 2
        return round(middle)
    })
}

/** The marks of a station from left to right on the ground it has for them, and the frame of its fitting. */
function marksOf(station, {readings = [], create}, trade, say) {
    const {shape, size, face, build, on} = station,
        isAcross = face === "south" || face === "north",
        [width, depth] = isAcross ? size : [size[1], size[0]],
        {marks, top} = buildFitting({...{shape, build, on, create}, id: station.id, width, depth}, null, trade)
    if (!readings.length) return {top, decorations: []}
    const looks = readings.map(({kind, look, reading, size: own}) => {
            const found = LOOKS[kind]?.[look] || (own?.length === 3 && isOfMod(look) ? {size: own} : null)
            if (!found) throw new Error(say(`${station.id}: ${reading} has no look ${look} of the kind ${kind}`))
            return found
        }),
        // a tag hangs at the right of what can be late
        wide = looks.map(({size: [w]}, at) => w + (readings[at].late ? 0.38 : 0)),
        free = marks.wide - wide.reduce((sum, w) => sum + w, 0)
    if (free < 0) throw new Error(say(`${station.id}: its readings need ${round(-free)} m more than it has`))
    const gap = Math.min(0.3, free / (readings.length + 1))
    let x = marks.at[0] - marks.wide / 2 + (marks.wide - (marks.wide - free + gap * (readings.length - 1))) / 2
    const decorations = readings.map(({reading, kind, look, id = reading}, at) => {
        const [w, , d] = looks[at].size,
            place = [round(x + w / 2), round(marks.at[1]), round(marks.at[2] + 0.3 - d / 2)]
        x += wide[at] + gap
        return {id, station: station.id, kind, look, reading, at: place}
    })
    return {top, decorations}
}

/** What hangs on one wall, in the parts of it that nothing tall stands before: a lamp after every two pieces. */
function hung(zone, wall, stretches, pieces, first = 0) {
    const out = []
    let next = first
    for (const [from, to] of stretches) {
        const row = []
        let free = to - from
        for (let count = 0; count < 12; count++) {
            const piece = count % 3 === 1 ? "lamp" : pieces[next % pieces.length],
                wide = wideFor(piece)
            if (wide + 0.5 > free) break
            if (piece !== "lamp") next++
            row.push(piece)
            free -= wide + 0.5
        }
        const gap = (free + 0.5 * row.length) / (row.length + 1)
        let at = from
        for (const piece of row) {
            const [high, more] = HANGS[piece],
                wide = wideFor(piece)
            at += gap + wide / 2
            out.push({zone, wall, piece, at: [round(at), high], ...more, ...(piece === "picture" ? {look: (first + out.length) % 3} : {}), ...(piece === "shelf" ? {count: 5, first: next} : {})}) // prettier-ignore
            at += wide / 2
        }
    }
    return out
}
/** What is left of a stretch without these parts of it. */
const without = (stretch, taken) =>
    taken.reduce(
        (parts, [from, to]) =>
            parts.flatMap(([a, b]) => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]].filter(([c, d]) => d - c > 0.6))), // prettier-ignore
        [stretch]
    )

/** What a mod defines in the browser has its name before it, <mod>.<name>, and is not known here. */
const isOfMod = name => String(name).includes(".")

/** The shape, the width and the depth of what stands at a station. */
const groundOf = ({build, shape, wide, deep}) => BUILDS[build] || [shape, wide, deep]
/** What is wrong with a station whose furniture is none of BUILDS: that of a mod is as its file says it, and where a reading has its place on it
 *  nobody can say here. */
const furnitureOf = ({id, build, shape, wide, deep, readings = []}) =>
    !isOfMod(build)
        ? [`${id}: there is no furniture ${build}`]
        : [
              ...(Object.hasOwn(SHAPES, shape) && wide > 0 && deep > 0 ? [] : [`${id}: ${build} is a mod's, which needs its shape, wide and deep here`]), // prettier-ignore
              ...(readings.length ? [`${id}: no reading has a place on ${build}, which is a mod's`] : [])
          ]

/** What a file asks for that there is not, or that has no room, each with the station it is of. */
function faultsOf({trade, front, stations, bay, home, motion, character, hangs = [], stands = []}) {
    const all = [front?.station, ...stations, bay && {...bay, isBay: true}, {id: "home", ...home}].filter(Boolean)
    return [
        ...(TRADES[trade] ? [] : [`there is no trade ${trade}`]),
        ...all.flatMap(({id, build, wide, on = [], create, isBay, ...one}) => [
            ...(build && !BUILDS[build] ? furnitureOf({...one, id, build, wide}) : []),
            ...on.filter(name => !isProp(name)).map(name => `${id}: there is nothing small called ${name}`),
            ...(on.length > MOST ? [`${id}: ${on.length} small things are to stand on it, and ${MOST} have room`] : []),
            ...(create?.length > MOST ? [`${id}: ${create.length} forms are to begin on it, and ${MOST} have room`] : []),
            ...(isBay && wide > IN_BAY ? [`${id}: it is ${wide} m wide, and a bay has room for ${IN_BAY}`] : [])
        ]),
        ...hangs.filter(name => !HANGS[name]).map(name => `nothing that hangs is called ${name}`),
        ...stands.filter(name => !STANDS[name]).map(name => `nothing that stands about is called ${name}`),
        ...(motion && !MOTIONS[motion.build] && !isOfMod(motion.build)
            ? [`${motion.station}: nothing that moves is called ${motion.build}`]
            : []),
        ...(character && !CAST[character.build] && !isOfMod(character.build)
            ? [`${character.id}: there is no character ${character.build}`]
            : []),
        // how high what a mod builds is nobody can say here
        ...all
            .filter(({build}) => isOfMod(build))
            .flatMap(({id, build}) => [
                ...(character?.station === id ? [`${character.id}: nobody can stand on ${build}, which is a mod's`] : []),
                ...(motion?.station === id && !motion.at ? [`${id}: a motion on ${build}, which is a mod's, needs its at`] : [])
            ]),
        ...(motion && character ? [`${motion.station}: a motion has the place of the character ${character.id}`] : [])
    ]
}

/** The layout of a house's room. house: its entry in exterior.json; group: its file here. */
export function furnish(house, group) {
    const {id: space, app, title, emblem} = house,
        {trade, front, bay, home = {}, motion, character, settings = true} = group,
        say = text => `${space}: ${text}`,
        style = {...TRADES[trade], ...Object.fromEntries(["hangs", "stands"].filter(name => group[name]).map(name => [name, group[name]]))}, // prettier-ignore
        deep = front ? DEEP.paired : DEEP.staff,
        whole = front ? 15 : deep,
        walls = wallsOf(deep, !!bay),
        middle = [9, round(deep * 0.53)]
    const wrong = faultsOf(group)
    if (wrong.length) throw new Error(say(wrong.join("; ")))
    const placed = (one, at, face, zone = "back", [w, d] = []) => {
        const [shape, wide, depth] = groundOf(one)
        const [along, out] = [w || one.wide || wide, d || depth],
            size = face === "south" ? [along, out] : [out, along]
        const {id, title: name, build, screens = [], create, acts, on} = one
        return {...{id}, ...(one.kind ? {kind: one.kind} : {}), zone, title: name, shape, build, at, size, face, screens, ...(create ? {create} : {}), ...(acts ? {acts} : {}), ...(on ? {on} : {})} // prettier-ignore
    }
    const stations = [],
        given = new Map() // by station: what its file says
    const add = (station, told = {}) => {
        stations.push(station)
        given.set(station.id, told)
        return station
    }

    if (front)
        add({
            ...{id: front.station.id, kind: "counter", zone: "front", title: front.station.title, shape: "desk", build: "window"},
            ...{at: [3.4, whole - 2.7], size: [4, 1], face: "south", screens: []},
            ...(front.station.on ? {on: front.station.on} : {})
        })
    const widths = group.stations.map(one => one.wide || groundOf(one)[1]),
        shares = sharesOf(widths, walls, say)
    let first = 0
    shares.forEach((count, at) => {
        const row = group.stations.slice(first, first + count),
            places = spread(widths.slice(first, first + count), walls[at])
        row.forEach((one, index) => {
            const depth = groundOf(one)[2]
            add(placed(one, walls[at].at(places[index], depth).map(round), walls[at].face), one)
        })
        first += count
    })
    add(placed({build: "desk", title: "Home desk", screens: ["Home"], ...home, id: "home", kind: "home"}, middle, "south", "back", [home.wide || 2.4, home.deep || 1.2]), home) // prettier-ignore
    const aside = [WIDE - 0.65, round(deep - (settings ? 3.65 : 2.6))]
    add({id: "index", kind: "index", zone: "back", title: "Index cabinet", shape: "cabinet", build: "index", at: aside, size: [1, 2.6], face: "west", screens: []}) // prettier-ignore
    if (settings) add({id: "settings", kind: "settings", zone: "back", title: "Settings cupboard", shape: "cabinet", build: "cupboard", at: [WIDE - 0.5, round(deep - 1.4)], size: [0.8, 1.2], face: "west", screens: ["Settings"]}) // prettier-ignore
    if (bay) add(placed(bay, [WIDE - BAY[0] / 2, groundOf(bay)[2] / 2 + 0.05], "south", bay.id, [bay.wide || 2.8]), bay) // prettier-ignore

    // what stands on them
    const decorations = [],
        tops = {}
    for (const station of stations) {
        const {build} = station
        if (!BUILDS[build] && build !== "window") continue
        const {top, decorations: marks} = marksOf(station, given.get(station.id), trade, say)
        tops[station.id] = top
        decorations.push(...marks)
    }
    const topOf = ({station}, what) => {
        if (!tops[station]) throw new Error(say(`${what}: there is no station ${station} with room for it`))
        return tops[station].map(round)
    }

    // the corners, and what one waits on
    const furniture = [{zone: "back", shape: "seat", build: "chair", at: [middle[0], round(middle[1] - (home.deep || 1.2) / 2 - 0.45)], size: [0.7, 0.7], face: "south"}] // prettier-ignore
    if (front) furniture.push({zone: "front", shape: "seat", build: "settle", at: [12.9, whole - 3.35], size: [2.4, 0.8], face: "south"}) // prettier-ignore
    const corners = [
        ["back", 0.15, 0.15, 1, 1],
        ...(bay ? [] : [["back", WIDE - 0.15, 0.15, -1, 1]]),
        ...(front ? [["front", WIDE - 0.15, whole - 3.75, -1, 1], ["front", 0.15, whole - 0.15, 1, -1]] : []) // prettier-ignore
    ]
    corners.forEach(([zone, x, z, right, down], at) => {
        // the front has a plant, as before a bank
        const build = zone === "front" ? "plant" : style.stands[at % style.stands.length],
            [w, d] = STANDS[build]
        furniture.push({zone, shape: "crate", build, at: [round(x + (right * w) / 2), round(z + (down * d) / 2)], size: [w, d], face: "south"}) // prettier-ignore
    })

    // the walls: nothing hangs behind what is as high as a person
    const isTall = ({shape}) => SHAPES[shape] > 1.5,
        behind = (face, axis) =>
            stations
                .filter(station => station.zone !== "front" && station.face === face && isTall(station))
                .map(({at, size}) => [at[axis] - size[axis] / 2 - 0.1, at[axis] + size[axis] / 2 + 0.1])
    const sign = without([0.6, WIDE - 0.6], [...behind("south", 0), ...(bay ? [[WIDE - BAY[0] - 0.2, WIDE]] : [])]),
        // the sign of the house over its Home, or as near to it as there is room
        over = sign
            .filter(([from, to]) => to - from > 1.3)
            .map(([from, to]) => Math.max(from + 0.65, Math.min(to - 0.65, middle[0])))
            .sort((a, b) => Math.abs(a - middle[0]) - Math.abs(b - middle[0]))[0],
        {hangs} = style
    const dressing = [
        ...hung("back", "west", without([0.4, deep - 0.3], behind("east", 1)), hangs),
        ...hung("back", "north", without([0.6, WIDE - 0.6], [...behind("south", 0), ...(over ? [[over - 0.65, over + 0.65]] : []), ...(bay ? [[WIDE - BAY[0] - 0.2, WIDE]] : [])]), hangs, 1), // prettier-ignore
        ...(over ? [{zone: "back", wall: "north", piece: "emblem", emblem, at: [round(over), 2.05], size: 0.9}] : []),
        ...hung("back", "east", without([bay ? BAY[1] + 0.3 : 0.4, deep - 0.3], behind("west", 1)), hangs, 2),
        ...(front
            ? ["west", "east"].map(wall => ({zone: "front", wall, piece: "window", at: [whole - 2, 1.55], size: [1.1, 0.9]}))
            : [])
    ]

    const door = front ? [9.6, whole] : [9, whole]
    const layout = {
        ...{space, kind: "interior", version: 1, of: app, title, trade, size: [WIDE, whole]},
        zones: [
            ...(front ? [{id: "front", title: front.title || "Front office", access: "front", area: [0, deep, WIDE, 4]}] : []),
            {id: "back", title: group.back || "Staff room", access: "back", area: [0, 0, WIDE, deep], ...(style.carpet || group.floor ? {floor: {...(style.carpet ? {carpet: [middle[0], middle[1] + 0.1, 5.4, 4.2]} : {}), ...group.floor}} : {})}, // prettier-ignore
            ...(bay ? [{id: bay.id, title: bay.title, access: "bay", area: [WIDE - BAY[0], 0, ...BAY]}] : [])
        ],
        clear: [
            ...(front ? [{zone: "front", area: [5.6, whole - 2.4, 9.6, 2.2]}] : []),
            {zone: "back", area: [3.2, 3.2, 3.4, deep - 3.8]},
            {zone: "back", area: [3.2, round(deep - 2.9), 10.6, 2.3]}
        ],
        partitions: [
            ...(front ? [{kind: "glass", line: [[0, deep], [8.4, deep]]}, {kind: "solid", line: [[8.4, deep], [WIDE, deep]]}] : []), // prettier-ignore
            ...(bay ? [{kind: "solid", line: [[WIDE - BAY[0], BAY[1]], [WIDE, BAY[1]]]}, {kind: "grille", line: [[WIDE - BAY[0], 0], [WIDE - BAY[0], BAY[1]]]}] : []) // prettier-ignore
        ],
        portals: [
            {id: "street", from: front ? "front" : "back", to: "exterior", at: door},
            ...(front ? [{id: "staff", title: group.back || "Staff room", from: "front", to: "back", at: [7.6, deep]}] : []),
            ...(bay ? [{id: bay.id, title: bay.title, from: "back", to: bay.id, at: [WIDE - BAY[0], 2.3]}] : [])
        ],
        anchors: [{id: "entry", at: [door[0], round(whole - 1.2)], face: "north"}],
        stations,
        furniture,
        dressing,
        lights: [
            {zone: "back", at: [3, 3.2, round(deep * 0.62)], reach: 6.5},
            {zone: "back", at: [9, 3.4, 3.3], reach: 7},
            {zone: "back", at: [13, 3.2, round(deep * 0.6)], reach: 6.5, strength: 0.8},
            ...(front ? [{zone: "front", at: [6.4, 3.3, whole - 1.8], reach: 7}] : [])
        ],
        decorations,
        characters: [],
        ...(group.slot ? {slots: [SLOT]} : {}),
        ...(motion ? {motion: {...motion, at: motion.at || topOf(motion, "the motion")}} : {}),
        counters: (front?.counters || []).map(({id, ...counter}) => ({id, station: front.station.id, ...counter}))
    }
    if (character) {
        const {at: [x, z], face, zone} = stations.find(({id}) => id === character.station) || {at: [0, 0]}, // prettier-ignore
            [right, up, out] = topOf(character, character.id),
            // the frame of the station it stands on, in the room
            turned = {south: [right, out], east: [out, -right], west: [-out, right], north: [-right, -out]}[face]
        layout.characters.push({...character, zone, at: [round(x + turned[0]), up, round(z + turned[1])], turn: {south: 0, east: 90, west: -90, north: 180}[face]}) // prettier-ignore
    }
    const faults = checkRoom(layout)
    if (faults.length) throw new Error(say(faults.join("; ")))
    return layout
}

/** The layout of a venue with its rows: what they stand on is furniture, and each seat a place for a plaque, in the order in which they are taken. */
export function seated({rows, ...layout}) {
    const {zone, build, count, seats, from, pitch, aisle, arc, deep, plaque} = rows,
        [cx, cz] = from,
        furniture = [],
        places = [],
        thing = {zone, shape: "seat", build}
    for (let row = 0; row < count; row++) {
        const many = Array.isArray(seats) ? seats[row] : seats,
            half = many / 2
        if (!Number.isInteger(half)) throw new Error(`${layout.space}: row ${row + 1} is not in two halves`)
        const radius = arc && arc[0] + row * pitch[1],
            z = cz + row * pitch[1],
            // of a ring the metres from seat to seat are what the row has for them
            each = arc ? ((radius * arc[1] * Math.PI) / 360 - aisle / 2) / half : pitch[0]
        for (let at = 0; at < half; at++)
            for (const side of [1, -1]) {
                const off = side * (aisle / 2 + (at + 0.5) * each)
                if (!arc) {
                    places.push({kind: "plaque", at: [round(cx + off), 0.86, round(z)], turn: 180, size: plaque})
                    continue
                }
                const angle = off / radius,
                    spot = [cx + Math.sin(angle) * radius, cz + Math.cos(angle) * radius],
                    turn = round(180 + (angle * 180) / Math.PI)
                places.push({kind: "plaque", at: [round(spot[0]), 0.86, round(spot[1])], turn, size: plaque})
                furniture.push({...thing, at: spot.map(round), size: [deep, deep], turned: [turn, round(each), deep], face: "north", round: true}) // prettier-ignore
            }
        if (!arc)
            for (const side of [1, -1]) furniture.push({...thing, at: [round(cx + (side * (aisle + half * each)) / 2), round(z)], size: [round(half * each), deep], face: "north"}) // prettier-ignore
    }
    const made = {
            ...layout,
            furniture: [...(layout.furniture || []), ...furniture],
            places: [...(layout.places || []), ...places]
        },
        faults = checkRoom(made)
    if (faults.length) throw new Error(`${layout.space}: ${faults.join("; ")}`)
    return made
}
/** What is wrong with a venue besides its layout, a sentence each: `id` its folder, world and room what its two files say. */
export async function checkVenue(id, world, room) {
    const faults = checkRoom(room),
        seats = (room.places || []).filter(({kind}) => kind === "plaque")
    if (world.world !== id || room.space !== id) faults.push(`world: it is not called ${id}, as its folder is`)
    if (!world.title) faults.push("title: the list of Meeting rooms has nothing to call it by")
    if (!seats.length) faults.push("seats: it has none")
    if (world.seats !== seats.length) faults.push(`seats: it says ${world.seats} and has ${seats.length}`)
    if (!(world.capacity <= MOST_PEOPLE && world.capacity >= seats.length)) faults.push(`capacity: ${world.capacity} is less than its seats or more than a call holds`) // prettier-ignore
    if (!room.anchors?.some(({id: anchor}) => anchor === world.entry?.anchor)) faults.push("entry: there is no such anchor")
    if (faults.length) return faults
    const read = readRoom(room),
        grid = roomGrid(read),
        steps = reachFrom(grid, read.anchors.find(({id: anchor}) => anchor === world.entry.anchor).at)
    seats.forEach(({at: [x, , z]}, index) => {
        let isReached = false
        for (let row = 0; row < grid.rows; row++)
            for (let column = 0; column < grid.columns; column++) {
                const spot = grid.middle(column, row)
                if (steps[row * grid.columns + column] >= 0 && Math.hypot(spot[0] - x, spot[1] - z) < BESIDE) isReached = true
            }
        if (!isReached) faults.push(`seat ${index + 1}: nobody can walk to it`)
        const close = seats.findIndex((other, at) => at > index && Math.hypot(other.at[0] - x, other.at[2] - z) < APART)
        if (close >= 0) faults.push(`seat ${index + 1}: seat ${close + 1} is on it`)
    })
    return [...faults, ...unseen(read, seats), ...misjudged(read), ...uneven(read, await loadOutside(room.outside), grid, steps)]
}
/** Whoever is so near a seat, in metres, is at it; and no two seats are nearer to each other. */
const BESIDE = 1.4,
    APART = 0.9
/** As high as somebody who stands at a seat with a hat on, in metres; a plaque is lower. */
const HAT = 2.2

/** The screens and boards that have no picture, and the screens whose lower edge is behind a seat that is taken in the nearest view there is of who sits at a seat. */
function unseen(room, seats) {
    const isOn = (id, kind) => room.places.some(place => place.station === id && place.kind === kind)
    const bare = room.stations.filter(({id}) => /^(screen|board)\d*$/.test(id) && !isOn(id, id.replace(/\d+$/, "")))
    const hidden = room.places
        .filter(({kind}) => kind === "screen")
        .flatMap(({station, at: [sx, sy, sz]}) => {
            for (const [
                index,
                {
                    at: [x, , z]
                }
            ] of seats.entries()) {
                const {position: eye} = cameraOf({target: [x, 0, z], distance: NEAR, yaw: Math.atan2(x - sx, z - sz), curve: curveOf(room)}), // prettier-ignore
                    [dx, dz] = [sx - eye[0], sz - eye[2]]
                const before = seats.findIndex(({at: [px, py, pz], size: [wide, high] = [1.08, 0.9]}) => {
                    // where the line of sight passes it, as a part of the way, and how far beside it
                    const part = ((px - eye[0]) * dx + (pz - eye[2]) * dz) / (dx * dx + dz * dz),
                        beside = Math.hypot(eye[0] + dx * part - px, eye[2] + dz * part - pz)
                    return part > 0 && part < 1 && beside < wide / 2 && eye[1] + (sy - eye[1]) * part < Math.max(HAT, py + high)
                })
                if (before >= 0) return [`${station}: from seat ${index + 1} it is behind seat ${before + 1}`]
            }
            return []
        })
    return [...bare.map(({id}) => `${id}: there is nothing on it`), ...hidden]
}
/** What is drawn much higher than it says: it would hide a person and not fade. */
const misjudged = room =>
    [...room.stations, ...room.furniture.filter(({shape}) => shape !== "seat")].flatMap(thing => {
        const [, drawn] = buildFitting(thing, null, room.trade).mesh.bounds.max
        // of its shape it may well be lower
        return drawn > thing.top + 0.5 || (thing.top !== thing.high && drawn < thing.top - 0.5)
            ? [`${thing.id || thing.build}: it is drawn ${drawn.toFixed(1)} m high, and says ${thing.top}`]
            : []
    })
/** Where somebody can walk and the ground is not at their feet, but over or under them: nothing that walks knows a height. */
function uneven(room, outside, {columns, rows, middle, cellOf}, steps) {
    const {positions, indices} = buildFloor(room, outside),
        heights = new Float32Array(columns * rows).fill(-Infinity)
    for (let at = 0; at < indices.length; at += 3) {
        const [a, b, c] = [0, 1, 2].map(corner => [0, 1, 2].map(axis => positions[indices[at + corner] * 3 + axis])),
            turn = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        // an upright one has no ground
        if (Math.abs(turn) < 1e-9) continue
        const [[left, top], [right, bottom]] = [Math.min, Math.max].map(of =>
            cellOf([of(a[0], b[0], c[0]), of(a[2], b[2], c[2])])
        )
        for (let row = Math.max(0, top); row <= Math.min(rows - 1, bottom); row++)
            for (let column = Math.max(0, left); column <= Math.min(columns - 1, right); column++) {
                const [x, z] = middle(column, row),
                    u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / turn,
                    v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / turn
                if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue
                const high = u * a[1] + v * b[1] + (1 - u - v) * c[1]
                // what is over a head is walked under
                if (high < 2) heights[row * columns + column] = Math.max(heights[row * columns + column], high)
            }
    }
    const off = [...heights.keys()].filter(cell => steps[cell] >= 0 && Math.abs(heights[cell]) > 0.1)
    if (!off.length) return []
    const [x, z] = middle(off[0] % columns, Math.floor(off[0] / columns))
    return [`ground: at ${x}, ${z} it is ${heights[off[0]].toFixed(2)} m high, where one walks at 0 (${off.length} such places)`]
}

/** A layout as it is written: each thing on a line of its own. */
export function written(layout) {
    const inline = value =>
        Array.isArray(value)
            ? `[${value.map(inline).join(", ")}]`
            : value && typeof value === "object"
              ? `{${Object.entries(value).map(([name, one]) => `${JSON.stringify(name)}: ${inline(one)}`).join(", ")}}` // prettier-ignore
              : JSON.stringify(value)
    const lines = Object.entries(layout).map(([name, value]) => {
        const isList = Array.isArray(value) && value.length && typeof value[0] === "object"
        return `    ${JSON.stringify(name)}: ${isList ? `[\n${value.map(one => `        ${inline(one)}`).join(",\n")}\n    ]` : inline(value)}`
    })
    return `{\n${lines.join(",\n")}\n}\n`
}

if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("/build/rooms.mjs")) {
    const [{readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync}, {fileURLToPath}, {resolve, join, dirname}] =
        await Promise.all([import("node:fs"), import("node:url"), import("node:path")])
    const asked = process.argv.indexOf("--mod"),
        mod = asked < 0 ? null : resolve(process.argv[asked + 1] || "."),
        // a mod's are where it is, all others in this component
        at = path => (mod ? join(mod, path) : fileURLToPath(new URL("../" + path, import.meta.url))),
        read = path => readFileSync(at(path), "utf8"),
        [groups, world] = mod ? ["build/", "world/"] : [GROUPS, WORLD],
        {houses, app} = JSON.parse(read(mod ? "mod.json" : WORLD + "exterior.json"))
    const isCheck = process.argv.includes("--check"),
        listOf = folder => readdirSync(at(folder)).filter(name => name.endsWith(".json")).sort() // prettier-ignore
    const keep = (file, from, made) => {
        if (!isCheck) {
            mkdirSync(dirname(at(file)), {recursive: true})
            writeFileSync(at(file), made)
        }
        else if (!existsSync(at(file)) || read(file) !== made) throw new Error(`${file} is not what ${from} gives: run node build/rooms.mjs`) // prettier-ignore
    }
    const attempt = async what => {
        try {
            await what()
        } catch (error) {
            console.error(error.message)
            process.exitCode = 1
        }
    }
    if (mod && !existsSync(at(groups))) {
        console.error(`${mod} has no directory build/, from which its rooms are made. Is it in the component's .gitignore?`)
        process.exit(1)
    }
    for (const name of listOf(groups))
        await attempt(() => {
            const space = name.replace(".json", ""),
                found = houses.find(({id}) => id === space),
                house = found && {app, ...found}
            if (!house?.app) throw new Error(`${space}: ${mod ? "mod.json" : "the town"} has no such house of an app`)
            keep(world + name, groups + name, written(furnish(house, JSON.parse(read(groups + name)))))
        })
    for (const name of mod ? [] : listOf(SEATED))
        await attempt(() => keep(`${VENUES}${name.replace(".json", "")}/room.json`, SEATED + name, written(seated(JSON.parse(read(SEATED + name)))))) // prettier-ignore
    // and every venue, by hand or not
    const folders = mod ? [] : readdirSync(at(VENUES), {withFileTypes: true}).filter(entry => entry.isDirectory())
    for (const {name: id} of folders.sort((a, b) => (a.name < b.name ? -1 : 1)))
        await attempt(async () => {
            const [world, room] = ["world", "room"].map(name => JSON.parse(read(`${VENUES}${id}/${name}.json`))),
                faults = await checkVenue(id, world, room)
            if (faults.length) throw new Error(`${id}: ${faults.join("; ")}`)
        })
}
