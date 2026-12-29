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
import {stepsOf} from "./carts.mjs"
import {buildCeiba} from "./forum.mjs"
import {isShutFor, stretchesOf} from "./layout.mjs"
import {mergeParts, meshOf, randomOf} from "./mesh.mjs"
import {drawBed} from "./nature.mjs"
import {drawBunting} from "./signs.mjs"
import {MILLRACE} from "./theme-millrace.mjs"
import {turnOf} from "./town-parts.mjs"
import {YARDS} from "./trades.mjs"

export {GATE_TOWER} from "./town-parts.mjs"

const block = ([width, depth], height = 5) => ({
    ...meshOf(mesh => mesh.box(0, 0, 0, width, height, depth, ["limewash", 4])),
    footprint: [width, depth]
})

/** A place of a building's own in the town: turned about y and moved to where the building stands. */
export const placed = ({at, turn}, [x, y, z]) => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    return [at[0] + x * cos + z * sin, y, at[1] - x * sin + z * cos]
}

/** What a building of the layout is before anything of its trade is set on it, as its builder returns it. */
export function structureOf(house, more = {}, theme = MILLRACE) {
    const kind = house.build?.kind || "house"
    if (!theme.find("building", house.id, kind)) throw new Error(`there is no building of kind ${kind}`)
    return theme.build("building", [house.id, kind], house, {seed: house.number, ...more})
}

/**
 * A building of the layout about its own middle, its front to +z: {mesh, moving, top, nameHigh, door, casts}. door: open, shuttered or none; plain: the
 * cheap one that stands until the whole one is built. moving: [{name, mesh, at}], in the building's own frame. casts: from which of the
 * mesh's triangles on it throws a shadow; what comes before is too fine or too low to be seen in one, and the plain building's stands for it.
 */
export function buildBuilding(house, {door = "open", plain = false, theme = MILLRACE, report = () => {}} = {}) {
    const {kind} = house.build || {}
    let built = null
    try {
        built = structureOf(house, {doorState: door === "shuttered" ? "shuttered" : "open", plain}, theme)
    } catch (err) {
        report(house.id, err)
        built = block(house.size)
    }
    const moving = movingParts(built)
    let [mesh, casts] = [built, built.triangles]
    if (!plain)
        try {
            const {emblem} = house
            const random = randomOf(`${house.id} front`)
            const before = meshOf(whole => {
                whole.append(built)
                if (!kind || kind === "mill") whole.group(() => drawFront(whole, randomOf(`${house.id} beds`), built, house))
            })
            mesh = meshOf(whole => {
                whole.append(before)
                const front = theme.find("front", house.id, emblem),
                    sign = !kind && built.emblemAt && theme.find("emblem", emblem)
                if (front) whole.group(() => front(whole, random, built, house, moving))
                else if (sign) whole.at(...built.emblemAt, 0, () => whole.append(sign()))
            })
            casts = before.triangles
        } catch (err) {
            report(`${house.id} ${house.emblem}`, err)
        }
    const top = mesh.bounds.max[1]
    return {mesh, moving, top, nameHigh: built.nameHigh ?? top + 0.7, door: built.door, casts}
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

/** What of a building moves, each with its place in it: the hoist's sling on its rope, the wheel, and the clock's hands. */
function movingParts({sling, rope, slingAt, travel = 2, wheel, wheelAt, hands, faces = []}) {
    const parts = []
    if (sling) parts.push({name: "sling", at: slingAt, rope, mesh: sling, drop: Math.min(2.4, travel)})
    if (wheel) parts.push({name: "wheel", mesh: wheel, at: wheelAt})
    if (hands) parts.push({name: "hands", hands, faces, at: [0, 0, 0]})
    return parts
}

// ---- the streets ----

/** The great tree over the forum, which is no part of the streets' arrays, as its leaves have a tree's colors: {mesh, places}, or null. */
export function greatTree(town) {
    const tree = (town.objects || []).find(({kind}) => kind === "ceiba")
    return tree ? {mesh: buildCeiba({seed: tree.id}), places: [{at: tree.at, turn: 1.15}]} : null
}

/** Every thing of the streets and gardens that does not move and is no building, as [{id, kind, x, build() → {mesh, at, turn, caster}}]. doors: a
 *  Map of the state of each house's door. caster, where there is one, is a simpler mesh that throws the thing's shadow. */
export function streetParts(town, doors, theme = MILLRACE) {
    const parts = []
    const isOpen = id => doors.get(id) === "open"
    ;(town.objects || []).forEach((object, index) => {
        if (!theme.find("object", object.kind)) return
        const {id, kind, at} = object
        parts.push({
            id,
            kind,
            x: at[0],
            build: () => ({
                mesh: theme.build("object", [kind], {...object, seed: `${id} ${index}`}, town),
                ...(theme.find("caster", kind) ? {caster: meshOf(theme.find("caster", kind))} : {}),
                at: [at[0], object.y ?? 0, at[1]],
                turn: object.turn ?? turnOf(object)
            })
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
    const drawBasket = theme.find("ground", "basket")
    const mesh = meshOf(whole => {
        for (const {id, number, doorAt, out, ahead = 0} of town.houses) {
            const mark = marks.get(id)
            if (!mark || !(mark.count || mark.failed)) continue
            const [sin, cos] = [Math.sin(out), Math.cos(out)]
            // in front of the bed of flowers, beside the way to the door
            const [far, side] = [1.32 + Math.min(ahead, 1), 1.18]
            whole.at(doorAt[0] + sin * far + cos * side, 0, doorAt[1] + cos * far - sin * side, out + 0.25, () => {
                whole.scale(1.15)
                drawBasket(whole, mark, number)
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
            const {kind, at, y = 0} = object,
                draw = theme.find(slot, kind)
            if (draw) whole.at(at[0], y, at[1], object.turn ?? turnOf(object), () => draw(whole, object, told))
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
        drawBunting(
            whole,
            (town.bunting || []).map(line => line.map(ends)),
            !!day.holiday
        )
    })
    return mesh.triangles ? {mesh, caster: caster.triangles ? caster : null} : null
}

/** The load of the barn's sling, a crate for each step of the reading that the cart at the landing has too; its foot is the pan. */
export function buildLoad(reading) {
    const crates = reading?.state === "ok" ? stepsOf(reading) : 0
    if (!crates) return null
    return meshOf(mesh => {
        const at = [
            [-0.24, 0, 0.05, 0.62, 0.1],
            [0.32, 0, -0.12, 0.5, 0.5],
            [-0.04, 0.5, 0, 0.5, -0.3]
        ]
        at.slice(0, crates).forEach(([x, y, z, size, turn], index) =>
            mesh.at(x, y, z, turn, () => {
                mesh.box(0, 0, 0, size, size * 0.8, size * 0.85, ["straw", 4 + index * 0.5], {skip: "bottom"})
                for (const level of [0.05, 0.6]) mesh.box(0, size * level, 0, size + 0.04, size * 0.14, size * 0.85 + 0.04, ["oakDark", 5], {skip: "bottom"}) // prettier-ignore
            })
        )
    })
}
