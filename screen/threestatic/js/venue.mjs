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
// The meeting this page is in as its room shows it (moqui.threeVenue): it outlives the page of the venue, as the call does, so the person can look
// something up over the room and come back to it. While it goes on the town is closed (three-boot.js), one place being drawn at a time; when it is left
// the page goes back to where the person came from, the door of the town or any other screen. For who may not enter the village as well.
import {Meeting} from "./meeting.mjs"
import {returnBar} from "./hud.mjs"
import {wishOfFlat} from "./pure/meeting-view.mjs"

const t = (text, values) => window.moqui.t(text, values)
const VENUE = /^\/q?apps\/venue(\/|$)/
const shell = () => window.moqui.webrootVue
const here = () => shell()?.currentLinkUrl || location.pathname + location.search
const pathOf = url => String(url || "").split(/[?#]/)[0]
/** The app of the page, "/qapps" or below it. */
const base = () => shell()?.linkBasePath || "/qapps"
/** The page of a meeting, or of the list of them. The room is a parameter, as the server names it too (script/Meetings.js addressOf); an address that
 *  has it in its path leads to the same page. */
export const venueUrl = chatRoomId => `${base()}/venue${chatRoomId ? "?chatRoomId=" + encodeURIComponent(chatRoomId) : ""}`
/** Which meeting an address of the venue names, {chatRoomId}, {callSessionId} or {} for the list, as the server reads it (script/Meetings.js check): one
 *  address is one meeting, so a longer path, or a path and a parameter that are not the same, is of none ({isMissing}). */
export function namedBy(url) {
    const {pathname, searchParams} = new URL(url, location.origin),
        [first = "", ...more] = (/\/venue\/(.*)$/.exec(pathname)?.[1] || "").split("/").filter(Boolean),
        inPath = decoded(first),
        [chatRoomId, callSessionId] = ["chatRoomId", "callSessionId"].map(name => searchParams.get(name))
    if (more.length || inPath === null || (inPath && chatRoomId && chatRoomId !== inPath)) return {isMissing: true}
    const id = inPath || chatRoomId
    return {...(id ? {chatRoomId: id} : {}), ...(callSessionId ? {callSessionId} : {})}
}
const decoded = text => {
    try {
        return decodeURIComponent(text)
    } catch (err) {
        return null
    }
}
/** The page of that call in the app of its own, which begins with what comes before joining. */
const isPageOf = (url, callSessionId) => /\/Calls\/Call$/.test(pathOf(url)) && new URL(url, location.origin).searchParams.get("callSessionId") === callSessionId // prettier-ignore

/** That the meeting is recorded or kept as text, in sight while another page lies over the room and over all else that says so. A press leads to the
 *  meeting's text, where one answers it. update(text): "" for nothing to say. */
function keptLine(onPress) {
    const button = document.createElement("button"),
        icon = document.createElement("i"),
        text = document.createElement("span"),
        {classList, style} = document.body
    button.type = "button"
    button.className = "m-meet-rec is-over"
    button.dataset.keptOver = button.dataset.pageFoot = button.dataset.noAnalytics = ""
    icon.className = "q-icon material-symbols-outlined"
    icon.setAttribute("aria-hidden", "true")
    icon.textContent = "fiber_manual_record"
    button.append(icon, " ", text)
    button.hidden = true
    button.addEventListener("click", onPress)
    document.body.append(button)
    // the page over the room ends above it
    new ResizeObserver(() => style.setProperty("--m-meet-line", button.offsetHeight + "px")).observe(button)
    return said => {
        if (said === text.textContent) return
        text.textContent = said
        button.hidden = !said
        classList.toggle("m-meet-says", !!said)
    }
}

/** The style sheets, which who may enter the village has on every page (screen-extend/…/qapps.xml). */
function dress() {
    for (const name of ["three-map", "three-world", "three-hud", "three-meet"])
        if (!document.querySelector(`link[rel="stylesheet"][href*="${name}.css"]`)) {
            const link = document.createElement("link")
            link.rel = "stylesheet"
            link.href = new URL(`../css/${name}.css`, import.meta.url)
            document.head.append(link)
        }
}

class Venue {
    constructor() {
        Object.assign(this, {
            meeting: null,
            coming: null,
            room: null,
            noRoom: "",
            opened: null,
            backTo: "",
            over: null,
            bar: null,
            framed: false,
            isFlat: false,
            wayBack: "",
            asks: ""
        })
        this.listeners = new Set()
        this.onUrl = url => this.sync(url)
        dress()
    }
    get isOn() {
        return !!this.meeting
    }
    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(what) {
        for (const listener of [...this.listeners])
            try {
                listener(this, what)
            } catch (err) {
                console.error("Venue", err)
            }
    }

    /** Joins the meeting of `place` (what the venue's screen says of it) and shows its page. stream: what the person turned on in the join view, or null;
     *  from: the leg by which they are in it in another tab or on another device, where they come here in its place.
     *  Rejects with words for the person where it cannot be joined, and with the reason of `signal`, an AbortSignal, where they thought better of it; then
     *  nothing has changed. */
    async join(place, {stream = null, signal = null, from = null} = {}) {
        const {chatRoomId, chatUrl} = place
        // out of the one they thought better of, which can be the same
        await this.coming
        if (this.isOn && this.meeting.place.chatRoomId === chatRoomId) return this.show()
        const meeting = new Meeting({place, commsPath: chatUrl ? pathOf(chatUrl).replace(/\/Chat$/, "") : ""}),
            // a venue is in no history, so the last page there is where they come from
            last = (shell()?.navHistoryList || [])
                .map(({pathWithParams}) => pathWithParams)
                .find(url => url && !VENUE.test(pathOf(url)))
        const coming = meeting.join({stream, signal, from})
        this.coming = coming.catch(() => {})
        try {
            await coming
        } catch (err) {
            meeting.close()
            throw err
        }
        if (this.isOn) this.close()
        Object.assign(this, {meeting, over: null, noRoom: "", backTo: last || ""})
        this.wayBack = t("Back to the meeting")
        meeting.on((_, what) => {
            if (what === "over") return this.ended()
            this.wishAsText()
            this.tellKept()
        })
        // it was left while it was joined
        if (!meeting.isLive) return this.ended()
        document.body.classList.add("m-meet-on")
        this.quietWindow()
        this.wishAsText()
        shell()?.addUrlListener(this.onUrl)
        // the town goes before there is another room
        window.moqui.three?.sync(here())
        this.show()
        this.draw()
    }
    show() {
        const url = here()
        if (this.isPage(url)) this.sync(url)
        else shell()?.setUrl(venueUrl(this.meeting.place.chatRoomId))
    }
    /** Whether an address is the page of the meeting this page is in. */
    isPage(url) {
        return VENUE.test(pathOf(url)) && namedBy(url).chatRoomId === this.meeting.place.chatRoomId
    }
    /** The call's own window waits as a button, for what is asked there alone and for who prefers it: what it does not show is not received for it. */
    quietWindow() {
        const {floats} = window.moqui,
            id = this.meeting.callSessionId
        if (!floats) return
        let isDone = false
        this.offWindow = window.Vue.watch(
            () => floats.find("call", id)?.id,
            found => {
                // once: it is the person's own to open again
                if (found && !isDone) isDone = floats.minimize(found)
            },
            {flush: "post", immediate: true}
        )
    }
    /** Where no window can lie over the page, as on a phone, the call has a small one in its corner, which is in the way of the meeting itself. */
    putAway(isAway) {
        const {floats, call} = window.moqui
        document.body.classList.toggle("m-meet-here", isAway)
        call.setWindowAway?.(isAway && !floats?.canFloat(), "venue")
    }
    openWindow() {
        const {floats, call} = window.moqui,
            float = floats?.find("call", this.meeting.callSessionId)
        if (float) floats.show(float.id)
        else call.open(this.meeting.callSessionId)
    }

    /** The room in 3D, once. Where the browser cannot draw it, or the room has gone, the meeting goes on as text, and noRoom says so. */
    async draw() {
        const {meeting} = this
        if (!meeting.place.room) {
            this.noRoom = t("There is no room to show for this meeting, so here it is as text.")
            this.tell("room")
            return
        }
        const {three} = window.moqui,
            level = three?.level() || three?.measured() || (matchMedia("(max-width: 599.98px)").matches ? "medium" : "high"),
            isDark = document.body.classList.contains("body--dark"),
            isStill = () => this.meeting !== meeting
        const failed = err => {
            console.error("The meeting's room is not drawn", err)
            if (isStill()) return
            this.room?.close()
            this.room = null
            this.wishAsText()
            this.noRoom = err?.code === "webgl" ? t("This browser cannot draw the room, so here is the meeting as text.") : t("The room did not open, so here is the meeting as text.") // prettier-ignore
            this.sync(here())
            this.tell("room")
        }
        try {
            const {openRoom} = await import("./venue-world.mjs")
            if (isStill()) return
            const room = await openRoom(meeting, {
                level,
                isDark,
                onFailed: failed,
                onLeave: () => this.leave(),
                open: what => this.chosen(what)
            })
            if (isStill()) return void room.close()
            this.room = room
            this.sync(here())
            this.tell("room")
        } catch (err) {
            failed(err)
        }
    }
    /** What is shown lies large in the page (flat.mjs), or no more. */
    setFlat(isFlat) {
        this.isFlat = isFlat
        this.room?.setFlat(isFlat)
        this.wishAsText()
    }
    /** Without a room nobody's picture is anywhere in the page but what is opened flat, so nothing else is received. */
    wishAsText() {
        const {meeting, room, isFlat} = this
        if (!meeting?.isLive || room) return
        const {cameras, screen} = isFlat ? wishOfFlat(meeting) : {cameras: {}, screen: false}
        meeting.want(cameras, {screen})
    }
    /** That it is recorded or kept as text is said over any other page too, and that it begins to be is told there as in the meeting itself. */
    tellKept() {
        const {meeting, framed, told = {}} = this,
            {isRecorded, isKept, keptText} = meeting,
            isNew = (isRecorded && !told.isRecorded) || (isKept && !told.isKept)
        this.told = {isRecorded, isKept}
        this.line = this.line || keptLine(() => this.readKept())
        this.line(framed ? keptText : "")
        if (framed && isNew) window.moqui.notifyMessages?.([{type: "info", message: `${meeting.title}: ${keptText}`}])
    }
    /** To the meeting's text, at what is said of it there. */
    readKept() {
        this.asks = "kept"
        this.show()
    }
    /** Something in the room was chosen: the page has what belongs to it. */
    chosen(what) {
        this.tell({chosen: what})
    }

    /** The page and the room agree: the venue's own page lies clear over the room, any other is framed over it. */
    sync(url) {
        if (!this.isOn) return
        const isVenue = this.isPage(url),
            isDrawn = !!this.room
        this.framed = !isVenue
        // a page over the meeting has its frame also where no room is drawn, as the way back stands beside it
        const names = [isDrawn && "m-three-on", isDrawn && isVenue && "m-three-town", !isVenue && "m-page-framed"]
        for (const name of ["m-three-on", "m-three-town", "m-page-framed"])
            document.body.classList.toggle(name, names.includes(name))
        this.room?.setCovered(!isVenue)
        this.putAway(isVenue)
        this.bar = this.bar || returnBar(this, null)
        this.bar.update()
        this.tellKept()
        dispatchEvent(new Event("resize"))
    }
    closeScreen() {
        this.show()
    }

    /** Out of the meeting, and back to where the person came from. */
    leave() {
        this.meeting?.leave()
    }
    /** The call is over for this page: by the person themselves, or for all, or they were taken out of it. */
    ended() {
        const {meeting, framed} = this,
            {place, why, callSessionId} = meeting,
            // not to the page of the call they are done with, which would ask them to join it again: to its chat room
            backTo = isPageOf(this.backTo || "/", callSessionId) ? place.chatUrl || "" : this.backTo
        this.close()
        this.over = {chatRoomId: place.chatRoomId, title: meeting.title, backTo, callSessionId, why}
        // the town is there again, behind what lies over it
        window.moqui.three?.sync(here())
        if (why === "left") {
            if (!framed) shell()?.setUrl(backTo || place.chatUrl || venueUrl())
            this.over = null
        } else if (framed)
            // a moment later, as that it moved may be told after its end
            setTimeout(() => {
                const {title} = meeting,
                    message =
                        meeting.why === "moved"
                            ? t("The meeting {title} goes on where you moved it to.", {title})
                            : meeting.why === "merged"
                              ? t("The meeting {title} was made one with another call, which you are in.", {title})
                              : t("You are not in the meeting {title} any more.", {title})
                window.moqui.notifyMessages?.([{type: "info", message}])
            }, 500)
        this.tell("over")
    }
    close() {
        const {meeting, room} = this
        this.offWindow?.()
        this.offWindow = null
        this.meeting = this.room = null
        room?.close()
        meeting?.close()
        const list = shell()?.urlListeners,
            at = list ? list.indexOf(this.onUrl) : -1
        if (at >= 0) list.splice(at, 1)
        this.framed = this.isFlat = false
        this.told = {}
        this.asks = ""
        this.line?.("")
        this.bar?.update()
        this.putAway(false)
        for (const name of ["m-meet-on", "m-three-on", "m-three-town", "m-page-framed"]) document.body.classList.remove(name)
    }
}

/** The one there is. */
export const venue = (window.moqui.threeVenue = window.moqui.threeVenue || new Venue())
