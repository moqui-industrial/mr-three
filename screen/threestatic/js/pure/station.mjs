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
// What the page says of a room (screen/village/Town.qvue): its places with their names, the card of a station, where the person is, and what is
// said as they come somewhere. The sentence of a reading is the server's, the same here, on a label and in the text twin. No page and
// no engine here.

import {standing} from "./aisles.mjs"
import {asWritten} from "./places.mjs"

/** The kinds whose value is how many there are, which a label shows as a number. Pegs are, where they are not some of a whole; a bell says
 *  that something changed, and a balance and a trend are two figures. What opens a page that is no list of just what is counted (`open`) is
 *  no number either: one would look there for so many. */
const COUNTS = ["stack", "slips", "flag", "tray", "pegs"]
const isCount = ({kind, unit, of, open}) =>
    COUNTS.includes(kind) && (unit || "count") === "count" && !open && !(kind === "pegs" && of > 0)
/** A reading that has something to say; one that is missing is not there, as its decoration is not. */
const isSaid = reading => !!reading && reading.state !== "missing"
/** One whose value can be believed, now or as of its time. */
const isKnown = ({state}) => ["ok", "zero", "stale"].includes(state)

const isBay = (room, zone) => (room.zoneOf(zone) || {}).access === "bay"

/** What is to be chosen before anything can be read, where that is why nothing is: {text, href}, or null. */
export function unchosenIn(readings, hrefOf) {
    const [first] = readings.filter(({state, note, path}) => state === "missing" && note && path)
    return first && !readings.some(isSaid) ? {text: first.note, href: hrefOf(first.path, first.parameters)} : null
}

/** The same of one station, where also what has to be set up is said beside what is read, and one without a page for this person has none: {text, href}. */
function missingAt(station, readings, hrefOf) {
    const own = (station.readings || []).map(key => readings[key]).filter(Boolean),
        toSet = own.find(({state, note, isToSet}) => state === "missing" && note && isToSet)
    return toSet ? {text: toSet.note, href: toSet.path ? hrefOf(toSet.path, toSet.parameters) : ""} : unchosenIn(own, hrefOf)
}

/** How it is with what a station reads, where nothing of it is known: "asked" or "failed", else "". What stands in a bay is read by itself. */
function unreadIn({zone, readings}, room, stateOf = () => "read") {
    const state = (readings || []).length ? stateOf(isBay(room, zone) ? zone : "") : "read"
    return state === "read" ? "" : state
}

/** The readings of a station in its own order. */
export const readingsOf = (station, readings) => ((station && station.readings) || []).map(key => readings[key]).filter(isSaid)

/** The number on a station's name: how many there are of what it reads first, or that it could not be read; null where nothing waits.
 *  The other readings are on its card, as a sum would count some things twice. */
export function markOfStation(readings) {
    const counted = readings.filter(reading => isCount(reading) && (reading.value == null || Number.isFinite(reading.value))),
        first = counted.find(reading => isKnown(reading) && reading.value > 0)
    if (first) return {count: first.value, late: first.late || 0, stale: first.state === "stale", failed: false, text: first.text}
    const failed = readings.find(({state}) => state === "failed")
    return failed && readings.every(({state}) => state === "failed")
        ? {count: 0, late: 0, stale: false, failed: true, text: failed.text}
        : null
}

/**
 * Every place of the room this person has a name for, as places.mjs has those of the town: {id, kind ("station", "door" or "character"),
 * names, door ("open", "shuttered" or "none"), at, goal (where one stands to be there), zone, inBay, mark}. The id of a door begins with "door-", as a
 * door can be called what it leads to; `portal` is its own. A station the server says nothing of is not there; `isShut(zone)` tells the zones that are closed to them. t translates.
 */
export function placesIn({room, view, readings = {}, isShut = () => false}, t = text => text) {
    const known = new Map((view.stations || []).map(station => [station.id, station]))
    const stations = room.stations
        .filter(({id}) => known.has(id))
        .map(({id, zone, title, at, stand}) => ({
            ...{id, kind: "station", zone, at, goal: stand, door: "open", landmark: "", inBay: isBay(room, zone)},
            names: [known.get(id).title || title],
            mark: markOfStation(readingsOf(known.get(id), readings))
        }))
    const doors = room.portals
        // a bay this person is told nothing of has no door for them either
        .filter(({to}) => to === "exterior" || room.zoneOf(to))
        .map(({id, from, to, at, stand}) => {
            const zone = room.zoneOf(to),
                isClosed = !!zone && isShut(zone)
            return {
                ...{id: "door-" + id, portal: id, kind: "door", zone: from, at, goal: stand, landmark: "", mark: null},
                door: isClosed ? "shuttered" : "open",
                names: [to === "exterior" ? t("Street") : zone.title || t("Staff only")]
            }
        })
    const characters = room.characters
        .filter(({id}) => (view.characters || []).some(one => one.id === id))
        .map(({id, zone, title, at: [x, , z], station}) => ({
            ...{id, kind: "character", zone, at: [x, z], door: "none", landmark: "", mark: null},
            names: [title],
            goal: (room.stationOf(station) || {stand: [x, z]}).stand
        }))
    return [...stations, ...doors, ...characters]
}

/** What is named to who is in a zone. Of the two sides of a door it is theirs, as the other one is the same door; and the station in a bay is
 *  named in it, as from outside the door of the bay says the same. */
export const onThisSide = (places, zone) => places.filter(place => (place.kind !== "door" && !place.inBay) || place.zone === zone)

/** The books at a station; the index has all of the app. */
export function booksAt(id, {room, view}) {
    const station = room.stationOf(id),
        own = (view.stations || []).find(one => one.id === id)
    return (station && station.kind === "index" ? view.index : own && own.books) || []
}

/** That a facility has more aisles than small racks stand on the table, where that is so. Its card names all of them. */
function notStanding({kind, rows}, t) {
    const all = (kind === "model" && rows) || [],
        {length} = standing(all)
    return length < all.length
        ? t("The small racks are the {count} fullest of {all} aisles.", {count: length, all: all.length})
        : ""
}

/**
 * The card of a station or of a character, or null. hrefOf(path, parameters) makes an address of the apps, and t translates.
 * isFramed: whether this browser can have a page of the public site in a frame; what has a page of the village for that leads there, and else out.
 * {id, kind ("station" or "character"), title, text, readings: [{key, text, href, isOut, open, state, note, since, rows: [{title, href}]}], unread ("asked" or
 * "failed" where nothing of what it reads is known, else ""), unchosen, acts: [{key, act, parameters, title, note, confirm}],
 * books: [{title, href}], slips: [{title, href}], links: [{title, href, isOut}], characters:
 * [{id, title}], isEmpty}, and of a character `ask` where the person can ask it, {agentId, state, other} (ask.mjs), else null, and `help` where a visitor can ask it, {days, host}, else null; what isOut leads out of the apps, in a tab of its own. `since` is when it was read, where its text does not say that it is old.
 */
export function cardOf(id, {room, view, readings = {}, stateOf, acts = [], scope, isFramed = false}, hrefOf, t = text => text) {
    const linked = ({path, parameters}) => (path ? hrefOf(path, parameters) : ""),
        // where it leads: {href, isOut}
        wayOf = ({path, parameters, url, page}) => {
            if (!url) return {href: linked({path, parameters}), isOut: false}
            return isFramed && page ? {href: linked(page), isOut: false} : {href: url, isOut: true}
        },
        linkOf = ({label, title, ...way}) => ({title: label || title, ...wayOf(way)}),
        who = (view.characters || []).find(one => one.id === id),
        none = {readings: [], unread: "", unchosen: null, acts: [], books: [], slips: [], characters: [], isEmpty: false}
    if (who) {
        // where they are asked: the place of a character is that of its station
        const {agentId, other} = who.ask || {},
            {facilityId, organizationPartyId} = scope || {},
            ask = who.ask && {
                agentId,
                other: other && linkOf(other),
                state: {house: view.house, station: who.station, facilityId, organizationPartyId}
            }
        return {...none, id, kind: "character", title: who.title, text: who.text || "", ask: ask || null, help: who.help || null, links: (who.links || []).map(linkOf)} // prettier-ignore
    }
    const own = (view.stations || []).find(one => one.id === id)
    if (!own) return null
    const card = {
        ...{
            ...none,
            id,
            kind: "station",
            title: own.title,
            text: (own.card && own.card.text) || "",
            unread: unreadIn(own, room, stateOf)
        },
        unchosen: missingAt(own, readings, hrefOf),
        readings: readingsOf(own, readings).map(reading => ({
            key: reading.key,
            text: reading.text || reading.label,
            // what may not be read or could not be has nothing to open; its book is among those below
            ...(isKnown(reading) && !reading.open ? wayOf(reading) : {href: "", isOut: false}),
            // a page that is not the list of just this is named beside the sentence
            open: isKnown(reading) && reading.open ? {title: reading.open, href: linked(reading)} : null,
            state: reading.state,
            note: reading.note || notStanding(reading, t),
            since: (reading.isKept && reading.asOf) || "",
            // a check that is clear is in the sentence; the others are named, also where they have no page of their own
            rows: isKnown(reading)
                ? (reading.rows || [])
                      .filter(({state, title, isSaid: isTold}) => title && state !== "clear" && !isTold)
                      .map(({text, ...row}) => linkOf({...row, label: text}))
                : []
        })),
        // what they can do here, as the app offers it to them by now (get#SpaceState)
        acts: acts
            .filter(({station}) => station === id)
            .map(offer => ({...offer, key: offer.act + JSON.stringify(offer.parameters)})),
        books: booksAt(id, {room, view}).map(linkOf),
        slips: (own.slips || []).map(linkOf),
        links: (view.counters || []).filter(({station}) => station === id).map(linkOf),
        characters: (view.characters || []).filter(({station}) => station === id).map(({id: one, title}) => ({id: one, title}))
    }
    // one page that several of them lead to is named after the last
    card.readings.forEach((reading, at) => {
        const isSame = ({open}) => open && open.title === reading.open.title && open.href === reading.open.href
        if (reading.open && card.readings.slice(at + 1).some(isSame)) reading.open = null
    })
    card.isEmpty =
        !(own.readings || []).length && !card.text && ["acts", "books", "slips", "links"].every(name => !card[name].length)
    return card
}

/** The place line in a room, as placeLine (places.mjs) gives it in the street: the town, the house, and the station or the zone the person is
 *  in. `to` is where a part leads: "street", the room's own entry, or null for where they are. */
export function lineIn({room, view}, {zone, station}, {town, names}) {
    const of = (list, id) => (list.find(item => item.id === id) || {}).title,
        line = [
            {id: "town", texts: [town], to: "street"},
            {id: "house", texts: names, to: "entry"}
        ],
        at = station && (of(view.stations || [], station) || of(room.stations, station)),
        around = room.zones.length > 1 && of(room.zones, zone)
    if (at) line.push({id: "station", texts: [at], to: null})
    else if (around) line.push({id: "zone", texts: [around], to: null})
    line[line.length - 1].to = null
    return line
}

/** What is said when the person has come to a place of a room: the station with what it reads, else the zone. t translates. */
export function saidIn({room, view, readings = {}, stateOf}, {zone, station}, names, t = asWritten) {
    const end = text => (/[.!?\u3002]$/.test(text) ? text : text + t(".##Town"))
    const own = station && (view.stations || []).find(({id}) => id === station)
    if (own) {
        const said = readingsOf(own, readings).map(({text, label}) => text || label),
            {text} = missingAt(own, readings, String) || {},
            failed = unreadIn(own, room, stateOf) === "failed" && t("What waits could not be read.")
        return [own.title, ...said, text, failed].filter(Boolean).map(end).join(" ")
    }
    const around = room.zones.length > 1 && (room.zones.find(({id}) => id === zone) || {}).title
    return [names.join(t(", ##Town")), around].filter(Boolean).map(end).join(" ")
}

/** What a pointer is told of a thing of a room that it can pick: the title of a book, the sentence of a mark, the name of a door. */
export function nameOfThing({kind, id, station}, {room, view, readings = {}}) {
    if (kind === "book") return (booksAt(station, {room, view}).find(({name, path}) => (name || path) === id) || {}).title || ""
    if (kind === "decoration") {
        const {reading} = room.decorations.find(one => one.id === id) || {},
            {text, label} = readings[reading] || {}
        return text || label || ""
    }
    if (kind === "counter") return ((view.counters || []).find(one => one.id === id) || {}).label || ""
    return ""
}
