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
// The spike's town: the 23 buildings of plan/millrace-plan.svg at the positions drawn there, in metres. P2 replaces it with the
// exterior layout file (plan/impl-initial.md §5.3), which this follows as far as it goes: x east, z south, the square near 0,0.
const PER_METRE = 6,
    ORIGIN = [435, 417]
const at = (x, y) => [(x - ORIGIN[0]) / PER_METRE, (y - ORIGIN[1]) / PER_METRE]

// id, sign, app under /qapps, x and y on the drawing, the door's side, district, and what the builder is told
const DRAWN = [
    ["gatehouse", "Gatehouse", null, 420, 702, "north", "square", {kind: "gatehouse"}],
    ["forum", "Forum steps", null, 317, 624, "south", "square", {walls: "stone", roof: "hip", slate: true}],
    ["clockhouse", "Clock house", "Commons", 447, 288, "south", "square", {kind: "clockhouse"}],
    ["postloft", "Post loft", "Comms", 342, 384, "south", "proof", {walls: "limewash", roof: "halfHip", storeys: 2}],
    [
        "markethall",
        "Market hall",
        "Commerce",
        532,
        591,
        "north",
        "market",
        {width: 9, depth: 6, walls: "timber", roof: "gable", door: "counter"}
    ],
    [
        "counting",
        "Counting house",
        "Accounting",
        354,
        537,
        "north",
        "square",
        {walls: "stone", roof: "gable", emblem: "coin", shutters: true}
    ],
    ["bargain", "Bargain hall", "Sales", 547, 396, "south", "market", {walls: "limewash", roof: "double"}],
    ["printyard", "Print yard", "Marketing", 566, 700, "north", "market", {walls: "plank", roof: "gable", emblem: "press"}],
    ["mending", "Mending porch", "CustomerService", 691, 584, "south", "market", {walls: "limewash", roof: "gable", porch: true}],
    ["pattern", "Pattern store", "Products", 578, 283, "south", "mill", {walls: "plank", roof: "sawtooth"}],
    ["scales", "Factors’ scales", "Purchasing", 685, 357, "north", "mill", {walls: "timber", roof: "gable", emblem: "scales"}],
    ["barn", "Receiving barn", "Warehouse", 710, 447, "east", "mill", {kind: "barn"}],
    ["wheelmill", "Wheel mill", "Manufacturing", 713, 214, "south", "mill", {kind: "mill"}],
    ["repair", "Repair shed", "Maintenance", 573, 212, "south", "mill", {walls: "plank", roof: "gable", emblem: "hammer"}],
    ["guild", "Guild kitchen", "People", 236, 537, "north", "proof", {walls: "limewash", roof: "gable", chimneys: 2}],
    ["proofyard", "Proof yard", "Projects", 218, 380, "south", "proof", {walls: "timber", roof: "gable", emblem: "book"}],
    ["survey", "Survey loft", "Insights", 337, 277, "south", "proof", {walls: "stone", roof: "hip", storeys: 2}],
    ["seal", "Seal house", "Admin", 219, 278, "south", "proof", {walls: "stone", roof: "gable", emblem: "seal"}],
    ["winding", "Winding house", "system", 85, 280, "south", "works", {walls: "stone", roof: "hip", slate: true}],
    ["instrument", "Instrument shop", "tools", 78, 379, "south", "works", {walls: "limewash", roof: "gable", slate: true}],
    ["picture", "Picture gallery", "dashboards", 86, 537, "north", "works", {walls: "limewash", roof: "hip", slate: true}],
    ["drawing", "Drawing office", "dev", 86, 628, "south", "works", {walls: "limewash", roof: "gable", slate: true}],
    ["modelshed", "Model shed", "gallery", 153, 704, "north", "works", {walls: "plank", roof: "gable", slate: true}]
]
const TURN = {south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2}

export const HOUSES = DRAWN.map(([id, title, app, x, y, front, district, build], index) => ({
    number: index + 1,
    id,
    title,
    app,
    at: at(x, y),
    front,
    turn: TURN[front],
    district,
    build
}))

// The streets' middle lines as drawn: the ground's pattern and the walking figures' paths.
export const STREET_WIDTH = 4
export const STREETS = [
    [
        [420, 682],
        [435, 650],
        [435, 470],
        [447, 329]
    ],
    [
        [76, 650],
        [690, 650],
        [690, 622]
    ],
    [
        [78, 499],
        [371, 499],
        [435, 470],
        [520, 490],
        [712, 490],
        [712, 472]
    ],
    [
        [78, 408],
        [344, 408],
        [393, 432],
        [435, 470],
        [524, 421],
        [690, 421],
        [663, 436],
        [663, 490],
        [712, 490]
    ],
    [
        [85, 316],
        [350, 316],
        [447, 329],
        [711, 329],
        [711, 241],
        [568, 241]
    ],
    [
        [85, 316],
        [48, 316],
        [48, 408],
        [78, 408]
    ],
    [
        [48, 408],
        [48, 650],
        [78, 650]
    ],
    [
        [248, 316],
        [248, 408]
    ],
    [
        [306, 316],
        [306, 408]
    ],
    [
        [518, 329],
        [518, 427]
    ],
    [
        [650, 329],
        [650, 421]
    ],
    [
        [277, 498],
        [277, 650]
    ],
    [
        [554, 650],
        [554, 682]
    ],
    [
        [160, 650],
        [160, 677]
    ]
].map(line => line.map(([x, y]) => at(x, y)))

export const RIVER_WIDTH = 5
export const RIVER = [
    [764, 74],
    [746, 160],
    [752, 240],
    [768, 320],
    [774, 402],
    [791, 446],
    [775, 490],
    [747, 534],
    [769, 578],
    [790, 660],
    [802, 736]
].map(([x, y]) => at(x, y))
export const SQUARE = [
    [372, 419],
    [509, 419],
    [509, 536],
    [386, 536],
    [368, 504]
].map(([x, y]) => at(x, y))
export const GATE = at(424, 672)
export const EXTENT = {min: at(31, 74), max: at(822, 736)}

/** The spot in front of a house's door, a step out of its wall. */
export function doorstep(house, depth = 5, out = 1.4) {
    const reach = depth / 2 + out
    return [house.at[0] + Math.sin(house.turn) * reach, house.at[1] + Math.cos(house.turn) * reach]
}

/** The building an app's screens belong to, from a path such as /qapps/Accounting/Receivables; null for none. */
export function houseOfPath(path) {
    const found = /^\/q?apps\/([^/?#]+)/.exec(String(path || ""))
    return found ? HOUSES.find(house => house.app === found[1]) || null : null
}

/** A point at a distance along a line of points, with the heading there (0 is south, as a door's turn is). */
export function along(line, distance) {
    let left = distance
    for (let i = 1; i < line.length; i++) {
        const dx = line[i][0] - line[i - 1][0],
            dz = line[i][1] - line[i - 1][1],
            length = Math.hypot(dx, dz)
        if (left <= length || i === line.length - 1) {
            const part = length ? Math.min(1, left / length) : 0
            return {at: [line[i - 1][0] + dx * part, line[i - 1][1] + dz * part], heading: Math.atan2(dx, dz)}
        }
        left -= length
    }
    return {at: line[0], heading: 0}
}

export function lengthOf(line) {
    let sum = 0
    for (let i = 1; i < line.length; i++) sum += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
    return sum
}
