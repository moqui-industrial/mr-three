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
// Boxes to scale beside a person: where each stands, how the picture is framed, and what is written over it. Pure numbers, in
// metres on the floor (y = 0, fronts toward +z) and in pixels in the picture, so it is checked without drawing.
import {axesOf, fit, pixelOf, projector} from "./orbit.mjs"

/** More rows than this hide each other. */
const MOST_ROWS = 7
/** The view of one row, and how much steeper each row more is looked at. */
const YAW = [0.36, 0.1],
    PITCH = 0.2,
    STEEPER = [0, 0.16, 0.28, 0.36, 0.42, 0.46, 0.5]
/** The view of one box: turned enough to see its three sides. */
const NEAR_VIEW = {yaw: 0.62, pitch: 0.4}
/** A row more must make the boxes this much larger. */
const WORTH = 1.12

const most = (list, valueOf) => list.reduce((high, one) => Math.max(high, valueOf(one)), 0)
const sum = list => list.reduce((total, value) => total + value, 0)

/** The eight corners of a block {min, max}. */
export const cornersOf = ({min, max}) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map(corner => [0, 1, 2].map(axis => (corner & (1 << axis) ? max : min)[axis]))

const blockAt = (x, front, [length, width, height]) => ({min: [x, 0, front - width], max: [x + length, height, front]})

// The items cut into rows of about the same length, the front row first. The tall ones stand behind, and in a row the order
// is the list's.
function rowsOf(items, count) {
    if (count === 1) return [items]
    const order = items.map((item, at) => ({item, at})).sort((a, b) => b.item.size[2] - a.item.size[2] || a.at - b.at)
    const share = sum(items.map(({size}) => size[0])) / count
    const rows = []
    let filled = 0
    for (const one of order) {
        const row = Math.min(count - 1, Math.floor((filled + one.item.size[0] / 2) / share))
        ;(rows[row] = rows[row] || []).push(one)
        filled += one.item.size[0]
    }
    return rows
        .filter(Boolean)
        .map(row => row.sort((a, b) => a.at - b.at).map(({item}) => item))
        .reverse()
}

function standInRows(items, reference, count) {
    const pitch = PITCH + STEEPER[count - 1]
    const rows = rowsOf(items, count)
    const least = 0.03 * most(items, ({size}) => size[0])
    const gapOf = (a, b) => Math.max(0.4 * Math.min(a.size[0], b.size[0]), least)
    const lengthOf = row => sum(row.map(({size}) => size[0])) + sum(row.slice(1).map((item, at) => gapOf(row[at], item)))
    const longest = most(rows, lengthOf)
    const blocks = []
    let front = 0
    rows.forEach((row, at) => {
        if (at) {
            // far enough behind the row before it that its boxes show over that row's tops
            const before = rows[at - 1]
            front -=
                most(before, ({size}) => size[1]) + Math.max(least, (0.5 * most(before, ({size}) => size[2])) / Math.tan(pitch))
        }
        let x = (longest - lengthOf(row)) / 2
        row.forEach((item, place) => {
            if (place) x += gapOf(row[place - 1], item)
            blocks.push({id: item.id, item, ...blockAt(x, front, item.size)})
            x += item.size[0]
        })
    })
    let person = null
    if (reference) {
        // room for the body of js/views/person.mjs as it stands, and for the words under it
        const {height} = reference
        const size = [height * 0.58, height * 0.42, height]
        person = {height, ...blockAt(-size[0] - Math.max(height * 0.16, least), 0, size)}
    }
    // a long row is looked at from nearer its middle, or its far end would be small and high
    const long =
        longest /
        Math.max(
            most(items, ({size}) => size[2]),
            person ? person.height : 0
        )
    const part = Math.min(1, Math.max(0, (long - 3) / 10))
    return {blocks, person, look: {yaw: YAW[0] + (YAW[1] - YAW[0]) * part, pitch}, rows: rows.length}
}

/**
 * Where everything stands: {blocks: [{id, item, min, max}], person: {height, min, max} or null, look: {yaw, pitch}}. The boxes
 * stand in as many rows as make them largest in the frame, with the person at their left.
 */
export function place(items, reference, frame, insets) {
    let best = null
    // never deeper than it is long
    const deepest = Math.min(MOST_ROWS, Math.max(1, Math.round(Math.sqrt(items.length))))
    for (let count = 1; count <= deepest; count++) {
        const stood = standInRows(items, reference, count)
        const {distance} = fit(pointsOf(stood), stood.look, frame, insets)
        if (!best || distance * WORTH < best.distance) best = {...stood, distance}
    }
    return best
}

export const pointsOf = ({blocks, person}) => [...blocks, ...(person ? [person] : [])].flatMap(cornersOf)

/** What the camera frames for one box, or for all: {points, look: {yaw, pitch}, insets}. */
export function subjectOf(stood, id, frame) {
    const block = stood.blocks.find(one => one.id === id)
    if (!block) return {points: pointsOf(stood), look: stood.look, insets: insetsOf(frame, stood)}
    const across = Math.min(84, frame.width * 0.24)
    return {points: cornersOf(block), look: NEAR_VIEW, insets: {left: across, right: across, top: 46, bottom: 46}}
}

/** Room for what is written: the names under the boxes and over them, and the mark of the person's height. */
export function insetsOf(frame, {person} = {}) {
    return {left: person ? 26 : 14, right: 14, top: 22, bottom: 44}
}

/** The three sizes of a box as they were recorded, each with its unit, or in metric where the text does not hold three; those are
 *  written by `write`, as the person's language has numbers. */
export function sideTexts({size, sizeText}, write = String) {
    const parts = String(sizeText || "")
        .split("×")
        .map(part => part.trim())
    if (parts.length === 3 && parts.every(Boolean)) {
        const space = parts[2].indexOf(" ")
        const unit = space > 0 ? parts[2].slice(space) : ""
        return parts.map((part, at) => (at < 2 && !part.includes(" ") ? part + unit : part))
    }
    const [times, unit] = Math.max(...size) >= 2 ? [1, " m"] : Math.max(...size) < 0.02 ? [1000, " mm"] : [100, " cm"]
    return size.map(side => write(+(side * times).toPrecision(3)) + unit)
}

// Where a block is measured: each line's two ends, and the way it is moved from them, off the block.
function boxEdges({min, max}, camera, right) {
    // the sides of the box that are turned to the camera
    const [x, z] = [Math.sin(camera.yaw) >= 0 ? 1 : 0, Math.cos(camera.yaw) >= 0 ? 1 : 0]
    const at = (atX, atY, atZ) => [atX ? max[0] : min[0], atY ? max[1] : min[1], atZ ? max[2] : min[2]]
    // the upright edge at the left of what is seen
    const upright = x === z ? [1 - x, z] : [x, 1 - z]
    return [
        {side: "length", ends: [at(0, 0, z), at(1, 0, z)], way: [0, 0, z ? 1 : -1]},
        {side: "width", ends: [at(x, 0, 0), at(x, 0, 1)], way: [x ? 1 : -1, 0, 0]},
        {side: "height", ends: [at(upright[0], 0, upright[1]), at(upright[0], 1, upright[1])], way: right.map(part => -part)}
    ]
}
// a round thing is measured across its foot and at its left, wherever it is looked at from
function roundEdges({min, max}, camera, right) {
    const middle = [(min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2],
        half = (max[0] - min[0]) / 2
    const at = (side, y) => [middle[0] + right[0] * half * side, y, middle[2] + right[2] * half * side]
    return [
        {side: "length", ends: [at(-1, 0), at(1, 0)], way: [Math.sin(camera.yaw), 0, Math.cos(camera.yaw)], past: half},
        {side: "height", ends: [at(-1, 0), at(-1, max[1])], way: right.map(part => -part)}
    ]
}

/**
 * The dimension lines of a block in the picture, each along an edge that is seen against the floor or the background: three of a
 * box, and of one that is `round` its diameter and its height. [{side, text, from, to, starts, out}], from and to the line's
 * ends, starts the two corners it measures between, and out the direction from the box, all in pixels.
 */
export function dimensionLines(block, texts, camera, frame, away = 14) {
    const {right} = axesOf(camera)
    const edges = (block.round ? roundEdges : boxEdges)(block, camera, right)
    const to = projector(camera, frame)
    return edges.map(({side, ends, way, past = 0}, index) => {
        const starts = ends.map(to)
        const off = away * pixelOf(frame, camera.zoom) * Math.max(...starts.map(({depth}) => depth))
        // a line that is moved toward the camera moves little in the picture: it is moved until it is clear of the box
        const moved = times => ends.map(end => to(end.map((value, axis) => value + way[axis] * (past + off * times))))
        const gapOf = line => Math.hypot(line[0].x - starts[0].x, line[0].y - starts[0].y)
        let times = 1
        while (times < 4 && gapOf(moved(times)) < away) times += 0.25
        const [from, till] = moved(times)
        const mid = [(from.x + till.x) / 2, (from.y + till.y) / 2]
        const back = [(starts[0].x + starts[1].x) / 2, (starts[0].y + starts[1].y) / 2]
        const long = Math.hypot(mid[0] - back[0], mid[1] - back[1]) || 1
        return {side, text: texts[index], from, to: till, starts, out: [(mid[0] - back[0]) / long, (mid[1] - back[1]) / long]}
    })
}

/**
 * The line of a height in the picture, at the left of what is so tall however it is turned: {x, foot, head} in pixels. reach is how
 * far it goes to its side, a person's arm where it is not given.
 */
export function heightMark({min, max, height, reach = height * 0.29}, camera, frame) {
    const {right} = axesOf(camera)
    const toward = [Math.sin(camera.yaw), 0, Math.cos(camera.yaw)]
    // beside the arm, and between the middle of the body and the toes
    const away = reach + height * 0.04
    const foot = [0, 1, 2].map(
        axis => (axis === 1 ? 0 : (min[axis] + max[axis]) / 2) - right[axis] * away + toward[axis] * height * 0.06
    )
    const [low, high] = [foot, [foot[0], height, foot[2]]].map(projector(camera, frame))
    return {x: Math.max(6, (low.x + high.x) / 2), foot: low.y, head: high.y}
}

/** A name in lines no wider than `widest`, cut where they come out most alike; one still too long ends in "…". */
export function linesOf(name, measure, widest, most = 2) {
    const text = String(name).trim().replace(/\s+/g, " ")
    let lines = [text]
    if (most > 1 && measure(text) > widest) {
        const cuts = [...text.matchAll(/ /g)].map(({index}) => [text.slice(0, index), text.slice(index + 1)])
        // after a comma reads best, unless that leaves a line too long
        const costOf = cut => {
            const width = Math.max(...cut.map(measure))
            return width <= widest && cut[0].endsWith(",") ? width / 2 : width
        }
        if (cuts.length) lines = cuts.reduce((best, cut) => (costOf(cut) < costOf(best) ? cut : best))
    }
    return lines.map(line => {
        if (measure(line) <= widest) return line
        let kept = line.length
        while (kept > 1 && measure(line.slice(0, kept) + "…") > widest) kept--
        return line.slice(0, kept).trimEnd() + "…"
    })
}

const apart = (a, b, gap = 3) =>
    a.x + a.width + gap <= b.x || b.x + b.width + gap <= a.x || a.y + a.height <= b.y + 2 || b.y + b.height <= a.y + 2

/**
 * Where names go without covering each other or a box: under the box, over it, or higher over it with a line down to it. One with
 * no room is left out. names are [{id, width, height, box: {x, y, width, height}}] in pixels, the most wanted first; answers
 * [{id, x, y, line}] with line [x, from y, to y] or null.
 */
export function setNames(names, taken, frame) {
    const used = taken.slice()
    const set = []
    for (const {id, width, height, box, only} of names) {
        const middle = box.x + box.width / 2
        const x = Math.min(frame.width - width - 2, Math.max(2, middle - width / 2))
        const under = box.y + box.height + 3,
            over = box.y - height - 3
        const spots = [{y: under}]
        if (!only)
            for (let step = 0; step < 6; step++) {
                if (step < 4) spots.push({y: over - step * (height + 6), step})
                if (step) spots.push({y: under + step * (height / 2 + 4), step, below: true})
            }
        const free = rect => used.every(other => apart(rect, other))
        // a name away from its box has a line to it, which covers nothing either
        const lineOf = ({y, step, below}) =>
            !step ? null : below ? [middle, box.y + box.height + 2, y - 1] : [middle, y + height + 1, box.y - 2]
        const rectOf = ([at, from, till]) => ({x: at - 1, y: from, width: 2, height: till - from})
        const found = spots.find(spot => {
            if (spot.y < 2 || spot.y + height > frame.height - 1 || !free({x, y: spot.y, width, height})) return false
            const line = lineOf(spot)
            return !line || free(rectOf(line))
        })
        if (!found) continue
        used.push({x, y: found.y, width, height})
        const line = lineOf(found)
        if (line) used.push(rectOf(line))
        set.push({id, x, y: found.y, line})
    }
    return set
}
