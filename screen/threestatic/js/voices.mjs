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
// Talking to who is near (moqui.voice, docs/ui/Qvt-Client.md of mr-moqui, Talking in a place), beside the presence (presence.mjs): how loud each of
// the others is by where they are drawn, that nothing is heard through a door before the server knows of it, and what turns the microphone off here.
// Who hears whom is the server's. Listening and the microphone are two choices, both off at first, and neither is kept anywhere. The page reads `state`
// as it is told "voices" (talk-page.mjs).
// hemp: mr-three:outline/TownWalk#etalk
import {offText, openText, volumesOf, waitText, whereText} from "./pure/earshot.mjs"
import {whyNobody} from "./seen.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** Milliseconds between two looks at how far away those are who have the microphone on. */
const TICK = 100
/** So long somebody hears nobody before that is said: a line that was lost has mostly another by then. */
const PATIENCE = 3000
const OFF = {state: "off", why: "none", listen: false, mic: false, micWhy: "", isSilent: false, slots: []}
/** What is not as they wanted it is also written, for who does not hear the page (tell of together.mjs). */
const WRITTEN = {isTheirs: true, isMine: true}
/** What says how they are heard, which comes with the first place that has voices. */
const loadVoice = () => window.moqui.loadScript("/js/WebrootVoice.js", null, () => !!window.moqui.voice)

export class Voices {
    constructor(village, {load = loadVoice, doc = document} = {}) {
        Object.assign(this, {
            ...{village, load, doc, voice: null, timer: 0},
            // whether there are voices for this page, by the server's last word; and whether the person has seen what is said of them
            isOffered: false,
            isRead: false,
            // the microphone was asked for and there is no answer yet; and why it is off, where moqui.voice does not know
            isAsking: false,
            micWhy: "",
            press: 0,
            untold: ""
        })
        this.ground = this.groundNow()
        this.offs = [village.presence.on(({type}) => this.hear(type))]
    }
    /** moqui.voice's own, or that nothing is on. */
    get state() {
        return this.voice ? this.voice.state : OFF
    }
    hear(type) {
        const {presence} = this.village
        if (type === "joined") {
            this.isOffered = !!this.voice && presence.voice
            if (presence.voice && !this.voice) this.open()
            this.changedHere()
        } else if (type === "snap") {
            if (this.timer) this.turnUp()
        } else if (type === "people" || type === "left") this.changedHere()
    }
    async open() {
        if (this.opening) return
        this.opening = true
        try {
            await this.load()
            if (this.closed) return
            const {presence} = this.village
            // null where the browser cannot
            this.voice = window.moqui.voice.open({client: presence.client})
            if (!this.voice) return
            this.offs.push(this.voice.on((state, was) => this.changed(state, was)))
            this.isOffered = presence.voice
            this.changedHere()
        } catch (err) {
            console.error("The voices did not come", err)
        } finally {
            this.opening = false
        }
    }
    changedHere() {
        this.follow()
        this.village.tell("voices")
    }

    // ---- how loud each one is ----

    /** The others by their cards; made-up people have no voice. */
    get cards() {
        const {others, presence} = this.village
        return others.presence === presence ? [...others.people.roster.values()] : []
    }
    /** Looks at how far away they are for as long as there is somebody to hear. */
    follow() {
        const {listen, state} = this.state,
            isNeeded = listen && state !== "off" && this.cards.some(({speaks, isOwn}) => speaks && !isOwn)
        if (isNeeded) {
            if (!this.timer) this.timer = setInterval(() => this.turnUp(), TICK)
            this.turnUp()
        } else if (this.timer) {
            this.timer = clearInterval(this.timer)
            this.voice.volumes({})
        }
    }
    turnUp() {
        const {village} = this,
            {presence, others, world} = village
        this.look()
        this.voice.volumes(
            volumesOf(this.cards, {
                at: presence.spot().at,
                zoneOf: at => this.zoneOf(at),
                // while a page lies over the town, or its window is hidden, nobody is drawn
                placeOf: id => (world.held || this.doc.hidden ? presence.at(id) : others.placeOf(id))
            })
        )
    }

    // ---- where the person is ----

    /** The room the person is in for the others too, or null in the street, where they also are with the app of another house open. */
    get inside() {
        const {inside, working} = this.village
        return working ? null : inside
    }
    /** What of the place one hears is heard in: a zone of the room, or the streets. */
    zoneOf(at) {
        const {inside} = this
        return inside ? (inside.zoneAt(inside.room, at) || {}).id || "" : "street"
    }
    groundNow() {
        const {inside, village} = this
        return inside ? inside.house + " " + this.zoneOf(village.walker.at) : "street"
    }
    /** They went through a door or into another part of the room: it is silent before the server knows where they are. */
    look() {
        const ground = this.groundNow()
        if (ground === this.ground) return
        this.ground = ground
        this.micWhy = ""
        if (this.voice) this.voice.hush()
        this.village.tell("voices")
    }
    /** {house, zone} by their titles, for what is said. */
    get where() {
        const {inside, village} = this
        if (!inside) return {house: "", zone: ""}
        const {room, view} = inside,
            zone = room.zones.length > 1 && inside.zoneAt(room, village.walker.at)
        return {house: view.title, zone: (zone && zone.title) || ""}
    }
    get whereText() {
        return whereText(this.where, t)
    }
    get openText() {
        return openText(this.where, t)
    }
    /** Why they hear nobody though they listen, or "". */
    get waitText() {
        const {presence} = this.village,
            unseen = whyNobody(presence.wanted, presence)
        return this.state.listen ? waitText(this.state, t, unseen ? unseen.text : "") : ""
    }
    /** Why the microphone is off though they turned it on, or "". */
    get offText() {
        return offText(this.state.mic || this.isAsking ? "" : this.micWhy || this.state.micWhy, t)
    }

    // ---- what the person does, each in the press itself: the browser lets nothing play, and gives no microphone, after it ----

    async listen(isOn = !this.state.listen) {
        const {voice} = this
        if (!voice) return
        const asked = voice.listen(isOn)
        this.changedHere()
        if (!isOn) {
            this.say(t("You hear nobody any more"))
            return
        }
        const {ok} = await asked
        if (this.closed || !this.state.listen) return
        this.say(ok ? t("You hear who is near") : this.waitText, ok ? {} : WRITTEN)
    }
    async speak(isOn = !(this.state.mic || this.isAsking)) {
        const {voice} = this
        if (!voice) return
        if (!isOn) {
            this.turnOff()
            this.say(t("Your microphone is off"))
            return
        }
        const press = ++this.press
        Object.assign(this, {isAsking: true, micWhy: ""})
        const asked = voice.speak(true)
        this.village.tell("voices")
        const {ok, why} = await asked
        // it was turned off meanwhile
        if (this.closed || press !== this.press) return
        Object.assign(this, {isAsking: false, micWhy: ok ? "" : why})
        this.village.tell("voices")
        this.say(ok ? this.openText : offText(why, t), ok ? {} : WRITTEN)
    }
    /** Off by the page itself, for a reason of its own or because they want it so. */
    turnOff(micWhy = "") {
        const wasOn = this.state.mic || this.isAsking
        this.press++
        Object.assign(this, {isAsking: false, isOwn: true})
        if (this.voice) this.voice.speak(false)
        this.isOwn = false
        if (wasOn || !micWhy) this.micWhy = micWhy
        this.village.tell("voices")
        return wasOn
    }
    /** A page opens over the town, and with it the line that says that the microphone is on is gone. It is said as the town's page is there again. */
    cover() {
        const {others} = this.village
        if (this.turnOff("app")) others.unsaid = [others.unsaid, this.offText].filter(Boolean).join(". ")
    }
    /** They look in at a meeting, or no longer. */
    rest(isResting) {
        if (this.voice) this.voice.rest(isResting)
    }

    // ---- what is done to them ----

    changed(state, was) {
        if (state.mic) this.micWhy = ""
        if (was.mic && !state.mic && !this.isOwn) this.tellOf(offText(state.micWhy || "later", t))
        // a line that was lost came back
        if (!was.mic && state.mic && !this.isAsking) this.say(this.openText)
        clearTimeout(this.missing)
        if (state.listen && state.state === "wait" && ["later", "notShown"].includes(state.why))
            this.missing = setTimeout(() => this.say(this.waitText, {...WRITTEN, how: "aside"}), PATIENCE)
        this.changedHere()
    }
    /** It is written too, once what else changes with it is on the page, and once the page is looked at. */
    async tellOf(text) {
        this.untold = text
        await null
        this.seen()
    }
    seen() {
        const {untold} = this
        if (!untold || this.closed || this.doc.hidden) return
        this.untold = ""
        this.say(untold, WRITTEN)
    }
    say(text, how) {
        const icon = this.state.mic ? "sym_o_mic" : "sym_o_mic_off"
        this.village.others.tell(text, {...how, icon})
    }
    close() {
        if (this.closed) return
        this.closed = true
        clearInterval(this.timer)
        clearTimeout(this.missing)
        for (const off of this.offs) off()
        if (this.voice) this.voice.close()
        Object.assign(this, {voice: null, timer: 0, isOffered: false})
    }
}
