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
// A room from above as SVG, for the small map: its floor, its walls and doors, and what stands in it. The
// drawing is in the room's own metres (extent) and has no svg element around it, as drawTown's (plan.mjs) has none.
import {tradeOf} from "./trade-styles.mjs"

const f = value => +value.toFixed(2)
const rect = ([x, z], [toX, toZ], attributes) =>
    `<rect x="${f(x)}" y="${f(z)}" width="${f(toX - x)}" height="${f(toZ - z)}" ${attributes}/>`

/** Half the width of a wall, of a partition and of a door, in metres. */
const [OUTER, INNER, LEAF] = [0.24, 0.11, 0.62]

/**
 * inks: inksOf's answer (plan.mjs), (role, shade) → color. zones: which zones this person may enter, by id: true or "open", "closed";
 * a zone it does not name is open unless it was sent without its title.
 */
export function roomPlan(room, inks, {zones = {}} = {}) {
    const {min, max} = room.extent,
        isClosed = ({id, title}) => (zones[id] ? zones[id] === "closed" : !title),
        ink = inks("ink", 4),
        [floor, shade] = tradeOf(room.trade).plan
    const out = [
        rect(
            min.map(value => value - OUTER * 2),
            max.map(value => value + OUTER * 2),
            `fill="${ink}" rx="0.2"`
        ),
        rect(min, max, `fill="${inks(floor, shade)}"`)
    ]
    // the front is another floor than the staff's, and what is closed is one tone
    for (const zone of room.zones) {
        const {box, access} = zone
        if (isClosed(zone)) out.push(rect(box.min, box.max, `fill="${inks("roofSlate", 5)}"`))
        else if (access !== "back")
            out.push(rect(box.min, box.max, `fill="${inks(access === "front" ? "limewash" : "straw", 4)}"`))
    }
    const thing = ({box: {min: low, max: high}}, fill, stroke) =>
        out.push(rect(low, high, `fill="${fill}" stroke="${stroke}" stroke-width="0.12" rx="0.14"`))
    for (const shape of room.shapes) thing(shape, inks("roofSlate", 4), inks("roofSlate", 3))
    for (const furniture of room.furniture) thing(furniture, inks("oak", 5), inks("oakDark", 4))
    for (const {turned, at, ...station} of room.stations) {
        const fill = inks(station.kind === "counter" ? "doorBlue" : "ironstone", 5)
        if (!turned) thing(station, fill, ink)
        else {
            const [angle, wide, deep] = turned,
                box = {min: [at[0] - wide / 2, at[1] - deep / 2], max: [at[0] + wide / 2, at[1] + deep / 2]}
            out.push(`<g transform="rotate(${f(-angle)} ${f(at[0])} ${f(at[1])})">`)
            thing({box}, fill, ink)
            out.push("</g>")
        }
    }
    // the seats of a meeting
    for (const {kind, at} of room.places || [])
        if (kind === "plaque") out.push(`<circle cx="${f(at[0])}" cy="${f(at[2])}" r="0.36" fill="${inks("paper", 5)}" stroke="${ink}" stroke-width="0.12"/>`) // prettier-ignore
    const wall = ([a, b], half, attributes) => {
        const low = [0, 1].map(axis => Math.min(a[axis], b[axis]) - half),
            high = [0, 1].map(axis => Math.max(a[axis], b[axis]) + half)
        out.push(rect(low, high, attributes))
    }
    for (const {line, kind} of room.partitions) wall(line, INNER, `fill="${kind === "glass" ? inks("water", 5) : ink}"`)
    // a door is a light gap in its wall, one for its two sides
    for (const {at, face, id, pair, lands} of room.portals) {
        if (lands && pair && id.endsWith("-back")) continue
        const along = face === "north" || face === "south" ? [LEAF, 0] : [0, LEAF],
            half = lands ? INNER : OUTER,
            out2 = lands ? [0, 0] : outward(face).map(value => value * OUTER)
        const ends = [-1, 1].map(side => [0, 1].map(axis => at[axis] + side * along[axis] + out2[axis]))
        wall(ends, half, `fill="${inks("brass", 5)}"`)
    }
    return out.join("")
}
/** From a door of the outer wall to the middle of that wall: away from the way it faces. */
const outward = face => ({south: [0, -1], north: [0, 1], east: [-1, 0], west: [1, 0]})[face]
