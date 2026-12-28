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

// ---- who sits where ----

/** Whoever has no figure in the room has a plaque, and with too few seats for them the last one says how many more there are. Nobody changes their
 *  seat while they are there, but that somebody who speaks is seen: they take the seat of who has been silent the longest.
 *  Answers one entry a seat, {legId}, {more} or null. was: the answer before; spoke: by legId, when each was heard last. */
export function seatsOf(people, count, {was = [], spoke = new Map(), hasFigure = person => !!person.figure} = {}) {
    const present = new Map(people.filter(person => !hasFigure(person)).map(person => [person.legId, person])),
        room = present.size > count ? count - 1 : count,
        seats = Array.from({length: count}, (_, at) => (at < room && was[at]?.legId && present.has(was[at].legId) ? {legId: was[at].legId} : null)), // prettier-ignore
        seated = () => new Set(seats.flatMap(seat => (seat?.legId ? [seat.legId] : [])))
    let taken = seated()
    // those who are heard or seen come first where not all have a seat
    const waiting = [...present.values()].filter(({legId}) => !taken.has(legId)).sort((a, b) => weightOf(b) - weightOf(a))
    for (let at = 0; at < room && waiting.length; at++) if (!seats[at]) seats[at] = {legId: waiting.shift().legId}
    taken = seated()
    for (const {legId} of waiting.filter(({isSpeaking}) => isSpeaking)) {
        const at = seats
            .map((seat, index) => ({index, person: seat?.legId && present.get(seat.legId)}))
            .filter(({person}) => person && !person.isSpeaking)
            .sort((a, b) => (spoke.get(a.person.legId) || 0) - (spoke.get(b.person.legId) || 0))[0]
        if (at) seats[at.index] = {legId}
    }
    if (room < count) seats[count - 1] = {more: present.size - room}
    return seats
}
const weightOf = ({isSpeaking, hand, camera}) => (isSpeaking ? 4 : 0) + (hand ? 2 : 0) + (camera ? 1 : 0)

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
/** The number of a hand, the lowest first; one that has none yet comes last. */
const orderOf = ({hand}) => (typeof hand === "number" && hand > 0 ? hand : Infinity)

// ---- what the big screen has ----

/** What stands on the screens of the room, all of them the same: {what: "picture", stream, isWhole}, isWhole where nothing of it may be cut off;
 *  {what: "board", address, title}; {what: "follow", title}; {what: "wait"}, something is shown whose picture is not there yet; or {what: "title",
 *  title, line}, nothing is. */
export function shownOn({title = "", stage, event}) {
    const {kind = "none", stream, address, title: name = ""} = stage || {}
    if (kind === "video") return stream ? {what: "picture", stream, isWhole: true} : {what: "wait"}
    if (kind === "board") return address ? {what: "board", address, title: name} : {what: "wait"}
    if (kind === "follow") return {what: "follow", title: name}
    if (kind === "speaker" && stream) return {what: "picture", stream, isWhole: false}
    return {what: "title", title, line: event?.title || ""}
}

/** What is opened as something of the room is chosen: {flat: "video" | "speaker" | "board"}, the same large and flat in the page (flat.mjs); {path} of an
 *  app or {url}; {legId}, somebody's card; or null, where a card says all there is. */
export function opensOf({stage, event, notes, board}, kind, legId = "") {
    const {kind: shown = "none", path} = stage || {}
    if (kind === "plaque") return legId ? {legId} : null
    if (kind === "screen") {
        if (shown === "follow") return path ? {path} : null
        if (shown === "none") return event?.url ? {url: event.url} : null
        return {flat: shown}
    }
    const url = {board: board?.url, agenda: event?.url, notes: notes?.url}[kind]
    return url ? {url} : null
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
export const LAYERS = ["none", "low", "medium", "high"]
export const greater = (a, b) => (LAYERS.indexOf(a) > LAYERS.indexOf(b) ? a : b)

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
