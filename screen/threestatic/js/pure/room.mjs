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
// A room behind a door (mod/millrace/world/<house>.json): where its zones, stations and doors are, the ground a person can walk on in
// it, what hides a person there, and what is wrong with a layout. In metres from the room's northwest corner: x east, z south, y up.
// An area is [x, z, wide, deep] and a size [wide, deep], both as they lie on the ground, whichever way the thing faces.
//
// The layout:
//   kind: "interior", version: 1, space (the id of the house), of (the app), title, trade (the style of its floor, walls, doors
//               and furniture: trade-styles.mjs), size
//   clear       {zone, area}: ground that stays free, 2 m or wider
//   zones       {id, title, access: "front" | "back" | "bay", area, floor?}. A bay lies in the back zone and is secured by itself. floor: what is
//               on it, {carpet, runner: [x, z, wide, deep], turning, rose: [x, z, radius], way: a line, hearth: [x, z]}
//   partitions  {line: [[x, z], [x, z]], kind: "glass" | "solid" | "grille"}: whole, the doors in them included
//   portals     {id, from, to: a zone | "exterior", at, title?}: a door in a wall, one of them to the street; readRoom gives each its other
//               side as well
//   stations    {id, kind?: "home" | "index" | "settings" | "counter", zone, title, shape, build, at, size, face, stand?: where one stands
//               before it, screens: [the app's sections whose books it holds, or a page of one, "Receiving/Putaway"], create?: [names of
//               quick-create entries, true for all that fit its screens], acts?: [what can be done at it, by the names of script/Acts.js], on?: [small things on it, of props.mjs]}. shape is one of SHAPES,
//               build a function of fittings*.mjs. One that stands askew has turned: [degrees, wide, deep], how it stands on that ground and how
//               large it is itself
//   furniture   {zone, shape, build, at, size, face, round?}: what stands there and is no station. What is round leaves the corners of its ground free
//   dressing    {zone, piece, at: [x, y, z], turn?}: what lies in nobody's way; with a `wall` (north, east, south, west) it hangs there, `at` being
//               [how far along the room, how high]. piece is a function of dressing.mjs, or "lamp" on a wall. What only some have:
//               size ([wide, high] of a window, shutters or gates, a factor for others), look (which picture), count and first (how many
//               books on a shelf, and which cover is the first), emblem (its name in emblems.mjs), role (a banner's color in the palette)
//   lights      {zone, at, reach?, strength?}: where lamps light the room in the evening
//   decorations {id, station, kind, look?, reading, at, turn?}: `reading` is a key of the app's own file (rooms/<app>.js) and `kind` its kind there, look one of
//               looks.mjs for that kind; `at` is from the middle of its station, as one sees it who stands before it: to the right, up,
//               toward them
//   characters  {id, station?, zone, title, build, at: [x, y, z], turn?, size?: the ground it takes where it stands on the floor}. build is a
//               name of cast.mjs. What its card says is in the app's own file by its id, as is that of a station of the kind "counter"
//   motion      {station, build, at, turn?}: the one thing that moves by itself where there is no character, `at` as that of a
//               decoration, build a name of motions.mjs
//   places      {kind, station?, at, turn?, size?, lean?}: where a meeting shows what it has (meeting-stage.mjs), kind one of PLACES. `at` as that of a
//               decoration with a station, else in the room; size ([wide, high]) and lean (degrees back) of a screen and a board. The plaques
//               are the seats, in the order in which they are taken
//   outside     what lies around the room (outside.mjs), with a light of its own: "city", far below it at dusk, "cloud" below a summit, "sea" below
//               a cliff, or "park" about a hall
//   open        true for a room without walls: a rim, a drop or a parapet is around it, which nobody walks over. Nothing hangs there
//   high        how high the walls are, for a hall; 2.9 m without it
//   peaks       [[x, y, z]]: what rises over the walls and is to be seen with the room
//   counters    {id, station, app, path?}: a page of the public site, by its app there and a place in it: `sitePages` of the app's own file
//   anchors     {id, at, face}: "entry" is where one arrives
// A turn is in degrees, counterclockwise as seen from above.
//
// What a browser has of it is what script/RoomCut.js leaves for the person: of a closed zone its id, access and area, of what stands in it
// `shapes: [{shape, at, size}]`, of a door into it where it is, and nothing else. A bay in a closed zone is not sent at all, its door neither; a bay
// that is closed by itself is sent as such a zone. A layout cut that way is read, walked and drawn like any other. What the browser has no
// use for is left out for everyone: kind, version, of, screens, create and acts.
import {CELL, TURN, reachFrom} from "./layout.mjs"
export {roomPlan} from "./room-plan.mjs"

/** What a thing is from afar, and how high: all that is seen of it behind the glass. */
export const SHAPES = {
    seat: 0.5,
    crate: 0.8,
    table: 0.85,
    desk: 1.05,
    lectern: 1.25,
    cabinet: 1.45,
    shelf: 1.9,
    board: 1.9,
    rack: 2.5,
    hearth: 2.7,
    crane: 3.2
}
/** The kinds of decoration: what each reads is in plan/design-world.md, "Decoration kinds". */
export const KINDS = ["stack", "amount", "slips", "flag", "timeleft", "progress", "level", "model", "balance", "trend", "pegs", "tray", "bell"] // prettier-ignore
/** What a meeting shows in its room. A screen and a board have a size. */
export const PLACES = ["screen", "board", "plaque", "quill", "agenda", "sandglass", "order", "notes"]
const OUTSIDE = ["city", "cloud", "sea", "park"]
const ACCESS = ["front", "back", "bay"]
const PARTITIONS = ["glass", "solid", "grille"]
/** Half a person, as the town has it, and half a partition. */
const BODY = 0.4,
    WALL = 0.1
/** How wide a door is, how far before it one stands, and how near one is at a station or at a door. */
export const DOOR = 1.2
const BEFORE = 1,
    REACH = 1.25,
    AT_DOOR = 0.9
/** How high a partition is: a solid part, and glass or bars on it. */
export const PARTITION = {low: 0.95, high: 1.75}

const WAY = {south: [0, 1], east: [1, 0], north: [0, -1], west: [-1, 0]}
const OPPOSITE = {south: "north", north: "south", east: "west", west: "east"}
const boxOf = ([x, z], [wide, deep]) => ({min: [x - wide / 2, z - deep / 2], max: [x + wide / 2, z + deep / 2]})
const areaBox = ([x, z, wide, deep]) => ({min: [x, z], max: [x + wide, z + deep]})
const holds = ({min, max}, [x, z], margin = 0) =>
    x >= min[0] - margin && x <= max[0] + margin && z >= min[1] - margin && z <= max[1] + margin
/** The same of what is round in that box. */
const holdsRound = ({min, max}, at, margin) =>
    Math.hypot(...at.map((value, axis) => (value - (min[axis] + max[axis]) / 2) / ((max[axis] - min[axis]) / 2 + margin))) <= 1
const awayFrom = ({min, max}, [x, z]) => Math.hypot(Math.max(min[0] - x, 0, x - max[0]), Math.max(min[1] - z, 0, z - max[1]))
const radians = degrees => (degrees * Math.PI) / 180
const from = ([x, z], side, by) => [x + WAY[side][0] * by, z + WAY[side][1] * by]
/** A place in the frame of what stands at `at` and faces `turn`, in the room. */
export const placeIn = ([x, z], turn, [right, up, out]) => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    return [x + right * cos + out * sin, up, z - right * sin + out * cos]
}

/** What stands in the room, with its width along its front, its turn and its box. */
function stood(thing) {
    const {at, size, face = "south", shape} = thing,
        isAcross = face === "east" || face === "west",
        [turn, width, depth] = thing.turned || []
    return {
        ...thing,
        face,
        turn: thing.turned ? radians(turn) : TURN[face],
        width: width || (isAcross ? size[1] : size[0]),
        depth: depth || (isAcross ? size[0] : size[1]),
        high: SHAPES[shape] || 1,
        box: boxOf(at, size)
    }
}

/** The layout as the walk grid, the stage, the map and the card read it. */
export function readRoom(json) {
    const [wide, deep] = json.size,
        zones = json.zones.map(zone => ({...zone, box: areaBox(zone.area)})),
        zoneOf = id => zones.find(zone => zone.id === id) || null
    const stations = (json.stations || []).map(station => {
        const placed = stood({kind: "station", ...station}),
            stand = station.stand || from(station.at, placed.face, placed.depth / 2 + 0.75)
        return {...placed, stand, heading: headingTo(stand, station.at)}
    })
    const stationOf = id => stations.find(station => station.id === id) || null
    const portals = (json.portals || []).flatMap(portal => {
        const side = sideOf(portal, zones),
            ends = [side, OPPOSITE[side]].map(way => from(portal.at, way, BEFORE)),
            one = {...portal, face: side, stand: ends[0], heading: TURN[side] + Math.PI}
        // who arrives from the street or through the wall looks away from the door
        if (portal.to === "exterior") return [{...one, lands: null}]
        const back = {...portal, id: portal.id + "-back", from: portal.to, to: portal.from, face: OPPOSITE[side]}
        return [
            {...one, lands: ends[1], pair: back.id},
            {...back, stand: ends[1], heading: TURN[back.face] + Math.PI, lands: ends[0], pair: portal.id}
        ]
    })
    const decorations = (json.decorations || []).map(decoration => {
        const {at, turn, zone} = stationOf(decoration.station) || {at: [0, 0], turn: 0, zone: null}
        return {...decoration, zone, at: placeIn(at, turn, decoration.at), turn: turn + radians(decoration.turn || 0)}
    })
    const places = (json.places || []).map(place => {
        const by = place.station && stationOf(place.station),
            turned = radians(place.turn || 0)
        return {...place, at: by ? placeIn(by.at, by.turn, place.at) : place.at, turn: (by ? by.turn : 0) + turned, lean: radians(place.lean || 0)} // prettier-ignore
    })
    // as a decoration on its station; its turn is in degrees, as a character's is
    const at = json.motion && stationOf(json.motion.station),
        motion = at ? {...json.motion, at: placeIn(at.at, at.turn, json.motion.at), turn: (at.turn * 180) / Math.PI + (json.motion.turn || 0)} : null // prettier-ignore
    return {
        ...json,
        motion,
        space: json.space,
        zones,
        stations,
        portals,
        decorations,
        places,
        shapes: (json.shapes || []).map(stood),
        furniture: (json.furniture || []).map(stood),
        dressing: json.dressing || [],
        partitions: json.partitions || [],
        characters: (json.characters || []).map(one => ({...one, box: boxOf([one.at[0], one.at[2]], one.size || [0.6, 0.6])})),
        counters: json.counters || [],
        anchors: json.anchors || [],
        bays: zones.filter(({access}) => access === "bay"),
        extent: {min: [0, 0], max: [wide, deep], ...(json.peaks ? {peaks: json.peaks} : {})},
        // what the ways through a town are made of (walk.mjs), of which a room has none
        streets: [],
        squares: [],
        districts: [],
        objects: [],
        zoneOf,
        stationOf,
        portalOf: id => portals.find(portal => portal.id === id) || null
    }
}
const headingTo = ([x, z], [toX, toZ]) => {
    const across = Math.abs(toX - x) > Math.abs(toZ - z)
    return across ? (toX > x ? TURN.east : TURN.west) : toZ > z ? TURN.south : TURN.north
}
/** Which way a door faces that is seen from its zone: into that zone, which lies on this side of it and not on the other. */
function sideOf({at, from: inside}, zones) {
    const zoneOf = side => {
        const zone = zoneAt({zones}, from(at, side, 0.5))
        return zone && zone.id
    }
    return Object.keys(WAY).find(side => zoneOf(side) === inside && zoneOf(OPPOSITE[side]) !== inside) || "south"
}

/** The zone a point is in: a bay before the zone around it. */
export function zoneAt(room, at) {
    const inside = room.zones.filter(({box}) => holds(box, at))
    return inside.find(({access}) => access === "bay") || inside[0] || null
}

/** The characters that stand on the floor, and not on or at a station's furniture. */
const standing = ({characters}) => characters.filter(({at}) => at[1] === 0)

/** The cells a person can stand on, as walkGrid (layout.mjs) has them for the town. Walls and doors are closed: a door is passed by its
 *  portal. closed: the zones this person may not enter. */
export function roomGrid(room, {closed = []} = {}) {
    const [wide, deep] = room.size,
        [columns, rows] = [wide, deep].map(length => Math.round(length / CELL)),
        blocked = new Uint8Array(columns * rows)
    const middle = (column, row) => [(column + 0.5) * CELL, (row + 0.5) * CELL],
        cellOf = ([x, z]) => [Math.floor(x / CELL), Math.floor(z / CELL)],
        isFree = (column, row) => column >= 0 && row >= 0 && column < columns && row < rows && !blocked[row * columns + column]
    const solid = [
        ...[...room.stations, ...room.furniture, ...room.shapes, ...standing(room)].map(({box, round}) => ({box, round, by: BODY - 0.05})), // prettier-ignore
        ...room.partitions.map(({line}) => ({box: lineBox(line), by: WALL + BODY - 0.05})),
        ...room.zones.filter(({id}) => closed.includes(id)).map(({box}) => ({box, by: 0}))
    ]
    for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
            const at = middle(column, row)
            const isWall = at[0] < BODY || at[1] < BODY || at[0] > wide - BODY || at[1] > deep - BODY
            if (isWall || solid.some(({box, by, round}) => (round ? holdsRound : holds)(box, at, by)))
                blocked[row * columns + column] = 1
        }
    return {columns, rows, blocked, middle, cellOf, isFree}
}
const lineBox = ([a, b]) => ({
    min: [0, 1].map(axis => Math.min(a[axis], b[axis])),
    max: [0, 1].map(axis => Math.max(a[axis], b[axis]))
})

/** Where a person is in the room: its zone, the station they are at, the door they stand before, and the stations of the zone nearest first. */
export function whereInRoom(room, at) {
    const zone = zoneAt(room, at),
        id = zone && zone.id
    const near = room.stations
        .filter(station => station.zone === id)
        .map(station => ({
            id: station.id,
            away: Math.hypot(station.stand[0] - at[0], station.stand[1] - at[1]),
            off: awayFrom(station.box, at)
        }))
        .sort((a, b) => a.away - b.away)
    const door = room.portals
        .filter(({from: inside}) => inside === id)
        .map(portal => ({id: portal.id, away: Math.hypot(portal.stand[0] - at[0], portal.stand[1] - at[1])}))
        .sort((a, b) => a.away - b.away)[0]
    const portal = door && door.away < AT_DOOR ? door.id : null,
        reached = near.filter(({away, off}) => off < REACH && away < REACH * 1.6)[0]
    return {
        zone: id,
        station: reached && !(portal && door.away < reached.away) ? reached.id : null,
        portal: portal && !(reached && reached.away <= door.away) ? portal : null,
        near: near.map(({id: station}) => station)
    }
}

/** What can stand between a view and a person: the partitions and what is higher than a person's chest, by the id by which it fades
 *  (room-stage.mjs): "partition 0", "station <id>", "furniture 0". The camera looks down into a room and keeps out of nothing there, so
 *  each is only seen past. The outer walls are not among them: they sink where the view comes over them. */
export function blocksOfRoom(room) {
    const block = ({min, max}, top, id, by = 0) => ({id, isOpen: true, min: [min[0] - by, 0, min[1] - by], max: [max[0] + by, top, max[1] + by]}) // prettier-ignore
    return [
        ...room.partitions.map(({line}, at) => block(lineBox(line), PARTITION.high + 0.4, `partition ${at}`, WALL)),
        ...room.stations.map(({box, high, id}) => block(box, high, `station ${id}`)),
        ...room.furniture.map(({box, high}, at) => block(box, high, `furniture ${at}`))
    ].filter(({max}) => max[1] > 1.1)
}

const isNumber = value => typeof value === "number" && Number.isFinite(value)
const isList = (value, count) => Array.isArray(value) && value.length === count && value.every(isNumber)
const isSide = side => Object.hasOwn(TURN, side)
const meet = (a, b, margin = -0.01) =>
    a.min[0] < b.max[0] + margin && a.max[0] > b.min[0] - margin && a.min[1] < b.max[1] + margin && a.max[1] > b.min[1] - margin

/** What is wrong with a layout, a sentence each; none for a good one. */
export function checkRoom(json) {
    const problems = [],
        say = (id, text) => problems.push(`${id}: ${text}`)
    if (!json.space || !json.title || !json.trade) say("room", "it has no space, title or trade")
    if (!isList(json.size, 2)) say("room", "size is not a width and a depth")
    if (!json.zones?.length) say("zones", "a room has one or more")
    const seen = new Set()
    for (const list of ["zones", "portals", "stations", "decorations", "characters", "anchors"])
        for (const {id} of json[list] || []) {
            // a door may be called as what it leads to, and a mark on a station as the station
            const key = `${list} ${id}`
            if (!id) say(list, "an entry has no id")
            else if (seen.has(key)) say(id, "this id is there twice")
            seen.add(key)
        }
    // one without a title is what a person has of what is closed to them
    for (const list of ["zones", "stations", "characters"])
        for (const {id, title} of json[list] || []) if (!title) say(id, "it has no title")
    for (const {id, access} of json.zones || []) if (!ACCESS.includes(access)) say(id, `there is no access ${access}`)
    for (const {id, zone, area} of [...(json.zones || []), ...(json.clear || [])])
        if (!isList(area, 4)) say(id || zone, "area is not a corner, a width and a depth")
    for (const {id, at} of [...(json.portals || []), ...(json.anchors || [])]) if (!isList(at, 2)) say(id, "at is not a point")
    for (const {id, face} of json.anchors || []) if (!isSide(face)) say(id, `face ${face} is not a side`)
    for (const {id, at, size} of json.characters || []) {
        if (!isList(at, 3)) say(id, "at is not a place")
        if (size && !isList(size, 2)) say(id, "size is not a width and a depth")
    }
    for (const {at} of json.lights || []) if (!isList(at, 3)) say("lights", "at is not a place")
    for (const {piece, wall, at} of json.dressing || []) if (!isList(at, wall ? 2 : 3)) say(piece, "at is not a place")
    const nameOf = thing => thing.id || thing.build || thing.shape
    for (const thing of [...(json.stations || []), ...(json.furniture || [])]) {
        if (!isList(thing.at, 2)) say(nameOf(thing), "at is not a point")
        if (!isList(thing.size, 2)) say(nameOf(thing), "size is not a width and a depth")
        if (!isSide(thing.face)) say(nameOf(thing), `face ${thing.face} is not a side`)
        if (!SHAPES[thing.shape]) say(nameOf(thing), `there is no shape ${thing.shape}`)
        if (thing.turned && !isList(thing.turned, 3)) say(nameOf(thing), "turned is not an angle, a width and a depth")
    }
    for (const {id, stand, screens, acts} of json.stations || []) {
        if (stand && !isList(stand, 2)) say(id, "stand is not a point")
        if (!Array.isArray(screens)) say(id, "screens is not a list")
        if (acts && !(Array.isArray(acts) && acts.every(name => /^\w+\.act\.\w+$/.test(name)))) say(id, "acts is not a list of acts, app.act.what") // prettier-ignore
    }
    for (const {id, kind, reading, at} of json.decorations || []) {
        if (!KINDS.includes(kind)) say(id, `there is no kind ${kind}`)
        if (!reading) say(id, "it names no reading")
        if (!isList(at, 3)) say(id, "at is not a place")
    }
    for (const {kind, line} of json.partitions || []) {
        if (!PARTITIONS.includes(kind)) say("partitions", `there is no partition of kind ${kind}`)
        if (
            !Array.isArray(line) ||
            line.length !== 2 ||
            !line.every(at => isList(at, 2)) ||
            (line[0][0] !== line[1][0] && line[0][1] !== line[1][1])
        )
            // prettier-ignore
            say("partitions", "a line is not two points straight across or along the room")
    }
    for (const list of ["dressing", "lights", "characters", "clear"])
        for (const thing of json[list] || [])
            if (!(json.zones || []).some(({id}) => id === thing.zone))
                say(thing.id || thing.piece || list, `there is no zone ${thing.zone}`)
    // a character may stand by itself
    for (const {
        id,
        station
    } of [...(json.decorations || []), ...(json.counters || []), ...(json.characters || []).filter(one => one.station)]) // prettier-ignore
        if (!(json.stations || []).some(one => one.id === station)) say(id, `there is no station ${station}`)
    for (const {id, app} of json.counters || []) if (!app) say(id, "it names no app")
    for (const {kind, station, at, size} of json.places || []) {
        if (!PLACES.includes(kind)) say("places", `there is no place of the kind ${kind}`)
        if (!isList(at, 3)) say("places", `at of a ${kind} is not a place`)
        if (station && !(json.stations || []).some(({id}) => id === station)) say("places", `there is no station ${station}`)
        if (["screen", "board"].includes(kind) && !isList(size, 2)) say("places", `a ${kind} has a width and a height`)
    }
    if (json.outside && !OUTSIDE.includes(json.outside)) say("room", `there is no ${json.outside} to lie around it`)
    if (json.open) {
        if (!json.outside) say("room", "it is open to nothing: it has no outside")
        if (json.partitions?.length) say("partitions", "an open room has none")
        for (const {piece} of (json.dressing || []).filter(({wall}) => wall)) say(piece, "it hangs on a wall of an open room")
    }
    if (json.high !== undefined && !(isNumber(json.high) && json.high >= 2.9 && json.high <= 12)) say("room", "its walls are 2.9 to 12 m high") // prettier-ignore
    for (const peak of json.peaks || []) if (!isList(peak, 3)) say("peaks", "one is not a place")
    if (json.motion) {
        const {station, build, at} = json.motion
        if (!isList(at, 3)) say("motion", "at is not a place")
        if (!(json.stations || []).some(({id}) => id === station)) say("motion", `there is no station ${station}`)
        if (!build) say("motion", "it has no name")
    }
    if (problems.length) return problems

    const room = readRoom(json),
        whole = areaBox([0, 0, ...room.size]),
        within = (box, inner) => holds(box, inner.min, 0.001) && holds(box, inner.max, 0.001)
    for (const zone of room.zones) {
        const {id, box, access} = zone,
            others = room.zones.filter(other => other !== zone && meet(box, other.box))
        if (!within(whole, box)) say(id, "it lies outside the room")
        // a bay is a part of the back, and no other zone of another
        if (access !== "bay") others.filter(other => other.access !== "bay").forEach(other => say(id, `it lies over ${other.id}`))
        else if (others.length !== 1 || others[0].access !== "back" || !within(others[0].box, box))
            say(id, "it does not lie in a back zone")
    }
    for (const {line} of room.partitions) if (!within(whole, lineBox(line))) say("partitions", "one goes out of the room")
    const things = [...room.stations, ...room.furniture, ...standing(room)]
    for (const thing of things) {
        const zone = room.zoneOf(thing.zone)
        if (!zone) say(nameOf(thing), `there is no zone ${thing.zone}`)
        else if (!within(zone.box, thing.box)) say(nameOf(thing), `it stands outside ${thing.zone}`)
        else
            for (const bay of room.bays)
                if (bay.id !== thing.zone && meet(bay.box, thing.box)) say(nameOf(thing), `it stands in ${bay.id}`)
        for (const other of things)
            if (other !== thing && things.indexOf(thing) < things.indexOf(other) && meet(thing.box, other.box))
                say(nameOf(thing), `it stands where ${nameOf(other)} stands`)
        for (const {line} of room.partitions)
            if (meet(lineBox(line), thing.box, WALL - 0.02)) say(nameOf(thing), "it stands in a partition")
        for (const {zone: of, area} of json.clear || [])
            if (of === thing.zone && meet(areaBox(area), thing.box))
                say(nameOf(thing), "it stands on the ground that is to stay clear")
    }
    for (const {zone, area} of json.clear || [])
        if (Math.min(area[2], area[3]) < 2) say(zone, "its clear ground is less than 2 m wide")
    for (const [name, zone, [x, , z]] of [
        ...room.characters.map(({id, zone, at}) => [id, zone, at]),
        ...(json.lights || []).map(({zone, at}) => ["lights", zone, at])
    ])
        if (!holds(room.zoneOf(zone).box, [x, z])) say(name, `it is outside ${zone}`)
    for (const {id, zone, stand} of room.stations)
        if ((zoneAt(room, stand) || {}).id !== zone) say(id, `one stands outside ${zone} before it`)
    for (const {id, at, station} of room.decorations) {
        const {box} = room.stationOf(station)
        if (awayFrom(box, [at[0], at[2]]) > 0.6) say(id, `it is not at ${station}`)
    }
    for (const {kind, station, at} of room.places) {
        const away = station ? awayFrom(room.stationOf(station).box, [at[0], at[2]]) : 0
        if (away > 0.6) say("places", `a ${kind} is not at ${station}`)
        else if (!holds(whole, [at[0], at[2]])) say("places", `a ${kind} is outside the room`)
    }
    if (room.motion && awayFrom(room.stationOf(room.motion.station).box, [room.motion.at[0], room.motion.at[2]]) > 0.6)
        say("motion", `it is not at ${room.motion.station}`)
    for (const portal of room.portals) {
        const {id, at, to, from: inside} = portal
        if (!room.zoneOf(inside) || (to !== "exterior" && !room.zoneOf(to))) say(id, `it leads from ${inside} to ${to}`)
        const isIn =
            to === "exterior" || inside === "exterior"
                ? [0, 1].some(axis => Math.abs(at[axis]) < 0.01 || Math.abs(at[axis] - room.size[axis]) < 0.01)
                : room.partitions.some(({line}) => holds(lineBox(line), at, 0.01))
        if (!isIn) say(id, "it is in no wall")
    }
    if (!room.portals.some(({to}) => to === "exterior")) say("portals", "no door leads to the street")

    // every place of a zone can be reached on foot from the door that leads there
    const grid = roomGrid(room),
        isReached = (steps, at) => {
            const [column, row] = grid.cellOf(at)
            return grid.isFree(column, row) && steps[row * grid.columns + column] >= 0
        }
    const entry = room.anchors.find(({id}) => id === "entry"),
        arrival = entry && zoneAt(room, entry.at)
    if (!entry) say("anchors", "there is no entry to arrive at")
    else if (!arrival) say("entry", "it lies in no zone")
    for (const zone of room.zones) {
        const door = room.portals.find(({from: inside, lands}) => inside === zone.id && lands) || room.portals.find(({from: inside}) => inside === zone.id) // prettier-ignore
        if (!door) {
            say(zone.id, "no door leads there")
            continue
        }
        const steps = reachFrom(grid, door.stand)
        for (const {id, stand} of room.portals.filter(({from: inside}) => inside === zone.id))
            if (!isReached(steps, stand)) say(id, `no way leads there from ${door.id}`)
        for (const {id, stand} of room.stations.filter(({zone: of}) => of === zone.id))
            if (!isReached(steps, stand)) say(id, `no way leads there from ${door.id}`)
        if (zone === arrival && !isReached(steps, entry.at)) say("entry", `no way leads there from ${door.id}`)
    }
    return problems
}
