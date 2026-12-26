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
// The house builder: a small specification in, arrays of triangles out. The street side is +z, the origin is on the
// ground at the middle of the footprint, and the same specification always gives the same house.
import {Mesh, randomOf} from "./mesh.mjs"
import {
    DOORS,
    chimney,
    counterAt,
    doorAt,
    lengthOfSide,
    masonry,
    onWall,
    plinth,
    quoins,
    timberFrame,
    wallFace,
    windowAt
} from "./parts.mjs"
import {ROOFS, buildRoof, leanTo} from "./roof.mjs"
import {ROLES} from "./palette.mjs"

/** The most triangles a house may have. */
export const HOUSE_LIMIT = 2500
/** How high the threshold stands above the street: one low slab. */
export const THRESHOLD = 0.12

const WALLS = ["limewash", "stone", "timber", "plank"]
/** What a chimney may be: an ordinary one, the squat pair of a smithy, or a kitchen's broad and low one. */
const STACKS = {
    tall: {width: 0.95, depth: 0.72, rise: 1.25, pots: 2},
    squat: {width: 1.35, depth: 1.15, rise: 1.35, pots: 0},
    kitchen: {width: 1.9, depth: 1, rise: 0.75, pots: 3}
}
/** Clear wall between a corner and the first opening, where the cornerstones are. */
const CORNER = 0.5
/** What a window needs besides its glass: the stone at both sides and some wall. */
const SURROUND = 0.34

const fail = (field, why) => {
    throw new Error(`house.${field}: ${why}`)
}

function blindOf(list) {
    if (!Array.isArray(list)) fail("blind", "is not a list")
    for (const side of list)
        if (!["left", "right", "back"].includes(side)) fail("blind", `${side} is not one of left, right, back`)
    return list
}

/** Reads a specification, fills in what it leaves out, and refuses what cannot be built, naming the field. */
export function planHouse(spec = {}) {
    const number = (field, otherwise, min, max) => {
        const value = spec[field] ?? otherwise
        if (typeof value !== "number" || !Number.isFinite(value)) fail(field, `${value} is not a number`)
        if (value < min || value > max) fail(field, `${value} is not between ${min} and ${max}`)
        return value
    }
    const whole = (field, ...range) => {
        const value = number(field, ...range)
        return Number.isInteger(value) ? value : fail(field, `${value} is not a whole number`)
    }
    const oneOf = (field, otherwise, list) => {
        const value = spec[field] ?? otherwise
        return list.includes(value) ? value : fail(field, `${value} is not one of ${list.join(", ")}`)
    }
    const yes = (field, otherwise) => oneOf(field, otherwise, [true, false])

    const width = number("width", 7, 3, 18)
    const depth = number("depth", 5, 3, 14)
    const storeys = whole("storeys", 1, 1, 2)
    const eaves = number("eaves", storeys === 2 ? 5.6 : 3.7, storeys === 2 ? 5 : 2.9, 8)
    const walls = oneOf("walls", "limewash", WALLS)
    const roof = oneOf("roof", "gable", ROOFS)
    const framed = walls === "timber"
    const kind = oneOf("door", "single", Object.keys(DOORS))
    const doorWidth = kind === "counter" ? Math.min(DOORS.counter.width, width - 1.4) : DOORS[kind].width
    // The door's bay is as wide as the door asks; the others share the rest.
    const room = width - 2 * CORNER
    const doorBay = Math.min(room, doorWidth + 0.7)
    const bays = whole("bays", 1 + Math.min(4, Math.max(0, Math.floor((room - doorBay) / 2))), 1, 7)
    const bay = bays > 1 ? (room - doorBay) / (bays - 1) : 0
    if (bays > 1 && bay < 1.1) fail("bays", `${bays} bays leave ${bay.toFixed(2)} m for a window on a front of ${width} m`)
    const windows = whole("windows", 1, 0, 3)
    if (windows && bays > 1 && bay / windows < 1.05) fail("windows", `${windows} in a bay of ${bay.toFixed(2)} m do not fit`)
    return {
        width,
        depth,
        storeys,
        eaves,
        walls,
        roof,
        kind,
        doorWidth,
        doorBay,
        bays,
        bay,
        windows,
        pitch: number("pitch", 38, 15, 60),
        ridge: oneOf("ridge", roof === "double" || roof === "sawtooth" ? "across" : "along", ["along", "across"]),
        wallRole: oneOf("wallRole", {limewash: "limewash", stone: "stone", timber: "limewash", plank: "oak"}[walls], ROLES),
        roofRole: oneOf("roofRole", "roofOchre", ROLES),
        trimRole: oneOf("trimRole", "ironstone", ROLES),
        timberRole: oneOf("timberRole", "doorBlue", ROLES),
        doorRole: oneOf("doorRole", "doorBlue", ROLES),
        shutterRole: oneOf("shutterRole", spec.doorRole ?? "doorBlue", ROLES),
        // A timber frame and planks are busy enough, and the painted ones have none.
        shutters: yes("shutters", walls === "limewash" || walls === "stone"),
        doorState: oneOf("doorState", "open", ["open", "shuttered"]),
        chimneys: whole("chimneys", 1, 0, 3),
        stacks: oneOf("stacks", "tall", Object.keys(STACKS)),
        quoins: yes("quoins", walls === "limewash" || walls === "stone"),
        porch: yes("porch", false),
        blind: blindOf(spec.blind ?? []),
        framed,
        seed: spec.seed ?? 1
    }
}

/** The middles of the bays along the front, and which one holds the door. */
function baysOf(plan) {
    const doorAtBay = Math.floor((plan.bays - 1) / 2)
    const middles = []
    let from = -plan.width / 2 + CORNER
    for (let at = 0; at < plan.bays; at++) {
        const wide = at === doorAtBay ? plan.doorBay : plan.bay
        middles.push({x: from + wide / 2, width: wide, door: at === doorAtBay})
        from += wide
    }
    return middles
}

/** The windows of one wall: [{x, y, width, height, shutters, full}]. The front has none over its door. */
function windowsOf(plan, side, detail) {
    const storey = plan.eaves / plan.storeys
    const found = []
    const front = side === "front"
    if (plan.blind.includes(side)) return found
    for (let level = 0; level < plan.storeys; level++) {
        const y = level ? storey * level + 0.72 : 0.98
        const height = level ? Math.min(1.2, plan.eaves - y - 0.36) : 1.28
        const slots = front
            ? baysOf(plan).filter(bay => !bay.door)
            : side === "back"
              ? baysOf(plan).filter(bay => !bay.door || plan.bays < 3)
              : plan.depth >= 4
                ? [{x: 0, width: plan.depth - 2 * CORNER}]
                : []
        for (const slot of slots) {
            const count = front ? plan.windows : Math.min(plan.windows, 1)
            for (let at = 0; at < count; at++) {
                const share = slot.width / count
                const wide = Math.min(front ? 0.92 : 0.85, share - SURROUND)
                const spare = (share - wide - SURROUND) / 2
                const shutters = plan.shutters && front && spare > 0.3 ? Math.min(0.46, spare - 0.03) : 0
                found.push({
                    x: slot.x + (at - (count - 1) / 2) * share,
                    y,
                    width: wide,
                    height,
                    shutters,
                    full: front && !plan.framed && detail > 0.6,
                    flat: detail < (front ? 0.5 : 0.6)
                })
            }
        }
    }
    return found
}

function drawWalls(mesh, random, plan, detail) {
    const {width, depth, eaves, walls} = plan
    const door = baysOf(plan).find(bay => bay.door)
    const wall = [plan.wallRole, 4]
    const surround = plan.framed || walls === "plank" ? plan.timberRole : plan.trimRole
    let gap = null
    for (const side of ["front", "right", "back", "left"]) {
        const half = lengthOfSide(side, width, depth) / 2
        onWall(mesh, side, width, depth, () => {
            const holes = []
            const open = []
            if (side === "front") {
                const kind = {
                    kind: plan.kind,
                    width: plan.doorWidth,
                    height: DOORS[plan.kind].height,
                    state: plan.doorState,
                    role: surround,
                    leafRole: plan.doorRole,
                    blocks: detail > 0.6 && !plan.framed ? 4 : 1
                }
                if (plan.kind === "counter") {
                    gap = counterAt(mesh, random, door.x, THRESHOLD, kind).gap
                    const hole = {
                        x0: door.x - plan.doorWidth / 2,
                        x1: door.x + plan.doorWidth / 2,
                        y0: 0,
                        y1: THRESHOLD + kind.height
                    }
                    if (plan.doorState === "open") open.push(hole)
                    holes.push({...hole, x0: hole.x0 - 0.3, x1: hole.x1 + 0.3, y1: hole.y1 + 0.35})
                } else {
                    holes.push(doorAt(mesh, random, door.x, THRESHOLD, kind))
                }
            }
            const doors = [...holes]
            for (const {x, y, ...opening} of windowsOf(plan, side, detail)) {
                const closed = plan.doorState === "shuttered"
                holes.push(windowAt(mesh, random, x, y, {...opening, role: surround, shutterRole: plan.shutterRole, closed}))
            }
            if (walls === "plank") {
                // Boards beside the open shop front and above it, or from corner to corner.
                const parts = open.flatMap(hole => [
                    [-half, hole.x0, 0],
                    [hole.x0, hole.x1, hole.y1],
                    [hole.x1, half, 0]
                ])
                for (const [from, to, foot] of parts.length ? parts : [[-half, half, 0]]) {
                    const boards = Math.max(2, Math.round(((to - from) / 0.42) * Math.max(0.6, detail)))
                    mesh.planks(from, to, foot, eaves, 0, boards, wall, random)
                }
            } else {
                wallFace(mesh, -half, half, eaves, wall, open)
            }
            if (walls === "limewash" || walls === "stone") {
                const stone = walls === "stone"
                masonry(mesh, random, {
                    x0: -half + 0.3,
                    x1: half - 0.3,
                    y0: 0.32,
                    y1: eaves - 0.05,
                    role: plan.wallRole,
                    holes,
                    part: (stone ? 0.62 : 0.3) * detail,
                    shades: stone ? [-1, -0.6, 0.6, 1] : [-1, -1, -0.6, 1, 2],
                    course: stone ? 0.48 : 0.36,
                    stone: stone ? 1.05 : 0.58
                })
            }
            if (plan.framed) {
                const rails = plan.storeys === 2 ? [eaves / 2] : []
                timberFrame(mesh, random, {
                    x0: -half,
                    x1: half,
                    y0: 0.28,
                    y1: eaves,
                    role: plan.timberRole,
                    holes,
                    rails,
                    spacing: 1.1 / detail
                })
            }
            plinth(mesh, random, half, 0.3, plan.trimRole, doors, 1.05 / detail)
        })
    }
    if (plan.quoins)
        quoins(mesh, random, width, depth, eaves - 0.03, plan.trimRole, {from: 0, course: 0.46 / Math.max(0.45, detail)})
    if (walls === "plank") {
        for (const [sx, sz] of [
            [1, 1],
            [-1, 1],
            [-1, -1],
            [1, -1]
        ]) {
            mesh.box(sx * (width / 2 - 0.05), 0, sz * (depth / 2 - 0.05), 0.24, eaves - 0.04, 0.24, [plan.timberRole, 4], {
                skip: "bottom top"
            })
        }
    }
    return {x: door.x, gap}
}

function drawPorch(mesh, random, plan, x) {
    const [half, out] = [plan.doorWidth / 2 + 0.45, 1.5]
    mesh.at(x, 0, plan.depth / 2, 0, () => {
        const top = Math.min(plan.eaves + 0.05, THRESHOLD + 2.4 + 0.75)
        const low = top - 0.62
        leanTo(mesh, random, -half - 0.2, half + 0.2, top, low, out + 0.18, {role: plan.roofRole, barge: plan.timberRole})
        for (const way of [-1, 1]) {
            mesh.box(way * half, 0, out, 0.3, 0.34, 0.3, ["stone", 4], {skip: "bottom", taper: 0.02})
            mesh.box(way * half, 0.34, out, 0.16, low - 0.5, 0.16, [plan.timberRole, 4], {skip: "bottom top"})
            mesh.beam([way * half, low - 0.62, out], [way * (half - 0.42), low - 0.16, out], 0.1, 0.1, [plan.timberRole, 5], {
                skip: "top bottom"
            })
        }
        mesh.box(0, low - 0.18, out, 2 * half + 0.3, 0.15, 0.15, [plan.timberRole, 4])
    })
}

function draw(plan, detail) {
    const mesh = new Mesh()
    const random = randomOf(plan.seed)
    const {width, depth, eaves} = plan
    const {x: doorX, gap} = drawWalls(mesh, random, plan, detail)
    const across = plan.ridge === "across"
    let roof
    mesh.group(() => {
        if (across) mesh.rotateY(Math.PI / 2)
        roof = buildRoof(mesh, random, {
            kind: plan.roof,
            length: across ? depth : width,
            span: across ? width : depth,
            eaves,
            pitch: plan.pitch,
            role: plan.roofRole,
            timber: plan.timberRole,
            barge: plan.timberRole,
            wall: [plan.wallRole, 4],
            over: 0.32,
            row: 0.64 / Math.max(0.42, detail),
            width: 0.98 / detail
        })
        const stacks = []
        for (let at = 0; at < plan.chimneys; at++) {
            const line = roof.ridges[at % roof.ridges.length]
            const room = Math.max(0, (line.to - line.from) / 2 - 0.75)
            // One stands at the left end as painted, or behind a gable; two at both ends, a third between them.
            const first = across ? 1 : -1
            const x = (line.from + line.to) / 2 + [first, roof.ridges.length > 1 ? first : -first, 0][at] * room
            // A short ridge, such as a hip roof's, has room for fewer.
            if (stacks.some(other => other.line === line && Math.abs(other.x - x) < 1.3)) continue
            stacks.push({line, x, y: line.y})
            const {rise, pots, ...stack} = STACKS[plan.stacks]
            chimney(mesh, random, x, line.y - 0.75, line.z, line.y + rise, {
                role: plan.trimRole,
                pots: Math.max(0, pots - (at % 2)),
                courses: detail > 0.6 ? 3 : 2,
                ...stack
            })
        }
    })
    if (plan.porch && plan.kind !== "counter") drawPorch(mesh, random, plan, doorX)
    const arrays = mesh.toArrays()
    // A gable to the street carries the emblem. On a long roof it stands on the eaves over the door, high enough that
    // it does not hide the door from a camera 50 degrees up.
    const gabled = across && plan.roof !== "hip" && plan.roof !== "sawtooth"
    const [ridge] = roof.ridges
    const emblemAt = gabled
        ? [plan.roof === "double" ? -width / 4 : 0, eaves + 0.8, depth / 2 + 0.38]
        : [doorX, plan.storeys === 2 ? eaves / 2 + 1.2 : eaves + 0.66, plan.storeys === 2 ? depth / 2 + 0.36 : depth / 2 + 0.5]
    return {
        ...arrays,
        door: {
            at: [gap ? gap.x : doorX, THRESHOLD, depth / 2],
            width: gap ? gap.width : plan.doorWidth,
            height: 2.4,
            facing: [0, 0, 1]
        },
        emblemAt,
        footprint: [width, depth],
        eaves,
        // the middle of the first ridge, where a finial stands
        ridgeAt: across ? [ridge.z, ridge.y, -(ridge.from + ridge.to) / 2] : [(ridge.from + ridge.to) / 2, ridge.y, ridge.z],
        top: roof.top
    }
}

/**
 * Builds a house. spec, every field optional: width, depth, eaves (metres), storeys (1, 2), walls (limewash, stone,
 * timber, plank), roof (gable, hip, halfHip, sawtooth, double), pitch (degrees), ridge (along the street or across),
 * bays (of the front, one of which is the door's), windows (in each other bay), shutters, door (single, double, arched,
 * counter), doorState (open, shuttered), chimneys (0 to 3, as many as the ridge has room for), quoins, porch, blind
 * (the walls without windows, of left, right and back), stacks (the chimneys' kind: tall, squat, kitchen), plain (the
 * cheap one that stands until the whole house is built), seed, and the palette roles wallRole, roofRole, trimRole,
 * timberRole, doorRole, shutterRole.
 *
 * Returns the arrays of Mesh.toArrays() with door {at: the middle of its foot on the wall's face, width, height,
 * facing: a unit vector}, emblemAt (the middle of an emblem of about 1.2 m, which faces +z), footprint [width, depth],
 * eaves, ridgeAt (the middle of the first ridge) and top, the height of the ridge.
 */
export function buildHouse(spec) {
    const plan = planHouse(spec)
    // A large house gets larger slates and plainer windows until it is under the limit.
    for (const detail of spec?.plain ? [0.4, 0.25] : [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
        const house = draw(plan, detail)
        if (house.triangles <= HOUSE_LIMIT) return house
    }
    return fail("width", `${plan.width} by ${plan.depth} m with ${plan.bays} bays is over ${HOUSE_LIMIT} triangles`)
}
