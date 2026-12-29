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
// The small map in the corner of the town's page: the drawing of the town from above (plan.mjs), painted once for a look and a set of
// doors, and over it what changes: the person, what waits at the doors, the place that is picked. It asks for no picture and draws
// no second scene. Metres of the layout: x east, z south.
import {curve, drawTown, inksOf} from "./plan.mjs"
import {builtOf} from "./map.mjs"
import {ARROW, EDGES, LOOKS, WIDE, arrowsOf, colorOf, laneOf} from "./paths.mjs"

/** How many metres it shows across, from near to far; the last, 0, is the whole town. */
export const REACHES = [40, 80, 0]
/** The ground painted past the town's edge, so that a view at the gate has some. */
const AROUND = 32
/** Below so many pixels to a metre a house is too small for a number at its door: its landmark's sign and dots stand for it. */
const SMALL = 2.5
/** Pixels to a metre of what is painted once. */
const FINE = 7
/** The same of a room, and the metres of ground around one. */
const FINE_INSIDE = 24,
    BESIDE = 0.8

/** The last picture painted of the town and of a room, for the page that is opened again when an app over it is closed: {key, picture}. */
const kept = [
    {key: "", picture: null},
    {key: "", picture: null}
]
export const lastOf = isRoom => kept[isRoom ? 1 : 0]

/** The town from above as an SVG file, with the pixels it is to be painted in and the corner it begins at. theme: the pack that the person wears. */
export function townPicture(town, roles, doors, dark, theme = null) {
    const [left, top] = town.extent.min.map(value => value - AROUND),
        [right, bottom] = town.extent.max.map(value => value + AROUND),
        [w, h] = [right - left, bottom - top]
    const drawing = drawTown(town, inksOf(roles, {dark}), {doors, theme, frame: {min: [left, top], max: [right, bottom]}})
    return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w * FINE}" height="${h * FINE}" viewBox="${left} ${top} ${w} ${h}">${drawing}</svg>`,
        width: w * FINE,
        height: h * FINE,
        min: [left, top],
        scale: FINE
    }
}

/** A room from above in the same way, with so much ground around it that it can be turned. */
export async function roomPicture({room, view}, roles, dark) {
    const {roomPlan} = await import("./room-plan.mjs"),
        {min, max} = room.extent,
        [w, h] = [0, 1].map(axis => max[axis] - min[axis] + 2 * BESIDE),
        [left, top] = min.map(value => value - BESIDE),
        zones = {...(view.zones || {}), ...(view.bays || {})}
    return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w * FINE_INSIDE}" height="${h * FINE_INSIDE}" viewBox="${left} ${top} ${w} ${h}">${roomPlan(room, inksOf(roles, {dark}), {zones})}</svg>`,
        width: w * FINE_INSIDE,
        height: h * FINE_INSIDE,
        min: [left, top],
        scale: FINE_INSIDE
    }
}
/**
 * What the small map shows: `size` pixels square, `reach` metres across about the person at `at`, or the whole town or room for 0. It lies with
 * north up, or with `turns` the way the camera looks. Answers {scale (pixels to a metre), middle, turn, toPixel, toTown}.
 */
export function frameAt(town, {at, yaw = 0, size, reach, turns = false}) {
    const {extent} = town,
        built = town.houses
            ? builtOf(town)
            : {min: extent.min.map(value => value - BESIDE), max: extent.max.map(value => value + BESIDE)},
        long = Math.max(built.max[0] - built.min[0], built.max[1] - built.min[1]),
        scale = size / (reach || long),
        middle = reach ? at : [(built.min[0] + built.max[0]) / 2, (built.min[1] + built.max[1]) / 2],
        turn = turns ? yaw : 0,
        [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    return {
        scale,
        middle,
        turn,
        toPixel: ([x, z]) => {
            const [dx, dz] = [(x - middle[0]) * scale, (z - middle[1]) * scale]
            return [size / 2 + dx * cos - dz * sin, size / 2 + dx * sin + dz * cos]
        },
        toTown: ([x, y]) => {
            const [dx, dy] = [(x - size / 2) / scale, (y - size / 2) / scale]
            return [middle[0] + dx * cos + dy * sin, middle[1] - dx * sin + dy * cos]
        }
    }
}

/** What a click on the small map means: the place it is on or next to (12 pixels), else the spot. */
export function pickedAt(frame, places, pixel) {
    let best = null
    for (const place of places) {
        const [x, y] = frame.toPixel(place.at),
            far = Math.hypot(x - pixel[0], y - pixel[1]) - ({house: 3, station: 0.6}[place.kind] || 0) * frame.scale
        if (far < 12 && (!best || far < best.far)) best = {place, far}
    }
    return best ? {place: best.place} : {at: frame.toTown(pixel)}
}

/** The signs of the landmarks, on a round of 9 pixels: what is seen of them from afar. */
const SIGNS = {
    clock: "M0-4.2V0L3 1.6",
    coin: "M0-3.4L3 0L0 3.4L-3 0Z",
    arcade: "M-4.2 3.4V-.6a2.1 2.1 0 0 1 4.2 0V3.4M0-.6a2.1 2.1 0 0 1 4.2 0V3.4",
    hoist: "M-3.6-3.6H2.4V.4M2.4.4a1.7 1.7 0 1 1-1.7 1.9",
    wheel: "M0-4.2V4.2M-4.2 0H4.2M-3-3L3 3M3-3L-3 3",
    chimneys: "M-3 3.6V-3.6M3 3.6V-3.6M-4.4 3.6H4.4"
}

/** The number of what waits, and how far it stands out to each side, in pixels. */
const countOf = ({count}) => (count > 99 ? "99+" : String(count)),
    halfOf = (context, mark) => (mark.count ? Math.max(7.5, context.measureText(countOf(mark)).width / 2 + 4) : 5)

// ---- the paths of the business ----

/** In pixels: how wide a path's line is at least, how far its light edge stands out on each side, how far those that share a street are kept
 *  apart at least, and the side of a stop's number, and of its shape where there is no room for the number. */
const LINE = {wide: 2, edge: 1, apart: 2.8},
    PLATE = 14,
    CHIP = 6

const lines = new WeakMap()
/** The lines of laid paths (paths.mjs) in a town for so many pixels to a metre, in metres, kept until another scale is asked for. */
function linesOf(laid, town, scale) {
    const last = lines.get(laid)
    if (last && last.scale === scale) return last.paths
    // where metres would lay them on each other, each takes the place that is free next to the middle of the street
    const sides = [...new Set(laid.map(({mark}) => LOOKS[mark].by))].sort((a, b) => a - b),
        asideOf = by => Math.max(by, ((sides.indexOf(by) + 0.5) * LINE.apart) / scale),
        wide = Math.max(WIDE, LINE.wide / scale),
        // clear of the houses, but for half a pixel where the whole town is shown and the lines need the room
        lane = {town, most: Math.max(...sides.map(asideOf)), clear: Math.min(wide / 2, 0.4)}
    const paths = laid.map(({mark, legs}) => {
        const {by, dash} = LOOKS[mark],
            parts = legs.flatMap(({parts}) => parts),
            drawn = parts.map(({line}) => laneOf(line, asideOf(by), lane))
        return {
            mark,
            wide,
            dash: dash.map(long => (long * wide) / WIDE),
            line: new Path2D(drawn.map(curve).join("")),
            arrows: parts.flatMap((part, index) => arrowsOf(part, drawn[index]))
        }
    })
    lines.set(laid, {scale, paths})
    return paths
}

/** A stop's shape about a point: square, round, or a tag with a corner cut. */
function plate(context, shape, x, y, side) {
    const half = side / 2,
        cut = side * 0.3
    context.beginPath()
    if (shape === "round") context.arc(x, y, half, 0, Math.PI * 2)
    else if (shape === "square") context.roundRect(x - half, y - half, side, side, side * 0.15)
    else {
        context.moveTo(x - half, y - half)
        context.lineTo(x + half - cut, y - half)
        context.lineTo(x + half, y - half + cut)
        context.lineTo(x + half, y + half)
        context.lineTo(x - half, y + half)
        context.closePath()
    }
}

/** The middle of a stop's numbers, which take so many pixels to each side: that of its house, or farther from the door where something waits
 *  there, which is `count` pixels to each side of it. */
export function roofSpot({at, doorAt}, toPixel, [wide, high], count) {
    const [middle, door] = [toPixel(at), toPixel(doorAt)],
        way = middle.map((value, axis) => value - door[axis]),
        long = Math.hypot(...way) || 1,
        clear = count
            ? Math.min((wide + count + 1) / (Math.abs(way[0]) || 0.01), (high + 9) / (Math.abs(way[1]) || 0.01)) * long
            : 0
    return door.map((value, axis) => value + (way[axis] / long) * Math.max(long, clear))
}

/** Paints the lines of the chosen paths, which turn with the map, and at each house that is a stop its numbers, upright: on its roof, clear of
 *  what waits at its door. Where the drawing is small each number is its shape alone, before the door. */
function paintPaths(context, {laid, stops, dark}, {town, marks, frame, size, font}) {
    const {scale, middle, turn, toPixel} = frame,
        edge = EDGES[dark ? "dark" : "day"],
        paths = linesOf(laid, town, scale)
    context.save()
    context.translate(size / 2, size / 2)
    context.rotate(turn)
    context.scale(scale, scale)
    context.translate(-middle[0], -middle[1])
    context.lineCap = context.lineJoin = "round"
    context.strokeStyle = edge
    for (const {line, wide} of paths) {
        context.lineWidth = wide + (2 * LINE.edge) / scale
        context.stroke(line)
    }
    for (const {mark, line, wide, dash} of paths) {
        context.strokeStyle = colorOf(mark, dark)
        context.lineWidth = wide
        context.setLineDash(dash)
        context.stroke(line)
    }
    context.setLineDash([])
    context.lineWidth = 1 / scale
    for (const {mark, wide, arrows} of paths)
        for (const {at, way} of arrows) {
            context.save()
            context.translate(...at)
            context.rotate(Math.atan2(way[1], way[0]))
            context.scale(wide * 1.7, wide * 1.7)
            context.beginPath()
            for (const point of ARROW) context.lineTo(...point)
            context.closePath()
            context.lineWidth = 1.2 / (wide * 1.7 * scale)
            context.strokeStyle = edge
            context.stroke()
            context.fillStyle = colorOf(mark, dark)
            context.fill()
            context.restore()
        }
    context.restore()

    const isSmall = scale < SMALL,
        side = isSmall ? CHIP : PLATE,
        step = side + 1
    context.save()
    context.font = `700 9.5px ${font || "sans-serif"}`
    context.textAlign = "center"
    context.textBaseline = "middle"
    context.lineWidth = 1.2
    context.strokeStyle = edge
    for (const [id, list] of Object.entries(stops)) {
        const house = town.houseOf(id),
            // more than two stand in two rows, so that they stay on their house
            wide = list.length > 2 && !isSmall ? Math.ceil(list.length / 2) : list.length,
            rows = Math.ceil(list.length / wide),
            half = [(wide * step) / 2, (rows * step) / 2],
            [x, y] = isSmall ? toPixel(house.step) : roofSpot(house, toPixel, half, marks[id] ? halfOf(context, marks[id]) : 0)
        list.forEach(({mark, number}, index) => {
            const row = Math.floor(index / wide),
                inRow = Math.min(wide, list.length - row * wide),
                left = x + ((index % wide) - (inRow - 1) / 2) * step,
                top = y + (row - (rows - 1) / 2) * step
            plate(context, LOOKS[mark].shape, left, top, side)
            context.fillStyle = colorOf(mark, dark)
            context.fill()
            context.stroke()
            if (isSmall) return
            context.fillStyle = edge
            context.fillText(String(number), left, top + 0.5)
        })
    }
    context.restore()
}

/** The way they are led as dots of one distance, and a pin at its end, which stays at the edge of the map where it is further. */
function paintLed(context, {line, at}, {toPixel}, size, colors) {
    const points = line.map(toPixel),
        dots = new Path2D(),
        held = toPixel(at).map(value => Math.min(size - 10, Math.max(10, value)))
    points.forEach((point, index) => dots[index ? "lineTo" : "moveTo"](...point))
    context.save()
    context.beginPath()
    context.roundRect(0, 0, size, size, 8)
    context.clip()
    context.lineCap = "round"
    for (const [width, color] of [
        [5.5, colors.light],
        [3.2, colors.person]
    ]) {
        context.lineWidth = width
        context.strokeStyle = color
        context.setLineDash([0.01, 7])
        context.stroke(dots)
    }
    context.restore()
    context.save()
    context.translate(...held)
    context.beginPath()
    context.moveTo(0, 1)
    context.bezierCurveTo(-7, -7, -6, -14, 0, -14)
    context.bezierCurveTo(6, -14, 7, -7, 0, 1)
    context.lineWidth = 3
    context.strokeStyle = colors.light
    context.stroke()
    context.fillStyle = colors.person
    context.fill()
    context.beginPath()
    context.arc(0, -8.5, 2.2, 0, Math.PI * 2)
    context.fillStyle = colors.light
    context.fill()
    context.restore()
}

// ---- all of it ----

/** Paints the small map: the picture of the town, the chosen paths and the markers over it. `colors` are {paper, ink, straw, person}; `marks` say
 *  what waits at a house (places.mjs, marksOf); `picked` is the id of a place with a ring; `trail` is what is chosen of the paths, {laid, stops
 *  (stopsAt), dark}, or null; `led` the way they are led, {line, at}, or null; `markers` what mods point at, each {at}. */
export function paint(
    context,
    picture,
    {town, places, marks, person, heading, picked, trail, led, people = [], markers = [], frame, size, ratio, colors}
) {
    const {scale, middle, turn} = frame,
        dot = (x, y, r, fill, line = 1.5) => {
            context.beginPath()
            context.arc(x, y, r, 0, Math.PI * 2)
            context.fillStyle = fill
            context.fill()
            if (!line) return
            context.lineWidth = line
            context.strokeStyle = colors.ink
            context.stroke()
        }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, size, size)
    context.save()
    // its corners are round by what is painted: a rounded element that clips a canvas over the town's leaves a patch in some browsers
    context.beginPath()
    context.roundRect(0, 0, size, size, 8)
    context.clip()
    context.translate(size / 2, size / 2)
    context.rotate(turn)
    context.scale(scale / picture.scale, scale / picture.scale)
    context.drawImage(picture.image, (picture.min[0] - middle[0]) * picture.scale, (picture.min[1] - middle[1]) * picture.scale)
    context.restore()
    if (trail) {
        // the lines end where the picture does
        context.save()
        context.beginPath()
        context.roundRect(0, 0, size, size, 8)
        context.clip()
        paintPaths(context, trail, {town, marks, frame, size, font: colors.font})
        context.restore()
    }
    if (led) paintLed(context, led, frame, size, colors)
    const isSeen = ([x, y], by = 0) => x > -by && y > -by && x < size + by && y < size + by
    // the landmarks by their signs where the drawing is too small to tell them
    if (scale < SMALL)
        for (const place of places) {
            const sign = SIGNS[place.landmark],
                [x, y] = frame.toPixel(place.at)
            if (!sign || !isSeen([x, y])) continue
            context.globalAlpha = place.door === "open" ? 1 : 0.6
            dot(x, y, 7, colors.paper, 1)
            context.save()
            context.translate(x, y)
            context.scale(0.95, 0.95)
            context.lineWidth = 1.5
            context.lineCap = context.lineJoin = "round"
            context.stroke(new Path2D(sign))
            context.restore()
            context.globalAlpha = 1
        }
    context.font = `700 10px ${colors.font || "sans-serif"}`
    context.textAlign = "center"
    context.textBaseline = "middle"
    for (const place of places) {
        const mark = marks[place.id]
        if (!mark) continue
        const {doorAt = place.at} = (town.houseOf && town.houseOf(place.id)) || {},
            // at the door where there is room to tell it from the house, else at the corner of the landmark's sign
            [x, y] = scale < SMALL ? frame.toPixel(place.at).map((value, axis) => value + (place.landmark ? (axis ? -7 : 7) : 0)) : frame.toPixel(doorAt) // prettier-ignore
        if (!isSeen([x, y])) continue
        if (scale < SMALL || !mark.count) {
            dot(x, y, scale < SMALL ? 3.5 : 5, mark.count ? colors.straw : colors.paper, 1)
            continue
        }
        const text = countOf(mark),
            half = halfOf(context, mark)
        context.beginPath()
        context.roundRect(x - half, y - 7.5, half * 2, 15, 7.5)
        context.fillStyle = colors.straw
        context.fill()
        context.lineWidth = 1
        context.strokeStyle = colors.dark
        context.stroke()
        context.fillStyle = colors.dark
        context.fillText(text, x, y + 0.5)
    }
    // the others: smaller than what waits, and hollow, so they are told from it without a color
    for (const spot of people) {
        const [x, y] = frame.toPixel(spot)
        if (!isSeen([x, y])) continue
        dot(x, y, 3.4, colors.ink, 0)
        dot(x, y, 1.7, colors.paper, 0)
    }
    // what mods point at: on its point, so it is told from all the round ones
    for (const {at} of markers) {
        const [x, y] = frame.toPixel(at)
        if (!isSeen([x, y])) continue
        context.save()
        context.translate(x, y)
        context.rotate(Math.PI / 4)
        context.fillStyle = colors.paper
        context.fillRect(-4, -4, 8, 8)
        context.lineWidth = 1.5
        context.strokeStyle = colors.ink
        context.strokeRect(-4, -4, 8, 8)
        context.restore()
    }
    const ring = places.find(({id}) => id === picked)
    if (ring) {
        const [x, y] = frame.toPixel(ring.at)
        for (const [width, color] of [
            [5, colors.paper],
            [2.5, colors.ink]
        ]) {
            context.beginPath()
            context.arc(x, y, ring.kind === "house" ? Math.max(10, 4.6 * scale) : 12, 0, Math.PI * 2)
            context.lineWidth = width
            context.strokeStyle = color
            context.stroke()
        }
    }
    // the person, looking where they look: a heading of 0 is south
    const [x, y] = frame.toPixel(person)
    context.save()
    context.translate(Math.min(size - 9, Math.max(9, x)), Math.min(size - 9, Math.max(9, y)))
    context.rotate(turn - heading + Math.PI)
    context.beginPath()
    context.moveTo(0, -8.5)
    context.lineTo(6.2, 6.5)
    context.lineTo(0, 3.4)
    context.lineTo(-6.2, 6.5)
    context.closePath()
    context.lineJoin = "round"
    context.lineWidth = 4
    context.strokeStyle = colors.light
    context.stroke()
    context.fillStyle = colors.person
    context.fill()
    context.restore()
}
