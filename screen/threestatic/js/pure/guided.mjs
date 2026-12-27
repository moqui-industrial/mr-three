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
// A guided walk: a short way with a few stops, each with one sentence, something to look at and perhaps a page to try. It is data
// (mod/<world>/walks/*.json), which this checks; script/Walks.js makes of it what the person has of it, and js/walks.mjs leads them along.
//
// {
//   id, title, about,          its name, and what it shows in one line
//   sequence,                  its place in the list
//   path?,                     the path of the business it goes along (exterior.json). It then has a stop for each of the path's, in order
//   stops: [{at,               a house, an anchor or a thing of the town
//            title?,           what a stop is called that is no house
//            station?,         a station of the room of that house. A house that has no such room or station yet is a stop by its door
//            say?,             the sentence. One along a path may leave it to the path, which says what is done there
//            try?: {screen, parameters?}}]    a page under the apps, "Warehouse/Picking/Picklists"
// }
//
// No page here: this runs in Node too.

/** Every fault of a walk, as sentences. `town` is readLayout's; roomOf(house) answers the room's layout as it is written, or null. */
export function checkWalk(walk, {town, roomOf = () => null}) {
    const faults = [],
        say = (where, what) => faults.push(`${walk.id || "a walk"}: ${where}: ${what}`),
        {stops = [], path} = walk
    for (const name of ["id", "title", "about"]) if (!walk[name]) say(name, "there is none")
    if (!Number.isFinite(walk.sequence)) say("sequence", "it is no number")
    if (stops.length < 2) say("stops", "a walk has two at least")
    const along = path && (town.paths || []).find(({id, stops: planned}) => id === path && planned)
    if (path && !along) say("path", `there is no path ${path}`)
    if (along && along.stops.map(({at}) => at).join() !== stops.map(({at}) => at).join())
        say("path", `its stops are not those of ${path}`)
    stops.forEach((stop, index) => {
        const where = `stop ${index + 1}`,
            house = town.houseOf(stop.at),
            isPlace = [...town.anchors, ...(town.objects || [])].some(({id}) => id === stop.at)
        if (!house && !isPlace) say(where, `there is no ${stop.at} in the town`)
        if (!house && !stop.title) say(where, "it is no house and has no title")
        if (!stop.say && !along) say(where, "nothing is said there")
        if (stop.say && !/^[^.!?]+[.!?](?: [^.!?]+[.!?])?$/.test(stop.say)) say(where, "it is one sentence, or two")
        if (stop.try && !/^[\w-]+(?:\/[\w-]+)+$/.test(stop.try.screen || "")) say(where, "what to try is no page of an app")
        if (!stop.station) return
        const room = house && roomOf(stop.at)
        if (!house) say(where, "only a house has a station")
        else if (room && !(room.stations || []).some(({id}) => id === stop.station))
            say(where, `there is no station ${stop.station} in ${stop.at}`)
    })
    return faults
}

/** A path for what paths.mjs lays, along the houses of a walk that has none of its own; null where it has less than two houses in a row that differ. */
export function pathOf({id, title, stops}, houseOf) {
    const at = stops
        .map((stop, index) => ({at: stop.at, what: stop.say, number: index + 1}))
        .filter(stop => houseOf(stop.at))
        .filter((stop, index, all) => stop.at !== all[index - 1]?.at)
    return at.length > 1 ? {id: "walk-" + id, title, mark: "walk", stops: at} : null
}

/** The station of a room at which a page is a book, by the longest part of the page's path; "" where none has it. */
export function stationFor(path, stations) {
    let best = {id: "", long: 0}
    for (const {id, books = []} of stations)
        for (const {path: book} of books)
            if ((path === book || path.startsWith(book + "/")) && book.length > best.long) best = {id, long: book.length}
    return best.id
}
