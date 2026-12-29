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
// The village while someone is in a room (village.mjs): the room's space, what the person is at there, and what a click, the prompt and the
// address do. What the room is and reads comes from room-data.mjs, how it looks is the stage's (room-stage.mjs), and what its stations say
// pure/station.mjs'. It is made as the person goes in and given back as they leave; the street stays built meanwhile.
import {aimOf, curveOf, fitOf} from "./pure/camera.mjs"
import {TURN} from "./pure/layout.mjs"
import {booksAt} from "./pure/station.mjs"
import {nearestFree} from "./pure/walk.mjs"
import {RoomData} from "./room-data.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** How far someone goes before it is looked up again where they are, in metres. */
const STEP = 0.2

/** What always lies over a room, in pixels: the header and the place line, and the prompt. */
const OVER = {top: 100, bottom: 84}

/** The part of the window's width that stays free at each side of the room. */
const SIDE = 0.02
/** How far to the left the room may stand for the small map, in pixels, as little as is enough. */
const ASIDE = [0, 20, 40, 60, 80]

/** The room modules, asked for with the first visit and not with the town. */
let parts = null
const loadParts = () =>
    (parts =
        parts ||
        Promise.all([import("./pure/room.mjs"), import("./room-stage.mjs"), import("./pure/theme-millrace-rooms.mjs")]).then(
            ([room, {RoomStage}, {ROOMS}]) => ({...room, RoomStage, ROOMS}),
            err => {
                parts = null
                throw err
            }
        ))

export class Inside {
    /** Asks for the room and builds it. Rejects with a `code`: "none" where there is no such room for the user, "refused" where the village
     *  is not theirs any more, else "failed". */
    static async open(village, house) {
        const inside = new Inside(village, house)
        try {
            await inside.build()
            return inside
        } catch (err) {
            inside.close()
            throw err
        }
    }
    constructor(village, house) {
        Object.assign(this, {village, house, view: null, room: null, space: null, closed: false})
        this.readings = {}
        this.answered = new Promise((done, fail) => {
            this.hear = what => (what === "room" ? done() : what === "readings" || what === "stale" || fail(Object.assign(new Error("No room " + house), {code: what}))) // prettier-ignore
        })
        const changed = what => (this.space ? this.heard(what) : this.hear(what))
        // the room of a meeting is known before it is gone into (venue-world.mjs)
        this.data = village.roomData ? village.roomData(changed) : new RoomData({shell: village.shell, house, changed})
    }
    async build() {
        const {village, data} = this,
            {world, theme} = village
        data.load()
        const [{readRoom, roomGrid, blocksOfRoom, whereInRoom, zoneAt, RoomStage, ROOMS}] = await Promise.all([
            loadParts(),
            this.answered
        ])
        const {view} = data,
            room = readRoom(view.layout)
        const report = (id, err) => console.error(`Village: ${id} in the room ${this.house} was not built`, err)
        // the look of the rooms that is built in, once for them all
        if (theme && !theme.layers.some(({slots}) => slots === ROOMS)) theme.add("base", ROOMS, "millrace")
        if (village.wearInRooms) await village.wearInRooms()
        const stage = await RoomStage.make(world, {room, view, level: world.level, theme, report})
        Object.assign(this, {view, room, whereInRoom, zoneAt})
        this.isBayOpen = Object.fromEntries(room.bays.map(({id}) => [id, (view.bays || {})[id] === "open"]))
        const closed = room.zones.filter(zone => this.isShut(zone)).map(({id}) => id),
            entry = room.anchors.find(({id}) => id === "entry") || {at: room.portals[0].stand, face: "north"}
        this.space = {
            id: this.house,
            town: room,
            extent: room.extent,
            grid: roomGrid(room, {closed}),
            entry: {at: entry.at, heading: TURN[entry.face] ?? Math.PI},
            stage,
            blocks: blocksOfRoom(room, stage.highs),
            curve: curveOf(room),
            // near a station whose card takes part of the window the person is looked at, else the room
            aim: (at, goal) => this.aim(at, goal)
        }
        if (this.view !== data.view) this.heard("room")
        this.read()
    }
    /** Whether a zone is one this person may not go into. */
    isShut({id, access}) {
        return access === "bay" ? !this.isBayOpen[id] : access === "back" && (this.view.zones || {}).back === "closed"
    }
    /** The view that has the whole room in the village's part of this window as it is turned, clear of the header with the place line, of the
     *  prompt, and of the small map in its corner: the room is lower for that where there is room under it, else further to the left and as much
     *  smaller. */
    fitAt(yaw) {
        const {world, inset, beside} = this.village,
            [width, height] = [window.innerWidth, window.innerHeight],
            {corner} = inset,
            // the picture is moved to the middle of that part, and the corner is measured from the edge of the window
            [half, off] = [(beside[0] + beside[1]) / 2, (beside[1] - beside[0]) / 2],
            key = [width, height, beside, corner, yaw.toFixed(3)].join()
        if (key === this.fitKey) return this.fit
        const view = {
            ...{fov: world.camera.fov, aspect: width / height, yaw, curve: curveOf(this.room)},
            clear: {top: OVER.top / height, bottom: OVER.bottom / height, side: SIDE + half / width},
            corner: corner && [(corner[0] - off) / width, corner[1] / height]
        }
        let fit = null
        for (const aside of corner ? ASIDE : [0]) {
            fit = {...fitOf(this.room.extent, {...view, aside: aside / width}), aside, yaw}
            if (fit.isClear) break
        }
        this.fitKey = key
        return (this.fit = fit)
    }
    /** What the camera looks at. The room stays whole as it turns and as the window changes, unless the person came nearer or went further by
     *  themselves; only a card moves it aside. */
    aim(at, goal) {
        const {village} = this,
            {world, state, isTight, inset, beside} = village,
            was = this.fit,
            fit = this.fitAt(goal.yaw)
        if (was && fit !== was && Math.abs(goal.distance - was.distance) < 0.05) {
            goal.distance = fit.distance
            // nobody turned it: it is so at once
            if (fit.yaw === was.yaw) world.rig.isCut = true
        }
        const {top = 0, bottom = 0, left = beside[0], right = beside[1]} = inset,
            isMoved = inset.left || bottom
        world.setInset(isMoved ? {top, bottom, left, right} : {left, right: right + 2 * fit.aside})
        // near a station whose card takes most of the window the person is looked at, else the room
        return state.looking && isTight ? [at[0], 0, at[1]] : aimOf(this.room.extent, at, goal, fit)
    }

    // ---- what the server says ----

    heard(what) {
        const {village, data} = this
        if (what === "refused") village.heard("refused")
        else if (what === "none") village.shutOut(this.house)
        else if (what === "room") {
            const isOther = JSON.stringify(data.view.layout) !== JSON.stringify(this.view.layout) || JSON.stringify([data.view.zones, data.view.bays]) !== JSON.stringify([this.view.zones, this.view.bays]) // prettier-ignore
            if (isOther) {
                // another zone is open to them, or one is no more: the room is built again around them
                village.enter(this.house, {again: true})
                return
            }
            this.view = data.view
            this.space.stage.setView(this.view)
            village.world.fence()
            village.tell("view")
        } else {
            this.read()
            village.way.look()
            village.tell("readings")
        }
    }
    read() {
        this.readings = Object.fromEntries(this.data.readings.map(reading => [reading.key, reading]))
        this.space.stage.setReadings(this.data.isRead || this.data.readings.length ? this.readings : null)
        this.village.world.wake()
    }

    // ---- where the person is ----

    /** The station, the door and the zone they are at, when they have moved. */
    where(now = false) {
        const {village, room} = this,
            {state, walker} = village,
            [x, z] = walker.at,
            last = this.placed
        if (!now && last && Math.hypot(last[0] - x, last[1] - z) < STEP) return
        this.placed = [x, z]
        const {zone, station, portal, near} = this.whereInRoom(room, walker.at),
            isElsewhere = zone !== state.zone || station !== state.station || portal !== state.portal,
            isIn = zone !== state.zone
        Object.assign(state, {at: walker.at, heading: walker.heading, zone, station, portal, near})
        if (isIn) this.cameTo(zone)
        this.offer()
        if (isElsewhere) village.tell("place")
    }
    /** A secured bay is read as one comes into it, once. */
    cameTo(id) {
        const {data, room, village} = this,
            zone = room.zoneOf(id)
        data.part = zone && zone.access === "bay" && this.isBayOpen[id] ? id : ""
        if (data.part && !village.state.screenOpen) data.readPart()
    }
    /** What can be done where they stand: a door is gone through, a station looked at. */
    offer() {
        const {village, room} = this,
            {state} = village,
            // the room of a meeting says of itself when its door is offered, and what there is at a station (venue-world.mjs)
            isDoorOffered = village.offersDoor ? village.offersDoor(state.portal) : true,
            portal = state.portal && isDoorOffered && room.portalOf(state.portal),
            station = state.station && room.stationOf(state.station)
        let action = null
        if (!portal && station && village.offerAt) action = village.offerAt(station)
        else if (portal) {
            const {id, to} = portal,
                zone = room.zoneOf(to),
                isShut = zone && this.isShut(zone)
            action = {
                kind: isShut ? "closed" : to === "exterior" ? "out" : "door",
                portal: id,
                label: isShut ? t("Not open to you") : to === "exterior" ? t("Go out") : t("Go to {place}", {place: zone.title}), // prettier-ignore
                run: () => this.pass(id)
            }
            // whoever is behind it may open, but to a visitor nobody does
            if (isShut && !village.isVisit && village.others.people.place)
                action.second = {kind: "knock", label: t("Knock"), run: () => village.others.knock(portal.at)}
        } else if (station) {
            const {id, title} = station
            action = {kind: "station", station: id, label: t("Look at {place}", {place: title}), run: () => village.look(id)}
            if (room.counters.some(counter => counter.station === id) && village.others.people.place)
                action.second = {kind: "ring", label: t("Ring the bell"), run: () => village.others.ring(station.at)}
        }
        const keyOf = one => one && [one.kind, one.portal, one.station, one.label, one.second && one.second.kind].join()
        if (keyOf(action) === keyOf(state.action)) return
        state.action = action
        village.tell("action")
    }

    // ---- going about ----

    /** A station or a character by its id; a door by its own with "door-" before it, as a door can be called what it leads to. */
    placeOf(id) {
        const {room} = this,
            spot = id.startsWith("door-") ? room.portalOf(id.slice(5)) : room.stationOf(id)
        if (spot) return {at: spot.stand, heading: spot.heading}
        const one = room.characters.find(character => character.id === id)
        if (!one) return null
        const by = one.station && room.stationOf(one.station)
        return by ? {at: by.stand, heading: by.heading} : {at: [one.at[0], one.at[2] + 1], heading: Math.PI}
    }
    /** Send the person to a station, a door or a point. A door between is passed at once, behind a short fade; one that is closed is gone
     *  to and stays so. */
    goTo(where, how = {}) {
        const {village, room} = this,
            {walker} = village,
            place = Array.isArray(where) ? {at: this.inZone(where)} : this.placeOf(where)
        if (!place) return
        const [here, there] = [walker.at, place.at].map(at => this.zoneAt(room, at))
        if (here && there && here.id !== there.id && this.isShut(there)) {
            const door = room.portals.find(({from, to}) => from === here.id && to === there.id)
            if (door) walker.go(door.stand, {heading: door.heading, ...how})
            village.tell("closed")
            return
        }
        walker.go(place.at, {heading: place.heading, ...how})
        village.world.wake()
    }
    /** The free ground nearest to a point, of the zone the point is in: not that beyond the glass. */
    inZone(at) {
        const {room, village} = this,
            {min, max} = room.extent,
            held = at.map((value, axis) => Math.min(max[axis] - 0.1, Math.max(min[axis] + 0.1, value))),
            zone = this.zoneAt(room, held) || this.zoneAt(room, village.walker.at),
            {grid} = this.space
        if (!zone || this.isShut(zone)) return held
        const own = {...grid, isFree: (column, row) => grid.isFree(column, row) && this.zoneAt(room, grid.middle(column, row)) === zone} // prettier-ignore
        return nearestFree(own, held, 12) || held
    }
    /** Through a door: out to the street, or to its other side. */
    pass(id) {
        const {village, room} = this,
            portal = room.portalOf(id)
        if (!portal) return
        if (portal.to === "exterior") {
            village.goOut()
            return
        }
        if (this.isShut(room.zoneOf(portal.to))) {
            this.goTo("door-" + id)
            village.tell("closed")
            return
        }
        const {walker} = village
        village.look(null)
        walker.cut(() => {
            walker.stand(portal.lands, portal.heading)
            walker.onArrive()
        })
        village.world.wake()
    }
    /** What a click on something of the room does. A book and a reading are picked themselves with a pointer that is fine enough; a finger means
     *  the station they are at. */
    choose({kind, id, station}, {isFine = true} = {}) {
        const {village} = this
        if (kind === "portal") {
            this.pass(id)
            return
        }
        const at = station || id,
            path = isFine && (kind === "book" || kind === "decoration") && this.wayOf({kind, id, station})
        this.goTo(at)
        if (this.space.stage.nudge) this.space.stage.nudge(at)
        if (path) village.openAt(path, at)
        else village.look(kind === "character" ? id : at)
    }
    /** What a book or a reading that is picked opens, or null. */
    wayOf({kind, id, station}) {
        if (kind === "book") {
            const book = booksAt(station, this).find(({name, path}) => (name || path) === id)
            return book ? {path: book.path, parameters: book.parameters} : null
        }
        const {reading} = this.room.decorations.find(one => one.id === id) || {},
            {state, path, parameters} = this.readings[reading] || {}
        return path && ["ok", "zero", "stale"].includes(state) ? {path, parameters} : null
    }

    close() {
        if (this.closed) return
        this.closed = true
        this.data.stop()
    }
}
