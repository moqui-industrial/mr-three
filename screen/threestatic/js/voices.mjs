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
import {offText, openText, returnText, stayedText, volumesOf, waitText, whereText} from "./pure/earshot.mjs"
import {whyNobody} from "./seen.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** Milliseconds between two looks at how far away those are who have the microphone on. */
const TICK = 100
/** So long somebody hears nobody before that is said: a line that was lost has mostly another by then. */
const PATIENCE = 3000
const OFF = {state: "off", why: "none", listen: false, mic: false, micWhy: "", isReturning: false, isSilent: false, slots: []}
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
            // they look in at a meeting
            isResting: false,
            // the microphone was asked for and there is no answer yet; why it went off, where moqui.voice does not know; and why it did not go on
            isAsking: false,
            micWhy: "",
            stayWhy: "",
            press: 0,
            untold: ""
        })
        this.ground = this.groundNow()
        this.offs = [village.presence.on(({type, why}) => this.hear(type, why))]
    }
    /** moqui.voice's own, or that nothing is on. */
    get state() {
        return this.voice ? this.voice.state : OFF
    }
    /** Whether the microphone is on, or goes on without another press: what turns it off ends that too. */
    get isOpen() {
        const {mic, isReturning} = this.state
        return mic || !!isReturning || this.isAsking
    }
    hear(type, why) {
        const {presence} = this.village
        if (type === "joined") {
            if (presence.shown && this.stayWhy === "notShown") this.stayWhy = ""
            this.isOffered = !!this.voice && presence.voice
            if (presence.voice && !this.voice) this.open()
            this.changedHere()
        } else if (type === "snap") {
            if (this.timer) this.turnUp()
        } else if (type === "people") this.changedHere()
        else if (type === "left" || type === "chosen") {
            // by a door they are elsewhere, which is said first. Else they are not to be seen here any more, before the server knows
            this.look()
            if (this.voice && this.isOpen && (type === "left" ? !why : !presence.isWanted())) this.voice.hush("notShown")
            this.changedHere()
        }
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
            if (this.isResting) this.voice.rest(true)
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
        this.micWhy = this.stayWhy = ""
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
    /** Why the page has none of the others, as of whyNobody. */
    get nobody() {
        const {presence} = this.village
        return whyNobody(presence.wanted, presence)
    }
    /** Why they hear nobody though they listen, or "". */
    get waitText() {
        return this.state.listen ? waitText(this.state, t, this.nobody) : ""
    }
    /** Why the microphone they pressed for did not go on. */
    get stayedText() {
        return stayedText(this.stayWhy, t, this.nobody?.isChosen === false)
    }
    /** Why the microphone is off though they turned it on, or "". */
    get offText() {
        if (this.isOpen) return ""
        return this.stayWhy ? this.stayedText : offText(this.micWhy || this.state.micWhy, t)
    }
    /** What stands over the page while the microphone is on, or goes on again by itself; else "". */
    get lineText() {
        const {mic, isReturning} = this.state
        return mic ? this.openText : isReturning ? returnText(t) : ""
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
        this.say(ok ? t("You hear who is near") : this.waitText, ok ? {} : this.ofWait)
    }
    async speak(isOn = !this.isOpen) {
        const {voice} = this
        if (!voice) return
        if (!isOn) {
            this.turnOff()
            this.say(t("Your microphone is off"))
            return
        }
        const press = ++this.press
        Object.assign(this, {isAsking: true, micWhy: "", stayWhy: ""})
        const asked = voice.speak(true)
        this.village.tell("voices")
        const {ok, why} = await asked
        // it was turned off meanwhile
        if (this.closed || press !== this.press) return
        // whoever is not seen by their own doing is in no place for the server, which is no lack of sound there
        const isUnseen = this.nobody?.isUnseen && ["later", "noSound"].includes(why)
        Object.assign(this, {isAsking: false, stayWhy: ok ? "" : isUnseen ? "notShown" : why})
        this.village.tell("voices")
        this.say(ok ? this.openText : this.stayedText, ok ? {} : this.ofMic)
    }
    /** Off by the page itself, for a reason of its own or because they want it so. */
    turnOff(micWhy = "") {
        const wasOn = this.isOpen
        this.press++
        Object.assign(this, {isAsking: false, stayWhy: "", isOwn: true})
        if (this.voice) this.voice.speak(false)
        this.isOwn = false
        if (wasOn || !micWhy) this.micWhy = micWhy
        this.village.tell("voices")
        return wasOn
    }
    /** A page opens over the town, and with it the line that says that the microphone is on is gone. The page says it at once: the town's own is not there. */
    cover() {
        if (this.turnOff("app")) window.moqui.notifyMessages(this.offText)
    }
    /** They look in at a meeting, or no longer. */
    rest(isResting) {
        this.isResting = isResting
        if (this.voice) this.voice.rest(isResting)
    }

    // ---- what is done to them ----

    changed(state, was) {
        const isOn = state.mic || state.isReturning
        if (isOn) this.micWhy = this.stayWhy = ""
        if ((was.mic || was.isReturning) && !isOn) {
            if (!this.isOwn) {
                if (!state.micWhy) this.micWhy = "unknown"
                this.tellOf(this.offText)
            }
        }
        // a line that was lost, and that came back; the page has it over everything
        else if (isOn && state.mic !== was.mic && !this.isAsking) this.say(this.lineText)
        clearTimeout(this.missing)
        if (state.listen && state.state === "wait" && ["later", "notShown"].includes(state.why))
            this.missing = setTimeout(() => {
                // that is said already of a line that was lost with the microphone on
                if (!this.state.isReturning) this.say(this.waitText, {...this.ofWait, how: "aside"})
            }, PATIENCE)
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
        this.say(untold, this.ofMic)
    }
    /** What is written goes as it is no longer so: that they hear nobody, or that the microphone is off. */
    get ofWait() {
        return {...WRITTEN, holds: () => !!this.waitText}
    }
    get ofMic() {
        return {...WRITTEN, holds: () => !this.isOpen}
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
