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
// The guided walks of the town (mod/<world>/walks/*.json) as they are for the user: each stop with the sentence said there and, where it has one, the
// page to try. A house that is not open to them is told as that and stays a stop; one that is not installed here is none. A
// station is there where it is theirs, and by its id alone, as what it is called is the room's to say, to who is in it (Room.js).
// The format, and what checks it, are in screen/threestatic/js/pure/guided.mjs.

// hemp: mr-three:outline/TownWalk
const town = ec.resource.script("component://mr-three/script/Town.js"),
    doors = ec.resource.script("component://mr-three/script/Doors.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    rooms = ec.resource.script("component://mr-three/script/Room.js"),
    words = ec.resource.script("component://mr-three/script/Words.js"),
    {oneOf, leaveOut} = ec.resource.script("component://mr-three/script/Files.js")
const L = text => words.say(text, town.WORLD)
const WALKS = "component://mr-three/mod/millrace/walks",
    /** The place in the list of a walk that says none. */
    LAST = 1000

/** What is wrong with a walk for who reads it here; js/pure/guided.mjs has the rest, for the specs. */
const faultOf = ({id, stops}) =>
    !id || typeof id !== "string"
        ? "a walk has an id"
        : !Array.isArray(stops) || !stops.every(stop => typeof stop?.at === "string")
          ? "a walk has stops, each at a place"
          : null
/** The walks as they are written, in their order, but for those that cannot be read. */
const written = (places = [WALKS]) =>
    places
        .flatMap(place =>
            Array.from(ec.resource.getLocationReference(place).directoryEntries || [])
                .filter(({fileName}) => fileName.endsWith(".json"))
                .flatMap(({fileName}) => oneOf(`${place}/${fileName}`, faultOf)?.json ?? [])
        )
        // of two of one id the first is there, which is the village's own
        .filter(({id}, at, all) => all.findIndex(one => one.id === id) === at)
        .sort((a, b) => (a.sequence ?? LAST) - (b.sequence ?? LAST))

/** What run answers by a key, asked for once. */
function once(run) {
    const known = new Map()
    return key => {
        if (!known.has(key)) known.set(key, run(key))
        return known.get(key)
    }
}

/** A page as the menus of the apps have it for the person, {title, path, parameters}, or null where it is not among them. menuOf answers the menu
 *  below a page. */
function pageOf(menuOf, {screen, parameters}) {
    const [app, ...names] = screen.split("/")
    let path = app,
        title = null
    for (const name of names) {
        const item = menuOf(path).find(each => String(each.name) === name)
        if (!item || item.disabled || item.hasRequiredParameters) return null
        path += "/" + name
        title = doors.titleOf(item)
    }
    return {title, path, parameters: parameters || {}}
}

/** The stops with their numbers, which along a path of the business are those that the path has in the streets for the person (pathsOf of
 *  js/pure/paths.mjs): one behind shut gates is none of its stops and has no number, and a house twice in a row is one. */
function numbersOf(stops, isAlong, behind) {
    let number = 0,
        last = null
    return stops.map(stop => {
        if (isAlong && behind.has(stop.at)) return {...stop, number: null}
        if (!isAlong || stop.at !== last) number++
        last = stop.at
        return {...stop, number}
    })
}

/** Every walk there is for the person, {id, title, about, path, count, stops}; the stops are {at, title, appTitle, door, room, station, front, isStationShut, say, try,
 *  index, number}: `number` as numbersOf has it, and `count` the last of them; `station` where it is there for them; else `front`, what the front of the room is called, for who has no more of it than that, or
 *  `isStationShut` in a house that is open to them; `index` the place of the stop in the plan of its path. seen: their town, for who has it already. */
function view(sri, seen = town.view(sri)) {
    const {houses, layout} = seen,
        behind = new Set(town.shutIn(seen).flatMap(shut => shut.map(({id}) => id))),
        // the walks go through the same apps
        menuOf = once(path => Array.from(sri.getMenuItems("/apps/" + path) || [])),
        houseOf = id => houses.find(house => house.id === id),
        places = new Set([...houses, ...(layout.anchors || []), ...(layout.objects || [])].map(({id}) => id))
    const stationsOf = once(id => {
        const {door, room} = houseOf(id),
            {app} = town.layout().houses.find(house => house.id === id)
        return room ? rooms.stationsFor(sri, {app, json: rooms.fileOf(sri, id).json, isOpen: door === "open", menuOf}) : []
    })
    /** What of the station of a stop there is for them. */
    function placeOf(at, station) {
        const {door, room} = (station && houseOf(at)) || {}
        if (!room) return {}
        if (stationsOf(at).includes(station)) return {station}
        return door === "open" ? {isStationShut: true} : {front: L(town.room(at).json.zones.find(({access}) => access === "front").title)} // prettier-ignore
    }
    const stopOf = (stop, index, path) => {
        const {at, station, title, say} = stop,
            house = houseOf(at),
            isOpen = !house || house.door === "open",
            planned = path?.stops[index]
        return {
            at,
            index,
            title: house ? house.title : L(title),
            appTitle: house?.appTitle || null,
            door: house?.door || null,
            path: house?.path || null,
            room: house?.room || null,
            station: null,
            ...placeOf(at, station),
            say: L(say) || planned?.what || "",
            try: isOpen && stop.try ? pageOf(menuOf, stop.try) : null
        }
    }
    const walkOf = ({id, title, about, path, stops}) => {
        const along = path && layout.paths.find(one => one.id === path),
            // at a house that is not in the town as they have it there is no stop, and nothing says whether it is a mod's
            there = stops
                .flatMap((stop, index) => (places.has(stop.at) ? [stopOf(stop, index, along)] : []))
                .filter(({door}) => door !== "garden"),
            numbered = numbersOf(there, !!along, behind)
        return {
            id,
            title: L(title),
            about: L(about),
            path: path || null,
            count: Math.max(0, ...numbered.map(({number}) => number)),
            stops: numbered
        }
    }
    return written([WALKS, ...mods.places("walks", town.WORLD, sri)]).flatMap(walk => {
        try {
            return [walkOf(walk)]
        } catch (error) {
            leaveOut(`the walk ${walk.id}`, error.message)
            return []
        }
    })
}

;({view, written})
