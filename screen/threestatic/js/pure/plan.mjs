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
// The town seen from straight above, as SVG in the layout's metres: one drawing for the atlas's plan, the map and the small map. It
// has no text; whoever shows it puts the names on. Its colors are the palette's, as the town's are.
import {ROLES, rgbOf, shadeOf} from "./palette.mjs"
import {placeTrees, treesAround} from "./planting.mjs"
import {distanceTo, inArea, isShutFor, stretchesOf} from "./layout.mjs"
import {randomOf} from "./mesh.mjs"

const n = value => String(Math.round(value * 100) / 100)
const points = line => line.map(([x, z]) => `${n(x)},${n(z)}`).join(" ")

/** The colors of a drawing: a role and a shade as #rrggbb. A dark one is the same town in the evening. */
export function inksOf(roles, {dark = false} = {}) {
    return (role, shade = 4) => {
        const rgb = shadeOf(rgbOf(roles[role]), shade)
        const lit = dark ? rgb.map((value, at) => Math.round(value * 0.42 + [16, 20, 26][at])) : rgb
        return hexOf(lit)
    }
}

/** The roles of the town for who wears a theme pack (`theme` of the town as it is sent): the pack's colors over the town's own. What is no color of a role
 *  the town has is left out. */
export const rolesOf = ({roles, theme}) => ({
    ...roles,
    ...Object.fromEntries(
        Object.entries(theme?.data?.roles || {}).filter(
            ([role, color]) => Object.hasOwn(roles, role) && /^#[0-9a-f]{6}$/i.test(color)
        )
    )
})

/** The same inks with less color in them, for a house that is not open: quiet, and still a house. */
const quiet =
    (ink, dark = isDark(ink)) =>
    (role, shade) => {
        const [r, g, b] = rgbOf(ink(role, shade)),
            gray = r * 0.35 + g * 0.5 + b * 0.15,
            toward = dark ? [62, 68, 72] : [186, 181, 168]
        return hexOf([r, g, b].map((value, at) => value * 0.25 + gray * 0.4 + toward[at] * 0.35))
    }
const isDark = ink => rgbOf(ink("paper", 4))[0] < 160
const hexOf = rgb => "#" + rgb.map(value => Math.round(value).toString(16).padStart(2, "0")).join("")

/** A line of points through which a street or a river runs smoothly. */
export function curve(line) {
    if (line.length < 3) return `M${points(line).replace(" ", "L")}`
    let path = `M${n(line[0][0])},${n(line[0][1])}`
    for (let i = 1; i < line.length - 1; i++) {
        const [x, z] = line[i],
            end = i === line.length - 2 ? line[i + 1] : [(x + line[i + 1][0]) / 2, (z + line[i + 1][1]) / 2]
        path += `Q${n(x)},${n(z)} ${n(end[0])},${n(end[1])}`
    }
    return path
}

const stroke = (path, width, color, more = "") =>
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`
const area = (corners, color, more = "") => `<polygon points="${points(corners)}" fill="${color}"${more}/>`

const rect = (x0, z0, x1, z1, color, more) =>
    area(
        [
            [x0, z0],
            [x1, z0],
            [x1, z1],
            [x0, z1]
        ],
        color,
        more
    )

/** A roof from above in its own axes: width along x, the front at +z. The light comes from the upper left of the drawing, so a house
 *  turned to the west has its other side in the light. */
function roofOf({roof = "gable", ridge}, width, depth, ink, role, turned = false) {
    const [w, d] = [width / 2 + 0.3, depth / 2 + 0.3],
        light = ink(role, turned ? 3 : 5),
        mid = ink(role, 4),
        shade = ink(role, turned ? 5 : 3),
        line = (a, b) => `<path d="M${n(a[0])},${n(a[1])}L${n(b[0])},${n(b[1])}" stroke="${ink(role, 2)}" stroke-width="0.16"/>`
    if (roof === "hip" || roof === "halfHip") {
        const inset = roof === "hip" ? Math.min(w, d) * 0.9 : Math.min(w, d) * 0.45,
            [a, b] = [
                [-w + inset, 0],
                [w - inset, 0]
            ]
        return (
            area([[-w, -d], [w, -d], b, a], light) +
            area([[-w, d], [w, d], b, a], shade) +
            area([[-w, -d], a, [-w, d]], mid) +
            area([[w, -d], b, [w, d]], mid) +
            line(a, b)
        )
    }
    // no house of Millrace has one, but a pack's may: a parapet round it
    if (roof === "flat") return rect(-w, -d, w, d, shade) + rect(0.35 - w, 0.35 - d, w - 0.35, d - 0.35, light)
    if (roof === "sawtooth") {
        const teeth = 3,
            step = (2 * w) / teeth
        return Array.from({length: teeth}, (_, at) => {
            const x = -w + at * step
            return rect(x, -d, x + step * 0.68, d, light) + rect(x + step * 0.68, -d, x + step, d, shade)
        }).join("")
    }
    if (roof === "double" || ridge === "across") {
        const gables = roof === "double" ? [-w / 2, w / 2] : [0],
            half = w / gables.length
        return gables.map(x => rect(x - half, -d, x, d, light) + rect(x, -d, x + half, d, shade) + line([x, -d], [x, d])).join("")
    }
    return rect(-w, -d, w, 0, light) + rect(-w, 0, w, d, shade) + line([-w, 0], [w, 0])
}

/** What a building of its own kind looks like from above, in its own axes; the others are their roof. */
const KINDS = {
    clockhouse: ink =>
        roofOf({roof: "hip"}, 10.5, 5.5, ink, "roofSlate") +
        area(
            [
                [-2.1, 0.4],
                [2.1, 0.4],
                [2.1, 4.4],
                [-2.1, 4.4]
            ],
            ink("ironstone", 4)
        ) +
        area(
            [
                [-2.1, 0.4],
                [2.1, 0.4],
                [0, 2.4]
            ],
            ink("roofSlate", 5)
        ) +
        area(
            [
                [-2.1, 4.4],
                [2.1, 4.4],
                [0, 2.4]
            ],
            ink("roofSlate", 2)
        ) +
        area(
            [
                [-2.1, 0.4],
                [-2.1, 4.4],
                [0, 2.4]
            ],
            ink("roofSlate", 4)
        ) +
        area(
            [
                [2.1, 0.4],
                [2.1, 4.4],
                [0, 2.4]
            ],
            ink("roofSlate", 3)
        ),
    gatehouse: ink =>
        [-1, 1]
            .map(
                way =>
                    area(
                        [
                            [way * 4.9, -0.45],
                            [way * 8.9, -0.45],
                            [way * 8.9, 0.45],
                            [way * 4.9, 0.45]
                        ],
                        ink("stone", 3)
                    ) + `<g transform="translate(${way * 3.6} 0)">${roofOf({roof: "hip"}, 2.6, 2.6, ink, "roofSlate")}</g>`
            )
            .join(""),
    barn: ink =>
        // the lean-to, then the barn with its ridge toward the water, then the jib over it
        area(
            [
                [-7.1, -4],
                [-4.5, -4],
                [-4.5, 3],
                [-7.1, 3]
            ],
            ink("roofOchre", 3)
        ) +
        roofOf({roof: "gable", ridge: "across"}, 9, 11, ink, "roofOchre") +
        stroke("M0,4.8L0,9.2", 0.5, ink("oakDark", 2)) +
        `<circle cx="0" cy="9.1" r="0.75" fill="${ink("straw", 5)}" stroke="${ink("oakDark", 2)}" stroke-width="0.2"/>`,
    mill: (ink, turned) =>
        roofOf({roof: "gable"}, 9, 6, ink, "roofOchre", turned) +
        area(
            [
                [5.05, -2.5],
                [6.1, -2.5],
                [6.1, 2.5],
                [5.05, 2.5]
            ],
            ink("oakDark", 4)
        ) +
        [-2, -1.2, -0.4, 0.4, 1.2, 2].map(z => stroke(`M4.95,${z}L6.2,${z}`, 0.22, ink("oak", 6))).join(""),
    forum: ink =>
        [4.2, 3.3, 2.4, 1.5]
            .map(
                (radius, at) =>
                    `<path d="M${-radius},1.6A${radius},${radius} 0 0 1 ${radius},1.6Z" fill="${ink("stone", 3 + at)}" stroke="${ink("stone", 2)}" stroke-width="0.12"/>`
            )
            .join("") + `<g transform="translate(2.6 2.7)">${roofOf({roof: "gable"}, 2.6, 1.6, ink, "roofOchre")}</g>`
}

/** The emblem a landmark is known by from above, beside or on its roof. */
const MARKS = {
    coin: ink =>
        `<circle cx="0" cy="3.5" r="1.05" fill="${ink("brass", 5)}" stroke="${ink("ink", 4)}" stroke-width="0.28"/><path d="M0,2.95L0.55,3.5L0,4.05L-0.55,3.5Z" fill="${ink("brass", 2)}"/>`,
    chimneys: ink =>
        [-2.7, 2.7]
            .map(x =>
                area(
                    [
                        [x - 0.6, -0.6],
                        [x + 0.6, -0.6],
                        [x + 0.6, 0.6],
                        [x - 0.6, 0.6]
                    ],
                    ink("ironstone", 3),
                    ` stroke="${ink("ink", 3)}" stroke-width="0.2"`
                )
            )
            .join(""),
    arcade: ink =>
        Array.from(
            {length: 5},
            (_, at) =>
                area(
                    [
                        [-5 + at * 2, 3.2],
                        [-4 + at * 2, 3.2],
                        [-4 + at * 2, 4.5],
                        [-5 + at * 2, 4.5]
                    ],
                    ink("clothRed", 5)
                ) +
                area(
                    [
                        [-4 + at * 2, 3.2],
                        [-3 + at * 2, 3.2],
                        [-3 + at * 2, 4.5],
                        [-4 + at * 2, 4.5]
                    ],
                    ink("limewash", 5)
                )
        ).join("")
}

const degrees = turn => n((-turn * 180) / Math.PI)

/** One building where it stands. `buildings` is what a theme pack says of houses by their ids, and of all by "*": where it names a roof, that is drawn in
 *  place of the house's own kind, as in the streets (pack.mjs). */
export function drawHouse(house, ink, buildings = null) {
    const {at, turn, size, landmark} = house,
        worn = {...buildings?.["*"], ...buildings?.[house.id]},
        build = {...house.build, ...worn}
    const own = worn.roof ? null : KINDS[build.kind],
        turned = turn < 0,
        // a role that is none, from a pack, is no reason for a map without houses
        role = ROLES.includes(build.roofRole) ? build.roofRole : "roofOchre"
    const body = own ? own(ink, turned) : roofOf(build, size[0], size[1], ink, role, turned)
    const [w, d] = [size[0] / 2 + 0.3, size[1] / 2 + 0.3]
    const shadow =
        own && build.kind === "forum"
            ? ""
            : `<g transform="translate(0.7 0.9)"><g transform="rotate(${degrees(turn)})">${rect(-w, -d, w, d, "#000", ' opacity="0.18"')}</g></g>`
    return `<g transform="translate(${n(at[0])} ${n(at[1])})">${build.kind === "gatehouse" ? "" : shadow}<g transform="rotate(${degrees(turn)})">${body}${MARKS[landmark] ? MARKS[landmark](ink) : ""}</g></g>`
}

/** What tells an open door from above: the painted door and its step, and in the evening the light that falls out of it. */
function drawDoor({doorAt, out}, ink) {
    const light = isDark(ink)
        ? `<circle cy="1.1" r="3" fill="#ffc873" opacity="0.13"/><circle cy="0.8" r="1.7" fill="#ffd48a" opacity="0.3"/>`
        : ""
    return `<g transform="translate(${n(doorAt[0])} ${n(doorAt[1])}) rotate(${degrees(out)})">${light}${rect(-0.9, 0.3, 0.9, 1, ink("stone", 6))}${rect(-0.7, 0, 0.7, 0.4, ink("doorBlue", 5))}</g>`
}

/** The path from a door to the street or the square it looks at. */
export function pathOf({at: middle, doorAt, out, ahead = 0, build}, town) {
    const way = [Math.sin(out), Math.cos(out)],
        along = far => [doorAt[0] + way[0] * far, doorAt[1] + way[1] * far]
    const paved = at =>
        town.streets.some(({line, width}) => distanceTo(at, line) < width / 2) ||
        town.squares.some(({area: corners}) => inArea(at, corners))
    for (let far = 0.5; far <= 12; far += 0.5)
        if (paved(along(far))) return [build?.kind === "forum" ? middle : doorAt, along(far)]
    // none straight on: to the nearest street
    const step = along(1.5 + ahead)
    let near = null
    for (const {line} of town.streets)
        for (let i = 1; i < line.length; i++) {
            const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
                [dx, dz] = [bx - ax, bz - az],
                part = Math.max(0, Math.min(1, ((step[0] - ax) * dx + (step[1] - az) * dz) / (dx * dx + dz * dz))),
                at = [ax + dx * part, az + dz * part],
                far = Math.hypot(at[0] - step[0], at[1] - step[1])
            if (!near || far < near.far) near = {far, at}
        }
    return [doorAt, step, near.at]
}

/** A garden lot: beds in a low fence. */
function drawGarden({min, max}, ink) {
    const beds = []
    for (let z = min[1] + 1.2; z < max[1] - 0.6; z += 1.4)
        beds.push(
            stroke(
                `M${n(min[0] + 0.9)},${n(z)}L${n(max[0] - 0.9)},${n(z)}`,
                0.5,
                ink("leafDark", 5),
                ' opacity="0.6" stroke-dasharray="0.5 0.9"'
            )
        )
    return `<rect x="${n(min[0])}" y="${n(min[1])}" width="${n(max[0] - min[0])}" height="${n(max[1] - min[1])}" rx="0.5" fill="${ink("leaf", 5)}" stroke="${ink("oak", 4)}" stroke-width="0.3" stroke-dasharray="0.9 0.5"/>${beds.join("")}`
}

/** A line that ends at the town's edge goes on past it, as its last piece leads. */
function onward(line, {min, max}, far) {
    const ends = ([x, z]) => Math.min(x - min[0], max[0] - x, z - min[1], max[1] - z) < 3
    const past = ([x, z], [fromX, fromZ]) => {
        const [dx, dz] = [x - fromX, z - fromZ],
            long = Math.hypot(dx, dz)
        return [x + (dx / long) * far, z + (dz / long) * far]
    }
    const last = line.length - 1
    return [
        ...(ends(line[0]) ? [past(line[0], line[1])] : []),
        ...line,
        ...(ends(line[last]) ? [past(line[last], line[last - 1])] : [])
    ]
}

/** The ground of the town: rock, grass, water, streets, squares, gardens, walls and trees. With a frame it goes on past the town to
 *  the frame's edges. */
export function drawGround(town, ink, {doors = null, frame = null} = {}) {
    const {min, max} = town.extent,
        random = randomOf(5),
        out = []
    const [x0, z0, x1, z1] = frame ? [...frame.min, ...frame.max] : [...min, ...max]
    out.push(rect(x0, z0, x1, z1, ink("grass", 5)))
    const patch = (x, z, r) =>
        out.push(
            `<circle cx="${n(x)}" cy="${n(z)}" r="${n(r)}" fill="${ink("grass", random.chance(0.5) ? 6 : 4)}" opacity="0.35"/>`
        )
    for (let i = 0; i < 90; i++) patch(random.between(min[0], max[0]), random.between(min[1], max[1]), random.between(4, 11))
    if (frame)
        for (let i = 0; i < 70; i++) {
            const [x, z] = [random.between(x0, x1), random.between(-44, z1)]
            if (x < min[0] - 6 || x > max[0] + 6 || z > max[1] + 6) patch(x, z, random.between(8, 18))
        }
    // the ridge along the north edge, in three steps of rock, and the heath on top of it
    const cliff = (from, wave, seed) => {
        const step = randomOf(seed),
            edge = []
        for (let x = min[0]; x < max[0] + 6; x += 6) edge.push([Math.min(x, max[0]), from + step.around(0, wave)])
        for (let x = max[0] + 6; x < x1 + 6; x += 6) edge.push([x, from + step.around(0, wave)])
        for (let x = min[0] - 6; x > x0 - 6; x -= 6) edge.unshift([x, from + step.around(0, wave)])
        return [[edge[0][0], z0], ...edge, [edge[edge.length - 1][0], z0]]
    }
    out.push(
        area(cliff(-48.5, 1.2, 3), ink("ironstone", 3)),
        area(cliff(-51.2, 1.3, 4), ink("ironstone", 5)),
        area(cliff(-55.5, 1.5, 6), ink("ironstone", 6))
    )
    if (frame)
        out.push(
            area(cliff(-67, 1.8, 8), ink("ironstone", 4)),
            area(cliff(-69, 2, 9), ink("grass", 4)),
            area(cliff(-76, 3, 10), ink("grass", 5))
        )
    const far = frame ? 200 : 0,
        edged = item => ({...item, path: curve(far ? onward(item.line, town.extent, far) : item.line)})
    const waters = town.water.map(edged)
    for (const {path, width} of waters) out.push(stroke(path, width + 1.5, ink("stone", 5)))
    for (const {path, width} of waters) out.push(stroke(path, width, ink("water", 5)))
    for (const {path, width} of waters)
        out.push(stroke(path, width * 0.1, ink("foam", 4), ' opacity="0.6" stroke-dasharray="5 7"'))
    for (const house of town.houses) {
        if (house.gate || doors?.[house.id] === "garden") continue
        const path = curve(pathOf(house, town))
        out.push(stroke(path, 2.1, ink("stone", 3)), stroke(path, 1.5, ink("road", 5)))
    }
    const streets = town.streets.map(edged)
    for (const {path, width} of streets) out.push(stroke(path, width + 0.8, ink("stone", 3)))
    for (const {area: corners} of town.squares)
        out.push(area(corners, ink("stone", 5), ` stroke="${ink("stone", 3)}" stroke-width="0.8" stroke-linejoin="round"`))
    for (const {path, width} of streets) out.push(stroke(path, width, ink("road", 5)))
    for (const {area: corners} of town.squares) out.push(area(corners, ink("road", 6)))
    // the paving is laid in rings about the fountain
    const fountain = (town.objects || []).find(({kind}) => kind === "fountain")
    if (fountain)
        for (const radius of [3.6, 6.2, 8.8])
            out.push(
                `<circle cx="${n(fountain.at[0])}" cy="${n(fountain.at[1])}" r="${radius}" fill="none" stroke="${ink("road", 4)}" stroke-width="0.35" opacity="0.55"/>`
            )
    for (const {box} of town.lots) out.push(drawGarden(box, ink))
    for (const {id, box} of town.houses) if (doors?.[id] === "garden") out.push(drawGarden(box, ink))
    for (const wall of town.walls) {
        const shut = doors && isShutFor(wall, id => doors[id]),
            path = `M${points(wall.line).replaceAll(" ", "L")}`
        out.push(stroke(path, 1.1, ink("roofSlate", 2)), stroke(path, 0.6, ink("roofSlate", 5)))
        for (const {isUpright, arches} of stretchesOf(wall))
            for (const {at, width} of arches) {
                const half = width / 2
                // so far across the wall and from so far along it to so far
                const slab = (across, from, to, color) => {
                    const [x, z] = isUpright ? [across, 0] : [0, across],
                        [low, high] = isUpright ? [[0, from], [0, to]] : [[from, 0], [to, 0]] // prettier-ignore
                    out.push(rect(at[0] - x + low[0], at[1] - z + low[1], at[0] + x + high[0], at[1] + z + high[1], color))
                }
                slab(0.7, -half - 0.7, half + 0.7, ink("roofSlate", 4))
                slab(0.7, 0.2 - half, half - 0.2, ink("road", 5))
                // the two leaves of the gate, closed
                if (shut) {
                    slab(0.35, 0.2 - half, -0.08, ink("oakDark", 4))
                    slab(0.35, 0.08, half - 0.2, ink("oakDark", 4))
                }
            }
    }
    return out.join("")
}

const THINGS = {
    fountain: ink =>
        `<circle r="1.7" fill="${ink("stone", 3)}"/><circle r="1.35" fill="${ink("water", 5)}"/><circle r="0.45" fill="${ink("stone", 6)}"/>`,
    ceiba: ink =>
        `<circle r="3.6" cx="0.5" cy="0.7" fill="#000" opacity="0.15"/><circle r="3.4" fill="${ink("leafDark", 4)}"/><circle r="2.4" cx="-0.6" cy="-0.6" fill="${ink("leaf", 4)}"/><circle r="1.1" cx="-1" cy="-1" fill="${ink("leaf", 6)}"/>`,
    "map-table": ink =>
        area(
            [
                [-1, -0.6],
                [1, -0.6],
                [1, 0.6],
                [-1, 0.6]
            ],
            ink("oak", 4)
        ) +
        area(
            [
                [-0.8, -0.4],
                [0.8, -0.4],
                [0.8, 0.4],
                [-0.8, 0.4]
            ],
            ink("paper", 4)
        ),
    swallow: ink => `<circle r="0.4" fill="${ink("brass", 5)}" stroke="${ink("ink", 4)}" stroke-width="0.14"/>`,
    "notice-board": ink =>
        area(
            [
                [-1.1, -0.25],
                [1.1, -0.25],
                [1.1, 0.25],
                [-1.1, 0.25]
            ],
            ink("oakDark", 4)
        ),
    cart: ink =>
        area(
            [
                [-1.2, -0.7],
                [1.2, -0.7],
                [1.2, 0.7],
                [-1.2, 0.7]
            ],
            ink("oak", 5)
        ) +
        area(
            [
                [-0.9, -0.45],
                [0.3, -0.45],
                [0.3, 0.45],
                [-0.9, 0.45]
            ],
            ink("straw", 5)
        ),
    handcart: ink => rect(-0.5, -0.8, 0.5, 0.6, ink("oak", 5)) + rect(-0.3, -0.6, 0.3, 0.4, ink("oakDark", 4)),
    "job-board": ink => rect(-1.3, -0.25, 1.3, 0.25, ink("roofSlate", 4)),
    sign: ink => `<circle r="0.35" fill="${ink("stone", 4)}" stroke="${ink("ink", 4)}" stroke-width="0.12"/>`,
    banner: ink => rect(-2, -1.5, 2, 1.6, ink("stone", 4)) + rect(-1, -0.4, 1.2, 0.2, ink("clothRed", 4)),
    hourglass: ink =>
        rect(-2, -1.5, 2, 1.6, ink("stone", 4)) +
        `<circle r="0.9" fill="${ink("oakDark", 4)}"/><circle r="0.55" fill="${ink("foam", 4)}"/>`,
    beacon: ink =>
        rect(-2, -1.5, 2, 1.6, ink("stone", 4)) +
        `<circle r="0.8" fill="${ink("iron", 4)}"/><circle r="0.45" fill="${ink("ochre", 5)}"/>`
}

const drawTree = ({at: [x, z], size}, ink, role) => {
    const r = 1.35 * size
    return `<g transform="translate(${n(x)} ${n(z)})"><circle cx="0.35" cy="0.5" r="${n(r)}" fill="#000" opacity="0.14"/><circle r="${n(r)}" fill="${ink(role, 4)}"/><circle cx="-0.3" cy="-0.35" r="${n(r * 0.6)}" fill="${ink(role, 5)}"/></g>`
}

/** Everything of the town from above, without a north arrow or a name. `doors` has the state of each house's door by its id, as Town.js
 *  gives it: a garden is drawn as one, a shuttered house in quiet colors, and an open one shows its door. `frame` ({min, max}) is
 *  the ground to draw when it is more than the town's, `theme` the pack the person wears, for its roofs; its colors are the ink's (rolesOf). */
export function drawTown(town, ink, {doors = null, frame = null, theme = null} = {}) {
    const trees = [...placeTrees(town), ...(frame ? treesAround(town, frame) : [])].map((tree, at) =>
        drawTree(tree, ink, at % 3 ? "leaf" : "leafDark")
    )
    const things = (town.objects || [])
        .filter(({kind}) => THINGS[kind])
        .map(({kind, at: [x, z], face}) => {
            const across = face === "east" || face === "west" ? " rotate(90)" : ""
            return `<g transform="translate(${n(x)} ${n(z)})${across}">${THINGS[kind](ink)}</g>`
        })
    const closed = quiet(ink)
    const houses = town.houses.map(house => {
        const door = doors?.[house.id]
        if (door === "garden") return ""
        return (
            (door === "open" ? drawDoor(house, ink) : "") +
            drawHouse(house, door === "shuttered" ? closed : ink, theme?.data?.buildings)
        )
    })
    return [drawGround(town, ink, {doors, frame}), ...things, ...houses, ...trees].join("")
}
