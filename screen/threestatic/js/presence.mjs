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
// The others in the place the person is in: the street, or a room behind a door. It says on the page's own notification socket where the person
// walks, and has those the server tells of (docs/tools/Comms.md of mr-moqui, Rooms). Who may be told of whom is the server's, by each
// person's rights and choice; here nothing is even said where they chose not to be shown. Nothing of it is kept, in the browser either.
import {Choice} from "./choice.mjs"
import {Tracks} from "./pure/tracks.mjs"

/** Milliseconds between two reports of a person who moves, and between two of one who stands. */
const STEP = 200,
    // a page's timer is never quite on time, and a report that waits for the next beat is one that is missing
    EARLY = STEP * 0.7,
    STILL = 20000
/** So long a page may be hidden before its person is gone from the place. */
const HIDDEN = 60000
/** After these the page joins again by itself, so many milliseconds later. After any other it does not: another page of the person took the
 *  place, or it is not there for them. */
const AGAIN = {gone: 2000, full: 60000}
/** What the person chose is told to all their pages by this topic (PresenceServices store#Presence). */
const CHOSEN = "ThreeSeen"

const messageOf = ({message}) => {
    try {
        return (typeof message === "string" ? JSON.parse(message) : message) || {}
    } catch (err) {
        return {}
    }
}
const spotOf = ([id, x, z, turn, gait]) => ({id, x: x / 100, z: z / 100, turn: (turn * Math.PI) / 180, gait})

/** Whether a choice (THREE_SHOWN) shows a person in a place; script/Seen.js has the same rule, which holds. isAtWork: they stand in the street only
 *  because an app is open, at its house. That says what they work in, so who is shown in the streets alone is not there meanwhile. */
export const isShownIn = (choice, place, isAtWork = false) =>
    choice === "all" || (choice === "town" && place === "street" && !isAtWork)

/**
 * client is the page's notification client, or null where there is none; spot() is where the person is, {at: [x, z] in metres, heading in radians,
 * gait: 0 stands, 1 walks, 2 runs, 3 sits}; choice is theirs, and keep(choice) has the server keep one, or asks for the one it has (choice.mjs);
 * chatStatus() is their own in the chat, where the page knows it; figure is the look they chose, {chance} for by chance; tab is the id of the browser's
 * tab, which has a figure of its own: the page's own (moqui.tab), or "" where it has none, and then the newest page of the person is the one that is there.
 *
 * `state` is "off" (they are in no place, or chose not to be shown), "asked", "in", "away" (the page is hidden or the connection is lost) or
 * "refused", with the server's word in `why`: "elsewhere" where a tab that came later has its place. While it is "in": `place`; `shown`, false while the server shows them to nobody, for their chat status where `isInvisible`;
 * `outside`, whether they are a visitor from outside, and then `name`, what the others are told they are called, or null; `voice`, whether those there can talk to each other (voices.mjs);
 * `people`, each {id, name or null, figure, status, userId?, memberId? the user in a meeting's place, which is no leave to write to them, tab? where the page is told of more than one tab of theirs, outside? for a visitor
 * from outside, own? for one of the person's own other tabs}; `tab`, what tells this one apart from those; `marks`, the ids of those behind a glass, of whom nothing else is known; and
 * `more`, how many are there besides. Where each is, is at(id, now).
 *
 * A listener is given {type: "joined" | "people" | "snap" | "say" | "left", ...the frame's own}, and {type: "chosen", shown, figure} as they chose
 * otherwise. One that comes later than somebody is told of nobody until the next `joined`.
 */
export class Presence {
    constructor({
        client,
        spot,
        choice = "",
        figure = {},
        showsName = false,
        tab = window.moqui.tab?.id || "",
        keep = async () => this.choice,
        chatStatus = () => "",
        now = () => performance.now(),
        doc = document
    }) {
        Object.assign(this, {
            client,
            spot,
            choice,
            figure,
            showsName,
            ownTab: tab,
            chatStatus,
            now,
            doc,
            listeners: new Set(),
            number: 0,
            wanted: "",
            tracks: new Tracks()
        })
        this.isInvisible = this.isAtWork = false
        this.kept = new Choice({ask: keep, hold: value => this.choose(value), now})
        this.empty("off")
        if (!client) return
        const hear = message => this.hear(message),
            seen = () => this.tick()
        doc.addEventListener("visibilitychange", seen)
        // a listener of all topics is told of none it did not ask for
        this.offs = [
            client.registerListener("ALL", hear),
            client.registerListener(CHOSEN, () => {}),
            client.onState(state => (state === "open" ? this.back() : this.lose())),
            () => doc.removeEventListener("visibilitychange", seen)
        ]
        this.timer = setInterval(() => this.tick(), STEP)
    }
    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(event) {
        for (const listener of this.listeners)
            try {
                listener(event, this)
            } catch (err) {
                console.error("Presence", err)
            }
    }
    empty(state) {
        Object.assign(this, {
            state,
            place: "",
            me: null,
            tab: "",
            shown: false,
            outside: false,
            name: null,
            voice: false,
            full: [],
            veiled: [],
            more: 0,
            sent: null,
            rejoinAt: 0
        })
        this.byId = new Map()
        this.tracks.clear()
    }
    get people() {
        return [...this.byId.values()]
    }
    get marks() {
        return [...this.tracks.byId].filter(([, {kind}]) => kind === "veiled").map(([id]) => id)
    }
    at(id, now = this.now()) {
        return this.tracks.at(id, now)
    }
    isMoving(now = this.now()) {
        return this.tracks.isMoving(now)
    }

    // ---- being there ----

    /** The person is in a place now, "street" or the id of a house; "" for none. */
    enter(place) {
        if (place === this.wanted) return
        this.leave()
        this.wanted = place
        this.join()
    }
    /** An app is open over the town, or none any more: the person stands at its house, and did not walk there. */
    work(isAtWork) {
        const was = this.isWanted()
        this.isAtWork = isAtWork
        if (was === this.isWanted()) return
        this.leave()
        this.join()
    }
    /** They chose otherwise, here or on another page of theirs (`kept` says what of it holds). */
    choose(choice) {
        if (choice === this.choice) return
        this.choice = choice
        // the server is asked anew, which answers by the choice
        this.renew()
        this.tell({type: "chosen", shown: choice, figure: this.figure})
    }
    /** They chose to look otherwise, on this page or another of theirs: those who see them are told at once. */
    wear(figure) {
        const keyOf = look => JSON.stringify(Object.entries(look).sort())
        if (keyOf(figure) === keyOf(this.figure)) return
        this.figure = figure
        if (this.isThere()) this.renew()
        this.tell({type: "chosen", shown: this.choice, figure})
    }
    /** Whether a visitor's name is told to everybody (THREE_SHOW_NAME), as they chose here or on another page of theirs: from now on it is so. */
    nameBy(showsName) {
        if (showsName === this.showsName) return
        this.showsName = showsName
        if (this.isThere()) this.renew()
        this.tell({type: "chosen", shown: this.choice, figure: this.figure})
    }
    isWanted() {
        return !!this.wanted && !this.closed && isShownIn(this.choice, this.wanted, this.isAtWork)
    }
    isThere() {
        return this.state === "asked" || this.state === "in"
    }
    isOpen() {
        return !!this.client && this.client.isOpen()
    }
    /** Nothing waits for a socket that is not open: it would be sent when it is no longer true. */
    send(frame) {
        if (!this.isOpen()) return false
        // the server knows the family by its first member
        this.client.send(frame)
        return true
    }
    spotNow() {
        const {at, heading, gait} = this.spot(),
            turn = Math.round((heading * 180) / Math.PI) % 360
        return {at: at.map(part => Math.round(part * 100) / 100), turn: turn < 0 ? turn + 360 : turn, gait}
    }
    join() {
        if (!this.isWanted()) return
        this.empty("away")
        if (this.doc.hidden && this.isLongHidden()) return
        if (this.ask()) this.state = "asked"
    }
    /** Asks for the place with where they are; the last one asked for is the one that is answered. */
    ask() {
        const {gait, ...spot} = this.spotNow(),
            of = this.ownTab ? {tab: this.ownTab} : {}
        if (!this.send({room: "join", place: "three/" + this.wanted, ...spot, no: ++this.number, ...of})) return false
        // that said where they are, as one who stands
        this.sent = {text: JSON.stringify({...spot, gait: 0}), now: this.now()}
        return true
    }
    /** What the server says of them, or whom it tells them of, may be another now: it is asked anew, and until it answers they are there as they were,
     *  to the others too. Who is not to be there any more is gone at once. */
    renew() {
        if (this.state === "in" && this.isWanted()) this.ask()
        else {
            this.leave()
            this.join()
        }
    }
    leave(state = "off") {
        if (this.isThere()) this.send({room: "leave"})
        this.over(state, "")
    }
    lose() {
        this.isLost = true
        if (this.isThere()) this.over("away", "lost")
    }
    back() {
        // what was chosen on another page meanwhile was not heard here
        if (this.isLost) this.kept.read()
        const {isRenewed} = this
        this.isLost = this.isRenewed = false
        // not where the server ended it: it is no other for a new connection, but for one of a new session
        if (this.state !== "refused" || (isRenewed && this.why !== "elsewhere")) this.join()
    }
    /** They signed in again, on this page or in another tab. The connection is still of the session that ended, and all that is asked by it is refused: a new
     *  one is made at once, and they are asked for again as it is there. */
    signedIn() {
        const {client} = this
        if (this.closed || !client?.wake) return
        this.isRenewed = true
        this.lose()
        client.webSocket?.close()
        client.wake()
    }
    over(state, why) {
        const wasThere = this.state === "in",
            {place} = this
        this.empty(state)
        this.why = why || ""
        if (wasThere || why) this.tell({type: "left", place, why})
    }
    isLongHidden() {
        return !!this.hiddenAt && this.now() - this.hiddenAt > HIDDEN
    }
    tick() {
        const now = this.now()
        this.hiddenAt = this.doc.hidden ? this.hiddenAt || now : 0
        if (this.state === "away" && !this.doc.hidden && this.isOpen() && (!this.rejoinAt || now >= this.rejoinAt)) this.join()
        if (!this.isThere()) return
        if (this.isLongHidden()) {
            this.leave("away")
            return
        }
        const spot = this.spotNow(),
            text = JSON.stringify(spot),
            {sent} = this
        if (sent && now - sent.now < (text === sent.text ? STILL : EARLY)) return
        if (this.send({room: "at", ...spot})) this.sent = {text, now}
    }
    /** A word to those there, or to the one of an id: one of the eight every place knows (wave, nod, point ...), or one of a mod, which may have a text
     *  of up to 80 characters. */
    say(what, {to, at, text} = {}) {
        return (
            this.state === "in" &&
            this.send({room: "say", what, ...(to ? {to} : {}), ...(at ? {at} : {}), ...(text === undefined ? {} : {text})})
        )
    }

    // ---- what is told ----

    hear(message) {
        if (this.closed || !message) return
        const {room, topic} = message
        if (topic === CHOSEN) {
            const {shown, figure, showsName} = messageOf(message)
            this.kept.told(shown || "")
            if (figure) this.wear(figure)
            if (typeof showsName === "boolean") this.nameBy(showsName)
        } else if (topic === "userStatus") this.hearStatus(messageOf(message))
        else if (room === "joined") this.joined(message)
        else if (room === "left") this.left(message)
        else if (this.state === "in" && message.place === this.place) {
            if (room === "people") this.roster(message)
            else if (room === "snap") this.snap(message)
            else if (room === "say") this.word(message)
        }
    }
    /** The person's own chat status, set on any page of theirs, whether they are at it and whether they are in a call: the others see it at once, and
     *  not with the server's next look. */
    hearStatus({self, status, presence = "", inCall = false}) {
        if (!self || !status) return
        const isInvisible = status === "invisible",
            said = [status, presence, inCall].join(),
            isKnown = this.said === said && (this.state !== "in" || this.shown !== isInvisible)
        Object.assign(this, {isInvisible, said})
        if (isKnown || !this.isThere()) return
        // nobody sees them until the server has answered
        if (isInvisible) this.leave()
        this.renew()
    }
    joined(message) {
        const {place, no, me, tab, full, veiled, shown, voice, people, outside, name} = message
        // an answer to a place that was left meanwhile, or to an earlier time in this one
        if (!this.isThere() || no !== this.number || place !== "three/" + this.wanted) return
        Object.assign(this, {
            state: "in",
            place,
            me,
            tab: tab || "",
            full: full || [],
            veiled: veiled || [],
            shown: !!shown,
            outside: !!outside,
            name: name || null,
            // the server speaks of the place: a visitor hears nobody
            voice: !!voice && !outside,
            more: 0
        })
        this.isInvisible = !shown && (this.isInvisible || this.chatStatus() === "invisible")
        this.byId = new Map((people || []).map(person => [person.id, person]))
        // where each is comes with the next word, for whom there is one; who is still there is where they were until then
        for (const [id, {kind}] of [...this.tracks.byId]) if (kind !== "full" || !this.byId.has(id)) this.tracks.drop(id)
        this.tell({...message, type: "joined"})
    }
    /** Who came or is another now, and who went. */
    roster(message) {
        for (const id of message.out || []) {
            this.byId.delete(id)
            this.tracks.drop(id)
        }
        for (const person of message.in || []) this.byId.set(person.id, person)
        this.tell({...message, type: "people"})
    }
    snap(message) {
        const now = this.now()
        this.tracks.take("full", (message.at || []).map(spotOf), now)
        this.tracks.take(
            "veiled",
            (message.veiled || []).map(([id, x, z, moving]) => spotOf([id, x, z, 0, moving ? 1 : 0])),
            now
        )
        this.more = message.more || 0
        this.tell({...message, type: "snap"})
    }
    word(message) {
        this.tell({...message, type: "say", at: message.at && message.at.map(part => part / 100)})
    }
    left(message) {
        const {place, why} = message
        if (place !== "three/" + this.wanted || !this.isThere()) return
        const after = AGAIN[why]
        this.over(after ? "away" : "refused", why)
        if (after) this.rejoinAt = this.now() + after
    }
    close() {
        if (this.closed) return
        this.leave()
        this.closed = true
        clearInterval(this.timer)
        for (const off of this.offs || []) off()
        this.listeners.clear()
    }
}

/** Has a presence go along with the session of the page: `shell`, its root component, has another token as they signed in again, and none from when
 *  somebody else signed in in this browser. That one is not the person who stands here. Answers what ends it. */
export const followSession = (presence, shell) =>
    shell.$watch(
        () => shell.moquiSessionToken,
        token => (token ? presence.signedIn() : presence.close())
    )
