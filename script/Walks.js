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
// station is named by its id alone, as what it is called is the room's to say, to who is in it (Room.js).
// The format, and what checks it, are in screen/threestatic/js/pure/guided.mjs.

// hemp: mr-three:outline/TownWalk
const town = ec.resource.script("component://mr-three/script/Town.js"),
    doors = ec.resource.script("component://mr-three/script/Doors.js")
const L = text => (text ? ec.l10n.localize(text) : text)
const WALKS = "component://mr-three/mod/millrace/walks"

/** The walks as they are written, in their order. */
const written = () =>
    Array.from(ec.resource.getLocationReference(WALKS).directoryEntries || [])
        .filter(({fileName}) => fileName.endsWith(".json"))
        .map(file => JSON.parse(file.getText()))
        .sort((a, b) => a.sequence - b.sequence)

/** A page as the menus of the apps have it for the person, {title, path, parameters}, or null where it is not among them. `menus` keeps each
 *  menu that was asked for, as the walks go through the same apps. */
function pageOf(sri, menus, {screen, parameters}) {
    const [app, ...names] = screen.split("/")
    let path = app,
        title = null
    for (const name of names) {
        if (!menus.has(path)) menus.set(path, Array.from(sri.getMenuItems("/apps/" + path) || []))
        const item = menus.get(path).find(each => String(each.name) === name)
        if (!item || item.disabled || item.hasRequiredParameters) return null
        path += "/" + name
        title = doors.titleOf(item)
    }
    return {title, path, parameters: parameters || {}}
}

/** Every walk there is for the person, {id, title, about, path, stops}; the stops are {at, title, appTitle, door, room, station, say, try, index}, `index` the
 *  place of the stop in the plan of its path. */
function view(sri) {
    const {houses, layout} = town.view(sri),
        menus = new Map(),
        houseOf = id => houses.find(house => house.id === id)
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
            station: station || null,
            say: L(say) || planned?.what || "",
            try: isOpen && stop.try ? pageOf(sri, menus, stop.try) : null
        }
    }
    return written().map(({id, title, about, path, stops}) => {
        const along = path && layout.paths.find(one => one.id === path)
        return {
            id,
            title: L(title),
            about: L(about),
            path: path || null,
            stops: stops.map((stop, index) => stopOf(stop, index, along)).filter(({door}) => door !== "garden")
        }
    })
}

;({view, written})
