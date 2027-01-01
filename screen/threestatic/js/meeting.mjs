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
// A meeting as its room in 3D and its text beside it show it (venue-world.mjs, meeting-stage.mjs, venue-page.mjs): the call of a chat room, read from
// the page's own call store (moqui.call) into plain data by the names below, and told of as it changes. It keeps nothing of the meeting itself: who is
// in it, who speaks and what is shown are the call's, and so is every right. Coming in is quiet: nobody is called, and no device is asked for.

import {countOf, figuresOf, rosterOf} from "./pure/meeting-roster.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** The transitions a call that is joined from here is taken part in by (screen/venue.xml). */
export const THROUGH = "/apps/venue"
/** Of what a call's own window asks for, that which the venue has no request for: people and numbers outside the chat room, Assist, and a transcript
 *  to be saved. The window offers none of it for a call that is joined from here (moqui.call.join). */
export const WITHOUT = ["addParticipant", "transferCall", "mergeCalls", "toMeeting", "holdCall", "sendDtmf", "startPresenter", "presenterPanel", "requestPresenter", "startCallAssist", "setAssistLook", "setAssistWatch", "setAssistDirector", "saveTranscript"] // prettier-ignore
/** What the stage of a call has, by what a room shows of it: another's browser is a picture as a shared screen is. */
const KINDS = {screen: "video", browser: "video", board: "board", follow: "follow"}

const hasPicture = stream => !!stream && stream.getVideoTracks().some(track => track.readyState !== "ended")

/** Why somebody did not come in, in words they can do something with. */
export class NotJoined extends Error {}

/** Whether a call that this page was in went to another tab or device of the user's. */
export const hasMoved = (callSessionId, call = window.moqui.call) =>
    !!callSessionId && call.state.movedAway?.callSessionId === callSessionId

export const stopped = stream => stream?.getTracks().forEach(track => track.stop())

/**
 * place: what the venue's screen says of the meeting (script/Meetings.js view); call: moqui.call, and watch: Vue's, which are the page's own where they are
 * not given. commsPath: where the user's Comms app is ("/qapps/Comms"), or "" for who has not that app and so no page of a board.
 *
 * It has {title, isLive, count, people: [{legId, personId, name, called, tab, isMe, isOwn, isPage, isHeard, isMuted, isSpeaking, hand, connection, camera, figure}], stage:
 * {kind, by, stream, address, path, title}, isRecorded, isKept, isCaptioned, event, notes, board}. people is one entry a leg (pure/meeting-roster.mjs), and count how
 * many people that are. isHeard is of the user's own other tabs, which are silent here until it is asked for (hear). hand is the number of a raised hand in the order they went up, true for one that has none yet, or 0; camera a MediaStream or null;
 * figure the id of who is there as a figure (figures) or null; kind "none", "video", "board", "follow" or "speaker".
 */
export class Meeting {
    constructor({place, call = window.moqui.call, watch = window.Vue.watch, commsPath = ""}) {
        Object.assign(this, {place, call, commsPath, listeners: new Set(), callSessionId: null, isOver: false})
        Object.assign(this, {event: place.event || null, notes: place.notes || null, board: null})
        if (place.board) this.board = {title: place.board.title, url: place.board.url, address: place.board.url}
        /** The figures of the room, {others: [{id, userId, tab}], own: the person's own or null}, for whose they are: the room says so (venue-world.mjs). */
        this.figures = () => ({others: [], own: null})
        this.follows = watch
        // what each board that was shown is called, by its page
        this.titles = {}
        // nothing is received for a page that nobody looks at, and all of it again as somebody does
        this.seen = () => this.wishNow()
        document.addEventListener("visibilitychange", this.seen)
        this.read()
    }
    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(what = "meeting") {
        for (const listener of [...this.listeners])
            try {
                listener(this, what)
            } catch (err) {
                console.error("Meeting", err)
            }
    }
    /** Again, as a figure came or went. */
    read() {
        this.take(this.look(), false)
    }
    take(next, isTold = true) {
        // the media server has not this page's leg, and the call does not have it either: they left it on another page of theirs. Without the second it may
        // be a server that begins again, and the call comes back
        if (next.isLive && this.call.state.error === "unknownLeg" && next.people.length && !next.people.some(({isMe}) => isMe))
            return this.call.hangUp("ended")
        Object.assign(this, next)
        if (next.stage.kind === "board") this.askTitle(this.call.state.stage.wikiPageId)
        // it was gone into, and now this page is in it no more: left, ended for all, or taken out
        if (this.callSessionId && !this.isJoining && !this.isLive && !this.isOver) this.over()
        else if (isTold) this.tell()
    }
    over() {
        this.isOver = true
        this.tell("over")
    }
    /** Why the page is in it no more: "left", "moved", "merged" (the call was made one with another, in which this page is now) or "ended". The call says that it moved in a message of its own, which may come after its end: so
     *  this is asked when it is said, and not kept. */
    get why() {
        if (!this.isOver) return ""
        if (this.isLeft) return "left"
        if (this.call.state.mergedTo?.[this.callSessionId]) return "merged"
        if (hasMoved(this.callSessionId, this.call)) return "moved"
        // by the call's own window, or by its button in the picture that stays on top
        return this.call.left?.has(this.callSessionId) ? "left" : "ended"
    }

    /** What is kept of it, in the words of a line that is in sight wherever the person looks; "" where nothing is. */
    get keptText() {
        const {isRecorded, isKept} = this
        return [isRecorded && t("This meeting is being recorded."), isKept && t("What is said is kept as text.")]
            .filter(Boolean)
            .join(" ")
    }

    // ---- as it is by now ----

    look() {
        const {state} = this.call,
            isLive = !!this.callSessionId && state.current === this.callSessionId,
            view = isLive ? state.calls[this.callSessionId] : null
        const recording = isLive && state.recordingOf[this.callSessionId]?.recording
        return {
            isLive,
            title: view?.roomName || this.place.title || "",
            ...(isLive ? this.peopleOf(view) : {people: [], count: 0}),
            stage: isLive ? this.stageOf() : {kind: "none", by: null, stream: null, address: null, path: null, title: ""},
            isRecorded: !!recording && recording.state !== "stopped",
            // its words, as text
            isKept: isLive && !!state.captions.transcript,
            isCaptioned: isLive && !!state.captions.on,
            // the connection of this page, for the sentence that says so
            phase: isLive ? state.phase : "idle",
            isListening: isLive && !!state.listenOnly,
            error: isLive ? inWords(state.error) : ""
        }
    }
    peopleOf(view) {
        const {call} = this,
            {state} = call,
            roster = rosterOf(view, {myLegId: state.legId, me: call.me}, t),
            known = new Set((view?.participants || []).flatMap(({legs}) => (legs || []).filter(({status}) => status !== "offered").map(({callLegId}) => callLegId))) // prettier-ignore
        // whose word comes after their voice
        for (const legId of Object.keys(state.remotes))
            if (!known.has(legId) && !call.isScreenLeg(legId) && !call.isBrowserLeg?.(legId)) roster.push({legId, personId: legId, userId: null, tab: "", isMe: false, isOwn: false, isPage: true, name: call.nameOf(legId) || t("Someone"), called: call.nameOf(legId) || ""}) // prettier-ignore
        const {others, own} = this.figures(),
            whose = figuresOf(roster, others, own),
            isShareAlone = this.isShareAlone()
        return {
            count: countOf(roster),
            people: roster.map(({userId, ...one}) => this.personOf({...one, figure: whose.get(one.legId) || null}, isShareAlone))
        }
    }
    personOf(who, isShareAlone) {
        const {state} = this.call,
            {legId, isMe} = who,
            remote = state.remotes[legId],
            one = {...who, isSpeaking: state.speaker === legId, ...(who.isOwn ? {isHeard: this.call.volumeOf(legId) > 0} : {})}
        if (isMe)
            return {
                ...one,
                isMuted: !!(state.muted || state.listenOnly),
                hand: state.hand ? state.handOrder || true : 0,
                connection: state.phase === "reconnecting" ? "reconnecting" : "good",
                camera: !state.cameraOff && hasPicture(state.localStream) ? state.localStream : null
            }
        // the last picture of a camera that is not received is no picture of who is there
        const isShown = !isShareAlone || state.stage.callLegId === legId,
            // their page has gone from the call's media and has its leg yet, as while it is loaded again: nobody hears or sees them. Of a phone or an agent
            // the media server does not say it
            isAway = remote ? !remote.connected : who.isPage && state.phase === "connected"
        return {
            ...one,
            isMuted: remote ? !!remote.muted : isAway,
            hand: remote?.hand ? remote.handOrder || true : 0,
            connection: isAway ? "reconnecting" : "good",
            camera: remote && isShown && !remote.cameraOff && hasPicture(remote.stream) ? remote.stream : null
        }
    }
    /** On a poor network what is shared comes alone, as long as somebody looks at it, here or in the call's own window (chooseLayers of moqui.call). */
    isShareAlone() {
        const {state, windowAway} = this.call,
            {kind, callLegId} = state.stage || {}
        return state.network?.level === "poor" && KINDS[kind] === "video" && !!callLegId && (!windowAway || !!this.isScreenWanted)
    }
    stageOf() {
        const {call, commsPath} = this,
            {state} = call,
            {kind: shown, callLegId: by, wikiPageId} = state.stage || {},
            kind = KINDS[shown] || "none",
            none = {kind: "none", by: null, stream: null, address: null, path: null, title: ""}
        if (kind === "video") {
            // one's own is on one's own screen already, and would be a picture of itself here
            if (by === state.legId) return {...none, kind, by}
            return {...none, kind, by, stream: state.remotes[by]?.screen || (hasPicture(state.remotes[by]?.stream) && call.isScreenLeg(by) ? state.remotes[by].stream : null)} // prettier-ignore
        }
        if (kind === "board") {
            const named = {wikiPageId, callSessionId: this.callSessionId, callLegId: state.legId}
            return {...none, kind, by, address: commsPath && wikiPageId ? `${commsPath}/Boards/Board?${new URLSearchParams(named)}` : null, title: this.titles[wikiPageId] || t("Whiteboard")} // prettier-ignore
        }
        if (kind === "follow") {
            // where they are is known once the user goes along with them
            const {path = null, from} = (state.following && call.followLatest) || {}
            return {...none, kind, by, path: from === by ? path : null, title: t("A page of {name}", {name: call.nameOf(by)})}
        }
        const speaker = state.speaker && state.speaker !== state.legId && state.remotes[state.speaker]
        if (speaker && !speaker.cameraOff && hasPicture(speaker.stream)) return {...none, kind: "speaker", by: state.speaker, stream: speaker.stream} // prettier-ignore
        return none
    }

    /** What the board is called that is shown: the call knows, once, and it is told as it is there. */
    async askTitle(wikiPageId) {
        const {titles, callSessionId} = this
        if (!wikiPageId || wikiPageId in titles) return
        titles[wikiPageId] = ""
        try {
            const {shown = []} = await this.call.request("meetingBoards", {callSessionId}, "GET", true, THROUGH)
            for (const {wikiPageId: id, title} of shown) titles[id] = String(title || "").split("/").pop() // prettier-ignore
        } catch (err) {
            console.warn("What the board is called is not known", err)
        }
        if (titles[wikiPageId] && this.isLive) this.take(this.look())
    }

    // ---- coming in and going ----

    /** Whether this page is in the call already, as from the call's own window. */
    get isIn() {
        const {callSessionId} = this.place
        return !!callSessionId && this.call.state.current === callSessionId
    }
    /** Into the call that goes on, or into one that begins so, quietly. stream: what the person turned on before, or null; nothing is asked of the
     *  browser here. Two who come at once are in one: the second is told of the first's. In it with another tab already, this one is there beside it, or
     *  in its place where from names its leg. signal: an AbortSignal for who thinks better of it before they are in, which is the call's to heed. What
     *  they turned on is off at once then, and it rejects with the signal's reason once the call has answered. */
    async join({stream = null, signal = null, from = null} = {}) {
        const {call, place} = this,
            options = {through: THROUGH, without: WITHOUT, listenOnly: true, ...(stream ? {stream} : {}), ...(signal ? {signal} : {})}, // prettier-ignore
            off = () => stopped(stream)
        this.isJoining = true
        signal?.addEventListener("abort", off, {once: true})
        try {
            signal?.throwIfAborted()
            if (this.isIn) this.callSessionId = place.callSessionId
            else if (from) await this.enter(place.callSessionId, {...options, fromLegId: from}, signal)
            else {
                const id = place.callSessionId || (await this.begin(options, signal))
                // where it ended meanwhile they begin another
                if (id && !(await this.enter(id, options, signal))) {
                    const next = await this.begin(options, signal)
                    if (next) await this.enter(next, options, signal)
                }
            }
            if (call.state.current !== this.callSessionId || !this.callSessionId)
                throw new NotJoined(t("The meeting could not be joined. Try again."))
        } catch (err) {
            this.callSessionId = null
            if (signal?.aborted) {
                off()
                throw signal.reason
            }
            throw err instanceof NotJoined ? err : new NotJoined(saidBy(err), {cause: err})
        } finally {
            this.isJoining = false
            signal?.removeEventListener("abort", off)
        }
        // both are told to everybody in the call, wherever they are
        call.loadRecording(this.callSessionId)
        call.loadCaptions(this.callSessionId)
        // a stream is the browser's own, and Vue leaves it as it is
        this.unwatch = this.follows(
            () => this.look(),
            next => this.take(next),
            {flush: "post", immediate: true}
        )
        return this
    }
    /** Begins the call of the room; answers the one that goes on already, or null where this page is in the new one. */
    async begin(options, signal) {
        const {call, place} = this,
            {callSessionId, callLegId, reasonCode, errors} = await call.startCall({chatRoomId: place.chatRoomId, video: true, ...(place.isE2ee ? {requireE2ee: true} : {})}, options) // prettier-ignore
        signal?.throwIfAborted()
        if (callLegId) this.callSessionId = callSessionId
        if (reasonCode === "callActive" && callSessionId) return callSessionId
        if (!callSessionId || !callLegId)
            throw new NotJoined(refusal({reasonCode, errors}) || t("The meeting could not begin. Try again."))
        return null
    }
    /** False for a call that is over. */
    async enter(callSessionId, options, signal) {
        const {call} = this
        // whether it is encrypted is known before, as this page makes its keys for it
        await call.request("callState", {callSessionId}, "GET", true, THROUGH)
        signal?.throwIfAborted()
        const {callLegId, reasonCode, errors} = await (options.fromLegId ? call.moveHere(callSessionId, options) : call.joinCall(callSessionId, options)) // prettier-ignore
        signal?.throwIfAborted()
        if (callLegId) this.callSessionId = callSessionId
        if (callLegId) return true
        if (["ended", "callEnded", "notFound"].includes(reasonCode)) return false
        throw new NotJoined(refusal({reasonCode, errors}) || t("The meeting could not be joined. Try again."))
    }
    /** What this page shows of the people from now on, for what is received of them: cameras by leg ("none", "low", "medium", "high"), and whether what is
     *  shared is in view. */
    want(cameras, {screen = false} = {}) {
        if (!this.isLive) return
        const {by, kind} = this.stage,
            // one's own is received from nobody
            isWanted = screen && kind === "video" && !!by && by !== this.call.state.legId,
            legs = Object.fromEntries(Object.entries(cameras).map(([legId, camera]) => [legId, {camera, screen: false}]))
        if (isWanted) legs[by] = {camera: legs[by]?.camera || "none", screen: true}
        this.wanting = legs
        this.wishNow()
        if (isWanted === !!this.isScreenWanted) return
        this.isScreenWanted = isWanted
        // on a poor network the cameras go for it, and come back after it
        if (this.call.state.network?.level === "poor") this.take(this.look())
    }
    wishNow() {
        if (!this.wanting) return
        const legs = document.hidden ? {} : this.wanting,
            key = JSON.stringify(legs)
        if (key === this.wanted) return
        this.wanted = key
        this.wish = this.wish || this.call.wish("room")
        this.wish.set(legs)
    }
    hand(isUp) {
        if (this.isLive && !!this.call.state.hand !== isUp) this.call.toggleHand()
    }
    /** The sound of one of the user's own other tabs, on or off here. */
    hear(legId, isOn) {
        this.call.setVolume(legId, isOn ? 1 : 0)
    }
    /** The microphone or the camera, which the browser asks for now where the person came in without. */
    toggleMute() {
        return this.call.toggleMute()
    }
    toggleCamera() {
        return this.call.toggleVideo()
    }
    /** Opens the page that is shown, which goes on with whoever shows it. */
    follow() {
        if (this.stage.kind === "follow") this.call.setFollowing(true)
    }
    leave() {
        this.isLeft = true
        return this.isLive ? this.call.leave() : Promise.resolve()
    }
    /** It is not looked at any more; the call goes on where this page is in it. */
    close() {
        this.unwatch?.()
        document.removeEventListener("visibilitychange", this.seen)
        if (this.wish) this.wish.end()
        this.wish = this.wanting = null
        this.listeners.clear()
    }
}

/** A refusal of the calls by its code. */
const WHY = {
    notAllowed: () => t("You may not join this meeting."),
    callFull: () => t("The meeting is full."),
    tooManyTabs: () => t("You are in this meeting in four tabs already. Leave it in one of them first, or move it here."),
    notInCall: () => t("You are not in the meeting there any more. Join it here."),
    mediaUnavailable: () => t("No meeting can begin now: the server for calls is not there."),
    noCryptoDevice: () =>
        t("This meeting is end-to-end encrypted, and this browser has no keys for it yet. Set them up in Chat first."),
    unsupportedClient: () => t("This meeting is end-to-end encrypted, which this browser cannot do."),
    elsewhere: () => t("The meeting opens in the main window."),
    offline: () => t("There is no connection to the server.")
}
/** Why the call refused, in its own words where there are none here that say what to do about it. */
const refusal = ({reasonCode, errors}) => (["tooManyTabs", "notInCall"].includes(reasonCode) ? "" : errors) || WHY[reasonCode]?.() || "" // prettier-ignore
/** What the call says of its connection, where it says it in words. A code of its own (unknownLeg) is for nobody to read: the call mends that by itself, or
 *  it is over (take), and the page says which. */
const inWords = error => (/^[a-z]\w*$/i.test(error || "") ? WHY[error]?.() || "" : error || "")
const saidBy = err =>
    err?.status === 403 ? t("This meeting is not open to you any more.") : t("The meeting could not be joined. Try again.")
