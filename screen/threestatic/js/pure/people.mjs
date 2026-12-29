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
    /** lastsFor(what): for how long a word is seen that is none of SHOWN_FOR, in milliseconds, or nothing where nobody knows it. */
    constructor(lastsFor = () => 0) {
        this.lastsFor = what => (Object.hasOwn(SHOWN_FOR, what) ? SHOWN_FOR[what] : lastsFor(what))
        this.clear()
    }
    clear() {
        Object.assign(this, {place: "", me: "", tab: "", isShown: false, isOutside: false, more: 0})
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
            Object.assign(this, {place, me: frame.me, tab: frame.tab || "", isShown: !!frame.shown, isOutside: !!frame.outside})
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
        for (const {id, name, username, figure, status, userId, tab, own, hears, speaks, outside} of people || []) if (id !== this.me) this.roster.set(id, {id, name: name || "", username: username || "", figure: figure || {}, status: status || "available", userId: userId || "", tab: tab || "", isOwn: !!own, hears: !!hears, speaks: !!speaks, isOutside: !!outside}) // prettier-ignore
    }
    /** What nobody does any more who is gone. */
    forget() {
        for (const id of this.acts.keys()) if (id !== this.me && !this.roster.has(id)) this.acts.delete(id)
    }
    heard({from, what, to, at}, now) {
        if ((!Object.hasOwn(SHOWN_FOR, what) && !this.lastsFor(what)) || (from && from !== this.me && !this.roster.has(from)))
            return ""
        const act = {what, to: to || "", at: Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) ? at : null, from: from || "", since: now} // prettier-ignore
        if (from) this.acts.set(from, act)
        // of whom nothing is told only what they did is known, and that only where it has a place
        if (act.at && ["point", "knock", "bell"].includes(what)) this.signs = [...this.signs.filter(one => one.from !== act.from || one.what !== what), act] // prettier-ignore
        return "said"
    }
    /** What is over by now is left out; true while something is not. */
    pass(now) {
        for (const [id, {what, since}] of this.acts) if (now - since >= (this.lastsFor(what) || 0)) this.acts.delete(id)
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
    /** How many of these are the person's own, in other tabs. */
    get own() {
        return this.all.filter(({isOwn}) => isOwn).length
    }
    /** How many are only told to be there, behind the glass. */
    get behind() {
        return this.veiled.size
    }
}

/** A person as they are called: by the server's name for them, or as somebody. One who is there in more than one tab has the letters of the tab after
 *  the name, and the person's own other tabs are called by these. A visitor from outside is always said to be one: the name is their own word. */
export function nameOf(person, t = text => text) {
    const {name, tab, isOwn, isOutside} = person || {}
    if (isOwn) return tab ? t("Your tab {tab}", {tab}) : t("Your other tab")
    if (isOutside) return name ? t("{name} (visitor)", {name}) : t("Visitor")
    return name ? (tab ? `${name} · ${tab}` : name) : t("Someone")
}

/** What can be done with a person: of `chat` and `call` only what the server allows, which it says by their `userId`. hasChat, hasCall: the
 *  viewer's own shell has them. A person behind the glass is no person here. isVisit: the viewer is a visitor, who can say nothing to one alone;
 *  isBehind: the viewer stands behind the glass themselves, where no visitor is told of them. */
export function offersFor(
    person,
    {hasChat = false, hasCall = false, isFollowed = false, isVisit = false, isBehind = false} = {}
) {
    if (!person || isVisit) return []
    if (person.isOutside) return isBehind ? [] : [{what: "wave", title: "Wave", icon: "sym_o_waving_hand"}]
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

/** So many milliseconds later the same is told again: of what is meant for the person, and of what one does for all to see. A bell and a knock are
 *  told as often as the server lets them through, which is seldom enough: who comes to a counter waits for an answer. */
const AGAIN = {mine: 20000, all: 120000, bell: 8000, knock: 4000}
/** Of what is for all to see one is told in so many milliseconds: a wave is only a wave, and a place that is pointed at may be of use. */
const APART_BY = {point: 6000, other: 15000}
/**
 * Which of the things others do are told, and how. Whoever hears the page needs it to know where they are, so nobody can take its voice: what is
 * meant for the person goes "first", once in a while from each; what is for all to see is said "aside", where nothing else is said, and seldom.
 * The rest, "", is seen in the picture alone.
 */
export class Hearsay {
    constructor() {
        this.told = new Map()
    }
    /** A bell and a knock are for whoever is there. */
    static isMine({what, to}, me) {
        return (!!to && to === me) || what === "bell" || what === "knock"
    }
    of({from, what, to}, text, me, now) {
        const isMine = Hearsay.isMine({what, to}, me),
            isLately = (key, time) => now - (this.told.get(key) ?? -Infinity) < time,
            // one who points out a new thing to the person every second is one voice as well
            own = [from || "", what, isMine && from ? "" : text].join("|"),
            kind = what === "point" ? "point" : "other"
        if (isLately(own, AGAIN[what] || (isMine ? AGAIN.mine : AGAIN.all))) return ""
        if (!isMine && isLately(kind, APART_BY[kind])) return ""
        for (const [key, time] of this.told) if (now - time > AGAIN.all) this.told.delete(key)
        this.told.set(own, now)
        if (!isMine) this.told.set(kind, now)
        return isMine ? "first" : "aside"
    }
}

/** How many are there, as the page says it: "3 other people are here", with those who are only told to be there. The person's own other tabs are no
 *  other people; where there are some, tab is what the others see this one by. */
export function countText({count, more, behind, own = 0, tab = ""}, t) {
    const all = count - own + more,
        said = !all ? t("Nobody else is here") : all === 1 ? t("1 other person is here") : t("{count} other people are here", {count: all}) // prettier-ignore
    return [said, ownText({own, tab}, t), behindText(behind, t)].filter(Boolean).join(t(". ##Town"))
}
/** That the person is there in other tabs as well, or "". */
export const ownText = ({own = 0, tab = ""}, t) =>
    !own
        ? ""
        : own === 1
          ? t("You are here in another tab too, and this one is {tab}", {tab})
          : t("You are here in {count} other tabs too, and this one is {tab}", {count: own, tab})
/** Of how many the page knows no more than that they are there, or "" for none. */
export const behindText = (count, t) =>
    !count ? "" : count === 1 ? t("Somebody is behind the glass") : t("{count} are behind the glass", {count})

// ---- where they stand, and as what ----

/** Nobody who stands is drawn nearer to another than this, in metres. */
export const GAP = 0.6
/** The spots about one that is taken, each [how far, in metres, the angle from the way they look]: beside each other first, as at a counter. */
const ABOUT = [[0.75, 8], [1.4, 14], [2.05, 20], [2.7, 26]].flatMap(([far, many]) =>
    Array.from({length: many}, (_, at) => [far, (at * 2 * Math.PI) / many])
        .map(([far, angle]) => [far, angle, Math.abs(Math.cos(angle) + 0.1)])
        .sort((a, b) => a[2] - b[2])
        .map(([far, angle]) => [far, angle])
) // prettier-ignore

/**
 * Where those are drawn who stand in a spot that another has: {id: [x, z]}, of these alone. standing: {id, at: [x, z], heading}; person: where the
 * one who looks on stands, who is never moved. The first by their ids keeps the spot, so it is the same with each picture. isFree(spot, from):
 * whether one who is at `from` can stand there. Who finds no room stays.
 */
export function apart(standing, {person = null, isFree = () => true} = {}) {
    const isNear = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < GAP,
        all = [...standing].sort((a, b) => (a.id < b.id ? -1 : 1)),
        placed = person ? [person] : [],
        out = {}
    for (const {id, at, heading = 0} of all) {
        const isTaken = spot => placed.some(other => isNear(other, spot))
        let spot = at
        if (isTaken(at)) {
            for (const [far, angle] of ABOUT) {
                const next = [at[0] + Math.sin(heading + angle) * far, at[1] + Math.cos(heading + angle) * far]
                if (isTaken(next) || all.some(other => other.id !== id && isNear(other.at, next)) || !isFree(next, at)) continue
                spot = out[id] = next
                break
            }
        }
        placed.push(spot)
    }
    return out
}

/** What a body takes with its hat and cloak, in triangles, and its shadow as much again. */
const BODY = 1750
/** Of `most` ({bodies, shadows}) as many as there is room for, by the calls and triangles that are left of a picture. */
export function bodiesIn({calls, triangles}, most) {
    const has = {bodies: 0, shadows: 0},
        takes = () => {
            if (calls < 1 || triangles < BODY) return false
            calls--
            triangles -= BODY
            return true
        }
    while (has.bodies < most.bodies && takes()) {
        has.bodies++
        if (has.shadows < most.shadows && takes()) has.shadows++
    }
    return has
}

// ---- their names in the window ----

const APART = 4,
    EDGE = 8
const meets = (a, b) => a.x < b.x + b.width + APART && b.x < a.x + a.width + APART && a.y < b.y + b.height + APART && b.y < a.y + a.height + APART // prettier-ignore
/** The spots a name tries, in its own widths and heights from over the head, and in metres of the town besides: over the head; beside it, clear of a
 *  door they stand before; under their feet; and higher up, with a line down to them (from STEMMED on). */
const SPOTS = [[0, 0], [0, -1.25], [-0.34, 0], [0.34, 0], [-0.34, -1.25], [0.34, -1.25], [0.5, 0.6, 0.75], [-0.5, 0.6, -0.75], [0, 1, 0, 2.05], [0, -2.6], [0.3, -2.6], [-0.3, -2.6], [0, -4], [0, -5.4]], // prettier-ignore
    STEMMED = 9

/**
 * Which names of people show, and where: {id: {x, y, at, stem} or null}, the middle of the lower edge in pixels, and how long the line is from there
 * down to the head, 0 for none. items: {id, x, y (the pixel over the head), metre (pixels to one at them), width, height, far (metres), isBefore (in the
 * view and not hidden), isAsked (chosen, or under the pointer)}. taken: what they keep off: the names of the places, their doors (isDoor; not the one
 * that is asked for), the numbers of the stops and what lies over the town. heads: {id, x, y} of all who are in the picture, named or
 * not: a name is nowhere that another's head is nearer to than its own, or it would be read as theirs. The nearest come first, and what is asked for before
 * them, which shows wherever there is room for it. was: the last answer: a name that shows keeps its spot while it can.
 */
export function arrangePeople(items, size, {taken = [], heads = items, most = 8, was = {}} = {}) {
    const out = Object.fromEntries(items.map(({id}) => [id, null])),
        placed = []
    const worth = ({id, far, isAsked}) => (isAsked ? -1 : far * (was[id] ? 0.8 : 1)),
        isFree = (room, isAsked) => room.x >= EDGE && room.y >= EDGE && room.x + room.width <= size.width - EDGE && room.y + room.height <= size.height - EDGE && ![...taken, ...placed].some(one => !(one.isDoor && isAsked) && meets(room, one)) // prettier-ignore
    for (const {id, x, y, metre = 0, width, height, isBefore, isAsked} of [...items].sort((a, b) => worth(a) - worth(b))) {
        if (!isBefore || (placed.length >= most && !isAsked)) continue
        const middleOf = ([aside, up, right = 0, down = 0]) => [aside * width + right * metre, up * height + down * metre],
            roomAt = spot => {
                const [dx, dy] = middleOf(spot)
                return {x: x + dx - width / 2, y: y + dy - height, width, height}
            },
            isOwn = spot => {
                const [dx, dy] = middleOf(spot),
                    [mx, my] = [x + dx, y + dy],
                    own = Math.hypot(dx, dy)
                return heads.every(head => head.id === id || Math.hypot(head.x - mx, head.y - my) >= own)
            },
            at = [(was[id] || {}).at, ...SPOTS.keys()].find(
                spot => spot !== undefined && isOwn(SPOTS[spot]) && isFree(roomAt(SPOTS[spot]), isAsked)
            )
        if (at === undefined) continue
        const room = roomAt(SPOTS[at])
        placed.push(room)
        const lower = room.y + height
        out[id] = {x: room.x + width / 2, y: lower, at, stem: at < STEMMED ? 0 : y - lower}
    }
    return out
}

/** So wide at the least a name on a plaque is, and so much of it is on that plaque and not beside it, in pixels. */
const CUT = 52,
    HOLD = 20
/** The room for a name on the upper edge of its own plaque: as wide as there is room at that height, as near to the middle as it can be; or null. */
function onEdge({x, y, height, width, over: [from, to]}, size, blocks, spare) {
    const taken = blocks.filter(one => y - height - spare < one.y + one.height + APART && one.y < y + APART).map(one => [one.x - APART - spare, one.x + one.width + APART + spare]), // prettier-ignore
        least = Math.min(width, CUT)
    let [left, best] = [EDGE, null]
    if (y - height < EDGE || y > size.height - EDGE) return null
    for (const [start, end] of [...taken.sort((a, b) => a[0] - b[0]), [size.width - EDGE, Infinity]]) {
        const wide = Math.min(width, start - left),
            at = Math.min(Math.max(x - wide / 2, left), start - wide),
            held = Math.min(at + wide, to) - Math.max(at, from)
        if (wide >= least && held >= Math.min(HOLD, (to - from) / 2) && (!best || wide > best.width)) best = {x: at, y: y - height, width: wide, height} // prettier-ignore
        left = Math.max(left, end)
    }
    return best
}

/**
 * The same for people with a plaque of their own in the picture, a camera or their letters, which lies under their name: {id: {x, y, stem, width, at} or null}.
 * Each name that can stands on its own plaque, aside of its middle or cut where another's is in the way, before any of them goes to another spot; one that went
 * is back as soon as there is a little more than room. items: as of arrangePeople, those with a plaque with `over`: from where to where it goes, at the foot
 * of the name.
 */
export function arrangeOver(items, size, {taken = [], most = 8, was = {}} = {}) {
    const home = new Map(),
        others = id => [...taken, ...[...home].filter(([other]) => other !== id).map(([, room]) => room)],
        own = items.filter(({isBefore, over}) => isBefore && over).sort((a, b) => a.far - b.far)
    // each has some of its edge first, and then what the others leave of it
    for (const item of own) {
        const room = home.size < most && onEdge({...item, width: Math.min(item.width, CUT)}, size, others(), (was[item.id] || {}).at ? APART : 0) // prettier-ignore
        if (room) home.set(item.id, room)
    }
    for (const item of own) if (home.has(item.id)) home.set(item.id, onEdge(item, size, others(item.id), 0) || home.get(item.id))
    const rest = items.filter(({id}) => !home.has(id)),
        out = arrangePeople(rest, size, {taken: others(), heads: [], most: most - home.size, was})
    for (const {id, width} of rest) if (out[id]) out[id].width = width
    for (const [id, {x, y, width, height}] of home) out[id] = {x: x + width / 2, y: y + height, at: 0, stem: 0, width}
    return out
}
