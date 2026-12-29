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
// The town as arrays, from its layout (layout.mjs) and the state of each door: what each building is built from, what stands in the
// streets and gardens, and what of it moves. A thing that cannot be built is reported by its id and the rest go on; a building
// that cannot stands as a plain block.
// Who builds each of them the theme says (theme.mjs), that of Millrace where none is given.
import {isShutFor, stretchesOf} from "./layout.mjs"
import {mergeParts, meshOf, randomOf} from "./mesh.mjs"
import {drawBed} from "./nature.mjs"
import {drawDoorstep, drawStanding} from "./street-states.mjs"
import {MILLRACE} from "./theme-millrace.mjs"
import {amount, arrays, boxes, isPoint, seen} from "./theme.mjs"
import {turnOf} from "./town-parts.mjs"
import {YARDS} from "./trades.mjs"

export {buildLoad} from "./carts.mjs"

const block = ([width, depth], height = 5) => ({
    ...meshOf(mesh => mesh.box(0, 0, 0, width, height, depth, ["limewash", 4])),
    footprint: [width, depth]
})

/** A place of a building's own in the town: turned about y and moved to where the building stands. */
export const placed = ({at, turn}, [x, y, z]) => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    return [at[0] + x * cos + z * sin, y, at[1] - x * sin + z * cos]
}

/** A box of a building's own frame where the building stands. */
export function boxPlaced(house, {min, max}) {
    const [a, b] = [min, max].map(at => placed(house, at))
    return {min: a.map((value, axis) => Math.min(value, b[axis])), max: a.map((value, axis) => Math.max(value, b[axis]))}
}

/** Where the layout has the door of a house, in the house's own frame: {at, facing}. */
export function doorOf({at, turn, doorAt, out}) {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)],
        [x, z] = [doorAt[0] - at[0], doorAt[1] - at[1]],
        fine = value => Math.round(value * 1e6) / 1e6 || 0
    return {
        at: [x * cos - z * sin, 0, x * sin + z * cos].map(fine),
        facing: [Math.sin(out - turn), 0, Math.cos(out - turn)].map(fine)
    }
}

/** The house as a theme has it built: with what it says of the parameters of all houses, and of this one's. */
function plannedBy(theme, house) {
    const plan = theme.merged("plan", "*", house.id)
    return Object.keys(plan).length ? {...house, build: {...house.build, ...plan}} : house
}
/** What a building of the layout is before anything of its trade is set on it, as its builder returns it. */
export function structureOf(house, more = {}, theme = MILLRACE) {
    house = plannedBy(theme, house)
    const kind = house.build?.kind || "house"
    if (!theme.find("building", house.id, kind)) throw new Error(`there is no building of kind ${kind}`)
    // what is wrong with one is found out here, so that the next is asked: later nobody could build in its place
    return theme.use("building", [house.id, kind], (build, isBase) => {
        const built = build(house, {seed: house.number, ...more})
        return isBase ? built : standing(built)
    })
}
/** A building as its builder answers it. Throws where what it says beside its arrays, what moves of it and its boxes, is nothing that can stand. */
function standing(built) {
    const {own, built: rest} = apart(seen(built)),
        {nameHigh, emblemAt, footprint, door} = rest
    for (const all of [own.blocks, own.reach]) boxes(all)
    amount(nameHigh, "the height of its name")
    if (emblemAt && !isPoint(emblemAt)) throw new Error("its sign has no place")
    if (footprint && !(Array.isArray(footprint) && footprint.length === 2 && footprint.every(Number.isFinite))) throw new Error("its footprint is no width and depth") // prettier-ignore
    if (door && !(isPoint(door.at) && Number.isFinite(door.width))) throw new Error("its door has no place or no width")
    movable(movingParts(rest, own))
    return built
}
/** Throws where one of the parts that move has no place, or is nothing that a card can draw. */
function movable(parts) {
    for (const part of parts) {
        const {name, at, mesh, rope, drop, turns, hands, faces} = part || {}
        if (!isPoint(at)) throw new Error(`what moves of it, ${name}, has no place`)
        if (turns && !isPoint(turns)) throw new Error(`${name} turns by no three numbers`)
        if (hands) {
            if (typeof hands.draw !== "function" && ![hands.hour, hands.minute].every(arrays))
                throw new Error("its clock has no hands")
            if (!Array.isArray(faces) || !faces.every(face => isPoint(face?.at)))
                throw new Error("a face of its clock has no place")
        } else arrays(mesh)
        if (name === "sling" && !(arrays(rope) && Number.isFinite(drop))) throw new Error("its sling has no rope")
    }
    return parts
}

/**
 * A building of the layout about its own middle, its front to +z: {mesh, moving, top, nameHigh, door, casts}. door: open, shuttered or none; plain: the
 * cheap one that stands until the whole one is built. moving: [{name, mesh, at}], in the building's own frame. casts: from which of the
 * mesh's triangles on it throws a shadow; what comes before is too fine or too low to be seen in one, and the plain building's stands for it.
 * blocks and reach: boxes in its own frame, what the camera keeps out of (all of its place where there are none) and what can be clicked besides.
 */
export function buildBuilding(house, {door = "open", plain = false, theme = MILLRACE, report = () => {}} = {}) {
    house = plannedBy(theme, house)
    const {kind} = house.build || {}
    let built = null,
        own = {}
    try {
        ;({own, built} = apart(structureOf(house, {doorState: door === "shuttered" ? "shuttered" : "open", plain}, theme)))
    } catch (err) {
        report(house.id, err)
        built = block(house.size)
    }
    let moving = movingParts(built, own)
    let [mesh, casts] = [built, built.triangles]
    if (!plain)
        try {
            const {emblem} = house
            const before = meshOf(whole => {
                whole.append(built)
                if ((!kind || kind === "mill") && built.door && built.footprint)
                    whole.group(() => drawFront(whole, randomOf(`${house.id} beds`), built, house))
            })
            const setOut = front => {
                const more = [...moving],
                    mesh = meshOf(whole => {
                        whole.append(before)
                        whole.group(() => front(whole, randomOf(`${house.id} front`), built, house, more))
                    })
                return {mesh, more: movable(more)}
            }
            let fronted = null
            try {
                fronted = theme.use("front", [house.id, emblem], setOut)
            } catch (err) {
                // where nobody else has what stands before it, it has its sign
                report(`${house.id} ${emblem}`, err)
            }
            const sign = !fronted && !kind && built.emblemAt && theme.build("emblem", [emblem])
            if (fronted) moving = fronted.more
            mesh = fronted?.mesh || meshOf(whole => {
                whole.append(before)
                if (sign) whole.at(...built.emblemAt, 0, () => whole.append(sign))
            }) // prettier-ignore
            casts = before.triangles
        } catch (err) {
            report(`${house.id} ${house.emblem}`, err)
        }
    const top = mesh.bounds.max[1]
    return {mesh, moving, top, nameHigh: built.nameHigh ?? top + 0.7, door: built.door, casts, ...own}
}
/** What a builder says of its building that is not drawn, `own`, apart from the rest. */
function apart({blocks, reach, moves, ...built}) {
    return {own: {...(blocks ? {blocks} : {}), ...(reach ? {reach} : {}), ...(moves ? {moves} : {})}, built}
}

/** Beds of flowers along a front, beside the door, where the trade has set nothing out. */
function drawFront(mesh, random, {door, footprint: [width, depth]}, {emblem, district}) {
    if (district === "works") return
    const sides = YARDS[emblem] ? [1] : [-1, 1]
    for (const way of sides) {
        const [from, to] = [door.width / 2 + 0.55, width / 2 - way * door.at[0] - 0.25]
        const long = to - from
        if (long < 1.1) continue
        const x = door.at[0] + way * (from + long / 2)
        mesh.at(x, 0, depth / 2 + 0.46, 0, () => drawBed(mesh, random, {width: long, depth: 0.7, flowers: random.pick(["paper", "clothRed", "ochre", "paper"])})) // prettier-ignore
    }
}

/** What of a building moves, each with its place in it: the hoist's sling on its rope, the wheel, and the clock's hands, which may have a `draw` of
 *  their own, (minute of the day) → arrays; and what its builder has turn, `moves`: [{name, mesh, at, turns: radians a second about x, y and z}]. */
function movingParts({sling, rope, slingAt, travel = 2, wheel, wheelAt, hands, faces = []}, {moves = []}) {
    const parts = [...moves]
    if (sling) parts.push({name: "sling", at: slingAt, rope, mesh: sling, drop: Math.min(2.4, travel)})
    if (wheel) parts.push({name: "wheel", mesh: wheel, at: wheelAt})
    if (hands) parts.push({name: "hands", hands, faces, at: [0, 0, 0]})
    return parts
}

// ---- the streets ----

/** The great tree over the forum, which is no part of the streets' arrays, as its leaves have a tree's colors: {mesh, places}, or null. */
export function greatTree(town, theme = MILLRACE) {
    const tree = (town.objects || []).find(({kind}) => kind === "ceiba")
    return tree ? {mesh: theme.build("ground", ["greatTree"], {seed: tree.id}), places: [{at: tree.at, turn: 1.15}]} : null
}

/** Every thing of the streets and gardens that does not move and is no building, as [{id, kind, x, build() → {mesh, at, turn, caster}}]. doors: a
 *  Map of the state of each house's door. caster, where there is one, is a simpler mesh that throws the thing's shadow.
 *  boxed(id, {blocks, reach}) is told as a thing is built what its builder says of it, as buildBuilding has it, where it stands. */
export function streetParts(town, doors, theme = MILLRACE, boxed = () => {}) {
    const parts = []
    const isOpen = id => doors.get(id) === "open"
    ;(town.objects || []).forEach((object, index) => {
        if (!theme.find("object", object.kind)) return
        const {id, kind, at} = object,
            turn = object.turn ?? turnOf(object),
            placed = boxes => boxes?.map(box => boxPlaced({at, turn}, box)),
            caster = theme.beside("caster", "object", kind)
        // without one that cannot be drawn the thing throws its shadow itself
        const shadeOf = () => {
            if (!caster) return {}
            try {
                return {caster: seen(meshOf(caster))}
            } catch (err) {
                theme.report(`caster ${kind}`, err)
                return {}
            }
        }
        parts.push({
            id,
            kind,
            x: at[0],
            build: () => {
                const made = theme.use("object", [kind], (build, isBase) => {
                    const built = build({...object, seed: `${id} ${index}`}, town)
                    if (isBase) return built
                    boxes(built?.blocks)
                    boxes(built?.reach)
                    return seen(built)
                })
                const {own, built: mesh} = apart(made)
                if (own.blocks || own.reach) boxed(id, {blocks: placed(own.blocks), reach: placed(own.reach)})
                return {mesh, ...shadeOf(), at: [at[0], object.y ?? 0, at[1]], turn}
            }
        })
    })
    // a lot is a kitchen garden, and so is the place of a house that is not there
    const gardens = [...town.lots, ...town.houses.filter(({id}) => doors.get(id) === "garden")]
    gardens.forEach(({id, at, size, turn}, index) =>
        parts.push({
            id: `garden ${id}`,
            kind: "garden",
            x: at[0],
            build: () => {
                const spec = {width: size[0], depth: size[1], seed: index + 1}
                const garden = more => theme.build("ground", ["garden"], {...spec, ...more})
                return {mesh: garden(), caster: garden({plain: true}), at: [at[0], 0, at[1]], turn}
            }
        })
    )
    for (const wall of town.walls)
        for (const {id, line, isUpright, arches} of stretchesOf(wall)) {
            const [[x, z], end] = line
            // as it lies before its builder, who has the south of an upright one on the left: from the town's side, the east
            const along = at => (isUpright ? -at[1] : at[0]),
                sides = [along(line[0]), along(end)]
            parts.push({
                id,
                kind: "wall",
                x: Math.min(x, end[0]),
                build: () => ({
                    mesh: theme.use("ground", ["wall"], build =>
                        build({
                            from: Math.min(...sides),
                            to: Math.max(...sides),
                            height: wall.height,
                            arches: arches.map(({at, width}) => ({x: along(at), width})).sort((a, b) => a.x - b.x),
                            shut: isShutFor(wall, id => doors.get(id)),
                            seed: id
                        })
                    ),
                    at: [isUpright ? x : 0, 0, isUpright ? 0 : z],
                    turn: isUpright ? Math.PI / 2 : 0
                })
            })
        }
    return parts
}

/** The parts of the streets joined to a few meshes, by where they stand, so that what is behind the camera is not drawn, as [{mesh, casts,
 *  caster}]: a mesh throws its shadow itself from the triangle `casts` on, and the caster, or null, throws that of what comes before. */
export function mergeStreets(parts, report = () => {}, cuts = [-30, 13]) {
    const groups = cuts.concat(Infinity).map(() => [])
    for (const {id, x, build} of parts)
        try {
            groups[cuts.filter(cut => x > cut).length].push(build())
        } catch (err) {
            report(id, err)
        }
    return groups
        .filter(group => group.length)
        .map(group => {
            const [simpler, others] = [true, false].map(is => group.filter(({caster}) => !!caster === is))
            return {
                mesh: mergeParts([...simpler, ...others]),
                casts: simpler.reduce((sum, {mesh}) => sum + mesh.triangles, 0),
                caster: simpler.length ? mergeParts(simpler.map(({caster, ...place}) => ({...place, mesh: caster}))) : null
            }
        })
}

/** What a house sets out on the ground before it, as [{id, at, size}]: the layout has each as an object of kind "yard", so that nobody
 *  walks through it and no tree stands there. */
export function yardsOf(town) {
    return town.houses
        .filter(({emblem}) => YARDS[emblem])
        .map(house => {
            const {at, size} = YARDS[house.emblem](house.size)
            const [x, , z] = placed(house, [at[0], 0, at[1]])
            const side = Math.abs(Math.sin(house.turn)) > 0.5
            return {id: `${house.id} yard`, at: [x, z], size: side ? [size[1], size[0]] : size}
        })
}

/** Where light falls in the evening: under each lantern, before each open door, and in the arches while they are open. */
export function lightsOf(town, doors) {
    const lights = []
    for (const {kind, at, ...object} of town.objects || [])
        if (kind === "lantern") {
            const turn = object.turn ?? turnOf(object)
            lights.push({at: [at[0] + Math.cos(turn) * 0.5, at[1] - Math.sin(turn) * 0.5], reach: 4.6, solid: 0.6})
        }
    for (const {id, doorAt, out, app, ahead = 0} of town.houses)
        if (app && doors.get(id) === "open")
            lights.push({
                at: [doorAt[0] + Math.sin(out) * (1.3 + ahead), doorAt[1] + Math.cos(out) * (1.3 + ahead)],
                reach: 3,
                solid: 0.5
            })
    for (const wall of town.walls)
        if (!isShutFor(wall, id => doors.get(id))) for (const {at} of wall.arches) lights.push({at, reach: 4, solid: 0.45})
    return lights
}

// ---- what waits ----

/** The baskets at the doors, one set of arrays, or null when nothing waits anywhere. marks: markOf's answer (map.mjs) by house. */
export function buildBaskets(town, marks, theme = MILLRACE) {
    const mesh = meshOf(whole => {
        for (const {id, number, doorAt, out, ahead = 0} of town.houses) {
            const mark = marks.get(id)
            if (!mark || !(mark.count || mark.failed)) continue
            const [sin, cos] = [Math.sin(out), Math.cos(out)]
            // in front of the bed of flowers, beside the way to the door
            const [far, side] = [1.32 + Math.min(ahead, 1), 1.18]
            whole.at(doorAt[0] + sin * far + cos * side, 0, doorAt[1] + cos * far - sin * side, out + 0.25, () => {
                whole.scale(1.15)
                drawDoorstep(theme, whole, mark, number)
            })
        }
    })
    return mesh.triangles ? mesh : null
}

/** How high a string of bunting is tied to what holds it, by its kind. */
const TIED = {fountain: 3.92, lantern: 2.72}
/** All that stands in the street and is the person's own to read (get#StreetState), one set of arrays: the loads of the handcarts, the slips
 *  of the job board, the signs that are up, the bunting of the day, and what is on the terrace; with a simpler mesh that throws its
 *  shadows, {mesh, caster}, or null for none of it. */
export function buildStanding(town, {handoffs = [], jobs, day = {}, terrace = {}, signs = []} = {}, theme = MILLRACE) {
    const told = {
        loads: new Map(handoffs.map(handoff => [handoff.cart, handoff])),
        up: new Map(signs.map(sign => [sign.place, sign])),
        ...{jobs, terrace}
    }
    const each = (whole, slot) => {
        for (const object of town.objects || []) {
            const {kind, at, y = 0} = object
            // the shadow of what is not there would be a pack's or a mod's that has only the thing
            if (slot === "standing" ? theme.find(slot, kind) : theme.beside(slot, "standing", kind))
                whole.at(at[0], y, at[1], object.turn ?? turnOf(object), () =>
                    slot === "standing" ? drawStanding(theme, whole, object, told) : theme.draw(slot, [kind], whole, object, told)
                )
        }
    }
    const caster = meshOf(whole => each(whole, "shade"))
    const mesh = meshOf(whole => {
        each(whole, "standing")
        if (!day.holiday && !(day.events || []).length) return
        const ends = id => {
            const {kind, at} = town.objects.find(object => object.id === id)
            return [at[0], TIED[kind], at[1]]
        }
        const lines = (town.bunting || []).map(line => line.map(ends))
        theme.draw("ground", ["bunting"], whole, lines, !!day.holiday)
    })
    return mesh.triangles ? {mesh, caster: caster.triangles ? caster : null} : null
}
