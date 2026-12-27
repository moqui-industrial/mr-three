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
// Who else is in the place the person is in, as the server tells it (presence.mjs): who they are, what they do, and which of them are
// only told to be there. Then what is said of them, whose names show in the window, and who can be waved to, written to or called. No page
// and no engine here. A name is the server's or there is none; somebody behind the glass has neither a name nor anything else.

/** For so long what someone did is seen, in milliseconds: at them, and where it left something in the place. */
export const SHOWN_FOR = {wave: 2400, nod: 1400, shrug: 1500, point: 8000, knock: 3000, bell: 12000, follow: 2400, unfollow: 0}
/** What anybody may do with one key press, in the order it is offered. */
export const GESTURES = [
    {what: "wave", title: "Wave", icon: "sym_o_waving_hand"},
    {what: "nod", title: "Nod", icon: "sym_o_thumb_up"},
    {what: "shrug", title: "Shrug", icon: "sym_o_help"}
]
/** How someone is told to be busy, by an icon of its own shape and in words. */
export const STATUSES = {
    away: {icon: "sym_o_schedule", text: "Away"},
    busy: {icon: "sym_o_do_not_disturb_on", text: "Busy"},
    call: {icon: "sym_o_call", text: "In a call"}
}

export class People {
    constructor() {
        this.clear()
    }
    clear() {
        Object.assign(this, {place: "", me: "", isShown: false, more: 0})
        // who they are, by the id they have for this visit; the ids of those there is a place for by now; and of those only told to be there
        this.roster = new Map()
        this.seen = new Set()
        this.veiled = new Set()
        // what each of them does, {what, at, to, since}, and what is left in the place: {what, at, from, since}
        this.acts = new Map()
        this.signs = []
    }
    /** What the server said, by the page's own clock. Answers what is other by it: "place", "people", "said" or "". */
    hear(frame, now) {
        const {type, place} = frame
        if (type === "joined") {
            // the same place again, as what the person may see there changed: who is there stays
            if (place !== this.place || frame.me !== this.me) this.clear()
            Object.assign(this, {place, me: frame.me, isShown: !!frame.shown})
            this.roster = new Map()
            this.come(frame.people)
            this.forget()
            return "place"
        }
        if (!this.place || place !== this.place) return ""
        if (type === "left") {
            this.clear()
            return "place"
        }
        if (type === "people") {
            this.come(frame.in)
            for (const id of frame.out || []) this.roster.delete(id)
            this.forget()
            return "people"
        }
        if (type === "snap") {
            const was = this.count + " " + this.veiled.size + " " + this.more
            this.seen = new Set((frame.at || []).map(([id]) => id))
            this.veiled = new Set((frame.veiled || []).map(([id]) => id))
            this.more = frame.more || 0
            return was === this.count + " " + this.veiled.size + " " + this.more ? "" : "people"
        }
        return type === "say" ? this.heard(frame, now) : ""
    }
    come(people) {
        for (const {id, name, figure, status, userId} of people || []) if (id !== this.me) this.roster.set(id, {id, name: name || "", figure: figure || {}, status: status || "available", userId: userId || ""}) // prettier-ignore
    }
    /** What nobody does any more who is gone. */
    forget() {
        for (const id of this.acts.keys()) if (id !== this.me && !this.roster.has(id)) this.acts.delete(id)
    }
    heard({from, what, to, at}, now) {
        if (!(what in SHOWN_FOR) || (from && from !== this.me && !this.roster.has(from))) return ""
        const act = {what, to: to || "", at: Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) ? at : null, from: from || "", since: now} // prettier-ignore
        if (from) this.acts.set(from, act)
        // of whom nothing is told only what they did is known, and that only where it has a place
        if (act.at && ["point", "knock", "bell"].includes(what)) this.signs = [...this.signs.filter(one => one.from !== act.from || one.what !== what), act] // prettier-ignore
        return "said"
    }
    /** What is over by now is left out; true while something is not. */
    pass(now) {
        for (const [id, {what, since}] of this.acts) if (now - since >= SHOWN_FOR[what]) this.acts.delete(id)
        if (this.signs.some(({what, since}) => now - since >= SHOWN_FOR[what]))
            this.signs = this.signs.filter(({what, since}) => now - since < SHOWN_FOR[what])
        return this.acts.size > 0 || this.signs.length > 0
    }
    /** Those who are seen as people, in no order. */
    get all() {
        return [...this.roster.values()].filter(({id}) => this.seen.has(id))
    }
    get count() {
        let count = 0
        for (const id of this.seen) if (this.roster.has(id)) count++
        return count
    }
}

/** A person as they are called: by the server's name for them, or as somebody. */
export const nameOf = (person, t = text => text) => (person && person.name) || t("Someone")

/** What can be done with a person: of `chat` and `call` only what the server allows, which it says by their `userId`. hasChat, hasCall: the
 *  viewer's own shell has them. A person behind the glass is no person here. */
export function offersFor(person, {hasChat = false, hasCall = false, isFollowed = false} = {}) {
    if (!person) return []
    const offers = [
        {what: "wave", title: "Wave", icon: "sym_o_waving_hand"},
        isFollowed
            ? {what: "unfollow", title: "Stop walking with them", icon: "sym_o_do_not_step"}
            : {what: "follow", title: "Walk with them", icon: "sym_o_directions_walk"}
    ]
    if (person.userId && hasChat) offers.push({what: "chat", title: "Write to them", icon: "sym_o_chat"})
    if (person.userId && hasCall) offers.push({what: "call", title: "Call them", icon: "sym_o_call"})
    return offers
}

/** What is said of something somebody did: a sentence, or "" where it is nothing to be told of. whereOf(at) names the place that is pointed at. */
export function saidOf({what, from, to, at}, people, t, whereOf = () => "") {
    if (from && from === people.me) return ""
    const person = people.roster.get(from),
        name = nameOf(person, t),
        isToMe = !!to && to === people.me,
        where = at ? whereOf(at) : ""
    if (what === "bell") return t("The bell rings at the counter")
    if (what === "knock") return person ? t("{name} knocks", {name}) : t("Somebody knocks")
    if (!person) return ""
    if (what === "point") return where ? t("{name} points at {place}", {name, place: where}) : t("{name} points at something")
    if (what === "wave") return isToMe ? t("{name} waves to you", {name}) : t("{name} waves", {name})
    if (what === "follow") return isToMe ? t("{name} walks with you", {name}) : ""
    if (what === "unfollow") return isToMe ? t("{name} walks alone again", {name}) : ""
    return ""
}

/** How many are there, as the page says it: "3 people here", with those who are only told to be there. */
export function countText({count, more, veiled}, t) {
    const all = count + more,
        said = !all ? t("Nobody else is here") : all === 1 ? t("1 other person is here") : t("{count} other people are here", {count: all}) // prettier-ignore
    return veiled.size ? said + ". " + (veiled.size === 1 ? t("Somebody is behind the glass") : t("{count} are behind the glass", {count: veiled.size})) : said // prettier-ignore
}

// ---- their names in the window ----

const APART = 4,
    EDGE = 8
const meets = (a, b) => a.x < b.x + b.width + APART && b.x < a.x + a.width + APART && a.y < b.y + b.height + APART && b.y < a.y + a.height + APART // prettier-ignore
/** The spots a name tries, in its own widths and heights from over the head. */
const SPOTS = [[0, 0], [0, -1.25], [-0.55, 0], [0.55, 0], [-0.55, -1.25], [0.55, -1.25]] // prettier-ignore

/**
 * Which names of people show, and where: {id: {x, y, at} or null}, the middle of the lower edge in pixels. items: {id, x, y (the pixel over the
 * head), width, height, far (metres), isBefore (in the view and not hidden), isAsked (chosen, or under the pointer)}. taken: what they keep off:
 * the names of the places, their doors, the numbers of the stops and what lies over the town. The nearest come first, and what is asked for before
 * them, which shows wherever there is room for it. was: the last answer: a name that shows keeps its spot while it can.
 */
export function arrangePeople(items, size, {taken = [], most = 8, was = {}} = {}) {
    const out = Object.fromEntries(items.map(({id}) => [id, null])),
        placed = []
    const worth = ({id, far, isAsked}) => (isAsked ? -1 : far * (was[id] ? 0.8 : 1)),
        isFree = room => room.x >= EDGE && room.y >= EDGE && room.x + room.width <= size.width - EDGE && room.y + room.height <= size.height - EDGE && ![...taken, ...placed].some(one => meets(room, one)) // prettier-ignore
    for (const {id, x, y, width, height, isBefore, isAsked} of [...items].sort((a, b) => worth(a) - worth(b))) {
        if (!isBefore || (placed.length >= most && !isAsked)) continue
        const roomAt = ([aside, up]) => ({x: x + (aside - 0.5) * width, y: y + (up - 1) * height, width, height}),
            at = [(was[id] || {}).at, ...SPOTS.keys()].find(spot => spot !== undefined && isFree(roomAt(SPOTS[spot])))
        if (at === undefined) continue
        const room = roomAt(SPOTS[at])
        placed.push(room)
        out[id] = {x: room.x + width / 2, y: room.y + height, at}
    }
    return out
}
