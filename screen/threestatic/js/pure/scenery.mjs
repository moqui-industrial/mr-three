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
// The spike's town as arrays: what each building of town.mjs is built from, where its door, its name and its box are, and the
// districts merged to a draw call each. A building that cannot be built is reported by name and stands as a plain block.
import {buildHouse} from "./house.mjs"
import {mergeParts, meshOf, randomOf} from "./mesh.mjs"
import {EXTENT, HOUSES, RIVER, RIVER_WIDTH, SQUARE, STREETS, STREET_WIDTH} from "./town.mjs"
import {buildGround} from "./ground.mjs"

const block = (width, height, depth, role = "limewash") => ({
    ...meshOf(mesh => mesh.box(0, 0, 0, width, height, depth, [role, 4])),
    footprint: [width, depth],
    door: {at: [0, 0, depth / 2], width: 1.2, height: 2.3}
})

/** What of a landmark moves, each with its place in the building: the hoist's sling on its rope, the wheel, the clock's hands. */
export function movingParts(built) {
    const parts = [],
        add = (name, mesh, at, more = {}) => {
            if (mesh && at) parts.push({name, mesh, at, ...more})
        }
    const {slingAt, wheelAt, hands} = built
    // the sling hangs two metres below its pulley until a reading sets it
    if (built.sling && slingAt) {
        const drop = Math.min(2, built.travel || 2)
        add("rope", built.rope, slingAt, {stretch: drop})
        add("sling", built.sling, [slingAt[0], slingAt[1] - drop, slingAt[2]])
    }
    add("wheel", built.wheel, wheelAt)
    // one pair of hands for each face, turned to it
    if (hands)
        for (const face of built.faces || [])
            for (const name of ["hour", "minute"]) add(name, hands[name], face.at, {face: face.angle ?? face.turn ?? 0})
    return parts
}

/** landmarks and nature: the modules of those names, or null while the spike runs without them. */
export function buildTown({
    landmarks = null,
    nature = null,
    report = (id, err) => console.error(`Village: ${id} was not built`, err)
} = {}) {
    const districts = new Map(),
        houses = [],
        moving = []
    const put = (district, part) => {
        if (!districts.has(district)) districts.set(district, [])
        districts.get(district).push(part)
    }
    const kinds = landmarks
        ? {
              barn: landmarks.buildBarn,
              clockhouse: landmarks.buildClockHouse,
              gatehouse: landmarks.buildGatehouse,
              mill: landmarks.buildMill
          }
        : {}
    for (const house of HOUSES) {
        const {kind, slate, emblem, ...spec} = house.build
        let built = null
        try {
            built = kind
                ? kinds[kind]
                    ? kinds[kind]({seed: house.number})
                    : block(kind === "gatehouse" ? 5 : 8, kind === "clockhouse" ? 14 : 6, 6)
                : buildHouse({seed: house.number, ...(slate ? {roofRole: "roofSlate"} : {}), ...spec})
        } catch (err) {
            report(house.id, err)
        }
        if (!built) built = block(7, 5, 5)
        const at = [house.at[0], 0, house.at[1]],
            sin = Math.sin(house.turn),
            cos = Math.cos(house.turn)
        const placed = ([x, y, z]) => [at[0] + x * cos + z * sin, y, at[2] - x * sin + z * cos]
        put(house.district, {mesh: built, at, turn: house.turn})
        for (const part of movingParts(built)) moving.push({house: house.id, ...part, at: placed(part.at), turn: house.turn})
        if (emblem && landmarks && landmarks.buildEmblem && built.emblemAt) {
            try {
                put(house.district, {mesh: landmarks.buildEmblem(emblem), at: placed(built.emblemAt), turn: house.turn})
            } catch (err) {
                report(house.id + " emblem " + emblem, err)
            }
        }
        const [width, depth] = built.footprint || [7, 5],
            half = [
                (Math.abs(cos) * width) / 2 + (Math.abs(sin) * depth) / 2,
                (Math.abs(sin) * width) / 2 + (Math.abs(cos) * depth) / 2
            ]
        const top = built.bounds.max[1],
            door = placed(built.door ? built.door.at : [0, 0, depth / 2])
        // the way out of its door, which on the barn is not the front with the hoist
        const [outX, , outZ] = (built.door && built.door.facing) || [0, 0, 1],
            out = house.turn + Math.atan2(outX, outZ)
        houses.push({
            ...house,
            footprint: [width, depth],
            top,
            triangles: built.triangles,
            door,
            out,
            step: [door[0] + Math.sin(out) * 1.5, door[2] + Math.cos(out) * 1.5],
            box: {min: [at[0] - half[0], 0, at[2] - half[1]], max: [at[0] + half[0], top, at[2] + half[1]]},
            nameAt: [at[0], top + 0.9, at[2]]
        })
    }
    const ground = buildGround({
        extent: EXTENT,
        streets: STREETS,
        streetWidth: STREET_WIDTH,
        square: SQUARE,
        river: RIVER,
        riverWidth: RIVER_WIDTH
    })
    const merged = [...districts].map(([id, parts]) => ({id, mesh: mergeParts(parts)}))
    return {ground, districts: merged, houses, moving, trees: nature ? placeTrees(houses, moving) : []}
}

/** Where the trees stand: scattered with a fixed seed, off the streets, the square, the water and the houses, and out of the view of
 *  each door and of each part that moves, on both of a building's fronts. */
export function placeTrees(houses, moving = [], count = 90, seed = 11) {
    const random = randomOf(seed),
        out = []
    const views = [
        ...houses.map(({step, out}) => ({at: step, turn: out})),
        ...moving.map(({at, turn}) => ({at: [at[0], at[2]], turn}))
    ].flatMap(({at, turn}) => [0, 4, 8].map(far => [at[0] + Math.sin(turn) * far, at[1] + Math.cos(turn) * far]))
    const near = ([x, z], line, reach) =>
        line.some((point, at) => {
            if (!at) return false
            const [ax, az] = line[at - 1],
                dx = point[0] - ax,
                dz = point[1] - az,
                squared = dx * dx + dz * dz || 1
            const part = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / squared))
            return Math.hypot(x - ax - dx * part, z - az - dz * part) < reach
        })
    const [cx, cz] = [(EXTENT.min[0] + EXTENT.max[0]) / 2, (EXTENT.min[1] + EXTENT.max[1]) / 2]
    for (let tries = 0; tries < count * 30 && out.length < count; tries++) {
        const at = [cx + random.around(0, 80), cz + random.around(0, 68)]
        if (
            houses.some(
                ({box}) =>
                    at[0] > box.min[0] - 2.6 && at[0] < box.max[0] + 2.6 && at[1] > box.min[2] - 2.6 && at[1] < box.max[2] + 2.6
            )
        )
            continue
        if (STREETS.some(line => near(at, line, STREET_WIDTH / 2 + 1.8)) || near(at, RIVER, RIVER_WIDTH / 2 + 2)) continue
        if (views.some(([x, z]) => Math.hypot(x - at[0], z - at[1]) < 5)) continue
        if (at[0] > -12 && at[0] < 13 && at[1] > -1 && at[1] < 21) continue
        if (out.some(other => Math.hypot(other.at[0] - at[0], other.at[1] - at[1]) < 3.4)) continue
        out.push({at, turn: random.around(0, Math.PI), size: 1 + random.around(0, 0.22)})
    }
    return out
}
