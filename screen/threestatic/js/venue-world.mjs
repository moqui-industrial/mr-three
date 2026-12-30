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
// The room of a meeting in 3D, behind the page: what village.mjs is for the town, for the one room of a venue or behind a meeting door. One is open at a
// time, and the town is closed meanwhile (venue.mjs). The person walks there; who else is shown is told by the presence, as in the town; what the
// meeting shows is the stage's (meeting-stage.mjs), and who has no figure has a plaque there. It goes on being drawn while a page lies over it.
import {World} from "./world.mjs"
import {Walker} from "./walker.mjs"
import {Inside} from "./inside.mjs"
import {Theme} from "./pure/theme.mjs"
import {MeetingStage} from "./meeting-stage.mjs"
import {Presence, followSession} from "./presence.mjs"
import {Together} from "./together.mjs"
import {walkingKeys} from "./keys.mjs"
import {Losses} from "./pure/losses.mjs"
import {kindOf, offeredAt, opensOf} from "./pure/meeting-view.mjs"

const t = (text, values) => window.moqui.t(text, values)
const VENUE = "/apps/venue"
/** The kind of a target that is the meeting's own, among those of the room and the figures: its id is what it is and whose, in one. */
const OF_MEETING = "meeting"

/** The room as RoomData has one of the town (room-data.mjs), from what the venue's screen said: nothing in it is read or waits. */
class MeetingRoom {
    constructor({room, changed}) {
        Object.assign(this, {changed, readings: [], acts: [], isRead: true, part: "", scope: null, asOf: "", isOld: false})
        this.view = {
            title: room.title,
            layout: room.layout,
            zones: {back: "open"},
            bays: {},
            characters: [],
            counters: [],
            index: []
        }
    }
    load() {
        this.changed("room")
        return Promise.resolve()
    }
    stateOf() {
        return "read"
    }
    read() {}
    readPart() {}
    pause() {}
    stop() {}
}

/** Opens the room of a meeting that this page is in. Rejects where the browser cannot draw it. host: {level, isDark, onFailed(err), onLeave(), open(what)}. */
export async function openRoom(meeting, host) {
    const room = new VenueWorld(meeting, host)
    try {
        await room.build()
        return room
    } catch (err) {
        room.close()
        throw err
    }
}

export class VenueWorld {
    constructor(meeting, host) {
        const {room, shown, figure, still, chatRoomId} = meeting.place,
            shell = window.moqui.webrootVue
        Object.assign(this, {meeting, host, shell, choices: {shown: shown || "", figure: figure || {}, still: !!still}})
        // what the parts of the village ask of it (inside.mjs, together.mjs): there is no town here and no app of a house
        this.view = {houses: meeting.place.chatUrl ? [{path: "Comms"}] : []}
        this.byId = new Map()
        this.town = {houses: []}
        this.way = {look() {}, changedSpace() {}}
        this.sounds = {play() {}}
        // the look of its room (inside.mjs). A venue has no mods of the person's
        this.theme = new Theme((id, err) => console.error(`Meeting: ${id} was not built`, err))
        Object.assign(this, {
            inside: null,
            inset: {},
            beside: [0, 0],
            isTight: false,
            listeners: new Set(),
            onFrame: null,
            stage: null,
            isFlat: false
        })
        this.roomData = changed => new MeetingRoom({room, changed})
        this.house = `meet.${chatRoomId}`
        this.world = new World({
            roles: room.roles,
            level: host.level || "high",
            dark: host.isDark,
            onSelect: (target, how) => this.choose(target, how),
            onPoint: (target, at) => this.pointAt(target, at),
            onGround: at => (this.others.isPointing ? this.others.pointAt(at) : this.goTo(at)),
            onFrame: now => this.framed(now),
            onLost: isLost => this.lost(isLost)
        })
        const space = {
            id: "",
            town: {},
            extent: {min: [0, 0], max: [1, 1]},
            grid: EMPTY,
            entry: {at: [0.5, 0.5], heading: Math.PI},
            ways: {}
        }
        this.space = space
        this.walker = new Walker(space)
        this.walker.cut = change => this.world.change(change)
        this.walker.onArrive = () => this.where(true)
        this.state = {
            ...{
                at: this.walker.at,
                heading: this.walker.heading,
                yaw: 0,
                space: this.house,
                zone: null,
                station: null,
                portal: null,
                near: []
            },
            ...{pointed: null, house: null, action: null, looking: null, moving: false, still: false, reduced: false, screenOpen: false, level: this.world.level} // prettier-ignore
        }
        this.presence = new Presence({
            client: shell.notificationClient || null,
            ...{choice: this.choices.shown, figure: this.choices.figure},
            keep: choice => this.askShown(choice),
            chatStatus: () => window.moqui.chat?.state?.me?.status,
            spot: () => ({at: this.walker.at, heading: this.walker.heading, gait: this.walker.gait})
        })
        this.presence.on(event => this.heardOthers(event))
        this.others = new Together(this)
        this.others.meet(this.presence)
        this.world.actors.add(this.walker)
        this.world.followed = this.walker
        meeting.figures = () => this.figures()
        this.offs = [
            meeting.on(() => {
                this.world.wake()
                // what there is at the place where they stand
                this.inside?.offer()
            })
        ]
        this.watch()
    }
    async build() {
        const {world, walker} = this,
            inside = await Inside.open(this, this.house)
        if (this.closed) {
            inside.close()
            throw new Error("The meeting was left")
        }
        Object.assign(this, {inside, space: inside.space})
        world.show(inside.space)
        walker.enter(inside.space, inside.space.entry.at, inside.space.entry.heading)
        world.look({distance: inside.fitAt(0).distance, yaw: 0}, true)
        this.stage = MeetingStage.make(world, inside.space)
        // it changes with the picture that is drawn next, and comes after those who walk, as what is over them goes along
        world.actors.add({isOther: true, update: () => void this.showMeeting()})
        const people = world.persons
        // somebody who stands before a plaque is meant first, whichever is nearer
        world.persons = ray => nearer(people(ray), this.pick(ray))
        inside.where(true)
        this.others.dress().then(() => this.others.wearOwn())
        this.presence.enter(this.house)
        this.quiet()
        world.wake()
    }

    // ---- what the page is told ----

    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(what) {
        for (const listener of [...this.listeners])
            try {
                listener(this, what)
            } catch (err) {
                console.error("Meeting", err)
            }
    }
    framed(now) {
        const {state, walker, world} = this
        Object.assign(state, {at: walker.at, heading: walker.heading, yaw: world.rig.now.yaw})
        if (this.steered && world.rig.now.yaw !== this.steered.yaw) this.steer(this.steered.way, this.steered)
        this.where()
        if (walker.moving !== state.moving) {
            state.moving = walker.moving
            this.tell("state")
        }
        if (this.onFrame) this.onFrame(now)
    }
    /** Has the meeting as it is in the picture, and asks for what of the people is in view. */
    showMeeting(now = performance.now()) {
        const {stage, meeting, others, world, isFlat} = this
        if (this.closed || !meeting.isLive) return
        const placeOf = id => {
            const place = id === ME ? {x: this.walker.at[0], z: this.walker.at[1]} : others.placeOf(id)
            return place ? {gait: 0, ...place} : null
        }
        const {cameras, screen} = stage.update(meeting, now, world.level, {placeOf, isFlat})
        meeting.want(cameras, {screen})
    }
    where(now = false) {
        if (this.inside) this.inside.where(now)
    }
    /** What the room or the others say: there is nothing here that is read again. */
    heard() {}
    heardOthers({type, shown, figure}) {
        if (this.closed) return
        if (type === "chosen") {
            Object.assign(this.choices, {shown, figure})
            this.others.wearOwn()
        }
        // who has a figure now has no plaque, and the other way round
        if (type !== "snap" && type !== "say") {
            this.meeting.read()
            this.tell("people")
            this.world.wake()
        }
    }
    /** The figures of this room, for whose in the call they are: whoever is here is in it, so the server says of each which user it is (memberId,
     *  Presence.js); and the person's own while others see them. */
    figures() {
        const {presence} = this
        if (presence.state !== "in") return {others: [], own: null}
        return {
            others: presence.people.map(({id, memberId, tab}) => ({id, userId: memberId, tab})),
            own: presence.shown ? ME : null
        }
    }
    /** Where others see the person from now on, "all" or "none". Resolves to why it was not kept, or "". */
    async setShown(shown) {
        try {
            await this.presence.kept.set(shown)
            return ""
        } catch (err) {
            return [].concat(err?.json?.errors || t("That did not come through. Try again.")).join(" ")
        }
    }
    async askShown(shown) {
        const {chatRoomId} = this.meeting.place,
            params = {chatRoomId, ...(shown ? {shown} : {})},
            {json} = await window.moqui.request(`${VENUE}/seen${shown ? "" : "?" + new URLSearchParams(params)}`, shown ? {method: "POST", params} : {}) // prettier-ignore
        return json.shown || ""
    }

    // ---- going about ----

    goTo(where, how = {}) {
        this.look(null)
        this.inside.goTo(where, how)
    }
    choose(target, how) {
        const [what, of] = target.kind === OF_MEETING ? target.id.split(" ") : []
        // a wall is part of its station, whose own shape is in front of what hangs on it
        const {picked} = this,
            isOn =
                target.kind !== "person" &&
                !!picked?.opens &&
                !!picked.station &&
                picked.station === (target.station || target.id)
        if (what) this.takeUp(what, of)
        else if (isOn) this.takeUp(picked.kind, picked.legId)
        else if (!this.others.takes(target)) this.inside.choose(target, how)
        else {
            // somebody's figure leads where their plaque does
            const person = this.meeting.people.find(({figure}) => figure === target.id)
            if (person) this.host.open({what: "plaque", opens: {legId: person.legId}})
        }
    }
    /** Something the meeting shows was chosen: what it leads to is the page's (venue-page.mjs). */
    takeUp(what, of) {
        const {opens} = this.picked || {}
        this.host.open({what, of, opens})
    }
    pick(ray) {
        const found = this.meeting.isLive ? this.stage.pick(ray) : null
        this.picked = found
        return found && {kind: OF_MEETING, id: `${found.kind} ${found.legId || ""}`, distance: found.distance}
    }
    pointAt(target, at) {
        const next = target ? {...target, at} : null,
            keyOf = one => one && [one.kind, one.id, one.station].join()
        if (keyOf(next) === keyOf(this.state.pointed)) return
        this.state.pointed = next
        this.tell("pointed")
    }
    /** A place of the room that was chosen: what it has is in the text of the meeting. */
    look(id) {
        if (id) this.host.open({what: kindOf(id), of: "", opens: null})
    }
    /** The door is offered once they have been away from it: whoever came in this moment, and presses Enter, does not mean to leave. */
    offersDoor(portal) {
        if (!portal) this.hasWalked = true
        return !!this.hasWalked
    }
    /** What a place of the room has by now, which is opened from there as by a click on it; null where there is nothing. */
    offerAt({id}) {
        const label = offeredAt(this.meeting, id, t)
        if (!label) return null
        const opens = opensOf(this.meeting, id)
        return {kind: "station", station: id, label, run: () => this.host.open({what: kindOf(id), of: "", opens})}
    }
    act() {
        const {action} = this.state
        if (action) action.run()
        return !!action
    }
    steer(way, {run = false} = {}) {
        const {yaw} = this.world.rig.now,
            [sin, cos] = [Math.sin(yaw), Math.cos(yaw)]
        this.walker.steer(way && [way[0] * cos + way[1] * sin, way[1] * cos - way[0] * sin], run)
        this.steered = way && {way, run, yaw}
        this.world.wake()
    }
    turn(direction) {
        this.world.turn(direction)
    }
    zoom(factor) {
        this.world.zoom(factor)
    }
    /** Out of the door is out of the meeting. */
    goOut() {
        this.host.onLeave()
    }
    openAt() {}
    openPage(path, parameters) {
        this.shell.setUrl(`/qapps/${path}?${new URLSearchParams(parameters)}`)
    }
    enter() {}
    shutOut() {
        this.host.onFailed(new Error("The room is not there"))
    }

    // ---- the page and the room ----

    /** Another page lies over the room, or none: it is drawn on, and takes no keys meanwhile. */
    setCovered(isCovered) {
        this.state.screenOpen = isCovered
        this.keys.release()
        this.world.wake()
    }
    /** What is shown lies flat over the room (flat.mjs). */
    setFlat(isFlat) {
        this.isFlat = isFlat
        this.world.wake()
    }
    /** What of the window the page has over the room: at its left and right, and from its edges. */
    cover({beside = [0, 0], ...inset}) {
        Object.assign(this, {inset, beside})
        this.world.wake()
    }
    quiet() {
        const {classList} = document.body,
            reduced =
                classList.contains("m-motion-reduce") ||
                (matchMedia("(prefers-reduced-motion: reduce)").matches && !classList.contains("m-motion-full")),
            still = reduced || this.choices.still
        Object.assign(this.state, {still, reduced})
        this.world.still = this.walker.still = still
        this.world.wake()
    }
    watch() {
        this.keys = walkingKeys({
            isOn: () => !this.state.screenOpen && !this.isFlat && !this.closed,
            steer: (way, how) => this.steer(way, how)
        })
        const dress = () => {
            const isDark = document.body.classList.contains("body--dark")
            if (isDark !== this.world.dark) this.world.setDark(isDark)
            this.quiet()
        }
        const theme = new MutationObserver(dress),
            motion = matchMedia("(prefers-reduced-motion: reduce)")
        theme.observe(document.body, {attributes: true, attributeFilter: ["class"]})
        motion.addEventListener("change", dress)
        this.offs.push(
            () => theme.disconnect(),
            () => motion.removeEventListener("change", dress),
            followSession(this.presence, this.shell)
        )
    }
    /** The browser took the drawing away: when it does not give it back at once, or does it twice in a short time, the meeting goes on as text. */
    lost(isLost) {
        clearTimeout(this.waiting)
        if (!isLost) return
        const giveUp = () => this.host.onFailed(new Error("The drawing was lost"))
        this.losses = this.losses || new Losses()
        if (this.losses.isAgain()) giveUp()
        else this.waiting = setTimeout(giveUp, 5000)
    }
    close() {
        if (this.closed) return
        this.closed = true
        clearTimeout(this.waiting)
        this.meeting.figures = () => ({others: [], own: null})
        this.meeting.read()
        this.meeting.want({})
        this.keys.end()
        this.offs.forEach(off => off())
        // before the room it is in is given back
        if (this.stage) this.stage.dispose()
        this.presence.close()
        this.others.stop()
        if (this.inside) this.inside.close()
        this.listeners.clear()
        this.world.dispose()
    }
}
/** The person's own figure, which the presence tells nobody of but the others. */
const ME = "me"
/** The ground before there is a room. */
const EMPTY = {columns: 1, rows: 1, cell: 1, isFree: () => true, cellOf: () => [0, 0], middle: () => [0.5, 0.5]}
const nearer = (one, two) => (one && two ? (two.distance < one.distance - 0.3 ? two : one) : one || two)
