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
// The rules of what a meeting shows in its room (meeting-stage.mjs), without a picture and without a page: who has a plaque and at which seat, what the
// big screen has, what of it is in view and how large, which layer of a camera is worth receiving for that, how large the letters on a wall
// are, and what opens as something is chosen. A meeting is js/meeting.mjs'.
import {countOf} from "./meeting-roster.mjs"

// ---- who sits where ----

/** Whoever has no figure in the room has a plaque, and with too few seats for them the last one says how many people more there are: a plaque is a leg's, and
 *  who is there by two is still one of them. Nobody changes their seat while they are there, but that somebody who speaks or has a hand up is seen:
 *  they take the seat of who has been silent the longest, and whoever speaks that of the last hand, where all the others have one up.
 *  Answers one entry a seat, {legId}, {more} or null. was: the answer before; spoke: by legId, when each was heard last. */
export function seatsOf(people, count, {was = [], spoke = new Map(), hasFigure = person => !!person.figure} = {}) {
    const present = new Map(people.filter(person => !hasFigure(person)).map(person => [person.legId, person])),
        room = present.size > count ? count - 1 : count,
        seats = Array.from({length: count}, (_, at) => (at < room && was[at]?.legId && present.has(was[at].legId) ? {legId: was[at].legId} : null)), // prettier-ignore
        seated = () => new Set(seats.flatMap(seat => (seat?.legId ? [seat.legId] : [])))
    let taken = seated()
    // those who are heard or seen come first where not all have a seat
    const waiting = [...present.values()].filter(({legId}) => !taken.has(legId)).sort((a, b) => weightOf(b) - weightOf(a) || orderOf(a) - orderOf(b)) // prettier-ignore
    for (let at = 0; at < room && waiting.length; at++) if (!seats[at]) seats[at] = {legId: waiting.shift().legId}
    taken = seated()
    for (const {legId, isSpeaking} of waiting.filter(({isSpeaking, hand}) => isSpeaking || hand)) {
        const at = seats
            .map((seat, index) => ({index, person: seat?.legId && present.get(seat.legId)}))
            .filter(({person}) => person && !person.isSpeaking && (isSpeaking || !person.hand))
            .sort(({person: a}, {person: b}) => orderOf(b) - orderOf(a) || (spoke.get(a.legId) || 0) - (spoke.get(b.legId) || 0))[0] // prettier-ignore
        if (at) seats[at.index] = {legId}
    }
    if (room < count) {
        taken = seated()
        seats[count - 1] = {more: countOf([...present.values()].filter(({legId}) => !taken.has(legId)))}
    }
    return seats
}
const weightOf = ({isSpeaking, hand, camera}) => (isSpeaking ? 3 : hand ? 2 : camera ? 1 : 0)

/** The first letters of a name, two at most: "Ann Lee" has AL, "John" J. */
export function initialsOf(name) {
    const words = String(name || "")
        .replace(/\(.*?\)/g, " ")
        .split(/[\s·,]+/)
        .filter(word => /[\p{L}\p{N}]/u.test(word))
    const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words
    return letters.map(word => [...word].find(letter => /[\p{L}\p{N}]/u.test(letter)).toLocaleUpperCase()).join("") || "?"
}

/** The hands that are up, in the order in which they went up. */
export const handsOf = people => people.filter(({hand}) => hand).sort((a, b) => orderOf(a) - orderOf(b))
/** The number of a hand, the lowest first; one that has none yet comes after those, and who has none up last. */
const orderOf = ({hand}) => (typeof hand === "number" && hand > 0 ? hand : hand ? 1e6 : 1e7)

/** Who has a card over their figure, of all that are in view, {person, away} each: whoever speaks and whoever has a hand up first, also without a camera,
 *  and then the nearest whose camera is on; `most` at most. Answers {cards, awaited}, awaited those before the last of them who have no picture: it
 *  may be on its way. */
export function cardsOf(all, most) {
    const ranked = [...all].sort((a, b) => rankOf(b.person) - rankOf(a.person) || orderOf(a.person) - orderOf(b.person) || a.away - b.away), // prettier-ignore
        cards = [],
        awaited = []
    for (const one of ranked) {
        if (cards.length === most) break
        const {camera} = one.person
        if (camera || rankOf(one.person)) cards.push(one)
        if (!camera) awaited.push(one)
    }
    return {cards, awaited}
}
const rankOf = ({isSpeaking, hand}) => (isSpeaking ? 2 : hand ? 1 : 0)

// ---- whose camera is received ----

/** So many cameras are received at once at most, by the level of detail: each of them is a video to decode. */
export const RECEIVED = {high: 16, medium: 9, low: 4}
/** Who is received stays before another who is so little larger, so that nobody comes and goes with each step of the one who looks: in a hall all are nearly of
 *  one size, and with more than this whoever came first would stay. And who spoke stays so many milliseconds, or they went with each breath. */
const HELD = 1.04,
    HEARD = 20000
/** Whose cameras are received, a Set of legIds, of all that are in view, {person, high} each, `high` in pixels: whoever fills the big screen (`by`) and whoever
 *  speaks, then who has a hand up, then who spoke just now, then the largest; and where not all can be, nobody whose camera is not on. One's own is received from
 *  nobody and is not among them. had: the answer before; spoke: by legId, when each was heard last, as `now` counts. */
export function receivedOf(everybody, most, {had = new Set(), by = null, spoke = new Map(), now = 0} = {}) {
    const all = everybody.filter(({person}) => !person.isMe)
    if (all.length <= most) return new Set(all.map(({person}) => person.legId))
    const isHeard = ({legId}) => had.has(legId) && now - (spoke.get(legId) ?? -Infinity) < HEARD,
        rank = ({person}) => (person.legId === by ? 3 : rankOf(person) || (isHeard(person) ? 0.5 : 0)),
        size = ({person, high}) => high * (had.has(person.legId) ? HELD : 1)
    return new Set(
        all
            .filter(({person}) => person.camera || person.legId === by)
            .sort((a, b) => rank(b) - rank(a) || orderOf(a.person) - orderOf(b.person) || size(b) - size(a))
            .slice(0, most)
            .map(({person}) => person.legId)
    )
}

// ---- what the big screen has ----

/** What stands on the screens of the room, all of them the same: {what: "picture", stream, isWhole}, isWhole where nothing of it may be cut off;
 *  {what: "board", address, title}; {what: "follow", title}; {what: "wait"}, something is shown whose picture is not there yet; or {what: "title",
 *  title, line}, nothing is. */
export function shownOn({title = "", stage, event}) {
    const {kind = "none", stream, address, title: name = ""} = stage || {}
    if (kind === "video") return stream ? {what: "picture", stream, isWhole: true} : {what: "wait"}
    // who has not the app of the boards reads what it is called
    if (kind === "board") return address ? {what: "board", address, title: name} : {what: "title", title: name, line: ""}
    if (kind === "follow") return {what: "follow", title: name}
    if (kind === "speaker" && stream) return {what: "picture", stream, isWhole: false}
    return {what: "title", title, line: event?.title || ""}
}

/** What is opened as something of the room is chosen: {flat: "video" | "speaker" | "board"}, the same large and flat in the page (flat.mjs); {path} of an
 *  app or {url}; {legId}, somebody's card; {list: "people" | "order"}, everybody there or those with a hand up, as the page has them; or null, where a
 *  card says all there is. */
export function opensOf({people = [], stage, event, notes, board}, place, legId = "") {
    const kind = kindOf(place),
        {kind: shown = "none", path} = stage || {}
    if (kind === "plaque") return legId ? {legId} : {list: "people"}
    if (kind === "order") return handsOf(people).length ? {list: "order"} : null
    if (kind === "screen") {
        if (shown === "follow") return path ? {path} : null
        if (shown === "none") return event?.url ? {url: event.url} : null
        return {flat: shown}
    }
    const url = {board: board?.url, agenda: event?.url, notes: notes?.url}[kind]
    return url ? {url} : null
}

/** What a place of the room is, by its id: a second one of a kind has a number after it ("screen2"), and shows and offers what the first does. */
export const kindOf = station => String(station || "").replace(/\d+$/, "")
/** What is offered to who stands at a place of the room, in words, or "" where the meeting has nothing there: a place that is empty promises nothing. */
export function offeredAt({people = [], stage, event, notes, board, isRecorded, isKept}, place, t) {
    const station = kindOf(place)
    const isShown = !!stage && !["none", "speaker"].includes(stage.kind)
    if (station === "screen") return isShown ? t("Look at what is shown") : stage?.kind === "speaker" ? t("Look at who speaks") : event ? t("Open the agenda") : "" // prettier-ignore
    if (station === "board") return board ? t("Open the board##Town") : ""
    if (station === "order") return handsOf(people).length ? t("See who speaks next") : ""
    if (station === "agenda") return event ? t("Open the agenda") : ""
    if (station === "notes") return notes ? t("Open the notes") : ""
    if (station === "scribe") return isRecorded || isKept ? t("See what is kept of the meeting") : ""
    return ""
}

/** What the page wishes to receive while the stage lies flat over the room: what is flat, as large as it comes, and nothing of what it covers. */
export const wishOfFlat = ({people, stage}) => {
    const {kind, by} = stage || {}
    return {
        cameras: Object.fromEntries(people.map(({legId}) => [legId, kind === "speaker" && legId === by ? "high" : "none"])),
        screen: kind === "video"
    }
}

// ---- what is in view ----

/** A flat piece in the window: {isSeen, wide, high}, its size in pixels, from its four corners in the room and the camera's matrix (projection
 *  times view, by columns). */
export function seenAs(corners, m, width, height) {
    let isBefore = false
    const spots = corners.map(([x, y, z]) => {
        const [cx, cy, , cw] = [0, 1, 2, 3].map(row => m[row] * x + m[4 + row] * y + m[8 + row] * z + m[12 + row])
        if (cw > 0) isBefore = true
        return [cx, cy].map(value => value / Math.max(cw, 0.05))
    })
    const [across, up] = [0, 1].map(axis => {
        const all = spots.map(spot => spot[axis])
        return [Math.min(...all), Math.max(...all)]
    })
    const isIn = [across, up].every(([low, high]) => low < 1 && high > -1)
    return {isSeen: isBefore && isIn, wide: ((across[1] - across[0]) * width) / 2, high: ((up[1] - up[0]) * height) / 2}
}
/** Whether a flat piece shows its face to the camera: corners from the lower left, counter-clockwise as one looks at it. */
export function isFacing([a, b, , d], eye) {
    const [u, v, w] = [b, d, eye].map(point => point.map((value, axis) => value - a[axis])),
        normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    return normal.reduce((sum, value, axis) => sum + value * w[axis], 0) > 0
}
/** The least layer of a camera that is as sharp as a picture so many pixels high can show: they have 180, 360 and 720 lines. */
export const layerFor = high => (high <= 190 ? "low" : high <= 420 ? "medium" : "high")

/** How a picture [wide, high] is laid in a box [wide, high]: {from: [x, y, wide, high] of the picture, to: the same of the box}. It fills the box and is cut
 *  about its middle; but `isWhole` nothing of it is cut off, and of a camera that is held upright so much of the height is there as `least` says (1: all),
 *  beginning near its top, since a face is above the middle of it. */
export function laidIn([sw, sh], [w, h], {isWhole = false, least = 1} = {}) {
    const isUpright = sh > sw,
        // the part of its height that is seen
        part = isWhole ? 1 : Math.max(isUpright ? least : 0, Math.min(1, (h / w) * (sw / sh))),
        high = sh * part,
        scale = Math.min(h / high, isWhole || isUpright ? w / sw : Infinity),
        wide = Math.min(sw, w / scale),
        [dw, dh] = [wide * scale, high * scale]
    return {
        from: [(sw - wide) / 2, (sh - high) * (isUpright ? 0.2 : 0.5), wide, high],
        to: [(w - dw) / 2, (h - dh) / 2, dw, dh]
    }
}
/** How broad the frame of a plaque is and the radius of its signs, in parts of its width, for one so many pixels wide in the window: as they were drawn, and
 *  on a small one so much more that they are still seen. hasNumber: whether the number of a hand can be read on it. */
export function marksOf(wide, isSpeaking = false) {
    const of = (usual, least, most) => Math.round(Math.min(most, Math.max(usual, least / Math.max(1, wide))) * 128) / 128,
        sign = of(0.13, 5, 0.2)
    return {rim: isSpeaking ? of(0.06, 3, 0.14) : of(0.028, 1, 0.05), sign, hasNumber: sign * wide * NUMBER >= READABLE}
}
/** How high the number beside a hand is, in parts of the sign's radius. */
export const NUMBER = 1.5

// ---- letters on a wall ----

/** No letters are on a wall that are lower than this in the window, in pixels. */
export const READABLE = 10
/** A text as lines on a surface, or null where it could not be read: {lines, size}, the size of the letters in the surface's own units, as large as fits.
 *  measure(text, size) → its width; wide: how much there is; sizes: the largest and the least; most: lines at most; scale: how many pixels of the
 *  window one unit is. */
export function lettersOf(text, {measure, wide, sizes: [largest, least], most = 2, scale}) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean) // prettier-ignore
    if (!words.length || largest * scale < READABLE) return null
    const smallest = Math.max(least, READABLE / scale)
    const linesAt = size => {
        const lines = [""]
        for (const word of words) {
            const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
            if (measure(longer, size) <= wide || !lines.at(-1)) lines[lines.length - 1] = longer
            else lines.push(word)
        }
        return lines
    }
    for (let size = largest; size > smallest; size *= 0.88) {
        const lines = linesAt(size)
        if (lines.length <= most && lines.every(line => measure(line, size) <= wide)) return {lines, size}
    }
    // as much of it as there is room for
    const lines = linesAt(smallest),
        shown = lines.slice(0, most),
        cut = (line, isMore) => {
            let part = line
            while (part && measure(isMore || part !== line ? part + "…" : part, smallest) > wide) part = part.slice(0, -1).trimEnd() // prettier-ignore
            return isMore || part !== line ? part + "…" : part
        }
    return {lines: shown.map((line, at) => cut(line, at === shown.length - 1 && lines.length > most)), size: smallest}
}

// ---- where a flat piece is ----

/** The corners of a flat piece from the lower left, counter-clockwise: `at` the middle of its lower edge, turned about y and leaning back. */
export function cornersOf({at: [x, y, z], turn = 0, lean = 0, size: [wide, high]}) {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)],
        [back, up] = [Math.sin(lean) * high, Math.cos(lean) * high]
    return [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1]
    ].map(([side, top]) => [
        x + (side * wide * cos) / 2 - top * back * sin,
        y + top * up,
        z - (side * wide * sin) / 2 - top * back * cos
    ])
}
/** How far along a ray, {origin, direction}, it meets a flat piece of four corners; null where it does not. */
export function meets([a, b, , d], {origin, direction}) {
    const less = (p, q) => p.map((value, axis) => value - q[axis]),
        dot = (p, q) => p.reduce((sum, value, axis) => sum + value * q[axis], 0),
        [u, v] = [less(b, a), less(d, a)],
        normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        toward = dot(normal, direction)
    if (toward > -1e-9) return null
    const far = dot(normal, less(a, origin)) / toward,
        on = less(origin.map((value, axis) => value + direction[axis] * far), a) // prettier-ignore
    const [across, up] = [u, v].map(side => dot(on, side) / dot(side, side))
    return far > 0 && across >= 0 && across <= 1 && up >= 0 && up <= 1 ? far : null
}
