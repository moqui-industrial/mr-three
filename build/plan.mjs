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
    "market-street": 0.4,
    "quay-street": 0.8,
    "proof-lane": 0.24,
    "mill-lane": 0.83,
    "fair-lane": 0.4,
    "ridge-row": 0.17,
    "kitchen-lane": 0.24,
    "works-yard": 0.3
}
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

// a route is drawn along the streets, also where someone in a hurry would cross the grass
const streetsOf = town => {
    const ways = waysOf(town, walkGrid(town), {grass: 3})
    return (from, to) => ways.find(placeOf(town, from), placeOf(town, to)).cells
}

/** How long each walk is, in metres. */
export function measureWalks(town) {
    const wayBetween = streetsOf(town)
    return WALKS.map(([title, from, to]) => [title, Math.round(lengthOf(wayBetween(from, to)))])
}

/** A line with only the points that turn it by more than `least` metres. */
function plainer(line, least) {
    if (line.length < 3) return line
    const [[ax, az], [bx, bz]] = [line[0], line[line.length - 1]],
        long = Math.hypot(bx - ax, bz - az) || 1
    let [far, at] = [0, 0]
    line.forEach(([x, z], index) => {
        const off = Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long
        if (off > far) [far, at] = [off, index]
    })
    if (far <= least) return [line[0], line[line.length - 1]]
    return [...plainer(line.slice(0, at + 1), least).slice(0, -1), ...plainer(line.slice(at), least)]
}

/** The line kept to the right hand of whoever walks it, `by` metres from the middle, so two ways on one street lie beside each other. */
const keptRight = (line, by) =>
    line.map(([x, z], at) => {
        const [before, after] = [line[Math.max(0, at - 1)], line[Math.min(line.length - 1, at + 1)]],
            [dx, dz] = [after[0] - before[0], after[1] - before[1]],
            long = Math.hypot(dx, dz) || 1
        return [x - (dz / long) * by, z + (dx / long) * by]
    })

/** The point a part of the way along a line. */
function along(line, part) {
    let left = lengthOf(line) * part
    for (let at = 1; at < line.length; at++) {
        const [[ax, az], [bx, bz]] = [line[at - 1], line[at]],
            long = Math.hypot(bx - ax, bz - az)
        if (left <= long) return [ax + ((bx - ax) * left) / long, az + ((bz - az) * left) / long]
        left -= long
    }
    return line[line.length - 1]
}

const PAPER = "#f6eeda",
    INK = "#22332f",
    CARD = "#fdf8ea"
/** Each route has its own color, its own stroke and its own mark, so they differ without color too. */
const ROUTES = {
    order: {color: "#8f4a12", dash: "1.5 0.9", by: 0.55, marks: [0.3, 0.72]},
    bale: {color: "#1d5b50", dash: "0.05 0.85", by: 1.25, marks: [0.45, 0.6]}
}
const MARKS = {
    // a folded order: a sheet with its corner turned down
    order: color =>
        `<path d="M-1-1.25H0.500L1-0.75V1.250H-1Z" fill="${CARD}" stroke="${color}" stroke-width="0.22" stroke-linejoin="round"/><path d="M0.500-1.25V-0.75H1M-0.55-0.1H0.550M-0.55 0.5H0.550" fill="none" stroke="${color}" stroke-width="0.2"/>`,
    // a bale tied both ways
    bale: color =>
        `<rect x="-1.15" y="-0.9" width="2.3" height="1.8" rx="0.35" fill="${CARD}" stroke="${color}" stroke-width="0.22"/><path d="M0-0.9V0.900M-1.15 0H1.150" stroke="${color}" stroke-width="0.22"/>`
}
const strokeOf = ({color, dash}) =>
    `fill="none" stroke="${color}" stroke-width="0.46" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"`

function drawRoutes(town) {
    const [lines, marks] = [[], []],
        wayBetween = streetsOf(town)
    for (const {title, mark, stops} of town.routes) {
        const route = ROUTES[mark]
        for (let at = 1; at < stops.length; at++) {
            const way = wayBetween(stops[at - 1], stops[at]),
                line = keptRight(plainer(way, 0.7), route.by)
            lines.push(`<path d="${curve(line)}" ${strokeOf(route)}><title>${escaped(title)}</title></path>`)
            const [x, z] = along(line, route.marks[(at - 1) % route.marks.length])
            marks.push(`<g transform="translate(${n(x)} ${n(z)})">${MARKS[mark](route.color)}</g>`)
        }
    }
    return lines.join("") + marks.join("")
}

/** The plan as SVG text: the town with its numbers, names and routes, and beside it the key. */
export function drawPlan(layout, roles) {
    const town = readLayout(layout),
        {min, max} = town.extent,
        scale = 6.2,
        [left, top] = [30, 74],
        [wide, high] = [(max[0] - min[0]) * scale, (max[1] - min[1]) * scale],
        [right, foot] = [left + wide, top + high],
        [width, height] = [right + 320, foot + 72]
    const out = []
    const text = (x, y, words, kind) => out.push(`<text x="${n(x)}" y="${n(y)}" class="${kind}">${escaped(words)}</text>`)
    out.push(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" role="img" aria-labelledby="title desc">`,
        `<title id="title">${town.title}: the plan of the town, north up</title>`,
        `<desc id="desc">The south gate opens onto Market Street, with the counting house on the left and the market hall on the right, and the square with the clock house at its north side beyond. Quay Street leads east from the square to the receiving barn on the river, and Mill Lane north past it to the wheel mill. Proof Lane leads west under an arch to the works behind their slate wall. Six lettered gardens, A to F, are lots for later buildings. Two routes are marked on the streets: order to cash, from the bargain hall to the receiving barn and the counting house, and procure to pay, from the factors’ scales to the same two. The key gives each building’s number, name and app.</desc>`,
        `<style>text{fill:${INK};font-family:Arial,Helvetica,sans-serif}.head{font:italic 36px Georgia,serif}.sub{font-size:14px;letter-spacing:3px}.small{font-size:13px}.number{font:bold 14px Georgia,serif}.name{font:bold 14.5px Georgia,serif}.app{font-size:12px}.district{font-size:1.85px;letter-spacing:.3px;font-weight:bold;text-anchor:middle;paint-order:stroke;stroke:${CARD};stroke-opacity:.8;stroke-width:.8px;stroke-linejoin:round}.street{font:italic 1.75px Georgia,serif;text-anchor:middle}.plate{font:bold 1.95px Arial,Helvetica,sans-serif;text-anchor:middle;fill:${CARD}}.lot{font:bold 2.4px Georgia,serif;text-anchor:middle;paint-order:stroke;stroke:${CARD};stroke-width:.7px;stroke-linejoin:round}</style>`,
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
            `<path id="street-${id}" d="${curve(read)}" fill="none"/><text class="street" dy="0.6"><textPath href="#street-${id}" startOffset="${n(NAMED_AT[id] * 100)}%">${escaped(title)}</textPath></text>`
        )
    }
    out.push(drawRoutes(town))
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
            `<g transform="translate(${n(x)} ${n(line)}) scale(${scale})"><path d="M0 0H7.500" ${strokeOf(ROUTES[mark])}/><g transform="translate(3.75 0)">${MARKS[mark](ROUTES[mark].color)}</g></g>`
        )
        text(x + 56, line + 5, words, "small")
    }
    town.routes.forEach(({title, mark}, at) => sample(left + 4 + at * 178, mark, title))
    out.push(
        `<rect x="${n(left + 366)}" y="${n(line - 8)}" width="22" height="15" rx="2" fill="#84a563" stroke="#8a6440" stroke-width="1.8" stroke-dasharray="5 3"/>`,
        `<path d="M${n(left + 508)} ${n(line)}h28" stroke="#3f4c58" stroke-width="6.5" stroke-linecap="round"/><path d="M${n(left + 508)} ${n(line)}h28" stroke="#74838f" stroke-width="3.5" stroke-linecap="round"/>`
    )
    text(left + 395, line + 5, "Lots A to F", "small")
    text(left + 546, line + 5, "Works wall", "small")
    const [from, to] = [right - 20 * scale - 4, right - 4]
    out.push(
        `<path d="M${n(from)} ${n(line - 5)}v5H${n(to)}v-5M${n((from + to) / 2)} ${n(line - 4)}v4" fill="none" stroke="${INK}" stroke-width="1.8"/>`
    )
    text(from - 4, line + 18, "0", "small")
    text(to - 26, line + 18, "20 m", "small")
    text(left + 4, line + 30, "A number stands on each building. The key gives its name, its app and its front counter.", "small")

    const step = high / town.houses.length
    town.houses.forEach(({number, id, title}, at) => {
        const y = top + at * step + 13
        text(right + 28, y, String(number).padStart(2, "0"), "number")
        text(right + 58, y, title, "name")
        text(right + 58, y + 14.5, APPS[id] || "", "app")
    })
    return out.join("\n") + "\n</svg>\n"
}

if (typeof process !== "undefined" && process.argv?.[1] && import.meta.url.endsWith("/build/plan.mjs")) {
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
        for (const [title, metres] of measureWalks(readLayout(layout))) console.log(`${title}: ${metres} m`)
    }
}
