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
// The scenery built in code (screen/threestatic/js/pure): sound triangles, faces that look outward, the sizes a layout
// counts on, and the limits of impl-initial 6.2. Run: node --test test/js/builders.test.mjs
import assert from "node:assert/strict"
import {test} from "node:test"
import {COLUMNS, ROLES, SHADES} from "../../screen/threestatic/js/pure/palette.mjs"
import {Mesh, mergeParts, meshOf, randomOf, triangulate} from "../../screen/threestatic/js/pure/mesh.mjs"
import {HOUSE_LIMIT, THRESHOLD, buildHouse} from "../../screen/threestatic/js/pure/house.mjs"
import {
    EMBLEMS,
    LANDMARK_LIMIT,
    buildBarn,
    buildClockHouse,
    buildEmblem,
    buildGatehouse,
    buildMill
} from "../../screen/threestatic/js/pure/landmarks.mjs"
import {
    buildBench,
    buildCart,
    buildFlowerbed,
    buildHedge,
    buildLantern,
    buildRidge,
    buildShrub,
    buildTree
} from "../../screen/threestatic/js/pure/nature.mjs"

const near = (value, wanted, within, what) => assert.ok(Math.abs(value - wanted) <= within, `${what}: ${value}, not ${wanted}`)
const pointAt = (list, at) => [list[at * 3], list[at * 3 + 1], list[at * 3 + 2]]
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const roleOf = (mesh, vertex) => ROLES[Math.floor(mesh.uvs[vertex * 2] * COLUMNS)]
/** The z of the first face someone meets who walks at a mesh from the street, toward -z, at x and y. */
function frontAt({positions, indices}, x, y) {
    let nearest = -Infinity
    for (let at = 0; at < indices.length; at += 3) {
        const [a, b, c] = [0, 1, 2].map(corner => pointAt(positions, indices[at + corner]))
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if (area < 1e-9) continue
        const one = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area
        const two = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area
        if (one < 0 || two < 0 || one + two > 1) continue
        nearest = Math.max(nearest, one * a[2] + two * b[2] + (1 - one - two) * c[2])
    }
    return nearest
}

/** Every rule that holds for any arrays a builder returns. */
function assertSound(mesh, name, limit) {
    const {positions, normals, uvs, indices, triangles, bounds} = mesh
    assert.ok(
        positions instanceof Float32Array &&
            normals instanceof Float32Array &&
            uvs instanceof Float32Array &&
            indices instanceof Uint32Array,
        `${name}: array types`
    )
    const count = positions.length / 3
    assert.ok(triangles > 0 && indices.length === triangles * 3, `${name}: ${triangles} triangles`)
    assert.ok(normals.length === positions.length && uvs.length === count * 2, `${name}: as many of each`)
    assert.ok(triangles <= limit, `${name}: ${triangles} triangles of ${limit}`)
    for (const list of [positions, normals, uvs]) assert.ok(list.every(Number.isFinite), `${name}: a number is not finite`)
    for (let at = 0; at < count; at++) {
        near(Math.hypot(...pointAt(normals, at)), 1, 1e-5, `${name}: normal ${at}`)
        const [column, row] = [uvs[at * 2] * COLUMNS - 0.5, uvs[at * 2 + 1] * SHADES - 0.5]
        assert.ok(Number.isInteger(column) && Number.isInteger(row), `${name}: uv ${at} is not at a cell's middle`)
        assert.ok(column < ROLES.length && row < SHADES, `${name}: uv ${at} is outside the palette`)
    }
    for (let at = 0; at < indices.length; at += 3) {
        const [a, b, c] = [0, 1, 2].map(corner => {
            assert.ok(indices[at + corner] < count, `${name}: index ${at + corner}`)
            return pointAt(positions, indices[at + corner])
        })
        const across = cross(less(b, a), less(c, a))
        const area = Math.hypot(...across) / 2
        assert.ok(area > 1e-7, `${name}: triangle ${at / 3} has an area of ${area}`)
        assert.ok(
            dot(across, pointAt(normals, indices[at])) / area / 2 > 0.9,
            `${name}: triangle ${at / 3} turns from its normal`
        )
    }
    for (const axis of [0, 1, 2]) {
        let [low, high] = [Infinity, -Infinity]
        for (let at = axis; at < positions.length; at += 3)
            [low, high] = [Math.min(low, positions[at]), Math.max(high, positions[at])]
        near(bounds.min[axis], low, 1e-5, `${name}: bounds`)
        near(bounds.max[axis], high, 1e-5, `${name}: bounds`)
    }
}

/**
 * Looks at a mesh from several sides above the ground, as three.js draws it, and measures what must not be seen, in
 * pixels of one view: `back`, the most of one face's backside, which is a hole or a face the wrong way round, and
 * `flicker`, where two faces of different paint lie within 2 mm, which a depth buffer cannot tell apart from afar.
 */
function look(mesh, headings = [0, 70, 140, 210, 290], size = 160) {
    const {
        positions,
        normals,
        uvs,
        indices,
        bounds: {min, max}
    } = mesh
    const middle = min.map((value, axis) => (value + max[axis]) / 2)
    const reach = Math.hypot(...less(max, min)) / 2
    const worst = {back: 0, flicker: 0}
    for (const [pitch, heading] of [10, 50].flatMap(up => headings.map(turn => [up, turn]))) {
        const [a, b] = [(pitch * Math.PI) / 180, (heading * Math.PI) / 180]
        const toward = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]
        const right = [Math.cos(b), 0, -Math.sin(b)]
        const up = cross(toward, right)
        const flat = Array.from({length: positions.length / 3}, (_, at) => {
            const from = less(pointAt(positions, at), middle)
            return [((dot(from, right) / reach + 1) * size) / 2, ((dot(from, up) / reach + 1) * size) / 2, dot(from, toward)]
        })
        // Of every pixel: the nearest front, the next front behind it and the nearest back, each with its triangle.
        const [first, second, behind] = [0, 1, 2].map(() => ({
            depth: new Float64Array(size * size).fill(-Infinity),
            face: new Int32Array(size * size)
        }))
        const keep = (layer, pixel, depth, face) => {
            layer.depth[pixel] = depth
            layer.face[pixel] = face
        }
        for (let at = 0; at < indices.length; at += 3) {
            const [p, q, r] = [flat[indices[at]], flat[indices[at + 1]], flat[indices[at + 2]]]
            const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
            if (Math.abs(area) < 1e-9) continue
            const [top, end] = [Math.min(size, Math.max(p[1], q[1], r[1])), Math.min(size, Math.max(p[0], q[0], r[0]))]
            for (let y = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]) - 0.5)); y + 0.5 <= top; y++) {
                for (let x = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]) - 0.5)); x + 0.5 <= end; x++) {
                    const one = ((q[0] - x - 0.5) * (r[1] - y - 0.5) - (r[0] - x - 0.5) * (q[1] - y - 0.5)) / area
                    const two = ((r[0] - x - 0.5) * (p[1] - y - 0.5) - (p[0] - x - 0.5) * (r[1] - y - 0.5)) / area
                    if (one < 0 || two < 0 || one + two > 1) continue
                    const depth = one * p[2] + two * q[2] + (1 - one - two) * r[2]
                    const pixel = y * size + x
                    if (area < 0) {
                        if (depth > behind.depth[pixel]) keep(behind, pixel, depth, at)
                    } else if (depth > first.depth[pixel]) {
                        keep(second, pixel, first.depth[pixel], first.face[pixel])
                        keep(first, pixel, depth, at)
                    } else if (depth > second.depth[pixel]) keep(second, pixel, depth, at)
                }
            }
        }
        const [backs, pairs] = [new Map(), new Map()]
        const count = (map, key) => map.set(key, (map.get(key) || 0) + 1)
        for (let pixel = 0; pixel < size * size; pixel++) {
            const near = first.depth[pixel]
            if (behind.depth[pixel] > near + 0.002) count(backs, behind.face[pixel])
            const [one, two] = [indices[first.face[pixel]], indices[second.face[pixel]]]
            const apart = (near - second.depth[pixel]) * dot(pointAt(normals, one), toward)
            const level = dot(pointAt(normals, one), pointAt(normals, two)) > 0.999
            const samePaint = uvs[one * 2] === uvs[two * 2] && uvs[one * 2 + 1] === uvs[two * 2 + 1]
            if (apart < 0.002 && level && !samePaint) count(pairs, `${one} ${two}`)
        }
        worst.back = Math.max(worst.back, ...backs.values())
        worst.flicker = Math.max(worst.flicker, ...pairs.values())
    }
    return worst
}
/** A few points on the very edge of a face may go either way. */
const assertLooksRight = (mesh, name, headings) => {
    const {back, flicker} = look(mesh, headings)
    assert.ok(back <= 4, `${name}: the back of one face covers ${back} pixels`)
    assert.ok(flicker <= 4, `${name}: two faces of different paint share ${flicker} pixels`)
}

const HOUSES = {
    ordinary: {},
    across: {ridge: "across", width: 6, depth: 6, pitch: 45},
    hip: {roof: "hip", walls: "stone", width: 8, depth: 6},
    shortRidge: {roof: "hip", chimneys: 3, width: 6, depth: 6},
    halfHip: {roof: "halfHip", porch: true, chimneys: 2, width: 8, depth: 6},
    double: {roof: "double", door: "double", width: 10, depth: 7},
    sawtooth: {roof: "sawtooth", walls: "plank", chimneys: 0, width: 8, depth: 7},
    sawtoothStone: {roof: "sawtooth", walls: "stone", width: 6, depth: 5, ridge: "along"},
    timber: {walls: "timber", storeys: 2, ridge: "across", width: 8, depth: 6},
    counter: {door: "counter", walls: "timber"},
    plankCounter: {door: "counter", walls: "plank"},
    shut: {door: "counter", doorState: "shuttered"},
    arched: {door: "arched", doorState: "shuttered", storeys: 2, width: 9},
    least: {width: 3, depth: 3}
}
const LANDMARKS = {barn: buildBarn(), clockHouse: buildClockHouse(), gatehouse: buildGatehouse(), mill: buildMill()}

test("a mesh places, turns, mirrors and joins", () => {
    const box = meshOf(mesh => mesh.box(0, 0, 0, 2, 3, 4, "stone"))
    assertSound(box, "box", 12)
    assert.deepEqual(
        [[...box.bounds.min], [...box.bounds.max]],
        [
            [-1, 0, -2],
            [1, 3, 2]
        ]
    )
    const moved = meshOf(mesh => mesh.at(10, 0, 0, Math.PI / 2, () => mesh.append(box)))
    near(moved.bounds.max[0], 12, 1e-5, "turned about y, depth lies along x")
    const mirrored = meshOf(mesh =>
        mesh
            .scale(-1, 1, 1)
            .append(box)
            .face(
                [
                    [0, 4, 0],
                    [1, 4, 0],
                    [1, 5, 0]
                ],
                "stone"
            )
    )
    assertSound(mirrored, "mirrored", 13)
    assertLooksRight(
        meshOf(mesh => mesh.scale(-1, 1, 1).append(box)),
        "mirrored box"
    )
    const row = mergeParts([
        {mesh: box, at: [0, 0, 0]},
        {mesh: box, at: [5, 0, 0], turn: 1}
    ])
    assert.equal(row.triangles, 24)
    assertSound(row, "merged", 24)
    const before = new Mesh().group(mesh => mesh.translate(1, 2, 3))
    assert.deepEqual(before.place([0, 0, 0]), [0, 0, 0], "a group puts the transform back")
    assert.equal(
        triangulate([
            [0, 0],
            [2, 0],
            [2, 2],
            [1, 0.5],
            [0, 2]
        ]).length,
        3,
        "a hollow shape"
    )
    assert.throws(
        () =>
            triangulate([
                [0, 0],
                [0, 1],
                [1, 1],
                [1, 0]
            ]),
        /clockwise/
    )
    assert.equal(
        meshOf(mesh =>
            mesh.box(0, 0, 0, 1, 1, 1, "stone").face(
                [
                    [0, 0, 0],
                    [1, 0, 0],
                    [2, 0, 0]
                ],
                "stone"
            )
        ).triangles,
        12,
        "an empty face is left out"
    )
})

test("random numbers follow the seed", () => {
    const take = seed => {
        const random = randomOf(seed)
        return [random.next(), random.next(), random.between(5, 6)]
    }
    assert.deepEqual(take(7), take(7))
    assert.notDeepEqual(take(7), take(8))
    assert.ok(take("mill").every(value => value >= 0 && value <= 6))
})

test("houses are sound, look outward and stay under the limit", () => {
    for (const [name, spec] of Object.entries(HOUSES)) {
        const house = buildHouse(spec)
        assertSound(house, name, HOUSE_LIMIT)
        assertLooksRight(house, name)
    }
    const ordinary = buildHouse().triangles
    assert.ok(ordinary > 1300 && ordinary < 1900, `the ordinary house has ${ordinary} triangles`)
})

test("no specification passes the limit", () => {
    let seed = 0
    for (const [width, depth, bays, windows] of [
        [4.6, 4, 2, 1],
        [18, 14, 7, 2]
    ]) {
        for (const roof of ["gable", "hip", "halfHip", "sawtooth", "double"]) {
            for (const walls of ["limewash", "stone", "timber", "plank"]) {
                const spec = {
                    width,
                    depth,
                    bays,
                    windows,
                    roof,
                    walls,
                    storeys: 2,
                    pitch: 60,
                    chimneys: 3,
                    porch: true,
                    shutters: true,
                    quoins: true,
                    seed: seed++
                }
                assert.ok(buildHouse(spec).triangles <= HOUSE_LIMIT, JSON.stringify(spec))
            }
        }
    }
})

test("a house has the sizes of its specification", () => {
    for (const [name, spec] of Object.entries(HOUSES)) {
        const house = buildHouse({...spec, chimneys: 0, porch: false})
        const [width, depth, eaves] = [spec.width ?? 7, spec.depth ?? 5, spec.storeys === 2 ? 5.6 : 3.2]
        assert.deepEqual(house.footprint, [width, depth], name)
        assert.equal(house.eaves, eaves, name)
        const {min, max} = house.bounds
        assert.ok(
            max[0] > width / 2 && max[0] < width / 2 + 0.6 && min[0] < -width / 2 && min[0] > -width / 2 - 0.6,
            `${name}: ${min[0]} to ${max[0]} wide`
        )
        assert.ok(min[2] < -depth / 2 && min[2] > -depth / 2 - 0.6 && min[1] > -0.03, `${name}: behind and below`)
        near(max[1], house.top, 0.06, `${name}: top`)
        // The street wall is flat up to the eaves: its highest point at z = depth / 2 with nothing of the gable in it.
        const wall = {plank: "oak", stone: "stone"}[spec.walls] ?? "limewash"
        const heights = new Set()
        for (let at = 0; at < house.positions.length / 3; at++) {
            const [x, y, z] = pointAt(house.positions, at)
            if (roleOf(house, at) === wall && Math.abs(z - depth / 2) < 1e-4 && Math.abs(Math.abs(x) - width / 2) < 1e-4)
                heights.add(y.toFixed(3))
        }
        assert.ok(heights.has(eaves.toFixed(3)), `${name}: the wall's corners are at ${[...heights]}`)
    }
    const rise = 2.5 * Math.tan((38 * Math.PI) / 180)
    near(buildHouse({chimneys: 0}).top, 3.2 + rise, 0.3, "the ridge of a 38 degree roof over 5 m")
    near(buildHouse({chimneys: 0, ridge: "across"}).top, 3.2 + (rise * 7) / 5, 0.3, "the ridge across a 7 m front")
})

test("the door is on the street side, 2.4 m high, where the house says it is", () => {
    for (const [name, spec] of Object.entries(HOUSES)) {
        const {door, positions, footprint, ...house} = buildHouse({...spec, porch: false})
        assert.equal(door.at[2], footprint[1] / 2, `${name}: on the +z face`)
        assert.equal(door.at[1], THRESHOLD)
        assert.deepEqual([door.height, door.facing], [2.4, [0, 0, 1]])
        assert.ok(Math.abs(door.at[0]) + door.width / 2 < footprint[0] / 2, `${name}: within the front`)
        const stopped = frontAt({positions, ...house}, door.at[0] + 0.05, 1.2) - door.at[2]
        if (spec.door === "counter" && spec.doorState !== "shuttered") {
            assert.ok(stopped < -1, `${name}: something stands in the way in, at ${stopped}`)
            continue
        }
        assert.ok(stopped > 0 && stopped < 0.25, `${name}: the door is ${stopped} m before the wall`)
        if (spec.door === "counter") continue
        // The leaf is of the door's color and stands in the door's opening.
        let [low, high, left, right] = [9, 0, 9, -9]
        for (let at = 0; at < positions.length / 3; at++) {
            const [x, y, z] = pointAt(positions, at)
            if (
                roleOf({uvs: house.uvs}, at) !== "doorBlue" ||
                Math.abs(z - door.at[2] - 0.03) > 1e-4 ||
                Math.abs(x - door.at[0]) > door.width / 2 + 0.01
            )
                continue
            ;[low, high, left, right] = [Math.min(low, y), Math.max(high, y), Math.min(left, x), Math.max(right, x)]
        }
        near(low, THRESHOLD, 1e-4, `${name}: the leaf's foot`)
        near(high - low, 2.4, 0.06, `${name}: the leaf's height`)
        near(right - left, door.width, 1e-3, `${name}: the leaf's width`)
    }
})

test("a house is painted in the roles its specification names", () => {
    const roles = {roofRole: "glass", trimRole: "foam", wallRole: "skinDark", timberRole: "hairLight", doorRole: "water"}
    for (const spec of [{}, {walls: "timber", storeys: 2, roof: "halfHip", porch: true}, {roof: "sawtooth"}]) {
        const house = buildHouse({...spec, ...roles, chimneys: 0})
        const found = new Set(Array.from({length: house.positions.length / 3}, (_, at) => roleOf(house, at)))
        for (const [field, role] of Object.entries(roles)) assert.ok(found.has(role), `${field} is not used`)
        for (const role of ["roofOchre", "ironstone", "limewash", "doorBlue"])
            assert.ok(!found.has(role), `${role} is painted though the specification names others`)
    }
})

test("one seed gives one building, another seed another", () => {
    for (const build of [
        buildHouse,
        buildBarn,
        buildClockHouse,
        buildGatehouse,
        buildMill,
        buildTree,
        buildShrub,
        buildFlowerbed,
        buildHedge,
        buildCart,
        buildRidge
    ]) {
        assert.deepEqual(build({seed: 5}), build({seed: 5}), build.name)
        assert.notDeepEqual(build({seed: 5}), build({seed: 6}), build.name)
    }
})

test("a bad specification is refused by the name of its field", () => {
    const refused = [
        [{width: 2.5}, "width"],
        [{width: "7"}, "width"],
        [{width: NaN}, "width"],
        [{depth: 40}, "depth"],
        [{roof: "thatch"}, "roof"],
        [{walls: "glass"}, "walls"],
        [{door: "round"}, "door"],
        [{doorState: "ajar"}, "doorState"],
        [{storeys: 3}, "storeys"],
        [{storeys: 1.5}, "storeys"],
        [{eaves: 2}, "eaves"],
        [{storeys: 2, eaves: 3.2}, "eaves"],
        [{pitch: 80}, "pitch"],
        [{ridge: "up"}, "ridge"],
        [{bays: 6}, "bays"],
        [{windows: 3}, "windows"],
        [{wallRole: "marble"}, "wallRole"],
        [{shutters: "yes"}, "shutters"],
        [{blind: ["front"]}, "blind"],
        [{chimneys: 4}, "chimneys"]
    ]
    for (const [spec, field] of refused)
        assert.throws(() => buildHouse(spec), new RegExp(`house\\.${field}:`), JSON.stringify(spec))
    assert.throws(() => buildBarn({width: 3}), /barn\.width/)
    assert.throws(() => buildBarn({width: 14, tip: 7}), /barn\.tip/)
    assert.throws(() => buildGatehouse({gap: 3}), /gatehouse\.gap/)
    assert.throws(() => buildGatehouse({wall: 0.05}), /gatehouse\.wall/)
    assert.throws(() => buildEmblem("anvil"), /anvil/)
    assert.throws(() => buildTree({height: 0}), /nature\.height/)
})

test("landmarks are sound, look outward and stay under the limit with their moving parts", () => {
    const parts = {barn: ["sling", "rope"], mill: ["wheel"]}
    for (const [name, mark] of Object.entries(LANDMARKS)) {
        assertSound(mark, name, LANDMARK_LIMIT)
        assertLooksRight(mark, name)
        const moving = [...(parts[name] ?? []).map(part => mark[part]), ...Object.values(mark.hands ?? {})]
        for (const part of moving) assertSound(part, `${name}, a part`, 800)
        // Only the rope is open, above in its pulley and below in the hook.
        for (const part of moving.filter(one => one !== mark.rope)) assertLooksRight(part, `${name}, a part`)
        assert.ok(moving.reduce((sum, part) => sum + part.triangles, mark.triangles) <= LANDMARK_LIMIT, `${name} with its parts`)
    }
})

test("the barn's hoist is 8 m up over the water side and its sling reaches the ground", () => {
    const {barn} = LANDMARKS
    near(barn.bounds.max[1], 8, 0.01, "the hoist is the highest")
    const [, high, out] = barn.slingAt
    assert.ok(high > 7 && high < 8 && out > barn.footprint[1] / 2 + 3, "the rope hangs clear of the wall")
    near(high - barn.travel + barn.sling.bounds.min[1], 0, 0.05, "the pan stands on the ground at the end of its travel")
    assert.deepEqual(
        [barn.bigDoor.facing, barn.door.facing],
        [
            [0, 0, 1],
            [0, 0, -1]
        ],
        "the big door to the water, the staff door to the land"
    )
    near(barn.rope.bounds.min[1], -1, 1e-6, "a metre of rope")
})

test("the clock house is 14 m high, with its hands on the face and seven day tiles in a row", () => {
    const {clockHouse: clock} = LANDMARKS
    near(clock.bounds.max[1], 14, 0.01, "tip")
    assert.deepEqual(clock.pivot, clock.faces[0].at)
    assert.ok(
        clock.hands.minute.bounds.max[1] > clock.hands.hour.bounds.max[1] && clock.hands.minute.bounds.max[1] > 0.9,
        "the minute hand is the longer"
    )
    assert.ok(
        clock.hands.hour.bounds.min[2] > 0.06 && clock.hands.minute.bounds.min[2] > clock.hands.hour.bounds.max[2],
        "before the face and each other"
    )
    assert.equal(clock.dayTiles.length, 7)
    clock.dayTiles.forEach(({at, size}, day) => {
        assert.ok(day === 0 || at[0] - clock.dayTiles[day - 1].at[0] > size, "from left to right, apart")
        assert.ok(at[1] < clock.pivot[1] - 1.2, "below the face")
    })
})

test("the gatehouse leaves at least 4 m between its towers", () => {
    for (const spec of [{}, {gap: 4.2}]) {
        const {positions, gate} = buildGatehouse(spec)
        let nearest = Infinity
        // The caps of the towers lean in over the way, above everybody's head.
        for (let at = 0; at < positions.length; at += 3) {
            if (positions[at + 1] < 3) nearest = Math.min(nearest, Math.abs(positions[at]))
        }
        assert.ok(nearest * 2 >= 4, `${(nearest * 2).toFixed(2)} m clear of ${gate.width}`)
    }
})

test("the mill's wheel is 5 m across, turns about its own middle and clears the wall", () => {
    const {mill} = LANDMARKS
    const {min, max} = mill.wheel.bounds
    near(max[1] - min[1], 5, 0.1, "across")
    near(max[1] + min[1], 0, 1e-3, "about its middle")
    assert.deepEqual(mill.axis, [1, 0, 0])
    assert.ok(mill.wheelAt[0] - mill.wheelWidth / 2 > mill.footprint[0] / 2 + 0.2, "beside the wall")
})

test("emblems are 1 to 1.45 m, face the street and hang from an arm half a metre back", () => {
    assert.deepEqual(
        ["coin", "hoist", "wheel", "scales", "press", "seal", "book", "hammer"].filter(name => !EMBLEMS.includes(name)),
        []
    )
    for (const name of EMBLEMS) {
        const emblem = buildEmblem(name)
        assertSound(emblem, name, 500)
        assertLooksRight(emblem, name)
        const {min, max} = emblem.bounds
        for (const axis of [0, 1])
            assert.ok(max[axis] - min[axis] > 1 && max[axis] - min[axis] <= 1.45, `${name}: ${max[axis] - min[axis]} m`)
        near(min[2], -0.5, 1e-6, `${name}: its arm`)
    }
})

test("trees, shrubs and street furniture are sound and within their budgets", () => {
    for (let seed = 1; seed <= 6; seed++) {
        const tree = buildTree({seed})
        assertSound(tree, "tree", 750)
        assert.ok(tree.triangles >= 500, `a tree of ${tree.triangles}`)
        near(tree.bounds.max[1], 6.5, 0.8, "the height asked for")
        assertLooksRight(tree, "tree")
        assertSound(buildTree({seed, far: true}), "far tree", 119)
    }
    const things = {
        shrub: buildShrub(),
        flowers: buildShrub({flowers: "paper"}),
        bed: buildFlowerbed(),
        hedge: buildHedge(),
        bench: buildBench(),
        stone: buildBench({stone: true}),
        lantern: buildLantern(),
        cart: buildCart(),
        sacks: buildCart({load: "sacks"}),
        ridge: buildRidge()
    }
    for (const [name, thing] of Object.entries(things)) {
        // A prop may have 500; the ridge is the whole skyline.
        assertSound(thing, name, name === "ridge" ? 700 : 500)
        assertLooksRight(thing, name)
    }
    const wall = buildLantern({mount: "wall"})
    assertSound(wall, "wall lantern", 200)
    assertLooksRight(wall, "wall lantern", [-60, 0, 60])
    assert.ok(wall.bounds.min[2] >= 0, "its back is on the wall")
})
