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
// Racks from the addresses of a facility's locations: which bin stands where, what a color says of it, how an aisle looks from
// the front and all of them from above, where they stand in metres, and which location a search means. A facility records no
// sizes, so every rack is the same standard one. Pure numbers and no text of its own, so it is checked without drawing.

/** What a color can show, in the order it is offered. */
export const SHOWS = ["stock", "holds", "work"]
/** The states of each, the emptiest first. */
export const STATES = {
    stock: ["closed", "none", "some", "low", "mid", "full"],
    holds: ["closed", "none", "stock", "held"],
    work: ["closed", "none", "picks", "counts", "both"]
}
/** The colors, the same in light and dark and in the 2D and the 3D picture. Each state has a shape of its own as well (markOf). */
export const PAINTS = {
    low: "#84b9f3",
    mid: "#338ced",
    full: "#1757ac",
    some: "#8496a9",
    stock: "#8496a9",
    held: "#e0601c",
    picks: "#e0601c",
    counts: "#0a9c8a"
}
const HALF = 0.5

// 2 before 10, and numbers before names
const inOrder = new Intl.Collator("en", {numeric: true, sensitivity: "base"}).compare
const sorted = values => [...new Set(values)].sort(inOrder)

/**
 * The racks of a view as js/panels/racks.mjs has checked it: {aisles, floor, places}. An aisle has its bins, its sections from left
 * to right and its levels from the floor up, by name, and `wide`, the most positions side by side on one level of a section.
 * places gives for a location's id {bin, aisle, section, level, place, of}: indexes in those lists, and its place among the `of`
 * bins that share the level. A location on the floor has no aisle (-1).
 */
export function racksOf(view) {
    const places = new Map()
    const aisles = view.aisles.map((aisle, at) => ({...aisle, at, bins: [], sections: [], levels: [], wide: 1}))
    const floor = []
    for (const bin of view.bins) {
        const aisle = aisles[bin.aisle]
        if (aisle) aisle.bins.push(bin)
        else {
            floor.push(bin)
            places.set(bin.id, {bin, aisle: -1})
        }
    }
    for (const aisle of aisles) {
        aisle.sections = sorted(aisle.bins.map(({section}) => section))
        aisle.levels = sorted(aisle.bins.map(({level}) => level))
        const [sections, levels] = [aisle.sections, aisle.levels].map(names => new Map(names.map((name, at) => [name, at])))
        const shelves = new Map()
        for (const bin of aisle.bins) {
            const key = sections.get(bin.section) * levels.size + levels.get(bin.level)
            if (!shelves.has(key)) shelves.set(key, [])
            shelves.get(key).push(bin)
        }
        for (const [key, bins] of shelves) {
            bins.sort((a, b) => inOrder(a.position, b.position) || inOrder(a.id, b.id))
            aisle.wide = Math.max(aisle.wide, bins.length)
            const [section, level] = [Math.floor(key / levels.size), key % levels.size]
            bins.forEach((bin, place) => places.set(bin.id, {bin, aisle: aisle.at, section, level, place, of: bins.length}))
        }
    }
    return {aisles, floor, places}
}

// ===== what a color says =====

/** The share of its capacity a bin has in use, or null when it is not known. */
export const shareOf = ({capacity, used}) => (capacity > 0 && used !== null ? used / capacity : null)

/**
 * The share of several bins together, or null: capacities in one unit are added up, and with several units each one's share counts by
 * its number of bins, as an aisle's does in the table (shareOf of service/ironstone/three/RackView.js).
 */
export function shareOfAll(bins) {
    const units = new Map()
    for (const bin of bins) {
        if (shareOf(bin) === null) continue
        const unit = units.get(bin.unit) || {count: 0, capacity: 0, used: 0}
        unit.count++
        unit.capacity += bin.capacity
        unit.used += bin.used
        units.set(bin.unit, unit)
    }
    let [count, sum] = [0, 0]
    for (const unit of units.values()) {
        count += unit.count
        sum += (unit.count * unit.used) / unit.capacity
    }
    return count ? sum / count : null
}

const levelOf = (share, full) => (share >= full ? "full" : share >= HALF ? "mid" : "low")

/** The state of one bin, one of STATES[show]. */
export function stateOf(bin, show, full) {
    if (bin.closed) return "closed"
    if (show === "holds") return bin.held > 0 ? "held" : bin.products ? "stock" : "none"
    if (show === "work") return bin.picks && bin.counts ? "both" : bin.picks ? "picks" : bin.counts ? "counts" : "none"
    if (!bin.products) return "none"
    const share = shareOf(bin)
    return share === null ? "some" : levelOf(share, full)
}

/** The state of several bins together, and the part of them or of their room that it is of: {state, part}. */
export function stateOfAll(bins, show, full) {
    const open = bins.filter(({closed}) => !closed)
    if (!open.length) return {state: "closed", part: 1}
    const partOf = test => open.filter(test).length / open.length
    if (show === "work") {
        const [picks, counts] = [open.some(bin => bin.picks), open.some(bin => bin.counts)]
        return {state: picks && counts ? "both" : picks ? "picks" : counts ? "counts" : "none", part: 1}
    }
    const stocked = partOf(({products}) => products)
    if (show === "holds") {
        const held = partOf(bin => bin.held > 0)
        return held ? {state: "held", part: held} : {state: stocked ? "stock" : "none", part: stocked}
    }
    if (!stocked) return {state: "none", part: 0}
    const part = shareOfAll(open)
    return part === null ? {state: "some", part: stocked} : {state: levelOf(part, full), part}
}

/** How many bins are in each state, for those that some bin is in, in their order: [{state, count}]. */
export function countStates(bins, show, full) {
    const counts = new Map()
    for (const bin of bins) {
        const state = stateOf(bin, show, full)
        counts.set(state, (counts.get(state) || 0) + 1)
    }
    return STATES[show].filter(state => counts.has(state)).map(state => ({state, count: counts.get(state)}))
}

// ===== the marks of the 2D pictures =====

const near = value => Math.round(value * 1000) / 1000
const path = points => "M" + points.map(([x, y]) => near(x) + " " + near(y)).join("L")
const boxPath = (x, y, width, height) =>
    path([
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height]
    ]) + "Z"
const roundPath = (x, y, across, down) =>
    `M${near(x - across)} ${near(y)}a${near(across)} ${near(down)} 0 1 0 ${near(2 * across)} 0a${near(across)} ${near(down)} 0 1 0 ${near(-2 * across)} 0Z`
/** The least part of a cell a bar fills, so that a little is seen. */
const LEAST = 0.14

/**
 * The mark of a state in a cell {x, y, width, height}: [{paint, d}], d for an SVG path. Paint is a name of PAINTS, or "line" for a
 * line in the text's color and "cut" for one in the background's. A state is told by its shape alone: a bar as high as what is
 * in use, a small box for stock of no known share, stripes for a hold, a triangle for picks, a disc for counts, a cross for closed.
 */
export function markOf(cell, state, part = 1) {
    const {x, y, width, height} = cell
    const barOf = (paint, share) => {
        const high = height * Math.min(1, Math.max(LEAST, share))
        return {paint, d: boxPath(x, y + height - high, width, high)}
    }
    const [middle, half] = [x + width / 2, y + height / 2]
    const triangle = (at, across) => ({
        paint: "picks",
        d:
            path([
                [at, y + height * 0.2],
                [at + across, y + height * 0.8],
                [at - across, y + height * 0.8]
            ]) + "Z"
    })
    const disc = (at, across) => ({paint: "counts", d: roundPath(at, half, across, height * 0.3)})
    switch (state) {
        case "low":
        case "mid":
        case "full":
            return [barOf(state, part)]
        case "some":
        case "stock":
            return [{paint: state, d: boxPath(x + width * 0.3, y + height * 0.3, width * 0.4, height * 0.4)}]
        case "held": {
            const stripe = at =>
                path([
                    [x + width * at, y + height],
                    [x + width * (at + 0.34), y]
                ])
            return [barOf("held", 1), {paint: "cut", d: stripe(0) + stripe(0.33) + stripe(0.66)}]
        }
        case "picks":
            return [triangle(middle, width * 0.28)]
        case "counts":
            return [disc(middle, width * 0.25)]
        case "both":
            return [triangle(x + width * 0.27, width * 0.2), disc(x + width * 0.74, width * 0.19)]
        case "closed":
            return [
                {
                    paint: "line",
                    d:
                        path([
                            [x + width * 0.2, y + height * 0.2],
                            [x + width * 0.8, y + height * 0.8]
                        ]) +
                        path([
                            [x + width * 0.8, y + height * 0.2],
                            [x + width * 0.2, y + height * 0.8]
                        ])
                }
            ]
        default:
            return []
    }
}
/** Many marks as few paths, one for each paint: [{paint, d}], the bars under the lines. */
export function joined(marks) {
    const paths = new Map()
    for (const {paint, d} of marks) paths.set(paint, (paths.get(paint) || "") + d)
    const last = ["cut", "line"]
    return [...paths].map(([paint, d]) => ({paint, d})).sort((a, b) => last.indexOf(a.paint) - last.indexOf(b.paint))
}

// ===== an aisle from the front, and all of them from above =====

// what the parts of a rack take of a section that is one wide, and of a level that is one high
const POST = 0.09,
    BOARD = 0.12

/**
 * An aisle from the front: {width, height, cells, frame, sections, levels}. A position is one wide where a section has its most,
 * and a level is one high. cells are {bin, x, y, width, height}, sections and levels {name, x or y, width or height}, for their
 * names beside the picture, and frame is an SVG path of the posts and boards.
 */
export function elevationOf(racks, aisle) {
    const {sections, levels, wide} = aisle
    const step = wide + 2 * POST
    const [width, height] = [sections.length * step + POST, levels.length]
    const cells = aisle.bins.map(bin => {
        const {section, level, place, of} = racks.places.get(bin.id)
        const gap = 0.06
        const across = wide / of
        return {
            bin,
            x: section * step + 1.5 * POST + place * across + gap / 2,
            y: levels.length - 1 - level + 0.1,
            width: across - gap,
            height: 1 - 0.1 - BOARD
        }
    })
    let frame = ""
    for (let at = 0; at <= sections.length; at++) frame += boxPath(at * step, 0, POST, height)
    const shelves = new Set(
        cells.map(({bin}) => {
            const {section, level} = racks.places.get(bin.id)
            return section + " " + level
        })
    )
    for (const shelf of shelves) {
        const [section, level] = shelf.split(" ").map(Number)
        frame += boxPath(section * step + POST, levels.length - level - BOARD, step - POST, BOARD * 0.6)
    }
    return {
        width,
        height,
        cells,
        frame,
        sections: sections.map((name, at) => ({name, x: at * step + POST / 2, width: step})),
        levels: levels.map((name, at) => ({name, y: levels.length - 1 - at, height: 1}))
    }
}

/**
 * All aisles from above, one under the other: {width, rows}. A row is {area} where another area begins and there are several, or
 * {aisle, cells}, a cell {x, y, width, height, section, state, part} for each section, which is one wide.
 */
export function planOf({aisles}, show, full) {
    const several = new Set(aisles.map(({area}) => area)).size > 1
    const rows = []
    let area = null
    for (const aisle of aisles.filter(({bins}) => bins.length)) {
        if (several && aisle.area !== area) rows.push({area: aisle.area})
        area = aisle.area
        const inSection = new Map(aisle.sections.map(name => [name, []]))
        for (const bin of aisle.bins) inSection.get(bin.section).push(bin)
        rows.push({
            aisle,
            cells: aisle.sections.map((name, section) => ({
                section,
                x: section + 0.05,
                y: 0.06,
                width: 0.9,
                height: 0.88,
                ...stateOfAll(inSection.get(name), show, full)
            }))
        })
    }
    return {width: Math.max(1, ...aisles.map(({sections}) => sections.length)), rows}
}

/** The aisle to open first: the fullest where that is known, else the one with stock in the most bins. */
export function firstAisle({aisles}) {
    const stocked = ({bins}) => bins.filter(({products}) => products).length
    const more = (a, b) => (b.share ?? -1) - (a.share ?? -1) || stocked(b) - stocked(a) || a.at - b.at
    const [first] = [...aisles].sort(more)
    return first ? first.at : -1
}

/**
 * The bin a step from another one in its aisle leads to, its id or "": across to the next one on the level, or up and down to the
 * nearest level that has any, there to the nearest across. So every bin is reached, however uneven the rack.
 */
export function stepFrom({cells}, id, [across, up]) {
    const from = cells.find(({bin}) => bin.id === id)
    if (!from) return ""
    const middle = ({x, y, width, height}) => [x + width / 2, y + height / 2]
    const [x, y] = middle(from)
    let [near, beside, found] = [Infinity, Infinity, ""]
    for (const cell of cells) {
        const [dx, dy] = [middle(cell)[0] - x, y - middle(cell)[1]]
        const [along, aside] = across ? [dx * across, Math.abs(dy)] : [dy * up, Math.abs(dx)]
        if (along < 0.01 || (across && aside > 0.5)) continue
        if (along < near - 0.01 || (along < near + 0.01 && aside < beside)) [near, beside, found] = [along, aside, cell.bin.id]
    }
    return found
}

// ===== finding a location =====

const plain = text =>
    String(text)
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "")

/**
 * The bins a text means, the likeliest first, at most `most`: by id, whole, from its start or within it, then by description and by
 * the name of the aisle. Case, spaces and signs do not matter, so 01-02-03 finds 010203. No text is every bin.
 */
export function findBins({aisles, floor}, text, most = 50) {
    const wanted = plain(text)
    const found = [[], [], [], [], []]
    const names = aisles.map(({label}) => plain(label))
    const look = (bin, aisleName) => {
        const id = plain(bin.id)
        const rank = !wanted
            ? 0
            : id === wanted
              ? 0
              : id.startsWith(wanted)
                ? 1
                : id.includes(wanted)
                  ? 2
                  : plain(bin.description).includes(wanted)
                    ? 3
                    : aisleName.includes(wanted)
                      ? 4
                      : -1
        if (rank >= 0) found[rank].push(bin)
    }
    aisles.forEach(({bins}, at) => bins.forEach(bin => look(bin, names[at])))
    floor.forEach(bin => look(bin, ""))
    return found.flat().slice(0, most)
}

// ===== the racks in metres =====

/** A standard rack. A bin is `wide` across, a level `high`, and people walk in a lane between two aisles. */
export const RACK = {wide: 1.2, high: 1.35, deep: 1.05, post: 0.09, board: 0.07, lane: 2.7, area: 2.4, pad: 1.7, zone: 1.8}
/** The colors of what is no state: a rack's posts and boards, and a place on the floor. */
export const BUILT = {frame: "#a3abb5", pad: "#b9c0c8", cut: "#f4f6f8", line: "#6b7480"}
/** The parts of a person's height that the body takes across and back. */
const BODY = [0.58, 0.42]

/**
 * Where everything stands, on the floor y = 0 with the fronts toward +z: the last aisle in front, and before it the places on the
 * floor, as the plan has them from above. {bins, frames, aisles, min, max}: bins are {id, bin, aisle, min, max}, the room of each;
 * frames {aisle, paint, min, max} the posts, boards and pads; aisles {at, name, label, min, max}; min and max the corners of all.
 */
export function standRacks(racks) {
    const {places} = racks
    const {wide, high, deep, post, board, lane, area, pad, zone} = RACK
    const bins = [],
        frames = [],
        aisles = []
    let front = 0,
        before = null
    for (const aisle of racks.aisles.filter(({bins}) => bins.length).reverse()) {
        if (before) front -= deep + lane + (before.area === aisle.area ? 0 : area)
        before = aisle
        const [near, back] = [front, front - deep]
        const {at} = aisle
        const step = aisle.wide * wide + post
        const [length, tall] = [aisle.sections.length * step + post, aisle.levels.length * high]
        const built = (min, max) => frames.push({aisle: at, paint: "frame", min, max})
        for (let section = 0; section <= aisle.sections.length; section++)
            for (const z of [near - post, back]) built([section * step, 0, z], [section * step + post, tall, z + post])
        const shelves = new Set()
        for (const bin of aisle.bins) {
            const {section, level, place, of} = places.get(bin.id)
            const across = (aisle.wide * wide) / of
            const from = section * step + post
            const [x, y] = [from + place * across, level * high + board]
            bins.push({id: bin.id, bin, aisle: at, min: [x, y, back], max: [x + across, y + high - board, near]})
            const shelf = section * aisle.levels.length + level
            if (!shelves.has(shelf)) built([from, level * high, back], [from + step - post, y, near])
            shelves.add(shelf)
        }
        aisles.unshift({at, name: aisle.name, label: aisle.label, min: [0, 0, back], max: [length, tall, near]})
    }
    const longest = Math.max(8, ...aisles.map(({max}) => max[0]))
    // as long as the longest aisle, and longer for so many that they would be a narrow strip
    const inRow = Math.max(Math.floor((longest + zone - pad) / zone), Math.ceil(Math.sqrt(1.5 * racks.floor.length)))
    const pads = racks.floor.map((bin, at) => {
        const [x, z] = [(at % inRow) * zone, (aisles.length ? zone : 0) + Math.floor(at / inRow) * zone]
        frames.push({aisle: -1, paint: "pad", min: [x, 0, z], max: [x + pad, board / 2, z + pad]})
        return {id: bin.id, bin, aisle: -1, min: [x, board / 2, z], max: [x + pad, high, z + pad]}
    })
    const all = [...aisles, ...pads]
    const reach = (side, pick) => [0, 1, 2].map(axis => pick(...all.map(one => one[side][axis])))
    const [min, max] = all.length ? [reach("min", Math.min), reach("max", Math.max)] : [Array(3).fill(0), Array(3).fill(1)]
    return {bins: bins.concat(pads), frames, aisles, min, max}
}

/**
 * What is built, as blocks {paint, min, max}: the frames, and in place of an aisle that stands before the chosen place its outline on
 * the floor, so that nothing hides what was chosen.
 */
export function builtOf({frames, aisles}, chosen) {
    const hidden = hiddenBy(chosen)
    const flat = aisles
        .filter(({at}) => hidden(at))
        .map(({min, max}) => ({paint: "pad", min, max: [max[0], RACK.board / 2, max[2]]}))
    return frames.filter(({aisle}) => !hidden(aisle) || aisle < 0).concat(flat)
}
/** Whether what an aisle holds is left out while a place is chosen: it stands before it. The places on the floor are aisle -1. */
export function hiddenBy(chosen) {
    if (!chosen || chosen.aisle < 0) return () => false
    return aisle => aisle < 0 || aisle > chosen.aisle
}

// the room in a bin that what lies there may take
const roomIn = ({min, max}) => {
    const [side, front] = [0.09, 0.12]
    return {
        x: min[0] + side,
        y: min[1],
        z: min[2] + front,
        across: max[0] - min[0] - 2 * side,
        up: (max[1] - min[1]) * 0.9,
        back: max[2] - min[2] - 2 * front
    }
}

/**
 * What lies in the bins, as the state of each has it: {boxes, signs}. boxes are {paint, min, max, turn}, a carton as high as the
 * share in use, a small one for stock of no known share, bands around one on hold, and a cross for a closed place, whose two
 * planks are turned. signs are {paint, middle, size}, a cone for open picks and a ball for an open count.
 */
export function contentsOf(bins, show, full) {
    const boxes = [],
        signs = []
    for (const place of bins) {
        const state = stateOf(place.bin, show, full)
        if (state === "none") continue
        const {x, y, z, across, up, back} = roomIn(place)
        const box = (paint, from, to, low, high, deep = 0) =>
            boxes.push({
                paint,
                min: [x + across * from, y + up * low, z - deep],
                max: [x + across * to, y + up * high, z + back + deep]
            })
        const sign = (paint, at) =>
            signs.push({paint, middle: [x + across * at, y + up * 0.42, z + back * 0.7], size: Math.min(across * 0.5, up * 0.8)})
        if (state === "low" || state === "mid" || state === "full")
            box(state, 0, 1, 0, Math.min(1, Math.max(LEAST, shareOf(place.bin))))
        else if (state === "some" || state === "stock") box(state, 0.27, 0.73, 0, 0.42, -back * 0.25)
        else if (state === "held") {
            box("held", 0, 1, 0, 0.94)
            for (const from of [0.18, 0.47, 0.76]) box("cut", from, from + 0.09, 0, 0.955, 0.02)
        } else if (state === "closed")
            for (const turn of [0.8, -0.8]) {
                const [middle, half] = [x + across / 2, Math.min(across, up) * 0.6]
                boxes.push({
                    paint: "line",
                    min: [middle - half, y + up / 2 - 0.05, z + back - 0.05],
                    max: [middle + half, y + up / 2 + 0.05, z + back],
                    turn
                })
            }
        if (state === "picks" || state === "both") sign("picks", state === "both" ? 0.25 : 0.5)
        if (state === "counts" || state === "both") sign("counts", state === "both" ? 0.75 : 0.5)
    }
    return {boxes, signs}
}

/**
 * Where a person of `height` metres stands: at the right end of the front aisle, or by the place that was chosen, at the left of a bin
 * in the lane before it, and behind a place on the floor.
 */
export function standBy({max, aisles}, chosen, height) {
    const [across, back] = [BODY[0] * height, BODY[1] * height]
    const front = aisles.length ? aisles[aisles.length - 1] : {max}
    const [right, near] = !chosen
        ? [front.max[0] + 0.5 + across, front.max[2]]
        : chosen.aisle < 0
          ? [chosen.min[0] + across / 2, chosen.min[2] - 0.2]
          : [chosen.min[0] - 0.25, chosen.max[2] + 1.1]
    return {min: [right - across, 0, near - back], max: [right, height, near], height}
}

/** How the camera looks: at all of it from the left and above, or at what is around the chosen place from the front. */
export const LOOKS = {all: {yaw: -0.42, pitch: 0.55}, near: {yaw: 0.22, pitch: 0.17}, floor: {yaw: -0.25, pitch: 0.4}}
/** What of it the camera frames: two corners. A chosen place has what is around it, and the whole height of its rack. */
export function around({min, max, aisles}, chosen) {
    if (!chosen) return [min, max]
    const aside = RACK.wide * 1.6
    const run = aisles.find(({at}) => at === chosen.aisle)
    // a high rack leaves the bins too small to see, so of one the part around the place
    const [low, high] = run
        ? [Math.max(0, chosen.min[1] - 2.2 * RACK.high), Math.min(run.max[1], chosen.max[1] + 1.2 * RACK.high)]
        : [0, chosen.max[1]]
    return [
        [chosen.min[0] - aside, low, chosen.min[2]],
        [chosen.max[0] + aside, high, chosen.max[2]]
    ]
}
