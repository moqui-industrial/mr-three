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
// What is wrong with a room's layout: room.mjs has its format. For who writes or makes one (build/rooms.mjs) and for the spec Rooms; no page loads it.
import {TURN, reachFrom} from "./layout.mjs"
import {ACCESS, KINDS, OUTSIDE, PARTITIONS, PLACES, SHAPES, WALL, areaBox, awayFrom, holds, lineBox, readRoom, roomGrid, standing, zoneAt} from "./room.mjs" // prettier-ignore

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
        if (thing.high !== undefined && !(thing.high > 0)) say(nameOf(thing), "high is not a height")
        if (thing.wall !== undefined && !isSide(thing.wall)) say(nameOf(thing), `there is no wall ${thing.wall}`)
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
    if (json.within && !isList(json.within, 3)) say("within", "it is not a point and how far the ground goes from it")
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
