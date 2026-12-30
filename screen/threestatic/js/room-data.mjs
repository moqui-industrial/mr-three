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
// A room as it is for the user, and what its stations read: the two transitions of village/Town, `room` and `state`. The readings are asked
// for again after the seconds the server gives, as the town's baskets are (reader.mjs). A failure leaves what is there, marked as old. A
// secured bay is a part of its own, which is read as the person comes into it, or back to it from a page, and at no other time.
import {ASKED, Reader, pauseOf} from "./reader.mjs"

/** A bay of which nothing is known yet. */
const UNREAD = {readings: [], scope: null, isRead: false, failed: false}
/** What was read before a failure: old, and with its time, which the page says as the server did not. */
const kept = readings =>
    readings.map(reading => (["ok", "zero"].includes(reading.state) ? {...reading, state: "stale", isKept: true} : reading))
/** Whether two answers are of two organizations, or of two facilities. */
const isOther = (one, two) =>
    ["organizationPartyId", "facilityId"].some(name => one?.[name] && two?.[name] && one[name] !== two[name])
const keysOf = readings => readings.map(({key}) => key).sort().join() // prettier-ignore

export class RoomData extends Reader {
    /** house: the room's. changed(what) is called with "room", "readings", "stale", "failed", "none" (there is no such room for the user) or
     *  "refused" (the village itself is not open to them any more). `part` is the bay the person is in, or "". */
    constructor({shell, house, base = (shell.linkBasePath || "/qapps") + "/village/Town", changed = () => {}}) {
        super(shell)
        Object.assign(this, {
            base,
            house,
            changed,
            view: null,
            scope: null,
            acts: [],
            main: [],
            parts: {},
            part: "",
            refreshSeconds: 60
        })
    }
    get isThere() {
        return !!this.view
    }
    request(name, more = "") {
        return window.moqui.request(`${this.base}/${name}?house=${encodeURIComponent(this.house)}${more}`)
    }
    ask() {
        const {anew = ""} = this
        this.anew = ""
        return this.request("state", anew)
    }
    /** Asks for the room and for what it reads, side by side; for the bay too where the person comes back into it from a page, which may
     *  have changed what it says. */
    async load() {
        this.asleep = false
        // the server is then asked for what is there after that, and not for what it kept
        const anew = this.view ? "&anew=Y" : "",
            asked = this.askRoom()
        if (this.due !== ASKED) {
            this.anew = anew
            this.read()
        }
        if (this.part) this.readPart(anew)
        if (await asked) this.goOn()
    }
    /** Asks what the room is for them; true where there is one. */
    async askRoom() {
        try {
            const {json} = await this.request("room")
            if (this.stopped) return false
            if (!json || !json.layout) throw new Error("no room")
            const isNew = JSON.stringify(this.view) !== JSON.stringify(json)
            this.view = json
            this.failed = false
            if (isNew) this.changed("room")
        } catch (err) {
            if (this.stopped) return false
            console.info(`The room ${this.house} did not load`, err && err.status)
            if (err && err.status === 403) this.changed("refused")
            else if (err && err.status === 404) this.changed("none")
            else if (!this.view) {
                this.failed = true
                this.changed("failed")
            }
        }
        return !!this.view
    }
    /** Asks for what is read. What failed of the bay is asked for again only as the person wants it. */
    read(byPerson = false) {
        if (byPerson && this.part && this.bayOf(this.part).failed) this.readPart()
        return super.read(byPerson)
    }
    signedIn() {
        if (this.part && !this.asleep && this.bayOf(this.part).failed) this.readPart()
        super.signedIn()
    }
    take(json) {
        const {readings, scope, acts, refreshSeconds} = json || {},
            before = this.isRead && keysOf(this.main)
        this.main = readings || []
        this.scope = scope || null
        this.acts = acts || []
        this.refreshSeconds = refreshSeconds
        // the page asks as it is told
        this.isRead = true
        this.changed("readings")
        // the person is in a bay and chose another organization meanwhile
        const bay = this.parts[this.part]
        if (bay && isOther(bay.scope, this.scope) && !this.isAsking) this.readPart()
        // what is read came or went with a right or with the app, and what stands in the room with it
        if (before !== false && before !== keysOf(this.main)) this.askRoom()
    }
    missed(err) {
        console.info(`What the room ${this.house} reads was not answered`, err && err.status)
        if (err && err.status === 403) {
            this.changed("refused")
            return
        }
        this.stale = true
        this.main = kept(this.main)
        this.changed("stale")
    }
    /** What the secured bay reads that the person is in. */
    async readPart(anew = "") {
        const {part} = this,
            turn = (this.partTurn = (this.partTurn || 0) + 1),
            last = this.bayOf(part)
        const put = bay => {
            this.parts[part] = bay
            this.changed("readings")
        }
        this.isAsking = true
        // asked again after a failure that left nothing
        if (last.failed && !last.isRead) put(UNREAD)
        try {
            const {json} = await this.request("state", "&part=" + encodeURIComponent(part) + anew)
            if (this.stopped || turn !== this.partTurn) return
            this.isAsking = false
            put({readings: (json && json.readings) || [], scope: json && json.scope, isRead: true, failed: false})
        } catch (err) {
            if (this.stopped || turn !== this.partTurn) return
            this.isAsking = false
            console.info(`What ${part} reads was not answered`, err && err.status)
            if (err && err.status === 403) this.changed("refused")
            else put({...last, readings: kept(last.readings), failed: true})
        }
    }
    /** What is known of a bay, which is nothing where that was of another organization. */
    bayOf(part) {
        const bay = this.parts[part]
        return bay && !isOther(bay.scope, this.scope) ? bay : UNREAD
    }
    /** How it is with what the room reads, or a bay of it: "read", or while nothing of it is known "asked" or "failed". */
    stateOf(part = "") {
        const {isRead, failed} = part ? this.bayOf(part) : {isRead: this.isRead, failed: this.stale}
        return isRead ? "read" : failed ? "failed" : "asked"
    }
    get every() {
        return pauseOf(this.refreshSeconds)
    }
    get readings() {
        return [...this.main, ...Object.keys(this.parts).flatMap(part => this.bayOf(part).readings)]
    }
    get isOld() {
        return this.stale || (!!this.part && this.bayOf(this.part).failed)
    }
    /** When the oldest of what is shown was read, or "" where a bay could not be read at all. */
    get asOf() {
        if (!this.stale && this.isOld && !this.bayOf(this.part).isRead) return ""
        return this.readings.map(({asOf}) => asOf).filter(Boolean).sort()[0] || "" // prettier-ignore
    }
}
