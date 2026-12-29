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
// What the person sees and does of a meeting in 3D (screen/venue.qvue, and the meeting doors of screen/village/Town.qvue): the view that comes before it,
// the meeting as text beside or in place of its room, and the list of their meetings. All that the room shows is here as text and by the keyboard. The
// join view turns nothing on by itself and tells nobody: only "Join" joins. Styles: css/three-meet.css.
// hemp: mr-three:outline/MeetingRooms
import {arrangeOver} from "./pure/people.mjs"
import {handsOf} from "./pure/meeting-view.mjs"
import {project} from "./pure/places.mjs"
import {hasMoved, stopped, THROUGH} from "./meeting.mjs"
import {namedBy, venue, venueUrl} from "./venue.mjs"

const t = (text, values) => window.moqui.t(text, values)
const callOf = () => window.moqui.call
const ask = (name, params, how = {}) =>
    window.moqui.request(`${THROUGH}/${name}${how.method ? "" : "?" + new URLSearchParams(params)}`, how.method ? {...how, params} : {}).then(({json}) => json || {}) // prettier-ignore
/** What the venue's screen says of a meeting, by its room or its call, to this tab, whose id stands in no address; rejects with status 403 for one
 *  that is not the person's. */
export const readPlace = named =>
    ask("place", {...named, ...(window.moqui.tab ? {tab: window.moqui.tab.id} : {})}, {method: "POST"})

const DEVICES = {
    audio: {kind: "audioinput", setting: "audioIn", tracks: "getAudioTracks"},
    video: {kind: "videoinput", setting: "videoIn", tracks: "getVideoTracks"}
}

/** Before a meeting: which it is, who is inside, and the person's own microphone and camera, both off until they turn one on, which is when the browser asks.
 *  `join(place, {stream, signal, from})` of venue.mjs does the rest; `close` is emitted for "Not now", and `joined` once they are in. Whoever goes away from
 *  the view while they come in, by "Not now", by the browser's own Back or by closing it, is not in the meeting. Who is in it in another tab or on
 *  another device chooses whether this tab is there too or in its place. */
// hemp: mr-three:outline/MeetingRooms#eview
export const JoinView = {
    name: "ThreeJoinView",
    props: {given: {type: Object, required: true}, level: {type: Number, default: 1}},
    emits: ["close", "joined"],
    data() {
        return {place: this.given, has: {audio: false, video: false}, lists: {audio: [], video: []}, chosen: {audio: "", video: ""}, asking: "", trouble: "", refused: "", joining: "", told: {}} // prettier-ignore
    },
    created() {
        this.stream = null
        const {settings = {}} = callOf().state
        this.chosen = {audio: settings.audioIn || "", video: settings.videoIn || ""}
        // who is inside, as it changes
        this.unwatch = callOf().watchRooms([this.given.chatRoomId], {through: THROUGH})
        this.greet()
        this.warn()
    },
    beforeUnmount() {
        this.isGone = true
        this.joiner?.abort()
        this.unwatch()
        this.offLobby()
        // what they turned on and did not take along
        stopped(this.stream)
    },
    computed: {
        now() {
            return callOf().state.roomCalls[this.place.chatRoomId] || null
        },
        isIn() {
            const {current} = callOf().state
            return !!current && current === this.place.callSessionId
        },
        isElsewhere() {
            return !!callOf().state.current && !this.isIn
        },
        /** By what else they are in this meeting, whatever is chosen here: the others see them there. */
        legs() {
            return this.isIn ? [] : this.place.legs || []
        },
        /** That is this tab, before its page was loaded again: its leg, or null. */
        leftLeg() {
            return this.legs.find(({isHere}) => isHere) || null
        },
        /** Where they are by another tab or device that is connected. */
        others() {
            return this.leftLeg ? [] : this.legs.filter(({isLive}) => isLive)
        },
        /** The call as this page has it, which changes as one of their tabs comes or goes. */
        revision() {
            return callOf().state.calls[this.place.callSessionId]?.revision
        },
        note() {
            if (this.isIn) return t("You are in this meeting already.")
            if (this.leftLeg)
                return t("You are still in this meeting from before this page was loaded again: the others see you there.")
            if (this.others.length)
                return t(
                    "You are in this meeting already, in another tab or on another device. Come in here too and you are there twice, each with a microphone, a camera and a hand of its own; or move the meeting here, and the other leaves it."
                )
            if (this.legs.length) return t("You are in this meeting already, by a page that has no connection now.")
            return t("Until you join nobody in the meeting is told, and you hear nothing of it.")
        },
        names() {
            return this.place.people.map(({name}) => name || t("Someone"))
        },
        heading() {
            return "h" + this.level
        }
    },
    watch: {
        now(next, last) {
            if (next && (next.callSessionId !== this.place.callSessionId || next.inCount !== this.place.inCount)) this.again()
            // it is theirs no more
            else if (!next && last) this.again()
        },
        revision(next, last) {
            if (next && last && this.legs.length) this.again()
        },
        "place.callSessionId"() {
            this.greet()
        }
    },
    methods: {
        t,
        /** The page's bar about a call they are in is not over the view, which says the same of this one (moqui.call.showLobby). */
        greet() {
            this.offLobby?.()
            this.offLobby = callOf().showLobby(this.place.callSessionId)
        },
        moveLabel: ({tab}, isOne) => (isOne || !tab ? t("Move the meeting here") : t("Move here from tab {tab}", {tab})),
        async again() {
            try {
                const place = await readPlace({chatRoomId: this.place.chatRoomId})
                if (!this.isGone && place.chatRoomId) this.place = place
                this.warn()
            } catch (err) {
                if (err?.status === 403) this.refused = t("This meeting is not open to you any more.")
            }
        },
        /** Whether it is recorded or its words are kept is known before they come in. */
        async warn() {
            const {callSessionId} = this.place
            if (!callSessionId) return void (this.told = {})
            const [recording, captions] = await Promise.all(["recordingState", "captionState"].map(name => ask(name, {callSessionId}).catch(() => ({})))) // prettier-ignore
            if (!this.isGone) this.told = {isRecorded: !!recording.recording, isKept: !!captions.captions?.transcript}
        },
        /** One device on, or another one: the browser asks here and nowhere before. */
        async turnOn(what) {
            const media = navigator.mediaDevices,
                {tracks} = DEVICES[what]
            if (!media?.getUserMedia) return void (this.trouble = t("This browser gives no microphone or camera here."))
            this.asking = what
            this.trouble = ""
            try {
                const stream = await media.getUserMedia({audio: false, video: false, [what]: callOf().constraints(true)[what]})
                // it came after Join, which goes on without it
                if (this.isGone || this.joining) return stopped(stream)
                this.off(what)
                this.stream = this.stream || new MediaStream()
                stream[tracks]().forEach(track => this.stream.addTrack(track))
                this.has[what] = true
                this.chosen[what] = stream[tracks]()[0]?.getSettings?.().deviceId || this.chosen[what]
                const devices = await media.enumerateDevices()
                this.lists[what] = devices.filter(({kind, deviceId}) => kind === DEVICES[what].kind && deviceId).map(({deviceId, label}, at) => ({value: deviceId, label: label || `${at + 1}`})) // prettier-ignore
            } catch (err) {
                this.off(what)
                this.trouble = err?.name === "NotAllowedError" ? t("The browser does not let this page use it. You can join without.") : t("It could not be turned on. You can join without.") // prettier-ignore
            } finally {
                this.asking = ""
                this.play()
            }
        },
        off(what) {
            for (const track of this.stream?.[DEVICES[what].tracks]() || []) {
                track.stop()
                this.stream.removeTrack(track)
            }
            this.has[what] = false
        },
        toggle(what) {
            if (this.has[what]) this.off(what)
            else this.turnOn(what)
        },
        choose(what, deviceId) {
            this.chosen[what] = deviceId
            callOf().saveSettings({[DEVICES[what].setting]: deviceId})
            this.turnOn(what)
        },
        play() {
            this.$nextTick(() => {
                const {preview} = this.$refs
                if (preview && preview.srcObject !== this.stream) preview.srcObject = this.stream
            })
        },
        /** from: the leg whose place they take, or null where they come in beside what is there. */
        async join(from = null) {
            if (this.joining) return
            this.joining = from || "join"
            this.trouble = ""
            const {stream} = this,
                // a microphone or a camera of a stream without any is none; the call they are in already has its own
                taken = stream?.getTracks().length && !this.isIn ? stream : null,
                {signal} = (this.joiner = new AbortController())
            if (!taken) stopped(stream)
            this.stream = null
            try {
                await venue.join(this.place, {stream: taken, signal, from})
                this.$emit("joined")
            } catch (err) {
                stopped(taken)
                this.has = {audio: false, video: false}
                if (!signal.aborted) this.trouble = err?.message || t("The meeting could not be joined. Try again.")
                // what they were told of their other tabs may be over
                if (this.others.length && !this.isGone) this.again()
            } finally {
                this.joining = ""
                this.joiner = null
            }
        },
        notNow() {
            this.joiner?.abort()
            const {leftLeg} = this
            // the page that was there is gone, and with it who could leave
            if (leftLeg)
                ask("leaveCall", {callSessionId: this.place.callSessionId, callLegId: leftLeg.callLegId}, {method: "POST"}).catch(
                    err => console.warn("What was left of the meeting is not left yet", err)
                )
            this.$emit("close")
        }
    },
    template: `
<section class="m-meet-join" aria-labelledby="MeetJoin">
    <component :is="heading" id="MeetJoin" tabindex="-1"><bdi>{{ place.title }}</bdi></component>
    <p class="m-meet-where">{{ place.where }}</p>
    <p v-if="refused" role="alert">{{ refused }}</p>
    <template v-else>
        <p role="status">{{ place.text }}</p>
        <ul v-if="names.length" class="m-meet-names" :aria-label="t('Who is inside')"><li v-for="(name, at) in names" :key="at"><bdi>{{ name }}</bdi></li></ul>
        <div v-if="!isIn" class="m-meet-devices">
            <video v-if="has.video" ref="preview" autoplay playsinline muted :aria-label="t('Your camera')"></video>
            <div v-for="what in ['audio', 'video']" :key="what">
                <q-btn no-caps outline :aria-pressed="has[what] ? 'true' : 'false'" :loading="asking === what" :disable="!!joining"
                    :icon="what === 'audio' ? (has.audio ? 'sym_o_mic' : 'sym_o_mic_off') : (has.video ? 'sym_o_videocam' : 'sym_o_videocam_off')"
                    :label="what === 'audio' ? (has.audio ? t('Microphone on') : t('Microphone off')) : (has.video ? t('Camera on') : t('Camera off'))" @click="toggle(what)"></q-btn>
                <q-select v-if="has[what] && lists[what].length > 1" dense outlined emit-value map-options :label="what === 'audio' ? t('Microphone') : t('Camera')"
                    :options="lists[what]" :model-value="chosen[what]" @update:model-value="value => choose(what, value)"></q-select>
            </div>
        </div>
        <p v-if="told.isRecorded">{{ t('This meeting is being recorded. Who joins is in the recording.') }}</p>
        <p v-if="told.isKept">{{ t('What is said in this meeting is kept as text.') }}</p>
        <p v-if="place.isE2ee">{{ t('This meeting is end-to-end encrypted.') }}</p>
        <p v-if="isElsewhere">{{ t('You are in another call. Joining this meeting leaves it.') }}</p>
        <p v-if="trouble" role="alert">{{ trouble }}</p>
        <p class="m-meet-note">{{ note }}</p>
    </template>
    <div class="m-meet-acts">
        <q-btn v-if="!refused" unelevated no-caps color="primary" data-join :loading="joining === 'join'" :disable="!!joining" :label="isIn ? t('Go in') : leftLeg ? t('Go in again') : others.length ? t('Come in here too') : t('Join')" @click="join()"></q-btn>
        <template v-if="!refused"><q-btn v-for="leg in others" :key="leg.callLegId" outline no-caps color="primary" data-move :loading="joining === leg.callLegId" :disable="!!joining" :label="moveLabel(leg, others.length === 1)" @click="join(leg.callLegId)"></q-btn></template>
        <q-btn flat no-caps :label="t('Not now')" @click="notNow"></q-btn>
    </div>
</section>`
}

/** So wide in pixels a name is at most, and what is beside it (css/three-meet.css). */
const NAME = 160,
    BESIDE = 16

/** The names of who sits there without a figure and of the figures, over the room. The same people are in the list, which the keyboard and a screen reader
 *  have. */
export const MeetNames = {
    name: "ThreeMeetNames",
    data: () => ({all: []}),
    created() {
        this.was = {}
    },
    methods: {
        place(room) {
            const {world, others, stage, meeting} = room,
                labels = stage?.labels || [],
                // one whose camera is over their head has their name there
                figures = meeting.people.filter(({figure, isMe, legId}) => figure && !isMe && !labels.some(one => one.legId === legId)).map(({legId, name, figure}) => {
                    const at = others.placeOf(figure)
                    return at && {legId, name, at: [at.x, 1.92, at.z]}
                }) // prettier-ignore
            const all = [...labels.map(({legId, name, more, at}) => ({legId, name: name || (more ? t("{count} more", {count: more}) : ""), at})), ...figures].filter(one => one?.name) // prettier-ignore
            if (all.map(({legId, name}) => legId + name).join() !== this.all.map(({legId, name}) => legId + name).join()) {
                this.all = all.map(({legId, name}) => ({legId, name}))
                return
            }
            const [view, projection] = [world.camera.matrixWorldInverse.elements, world.camera.projectionMatrix.elements],
                rect = this.$el.getBoundingClientRect(),
                elements = [...this.$el.children]
            const pointAt = at => project(at, view, projection, {width: innerWidth, height: innerHeight})
            /** What a flat piece of the room covers of the page, null where it is not all before the eye. */
            const boxOf = corners => {
                const points = corners.map(pointAt),
                    [xs, ys] = ["x", "y"].map(axis => points.map(point => point[axis])),
                    [left, top] = [Math.min(...xs), Math.min(...ys)]
                if (!points.every(({deep}) => deep > 0.5)) return null
                return {x: left - rect.left, y: top - rect.top, width: Math.max(...xs) - left, height: Math.max(...ys) - top}
            }
            const plaques = new Map(),
                taken = []
            // no name lies on a camera, over a head or at a seat, on a phone neither, where a name is wider than two people who are side by side
            for (const {person, corners, seen} of stage?.faces || []) {
                const box = person && seen && boxOf(corners)
                if (box) plaques.set(person.legId, box)
                // its own name stands on its upper edge
                if (box && person.camera) taken.push({...box, y: box.y + 6, height: box.height - 6})
            }
            // and none on what is shown on the wall
            for (const {surface} of stage?.walls || [])
                surface.places.forEach(({corners}, at) => {
                    const isShown = ["picture", "board"].includes(String(surface.drawn).split(" ")[0]),
                        box = isShown && surface.meshes[at].visible && boxOf(corners)
                    if (box) taken.push(box)
                })
            // nor under what is offered
            const prompt = this.$el.parentElement?.querySelector(".m-meet-prompt")?.getBoundingClientRect()
            if (prompt) taken.push({x: prompt.left - rect.left, y: prompt.top - rect.top, width: prompt.width, height: prompt.height}) // prettier-ignore
            const items = all.map(({legId, at}, index) => {
                const {x, y, deep} = pointAt(at),
                    element = elements[index],
                    width = element ? Math.min(element.firstChild.scrollWidth + 1, NAME) + BESIDE : 0,
                    own = plaques.get(legId)
                return {id: legId || "more", element, x: x - rect.left, y: y - rect.top, far: deep, metre: 0, isBefore: deep > 0.5, isAsked: false, width, over: own ? [own.x, own.x + own.width] : null, height: element?.offsetHeight || 0} // prettier-ignore
            })
            const now = (this.was = arrangeOver(items, rect, {taken, most: 12, was: this.was}))
            for (const {id, element} of items) {
                const spot = now[id]
                element?.classList.toggle("is-out", !spot)
                // a name that is not over its head has a line down to it
                element?.style.setProperty("--m-meet-stem", Math.max(0, Math.round(spot?.stem || 0)) + "px")
                if (!spot || !element) continue
                element.firstChild.style.maxWidth = Math.floor(spot.width - BESIDE) + "px"
                element.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`
            }
        }
    },
    template: `<div class="m-meet-over" aria-hidden="true"><span v-for="one in all" :key="one.legId" class="is-out"><bdi>{{ one.name }}</bdi><i></i></span></div>`
}

/** What a control has for itself: Enter does nothing else there. */
const CONTROL = "a, button, input, select, textarea, [contenteditable], [role=listbox], [role=menu], [role=dialog]"
/** The part of the text in which a station has what it shows, where that is not of its own name (mod/millrace/world/meeting.json). */
const PARTS = {scribe: "kept", quill: "kept", sandglass: "agenda", plaque: "people"}
const minutesLeft = thru => (thru ? Math.max(0, Math.ceil((thru - Date.now()) / 60000)) : null)

/** The meeting the page is in, beside its room or in place of it. */
// hemp: mr-three:outline/MeetingRooms#epage
const MeetingView = {
    name: "ThreeMeeting",
    components: {MeetNames},
    data: () => ({look: null, flat: null, hasRoom: false, noRoom: "", action: null, isFlat: false, isTextShown: true, news: "", left: null, busy: "", shown: "", trouble: "", isNarrow: false}), // prettier-ignore
    created() {
        this.meeting = venue.meeting
        this.offs = [venue.on((_, what) => this.heard(what))]
        this.offs.push(this.meeting.on(() => this.read()))
        this.shown = this.meeting.place.shown || ""
        this.isTextShown = !matchMedia("(max-width: 599.98px)").matches
        this.read()
        this.joinRoom()
        this.readAgenda()
        // what is shown, large in the page
        import("./flat.mjs").then(({MeetingFlat}) => (this.flat = window.Vue.markRaw(MeetingFlat)), err => console.warn("Nothing is opened flat", err)) // prettier-ignore
        const tick = setInterval(() => (this.left = minutesLeft(this.meeting.event?.thru)), 15000)
        this.offs.push(() => clearInterval(tick))
        this.onKey = event => this.key(event)
        window.addEventListener("keydown", this.onKey)
        this.keys()
    },
    mounted() {
        this.$refs.heading.focus({preventScroll: true})
        const {asks} = venue
        venue.asks = ""
        if (asks) this.readAt(`[data-part="${asks}"]`)
        this.watchSize = new ResizeObserver(() => this.cover())
        this.watchSize.observe(this.$el)
        this.cover()
    },
    updated() {
        this.cover()
    },
    beforeUnmount() {
        this.offs.forEach(off => off())
        this.offRoom?.()
        this.watchSize?.disconnect()
        window.removeEventListener("keydown", this.onKey)
        const {room} = venue
        if (room) room.onFrame = null
        venue.setFlat(false)
    },
    computed: {
        call() {
            return callOf()
        },
        state() {
            return callOf().state
        },
        view() {
            return this.state.calls[this.state.current] || null
        },
        hands() {
            return handsOf(this.look.people)
        },
        /** What is kept of the meeting, in the words of a line that is always in sight; "" while the text has it, or there is nothing. */
        keptText() {
            const isSeen = (this.isTextShown || !this.hasRoom) && !this.isFlat
            return isSeen ? "" : this.look.keptText
        },
        me() {
            return this.look.people.find(({isMe}) => isMe) || {}
        },
        /** What is on the screen of the room, in words, and where it leads. */
        stage() {
            const {kind, by, title, path, address} = this.look.stage,
                name = this.look.people.find(({legId}) => legId === by)?.name || (by ? this.call.nameOf(by) : "")
            if (kind === "video") return by === this.state.legId ? {text: t("You show a screen")} : {text: t("{name} shows a screen", {name: name || t("Someone")}), isFlat: true} // prettier-ignore
            if (kind === "board") return {text: t("Board: {title}", {title}), isFlat: true, href: address}
            if (kind === "follow") return {text: title, href: path, isFlat: false, follows: !path}
            if (kind === "speaker") return {text: t("The camera of {name}, who speaks", {name}), isFlat: true}
            return {text: t("Nothing is shown.")}
        },
        links() {
            const {notes, board, place} = this.meeting,
                {url} = place.chatUrl ? {url: place.chatUrl} : {}
            return [
                notes && {
                    key: "notes",
                    icon: "sym_o_description",
                    title: t("Notes: {title}", {title: notes.title}),
                    url: notes.url
                },
                board && {key: "board", icon: "sym_o_draw", title: t("Board: {title}", {title: board.title}), url: board.url},
                url && {key: "chat", icon: "sym_o_chat", title: t("The chat room"), url}
            ].filter(Boolean)
        },
        recording() {
            const known = this.state.recordingOf[this.state.current] || {},
                {recording, myConsent} = known
            return {isOn: this.look.isRecorded, needsAck: !!recording?.ackRequired && !myConsent?.acknowledged && !myConsent?.withdrawn, isOut: !!myConsent?.withdrawn} // prettier-ignore
        },
        transcript() {
            const {transcript, myTranscript} = this.state.captions
            return {
                isOn: !!transcript,
                needsAck: !!transcript?.ackRequired && !myTranscript?.acknowledged && !myTranscript?.withdrawn
            }
        },
        /** How the room is looked at, as in the town: each with its keys and a button. */
        // hemp: mr-three:outline/MeetingRooms#eturn
        ways() {
            return [
                {
                    keys: ["q"],
                    action: "turnLeft",
                    icon: "sym_o_rotate_left",
                    title: t("Turn left"),
                    run: () => venue.room.turn(-1)
                },
                {
                    keys: ["e"],
                    action: "turnRight",
                    icon: "sym_o_rotate_right",
                    title: t("Turn right"),
                    run: () => venue.room.turn(1)
                },
                {keys: ["-"], action: "zoomOut", icon: "sym_o_zoom_out", title: t("Zoom out"), run: () => venue.room.zoom(1.4)},
                {
                    keys: ["+", "="],
                    action: "zoomIn",
                    icon: "sym_o_zoom_in",
                    title: t("Zoom in"),
                    run: () => venue.room.zoom(1 / 1.4)
                }
            ]
        },
        choices() {
            // it is the same choice as the town's, whose streets it leaves as they were
            const {isOfTown} = this.meeting.place
            return [
                {value: "all", label: t("Yes, as a figure")},
                {value: isOfTown && this.shown !== "none" ? "town" : "none", label: t("No, as a name")}
            ]
        }
    },
    methods: {
        t,
        read() {
            const {title, isLive, people, count, stage, isRecorded, isKept, keptText, isCaptioned, phase, isListening, error} = this.meeting // prettier-ignore
            if (!isLive) return
            // a stream is no data of the page's
            const plain = {
                ...{title, count, isRecorded, isKept, keptText, isCaptioned, phase, isListening, error},
                people: people.map(({camera, ...person}) => ({...person, hasCamera: !!camera})),
                stage: {...stage, stream: null, hasStream: !!stage.stream}
            }
            const text = JSON.stringify(plain)
            if (text === this.lookText) return
            this.lookText = text
            if (this.look) this.tellOf(this.look, plain)
            this.look = plain
        },
        /** What is new for who does not see it: who came and went, a hand, what is shown. */
        tellOf(last, next) {
            const by = list => new Map(list.filter(({isMe}) => !isMe).map(one => [one.legId, one])),
                [before, after] = [by(last.people), by(next.people)],
                said = []
            for (const [id, one] of after) {
                const was = before.get(id)
                if (!was) said.push(t("{name} came in", {name: one.name}))
                else if (one.hand && !was.hand) said.push(t("{name} raised a hand", {name: one.name}))
            }
            for (const [id, {name}] of before) if (!after.has(id)) said.push(t("{name} left", {name}))
            if (next.stage.kind !== last.stage.kind && !["none", "speaker"].includes(next.stage.kind)) this.$nextTick(() => (this.news = this.stage.text)) // prettier-ignore
            if (next.isRecorded && !last.isRecorded) said.push(t("The meeting is being recorded"))
            if (next.isKept && !last.isKept) said.push(t("What is said is kept as text"))
            if (said.length) this.news = said.join(t(". ##Town"))
        },
        joinRoom() {
            const {room} = venue
            this.offRoom?.()
            this.noRoom = venue.noRoom
            this.hasRoom = !!room
            if (!room) return
            this.offRoom = room.on((_, what) => {
                if (what !== "action") return
                this.action = room.state.action
                // the names make room for it
                this.$nextTick(() => room.world.wake())
            })
            this.action = room.state.action
            room.onFrame = () => this.$refs.names?.place(room)
            this.$nextTick(() => this.cover())
        },
        heard(what) {
            if (what === "room") this.joinRoom()
            else if (what?.chosen) this.open(what.chosen)
        },
        /** What was chosen in the room itself: its page, the same large, or its line in the text. what: the thing, or the station one stands at. */
        open({what, opens}) {
            if (opens?.flat && this.flat) this.setFlat(true)
            else if (opens?.path) this.follow()
            else if (opens?.url) this.go(opens.url)
            else if (opens?.legId) this.readAt(`[data-leg="${CSS.escape(opens.legId)}"]`)
            else this.readAt(`[data-part="${opens?.list || PARTS[what] || what}"]`)
        },
        /** The text is there, at that part of it; at what is on the screen where it has not that part by now. */
        async readAt(selector) {
            this.isTextShown = true
            await this.$nextTick()
            ;(this.$el.querySelector(selector) || this.$refs.stage)?.focus()
        },
        /** The text beside the room, or none; from what lies flat over both it leads to it. */
        toggleText() {
            this.isTextShown = this.isFlat || !this.isTextShown
            if (this.isFlat) this.setFlat(false)
        },
        /** What is kept, with what one can say to it. */
        async readKept() {
            this.setFlat(false)
            await this.$nextTick()
            this.readAt("[data-part=kept]")
        },
        setFlat(isFlat) {
            this.isFlat = isFlat
            venue.setFlat(isFlat)
        },
        follow() {
            this.meeting.follow()
        },
        go(url) {
            this.$root.setUrl(url)
        },
        onLink(event, url) {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return
            event.preventDefault()
            this.go(url)
        },
        key(event) {
            const {target, key} = event
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || this.isFlat) return
            // one press is one answer: a key that is held down says nothing more
            if (key === "Enter" && !event.repeat && this.action && !target.closest?.(CONTROL)) {
                event.preventDefault()
                this.action.run()
            }
        },
        /** The keys of the town that are of use here, which the list of the keys then has. */
        keys() {
            const {keymap} = window.moqui
            if (!keymap) return
            const when = () => this.hasRoom && !this.isFlat,
                named = (keys, action, label, run) => ({keys, action, label, when, run})
            this.offs.push(
                keymap.registerScope("Meeting", [
                    // the page and the room hear these themselves
                    named("Enter", "act", t("Do what the prompt says"), () => false),
                    named("Up", "walk", t("Walk: the arrow keys or W A S D, with Shift to run"), () => false),
                    ...this.ways.flatMap(({keys, action, title, run}) =>
                        keys.map((key, at) => named(key, action + (at || ""), at ? undefined : title, () => void run()))
                    )
                ])
            )
        },
        async readAgenda() {
            const {meeting} = this,
                {event} = await ask("agenda", {chatRoomId: meeting.place.chatRoomId}).catch(() => ({}))
            if (!event) return
            meeting.event = event
            this.left = minutesLeft(event.thru)
            meeting.tell()
        },
        async act(name, run) {
            this.busy = name
            try {
                await run()
            } catch (err) {
                window.moqui.notifyMessages?.([], t("That did not come through. Try again."))
            } finally {
                this.busy = ""
            }
        },
        mic() {
            return this.act("mic", () => this.meeting.toggleMute())
        },
        camera() {
            return this.act("camera", () => this.meeting.toggleCamera())
        },
        hand() {
            this.meeting.hand(!this.state.hand)
        },
        leave() {
            venue.leave()
        },
        openWindow() {
            venue.openWindow()
        },
        agree(name) {
            return this.act(name, () => (name.endsWith("Recording") ? this.call.recordingAction(this.state.current, name) : this.call.request(name, {callSessionId: this.state.current}).then(() => this.call.loadCaptions(this.state.current)))) // prettier-ignore
        },
        async setShown(value) {
            this.trouble = (await venue.room.setShown(value)) || ""
            if (!this.trouble) this.shown = value
        },
        /** The room is looked at in what the text and the buttons leave of the window. */
        cover() {
            const {room} = venue
            if (!room || !this.$el?.getBoundingClientRect) return
            this.isNarrow = this.$el.clientWidth < 620
            const rect = this.$el.getBoundingClientRect(),
                text = this.isTextShown && this.$refs.text?.getBoundingClientRect(),
                isBeside = text && text.width < rect.width * 0.7,
                line = this.$refs.kept?.offsetHeight || 0
            this.$el.style.setProperty("--m-meet-line", line + "px")
            // of a text below the room, by which what is offered stands above it
            this.$el.style.setProperty("--m-meet-below", (text && !isBeside ? Math.round(text.height) : 0) + "px")
            room.cover({
                beside: [Math.round(rect.left), Math.round(innerWidth - (isBeside ? text.left : rect.right))],
                top: Math.round(rect.top),
                bottom: Math.round(innerHeight - rect.bottom + 64 + (text && !isBeside ? text.height : 0))
            })
        }
    },
    template: `
<div class="m-meet" :class="{ 'has-room': hasRoom, 'has-text': isTextShown || !hasRoom, 'is-kept': !!keptText }">
    <h1 ref="heading" class="m-visually-hidden" tabindex="-1"><bdi>{{ look.title }}</bdi></h1>
    <p class="m-visually-hidden" aria-live="polite" data-flat-stays>{{ news }}</p>
    <meet-names v-if="hasRoom" ref="names"></meet-names>
    <section v-if="isTextShown || !hasRoom" ref="text" class="m-meet-text" data-three-controls :aria-label="t('The meeting as text')">
        <header><h2><bdi>{{ look.title }}</bdi></h2>
            <p v-if="meeting.place.where" class="m-meet-where">{{ meeting.place.where }}</p>
            <p>{{ t('{count} inside', { count: look.count }) }}<template v-if="look.isCaptioned"> · {{ t('Captions are on') }}</template></p></header>
        <p v-if="noRoom" role="status">{{ noRoom }}</p>
        <p v-if="look.phase === 'reconnecting'" role="alert">{{ t('The connection was lost. It is being made again.') }}</p>
        <p v-if="look.error" role="alert">{{ look.error }}</p>
        <div v-if="recording.isOn" class="m-meet-kept" data-part="kept" tabindex="-1"><p>{{ recording.isOut ? t('This meeting is being recorded, without you.') : t('This meeting is being recorded.') }}</p>
            <q-btn v-if="recording.needsAck" outline dense no-caps :label="t('I agree')" :loading="busy === 'ackRecording'" @click="agree('ackRecording')"></q-btn>
            <q-btn v-if="!recording.isOut" flat dense no-caps :label="t('Without me')" :loading="busy === 'withdrawRecording'" @click="agree('withdrawRecording')"></q-btn></div>
        <div v-if="transcript.isOn" class="m-meet-kept" data-part="kept" tabindex="-1"><p>{{ t('What is said is kept as text.') }}</p>
            <q-btn v-if="transcript.needsAck" outline dense no-caps :label="t('I agree')" :loading="busy === 'ackTranscript'" @click="agree('ackTranscript')"></q-btn>
            <q-btn flat dense no-caps :label="t('Without me')" :loading="busy === 'withdrawTranscript'" @click="agree('withdrawTranscript')"></q-btn></div>

        <h3>{{ t('On the screen') }}</h3>
        <p ref="stage" tabindex="-1">{{ stage.text }}</p>
        <div v-if="stage.isFlat || stage.href || stage.follows" class="m-meet-row">
            <q-btn v-if="stage.isFlat && flat" outline dense no-caps icon="sym_o_open_in_full" :label="t('Open flat')" data-flat @click="setFlat(true)"></q-btn>
            <q-btn v-if="stage.isFlat && !flat" outline dense no-caps icon="sym_o_open_in_full" :label="t('Open the call window')" @click="openWindow"></q-btn>
            <q-btn v-if="stage.follows" outline dense no-caps icon="sym_o_open_in_new" :label="t('Open here')" @click="follow"></q-btn>
            <a v-if="stage.href" :href="stage.href" @click="onLink($event, stage.href)">{{ t('Open its page') }}</a></div>

        <template v-if="meeting.event"><h3 data-part="agenda" tabindex="-1">{{ t('Agenda##Town') }}</h3>
            <p><a :href="meeting.event.url" @click="onLink($event, meeting.event.url)"><bdi>{{ meeting.event.title }}</bdi></a></p>
            <p v-if="left !== null" role="timer">{{ left ? (left === 1 ? t('1 minute left') : t('{count} minutes left', { count: left })) : t('Its time is over') }}</p></template>

        <template v-if="hands.length"><h3 data-part="order" tabindex="-1">{{ t('Who speaks next') }}</h3>
            <ol data-hands><li v-for="one in hands" :key="one.legId"><bdi>{{ one.name }}</bdi></li></ol></template>

        <h3 data-part="people" tabindex="-1">{{ t('Who is here') }}</h3>
        <ul data-roster><li v-for="one in look.people" :key="one.legId" :data-leg="one.legId" tabindex="-1" :class="{ 'is-speaking': one.isSpeaking }">
            <q-icon :name="one.isMuted ? 'sym_o_mic_off' : 'sym_o_mic'" size="1.1rem" aria-hidden="true"></q-icon><bdi>{{ one.name }}</bdi><span v-if="one.isMe"> {{ t('(you)') }}</span>
            <q-btn v-if="one.isOwn && one.isPage" outline dense no-caps size="sm" class="q-px-sm" :icon="one.isHeard ? 'sym_o_volume_up' : 'sym_o_volume_off'" :data-hear="one.tab" :aria-pressed="one.isHeard ? 'true' : 'false'" :label="t('Hear this tab')" :title="t('Your own other tab is silent here until you ask for it: two on one computer howl.')" @click="meeting.hear(one.legId, !one.isHeard)"></q-btn>
            <small>{{ [one.isSpeaking && t('speaks'), one.isMuted && t('microphone off'), one.hasCamera && t('camera on'), one.hand && t('hand raised'), one.connection === 'reconnecting' && t('connecting')].filter(Boolean).join(t(', ##Town')) }}</small></li></ul>

        <template v-if="links.length"><h3>{{ t('With it##Town') }}</h3>
            <ul><li v-for="link in links" :key="link.key"><a :data-part="link.key" :href="link.url" @click="onLink($event, link.url)"><q-icon :name="link.icon" size="1.1rem" aria-hidden="true"></q-icon> {{ link.title }}</a></li></ul></template>

        <fieldset v-if="hasRoom"><legend>{{ t('Are you seen in the room?') }}</legend>
            <label v-for="one in choices" :key="one.value"><input type="radio" name="MeetSeen" :value="one.value" :checked="(shown === 'all') === (one.value === 'all')" @change="setShown(one.value)"> {{ one.label }}</label>
            <p class="m-meet-note">{{ t('Everybody in the meeting has your name either way.') }} <template v-if="meeting.place.isOfTown">{{ t('Yes is also for the houses of the town.') }}</template></p>
            <p v-if="trouble" role="alert">{{ trouble }}</p></fieldset>
    </section>
    <button v-if="action && hasRoom && !isFlat" type="button" class="m-meet-prompt" data-three-controls @click="action.run()"><kbd>Enter</kbd> {{ action.label }}</button>
    <button v-if="keptText" ref="kept" type="button" class="m-meet-rec" data-three-controls data-flat-stays data-kept @click="readKept"><q-icon name="sym_o_fiber_manual_record" size="1.1rem" aria-hidden="true"></q-icon> {{ keptText }}</button>
    <div class="m-meet-bar" role="toolbar" data-page-foot data-three-controls data-flat-stays :aria-label="t('Your part in the meeting')">
        <q-btn round flat :icon="me.isMuted ? 'sym_o_mic_off' : 'sym_o_mic'" :loading="busy === 'mic'" :aria-pressed="me.isMuted ? 'false' : 'true'" :aria-label="t('Microphone')" :title="me.isMuted ? t('Turn the microphone on') : t('Turn the microphone off')" @click="mic"></q-btn>
        <q-btn round flat :icon="me.hasCamera ? 'sym_o_videocam' : 'sym_o_videocam_off'" :loading="busy === 'camera'" :aria-pressed="me.hasCamera ? 'true' : 'false'" :aria-label="t('Camera')" :title="me.hasCamera ? t('Turn the camera off') : t('Turn the camera on')" @click="camera"></q-btn>
        <q-btn round flat :icon="state.hand ? 'sym_o_front_hand' : 'sym_o_back_hand'" :aria-pressed="state.hand ? 'true' : 'false'" :aria-label="t('Raise your hand')" :title="state.hand ? t('Lower your hand') : t('Raise your hand')" @click="hand"></q-btn>
        <q-btn v-if="hasRoom" round flat icon="sym_o_notes" :aria-pressed="isTextShown && !isFlat ? 'true' : 'false'" :aria-label="t('The meeting as text')" :title="t('The meeting as text')" @click="toggleText"></q-btn>
        <q-btn v-if="!hasRoom || !isNarrow" round flat icon="sym_o_picture_in_picture" :aria-label="t('Call window')" :title="t('Call window')" @click="openWindow"></q-btn>
        <template v-if="hasRoom && !isFlat">
            <div v-if="!isNarrow" class="m-meet-ways" role="group" :aria-label="t('View##Town')">
                <q-btn v-for="one in ways" :key="one.action" round flat :icon="one.icon" :aria-label="one.title" :aria-keyshortcuts="one.keys[0].toUpperCase()" :title="one.title + ' (' + one.keys[0].toUpperCase() + ')'" @click="one.run()"></q-btn></div>
            <q-btn v-else round flat icon="sym_o_more_horiz" :aria-label="t('More')" aria-haspopup="menu" data-more><q-menu anchor="top middle" self="bottom middle" :offset="[0, 8]">
                <div class="m-meet-ways" role="group" :aria-label="t('View##Town')"><q-btn v-for="one in ways" :key="one.action" round flat :icon="one.icon" :aria-label="one.title" @click="one.run()"></q-btn></div>
                <q-item clickable v-close-popup @click="openWindow"><q-item-section>{{ t('Call window') }}</q-item-section></q-item></q-menu></q-btn>
        </template>
        <q-btn unelevated no-caps color="negative" icon="sym_o_logout" :label="t('Leave')" data-leave @click="leave"></q-btn>
    </div>
    <component v-if="isFlat && flat" :is="flat" :meeting="meeting" :view="view" @close="setFlat(false)"></component>
</div>`
}

/** What there is instead of a meeting that is not there for the person: those that are. */
const missing = () => readPlace({}).then(({meetings}) => ({isMissing: true, meetings: meetings || []}), () => ({isMissing: true, meetings: []})) // prettier-ignore

/** The person's meetings in 3D, where the address names none of them. */
// hemp: mr-three:outline/MeetingRooms#elist
const MeetingList = {
    name: "ThreeMeetings",
    props: {meetings: {type: Array, required: true}, isMissing: Boolean},
    methods: {
        t,
        urlOf: ({chatRoomId}) => venueUrl(chatRoomId),
        go(event, url) {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return
            event.preventDefault()
            this.$root.setUrl(url)
        }
    },
    template: `
<section class="m-meet-list">
    <h1 tabindex="-1">{{ t('Meetings in 3D') }}</h1>
    <p v-if="isMissing" role="alert">{{ t('There is no meeting in 3D here for you.') }}</p>
    <p v-if="!meetings.length">{{ t('No chat room of yours meets in 3D.') }}</p>
    <ul v-else><li v-for="one in meetings" :key="one.chatRoomId"><a :href="urlOf(one)" @click="go($event, urlOf(one))"><bdi>{{ one.title }}</bdi></a>
        <span>{{ [one.where, one.text].filter(Boolean).join(' · ') }}</span></li></ul>
</section>`
}

export {namedBy}

/** The page of the venue (screen/venue.qvue): the meeting it is in, the view before it, or the list. named: what namedBy says of its address. */
export const VenuePage = {
    name: "ThreeVenue",
    components: {JoinView, MeetingView, MeetingList},
    props: {named: {type: Object, required: true}},
    data: () => ({place: null, list: null, isIn: false, over: null, failed: false, turn: 0}),
    created() {
        this.off = venue.on((_, what) => what === "over" && this.ended())
        this.load()
    },
    beforeUnmount() {
        this.off()
        this.offLobby?.()
    },
    watch: {
        named(next, last) {
            if (JSON.stringify(next) !== JSON.stringify(last)) this.load()
        }
    },
    computed: {
        title() {
            return this.place?.title || ""
        },
        gone() {
            const {over} = this
            if (hasMoved(over?.callSessionId)) return t("You moved this meeting to another tab or device, and it goes on there.")
            if (over?.why === "merged") return t("This meeting was made one with another call, which goes on, and you are in it: its window is on this page.") // prettier-ignore
            return t("You are not in this meeting any more: it ended, or you left it elsewhere.")
        }
    },
    methods: {
        t,
        async load() {
            const turn = ++this.turn,
                {chatRoomId, callSessionId} = this.named,
                {meeting} = venue
            // back to the meeting it is in, by either of its names
            this.isIn =
                !!meeting &&
                (meeting.place.chatRoomId === chatRoomId || (!!callSessionId && meeting.callSessionId === callSessionId))
            Object.assign(this, {over: null, failed: false})
            this.offLobby?.()
            if (this.isIn) {
                if (!chatRoomId) venue.show()
                return
            }
            this.place = this.list = null
            try {
                const answer = this.named.isMissing ? await missing() : await readPlace(this.named)
                if (turn !== this.turn) return
                if (answer.chatRoomId) this.place = answer
                else this.list = answer
            } catch (err) {
                if (turn !== this.turn) return
                // it is not theirs, or there is none: the same words for both, and what is theirs
                if (err?.status === 403 || err?.status === 404) this.list = await missing()
                else this.failed = true
            }
        },
        joined() {
            this.isIn = true
        },
        ended() {
            if (!this.isIn) return
            this.isIn = false
            this.place = null
            // they left by themselves, and the page is on its way back
            this.over = venue.over
            if (!this.over) return
            // where it goes on in another tab of theirs, that is said here and in no bar over it
            this.offLobby?.()
            this.offLobby = callOf().showLobby(this.over.callSessionId)
            this.$nextTick(() => this.$refs.over?.focus())
        },
        back() {
            const {backTo} = this.over || {},
                from = (this.$root.navHistoryList || [])
                    .map(({pathWithParams}) => pathWithParams)
                    .find(url => url && !/^\/q?apps\/venue(\/|$|\?)/.test(url))
            this.$root.setUrl(backTo || from || this.place?.chatUrl || venueUrl())
        }
    },
    template: `
<div class="m-meet-page">
    <meeting-view v-if="isIn"></meeting-view>
    <section v-else-if="over" class="m-meet-join"><h1 ref="over" tabindex="-1"><bdi>{{ over.title }}</bdi></h1>
        <p role="alert">{{ gone }}</p>
        <div class="m-meet-acts"><q-btn unelevated no-caps color="primary" :label="t('Back')" @click="back"></q-btn><q-btn flat no-caps :label="t('Look again##Town')" @click="load"></q-btn></div></section>
    <join-view v-else-if="place" :key="place.chatRoomId" :given="place" @joined="joined" @close="back"></join-view>
    <meeting-list v-else-if="list" :meetings="list.meetings || []" :is-missing="!!list.isMissing"></meeting-list>
    <p v-else-if="failed" role="alert">{{ t('The meeting could not be asked for. Try again.') }} <q-btn outline dense no-caps :label="t('Try again')" @click="load"></q-btn></p>
    <p v-else role="status">{{ t('One moment…') }}</p>
</div>`
}
