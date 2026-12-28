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
// The meeting doors of the street for who walks there (pure/meeting-doors.mjs): which there are is asked of the server each time the town is come to, and
// of those the person may join the call store tells how they change (moqui.call.watchRooms). At one of them they can look in, which joins nothing yet;
// at another they can knock, and learn no more than what somebody inside answers (knocks.mjs).
// hemp: mr-three:outline/MeetingRooms#edoor
import {AT_DOOR, KIND, placeDoors} from "./pure/meeting-doors.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** Milliseconds in which the doors are not asked for again. */
const FRESH = 60000,
    SOON = 400

/** Of what is offered where somebody stands (village.mjs, inside.mjs), first or second, the knock or the bell; or undefined. */
export const knockOf = action => [action, action?.second].find(one => ["knock", "ring"].includes(one?.kind))

export class MeetingDoors {
    constructor(village) {
        Object.assign(this, {
            village,
            doors: [],
            placed: [],
            known: new Set(),
            askedAt: -Infinity,
            closed: false,
            knockedAt: new Set()
        })
        // who is let into a chat room, or is out of one, has other doors at once
        const {me} = window.moqui.call || {},
            client = window.moqui.webrootVue?.notificationClient
        this.offPush = me && client?.registerListener ? client.registerListener("chatUser:" + me, given => this.heard(given)) : () => {} // prettier-ignore
    }
    heard({message} = {}) {
        let said = message
        if (typeof message === "string")
            try {
                said = JSON.parse(message)
            } catch (err) {
                return
            }
        if (said?.kind !== "room" || !["joined", "left"].includes(said.action)) return
        // several come at once, as for who is let into the village
        clearTimeout(this.soon)
        this.soon = setTimeout(() => {
            this.askedAt = -Infinity
            this.load()
        }, SOON)
    }
    async load() {
        const {village} = this
        if (this.closed || performance.now() - this.askedAt < FRESH) return
        this.askedAt = performance.now()
        try {
            const {json} = await window.moqui.request(`${village.three.townUrl()}/meetings`)
            if (!this.closed && Array.isArray(json?.doors)) this.take(json.doors)
        } catch (err) {
            this.askedAt = -Infinity
            console.info("The meeting doors were not read", err?.status)
            // who may not ask has none
            if (err?.status === 403) this.take([])
        }
    }
    take(doors) {
        const {call, Vue} = {call: window.moqui.call, Vue: window.Vue},
            ids = doors.map(({chatRoomId}) => chatRoomId).filter(Boolean)
        this.stop()
        this.known.clear()
        this.doors = doors
        // one they knocked at is theirs by now
        for (const {house, title, chatRoomId} of doors)
            if (chatRoomId && this.knockedAt.delete(house)) this.say(t("You can go in now: {title}", {title}))
        if (call?.watchRooms && ids.length) {
            const end = call.watchRooms(ids, {through: "/apps/venue"}),
                unwatch = Vue.watch(
                    () => ids.map(id => ({...call.state.roomCalls[id]})),
                    calls => this.changed(ids, calls)
                )
            this.stop = () => {
                unwatch()
                end()
                this.stop = () => {}
            }
        }
        this.show()
    }
    stop() {}
    /** A meeting began, somebody came or went, or it is theirs no more, and then its door says so as to anybody else. */
    changed(ids, calls) {
        const now = new Map(ids.map((id, at) => [id, calls[at]]))
        const next = this.doors.map(door => {
            const call = now.get(door.chatRoomId)
            // before the store has asked it is as the server said it with the doors
            if (!call || !("callSessionId" in call)) return this.known.has(door.chatRoomId) ? {house: door.house} : door
            this.known.add(door.chatRoomId)
            return {...door, callSessionId: call.callSessionId, inCount: call.inCount}
        })
        if (JSON.stringify(next) === JSON.stringify(this.doors)) return
        this.doors = next
        this.show()
    }
    /** Puts them in the street, with what they say by now. */
    show() {
        const {village, doors} = this,
            {town, stage} = village,
            {grid} = village.street
        const placed = new Map(this.placed.map(door => [door.house, door]))
        // one that stands there stays where it is
        this.placed = doors.length ? placeDoors(town, grid, doors, t).map(door => ({...door, ...(placed.has(door.house) ? pick(placed.get(door.house)) : {})})) : [] // prettier-ignore
        town.objects = [...(town.objects || []).filter(({kind}) => kind !== KIND), ...this.placed]
        if (stage?.setMeetings) stage.setMeetings(this.placed)
        if (village.inside) return
        village.where(true)
        village.tell("meetings")
    }
    /** The door the person stands at, or null: they are nearer to it than to the way into its house. */
    at([x, z]) {
        const farTo = ([px, pz]) => Math.hypot(px - x, pz - z),
            near = this.placed.filter(({goal}) => farTo(goal) < AT_DOOR).sort((a, b) => farTo(a.goal) - farTo(b.goal))[0]
        return near || null
    }
    actionOf(door) {
        const {id, isTheirs, title} = door
        return {kind: isTheirs ? "meeting" : "knock", thing: id, label: isTheirs ? t("Meeting: {title}", {title}) : t("Knock"), run: () => (isTheirs ? this.look(door) : this.knock(door))} // prettier-ignore
    }
    /** The view before the meeting, which the page shows over the town. */
    look({chatRoomId}) {
        this.village.meeting = chatRoomId
        this.village.tell("meeting")
    }
    async knock({house}) {
        const {village} = this
        try {
            const {json} = await window.moqui.request(`${village.shell.basePath || "/apps"}/village/Town/knock`, {
                method: "POST",
                params: {house}
            })
            if (json?.text) this.knockedAt.add(house)
            this.say(json?.text || [].concat(json?.errors || []).join(" "))
        } catch (err) {
            this.say([].concat(err?.json?.errors || t("That did not come through. Try again.")).join(" "))
        }
    }
    say(text) {
        if (text) window.moqui.notifyMessages?.([{type: "info", message: text}])
    }
    close() {
        this.closed = true
        clearTimeout(this.soon)
        this.offPush()
        this.stop()
    }
}
const pick = ({at, goal, turn, out}) => ({at, goal, turn, out})
