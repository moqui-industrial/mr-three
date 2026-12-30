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
// Writes the atlas's plan of the town, plan/millrace-plan.svg, from the layout that the map is drawn from, and prints the walks that
// plan/design-world.md §1 gives:
//     node build/plan.mjs            write the plan
//     node build/plan.mjs --check    fail when the file is not what the layout gives
// test/client/VillageLayout.spec.js compares the two in the test browser, which is why Node is asked for only at the end.
import {lengthOf, readLayout, walkGrid} from "../screen/threestatic/js/pure/layout.mjs"
import {asWritten} from "../screen/threestatic/js/pure/places.mjs"
import {
    LOOKS,
    WIDE,
    along,
    chosenOf,
    colorOf,
    drawPaths,
    laid,
    pathsOf,
    shownOf,
    stopsAt
} from "../screen/threestatic/js/pure/paths.mjs"
import {waysOf} from "../screen/threestatic/js/pure/walk.mjs"
import {curve, drawTown, inksOf} from "../screen/threestatic/js/pure/plan.mjs"

export const LAYOUT = "mod/millrace/world/exterior.json"
export const PALETTE = "screen/threestatic/kits/palette.json"
export const PLAN = "plan/millrace-plan.svg"

/** What the key says under each house's name: its app, and what its front counter serves on the PASS site. */
const APPS = {
    gatehouse: "Account · Members · Sites",
    forum: "Community",
    clockhouse: "Commons",
    postloft: "Comms",
    markethall: "Commerce · Shop",
    counting: "Accounting · Billing",
    bargain: "Sales",
    printyard: "Marketing",
    mending: "Customer Service · Support",
    pattern: "Products",
    scales: "Purchasing · Supplier",
    barn: "Warehouse",
    wheelmill: "Manufacturing",
    repair: "Maintenance",
    guild: "People",
    proofyard: "Projects · Smithy",
    survey: "Insights",
    seal: "Admin",
    winding: "System",
    instrument: "Tools",
    picture: "Dashboards",
    drawing: "Dev AIDE, where installed",
    modelshed: "Gallery, where installed"
}
/** How far along its street each name is written, where no route runs. */
const NAMED_AT = {
    "market-street": 0.225,
    "quay-street": 0.8,
    "post-lane": 0.5,
    "mill-lane": 0.095,
    "fair-lane": 0.34,
    "ridge-row": 0.17,
    "kitchen-lane": 0.24,
    "works-lane": 0.13
}
/** Beside its middle, where a path would lie over it: so many metres to the right of who reads it. */
const NAMED_BESIDE = {"works-lane": -0.95, "mill-lane": 0.7}
/** The walks of design-world.md §1: from the step of a door or an anchor to another. */
export const WALKS = [
    ["Gate to square centre", "gate", "square"],
    ["Square to Billing", "square", "counting"],
    ["Square to Warehouse", "square", "barn"],
    ["Square to Smithy", "square", "proofyard"],
    ["Receiving barn to mill", "barn", "wheelmill"],
    ["Square to market hall", "square", "markethall"]
]

const n = value => String(Math.round(value * 100) / 100)
const escaped = text => text.replace(/[&<>]/g, letter => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"})[letter])

const placeOf = (town, id) => town.houseOf(id)?.step || town.anchors.find(anchor => anchor.id === id).at

/** How long each walk is, in metres. */
export function measureWalks(town) {
    // along the streets, also where someone in a hurry would cross the grass
    const ways = waysOf(town, walkGrid(town), {grass: 3})
    return WALKS.map(([title, from, to]) => [
        title,
        Math.round(lengthOf(ways.find(placeOf(town, from), placeOf(town, to)).cells))
    ])
}

/** Every path of the town as a map draws the chain of them all, each with its ways. */
const everyPath = town => {
    const paths = pathsOf(town)
    return laid(
        shownOf(
            paths,
            chosenOf(
                paths.map(({id}) => id),
                paths
            )
        ),
        town
    )
}

/**
 * How each path of the business runs: [{title, long, straight (from door to door as the crow flies), legs: [[from, to, metres]]}], the
 * chain of them last, and how much of the ground is walked more than once, as a part of it all: null where no chain is.
 */
export function measurePaths(town) {
    const drawn = everyPath(town),
        nameOf = id => town.houseOf(id).title,
        crow = ({from, to}) => Math.hypot(...[0, 1].map(axis => town.houseOf(from).step[axis] - town.houseOf(to).step[axis]))
    const told = (title, legs) => ({
        title: asWritten(title),
        long: Math.round(legs.reduce((sum, {long}) => sum + long, 0)),
        straight: Math.round(legs.reduce((sum, leg) => sum + crow(leg), 0)),
        legs: legs.map(({from, to, long}) => [nameOf(from), nameOf(to), Math.round(long)])
    })
    const [joins, ...paths] = drawn[0]?.mark === "walk" ? drawn : [null, ...drawn],
        whole = [...(joins?.legs || []), ...paths.flatMap(({legs}) => legs)],
        trodden = new Map()
    for (const {line} of whole) {
        const seen = new Set(),
            long = lengthOf(line)
        for (let gone = 0; gone <= long; gone += 0.5)
            seen.add(
                along(line, gone / long)
                    .at.map(value => Math.round(value / 2))
                    .join()
            )
        for (const square of seen) trodden.set(square, (trodden.get(square) || 0) + 1)
    }
    const again = joins && [...trodden.values()].filter(times => times > 1).length / trodden.size
    return {paths: [...paths.map(({title, legs}) => told(title, legs)), ...(joins ? [told(joins.title, whole)] : [])], again}
}

const PAPER = "#f6eeda",
    INK = "#22332f",
    CARD = "#fdf8ea"
const MARKS = {
    // a bale tied both ways, a wheel with its spokes, a folded order with its corner turned down
    bale: color =>
        `<rect x="-1.15" y="-0.9" width="2.3" height="1.8" rx="0.35" fill="${CARD}" stroke="${color}" stroke-width="0.22"/><path d="M0-0.9V0.900M-1.15 0H1.150" stroke="${color}" stroke-width="0.22"/>`,
    wheel: color =>
        `<circle r="1.15" fill="${CARD}" stroke="${color}" stroke-width="0.24"/><path d="M0-1.15V1.150M-1.15 0H1.150M-0.81-0.81L0.810 0.81M0.810-0.81L-0.81 0.81" stroke="${color}" stroke-width="0.2"/>`,
    order: color =>
        `<path d="M-1-1.25H0.500L1-0.75V1.250H-1Z" fill="${CARD}" stroke="${color}" stroke-width="0.22" stroke-linejoin="round"/><path d="M0.500-1.25V-0.75H1M-0.55-0.1H0.550M-0.55 0.5H0.550" fill="none" stroke="${color}" stroke-width="0.2"/>`,
    walk: () => ""
}

/** The number of each stop at its door, those of one house in a row. */
function drawStops(town, drawn) {
    const out = []
    for (const [id, stops] of Object.entries(stopsAt(drawn))) {
        const {step, out: turn} = town.houseOf(id),
            // clear of the door, on the street's side
            [x, z] = [step[0] + Math.sin(turn) * 0.9, step[1] + Math.cos(turn) * 0.9]
        stops.forEach(({mark, number}, at) => {
            const [left, color] = [x + (at - (stops.length - 1) / 2) * 2.5, colorOf(mark)],
                plate = {
                    square: `<rect x="${n(left - 1.15)}" y="${n(z - 1.15)}" width="2.3" height="2.3" rx="0.3"`,
                    round: `<circle cx="${n(left)}" cy="${n(z)}" r="1.2"`,
                    tag: `<path d="M${n(left - 1.15)} ${n(z - 1.15)}H${n(left + 0.5)}L${n(left + 1.15)} ${n(z - 0.5)}V${n(z + 1.15)}H${n(left - 1.15)}Z"`
                }[LOOKS[mark].shape]
            out.push(
                `${plate} fill="${color}" stroke="${CARD}" stroke-width="0.25"/><text x="${n(left)}" y="${n(z + 0.6)}" class="stop">${number}</text>`
            )
        })
    }
    return out.join("")
}

/** The plan as SVG text: the town with its numbers, names and paths, and beside it the key. */
export function drawPlan(layout, roles) {
    const town = readLayout(layout),
        {min, max} = town.extent,
        scale = 6.2,
        [left, top] = [30, 74],
        [wide, high] = [(max[0] - min[0]) * scale, (max[1] - min[1]) * scale],
        [right, foot] = [left + wide, top + high],
        [width, height] = [right + 320, foot + 82]
    const out = []
    const text = (x, y, words, kind) => out.push(`<text x="${n(x)}" y="${n(y)}" class="${kind}">${escaped(asWritten(words))}</text>`)
    out.push(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" role="img" aria-labelledby="title desc">`,
        `<title id="title">${town.title}: the plan of the town, north up</title>`,
        `<desc id="desc">The south gate opens onto Market Street, with a lawn on the left and the market hall on the right, and the square beyond, with the proof yard at its head and the clock house on its west side. Quay Street leads east from the square to the river and crosses Mill Lane, which leads north past the receiving barn to the wheel mill, and south between the counting house and the repair shed. Post Lane leads west between the clock house and the post loft to the seal house. Works Lane leads north from the square, beside the proof yard, under an arch into the works, a yard with five houses behind a slate wall that reaches the ridge, and out by another arch to Mill Lane. Six lettered gardens, A to F, are lots for later buildings. Three paths of the business are marked on the streets with a number at each stop, and joined into one walk: procurement, from the pattern store by the factors’ scales and the receiving barn to the counting house; improvement, from the proof yard through the works by the drawing office to the receiving barn, the wheel mill and back, and to the repair shed; and distribution, from the print yard by the market hall, the bargain hall, the receiving barn and the counting house to the mending porch. The key gives each building’s number, name and app.</desc>`,
        `<style>text{fill:${INK};font-family:Arial,Helvetica,sans-serif}.head{font:italic 36px Georgia,serif}.sub{font-size:14px;letter-spacing:3px}.small{font-size:13px}.number{font:bold 14px Georgia,serif}.name{font:bold 14.5px Georgia,serif}.app{font-size:12px}.district{font-size:1.85px;letter-spacing:.3px;font-weight:bold;text-anchor:middle;paint-order:stroke;stroke:${CARD};stroke-opacity:.8;stroke-width:.8px;stroke-linejoin:round}.street{font:italic 1.75px Georgia,serif;text-anchor:middle}.plate{font:bold 1.95px Arial,Helvetica,sans-serif;text-anchor:middle;fill:${CARD}}.stop{font:bold 1.6px Arial,Helvetica,sans-serif;text-anchor:middle;fill:${CARD}}.lot{font:bold 2.4px Georgia,serif;text-anchor:middle;paint-order:stroke;stroke:${CARD};stroke-width:.7px;stroke-linejoin:round}</style>`,
        `<rect width="${n(width)}" height="${n(height)}" fill="${PAPER}"/>`
    )
    text(left + 2, 50, town.title, "head")
    text(left + 178, 48, "TOWN PLAN / IRONSTONE THREE", "sub")

    // the town, in metres
    const open = Object.fromEntries(town.houses.map(({id, app}) => [id, app ? "open" : "none"]))
    out.push(
        `<clipPath id="frame"><rect x="${min[0]}" y="${min[1]}" width="${n(max[0] - min[0])}" height="${n(max[1] - min[1])}" rx="1.2"/></clipPath>`,
        `<g transform="translate(${n(left - min[0] * scale)} ${n(top - min[1] * scale)}) scale(${scale})"><g clip-path="url(#frame)">`,
        drawTown(town, inksOf(roles), {doors: open})
    )
    for (const {id, title, line} of town.streets) {
        const [from, to] = [line[0], line[line.length - 1]],
            read = to[0] - from[0] < -Math.abs(to[1] - from[1]) ? [...line].reverse() : line
        out.push(
            `<path id="street-${id}" d="${curve(read)}" fill="none"/><text class="street" dy="${n(0.6 + (NAMED_BESIDE[id] || 0))}"><textPath href="#street-${id}" startOffset="${n(NAMED_AT[id] * 100)}%">${escaped(title)}</textPath></text>`
        )
    }
    const drawn = everyPath(town)
    out.push(drawPaths(drawn, {town}), drawStops(town, drawn))
    for (const {title, label} of town.districts) text(label[0], label[1] + 0.7, title.toUpperCase(), "district")
    for (const {id, at} of town.lots) text(at[0], at[1] + 0.85, id, "lot")
    for (const {number, at} of town.houses) {
        // the gate's number stands beside its arch
        const [x, z] = number === 1 ? [at[0] - 6.6, at[1]] : at
        out.push(
            `<circle cx="${n(x)}" cy="${n(z)}" r="1.7" fill="${INK}" stroke="${CARD}" stroke-width="0.28"/><text x="${n(x)}" y="${n(z + 0.7)}" class="plate">${number}</text>`
        )
    }
    out.push(
        `</g><rect x="${min[0]}" y="${min[1]}" width="${n(max[0] - min[0])}" height="${n(max[1] - min[1])}" rx="1.2" fill="none" stroke="${INK}" stroke-width="0.25"/>`,
        // north, on the rock
        `<g transform="translate(${n(max[0] - 21)} ${n(min[1] + 7.5)})"><circle r="4.2" fill="${CARD}" stroke="${INK}" stroke-width="0.25"/><path d="M0-3.3L1.500 2.3L0 1.3L-1.5 2.3Z" fill="${INK}"/><text y="7.6" class="plate" style="fill:${CARD}">N</text></g></g>`
    )

    const line = foot + 24
    const sample = (x, mark, words) => {
        out.push(
            `<g transform="translate(${n(x)} ${n(line)}) scale(${scale})"><path d="M0 0H7.500" fill="none" stroke="${colorOf(mark)}" stroke-width="${WIDE}" stroke-dasharray="${LOOKS[mark].dash.join(" ")}" stroke-linecap="round"/><g transform="translate(3.75 0)">${MARKS[mark](colorOf(mark))}</g></g>`
        )
        text(x + 56, line + 5, words, "small")
    }
    // the paths under the frame, the walk that joins them last
    ;[...drawn.filter(({mark}) => mark !== "walk"), ...drawn.filter(({mark}) => mark === "walk")].forEach(({title, mark}, at) =>
        sample(left + 4 + at * 142, mark, title)
    )
    out.push(
        `<rect x="${n(left + 4)}" y="${n(line + 26)}" width="22" height="15" rx="2" fill="#84a563" stroke="#8a6440" stroke-width="1.8" stroke-dasharray="5 3"/>`,
        `<path d="M${n(left + 122)} ${n(line + 34)}h28" stroke="#3f4c58" stroke-width="6.5" stroke-linecap="round"/><path d="M${n(left + 122)} ${n(line + 34)}h28" stroke="#74838f" stroke-width="3.5" stroke-linecap="round"/>`
    )
    text(left + 33, line + 39, "Lots A to F", "small")
    text(left + 160, line + 39, "Works wall", "small")
    const [from, to] = [right - 20 * scale - 4, right - 4]
    out.push(
        `<path d="M${n(from)} ${n(line - 5)}v5H${n(to)}v-5M${n((from + to) / 2)} ${n(line - 4)}v4" fill="none" stroke="${INK}" stroke-width="1.8"/>`
    )
    text(from - 4, line + 18, "0", "small")
    text(to - 26, line + 18, "20 m", "small")
    text(
        left + 254,
        line + 39,
        "A number stands on each building. The key gives its name, its app and its front counter.",
        "small"
    )

    const step = high / town.houses.length
    town.houses.forEach(({number, id, title}, at) => {
        const y = top + at * step + 13
        text(right + 28, y, String(number).padStart(2, "0"), "number")
        text(right + 58, y, title, "name")
        text(right + 58, y + 14.5, APPS[id] || "", "app")
    })
    return out.join("\n") + "\n</svg>\n"
}

if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("/build/plan.mjs")) {
    const [{readFileSync, writeFileSync}, {fileURLToPath}] = await Promise.all([import("node:fs"), import("node:url")])
    const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8")
    const layout = JSON.parse(read(LAYOUT)),
        drawn = drawPlan(layout, JSON.parse(read(PALETTE)).roles)
    if (process.argv.includes("--check")) {
        if (read(PLAN) !== drawn) {
            console.error(`${PLAN} is not what ${LAYOUT} gives: run node build/plan.mjs`)
            process.exitCode = 1
        }
    } else {
        writeFileSync(fileURLToPath(new URL("../" + PLAN, import.meta.url)), drawn)
        const town = readLayout(layout),
            {paths, again} = measurePaths(town)
        for (const [title, metres] of measureWalks(town)) console.log(`${title}: ${metres} m`)
        for (const {title, long, straight, legs} of paths)
            console.log(
                `${title}: ${long} m (${straight} m straight): ${legs.map(([from, to, metres]) => `${from} to ${to} ${metres}`).join(", ")}`
            )
        if (again !== null) console.log(`${Math.round(again * 100)} % of the ground of the full walk is walked more than once`)
    }
}
