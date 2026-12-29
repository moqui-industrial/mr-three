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
// Where the person is led: to the house of what they track of their day, or to the stop of the guided walk they are on, and in its room to
// the station. The way is a line of dots on the ground, by the walk grid as they themselves would go, drawn anew as they leave it; the page
// says it in words, and the small map has it too.
// hemp: mr-three:outline/TownWalk#ewayp
import {Guide} from "./guide.mjs"
import {stationFor} from "./pure/guided.mjs"
import {saidMetres, wayTo} from "./pure/places.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** They have left the way when they are so many metres beside it, and are there when they stand so near. */
const BESIDE = 2.5,
    THERE = {street: 2.6, room: 0.9}
/** How far they go before it is looked at again, in metres. */
const STEP = 0.4

export class Way {
    constructor(village) {
        Object.assign(this, {village, tracked: null, line: null, goal: null})
        this.guide = new Guide(village.world)
        // without its title, which is the person's own and comes with their day
        const {way} = village.three.store.read()
        if (way && way.house && village.town.houseOf(way.house)) this.tracked = way
    }
    /** Lead them to a line of their day, or to nothing. */
    track(line) {
        const {three} = this.village,
            {key, house, path} = line || {}
        this.tracked = house ? {key, house, path} : null
        three.store.write({way: this.tracked})
        this.look()
    }
    /** What they are led to: {title, house, station, path}, the stop of a walk before what they track; null for nothing. */
    get end() {
        const {tour, tracker, view} = this.village,
            {stop} = tour || {}
        if (stop) return {title: stop.title, house: stop.at, station: stop.station, path: stop.try && stop.try.path}
        if (!this.tracked) return null
        const {key, house, path} = this.tracked,
            lines = (tracker.hud && tracker.hud.tracker && tracker.hud.tracker.lines) || [],
            known = lines.find(line => line.key === key),
            {title} = view.houses.find(({id}) => id === house) || {}
        return {title: known ? known.title : title, house, path}
    }
    /** The spot of it in the space they are in, {at, isDoor}: in its room the station that has it, or the door before it that is shut to them; in any
     *  other the way out. */
    get spot() {
        const {village, end} = this,
            {inside, state} = village
        if (!end) return null
        if (!inside) {
            const place = village.placeOf(end.house)
            return place ? {at: place.at} : null
        }
        const {room, view, house} = inside,
            out = room.portals.find(({to}) => to === "exterior")
        if (house !== end.house) return out ? {at: out.stand, isDoor: true} : null
        const id = this.stationIn(view),
            station = id && room.stationOf(id)
        if (!station) return null
        if (station.zone !== state.zone && inside.isShut(room.zoneOf(station.zone))) {
            const door = room.portals.find(({from, to}) => from === state.zone && to === station.zone)
            if (door) return {at: door.stand, isDoor: true}
        }
        return {at: station.stand, station: id}
    }
    /** The station of the room they are in that they are led to, or "": the one that is named, where it is there for them, or the one that has the
     *  page among its books. */
    stationIn({stations}) {
        const {station, path} = this.end || {}
        if (station) return stations.some(({id}) => id === station) ? station : ""
        return path ? stationFor(path, stations) : ""
    }
    /** Looks again where they are led, and tells the page. */
    look() {
        this.goal = null
        this.moved(true)
        this.village.tell("way")
    }
    /** The person moved: the dots behind them are gone, and there is another line where they left it. */
    moved(now = false) {
        const {village, last} = this,
            {at} = village.walker
        if (!now && last && Math.hypot(at[0] - last[0], at[1] - last[1]) < STEP) return
        this.last = at.slice()
        const {spot} = this,
            isHere = !spot || this.isAt(spot)
        if (isHere !== this.wasHere) {
            this.wasHere = isHere
            if (!now) village.tell("way")
        }
        if (!spot || isHere) {
            this.draw(null)
            this.goal = null
            return
        }
        const isOther = !this.goal || this.goal[0] !== spot.at[0] || this.goal[1] !== spot.at[1]
        if (isOther || !this.line || this.guide.beside(at) > BESIDE) {
            const found = village.walker.ways.find(at, spot.at)
            this.goal = spot.at
            this.draw(found && found.length > 1 ? found.line : null)
        }
        this.guide.trim(at)
    }
    draw(line) {
        if (!line && !this.line) return
        this.line = line
        this.guide.set(line, {dark: this.village.world.dark, isInside: !!this.village.inside})
        this.village.world.wake()
    }
    isAt({at}) {
        const {inside, walker} = this.village
        return Math.hypot(at[0] - walker.at[0], at[1] - walker.at[1]) < THERE[inside ? "room" : "street"]
    }
    /** In words, for the page: {title, place, words ("60 metres, ahead to the right", or that they are there), turn (of an arrow that points up), isHere, at},
     *  or null where they are led nowhere. */
    get told() {
        const {end, spot, village} = this
        if (!end) return null
        const {inside, state, view, town} = village,
            house = view.houses.find(({id}) => id === end.house),
            own = inside && inside.house === end.house,
            station = own && spot && spot.station && inside.view.stations.find(({id}) => id === spot.station),
            names = house ? [house.title, ...(station ? [station.title] : [])] : [],
            isHere = !spot || (!spot.isDoor && this.isAt(spot)),
            {at, yaw} = state
        const {metres, way} = spot ? wayTo(at, yaw, spot.at) : {metres: 0, way: ""},
            far = inside ? Math.max(1, Math.round(metres)) : Math.max(5, saidMetres(metres)),
            turn = spot ? Math.atan2(spot.at[0] - at[0], at[1] - spot.at[1]) + yaw : 0
        const words = isHere
            ? t("here")
            : [far === 1 ? t("1 metre") : t("{count} metres", {count: far}), t(way), spot.isDoor && t("through the door")]
                  .filter(Boolean)
                  .join(t(", ##Town"))
        const place = names.filter(name => name !== end.title).join(" \u00b7 ")
        return {title: end.title, place, words, turn, isHere, at: spot ? spot.at : null, isInTown: !inside && !!town}
    }
    /** Takes them there, or as far as they can be taken: before the door of its house, and in the room to the station. */
    go() {
        const {village, end, spot} = this,
            {inside} = village
        if (!end) return
        if (inside && inside.house !== end.house) {
            // the rest of the way once they are out
            this.isGoing = true
            village.goOut()
            return
        }
        if (!inside) village.goTo(end.house)
        else if (spot) village.goTo(spot.station || spot.at)
    }
    /** They are in another space than before. */
    changedSpace() {
        this.line = null
        this.guide.set(null)
        this.look()
        if (this.isGoing) {
            this.isGoing = false
            this.go()
        }
    }
    dispose() {
        this.guide.dispose()
    }
}
